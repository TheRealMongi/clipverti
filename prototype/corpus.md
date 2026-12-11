# Task 1.1 — Prototype video corpus

Status: owner-supplied audio notes received on 2026-10-14. The current folder has ten videos, nine within the 30–90 minute range, spanning MP4, MKV, AVI, and RealMedia. Audio variation and owner-attested prototype permission are recorded for all nine eligible videos. The RealMedia lecture now has a verified recovered working copy. Task 1.1 is complete: the owner explicitly approved marking it complete on 2026-10-14.

## Source and permission record

- Source channel: [The Film Biz Show](https://www.youtube.com/@TheFilmBizShow).
- Channel ID: `UCqlB91evX1JCbQ4tLvdwLEA`.
- Owner asserted by the project owner: The Film Biz Show channel is theirs.
- Permission: on 2026-10-14 the project owner instructed the development assistant to try videos from this channel for the prototype corpus. This records authorization for prototype testing; it does not authorize publishing clips or using footage to train models.
- Access verification: on 2026-10-14 the existing signed-in Chrome session showed “Your channel” pointing to `@TheFilmBizShow`, plus “Customise channel” and “Manage videos”. The linked YouTube Studio content dashboard opened for this channel, and the Neo Moretlwe episode's details and owner Download menu were accessible.
- Evidence supports channel management access. Underlying rights to guest appearances, music, and any third-party footage were not independently verified.
- No passwords, cookies, session tokens, or signed download URLs are stored in this record.

## Initial ten candidate videos

All titles and displayed durations below were observed on the channel's home page. Durations are rounded YouTube labels, except for the Neo episode's player time; exact eligibility must be checked from downloaded media. Ownership and prototype authorization refer to the channel-level record above for every row.

| ID | Video | Displayed duration | Intended coverage |
| --- | --- | --- | --- |
| TFBS-01 | [40. Neo Moretlwe Believes That Marketing is What Comes Between Us and Our Success in Film](https://www.youtube.com/watch?v=XchWDRBexsQ) | 1:08:33 | Marketing interview |
| TFBS-02 | [FAME WEEK SPECIAL — Jackie Jackson — Championing Jamaican Creativity and Global Collaborations](https://www.youtube.com/watch?v=Tss9e7Lzxsg) | 42 minutes | Event interview |
| TFBS-03 | [36. Intimacy Coordinator Keneilwe Matidze Speaks Everything Intimacy & Safety to Make Good Stories](https://www.youtube.com/watch?v=aP4tzkV9zYY) | 1 hour, 24 minutes | Longer interview |
| TFBS-04 | [FAME Week SPECIAL — David Max Brown’s Journey and Vision for South African Cinema](https://www.youtube.com/watch?v=5m2aEr3fHfs) | 31 minutes | Near lower duration bound; event interview |
| TFBS-05 | [10. "Smart Casuals" Director Zwo Farasani: Authentic Filmmaking, Writing About Love & Mental Health](https://www.youtube.com/watch?v=6EpJWT8yHjI) | 53 minutes | Director interview |
| TFBS-06 | [04. Filmmaker — Pheello PJ Makosholo — Disruption, respecting audiences & distribution methods](https://www.youtube.com/watch?v=d44fkzSeCes) | 54 minutes | Earlier-season interview |
| TFBS-07 | [18. Vuyo Dabula — Getting into Character, Honouring Storytelling & Reminiscing on Past Work](https://www.youtube.com/watch?v=teif61cc10M) | 1 hour, 15 minutes | Actor interview |
| TFBS-08 | [01. Meet Minki Mazibuko-Thulo, a Harvard Alumni and a Global Film Expert](https://www.youtube.com/watch?v=cSwe8KZ1MFc) | 46 minutes | First-season interview |
| TFBS-09 | [23. "Woman King" Casting Team Christa Schamberger and Ben Tjibe Coach Us on the Power of a Good Cast](https://www.youtube.com/watch?v=ko1hgtGeAfA) | 1 hour, 29 minutes | Multiple named guests; near upper duration bound |
| TFBS-10 | [14. The Film Biz Show Crew Sits Down With Us to Share Their Industry Insights](https://www.youtube.com/watch?v=K9X0OZ9MW8o) | 57 minutes | Crew discussion |

Coverage descriptions are selection intentions inferred from titles, not verified audio or face-analysis results. This initial shortlist is historical: the supplied local collection below replaces it as the working corpus, and includes different episodes.

## Download attempt and recovery

The assistant opened the owner Download action for TFBS-01 in YouTube Studio. Chrome redirected to YouTube's media delivery host and displayed “This page has been blocked by Chrome” with `ERR_BLOCKED_BY_CLIENT`. The cause of the client block is unknown. No media file appeared in the checked download locations. The assistant did not change browser settings or bypass the block.

On 2026-10-14 the owner supplied `/home/dlaminimongi/Downloads/the_film_biz_show`, containing ten MP4 files. This resolves access to local media without changing browser settings. Files remain in that directory to avoid duplicating roughly 4 GB of media. Keep local media and generated outputs out of version control.

## Previously collected local corpus

`corpus-manifest.json` records each absolute source path, byte size, exact probed duration, stream metadata, checksum, and sample-decoding result. The ten Film Biz Show videos inherit the ownership assertion and prototype-testing permission recorded above; association with the channel is based on the owner supplying the folder and matching episode names, not an independent content fingerprint against YouTube. The additional TV episode has its own owner-attested permission record below.

All ten have durations between 30 and 90 minutes and contain H.264 video at 1280 × 720 plus stereo AAC audio at 44.1 kHz, in MP4 containers. Nine report 25 fps; David Max Brown reports 24000/1001 fps. Different frame rates do not satisfy the task's requirement for different file formats.

The local Smart Casuals episode features Zwo Farisani and Mandisa Constable in its filename; it is a different episode from the initial Zwo Farasani shortlist entry. Do not assign the initial entry's YouTube URL to this file.

Three sampled frames per video show indoor interviews, event-branded recording settings, a remote webcam guest (Steven Beckett), and a discussion with two guests plus the host (Smart Casuals). Per-file observations are in the manifest. Speaker and recording-setting observations come from these sampled frames. They do not establish total speaker count, spoken language, or background-noise conditions across an entire recording. Those need listening or subsequent evaluation; audio decoding alone is not a noise assessment.

This section describes the earlier eleven-file inventory. The current inventory below supersedes it. The PRD calls for about twenty varied sources later for cost measurement; this collection covers the initial quality corpus only.

## Auxiliary format fixture

On 2026-10-14 the owner added `test_1_.mkv` in the source directory. It is 34.111 seconds long, 13,077,300 bytes, and contains 1920 × 1080 H.264 video flagged as interlaced at 25 fps plus stereo AAC audio at 48 kHz. A full video/audio decode completed without reported errors. Its metadata and SHA-256 are recorded separately under `auxiliary_fixtures` in the manifest.

This file is too short for the 30–90 minute quality corpus and does not resolve that corpus's format-diversity requirement. The owner also noted that it is not long enough. Ownership, source, and testing permission for this additional file have not been established; it is recorded as an auxiliary fixture candidate, not approved pipeline input.

## Additional permitted long video

On 2026-10-14 the owner requested inspection of `/home/dlaminimongi/Videos/The.Celebrity.Traitors.S02E04.1080p.HEVC.x265-MeGusta[EZTVx.to].mkv`. Metadata probing reports 3,899.488 seconds (1:04:59.488), 757,833,114 bytes, a Matroska container, 1920 × 1080 HEVC video flagged as interlaced at 25 fps, and stereo AC-3 audio at 48 kHz. It also has DVB and SubRip subtitle streams. Metadata probing is not a decode-integrity check.

It meets the duration range and adds container, video-codec, and audio-codec diversity. When asked whether they have rights-holder permission or a licence covering prototype processing of this TV episode, the project owner answered “I do” on 2026-10-14. That attestation is recorded as the basis for including this file in the working corpus; underlying licence documents have not been inspected. The Film Biz Show channel-access evidence does not cover this episode. No permission for public redistribution or model training has been recorded. The manifest lists it as `LOCAL-11`, with its own permission record and sample-decoding results.

## Current inventory and owner audio review

The owner supplied `/home/dlaminimongi/Downloads/the_film_biz_show/video_audio_analysis`. An exact copy is saved in `audio-review-notes.txt`. These are owner observations, not automated noise measurements or assistant listening results. Listening timestamps and sample lengths were not supplied. Summaries below retain the distinctions in the notes without inventing numerical noise scores.

| Current filename | Probed duration | Owner's audio observation | Duration eligibility |
| --- | --- | --- | --- |
| `37_Steven_Beckett_FAME_Week_Africa.mp4` | 37:20 | Mostly clear; could be better | Eligible |
| `39_Anthony_Oseyemi_Mental_Health_Filmmaking.mp4` | 32:29 | Clear and crisp; level dips toward the end | Eligible |
| `ARIFF_Phumi_Morare_Folktales_Painting_Films.mp4` | 36:12 | Reverb and background chatter throughout | Eligible |
| `FAME_Week_David_Max_Brown_South_African_Cinema.mp4` | 31:12 | Heavy opening noise makes host barely audible; persistent chatter afterward | Eligible |
| `FAME_Week_Jackie_Jackson_Jamaican_Creativity.mp4` | 42:05 | Background chatter a little above moderate | Eligible |
| `Inner_Sanctum.avi` | 1:02:01 | Crackling and hum; opening engine sound and train horn | Eligible |
| `ocw-18_02-f07-lec01_220k.rm` | 38:41 | Soft hum; occasional student sniff and cough | Eligible; use recovered MKV |
| `Pope_Joan_2009_AC3_DVDRip.avi` | 2:22:19 | Clear sound | Excluded: exceeds 90 minutes |
| `Smart_Casuals_Farisani_Constable_Film_Making.mp4` | 49:18 | Audible reverb throughout | Eligible |
| `The_Celebrity_Traitors_S02E04_1080p.mkv` | 1:04:59 | Great sound; occasional background music | Eligible |

Durations are rounded to the nearest second for this table; exact values are in the manifest. Renamed files are reconciled against earlier SHA-256 values before carrying forward permissions and sample-decoding evidence. Prior entries no longer present are retained under `archived_files`; they are not counted as current inputs. New files receive separate entries and permission records, rather than inheriting the Film Biz Show permission just because they are in the same directory.

The reported quiet, reverberant, and noisy recordings satisfy the audio-variety assessment for the existing permitted interview collection. The new AVI and RealMedia files broaden format coverage. Asked about permission for both named files, the owner answered “I have permission, proceed.” on 2026-10-14. That attestation covers prototype processing and is recorded separately for each file in the manifest; underlying licence documents were not inspected. The rights-holder names and original distribution sources for those two files were not supplied. Background music in the TV episode is recorded separately from crowd chatter or recording noise. About ten videos is the task's stated target; nine eligible videos satisfy that approximate count. The 142-minute Pope Joan file is excluded from this corpus and has no recorded processing permission.

## RealMedia decoding issue

Seek-based five-second video/audio checks at 10%, 50%, and 90% failed for the lecture with `Invalid stream index 2` and `B-frame without reference data`. Detailed diagnostics are preserved in the manifest. A complete sequential video/audio decode subsequently passed, though the demuxer still reported its index warning. A separate H.264/AAC MKV working copy was generated without seeking, scaling, or trimming at `prototype/outputs/recovered/ocw-18_02-f07-lec01.mkv`. All three seek-based checks passed for the working copy. Its duration is 2,321.095 seconds, only 0.025 seconds longer than the original. The original SHA-256 was rechecked and is unchanged. The AVI also passed all three sampled checks. The working copy is a re-encode, not a lossless restoration; retain the original for RealMedia compatibility testing and keep the conversion separate from later pipeline cost measurements. Task 1.1 completion was approved by the owner on 2026-10-14.

Reproduction command (run from the repository root, with no existing destination file):

```bash
mkdir -p prototype/outputs/recovered
ffmpeg -hide_banner -loglevel warning -xerror \
  -i /home/dlaminimongi/Downloads/the_film_biz_show/ocw-18_02-f07-lec01_220k.rm \
  -map 0:v:0 -map 0:a:0 -c:v libx264 -preset fast -crf 18 \
  -c:a aac -b:a 128k -n prototype/outputs/recovered/ocw-18_02-f07-lec01.mkv
```
