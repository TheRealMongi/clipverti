# Modal native rendering trial

## Corrected trial completed

Owner approved the one-upload retry. App `ap-5Pn0ANGO5lk9ggrvXDdrxn` exited0. Results are in `prototype/outputs/costs/modal-render-trial-v2/`.

| Measurement | First call | Warm call |
| --- | ---: | ---: |
| Client wall seconds | 388.154535 | 53.757769 |
| Native rendering and verification seconds | 42.524749 | 40.768241 |
| Child CPU seconds | 87.24 | 83.68 |

Both used container `b7bcd48e-d27d-4773-a963-8246a092e881`, and the second explicitly reports `sameContainerAsFirst:true`. Both are43-second720x1280 H.264/AAC clips with1075 frames, valid audio duration42.986 seconds, and media SHA-256 `807a95022500251f5cc160402e12d289a6866951813708480a236cecaa06c50c`. Returned hashes, dimensions, duration, frame count, and same-container identity passed checks. Both files passed fresh local full decode. First/warm JSON checksums: `a326d9248828961830c0e385c0636cf80ebb5e18f5104cd5b138fca60b5cb773` and `0f6555d3076913103b2f28139b0ef6b41e66cf9264263a4fe8ae16db60799ef4`.

The provider billing report for2026-11-22 (hourly, end2026-11-23) reports `$0.00512384` for this corrected app. Together with the original rendering trial's `$0.00682896`, total rendering-test usage cost is `$0.01195280`, within the approved cumulative$1 ceiling. These are provider usage costs; allocation to credits and billed resource seconds are not shown. Upload/provision/return overhead remains included in client wall time; neither first-call wall time nor its difference from warm time proves standalone cold-start latency.

The original trial below remains historical evidence. Recovery is resolved; no further rendering retry is required for this sample.

## Original trial

Provider usage report (`modal billing report --start 2026-11-22 --end 2026-11-23 --resolution h --json`) returned app `ap-hBizaJwtiLqxaV4B9cOusw`, environment `main`, interval start `2026-11-22T20:00:00`, cost `$0.00682896`. This is within the approved $1 ceiling; it is reported usage cost, not cash payment or credit-allocation evidence.

App `ap-hBizaJwtiLqxaV4B9cOusw` returned two rendered clips, then exited 1 because its warm-container assertion failed. Both MP4 files and response JSON are retained in `prototype/outputs/costs/modal-render-trial/`. The second file's historical name `warm` does not establish warm execution: its `sameContainerAsFirst` field is false.

| Measurement | First call | Second call, separate container |
| --- | ---: | ---: |
| Client wall seconds | 684.005965 | 521.663989 |
| Renderer wall seconds including native verification | 34.860569 | 38.281820 |
| Child CPU seconds | 69.64 | 77.98 |
| Output video seconds | 43 | 43 |
| Frames | 1,075 | 1,075 |

Both clips are 720x1280 H.264 with original AAC audio of42.986 seconds, within the existing25ms tolerance. Both match the saved frame schedule hash `945656e33dbe9062d037aa6077c8933c0d8c40c3abd5a0a6f89c24dc563d5d45`. Worker hash: `0eb76cad1cf8b09ab9a61edeaedfc9afa5efb49f4d2cd9c50b8722156fd75853`. Remote FFmpeg:5.1.9. Media hashes matched returned receipts and both files passed a fresh local full decode with errors treated as failures.

The client resubmitted302MB with each call; TCP counters established upload progress. The second call's transfer lasted much longer than the60-second container idle window, consistent with the observed container replacement. Client-minus-renderer time includes upload, provisioning and return overhead; it is not a standalone cold-start measurement.

Proposed recovery: keep the source bytes cached inside the first container and send only a small request for the second call. The prepared script uses a new exclusive attempt directory and fails explicitly if the container has been replaced. No revised run has started. Existing results establish two successful native renders but no warm-render measurement. Wait for owner input under the development prompt's error-recovery workflow.

The owner subsequently explicitly approved retrying the two calls. The revised `modal-render-trial-v2` run has now been launched with one source upload; its outcome remains pending. The previous attempt and its cost stay preserved.
