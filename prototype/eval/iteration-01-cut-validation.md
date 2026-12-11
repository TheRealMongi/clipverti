# Iteration 01 — local cut-validation result

The unchanged snapping and native-frame rules leave **4 of 10 candidates technically eligible for a later render**. Five fail sentence/word snapping; rank 7 has no native frame inside its safe boundary interval. All ten are retained. This is a technical preflight, not an editorial Keep score or finished-media acceptance.

The current unamended batch cannot reach six automatic Keeps out of ten: only four are frame-eligible. A future correction must form a new recorded trial; manually repairing this batch must not be counted as an automatic improvement. The frozen 3/10 lecture and 33/90 global baselines are unchanged.

## Evidence

- [Local audit](iteration-01/cut-validation/audit-8c52ad81c890dcb65ecfa49cbf6de939514c71d304f291d149bf51a122d4238d.json): checked source bytes before and after probing, input hashes and every proposal. Existing strict TypeScript `validateFrameOutcomes` accepted its four safe outcomes and rank-7 review flag.
- [Repeatable local audit script](iteration-01-cut-audit.py); uses existing native frame helpers with a frame-only projection, not a manufactured reframing result.
- Existing snapping/render tests: **39/39 passed**. No implementation guard was relaxed.
- [Prompt-row observation](iteration-01/cut-validation/row-observation-2ab964d1e00d09e12ba52b658f83b7b624579180db4d34d03e43dee09a79b644.json): nine starts and six ends match grouped prompt-row edges within one microsecond. Row grouping uses at most 15 seconds, rather than sentence ends. This is a plausible contributor, not proof of the sole cause.

No API requests, video uploads or renders were made for this check. Pilot accounting remains fifteen attempts and $0.313344 reserved under 32/$0.75; actual billing remains unverified.

## Candidate outcomes

Times show native cuts for the four safe candidates. All other times are reference passages only and must not be rendered as accepted cuts. Model hooks below are unreviewed claims.

| Rank | Interval | Snapping | Native-frame status |
| --- | --- | --- | --- |
| 1 | 00:20.821–01:19.813 | snapped | safe |
| 2 | 01:48.585–02:34.895 | needs_review | not_eligible |
| 3 | 06:18.960–07:35.895 | needs_review | not_eligible |
| 4 | 09:00.080–09:26.855 | needs_review | not_eligible |
| 5 | 10:29.950–11:43.685 | needs_review | not_eligible |
| 6 | 12:42.630–13:32.625 | needs_review | not_eligible |
| 7 | 16:10.560–16:42.175 | snapped | needs_review |
| 8 | 17:38.125–18:28.508 | snapped | safe |
| 9 | 21:04.531–21:57.517 | snapped | safe |
| 10 | 27:19.973–27:50.604 | snapped | safe |

## Actual passages

These excerpts come directly from the reviewed transcript at the stated intervals. Punctuation alone does not prove that an explanation is complete. For example, rank 9 stops after saying the triangle does not have a right angle, before supplying the cosine correction promised by its hook. Rank 7 describes pairwise multiplication but its passage does not yet state the final summation. These are content risks for later review, not owner verdicts.

### Rank 1 — 00:20.821–01:19.813

Model hook: What is a vector? Direction and magnitude explained in under a minute.

Status: snapped; safe.

> So let's start right away with stuff that we will need to see before we can go on to more advanced things. So, hopefully, yesterday in recitation, you heard a bit about vectors. How many of you actually knew about vectors before that? Okay. That's the vast majority. If you're not one of those people, well, hopefully, you will learn about vectors right now. I'm sorry that the learning curve will be a bit steeper for the first week, but hopefully, you will adjust fine. If you have trouble with vectors, do go to your instructors, recitation instructors, officers for extra practice if you feel the need to. You'll see it's pretty easy. So, just to remind you, a vector is a quantity that has both a direction and a magnitude or length.

### Rank 2 — 01:48.585–02:34.895

Model hook: How to break a vector into x, y, z components using unit vectors.

Status: needs_review; not_eligible. Reason: no_safe_duration_within_shift_limit.

> vectors typically is we introduce a coordinate system. So, if we're in the plane x, y axis, if we're in space y, z axis so usually, I will try to draw my x, y, z axis consistently to look like this. And then, I can represent my vector in terms of its components along the coordinate axis. So, that means when I have this arrow, I can ask how much does it go in the x direction, how much does it go in the y direction, how much does it go in the z direction. And let's call this vector A. So, a small convention. When we have a vector quantity, we put an arrow on top to remind us that it's a vector. If it's in a textbook, then sometimes it's in bold because

### Rank 3 — 06:18.960–07:35.895

Model hook: How do we find the length of the vector (3, 2, 1)?

Status: needs_review; not_eligible. Reason: no_safe_duration_within_shift_limit.

> the length of vector three, two, one? Well, so this vector, a, it comes towards us along the x axis by three units. It goes to the right along the y axis by two units. And then, it goes up by one unit along the z axis. Okay, so it's pointing towards here. That's pretty hard to draw. So, how do we get its length? Well, maybe we can start with something easier, the length of a vector in the plane. So, observe that A is obtained from a vector B in the plane. Let's say B equals three I hat plus two j hat, and then we just have to still go up by one unit, Okay? So, let me try to draw a picture in this vertical plane that contains A and B. If I draw it in the vertical plane, so that's the z axis, that's not any particular axis, then my vector B will go here, and my vector A will go

### Rank 4 — 09:00.080–09:26.855

Model hook: The universal formula for a vector’s magnitude: √(a₁² + a₂² + a₃²) explained in under 30 seconds.

Status: needs_review; not_eligible. Reason: no_safe_duration_within_shift_limit.

> if we have a vector with components a1, a2, a3, then the length of a is the square root of a12 plus a22 plus a32. Okay, any questions about that? Yes? Does this pattern continue for values

### Rank 5 — 10:29.950–11:43.685

Model hook: Learn how to add two vectors by moving one so its tail meets the head of the other, forming a parallelogram and taking the diagonal as the sum.

Status: needs_review; not_eligible. Reason: no_safe_duration_within_shift_limit.

> know how to do with vectors is to add them or to scale them. Vector addition, so if you have two vectors, a and b, then you can form them some, there is some a plus b. How do we do that? Well, first, I should tell you, vectors, they have this double life. They are, at the same time, geometric objects that we can draw like this on pictures. And, there are also computational objects that we can represent by numbers. So, every question about vectors will have two answers: one geometric and one numerical. So, let's start with the geometry. So, let's say that I have two vectors, A and B, given to me. And, let's say that I thought of drawing them at the same place to start with. Well, to take their sum, what I should do is actually move B so that it starts at the end of A, at the head of A. Okay, so this is again vector B. So, observe this actually forms now a parallelogram, right? So, this side is again vector A.

### Rank 6 — 12:42.630–13:32.625

Model hook: Discover scalar multiplication: stretching or shrinking a vector (e.g., 3 i + 2 j + k) by multiplying each component to change its length while keeping direction.

Status: needs_review; not_eligible. Reason: no_safe_duration_within_shift_limit.

> So, for example, I said that my vector over there, its components are three, two, one. But, I also wrote it as three times I plus two times j plus k. What does that mean? Oh, so I need to tell you first about multiplying by a scalar. So, is about addition. So, multiplication by a scalar, it's very easy. If you have a vector, a, then you can form a vector, 2a, just by making it go twice as far in the same direction. Or, we can make half a more modestly. Or we can even make minus a, and so on. So, now, you see, if I

### Rank 7 — 16:10.560–16:42.175

Model hook: Define the dot product by multiplying each pair of components and summing them – a simple way to turn two vectors into a scalar.

Status: snapped; needs_review. Reason: no_source_frame_in_safe_interval.

> Well, dot product is a way of multiplying two vectors to get a number, a scalar. And, well, let me start by giving you a definition in terms of components. So, what we do, let's say that we have a vector A with components A1, A2, A3, a vector B with components B1, B2, B3. Well, we multiply the first component by the first component, the second by the second, the third by the third.

### Rank 8 — 17:38.125–18:28.508

Model hook: The dot product equals |A|·|B|·cos θ – a single formula that reveals both lengths and the angle between two vectors.

Status: snapped; safe.

> Well, what you do when you multiply two vectors in this way, I claim the answer is equal to the length of A times the length of B times the cosine of the angle between them. So, I have my vector A. And, if I have my vector B, and I have some angle between them, I multiply the length of A times the length of B times the cosine of that angle. So, that looks like a very artificial operation. I mean, why would we want to do that complicated multiplication? Well, the basic answer is it tells us at the same time about lengths and about angles. And, the extra bonus thing is that it's very easy to compute if you have a component.

### Rank 9 — 21:04.531–21:57.517

Model hook: How the law of cosines emerges from vector dot products.

Status: snapped; safe.

> Okay, so the law of cosines, which hopefully you have seen before, says that, so let me give a name to this side. Let's call this side c. And, as a vector, c is a minus b. It's minus b plus a. So, it's getting a bit cluttered here. So, the law of cosines says that the length of the third side in this triangle is equal to length A2 plus length B2. Well, if I stop here, that would be Pythagoras. But, I don't have a right angle.

### Rank 10 — 27:19.973–27:50.604

Model hook: Find the angle between two 3‑D vectors instantly with the dot product formula.

Status: snapped; safe.

> Okay, so of course, one solution is to build a model and go and measure the angle. But, we can do better than that. We can just find the angle using dot product. So, how would we do that? Well, so, if we look at this formula, we see, so let's say that we want to find the angle here. Well, let's look at the formula for PQ dot PR.

## Proposed next iteration

Prepare an opt-in, sentence-aware transcript representation and a deterministic candidate cut preflight before ranking. Preserve every word and original timestamp, bound tokens without truncating explanations, distinguish a safe sentence boundary from a complete tutorial subpoint, and retain failed/short candidate pools explicitly instead of fabricating ten ready results. Native frame eligibility must remain a separate requirement. Keep baseline behavior, old prompts, responses and scores immutable.

First implement and test the correction offline, then prepare hash-bound requests and exact cost/call limits for a new trial. This report grants no new API submission, hosted render or go decision. Do not silently reuse the original pilot approval for a changed prompt or spend the remaining allowance on a different trial.
