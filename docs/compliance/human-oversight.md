# Human oversight

EU AI Act Art. 14 requires that a high-risk system can be effectively overseen
by a person. GDPR Art. 22 separately restricts decisions based solely on
automated processing that produce legal or similarly significant effects — an
automated job rejection is the textbook example.

## What changed

Before this change, the evaluation pipeline decided the outcome. At or above
the job's threshold it set the Application to `SHORTLISTED`; below it set
`NEEDS_REVIEW` (or `REJECTED` when `AUTO_REJECT_BELOW_THRESHOLD` was on), and
scheduled the matching email. The score was the decision.

Now the score is only information:

- The pipeline scores an Application and stores the Evaluation. It never
  changes its Stage and never schedules a rejection or shortlist email.
- Every Application starts in **New**. Only a Recruiter moves it:
  New → Screening → Interview → Offer → Hired, or Rejected.
- `AUTO_REJECT_BELOW_THRESHOLD` is gone. There is no setting that lets
  software reject an Applicant.
- The evaluation row still records `autoDecision`. It is `false` for every new
  row and is kept only so old rows remain explainable.

The score-to-status mapping in the old `lib/scoring.ts` is gone with it. A
score orders and informs the Board; a person makes the decision.

## What the interface must let a person do

The recruiter Board shows, per Application: the score and its fixed band, the
reasoning, one finding per Requirement (Matched, Not shown or Unclear) with the
quote and its source, the Conditions answers, and the screening-question
answers. A recruiter can move an Application to any Stage, including Rejected,
regardless of score. An Application that could not be scored is marked **Not
scored** and can be scored later with "Score now".

An Applicant can ask for a review by a person from their status page. The AI
score is then hidden from the recruiter and any stored evaluation is removed;
the Applicant's request is recorded on the Application.

What it does **not** yet do, and what a serious Art. 14 implementation needs:

- surface the provenance fields (provider, model, `evaluatorVersion`) in the UI
  rather than only in the database;
- warn a reviewer when a batch was scored by a different model version than the
  one they have been comparing against;
- show an "explain this score" view to the candidate on request.

These are open issues, not solved problems. See `docs/compliance/README.md`.

## Reviewer guidance to give your team

- The score is a reading-order suggestion, not an assessment.
- Disagreeing with the score is the expected outcome some of the time. If your
  reviewers never override it, oversight is not happening.
- Never tell a candidate the score. Tell them the decision and the reasons a
  person actually relied on.
- Moving an Application to Rejected sends no email. If you want the Applicant
  to hear from you, write to them — do not rely on the Stage change to do it.