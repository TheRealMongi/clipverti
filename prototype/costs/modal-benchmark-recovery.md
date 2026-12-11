# Modal benchmark startup recovery

Resolved after explicit owner approval of v3: both calls completed, saved responses passed structural/timing verification, and the process exited 0. See `modal-asr-results.md`. First/warm client times: 64.151104/48.563444 seconds. Provider billing remains pending. Earlier failures below are preserved.

The first trial `ap-wtpYSOZvmuaeH91ldTLN5w` failed before speech recognition. Modal imports the script at `/root/modal-transcription-benchmark.py`, so `Path(__file__).parents[2]` raised `IndexError: 2`. Modal repeated startup attempts despite `retries=0`; that setting does not prevent the observed startup retries. The client received Ctrl-C and reported `App aborted`. No transcript or successful timing result was saved. Provider charges still require inspection.

The local script now resolves workspace paths only in the local client and adds local model files only there. The remote import uses `/root` and the already built `/model` layer. A revised trial uses `modal-asr-trial-v2` so the original exclusive attempt claim is preserved.

Proposed next action: rerun the same two ASR calls using the corrected script and existing Modal credits. This is recovery from the failed run; no extra sources or broader processing are proposed. Per dev-prompt.md Error Recovery, wait for owner input before starting the revised trial.

Automatic approval review subsequently rejected execution of the corrected retry because the owner had not explicitly approved the revised attempt after the failure. No revised process was started. Do not infer approval from an automatic goal continuation or bypass the rejection via another execution method. The pending decision is approval to send the same 600-second LOCAL-04 Steven Beckett audio fixture to Modal for two ASR calls using existing Modal credits.

The owner subsequently explicitly stated, “I approve the corrected retry.” Started the corrected trial at https://modal.com/apps/sandiledlmn/main/ap-etz9kUxxdCBJfRfxsI8PfJ. Results remain pending until saved responses and terminal completion are verified.

That authorized retry exited 1 after loading the model. PyAV 19.0.2 rejected `metadata_errors` supplied by faster-whisper 1.2.1: `TypeError: open() got an unexpected keyword argument 'metadata_errors'`. No transcript result was saved. The proposed v3 trial reads the exact fixture with Python's WAV reader, validates all format/duration parameters, and converts the PCM samples to the float32 array accepted by faster-whisper. This avoids the incompatible file decoder while preserving the input samples, model, GPU and inference settings. Earlier attempts remain preserved. Await owner approval for this revised trial.

The owner explicitly approved: “Yes, retry the same two Modal calls with this fix.” Before submission, all 9,600,000 decoded PCM samples passed an exact round-trip comparison and truncated input was rejected. Trial v3 started at https://modal.com/apps/sandiledlmn/main/ap-lHYpz5Uc2buytF8DKOiifx, with results under `prototype/outputs/costs/modal-asr-trial-v3/`. This records authorization and launch only; completion requires saved response verification.
