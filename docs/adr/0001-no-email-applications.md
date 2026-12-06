---
status: accepted
---

# Applications arrive only through the web form, never by email

Applicants apply through the Job's public page. We considered also accepting applications sent to a per-Job email address (parsing attachments and personal data into an Application) and decided against it: email arrives with no consent step, no AI disclosure, no structured fields (phone, Condition answers, cover letter) and unreliable attachments, and the form is what makes the AI score and the "review without AI" request possible.

Each Job still gets a unique address, `jobtoken+applicationtoken@organisation.talentio.cloud`, but it is used only to route replies into the right Thread and to track them. Do not add an application path to it.

## Consequences

Inbound mail (Postmark, wildcard MX on `*.talentio.cloud`) is built for replies only, in the last build step. Anyone who emails an application to that address gets no Application created.
