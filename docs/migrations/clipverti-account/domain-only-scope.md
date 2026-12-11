# Active migration scope: domain only

Owner clarified that only clipverti.com is needed now. This supersedes the earlier full-service migration scope, without changing the overall dev-prompt.md objective.

Move clipverti.com registration and prepare its destination DNS in sandiledlmn@gmail.com / 7f5b0b8b0b9a6b6ff21ca2ef97a34476. Preserve the existing apex Google verification TXT record from the hash-verified authenticated source snapshot. Use the Free zone plan; no new paid service or early renewal is authorised. Preserve source snapshots.

Do not migrate or delete verti-studio, verti-studio-releases, its contents or PUBLISH_TOKEN. The managed vertistudio.clipverti.com host will not be recreated in the destination, so it may stop working after the zone move. No source Worker, bucket or object deletion is requested. Worker export correction and R2 read permission are no longer prerequisites; do not apply/request them merely to continue this domain-only migration. Incomplete extraction verification remains documented, not reclassified as successful.

Browser access through Chrome DevTools now works, unlike the unavailable CUA host. Source dashboard confirms active registrar registration, expiry October 13, 2027, and a Move to another account wizard. Opened its introductory and destination-ID preparation screens only, then cancelled without entering/submitting a move. DNSSEC was already disabled. The destination zone must be prepared before submission. Public/current official Registrar instructions are linked in plan.md; retain the both-account confirmations and 30-day transfer-lock consequence.

The signed-in browser user is oligasibanda@gmail.com and cannot access the destination account dashboard. User menu is open with Log out available. Next manual prerequisite: sign into sandiledlmn@gmail.com in this same controlled Chrome browser. Then inspect the destination, prepare the Free zone with the saved TXT record, and return to the source move flow when the destination is ready. Do not blindly run a transfer-in to another registrar or change nameservers manually outside Cloudflare Registrar's applicable flow.

Exact prepared DNS payload and account IDs: domain-only-execution-plan.json. No domain transfer request, zone creation, DNS update, purchase or live service edit has occurred. Any final terms/security-sensitive confirmation retains its applicable action-time requirement. Task 2.2 completion and the separate compiler-API recovery remain pending.
