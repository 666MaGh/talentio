---
status: accepted
---

# Scoring always runs and is built from Requirement pills with quoted evidence

Every Application gets an AI score, built from the Job's Requirements (pills marked Must have / Nice to have) rather than a free-text prompt and a pass/fail threshold. Each pill carries an editable interpretation, and each outcome (Matched, Not shown, Unclear) must cite a quote and its source in the CV or cover letter, so the model has to understand the pill against the text and not match keywords. Output is Strengths, Gaps and Risk factors, each item in exactly one list. The AI never moves or rejects an Application.

We removed the per-Job threshold and custom prompt, and the per-Organisation off switch, in favour of three fixed score bands. A free prompt makes scores incomparable between Jobs and unauditable, and the quotes let a Recruiter (and a regulator under the EU AI Act, UK and Australian rules) check why a score was given. Because scoring cannot be switched off, an Applicant can instead request review without AI, which hides the score for that Application.

## Considered options

- Keep the custom prompt and threshold: rejected, see above.
- Make scoring optional per Organisation: rejected, it makes the product behave differently per customer and the Recruiter's board inconsistent.

## Consequences

Any prompt or model change bumps `EVALUATOR_VERSION` and must pass the synthetic test set (about 20 cases), which also decides the model. An Application that cannot be scored is marked "Not scored" and is scored later, never silently skipped.
