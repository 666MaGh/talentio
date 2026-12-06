# Talentio

Talentio lets a small business publish job ads and collect applications from visitors, then move those applications through a hiring board and message the applicants.

## Language

### People and places

**Organisation**:
A business using Talentio, with its own Jobs, Recruiters, public pages and Company profile. Called Tenant in the code and the database; it is the same thing.
_Avoid_: Company, account

**Recruiter**:
A person at an Organisation who manages its Jobs and Applications.
_Avoid_: Hiring manager, user, personen som anställer

**Platform admin**:
A person who runs Talentio itself — the OpenRouter key and the pricing for every Organisation — rather than one Organisation's hiring. Recognised by email, not by membership, and may belong to no Organisation. Called super admin in the code.
_Avoid_: Super admin, system admin, owner

**Session**:
A Recruiter who is signed in, whose account still exists and who belongs to at least one Organisation. A Platform admin is the exception: they may belong to none. When the account or its last membership disappears the Session ends, whatever the browser still holds.
_Avoid_: Login, inloggning

**Applicant**:
A person who applies to a Job.
_Avoid_: Candidate, sökande

### Jobs and applications

**Job**:
An open position an Organisation advertises and collects Applications for.
_Avoid_: Listing, ad, posting, jobbanons

**Application**:
One Applicant's application to one Job. It is the unit a Recruiter moves between Stages. The same person applying to two Jobs makes two unrelated Applications.
_Avoid_: Candidate, ansökan

**Cover letter**:
An optional letter an Applicant adds to an Application, either uploaded or typed in.
_Avoid_: Personligt brev

**Board**:
The view of one Job's Applications, laid out as columns by Stage.
_Avoid_: Kanban, pipeline, list

**Stage**:
A fixed step an Application sits in on a Board: New, Interview, Offer or Hired. Rejected Applications sit outside the Stages as Rejected. An Application changes Stage only when a Recruiter moves it.
_Avoid_: Status, column, step

### Matching

**Requirement**:
One thing a Job asks of an Applicant, shown as a pill and marked Must have or Nice to have. It carries a short interpretation of what counts, which the Recruiter can edit.
_Avoid_: Tag, criterion, keyword, pill

**Condition**:
A Requirement that cannot be read from a CV, such as workplace or travel. The Applicant answers it in the application form.
_Avoid_: Screening question

**AI score**:
A rating of how well an Application matches its Job, produced for every Application. It comes with Strengths, Gaps and Risk factors, each tied to what the Applicant's materials say. It informs a Recruiter's decision and never moves or rejects an Application.
_Avoid_: Evaluation result, grade

**Strength**:
A Requirement the Application's materials support, shown with a quote and where it appears. Outcome label: Matched.
_Avoid_: Pro, styrka

**Gap**:
A Requirement the Application's materials do not show at all. Outcome label: Not shown.
_Avoid_: Missing keyword, lucka

**Risk factor**:
A concern or uncertainty about an Application that a Recruiter should check, beyond a plainly missing Requirement. Outcome label: Unclear. An item appears in only one of Strengths, Gaps and Risk factors.
_Avoid_: Con, weakness, riskfaktor

### Writing and talking

**Company profile**:
An Organisation's presentation and examples of its earlier job ads, used as reference when writing a Job. The presentation can also appear as "About us" on the Organisation's public Job pages.
_Avoid_: About page, brand kit

**Ad assist**:
AI help in writing a Job, either drafting it from a description of the person wanted or reviewing an existing text. It never publishes; the Recruiter does.
_Avoid_: Ad generator

**Thread**:
The messages exchanged between a Recruiter and an Applicant about one Application.
_Avoid_: Conversation, inbox
