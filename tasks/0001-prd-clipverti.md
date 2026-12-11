# PRD: Clipverti

**Status:** Draft v1.4 · **Date:** 2026-10-14 · **Owner:** Mongi

**Product name and domain.** The product is called **Clipverti**, written as one word. The domain is **clipverti.com**. Version 1.4 renamed the product from "Vertical Studio Web" and chose shadcn/ui as the component library (Section 7.3).

Values marked **(proposed)** are starting points to be confirmed after the cost and quality tests described in Section 9. Anything not marked is a decision already made.

---

## 1. Introduction / Overview

Clipverti is a web app that turns one long video into short, ready-to-post clips for TikTok, Instagram Reels, Facebook, YouTube Shorts, X, and LinkedIn. A user uploads a video, picks the platforms they post to, and receives a set of suggested clips with captions that they can quickly review, fix, and download.

**The problem.** Small businesses and marketers have long videos (webinars, interviews, podcasts, event recordings, product demos) and little time or editing skill. Existing tools are built around monthly subscriptions in US dollars, a dense feature set, and desktop-style workflows. Occasional users find them confusing and poor value, and mobile use is awkward.

**The product's edge** is not a longer feature list. It is:

1. A radically simple three-step flow (Upload, Pick platforms, Review and download).
2. Pay-as-you-go prepaid packs instead of a subscription.
3. Two equally well-designed experiences: a proper desktop web app and a mobile-app-like experience in a mobile browser.
4. Per-platform presets that reflect each platform's rules (length, safe zones, caption style, suggested post copy).

**Origin.** The project grew from an earlier desktop converter (its working name was "Vertical Studio", which is not the name of this product) that wrapped FFmpeg. That app is not being ported. Its FFmpeg preset and filter logic may be reused in the render stage.

**Goal in one sentence:** let a non-technical person turn a long video into good, ready-to-post clips in a few minutes, from any device, paying only for what they use.

---

## 2. Goals

1. **Time to first clip:** a new user with a video ready reaches downloaded clips within 10 minutes of signing up, with no help. **(proposed)**
2. **Usable picks:** at least 60% of suggested clips are kept (not removed) by users in review. **(proposed; validate against the script prototype first)**
3. **Second purchase:** at least 30% of users who buy a first pack buy a second within 60 days. **(proposed)**
4. **Cost discipline:** the measured processing cost per source minute leaves a gross margin of at least 60% at the lowest pack price. **(proposed)**
5. **Parity across devices:** the share of users who complete the three-step flow on a phone is within 10 percentage points of those who complete it on a desktop. **(proposed)**
6. **Simplicity:** no screen in the main flow shows a technical term (bitrate, codec, frame rate) by default.

---

## 3. User Stories

**Primary user: small business owners and marketers**

- As a marketer, I want to upload a webinar recording and get a handful of short clips so that I can post consistently without learning an editor.
- As a business owner on my phone, I want to upload a video from my gallery and share the finished clips straight to WhatsApp or Instagram so that I can post between meetings.
- As an occasional user, I want to buy a small pack of credits once and use it whenever I need so that I am not paying a monthly subscription.
- As a marketer, I want to tick the platforms I post to and have the clips sized, timed, and captioned correctly for each so that I do not need to know each platform's rules.
- As a user, I want to fix a wrong word in a caption by tapping it and typing so that the clip is ready without opening another tool.
- As a user, I want to choose whether the clip keeps its original audio, uses my voiceover, or uses library music so that I can adapt the clip to my brand.
- As a marketer on a laptop, I want to review many clips at once on a grid with a timeline and keyboard shortcuts so that I can finish a batch quickly.
- As a user with a poor connection, I want my upload to resume if it drops so that I do not start again from zero.
- As a user who already has captions for my video, I want to upload them so that the clips use my own wording.

**Secondary user: the product owner (admin)**

- As the owner, I want to see the cost of each processing job so that I can check my margins.
- As the owner, I want to disable an account and remove content when a valid takedown request arrives so that I can meet my legal obligations.

---

## 4. Functional Requirements

Priority: **Must** = required for version 1 launch. **Should** = target for version 1, can slip to 1.1.

### 4.1 Accounts and access

1. **Req 1 (Must):** The system must let a user sign up and log in with an email address using a one-time code or magic link. No password is required.
2. **Req 2 (Should):** The system should also offer sign-in with a Google account.
3. **Req 3 (Must):** The system must show each user only their own projects, clips, and credit balance. No user may access another user's media by guessing a URL.
4. **Req 4 (Must):** The system must let a user delete their account and all stored media.

### 4.2 Upload and projects

5. **Req 5 (Must):** The system must let a user upload a video file by drag-and-drop or file picker on desktop, and by picking from the gallery or files on a phone.
6. **Req 6 (Must):** Uploads must go directly from the browser to object storage using resumable (multipart) uploads, so a dropped connection resumes instead of restarting.
7. **Req 7 (Must):** The system must show plain-language upload progress and must continue or resume automatically when the connection returns.
8. **Req 8 (Must):** The system must reject files that are not valid video, files over the maximum size, and videos over the maximum duration, with a clear message saying what to do. Maximum size 5 GB and maximum duration 90 minutes. **(proposed)**
9. **Req 9 (Must):** The system must keep the screen awake during a mobile upload where the browser allows it, and must show a reminder not to leave the page.
10. **Req 10 (Must):** Each upload creates a **project** listing the source video, its status, its clips, and the credits used.
11. **Req 11 (Should):** The system should let a user open a project later from any device and see the same clips and edits.
61. **Req 61 (Must):** Before processing starts, the system must show a short confirmation that the user owns the video or has permission to use it, and the user must confirm it by ticking a checkbox that starts unticked, with the action that starts processing disabled until it is ticked. Suggested wording (from the design reference, for lawyer review): "I confirm that I own this video or have full commercial permission to clip it." The system must record the user, the time, the project, and the version of the wording shown, and must refuse to start processing for any project without a recorded confirmation. This applies to every source of video.
62. **Req 62 (Should):** The user may optionally upload an English caption file (.srt) with the video. When one is provided, the system should skip speech-to-text and use the supplied text, running alignment against the audio to get word-level timings (falling back to even timing within each caption line if alignment fails). Speaker labels may still need to be generated. The system must validate the file (size limit, UTF-8 encoding, readable timestamps) and show a plain message if it cannot be used, then fall back to normal transcription.

*Req 61 to 64 are numbered out of order so that earlier requirement numbers stay stable.*

### 4.3 Platform selection

12. **Req 12 (Must):** After upload, the system must show a platform selection where the user ticks one or more of: TikTok, Instagram Reels, Facebook, YouTube Shorts, X, LinkedIn. On desktop this may share one screen with the upload; the mobile design decides whether it is a separate step.
13. **Req 13 (Must):** Each platform has a **preset** stored in configuration (not hard-coded in screens) holding: aspect ratio, target clip length range, safe-zone margins for captions, caption style, and suggested title and hashtag style. Preset values must be confirmed against each platform's current rules at build time and rechecked quarterly.
14. **Req 14 (Must):** Defaults must be automatic. The user should not need to change any setting to get usable clips.
15. **Req 15 (Should):** An "Advanced" drawer may expose clip length range and number of clips. It is closed by default.

### 4.4 Clip creation (processing)

16. **Req 16 (Must):** After the user starts processing, the system must run these stages in order, each retried independently on failure: ingest and proxy creation, transcription, analysis, clip selection, reframing, caption generation, and rendering.
17. **Req 17 (Must):** Transcription must produce word-level timestamps and speaker labels for English. If a caption file is supplied (Req 62), the system may use its text instead of speech-to-text.
18. **Req 18 (Must):** Analysis must detect scene and shot changes, silence, and faces.
19. **Req 19 (Must):** Clip selection must propose candidate clips of 20 to 90 seconds, each with a start, an end, a short hook line, and a rank. **(proposed range)**
20. **Req 20 (Must):** Clip start and end points must be snapped so that a clip never begins or ends mid-word, mid-sentence, or in the middle of a shot change.
21. **Req 21 (Must):** Reframing must produce a vertical crop that keeps the main speaker in frame, with smooth movement. When no subject is found, it must fall back to a blurred-background layout.
22. **Req 22 (Should):** When two people speak in turn, the system should use a split-screen layout or switch the crop to the active speaker.
23. **Req 23 (Must):** Cuts must be frame-accurate, which requires re-encoding the clip rather than copying the stream.
24. **Req 24 (Must):** The system must show plain-language progress such as "Finding the best moments…". It must not show percentages or technical stage names by default.
25. **Req 25 (Must):** The system must notify the user when clips are ready, by an in-app message and, if the user allowed it, a push notification.
26. **Req 26 (Must):** If a stage fails after retries, the system must tell the user, must not charge credits for the failed work, and must keep the project so it can be retried.

### 4.5 Review and editing

27. **Req 27 (Must):** The system must show suggested clips with thumbnail, duration, hook line, and captions, and let the user Keep, Remove, or Trim each one.
28. **Req 28 (Must):** On desktop, the review screen must show a clip grid, a timeline, and an inspector panel in one view, with multi-select and keyboard shortcuts.
29. **Req 29 (Must):** On mobile, the review screen must show swipeable full-screen clip cards, with bottom sheets for trim, captions, and audio.
30. **Req 30 (Must):** Trimming must let the user move the start and end points by dragging on the transcript or a timeline, snapping to word boundaries.
31. **Req 31 (Should):** The user should be able to swap the crop (for example, move the frame to the other speaker).
32. **Req 32 (Must):** The system must show one preview per clip, not one per platform, unless the user opts in to platform-specific edits.

### 4.6 Captions

33. **Req 33 (Must):** The system must burn word-highlighted captions into each clip using the platform preset's caption style.
34. **Req 34 (Must):** The user must be able to tap or click a word in the caption, type a correction, and see the caption timing update automatically.
35. **Req 35 (Should):** The user should be able to switch between a small set of caption styles (for example, three).
36. **Req 36 (Should):** With the user's permission, the system should store caption corrections as data for improving future transcription.

### 4.7 Audio

37. **Req 37 (Must):** The system must offer four audio choices for each clip: Keep original (default), Replace with my audio, Add music, Mute.
38. **Req 38 (Must):** "Replace with my audio" must accept an uploaded audio file and a recording made in the browser.
39. **Req 39 (Must):** "Add music" must offer a small library of royalty-free tracks, with the music volume lowering automatically while someone speaks.
40. **Req 40 (Must):** The system must show a short notice that users are responsible for having the rights to any audio they upload.

### 4.8 Export and sharing

41. **Req 41 (Must):** The system must let the user download a single clip, or all clips at once ("Download all"), with each clip exported in the correct format for every platform selected.
42. **Req 42 (Must):** Exported files must be named predictably (project name, clip number, platform).
43. **Req 43 (Must):** On mobile, the Save and Share buttons must open the device's share sheet so clips can go directly to WhatsApp, Instagram, Facebook, and other apps.
44. **Req 44 (Should):** The system should suggest a title, description, and hashtags for each platform that the user can copy.

### 4.9 Credits, packs, and payments

45. **Req 45 (Must):** Processing must be charged in credits, where one credit equals one minute of source video processed. **(proposed)**
46. **Req 46 (Must):** The system must sell prepaid credit packs with no subscription, in US dollars, through a merchant-of-record payment provider so that sales tax and VAT are handled for the seller.
47. **Req 47 (Must):** The system must show the user how many credits a job will use and their balance before processing starts, and must not start processing without enough credits.
48. **Req 48 (Must):** Purchased credits must not expire. **(proposed; see Open Question 5)**
49. **Req 49 (Must):** The system must offer a small free trial allowance with watermarked, time-limited exports. **(proposed; allowance and expiry to be set after cost tests)**
50. **Req 50 (Must):** The system must record every credit purchase, spend, and refund so the balance can always be explained.
51. **Req 51 (Should):** Apple Pay and Google Pay should be available at checkout where the provider supports them.

### 4.10 Operations, safety, and legal

52. **Req 52 (Must):** The system must record, for every job, the processing cost by stage (transcription minutes, GPU seconds, render seconds) so cost per source minute can be measured.
53. **Req 53 (Must):** The system must limit free-trial abuse (for example, by limiting trials per email, device, and network).
54. **Req 54 (Must):** The system must provide an internal admin tool to look up a user, disable an account, and delete content when a valid takedown request is received.
55. **Req 55 (Must):** The system must publish Terms of Service (including that users must have rights to what they upload), a Privacy Policy, an Acceptable Use policy, a takedown contact process, and a repeat-infringer policy.
56. **Req 56 (Must):** The system must delete source videos and generated clips after a retention period shown to users. **(proposed: sources 7 days after processing, clips 30 days)** Upload confirmation records (Req 61) are not media and are kept separately so they can answer a takedown request. How long to keep them, and how that fits with account deletion (Req 4), must be decided with a lawyer (Open Question 15).
57. **Req 57 (Must):** Importing a video from a YouTube link is **not** included in version 1 (see Non-Goals).
63. **Req 63 (Must):** Every claim shown to users (accuracy figures, security or encryption statements, speed, clip counts, virality) must be verifiably true. Unsupported claims must not ship. Status indicators must be driven by real data.

### 4.11 Installability and responsiveness

58. **Req 58 (Must):** The app must be installable as a PWA, with a manifest and a service worker that caches the app shell.
59. **Req 59 (Should):** The system should offer push notifications. On iPhone, push works only after the app is added to the home screen, so the app should show a short, friendly install prompt.
60. **Req 60 (Must):** The app must provide two designed layouts (desktop and mobile), not one layout that stretches or shrinks. See Section 6.
64. **Req 64 (Must):** The app must provide a light theme and a dark theme. It follows the device setting by default, the user can switch in the account menu, the choice is remembered, and the page must not flash the wrong theme while loading. Both themes use the same components, driven by semantic design tokens.

---

## 5. Non-Goals (Out of Scope for Version 1)

- Importing videos from YouTube links. This is on hold until a lawyer has advised. Safer later options are neutral-host links (Drive, Dropbox, Vimeo, direct files) and import for verified channel owners.
- Languages other than English.
- Local currencies and local payment methods. Version 1 uses US dollars with cards and wallets. Local methods are added one country at a time later.
- Subscriptions or an unlimited plan.
- Direct posting or scheduling to social platforms.
- Team workspaces, multiple seats, brand templates, and an API.
- AI dubbing and translation.
- A full timeline editor with multiple tracks, effects, or B-roll.
- A native mobile app. The web app is the product; wrapping it in a native shell is a later option.
- Virality scores or growth analytics.

---

## 6. Design Considerations

**Principle: two first-class experiences.** Desktop and mobile are equally important. Neither is designed first and adapted. Shared foundations (API, data model, design tokens, core components) are common; layouts and interactions are designed separately.

**How the team works:**

1. Design every screen twice, desktop and mobile, at the same time, before building either.
2. Give each device a hero screen. Desktop: the review editor (grid, timeline, inspector, shortcuts, bulk actions). Mobile: swipeable clip cards with bottom sheets and a share sheet.
3. A feature is done only when it works well on both devices. Skipping one device is a written decision with a reason.
4. Test the three-step flow with real people on a laptop and on a phone, using the same task.

**The three-step flow:**

1. **Upload** (drag and drop, or pick from the gallery).
2. **Pick platforms** (tick the ones you post to).
3. **Review and download** (grid of clips, Keep / Remove / Trim, Download all).

**Plain language and automatic defaults.** Hide technical terms. Use an Advanced drawer that most users never open. Show progress as sentences, not percentages.

| | Desktop | Mobile browser |
| --- | --- | --- |
| Navigation | Top navigation bar | Bottom tab bar |
| Review | Clip grid, timeline, inspector; compare clips side by side | Swipeable full-screen cards; bottom sheets |
| Speed | Keyboard shortcuts, multi-select, bulk actions | One-handed, thumb-reachable controls |
| Input | Drag-and-drop | Gallery picker |
| Output | Bulk export | Share sheet |

**Responsive details:** layouts must respect device notches and home indicators, use large touch targets on mobile, and support hover states and keyboard use on desktop.

**Accessibility:** meet WCAG 2.2 AA colour contrast in both light and dark themes, support keyboard navigation on desktop, and label controls for screen readers. **(proposed)**

**Limits of a web app to design around** (test on real iPhones and Android phones):

- A browser tab usually cannot keep uploading in the background. Keep the screen awake, show clear progress, and resume automatically.
- On iPhone, downloads from a web app generally go to Files. Saving to Photos goes through the share sheet, so design the Save button around it.
- Push notifications on iPhone work only after Add to Home Screen.

**Design system:** see the separate design spec, `/tasks/0001-design-spec-clipverti.md`, with reference files in `/tasks/design/`. It adopts the supplied reference, pending decision D1 on visual direction. Only the desktop New Project screen has been designed so far, in light and dark.

**Component library:** the interface is built with **shadcn/ui** (Radix primitives and Tailwind CSS). Use its components for every standard control (button, input, checkbox, switch, dialog, sheet, drawer, tabs, menu, slider, and so on). Build a custom component only when shadcn/ui has none that fits (for example the step indicator, the review timeline, and the trim control). The design tokens drive shadcn/ui's theme variables, so both themes work with the same components. The design spec, Section 4.4, has the rules.

---

## 7. Technical Considerations

### 7.1 Language and hosting

- **Language:** TypeScript for the web app, API, and workers.
- **Hosting:** Cloudflare for the web app, API, and storage, to stay on serverless infrastructure with low fixed cost.
- **Heavy processing:** a pay-per-use GPU provider (for example Modal or RunPod; to be chosen after cost tests). Cloudflare Workers cannot run long video jobs or GPU models, so transcription, vision, and rendering run on the processing provider and report back to the Cloudflare side.

### 7.2 Architecture (high level)

```
Browser (PWA)  <->  Web app + API (Cloudflare)  ->  Billing (merchant of record)
   |                       |
   | direct upload         | enqueue jobs
   v                       v
Object storage (R2)  <-  Job queue (Cloudflare Queues / Workflows)
   ^                       |
   |  read and write media v
   +------------  Processing workers (CPU + GPU, pay-per-use provider)
```

Uploads go straight from the browser to object storage. The API queues each pipeline stage as a job. Workers read and write media in storage. Billing talks only to the API.

### 7.3 Suggested components (confirm during build)

| Concern | Suggestion | Notes |
| --- | --- | --- |
| Web app | A TypeScript framework deployable on Cloudflare (for example Next.js via OpenNext, or a lighter framework) | Two layout shells, one codebase |
| UI components | shadcn/ui (Radix primitives, Tailwind CSS v4), with lucide-react icons. Decision made | The CLI copies component source into `apps/web/src/components/ui/`, so the team owns and can edit it. Components read semantic tokens (design spec Section 3) |
| Database | Cloudflare D1 (SQLite) | Move to Postgres via Hyperdrive only if limits are hit |
| Object storage | Cloudflare R2 | No egress fees, which matter for video |
| Orchestration | Cloudflare Queues with Workflows (or Durable Objects) | Each stage retries independently |
| Progress to browser | Server-sent events or polling | Plain-language messages |
| Transcription | A speech-to-text model on the processing provider | English only in v1; test accuracy first |
| Clip selection | An LLM given the transcript and analysis signals; Groq is the preferred LLM provider | Validate pick quality on real videos before committing |
| Vision | Face detection and active-speaker detection on GPU workers | |
| Rendering | FFmpeg on the processing provider | Reuse preset and filter logic from the desktop app |
| Payments | A merchant of record (Paddle or Lemon Squeezy) or Stripe with tax handling | US dollars first |
| Auth | Email one-time code or magic link; optional Google sign-in | |
| Email | Transactional email provider | For login codes and "clips are ready". Send from a clipverti.com address, with SPF, DKIM, and DMARC set up |
| Domain | clipverti.com, with DNS on Cloudflare | Read the app address from configuration. Never hard-code it. See Open Question 16 for the address layout |

### 7.4 Data (main entities)

- **User:** id, email, created date, credit balance reference.
- **Project:** id, user, title, source file reference, duration, status.
- **Clip:** id, project, start, end, hook line, rank, status (suggested, kept, removed), caption data, audio choice.
- **Job:** id, project, stage, status, attempts, cost by stage.
- **CreditLedger:** id, user, type (purchase, spend, refund, trial), amount, reference. The balance is always the sum of the ledger.
- **ConsentRecord:** id, user, project, wording version, timestamp.
- **Platform preset:** configuration values per platform.

### 7.5 Constraints and rules

- **Security:** media access only through short-lived signed URLs, checked against the owning user. Validate files with a media probe before processing. Rate-limit uploads and job starts.
- **Reliability:** every stage must be safe to retry without double-charging credits. Spend credits only when a job completes, or hold and release them.
- **Retention:** delete media on schedule (Req 56). Privacy matters because videos contain faces and voices.
- **Internationalisation:** keep all user-facing text in a translation layer from the start, even though version 1 is English only.
- **Observability:** log each job's stage, duration, and cost.
- **FFmpeg licensing:** FFmpeg built with libx264 is under GPL. Running it on your own servers is generally different from shipping it in an installed app, but confirm with a lawyer.
- **Platform rules:** keep presets in configuration and re-verify them quarterly.

### 7.6 Build order recommendation

Prove clip quality with a script on about 10 real long videos before building any interface. Then measure cost per source minute on about 20 varied videos before setting pack prices.

---

## 8. Success Metrics

| Metric | Target | How measured |
| --- | --- | --- |
| Time to first downloaded clip | Under 10 minutes for new users (proposed) | Timestamps from signup to first download |
| Clips kept in review | At least 60% (proposed) | Kept versus removed |
| Second pack purchase | At least 30% within 60 days (proposed) | Credit ledger |
| Gross margin on lowest pack | At least 60% (proposed) | Pack price versus job cost records |
| Flow completion, phone vs desktop | Within 10 points of each other (proposed) | Funnel by device type |
| Failed jobs | Under 3% after retries (proposed) | Job records |
| Support requests per 100 projects | Track and reduce | Support inbox |

---

## 9. Open Questions

1. **Clip quality:** is the script prototype's selection close enough to an editor's picks to proceed? Run it on about 10 real videos first.
2. **Cost per source minute:** what does each stage cost on about 20 varied videos, and what pack prices follow?
3. **Transcription accuracy:** what is the acceptable word error rate in English after the click-to-fix step?
4. **Launch country:** which country first, so that payments and tax setup can be confirmed? Which merchant of record fits?
5. **Credit expiry:** should purchased credits never expire (the current plan), or expire after a long period to limit liability?
6. **Free trial:** how much allowance, and what limits stop abuse?
7. **Royalty-free music:** which licensed library, and what does it cost?
8. **Design system:** partly answered by the supplied reference (light and dark versions of one desktop screen). Still open: the visual direction (design spec decision D1), the Clipverti logo and app icon, the mobile designs, and the review, processing, credits, login, and project list screens.
9. **Platform presets:** what are each platform's current length limits, aspect ratios, and safe zones? Confirm at build time.
10. **GPU provider:** which provider, and does its cold-start time suit the "clips ready" experience?
11. **Cloudflare fit:** do D1, Queues, and Workflows cover orchestration needs, or is a different queue required?
12. **Legal review:** terms, takedown process, music rules for business accounts on each platform, and data privacy rules in the launch country.
13. **Competitors:** has any incumbent added pay-as-you-go packs, or a no-watermark small pack, since this PRD was written? Re-check before launch.
14. **Caption files and credits:** should supplying a caption file (Req 62) reduce the credits charged, since it lowers transcription cost? Alignment and speaker labels still cost something.
15. **Consent records:** how long should upload confirmations be kept, and how does that fit with deleting all of a user's data on account deletion?
16. **Domain layout — resolved by owner, 2026-12-08:** landing page at **clipverti.com**; app at **app.clipverti.com**. Support: **support@clipverti.com**; legal: **legal@clipverti.com**; takedown: **takedown@clipverti.com**. Keep preview on a separate address. Read these values from deployment configuration; app cookies and PWA scope belong to the app origin. These are approved intended addresses; DNS, mailbox delivery and HTTPS still need verification before publication.
