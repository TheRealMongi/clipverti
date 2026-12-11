# Task2.6 sanitized tail startup correction

Diagnostic implementation passes all79 tests, lint, format and workspace types; build/deploy succeeded. Preview diagnostic version d6e9f907-9a31-41a7-9e1d-9f278c8642d7, startup283ms. No production changes.

The sanitizing reader exited before sign-in with zero events, but its wrapper reported exit0 without the child exit code. Exact child startup failure is unestablished because stderr was intentionally discarded. Source inspection also found a configuration defect: WRANGLER_LOG_PATH=/dev/null is interpreted as a directory (Wrangler appends a .log filename unless the path already ends.log), not as a disk-log disable switch. The installed Wrangler explicitly supports WRANGLER_WRITE_LOGS=false for disabling disk logs.

Proposed helper-only recovery:
- Set WRANGLER_WRITE_LOGS=false and remove WRANGLER_LOG_PATH from the child environment. Keep stdout JSON parsing and raw stderr suppression; no raw request metadata is saved or printed.
- Report child exit status and treat early exit as failure rather than success. Record only bounded generic startup status, never raw stderr.
- Run the reader in a tracked PTY session and confirm it remains active before login. Keep180-second bound and process-group cleanup.
- Rerun sanitizer self-test, start reader once, then use the original still-unused single preview Google sign-in retry if ready. If reader fails again, stop; do not consume OAuth retry blindly.

No Worker source changes, rebuild, credential creation, extra emails or new OAuth retry allowance. The originally approved one fresh retry remains unused.
