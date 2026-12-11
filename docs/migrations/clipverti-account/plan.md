> **Latest owner direction:** domain-only migration now applies. See [active scope](domain-only-scope.md) and domain-only-execution-plan.json. Earlier full-service inventory sections below are historical; Worker/R2 migration is excluded.

# Clipverti Cloudflare account migration

Owner requested moving clipverti.com and its related services to sandiledlmn@gmail.com on 2026-12-08. This is a prerequisite work stream within Task 2.2, not a new product goal. Task 2.2 remains incomplete and the quality gate remains ITERATE.

## Confirmed scope and access

- Destination: sandiledlmn@gmail.com, Cloudflare account 7f5b0b8b0b9a6b6ff21ca2ef97a34476. Connector sees this account but no clipverti.com zone.
- Source: owner's currently signed-in account holds the domain; its identity, account ID and zone ID are not yet accessible. Browser access host is unavailable. Source connection and registrar access requested; do not request passwords or keys in chat.
- Intended final layout: landing clipverti.com, app app.clipverti.com; contacts support@, legal@ and takedown@clipverti.com. These intended addresses do not establish existing mailboxes or delivery.
- Public RDAP identifies Cloudflare, Inc. as registrar. Registration date is 2026-10-13; current status includes client transfer prohibited. Registrar eligibility must be verified in the source dashboard; this status alone is not treated as proof that an internal account move is blocked.
- Public nameservers are frida.ns.cloudflare.com and nikon.ns.cloudflare.com. Saved DNS includes the Google site-verification TXT value. Queried apex A/AAAA/MX/CAA/DS, app/www CNAME and _dmarc TXT had no answers. This is a partial public baseline, not a complete DNS export or proof that no services exist.

Evidence: public-baseline-2026-12-08.json and destination-preflight-2026-12-08.json. No account, registrar, DNS, subscription or deployment mutation has been performed.

## Inventory before cutover

After source access is restored, export all DNS records with names, original origin targets, priorities, TTLs, proxy status and provider-specific settings. Public lookups cannot recover every record or a proxied origin. Keep a protected source snapshot and a complete restoration mapping.

Inventory only Clipverti-related resources and dependencies: zone settings, redirects/rules, SSL configuration and certificate needs; Workers/Pages deployments and custom domains; R2 objects, D1 data, KV, Queues/Workflows and bindings; email routing destinations/rules and external mail or sender providers; access policies, scheduled jobs, webhook callbacks, relevant credentials and registrar settings. Mark each as present, absent after verified inventory, external/retained, or unknown. Do not migrate unrelated projects just because they share the source account.

For each present item, record source ID, destination mapping, code/data export method, secret replacement method, verification and rollback dependency. Do not write private key/secret values into this public documentation. Recreate secret bindings securely in the destination; do not assume existing credentials remain valid across account IDs. Large/private data copies or paid service requirements need concrete scope before execution; existing prototype spending limits are not a migration budget.

Destination naming checks found no clipverti-named Workers or R2 buckets, but differently named resources could still be related. Pages preflight is incomplete: the API rejected page=1/per_page=100 with HTTP 400, error 8000024. Proposed bounded read-only recovery: use documented/default pagination, then record all relevant names. No retry has been performed; retain dev-prompt.md's recovery approval requirement.

## Transfer sequence to finalise from actual inventory

1. Obtain and verify source identity and zone access, complete exports and resource mapping, and determine which existing services must stay available during the move.
2. Prepare the destination zone and related service copies from verified source configuration, retaining existing service endpoints until their replacements work. Reconcile local app configuration and bindings against destination IDs. Avoid automatic DNS discovery as a substitute for the source export.
3. Verify destination data, application behavior, mail routing and certificates through suitable pre-cutover endpoints where possible. Document what cannot be verified until activation and a recovery path for it.
4. Follow the applicable Cloudflare Registrar inter-account move process, with the source and destination confirmations, eligibility checks and any required coordinated DNSSEC/zone-hold changes. This is not a transfer to a different registrar. Do not apply generic external-registrar nameserver instructions to this registration.
5. After cutover, verify authoritative DNS, registration/account ownership, HTTP/HTTPS, approved app and landing origins, sender/recipient routing, callbacks, access isolation, data counts and background work against the actual inventory. Re-enable any deliberately changed protections after the required checks.
6. Retain source exports and avoid premature deletion or subscription cancellation. Clean up obsolete bindings/resources only after validation and a specific cleanup scope; do not assume that registrar reversal is available as immediate rollback.

## Current vendor requirements

Cloudflare's [domain-move guide](https://developers.cloudflare.com/fundamentals/manage-domains/move-domain/) calls for exporting DNS and recreating settings/certificates, with coordinated DNSSEC/zone-hold handling. Its [Registrar inter-account guide](https://developers.cloudflare.com/registrar/account-options/inter-account-transfer/) requires confirmation in both accounts, says configuration does not move with registration, and describes a 30-day transfer lock after the move. Consequently, source backups and destination readiness must precede the final registration move. Any security-sensitive browser action retains its required action-time confirmation.

## Current exit and outstanding work

Proceed once source access makes an exact inventory and cutover plan possible. Do not start a blind move or delete the old zone. Migration is complete only when registration, DNS and every inventoried Clipverti service are verified in the destination or explicitly recorded as retained externally, with unresolved exceptions reported.

The separate local compiler-API recovery remains prepared and unapplied. This migration instruction does not silently approve that build retry. No new quality trial, launch, paid plan or purchase is authorised by this document.

## OAuth reconnection checkpoint

Owner requested reconnection help. Existing local MCP server name cloudflare confirmed. Started codex mcp login cloudflare; owner completed authorization and session 31271 exited 0 with successful-login confirmation. Rechecked the already-running tool connection: it still identifies sandiledlmn@gmail.com, exposes only destination account 7f5b0b8b0b9a6b6ff21ca2ef97a34476, and returns no clipverti.com zone. New OAuth completion is confirmed, but source-zone access is not. Active client may require restart to load refreshed credentials; do not infer that the owner chose the wrong account. No credential/token values or authorization URLs saved here. Await client refresh, then verify identity and source zone again before migration. No live domain or service changes.

## Refreshed connection: source identity confirmed, zone scope missing

After client refresh, whoami identifies oligasibanda@gmail.com; account listing confirms d56cccf2b181b6c1d811625edee7f83f. This confirms the account switch, not yet ownership/visibility of clipverti.com. Zone lookup returns HTTP 403 and explicitly requires zone.read (Zone Read). Prepared reconnect with this read-only scope; await owner approval before new authorisation. No repeat zone lookup, DNS change, transfer or other mutation. Destination remains sandiledlmn@gmail.com / 7f5b0b8b0b9a6b6ff21ca2ef97a34476. Evidence: source-access-check.json.

## Approved Zone Read reauthorisation completed

Owner approved adding zone.read. Ran codex mcp login cloudflare with existing user:read/account:read/offline_access plus zone.read; owner completed OAuth and session 44579 exited 0 with successful-login confirmation. Already-running connection still returns HTTP 403 requiring zone.read on the exact clipverti.com query. Scope grant is not yet verified in the live client; refresh it before concluding grant failed or requesting further permissions. No repeated authorisation or domain mutation.

## Source domain confirmed after connection refresh

Zone Read now works. Confirmed active clipverti.com zone d764ee8204501051b093a9789d2eb368 in oligasibanda@gmail.com account d56cccf2b181b6c1d811625edee7f83f; nameservers frida/nikon match public baseline. A bounded batch of independent inventory reads was denied HTTP 403: DNS records/DNSSEC need dns.read; settings/email-routing settings need zone-settings.read; Worker routes need workers-routes.read. These are additional read-only permissions beyond zone.read. No denied request was retried. Prepare one combined read-only inventory authorization request rather than repeat separate flows. No write permission, transfer, DNS or service changes. Updated source-access-check.json and retained its pre-confirmation snapshot.

## Source zone inventory now readable

After approved combined reauthorisation and client refresh, all six independent reads succeed: zone, complete DNS list (two records over one page), DNSSEC, zone settings, Worker routes and email-routing settings. Source zone active; DNSSEC disabled; email routing unconfigured/disabled. Saved full authenticated snapshot and checksum reference. Existing Google verification TXT must be preserved. Additional AAAA 100:: record for vertistudio.clipverti.com is read-only/Worker-managed with origin_worker_id 841f5acf88b9ad0b29572d4147ff98fc9e779d24. Empty legacy Worker routes do not establish absence of a Worker custom domain. The BIND export succeeds but omits this managed record, so it is not a complete account/service migration backup. No ordinary AAAA copy should be used to recreate that Worker association.

Next actual dependency: identify the Worker/custom-domain mapping and export its code/configuration/binding metadata. Installed API spec requires Workers Content Read-Only for the code download and accepts it for custom-domain/settings reads. Proposed extra scope workers-scripts.content_read, preserving already approved scopes; not yet requested or approved. No Worker permission failure/retry, live changes or build recovery performed. Read-only scope recovery is resolved; migration remains incomplete pending the Worker and any dependencies it reveals.

## Worker access verified; archive validation and R2 inventory pending

Workers Content Read now works. Custom domain maps to verti-studio. Settings and the complete untruncated multipart download are saved privately under .cache/migrations/clipverti-source (directory 0700; files 0600); public documentation contains hashes/references only. Initial truncated preview is superseded by the complete 96,343-character archive. Settings bind RELEASES to verti-studio-releases and name PUBLISH_TOKEN as secret_text; secret value remains unavailable. Read-only code inspection confirms these two binding references.

Local extraction validator failed because it expected one part: actual export contains worker.js (40,284 bytes) and worker.js.map (55,710 bytes). No extracted modules written or live source executed. Prepared exact two-part-safe extraction/validation snapshot and stopped; docs/recovery/task-2.2-worker-export/proposal.md. Separately, five R2 inventory reads denied 403; no retry. Official R2 permission documentation supports Workers R2 Storage Read; propose read-only authorisation before bucket/object inventory, not copying. No live changes or new spending authority. Await owner approval of local correction and R2 read access.

## Destination prepared on the Free plan

Browser sign-in verified as Sandiledlmn account 7f5b0b8b0b9a6b6ff21ca2ef97a34476. Created clipverti.com destination zone with manual DNS entry and selected Free $0. Saved exactly the original apex Google verification TXT content, DNS only, original 3600-second TTL; verified one DNS row in the UI. No managed vertistudio host copied. Activation screen assigns cora.ns.cloudflare.com and kanye.ns.cloudflare.com; no nameservers were changed and the “I updated my nameservers” button was not used. Destination overview shows Invalid nameservers / Free, consistent with pre-cutover staging. Source API recheck still active in oligasibanda account with frida/nikon. No source transfer request, paid plan/renewal or Worker/R2 modification.

Destination state and exact DNS payload saved. Next source-side Registrar move needs browser sign-in as oligasibanda@gmail.com; the destination user menu is open with Log out available. After source-side request, destination acceptance will remain necessary. Migration and Task 2.2 are not complete.

## Source move prepared, not submitted

Verified source browser identity/account after owner sign-in. Opened Registrar Move to another account, entered verified destination ID 7f5b0b8b0b9a6b6ff21ca2ef97a34476 twice, and advanced to the final source acknowledgement page. Both checkboxes remain unchecked and Submit remains unclicked. Cloudflare asks explicit acknowledgement that the domain leaves source management and that its existing zone/services/plans/configuration will not transfer. Destination Free zone/TXT already prepared. Owner action-time approval requested for checking acknowledgements and submitting the source request; destination acceptance remains separate. No source transfer request, purchase, renewal, nameserver or old Worker/R2 change occurred. Evidence: source-move-ready-for-approval.json.

## Source request submitted with owner approval

Owner answered yes to checking both source acknowledgements and submitting the exact prepared domain-only move. Rechecked source account/clipverti.com dialog; checked acknowledgement1/2, verified Submit enabled, and clicked Submit once. Dashboard now shows Pending Account Move Out and Cancel account move. Source request is confirmed; registration transfer is not complete until destination acceptance. No paid plan, early renewal, manual nameserver change, Worker/R2 mutation or source deletion. Source-move-submission.json records evidence. User menu opened for sign-in as destination sandiledlmn@gmail.com; accept/review the incoming move next.

## Destination incoming request ready for acceptance

Verified browser is Sandiledlmn account 7f5b0b8b0b9a6b6ff21ca2ef97a34476. Registrations lists clipverti.com / Pending Account Move In. Its Manage link opens Registrar Action Center, showing the exact incoming domain request and Accept/Reject controls. Request display: started December 8, 2026; expires December 13, 2026 1:54 AM (as displayed, timezone not separately verified). Accept has not been clicked. Prepared action-time confirmation for final acceptance, including destination renewal responsibility and documented 30-day transfer lock. Domain-only scope and verified destination Free/TXT configuration retained; old Worker/R2 excluded.

## Destination accepted; registration moved, DNS propagation pending

Owner explicitly approved the exact destination acceptance including renewal responsibility and 30-day transfer lock. Rechecked incoming clipverti.com in destination account, clicked Accept once. Action Center confirms “clipverti.com move accepted”. Destination Registrations now shows Active, same Oct 13 2027 expiry. Zone ID 6f996bb3f5775d1390e28abbd18b73c7; Free plan retained. Requested Check nameservers now once; zone overview still waits for propagation. Independent .com registry DNS query already delegates to cora/kanye; authoritative cora returns exact original Google TXT with TTL 3600. Local recursive DNS still caches frida/nikon, so do not claim propagation complete. No paid plan, renewal purchase, Worker/R2 migration/deletion or manual nameserver edit. Registration move succeeded; final zone activation remains pending. Evidence: registration-move-result.json and dns-after-acceptance.json. Task 2.2 and full dev-prompt objective remain incomplete; local compiler-API correction still awaits separate approval.

## Domain-only migration verified complete

Owner requested retry and proceed after the previous read-only overview navigation was not executed because automatic approval review hit its usage limit (not an unsafe-action determination). Retried the same navigation successfully. Destination overview now confirms “Your domain is now protected by Cloudflare”; Registrar status Active in sandiledlmn account, same expiry previously verified. Local recursive DNS now returns cora/kanye and both authoritative servers return original Google TXT/TTL 3600. Domain-only migration is verified complete; no app/landing deployment claim. Free plan retained; old Worker/R2 not migrated or deleted. Saved migration-completed.json and updated execution state. Continuing Task 2.2 local prepared compiler recovery under owner retry/proceed direction, with original single-build/local-only limits; no new paid/provider authority or quality trial.
