# Instructions for use

Article 13 requires that a high-risk system ships with instructions that let a
deployer understand its output and use it properly. This is that document.

## Intended purpose

Talentio ranks job applications by estimated relevance to a job's Requirements, so
a recruiter can prioritise which applications to read first. It is a
prioritisation aid. The score is built from the Job's Requirement pills, and
every requirement gets one outcome with a quote from the applicant's CV or
cover letter.

## Not the intended purpose

Do not use Talentio to:

- make a final hiring or rejection decision without a person reviewing it;
- compare candidates across different jobs, different prompts, or different
  `evaluatorVersion` values — those scores are not comparable;
- infer anything about a candidate beyond fit to the stated requirements
  (personality, reliability, likelihood to stay, salary expectations);
- screen for anything the job description does not actually require.

## How a score is produced

1. The applicant uploads a PDF or DOCX CV (max 5 MB) and optionally a cover
   letter. Text is extracted with `unpdf` or `mammoth`.
2. `lib/redact.ts` removes direct identifiers — name, email, phone, date of
   birth, and lines stating nationality, citizenship, marital status or gender
   — before any text leaves the server. URLs become a category marker
   (`[GITHUB URL]`, `[PORTFOLIO URL]`, `[LINKEDIN URL]`, `[URL]`) so a
   requirement about a portfolio or GitHub can still be matched without the
   identity-bearing path.
3. `lib/ai.ts` builds a prompt from the job title, the job description, the
   Job's Requirement pills (each with its editable interpretation), and the
   redacted CV and cover letter. There is no free-text `customPrompt` and no
   per-Job `threshold`.
4. The configured provider (`mock`, `openai`, `openrouter`, `ollama`) returns a
   score 0–100, two sentences of reasoning, and one finding per Requirement:
   `MATCHED`, `NOT_SHOWN` or `UNCLEAR`. `MATCHED` and `UNCLEAR` carry a
   verbatim quote and say whether it came from the CV or the cover letter.
5. The score and findings are stored on the Application, grouped as Strengths
   (Matched), Gaps (Not shown) and Risk factors (Unclear). An item appears in
   exactly one list. They never change the Stage: every Application starts in
   New and only a recruiter moves it.
6. The score is mapped to three fixed bands: Strong match (75–100), Partial
   match (40–74) and Low match (0–39). The band is a label, not a decision.

The score is produced by a general-purpose language model. It is not a
measurement of anything. Two runs with different models or a changed prompt
will produce different numbers for the same CV.

## Configuration a deployer must set deliberately

| Setting | Default | What it means |
| --- | --- | --- |
| `AI_PROVIDER` | `mock` | `mock` produces a deterministic pseudo-score from the prompt hash and assesses nothing. Never leave it on in production and never treat its output as an evaluation. |
| `OPENROUTER_MODEL` / `OPENAI_MODEL` / `OLLAMA_MODEL` | provider default | The exact model behind the score. Recorded per Evaluation. Changing it changes the score and bumps `EVALUATOR_VERSION`. |
| `RETENTION_DAYS` | 90 | Application data purge window. |
| Job Requirements | none | The Must have / Nice to have pills and their interpretations. These are the highest-risk fields in the product: they decide what the model looks for. Review them like a job advert. A Condition is answered by the Applicant and does not affect the score. |

## Information to give candidates

`components/ai-disclosure.tsx` renders the disclosure on the application form
and the status page. It states four things, and a fork should keep all four:

1. an AI system is involved in the assessment;
2. what it does (scores the CV against the posting to help prioritise);
3. that direct identifiers are removed first;
4. that a person decides, and how to ask for an explanation or human review.

Article 50 transparency duties have applied since 2 August 2026 and were not
deferred by the Digital Omnibus. Removing this component from a deployment that
serves EU candidates is a live compliance problem, not a future one.

## Human oversight expected of the deployer

Assign named people who review applications in Screening, who have the
authority and the time to disagree with the score, and who understand that the
score carries no measured accuracy. Oversight that rubber-stamps the ranking is
not oversight.

A reviewer can check each finding against its quote and source, and can score an
Application again with "Score now" when it is marked Not scored. An Applicant
can ask for a review by a person from their status page; the AI score is then
hidden from the recruiter and any stored evaluation is removed.
