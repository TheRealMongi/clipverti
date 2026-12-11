# Task 1.3 listening review

All nine videos have saved results and the first owner listening pass is complete. Confirmed speaker/text corrections and supported short-passage alignments are integrated in a reproducible reviewed corpus. LOCAL-09’s two missing labels now use an owner-confirmed anonymous off-screen voice; its wording remains unverified. No words lack timing or speaker labels after the final owner-confirmed boundary correction. Inner Sanctum has no remaining missing speaker labels or missing timings. The original model transcripts and provider responses remain unchanged. Historical notes below describe earlier review states; the current exception list at the end takes precedence.

## Speaker assignments

Open a listening sheet, play its samples, and identify the speaker of each flagged word by comparing the nearby labelled speech. Speaker IDs are local to each video; they are not people's names. Nearby labels are model suggestions, not verified answers. If you cannot identify the speaker, write `unclear` rather than guessing.

| Video | Pending words | Samples | Listening sheet |
|---|---:|---:|---|
| Anthony Oseyemi (LOCAL-05), reviewed | 0 | 5 reviewed | [Open sheet](outputs/reviews/LOCAL-05/review.md) |
| Phumi Morare (LOCAL-07), speaker and timing review integrated | 0 | 3 reviewed | [Open sheet](outputs/reviews/LOCAL-07/review.md) |
| Jackie Jackson (LOCAL-08), reviewed | 0 | 1 reviewed | [Open sheet](outputs/reviews/LOCAL-08/review.md) |
| David Max Brown (LOCAL-09), voice labels filled; background wording unverified | 0 | 3 | [Open sheet](outputs/reviews/LOCAL-09/review.md) |
| Inner Sanctum (ADDED-06), reviewed and integrated | 0 | 32 | [Open sheet](outputs/reviews/ADDED-06/review.md) |

Return answers using the video ID, word index and speaker ID shown in its sheet. For example: `LOCAL-05, word 257: SPEAKER_01` (example format only, not a proposed assignment). You may send answers in several messages.

You may identify people by name and role instead of guessing speaker numbers. For LOCAL-05, the owner-confirmed mapping is Anthony Oseyemi = SPEAKER_00, Marcus Mabusela = SPEAKER_01, Juliet Kamanga = SPEAKER_02. These IDs must not be transferred to other videos without review. The first “Where's he at?” and Marcus's “My goodness!” also received explicit corrections to existing labels; word text and timing did not change.

LOCAL-09-gap-01 (words 85–86, “I can't”) was heard by the owner but remains **unclear**. Its two labels remain unresolved and included in the pending totals; revisit with additional context after the clearer samples.

LOCAL-09-gap-02 (word 511, “I”) is confirmed as Marcus Mabusela, SPEAKER_02 in this file. His name-to-ID mapping is local to this video.

LOCAL-09-gap-03 (word 3492, “And”) is confirmed as David Max Brown, SPEAKER_01. The owner's whole-line identification also corrected seven previously assigned labels in “And it's like, look at your bank account.” No other SPEAKER_00 words were relabelled.

For LOCAL-07-gap-01, the owner identified Marcus as speaker but reports the quoted phrase occurs after the short sample ends. Identity is recorded; no correction is applied until the phrase is located in [expanded context](outputs/reviews/LOCAL-07/speaker-gap-01-expanded.wav), covering source 00:55–01:35. Earlier guidance placing it at four seconds is disputed and must not be treated as confirmed timing.

The owner located the phrase at approximately 21 seconds in the expanded clip (source approximately 01:16). The [14-second check clip](outputs/reviews/LOCAL-07/speaker-gap-01-located.wav), source 01:12–01:26, starts with Marcus saying “Which was a film that opened the festival”. An initial alignment that put “Last night” at its beginning was rejected. A new proposal includes that preceding sentence and places “Last night…” at 4.768–9.416 seconds in the check clip (source 76.768–81.416). The owner confirmed this location. The five missing speaker labels and twelve existing labels in the two explicitly identified Marcus sentences were corrected to this file's primary host reference SPEAKER_02. Word times remain unchanged pending integration with neighbouring sentences; the accepted proposal is not yet a completed timing repair.

LOCAL-07-gap-02 (word 1206, “you”) is confirmed as host Marcus, SPEAKER_02. This correction changes only the speaker label; original word timing is preserved.

LOCAL-07-gap-03 (words 3105–3106, “And then”) is confirmed as guest Phumi Morare, SPEAKER_00. All speaker gaps for this interview are resolved; gap 01's timing integration remains a separate requirement.

ADDED-06-gap-01 (“I beg”, words 7–8) is confirmed as the gentleman asking for the time, referenced as SPEAKER_07 in this file. This descriptive identity avoids requiring a character name. Word timings remain model output, not newly verified by this speaker answer.

## Timing exceptions

Listen for the flagged word, its order, whether speech overlaps, and whether the text is repeated or incorrect. Describe what you hear using the video and word index. Precise millisecond measurements are not required for the first review; corrected timing still needs verification before acceptance. Original model timing is preserved in each review record.

| Video | Words | Samples | Listening sheet |
|---|---:|---:|---|
| Smart Casuals (LOCAL-10) | 2 | 2 | [Open sheet](outputs/reviews/LOCAL-10-deepgram/review.md) |
| Celebrity Traitors episode (LOCAL-11) | 8 | 5 | [Open sheet](outputs/reviews/LOCAL-11-deepgram/review.md) |

## Coverage and completion

Steven Beckett (LOCAL-04) and the lecture (ADDED-10) have no missing-word-timing or missing-speaker-label flags. This is coverage evidence, not a guarantee of accuracy. Listen to representative passages across the videos and report obvious transcription or speaker errors as well.

Task 1.3 remains unchecked. All nine results now use the shared corpus contract. Outstanding work includes the flagged-word reviews, validated corrections, and owner approval of task completion. No further paid transcription is needed merely to open these review sheets.

ADDED-06-gap-02 (word 87, “I”) is corrected by the owner to Marie Kembar, SPEAKER_01, played by Eve Miller (owner-provided). This supersedes the earlier Ruth Bennett / Lee Patrick answer for this line only.

ADDED-06-gap-03 speaker review is complete: the owner identifies “Wake up” as Harold Dunlap (actor Charles Russell, per owner), assigning word 777 to SPEAKER_06, and “How far are we going?” as McFee (actor Billy House, per owner), assigning word 778 to SPEAKER_05.

ADDED-06-gap-04 (“Yes?”, word 889) is corrected by the owner to Jean Maxwell (Mary Beth Hughes, per owner), SPEAKER_02. The earlier held Mrs. Mitchell identification is superseded and was never applied. The owner identifies Harold Dunlap for the full room enquiry (890–896), assigned SPEAKER_06 across gaps 05 and 06. The reply (897–900) is also confirmed as Jean Maxwell and assigned SPEAKER_02.

ADDED-06-gap-07 (word 988, “You’re”) is confirmed as Ruth Bennett, SPEAKER_00, played by Lee Patrick (owner-provided). Only this missing label is filled; no model speaker groups are merged.

ADDED-06-gap-08 (word 1410, “A”) is confirmed as Barney (Eddie Parks, per owner), using the retained SPEAKER_07 utterance reference. That numeric group also appears in gap 01; Barney’s identity is not propagated to the earlier gentleman.

ADDED-06-gap-09 (word 1883, “No.”) is confirmed as Harold Dunlap, SPEAKER_06, using his earlier owner-confirmed reference. Other words and timings are unchanged.

ADDED-06-gap-10 (word 2037, “What’s”) is confirmed as Ruth Bennett, SPEAKER_00. Only the missing label is filled; timings and other labels are unchanged.

ADDED-06-gap-11 (word 2105, first “Good night”) is confirmed as Ruth Bennett, SPEAKER_00. The second farewell is unchanged; no identity is inferred for it.

ADDED-06-gaps-12/13 (words 2319–2320, “Come here”) are confirmed as Harold Dunlap, SPEAKER_06. Both words were covered by the owner’s full-phrase answer. Original times remain unchanged.

ADDED-06-gap-14: owner identifies Mike Bennet for the first “You saved me…”. Two numeric labels remain pending a reliable character reference. The preceding model phrase “before I murdered you” (words 2408–2411) is disputed; replacement/deletion and timing effects require review. Do not treat it as verified context. This text issue is additional to the missing-label and model timing counts.

Gap 14 text clarification: the owner confirms “I was lucky you found me before my mother did.” The erroneous model ending “before I murdered you” is superseded for listening guidance. The checksum-bound review records the exact original words and corrected wording; canonical text/timing integration is pending alignment. Mike Bennet remains the named speaker for the first subsequent “You saved me…”, with numeric mapping pending.

ADDED-06-gap-15 (word 2489, “Oh,”): owner confirms Mrs. Mitchell for “Oh, here’s Mr. Dunlap now”. Named identity is saved; numeric mapping remains pending because the nearby model group is shared with other confirmed characters. This answer is specific to gap 15 and does not supersede Jean Maxwell at the door.

ADDED-06-gap-16: owner confirms Harold Dunlap for the full “Of course not” reply, words 3294–3296, SPEAKER_06. Filled one null and corrected two existing labels in that phrase. Gaps 14/15 named identities and gap-14 text alignment still await integration.

ADDED-06-gap-17: owner confirms Mrs. Mitchell for the full “Well, it’s the nicest thing I’ve ever heard” utterance (words 3464–3471). Named answer is saved; numeric integration remains pending because the model group also contains Jean’s earlier confirmed dialogue. Preserve character distinctions across mixed model groups.

ADDED-06-gap-18 first line: owner confirms Harold Dunlap for “Didn’t think you were the type” (3510–3515), SPEAKER_06. Filled the missing first word and corrected five existing labels in the confirmed phrase. The following “I’m not” reply remains pending.

ADDED-06-gap-18 second line: owner confirms Jean Maxwell for “I’m not”, filling word 3516 with SPEAKER_02. Both missing labels in gap 18 are now resolved; Dunlap’s preceding line remains separate.

ADDED-06-gap-19: owner confirms Harold Dunlap for “Well, if you’re gonna dry, dry”, words 3522–3527, SPEAKER_06. Filled two missing labels and corrected four existing labels within that phrase. Timing remains unchanged.

ADDED-06-gap-20 (word 3539, “Where”) is confirmed as Jean Maxwell, SPEAKER_02, for “Where are you from, Harold?”. Other labels and all word timings are unchanged.

ADDED-06-gap-21 (word 3566, “here.”) is confirmed as Jean Maxwell, SPEAKER_02, for “I’ll be right here”. All text/timing and other labels remain unchanged.

ADDED-06-gap-22: owner confirms Harold Dunlap for “Yeah. I ditched her”, words 3875–3878, SPEAKER_06. Filled one missing label and corrected three existing labels in the explicit reply. All timings unchanged.

ADDED-06-gap-23: owner confirms Harold Dunlap for “That’s my ankle. I think I sprained it” (4892–4899), SPEAKER_06. Filled one missing label and corrected seven existing labels in the confirmed utterance. All timings unchanged.

ADDED-06-gap-24: owner confirms McFee addressing Dunlap for “Come on, now. Just hold on” (4951–4956), SPEAKER_05. Filled four missing labels and corrected two existing labels within the identified phrase. Original times unchanged; the following “There you are” remains pending.

ADDED-06-gap-25: owner confirms McFee for “There you are”, filling 4958–4959 with SPEAKER_05. The existing There label, all text/timing and other labels remain unchanged.

ADDED-06-gap-26: owner confirms Mike Bennet for “I saw you put that girl on the train” (5127–5135). Named identity saved for integration alongside gap 14; the shared model group does not establish a unique character ID. No additional listening answer is needed for this utterance unless later evidence conflicts.

ADDED-06-gap-27: owner confirms Harold Dunlap for “I was going to go out and look for…” (sentence ending Mike, 5541–5550), SPEAKER_06. Filled one missing label and corrected nine existing labels within that sentence; original text/timing unchanged.

ADDED-06-gap-28: owner confirms Jean Maxwell for “Some women get what they’re looking for, but you can’t kill a kid”, filling word 5744 with SPEAKER_02. All text/timing and other labels unchanged.

ADDED-06-gap-29: owner confirms Jean Maxwell for “I won’t let you do it”, filling word 5774 with SPEAKER_02. All word text/timing and other labels unchanged.

ADDED-06-gap-30: owner confirms Ruth Bennett for “Mikey!”, filling word 5817 with her established SPEAKER_00 reference. All text/timing and other labels unchanged.

ADDED-06-gap-31: owner confirms Mrs. Mitchell for “Harold, a killer” (6045–6047). Named answer saved for integration with gaps 15/17; model groups mix characters. No additional listening answer is needed for this utterance unless later evidence conflicts.

ADDED-06-gap-32: owner confirms Jean Maxwell for “They’ll be here”, filling 6163–6164 with SPEAKER_02. All 32 Inner Sanctum samples now have owner answers. Seven numeric labels await integration from saved named answers in gaps 14/15/17/26/31; no new identity answer is currently needed for these.

LOCAL-09-gap-01 expanded review remains unclear. Owner says it sounds like background chatter. No speaker or replacement wording is confirmed; words 85–86 remain unresolved, not silently dropped. Proceed to the seven Deepgram timing samples while preserving this open exception.

LOCAL-10 timing-gap-01: owner hears a loud “Dude!” where the automated context contains overlapping/repeated “that’s” words. Saved the observation; quieter overlapping speech, token replacement and exact timing are not yet confirmed. Do not mechanically reorder or replace provider words.

LOCAL-10 timing-gap-01 follow-up remains unclear: the owner cannot confirm quieter “that’s good”. Preserve the loud “Dude!” observation without replacing/deleting provider words or inventing timing.

LOCAL-10 timing-gap-02: owner locates “now” at approximately 4 seconds in the sample. Word end/order with “So” still require phrase alignment before integration; do not treat the rough cue as exact boundaries. Both Smart Casuals samples have listening answers, with sample 01 still unclear.

LOCAL-11 timing sample 1: owner confirms “I’m gonna trust…” with one “gonna”. Record the extra model occurrence as a duplicate requiring text/timing integration; do not merely assign a fabricated time to the duplicate.

LOCAL-11 timing sample 2: owner reports unclear for the automated “It’s Marley” passage. Both words remain unresolved; no replacement/deletion or fabricated boundaries.

LOCAL-11 timing sample 3: owner confirms “It’s gotta have”. Save gotta as the corrected wording in place of gonna; exact phrase alignment/order and canonical integration remain pending.

LOCAL-11 timing sample 4: owner confirms two full occurrences of “Where’s the toilet?”. Preserve the repetition; do not discard the flagged Where’s as a duplicate. Corrected word sequence and exact phrase alignment still need integration.

## Current integrated state

Current index: `outputs/transcripts/corpus-1541780fec367fe75973968b12606d75f415ce82c178ba43ce5d6948c0e9bd65.json`. All 32 Inner Sanctum samples and all seven Deepgram timing samples have owner answers. Named Mike/Mrs. Mitchell identities use distinct reviewed character IDs; original detector turns remain intact. The corrected “before my mother did”, single “gonna”, “It’s gotta have”, two toilet questions and “Oh good I came back” are integrated. The accepted LOCAL-07 target and necessary neighbouring timings are integrated.

Remaining unresolved exceptions (current reviewed indices; original indices are retained in the correction files):

| Video | Word(s) | Outstanding issue |
|---|---|---|
| LOCAL-09 | Faint background passage | Owner confirms off-screen voice; anonymous voice label applied. Automated wording remains unverified. |

Task 1.3 remains unchecked. These exceptions must not be silently counted as verified, assigned to guessed people, deleted, or given fabricated times.

Revisit update: owner corrects LOCAL-07 word 94 from a to filler um. Context alignment supports 72.884–73.367 (score 0.84), now integrated. LOCAL-07 has no remaining missing timings/speaker labels. Current index: `outputs/transcripts/corpus-27178f8ae7723e6b3b2f9bc28c2290c2ec08926850f4c0e0096c2da55731ddfb.json`. Remaining: two unclear LOCAL-09 speaker labels and five untimed words across LOCAL-10/11.

Off-screen revisit: owner classifies the faint LOCAL-09 voice as off-screen. Applied an anonymous reviewed voice reference only to the two missing labels; no real-person identity or wording is claimed. Current index: `outputs/transcripts/corpus-76e9457be61c36be8bd00a941f8839f4dfd085132535f66f53422c6333a64d60.json`. No missing speaker labels remain; five words remain untimed, and this background wording remains unverified.

Smart Casuals revisit: owner confirms “Dude! First person I dated when I got to Jo’burg”. Corrected and aligned this phrase; no missing word timings or speaker labels remain for LOCAL-10. Current index: `outputs/transcripts/corpus-f845a91408994e5cbe8c0905ca380c41fb512bcdec8d7d2b898c05ab1d3ec88e.json`. Remaining: four untimed words in three LOCAL-11 passages; LOCAL-09 background wording remains unverified.

Episode revisit: owner confirms give the spirit its money, now integrated with supported alignment. A focused check of the already confirmed It’s gotta have supports It’s (score 0.539), resolving its timing too. Current index: `outputs/transcripts/corpus-4958ee32b626591df9d55671462063660d72672752b71c951a6d4cb084851712.json`. Only second Where’s remains untimed. LOCAL-09 background wording remains unverified.

Final timing revisit: owner confirms the third isolated cut contains the complete second Where’s without the. Applied source 1445.035–1445.395 while retaining both rejected cuts. Current index: `outputs/transcripts/corpus-c5ca501c42975cc5a647abb95df0d1f30f27e6acf33b37aa7f949e29f717b23e.json`. All nine reviewed results now have complete word timing/speaker-label coverage. LOCAL-09’s brief off-screen wording remains unverified; coverage is not a full accuracy endorsement. Task 1.3 awaits final checks and owner approval; no checkbox changed.

## Completion approval — 2026-10-18

The owner explicitly approved Task 1.3 completion with the brief LOCAL-09 background wording recorded as unverified. All indexed words have timings and speaker labels; this does not claim perfect transcript accuracy. Task 1.3 is now checked complete. Earlier pending/unchecked statements above are historical review notes.
