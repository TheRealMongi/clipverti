# Task2.5 sender DNS additions — approval pending

The reconnected Resend account has no domains and0/3 usage. Created clipverti.com, region eu-west-1, sending enabled/receiving disabled, tracking off. ID02d313f4-112f-4acb-8abf-97c5b32fbabf. Domain remains not_started/unverified.

Add exactly the four provider-returned records in resend-domain.json, plus a DMARC monitoring record:

| Type | Name | Value |
| --- | --- | --- |
| TXT | resend._domainkey | Exact public DKIM key saved in resend-domain.json |
| MX | send | feedback-smtp.eu-west-1.amazonses.com; priority10 |
| TXT | send | v=spf1 include:amazonses.com ~all |
| CNAME | rsend | send.forge.rmta.net |
| TXT | _dmarc | v=DMARC1; p=none; |

All DNS-only, automatic TTL. Exact executable data in dns-proposal.json. Authoritative read-back dns-before.json finds no existing records at these names; apex Google verification is present and must remain. Recheck live zone before mutation. Do not add a second SPF policy at the same name or replace any MX automatically. No receiving/inbox setup or apex MX change.

DMARC p=none establishes monitoring policy without rejecting legitimate mail during initial verification. It does not enforce rejection or prove delivery; stricter policy belongs after authenticated-mail validation. No report mailbox invented.

Owner approval requested because the Resend setup tool explicitly requires confirmation before adding its DNS records. After approval, add exact records through destination Cloudflare access, trigger the one provider check and observe result. Do not send any test email without an approved recipient, create broad credentials or upgrade. Preserve app-domain and other DNS records. Task2.5 remains incomplete.
