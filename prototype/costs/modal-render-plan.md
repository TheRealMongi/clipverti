# Modal rendering measurement prepared for review

Owner subsequently approved uploading the 302 MB source and consuming up to $1 of existing credits. Started the two-call trial at https://modal.com/apps/sandiledlmn/main/ap-hBizaJwtiLqxaV4B9cOusw. Completion and reported cost remain to be verified.

Command: `modal run prototype/costs/modal-render-benchmark.py`.

Source: LOCAL-04, Steven Beckett FAME Week Africa interview, 302,184,620 bytes, source SHA-256 `14592292ac0d032c112d3001394d85242e45bbd4eb2a5e4bdfb4b0257a394878`. This test transfers the full source to Modal, preserving exact source timestamps and the existing renderer request; it renders only the reviewed 01:51.400–02:34.400 interval.

Two sequential CPU calls render the same 43-second 720x1280 clip using 1,075 saved source-frame timestamps, original audio, current `stages/render.py`, H.264 CRF20 fast encoding, and full native decode verification. CPU=2, memory=4096 MiB, maximum one container, no minimum containers, timeout600 seconds per call, no configured input retries. Modal can still retry startup failures; inspect and stop a failing app promptly. An exclusive attempt file prevents silent reruns. The second call must reuse the same container.

The returned MP4 hashes are verified against worker results. Results retain worker identity, runtime version, native wall/CPU time and client time. Hosted billedUSD remains null until provider reporting is fetched; the local worker's zero external cost is never used as Modal cost. Reported resource configuration is not a billed-usage receipt. Provider FFmpeg is installed in the image and its version is captured; it may differ from the local FFmpeg build.

Local request verification passed: source identity, rank2, 1,075 frames, exact43-second interval and720x1280 output. No remote call or source upload has started. This new video transfer requires owner confirmation; earlier trial permission covered the audio fixture. Requested ceiling: $1 of existing Modal credits, no credit purchase or cash top-up. Process timeout/resource limits bound execution, but the script does not implement a provider account-level hard spend cap.
