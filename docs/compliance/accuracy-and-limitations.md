# Accuracy and limitations

Art. 15 expects declared accuracy metrics and robustness appropriate to the
purpose.

## Declared accuracy

**None.** Talentio has never been measured against a labelled dataset of CVs and
hiring outcomes. No precision, recall, or agreement-with-human-reviewer figure
exists. Any number claimed for Talentio's accuracy today would be invented.

The synthetic set in `scripts/eval-synthetic.ts` is a smoke test and a model
comparison aid, not a measure of hiring accuracy. It checks that the prompt
still produces one finding per Requirement with evidence, and it can compare
models on a fixed set of cases. It does not establish that the score predicts a
good hire.

This is the largest gap in the project and it is stated plainly so that no
deployer assumes otherwise.

## Known limitations

- **Scores are not calibrated.** The model is asked to produce an integer 0–100.
  Language models are poor at calibrated numeric judgement; the same CV rescored
  can drift by several points. A cut-off on that signal would be arbitrary,
  which is why no score decides an outcome — a person does.
- **Scores are not comparable** across models, providers, prompt edits or
  `evaluatorVersion` values. The three bands are fixed labels for reading a
  score, not thresholds that mean anything across Jobs.
- **Redaction is best-effort.** `lib/redact.ts` removes direct identifiers.
  URLs become a category marker so a portfolio or GitHub requirement can still
  match, but the path is removed. It does not remove proxies: university names,
  languages spoken, military service, career gaps, and writing style all carry
  signals of origin, age and gender that the model can and will use.
- **CV formatting affects the outcome.** Text extraction from a two-column or
  graphics-heavy PDF is lossy, which penalises applicants for design choices
  rather than qualifications.
- **Non-English CVs are untested.**
- **Requirement interpretations are unconstrained.** A deployer can write an
  interpretation that encodes discrimination. Nothing in the code prevents
  this; review Requirements like a job advert.
- **Quotes are checked, but not perfectly.** A quote that does not appear
  verbatim in the redacted CV or cover letter is downgraded to `UNCLEAR` and
  marked unverified. A paraphrase may therefore become a risk factor rather
  than a strength. The check cannot tell whether the model chose a misleading
  passage.
- **Conditions are self-reported.** A Yes/No answer is the Applicant's own
  statement; it is not verified against documents.
- **`mock` assesses nothing.** It derives a pseudo-score from the prompt hash.

## What a deployer should measure before relying on this

1. Take a set of past applications with known human decisions.
2. Score them with your exact configuration (model, prompt).
3. Compare against the human decisions — how often does the system rank a hired
   applicant below one that was rejected?
4. Break that down by whatever protected-characteristic data you may lawfully
   hold, or by proxy groups if you may not.
5. Re-run after every prompt or model change. That is what `evaluatorVersion`
   is for.

Until that is done, the ranking is an unvalidated heuristic, and the fact that a
person makes the final call is the only thing standing between it and a
discriminatory outcome.
