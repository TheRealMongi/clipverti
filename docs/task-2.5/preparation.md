# Task2.5 preparation

Task2.4 owner-approved complete. Task2.5 requires provider/sender DNS, authentication, rate limiting and login UI. Current spec has no approved login designs. Proposed device layouts/states prepared in design-proposal.md and login-design.svg; owner review pending. No application code written.

Connected Resend discovery: three existing verified domains, none clipverti.com; domain slots3/3, daily0/100, monthly1/3000. Read-only connector calls succeeded. No domain deletion, new domain attempt, plan change or email sent. Await owner provider route: another account with an available slot, another free provider, or quote paid upgrade first. Existing sender intended support@clipverti.com. DNS must preserve existing records and apply provider-supplied DKIM/SPF plus reviewed DMARC; do not invent keys or replace apex/mail records blindly.

Proposed auth approach: email OTP, cryptographically random six digits,10min expiry, hash keyed with a server secret; never store/log plaintext codes. Atomic consume-once verification and bounded attempts, per-email and per-IP rate limiting, generic responses; rotating random session tokens stored hashed with expiry, Secure/HttpOnly/SameSite cookies, origin checks on mutations and safe relative redirects. These are design intentions, not implemented guarantees. Exact schema/API changes must be reviewed and tested, including expiry, replay, concurrent verification, session invalidation and rate limits. No sends until exact test recipient is authorised. Email provider transport remains separate from auth for testability.

Task2.5 remains incomplete. Task2.9–2.10 token/component prerequisites must be resolved before login UI. Full objective, existing spending restrictions and ITERATE/Tasks4–6 gate retained.


Owner approved the prepared login design and directed use of a different signed-in Resend account. Design approval recorded in design-approval.json. Recheck actual connector inventory/capacity before mutating provider configuration; browser sign-in alone may not switch the connector.
