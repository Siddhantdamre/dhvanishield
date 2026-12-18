"""Speech-input eval. Two tiers, run separately and reported separately:

TIER 1 -- wiring & robustness (no model download, no network, always
runs): proves transcript -> assess() -> verdict is correct, and proves
failed/empty/missing audio degrades to UNCERTAIN, never a false-safe
NO_PATTERN. Uses a fake transcriber via _model_override -- this is
standard dependency injection, not a shortcut around the real logic:
every line of shield/speech.py except the faster-whisper call itself
runs for real here.

TIER 2 -- the real faster-whisper model on real speech: two synthetic
text-to-speech calls in tests/fixtures/speech/ (a scripted digital-arrest
scam and a benign family call). Both the transcript and the verdict are
checked. SKIPPED only if the model itself cannot load (no network for
the one-time ~75MB weight download); any wrong result is a FAIL.
"""
import os
import sys
import tempfile
import wave

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from shield.speech import assess_audio, transcribe, TranscriptionError
from tests.data import SCAM, BENIGN


def _make_silent_wav(path, seconds=1, rate=8000):
    with wave.open(path, "w") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(b"\x00\x00" * rate * seconds)


def tier1_wiring_and_robustness():
    print("=== TIER 1: wiring & robustness (fake transcriber, no network) ===")
    results = []

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
        real_audio_path = f.name
    _make_silent_wav(real_audio_path)

    # 1. A "transcribed" scam call must reach the same verdict as the
    #    text engine would on the identical text.
    av = assess_audio(real_audio_path, _model_override=lambda p: SCAM[0])
    ok = (not av.transcription_failed) and av.verdict.level == "HIGH_RISK"
    results.append(("scam transcript -> HIGH_RISK", ok))

    # 2. A "transcribed" benign call must reach NO_PATTERN.
    av = assess_audio(real_audio_path, _model_override=lambda p: BENIGN[0])
    ok = (not av.transcription_failed) and av.verdict.level == "NO_PATTERN"
    results.append(("benign transcript -> NO_PATTERN", ok))

    # 3. Missing file: must fail closed to UNCERTAIN, never crash, never
    #    NO_PATTERN.
    av = assess_audio("/no/such/file.wav")
    ok = av.transcription_failed and av.verdict.level == "UNCERTAIN"
    results.append(("missing file -> UNCERTAIN (fails closed)", ok))

    # 4. Empty file: same requirement.
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
        empty_path = f.name
    av = assess_audio(empty_path, _model_override=lambda p: "")
    ok = av.transcription_failed and av.verdict.level == "UNCERTAIN"
    results.append(("empty file -> UNCERTAIN (fails closed)", ok))

    # 5. Transcriber returns near-nothing (e.g. Whisper hearing only
    #    background noise as a stray word) -- must still fail closed,
    #    not be accepted as a real, checkable transcript.
    av = assess_audio(real_audio_path, _model_override=lambda p: "uh")
    ok = av.transcription_failed and av.verdict.level == "UNCERTAIN"
    results.append(("near-empty transcript -> UNCERTAIN (fails closed)", ok))

    # 6. Direct transcribe() raises (not just assess_audio's wrapper) --
    #    proves the exception path itself works, not just the wrapper's
    #    catch.
    raised = False
    try:
        transcribe("/no/such/file.wav")
    except TranscriptionError:
        raised = True
    results.append(("transcribe() raises TranscriptionError directly", raised))

    # 7. A crash inside the speech backend (corrupt audio, incompatible
    #    decoder version) must fail closed to UNCERTAIN, not raise.
    def _crashing_backend(path):
        raise TypeError("open() got an unexpected keyword argument")
    try:
        av = assess_audio(real_audio_path, _model_override=_crashing_backend)
        ok = av.transcription_failed and av.verdict.level == "UNCERTAIN"
    except Exception:
        ok = False
    results.append(("backend crash -> UNCERTAIN (fails closed)", ok))

    for name, ok in results:
        print(f"  [{'PASS' if ok else 'FAIL'}] {name}")
    os.remove(real_audio_path)
    os.remove(empty_path)
    return all(ok for _, ok in results)


def tier1_endpoint_wiring():
    print("=== TIER 1b: /v1/check-audio endpoint wiring (mocked transcriber) ===")
    import shield.speech as speech_mod
    real_transcribe = speech_mod.transcribe

    def fake_transcribe(path, model_size="tiny", _model_override=None):
        return SCAM[0]

    speech_mod.transcribe = fake_transcribe
    try:
        # Reimport server AFTER patching so its `from shield.speech import
        # assess_audio` binds to the patched transcribe via the shared
        # module object (assess_audio calls speech.transcribe by name).
        import importlib
        import server as server_mod
        importlib.reload(server_mod)
        from fastapi.testclient import TestClient
        client = TestClient(server_mod.app)
        with tempfile.NamedTemporaryFile(suffix=".wav") as f:
            f.write(b"\x00" * 100)
            f.flush()
            f.seek(0)
            r = client.post("/v1/check-audio",
                             files={"file": ("note.wav", f, "audio/wav")})
        ok = (r.status_code == 200 and r.json()["verdict"] == "HIGH_RISK"
              and r.json()["transcript"] == SCAM[0])
        print(f"  [{'PASS' if ok else 'FAIL'}] POST /v1/check-audio -> HIGH_RISK "
              f"with correct transcript passthrough")
        return ok
    finally:
        speech_mod.transcribe = real_transcribe


FIXTURES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures", "speech")


def tier2_real_model():
    """Real speech through the real model, end to end.

    SKIPPED only when the model itself cannot be loaded (no network for the
    one-time weight download). Once the model loads, a wrong transcript or a
    wrong verdict is a FAIL. (The previous version fed the model a silent
    clip, which can only ever produce "no usable text", so it could never
    pass and never caught a broken model.)
    """
    print("=== TIER 2: real faster-whisper model on real speech "
          "(fixtures: synthetic TTS calls) ===")
    from shield.speech import _load_model
    try:
        _load_model()
    except TranscriptionError as e:
        print(f"  [SKIPPED] model unavailable: {e}")
        print("  First call downloads ~75MB once, then runs fully offline.")
        return None  # an environment limitation, not a code failure

    cases = [
        ("scam_call_tts.wav", "HIGH_RISK", ("cbi", "arrest")),
        ("benign_call_tts.wav", "NO_PATTERN", ("cousin", "lunch")),
    ]
    results = []
    for fname, want, words in cases:
        av = assess_audio(os.path.join(FIXTURES, fname))
        # Compare on letters/digits only, so "C.B.I." and "CBI" both count:
        # Whisper's punctuation varies across CPUs and versions.
        heard = "".join(c for c in (av.transcript or "").lower()
                        if c.isalnum() or c.isspace())
        heard = heard + " " + heard.replace(" ", "")
        ok = (not av.transcription_failed and av.verdict.level == want
              and all(w in heard for w in words))
        results.append(ok)
        print(f"  [{'PASS' if ok else 'FAIL'}] {fname} -> {av.verdict.level} "
              f"(expected {want}); transcript: {av.transcript!r}")
    return all(results)


if __name__ == "__main__":
    t1 = tier1_wiring_and_robustness()
    t1b = tier1_endpoint_wiring()
    t2 = tier2_real_model()
    print()
    if t1 and t1b and t2 is not False:
        note = "" if t2 else " (Tier 2 skipped -- see reason above, not a code failure)"
        print(f"RESULT: SPEECH WIRING CHECKS PASS{note}")
    else:
        print("RESULT: SPEECH WIRING CHECKS FAILED")
        raise SystemExit(1)
