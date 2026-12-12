# Task 3.4 — read-only termination diagnostic

Status: prepared, not run. The one owner-approved build-only retry is consumed. Both attempts ended143/SIGTERM at Collecting build traces after compilation/types/static generation. Cause unknown; do not classify this as an application error, OOM or a supervisor deadline without evidence.

Inspect only:

1. Existing build/Next trace metadata: file sizes/timestamps and allowlisted event names/durations/stage completion; never dump tags, environment, credentials or request URLs.
2. Available memory, process limits and cgroup memory/termination counters, read-only. Current counters are supporting context, not proof that a particular attempt was killed.
3. Relevant accessible kernel/system event records around these attempts, summarized only as process/signal/resource events. Report permissions/unavailable records honestly; do not request privileged log access automatically.
4. Available command-session timing or supervisor metadata to determine whether an enforced deadline could explain the repeated stage termination. If not exposed, say unknown.

No new build/test/browser trial, package installation, source/config edits, process termination, uploads, external API calls, deployments or paid use. Finish with evidence-based cause or remaining uncertainty and one concrete proposed recovery. Any further build requires separate owner authorization.
