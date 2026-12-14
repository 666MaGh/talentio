"use client";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
    BriefcaseIcon,
    CheckCircleIcon,
    ArrowLeftIcon,
    ArrowDownIcon,
    SpinnerGapIcon,
    WarningCircleIcon,
} from "@phosphor-icons/react";
import Link from "next/link";
import Image from "next/image";
import { APPLICANT_NAME_LIMIT, APPLICANT_EMAIL_LIMIT } from "@/lib/applicant-contact";
import RequirementPills from "@/components/requirement-pills";
import { AiDisclosure } from "@/components/ai-disclosure";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

type ScreeningOption = { id: string; text: string };
type ScreeningQuestion = {
  id: string;
  text: string;
  type: "SINGLE" | "MULTIPLE";
  options: ScreeningOption[];
};

type Job = {
  id: string;
  title: string;
  description: string;
  location: string | null;
  salaryRange: string | null;
  startDate: string | null;
  screeningQuestions: ScreeningQuestion[];
};

type Condition = {
  requirementId: string;
  text: string;
};

type RequirementData = {
  id: string;
  text: string;
  kind: "MUST" | "NICE";
  interpretation: string | null;
};

type Props = {
  job?: Job | null;
  supportEmail: string;
  /** The hiring organisation. Shown above the role so applicants see who is hiring. */
  companyName?: string;
  companySlug: string;
  companyLogo?: string | null;
  /** Company description, shown as "About us" on the job page. */
  companyDescription?: string | null;
  /** Requirements to display as pills below the job description. */
  requirements?: RequirementData[];
  /** Requirements that cannot be read from a CV, answered Yes/No. */
  conditions?: Condition[];
  /** False for the demo organisation, whose listings cannot be applied to. */
  applicationsOpen?: boolean;
  previewHref?: string;
  previewAction?: React.ReactNode;
};

type SubmissionState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; statusPath: string }
  | { status: "error"; message: string };

type CoverLetterMode = "file" | "text";

type Details = {
  name: string;
  email: string;
  phone: string;
  resume: File;
  coverLetterFile: File | null;
  coverLetterText: string;
};

type DetailsSnapshot = {
  name: string;
  email: string;
  phone: string;
  resume: File | null;
  coverLetterFile: File | null;
};

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** The form accepts PDF and DOCX for the CV and the cover letter. */
function isAcceptedDocument(file: File | null): boolean {
  if (!file) return false;
  const name = file.name.toLowerCase();
  return (
    name.endsWith(".pdf") ||
    name.endsWith(".docx") ||
    file.type === "application/pdf" ||
    file.type === DOCX_MIME
  );
}

export default function ApplyForm({ job, supportEmail, companyName, companySlug, companyLogo, companyDescription, requirements = [], conditions = [], applicationsOpen = true, previewHref, previewAction }: Props) {
  const hasConditions = conditions.length > 0;
  const hasQuestions = (job?.screeningQuestions?.length ?? 0) > 0 || hasConditions;

  const [step, setStep] = useState<"details" | "questions">("details");
  const [state, setState] = useState<SubmissionState>({ status: "idle" });
  const [consentPrivacy, setConsentPrivacy] = useState(false);
  const [consentTerms, setConsentTerms] = useState(false);

  // answers: questionId → Set of selected optionIds
  const [answers, setAnswers] = useState<Record<string, Set<string>>>({});
  // conditionAnswers: requirementId → Yes/No
  const [conditionAnswers, setConditionAnswers] = useState<
    Record<string, boolean>
  >({});

  // hold step-1 values so we can re-populate after going back
  const [detailsSnapshot, setDetailsSnapshot] =
    useState<DetailsSnapshot>({
      name: "",
      email: "",
      phone: "",
      resume: null,
      coverLetterFile: null,
    });

  const [coverLetterMode, setCoverLetterMode] =
    useState<CoverLetterMode>("file");
  const [coverLetterText, setCoverLetterText] = useState("");
  const [coverLetterFile, setCoverLetterFile] = useState<File | null>(null);

  const applicationHeading = useRef<HTMLHeadingElement>(null);
  const view = state.status === "success" ? "success" : step;
  const previousView = useRef(view);
  useEffect(() => {
    if (previousView.current !== view) applicationHeading.current?.focus();
    previousView.current = view;
  }, [view]);

  const formRef = useRef<HTMLFormElement>(null);

  function toggleOption(question: ScreeningQuestion, optionId: string) {
    setAnswers((prev) => {
      const current = new Set(prev[question.id] ?? []);
      if (question.type === "SINGLE") {
        return { ...prev, [question.id]: new Set([optionId]) };
      }
      if (current.has(optionId)) {
        current.delete(optionId);
      } else {
        current.add(optionId);
      }
      return { ...prev, [question.id]: current };
    });
  }

  function readDetails(
    form: HTMLFormElement,
    snapshot: DetailsSnapshot | null,
  ): { details: Details } | { error: string } {
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const phone = String(data.get("phone") ?? "").trim();

    const resumeEntry = data.get("resume");
    const resumeFile = resumeEntry instanceof File && resumeEntry.name
      ? resumeEntry
      : snapshot?.resume ?? null;
    const coverLetterFileValue = coverLetterMode === "file" ? coverLetterFile : null;
    const coverLetterTextValue =
      coverLetterMode === "text" ? coverLetterText.trim() : "";

    if (!name || !email) {
      return { error: "Name and email are required." };
    }
    if (!resumeFile || !isAcceptedDocument(resumeFile)) {
      return { error: "Please upload a PDF or DOCX CV." };
    }
    if (resumeFile.size > MAX_UPLOAD_BYTES) {
      return { error: "Your CV must be under 5 MB." };
    }
    if (coverLetterFileValue && !isAcceptedDocument(coverLetterFileValue)) {
      return { error: "Cover letter must be a PDF or DOCX file." };
    }
    if ((coverLetterFileValue?.size ?? 0) > MAX_UPLOAD_BYTES) {
      return { error: "Your cover letter must be under 5 MB." };
    }
    if (coverLetterTextValue.length > 20_000) {
      return { error: "Cover letter must be under 20,000 characters." };
    }

    return {
      details: {
        name,
        email,
        phone,
        resume: resumeFile,
        coverLetterFile: coverLetterFileValue,
        coverLetterText: coverLetterTextValue,
      },
    };
  }

  function appendDetails(formData: FormData, details: Details) {
    formData.append("name", details.name);
    formData.append("email", details.email);
    if (details.phone) formData.append("phone", details.phone);
    formData.append("resume", details.resume);
    if (details.coverLetterFile) {
      formData.append("coverLetter", details.coverLetterFile);
    }
    if (details.coverLetterText) {
      formData.append("coverLetterText", details.coverLetterText);
    }
  }

  function handleNextStep(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const result = readDetails(e.currentTarget, detailsSnapshot);
    if ("error" in result) {
      toast.error(result.error);
      return;
    }
    setDetailsSnapshot(result.details);
    setStep("questions");
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (previewHref) return;
    setState({ status: "loading" });

    let details: Details;
    if (hasQuestions) {
      if (!detailsSnapshot.resume) {
        toast.error("Please upload a PDF or DOCX CV.");
        setState({ status: "idle" });
        return;
      }
      details = {
        ...detailsSnapshot,
        resume: detailsSnapshot.resume,
        coverLetterText: coverLetterMode === "text" ? coverLetterText.trim() : "",
      };
    } else {
      const result = readDetails(e.currentTarget, null);
      if ("error" in result) {
        toast.error(result.error);
        setState({ status: "idle" });
        return;
      }
      details = result.details;
    }

    const formData = new FormData();
    appendDetails(formData, details);

    if (job) {
      formData.append("jobId", job.id);
    }
    formData.append("consentGiven", "true");

    if (hasQuestions) {
      const answersPayload = Object.entries(answers).map(([qId, optSet]) => ({
        questionId: qId,
        optionIds: Array.from(optSet),
      }));
      formData.append("answers", JSON.stringify(answersPayload));

      if (hasConditions) {
        const conditionPayload = conditions.map((condition) => ({
          requirementId: condition.requirementId,
          answer: conditionAnswers[condition.requirementId] === true,
        }));
        formData.append("conditionAnswers", JSON.stringify(conditionPayload));
      }
    }

    try {
      const res = await fetch("/api/candidates", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        setState({
          status: "error",
          message: data.error ?? "Submission failed. Please try again.",
        });
        return;
      }

      setState({ status: "success", statusPath: data.statusPath });
      formRef.current?.reset();
    } catch {
      setState({ status: "error", message: "Network error. Please try again." });
    }
  }

  return (
    <div className="flex min-h-[89vh] flex-col bg-background">
      <main className="flex-1">
        {previewHref && (
          <div className="border-b border-border bg-muted text-sm">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8">
              <p><strong>Private preview.</strong> Applicants cannot access this page or submit this form.</p>
              {previewAction}
            </div>
          </div>
        )}
        {job && (
          <header className="border-b border-border bg-muted/50">
            <div className="mx-auto max-w-6xl px-5 pb-9 pt-5 sm:px-8 sm:pb-12">
              <Link href={previewHref ?? `/t/${companySlug}`} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground hover:underline">
                <ArrowLeftIcon aria-hidden /> {previewHref ? "Back to listing" : "All open roles"}
              </Link>
              <div className="mt-8 flex items-center gap-3 text-base font-medium">
                {companyLogo && <Image src={companyLogo} alt="" width={48} height={48} unoptimized className="size-12 object-contain" />}
                {companyName}
              </div>
              <h1 className="mt-3 max-w-[24ch] text-[clamp(2.5rem,5vw,4.75rem)] font-bold leading-[1.04] tracking-tight [overflow-wrap:anywhere]">
                {job.title}
              </h1>
              <div className="mt-7 flex flex-wrap items-end justify-between gap-6">
                <dl className="flex min-w-0 flex-wrap gap-x-10 gap-y-4 empty:hidden">
                  {[
                    ["Location", job.location],
                    ["Salary range", job.salaryRange],
                    ["Start date", job.startDate],
                  ].map(([label, value]) => value && (
                    <div key={label} className="min-w-0">
                      <dt className="text-sm text-muted-foreground">{label}</dt>
                      <dd className="mt-1 font-medium [overflow-wrap:anywhere]">{value}</dd>
                    </div>
                  ))}
                </dl>
                {applicationsOpen && (
                  <Button asChild>
                    <a href="#application">Apply for this role <ArrowDownIcon aria-hidden /></a>
                  </Button>
                )}
              </div>
            </div>
          </header>
        )}

        <div className="mx-auto grid max-w-6xl items-start gap-10 px-5 py-8 sm:px-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-16 lg:py-12">
          {job && (
            <article className="min-w-0 space-y-8 [overflow-wrap:anywhere]">
              <section>
                <h2 className="mb-4 text-2xl font-semibold">About the role</h2>
                <div
                  className="prose max-w-prose leading-relaxed text-foreground dark:prose-invert prose-headings:tracking-tight prose-h2:text-xl"
                  dangerouslySetInnerHTML={{ __html: job.description }}
                />
              </section>
              {requirements.length > 0 && (
                <section className="border-t border-border pt-6">
                  <h2 className="mb-4 text-2xl font-semibold">What we’re looking for</h2>
                  <RequirementPills requirements={requirements} />
                </section>
              )}
              {companyDescription && (
                <section className="border-t border-border pt-6">
                  <h2 className="mb-3 text-2xl font-semibold">About {companyName}</h2>
                  <p className="max-w-prose whitespace-pre-line leading-relaxed">{companyDescription}</p>
                </section>
              )}
            </article>
          )}

          <div id="application" tabIndex={-1} aria-label="Application" role="region" className="min-w-0 scroll-mt-20 [overflow-wrap:anywhere]">
            {!applicationsOpen ? (
              /* The demo organisation: the listing is here to be read. */
              <Card>
                <CardHeader>
                  <BriefcaseIcon className="size-8 text-primary" weight="fill" />
                  <CardTitle>This is the demo</CardTitle>
                  <CardDescription>
                    {companyName ?? "This organisation"} and everyone in it are
                    fictional, so applications are turned off here — nothing
                    would happen to one.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  <p className="text-sm text-muted-foreground">
                    Sign in to the demo to see the other side: applications like
                    this one, the scores, the board and the mail.
                  </p>
                  <Button asChild className="w-full">
                    <Link href="/demo">Start the demo</Link>
                  </Button>
                </CardContent>
              </Card>
            ) : state.status === "success" ? (
              /* ── Success state ── */
              <Card>
                <CardHeader>
                  <CheckCircleIcon className="size-8 text-primary" weight="fill" />
                  <h2 ref={applicationHeading} tabIndex={-1} className="scroll-mt-20 text-2xl font-semibold">Application received</h2>
                  <CardDescription>
                    Your application has been sent to {companyName || "the hiring team"}.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  <p className="text-muted-foreground text-xs">
                    Track your application status using your private status page:
                  </p>
                  <Link
                    href={state.statusPath}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-primary underline underline-offset-3"
                  >
                    Track my application
                  </Link>
                </CardContent>
                <CardFooter>
                  <Button
                    variant="outline"
                   
                    onClick={() => {
                      setDetailsSnapshot({ name: "", email: "", phone: "", resume: null, coverLetterFile: null });
                      setState({ status: "idle" });
                      setStep("details");
                      setAnswers({});
                      setConditionAnswers({});
                      setCoverLetterText("");
                      setCoverLetterFile(null);
                      setCoverLetterMode("file");
                      setConsentPrivacy(false);
                      setConsentTerms(false);
                    }}
                  >
                    Submit another application
                  </Button>
                </CardFooter>
              </Card>
            ) : step === "details" || !hasQuestions ? (
              /* ── Step 1: Details ── */
              <Card>
                <CardHeader className="gap-2 border-b border-border">
                  {hasQuestions && <p className="text-sm font-medium text-muted-foreground">Step 1 of 2</p>}
                  <h2 ref={applicationHeading} tabIndex={-1} className="scroll-mt-20 text-2xl font-semibold">Your application</h2>
                  <CardDescription>Add your contact details and attach your CV.</CardDescription>
                </CardHeader>
                <CardContent>
                  <form
                    ref={formRef}
                    onSubmit={hasQuestions ? handleNextStep : handleSubmit}
                    className="flex flex-col gap-4"
                  >
                    <div className="flex flex-col gap-2">
                      <Label htmlFor="name">Full Name</Label>
                      <Input
                        id="name"
                        name="name"
                        type="text"
                        maxLength={APPLICANT_NAME_LIMIT}
                        autoComplete="name"
                        required
                        placeholder="Jane Doe"
                        defaultValue={detailsSnapshot.name}
                      />
                    </div>

                    <div className="flex flex-col gap-2">
                      <Label htmlFor="email">Email Address</Label>
                      <Input
                        id="email"
                        name="email"
                        maxLength={APPLICANT_EMAIL_LIMIT}
                        autoComplete="email"
                        type="email"
                        required
                        placeholder="jane@example.com"
                        defaultValue={detailsSnapshot.email}
                      />
                    </div>

                    <div className="flex flex-col gap-2">
                      <Label htmlFor="phone">
                        Phone{" "}
                        <span className="font-normal text-muted-foreground">
                          (optional)
                        </span>
                      </Label>
                      <Input
                        id="phone"
                        name="phone"
                        type="tel"
                        autoComplete="tel"
                        maxLength={40}
                        placeholder="+44 7700 900000"
                        defaultValue={detailsSnapshot.phone}
                      />
                    </div>

                    <div className="flex flex-col gap-2">
                      <Label htmlFor="resume">CV</Label>
                      <Input
                        id="resume"
                        name="resume"
                        type="file"
                        accept={".pdf,.docx,application/pdf," + DOCX_MIME}
                        required={!detailsSnapshot.resume}
                      />
                      {detailsSnapshot.resume ? (
                        <p className="text-xs text-muted-foreground">
                          Previously uploaded:{" "}
                          <span className="font-medium">
                            {detailsSnapshot.resume.name}
                          </span>
                          . Select a new file to replace it.
                        </p>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          PDF or DOCX, max 5 MB
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col gap-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Label htmlFor={coverLetterMode === "file" ? "coverLetter" : "coverLetterText"}>
                          Cover letter{" "}
                          <span className="font-normal text-muted-foreground">
                            (optional)
                          </span>
                        </Label>
                        <div
                          role="group"
                          aria-label="Cover letter input method"
                          className="flex gap-2"
                        >
                          {(
                            [
                              ["file", "Upload"],
                              ["text", "Write"],
                            ] as const
                          ).map(([mode, label]) => (
                            <Button
                              key={mode}
                              type="button"
                              variant={coverLetterMode === mode ? "default" : "outline"}
                              aria-pressed={coverLetterMode === mode}
                              onClick={() => setCoverLetterMode(mode)}
                            >
                              {label}
                            </Button>
                          ))}
                        </div>
                      </div>

                      {coverLetterMode === "file" ? (
                        <Input
                          id="coverLetter"
                          name="coverLetter"
                          type="file"
                          accept={".pdf,.docx,application/pdf," + DOCX_MIME}
                          onChange={(event) =>
                            setCoverLetterFile(event.target.files?.[0] ?? null)
                          }
                        />
                      ) : (
                        <Textarea
                          id="coverLetterText"
                          name="coverLetterText"
                          rows={5}
                          maxLength={20_000}
                          placeholder="Tell us why you are a good fit for this role."
                          value={coverLetterText}
                          onChange={(event) =>
                            setCoverLetterText(event.target.value)
                          }
                        />
                      )}
                      <p className="text-xs text-muted-foreground">
                        {coverLetterMode === "file"
                          ? "PDF or DOCX, max 5 MB. Optional."
                          : "Typed here. Optional."}
                      </p>
                    </div>

                    {!hasQuestions && state.status === "error" && (
                      <Alert variant="destructive">
                        <WarningCircleIcon />
                        <AlertTitle>Submission failed</AlertTitle>
                        <AlertDescription>{state.message}</AlertDescription>
                      </Alert>
                    )}

                    {/* EU AI Act Art. 50 disclosure — must be visible before submitting */}
                    {!hasQuestions && <AiDisclosure />}

                    {/* GDPR consent (single-step only) */}
                    {!hasQuestions && (
                      <div className="flex flex-col gap-3 box-in border bg-muted/40 p-4">
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            id="consentPrivacy"
                            checked={consentPrivacy}
                            onChange={(e) => setConsentPrivacy(e.target.checked)}
                            className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-primary"
                          />
                          <label
                            htmlFor="consentPrivacy"
                            className="text-xs text-muted-foreground leading-relaxed cursor-pointer"
                          >
                            I have read and agree to the{" "}
                            <Link
                              href="/privacy"
                              target="_blank"
                              className="text-primary underline underline-offset-3 font-medium"
                            >
                              Privacy Policy
                            </Link>{" "}
                            and consent to my personal data being processed for
                            recruitment purposes.
                          </label>
                        </div>
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            id="consentTerms"
                            checked={consentTerms}
                            onChange={(e) => setConsentTerms(e.target.checked)}
                            className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-primary"
                          />
                          <label
                            htmlFor="consentTerms"
                            className="text-xs text-muted-foreground leading-relaxed cursor-pointer"
                          >
                            I understand my data will be retained for up to 12
                            months and I may contact{" "}
                            <a
                              href={`mailto:${supportEmail}`}
                              className="text-primary underline underline-offset-3 font-medium"
                            >
                              {supportEmail}
                            </a>{" "}
                            to access, correct, or delete my data at any time.
                          </label>
                        </div>
                      </div>
                    )}

                    <Button
                      type="submit"
                      disabled={
                        state.status === "loading" ||
                        (!hasQuestions && (Boolean(previewHref) || !consentPrivacy || !consentTerms))
                      }
                      className="w-full"
                    >
                      {state.status === "loading" && !hasQuestions && (
                        <SpinnerGapIcon
                          data-icon="inline-start"
                          className="animate-spin"
                        />
                      )}
                      {hasQuestions
                        ? "Next →"
                        : state.status === "loading"
                          ? "Submitting…"
                          : "Submit Application"}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            ) : (
              /* ── Step 2: Screening Questions ── */
              (() => {
                const allAnswered =
                  (job?.screeningQuestions.every(
                    (q) => (answers[q.id]?.size ?? 0) > 0,
                  ) ?? true) &&
                  conditions.every(
                    (condition) =>
                      conditionAnswers[condition.requirementId] !== undefined,
                  );
                return (
              <Card>
                <CardHeader className="gap-2 border-b border-border">
                  <p className="text-sm font-medium text-muted-foreground">Step 2 of 2</p>
                  <h2 ref={applicationHeading} tabIndex={-1} className="scroll-mt-20 text-2xl font-semibold">Questions about the role</h2>
                  <CardDescription>Answer each question to submit your application.</CardDescription>
                </CardHeader>
                <CardContent>
                  <form
                    ref={formRef}
                    onSubmit={handleSubmit}
                    className="flex flex-col gap-6"
                  >
                    {job!.screeningQuestions.map((q) => (
                      <fieldset key={q.id} className="min-w-0">
                        <legend className="text-base font-medium">{q.text}</legend>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {q.type === "SINGLE" ? "Select one" : "Select all that apply"}
                        </p>
                        <div className="mt-3 grid gap-2">
                          {q.options.map((opt) => (
                            <label key={opt.id} className="flex cursor-pointer items-start gap-3 border-b border-border py-2 text-sm leading-relaxed">
                              <input
                                type={q.type === "SINGLE" ? "radio" : "checkbox"}
                                name={q.id}
                                checked={answers[q.id]?.has(opt.id) ?? false}
                                onChange={() => toggleOption(q, opt.id)}
                                className="mt-1 shrink-0 accent-primary"
                              />
                              {opt.text}
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    ))}

                    {conditions.length > 0 && (
                      <div className="flex flex-col gap-3 box-in border bg-muted/20 p-4">
                        <div>
                          <p className="text-base font-semibold">Conditions</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            These cannot be read from your CV, so please confirm
                            each one.
                          </p>
                        </div>
                        {conditions.map((condition) => (
                          <div
                            key={condition.requirementId}
                            className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <p className="text-sm leading-snug">
                              {condition.text}
                            </p>
                            <div className="flex shrink-0 gap-2">
                              {[
                                { label: "Yes", value: true },
                                { label: "No", value: false },
                              ].map((option) => {
                                const selected =
                                  conditionAnswers[condition.requirementId] ===
                                  option.value;
                                return (
                                  <Button
                                    key={option.label}
                                    type="button"
                                    variant="outline"
                                    aria-pressed={selected}
                                    onClick={() =>
                                      setConditionAnswers((prev) => ({
                                        ...prev,
                                        [condition.requirementId]: option.value,
                                      }))
                                    }
                                    className={cn(
                                      "min-w-14",
                                      selected
                                        ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
                                        : "bg-background",
                                    )}
                                  >
                                    {option.label}
                                  </Button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {state.status === "error" && (
                      <Alert variant="destructive">
                        <WarningCircleIcon />
                        <AlertTitle>Submission failed</AlertTitle>
                        <AlertDescription>{state.message}</AlertDescription>
                      </Alert>
                    )}

                    {/* EU AI Act Art. 50 disclosure — must be visible before submitting */}
                    <AiDisclosure />

                    {/* GDPR consent */}
                    <div className="flex flex-col gap-3 box-in border bg-muted/40 p-4">
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          id="consentPrivacy2"
                          checked={consentPrivacy}
                          onChange={(e) => setConsentPrivacy(e.target.checked)}
                          className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-primary"
                        />
                        <label
                          htmlFor="consentPrivacy2"
                          className="text-xs text-muted-foreground leading-relaxed cursor-pointer"
                        >
                          I have read and agree to the{" "}
                          <Link
                            href="/privacy"
                            target="_blank"
                            className="text-primary underline underline-offset-3 font-medium"
                          >
                            Privacy Policy
                          </Link>{" "}
                          and consent to my personal data being processed for
                          recruitment purposes.
                        </label>
                      </div>
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          id="consentTerms2"
                          checked={consentTerms}
                          onChange={(e) => setConsentTerms(e.target.checked)}
                          className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-primary"
                        />
                        <label
                          htmlFor="consentTerms2"
                          className="text-xs text-muted-foreground leading-relaxed cursor-pointer"
                        >
                          I understand my data will be retained for up to 12
                          months and I may contact{" "}
                          <a
                            href={`mailto:${supportEmail}`}
                            className="text-primary underline underline-offset-3 font-medium"
                          >
                            {supportEmail}
                          </a>{" "}
                          to access, correct, or delete my data at any time.
                        </label>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="flex-1"
                        onClick={() => setStep("details")}
                        disabled={state.status === "loading"}
                      >
                        ← Back
                      </Button>
                      <Button
                        type="submit"
                        className="flex-1"
                        disabled={
                          state.status === "loading" ||
                          Boolean(previewHref) ||
                          !consentPrivacy ||
                          !consentTerms ||
                          !allAnswered
                        }
                      >
                        {state.status === "loading" && (
                          <SpinnerGapIcon
                            data-icon="inline-start"
                            className="animate-spin"
                          />
                        )}
                        {state.status === "loading"
                          ? "Submitting…"
                          : "Submit Application"}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
                );
              })()
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
