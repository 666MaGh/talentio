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
    MapPinIcon,
    SpinnerGapIcon,
    WarningCircleIcon,
} from "@phosphor-icons/react";
import Link from "next/link";
import RequirementPills from "@/components/requirement-pills";
import { ListChecksIcon } from "@phosphor-icons/react";
import { AiDisclosure } from "@/components/ai-disclosure";
import { useRef, useState } from "react";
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
  /** Company description, shown as "About us" on the job page. */
  companyDescription?: string | null;
  /** Requirements to display as pills below the job description. */
  requirements?: RequirementData[];
  /** Requirements that cannot be read from a CV, answered Yes/No. */
  conditions?: Condition[];
  /** False for the demo organisation, whose listings cannot be applied to. */
  applicationsOpen?: boolean;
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

function StepDot({ active, done }: { active?: boolean; done?: boolean }) {
  return (
    <div
      className={cn(
        "size-2 rounded-full transition-colors",
        done
          ? "bg-primary"
          : active
            ? "ring-2 ring-primary ring-offset-1 bg-primary"
            : "bg-muted-foreground/30",
      )}
    />
  );
}

export default function ApplyForm({ job, supportEmail, companyName, companyDescription, requirements = [], conditions = [], applicationsOpen = true }: Props) {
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

  const formRef = useRef<HTMLFormElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const coverLetterInputRef = useRef<HTMLInputElement>(null);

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

    // If the user navigated back, the file inputs may be empty — fall back to
    // the previously captured snapshot so they don't have to upload again.
    const resumeFile =
      fileInputRef.current?.files?.[0] ?? snapshot?.resume ?? null;
    const coverLetterFileValue =
      coverLetterMode === "file"
        ? (coverLetterInputRef.current?.files?.[0] ??
          coverLetterFile ??
          snapshot?.coverLetterFile ??
          null)
        : null;
    const coverLetterTextValue =
      coverLetterMode === "text" ? coverLetterText.trim() : "";

    if (!name || !email) {
      return { error: "Name and email are required." };
    }
    if (name.length > 30 || email.length > 30) {
      return { error: "Name and email must be under 30 characters." };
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
        {/* Layout: single col mobile, 2-col desktop when job present */}
        <div
          className={
            job
              ? "mx-auto grid max-w-6xl gap-8 px-4 py-6 md:grid-cols-[1fr_400px] md:items-start md:px-6"
              : "mx-auto flex max-w-md flex-col p-6"
          }
        >
          {/* Left: job description */}
          {job && (
            <div>
              <header className="mb-6 flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <BriefcaseIcon className="size-5 shrink-0 text-primary" weight="fill" />
                  <h1 className="text-3xl font-bold tracking-tight">{job.title}</h1>
                </div>
                {companyName && (
                  <p className="text-base text-muted-foreground">{companyName}</p>
                )}
                {(job.location || job.salaryRange || job.startDate) && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                    {job.location && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPinIcon className="size-4 shrink-0" />
                        {job.location}
                      </span>
                    )}
                    {job.salaryRange && <span>{job.salaryRange}</span>}
                    {job.startDate && <span>Start: {job.startDate}</span>}
                  </div>
                )}
              </header>

              {companyDescription && (
                <section className="mb-6">
                  <h2 className="mb-2 text-xl font-semibold tracking-tight">About us</h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {companyDescription}
                  </p>
                </section>
              )}

              <div
                className="prose dark:prose-invert max-w-none text-foreground prose-h2:text-xl prose-h2:font-semibold prose-h2:tracking-tight"
                dangerouslySetInnerHTML={{ __html: job.description }}
              />

              {requirements.length > 0 && (
                <section className="mt-8 border-t border-border pt-6">
                  <div className="mb-3 flex items-center gap-2">
                    <ListChecksIcon className="size-4 shrink-0 text-primary" />
                    <h2 className="text-xl font-semibold tracking-tight">
                      What we are looking for
                    </h2>
                  </div>
                  <RequirementPills requirements={requirements} />
                </section>
              )}
            </div>
          )}

          {/* Right: form */}
          <div className="md:sticky md:top-20">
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
                  <CardTitle>Application Submitted!</CardTitle>
                  <CardDescription>
                    Your application is being evaluated by our AI engine.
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
                    View Status
                  </Link>
                </CardContent>
                <CardFooter>
                  <Button
                    variant="outline"
                   
                    onClick={() => {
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
                <CardHeader>
                  <CardTitle>Apply Now</CardTitle>
                  <CardDescription>
                    {job
                      ? `Applying for: ${job.title}`
                      : "Submit your application and our AI engine will evaluate your profile."}
                  </CardDescription>
                  {hasQuestions && (
                    <div className="flex items-center gap-2 pt-1">
                      <StepDot active />
                      <div className="h-px w-6 bg-border" />
                      <StepDot />
                    </div>
                  )}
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
                        maxLength={30}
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
                        maxLength={30}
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
                        maxLength={40}
                        placeholder="+44 7700 900000"
                        defaultValue={detailsSnapshot.phone}
                      />
                    </div>

                    <div className="flex flex-col gap-2">
                      <Label htmlFor="resume">CV</Label>
                      <Input
                        ref={fileInputRef}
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
                      <div className="flex items-center justify-between gap-2">
                        <Label htmlFor="coverLetterText">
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
                          ref={coverLetterInputRef}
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
                        (!hasQuestions && (!consentPrivacy || !consentTerms))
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
                <CardHeader>
                  <CardTitle>One last step</CardTitle>
                  <CardDescription>
                    Please answer the following questions for this role.
                  </CardDescription>
                  <div className="flex items-center gap-2 pt-1">
                    <StepDot done />
                    <div className="h-px w-6 bg-primary/40" />
                    <StepDot active />
                  </div>
                </CardHeader>
                <CardContent>
                  <form
                    ref={formRef}
                    onSubmit={handleSubmit}
                    className="flex flex-col gap-6"
                  >
                    {job!.screeningQuestions.map((q) => (
                      <div key={q.id} className="flex flex-col gap-3">
                        <div>
                          <p className="text-base font-medium leading-snug">
                            {q.text}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {q.type === "SINGLE"
                              ? "Select one"
                              : "Select all that apply"}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {q.options.map((opt) => {
                            const selected = answers[q.id]?.has(opt.id) ?? false;
                            return (
                              <Button
                                key={opt.id}
                                type="button"
                                variant="outline"
                                aria-pressed={selected}
                                onClick={() => toggleOption(q, opt.id)}
                                className={cn(
                                  "h-auto whitespace-normal rounded-lg px-3.5 py-2 text-left text-sm font-medium transition-[background-color,border-color,color,opacity]",
                                  selected
                                    ? "border-primary bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground"
                                    : "border-border bg-background text-foreground hover:border-foreground/40 hover:bg-background",
                                )}
                              >
                                {opt.text}
                              </Button>
                            );
                          })}
                        </div>
                      </div>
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
                            <div className="flex shrink-0 gap-1.5">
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
