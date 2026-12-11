"""Bounded Modal ASR benchmark. Run with modal run; does not deploy an endpoint.

Measures speech recognition only. Alignment, diarization, vision and rendering
still require separate measurements before total pipeline costs can be claimed.
"""
from pathlib import Path
import hashlib
import json
import os
import time
import uuid
import io
import wave

import modal

ROOT = Path(__file__).resolve().parents[2] if modal.is_local() else Path("/root")
FIXTURE = ROOT / "prototype/costs/gpu-benchmark-fixture.json"
MODEL = ROOT / "prototype/.model-cache/hub/models--Systran--faster-whisper-medium.en/snapshots/a29b04bd15381511a9af671baec01072039215e3"

image = (
    modal.Image.from_registry("nvidia/cuda:12.4.1-cudnn-runtime-ubuntu22.04", add_python="3.12")
    .pip_install("faster-whisper==1.2.1", "ctranslate2==4.6.0")
)
if modal.is_local():
    image = image.add_local_dir(MODEL, remote_path="/model", copy=True)
app = modal.App("clipverti-cost-asr-trial")


def decode_fixture(audio: bytes):
    import numpy as np
    with wave.open(io.BytesIO(audio), "rb") as wav:
        if (wav.getnchannels(), wav.getsampwidth(), wav.getframerate(), wav.getcomptype()) != (1, 2, 16000, "NONE"):
            raise ValueError("Expected uncompressed mono 16 kHz signed 16-bit WAV")
        count = wav.getnframes()
        pcm = wav.readframes(count)
    if count != 9_600_000 or len(pcm) != count * 2:
        raise ValueError("Expected complete 600-second fixture")
    return np.frombuffer(pcm, dtype="<i2").astype(np.float32) / 32768.0


@app.cls(image=image, gpu="A10", cpu=2, memory=8192, max_containers=1,
         min_containers=0, scaledown_window=60, timeout=600, retries=0)
class Recognizer:
    @modal.enter()
    def load(self):
        from faster_whisper import WhisperModel
        self.container_identity = str(uuid.uuid4())
        self.init_started = time.time()
        self.model = WhisperModel("/model", device="cuda", compute_type="float16")
        self.ready_at = time.time()

    @modal.method()
    def transcribe(self, audio: bytes, expected_sha: str):
        if hashlib.sha256(audio).hexdigest() != expected_sha:
            raise ValueError("Audio fixture hash mismatch")
        started = time.time()
        samples = decode_fixture(audio)
        segments, info = self.model.transcribe(samples, language="en", beam_size=5,
                                               word_timestamps=True, vad_filter=False)
        result = [{"start": s.start, "end": s.end, "text": s.text,
                   "words": [{"start": w.start, "end": w.end, "word": w.word,
                              "probability": w.probability} for w in (s.words or [])]}
                  for s in segments]
        return {"containerIdentity": self.container_identity,
                "initializationStartedAt": self.init_started, "readyAt": self.ready_at,
                "startedAt": started, "finishedAt": time.time(),
                "audioDurationSeconds": info.duration, "segments": result}


@app.local_entrypoint()
def main():
    fixture = json.loads(FIXTURE.read_text())
    audio_path = ROOT / fixture["audioFixture"]["path"]
    audio = audio_path.read_bytes()
    digest = hashlib.sha256(audio).hexdigest()
    if digest != fixture["audioFixture"]["sha256"]:
        raise ValueError("Fixture changed; inspect it before submitting")
    manifest = json.loads((ROOT / "prototype/model-assets.json").read_text())
    for asset in manifest["assets"]:
        if "faster-whisper-medium.en" in asset.get("cachePath", ""):
            p = ROOT / "prototype/.model-cache" / asset["cachePath"]
            if hashlib.sha256(p.read_bytes()).hexdigest() != asset["sha256"]:
                raise ValueError("Model asset changed")
    destination = ROOT / "prototype/outputs/costs/modal-asr-trial-v3"
    destination.mkdir(parents=True, exist_ok=True)
    # Exclusive claim deliberately prevents implicit resubmission after an
    # interrupted run; examine the saved claim and provider history first.
    claim = destination / "attempt.json"
    with claim.open("x") as f:
        os.chmod(claim, 0o600)
        json.dump({"startedAt": time.time(), "fixtureSha256": digest,
                   "scope": "Two ASR calls, cold then warm; no automatic retry",
                   "gpu": "A10", "functionTimeoutSeconds": 600}, f, indent=2)
    recognizer = Recognizer()
    prior = None
    for label in ("first", "warm"):
        print(f"Submitting {label} 10-minute ASR call", flush=True)
        submitted = time.time()
        result = recognizer.transcribe.remote(audio, digest)
        received = time.time()
        same = prior == result["containerIdentity"] if prior else None
        record = {"provider": "modal", "gpu": "A10", "label": label,
                  "fixtureSha256": digest, "submittedAt": submitted,
                  "receivedAt": received, "clientElapsedSeconds": received-submitted,
                  "sameContainerAsFirst": same, "billedUSD": None,
                  "gpuSecondsBilled": None,
                  "scope": "ASR only; provider billing receipt required",
                  "result": result}
        output = destination / f"{label}.json"
        with output.open("x") as f:
            os.chmod(output, 0o600)
            json.dump(record, f, indent=2)
        print(f"Saved {label} response: {received-submitted:.2f}s", flush=True)
        if label == "warm" and not same:
            raise RuntimeError("Second call used another container; cannot label it warm")
        prior = result["containerIdentity"]
