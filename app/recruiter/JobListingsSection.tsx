"use client";

import DuplicateListing from "./DuplicateListing";
import ListingArchive from "./ListingArchive";
import type { PublicationAccess } from "./publication-access";
import ListingPublication from "./ListingPublication";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { cn } from "@/lib/utils";
import RequirementsEditor, {
    type RequirementDraft,
} from "@/app/recruiter/RequirementsEditor";
import {
    BriefcaseIcon,
    CaretLeftIcon,
    CaretRightIcon,
    CopySimpleIcon,
    LinkSimpleIcon,
    MagnifyingGlassIcon,
    MapPinIcon,
    PencilSimpleIcon,
    PlusCircleIcon,
    SpinnerGapIcon,
    TrashIcon,
    XIcon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

type JobRequirement = {
  text: string;
  kind: "MUST" | "NICE";
  interpretation: string | null;
  isCondition: boolean;
  conditionText: string | null;
};

type Job = {
  id: string;
  slug: string;
  title: string;
  description: string;
  location: string | null;
  salaryRange: string | null;
  publishedAt: string | null;
  expiresAt: string | null;
  startDate: string | null;
  isActive: boolean;
  archivedAt: string | null;
  createdAt: Date;
  requirements: JobRequirement[];
  _count: { applications: number; screeningQuestions: number };
};

type QuestionDraft = {
  text: string;
  type: "SINGLE" | "MULTIPLE";
  options: { text: string }[];
};

type Props = {
  listings: Job[];
  editId?: string;
  creating?: boolean;
  total: number;
  page: number;
  totalPages: number;
  q: string;
  status: "all" | "active" | "inactive" | "archived";
  tenantSlug: string;
  trial: boolean;
  publicationAccess: PublicationAccess;
};

type EditState = {
  id: string;
  title: string;
  location: string;
  description: string;
  salaryRange: string;
  publishedAt: string;
  expiresAt: string;
  startDate: string;
  requirements: RequirementDraft[];
} | null;

function toEditState(listing: Job): NonNullable<EditState> {
  return {
    id: listing.id,
    title: listing.title,
    location: listing.location ?? "",
    description: listing.description,
    salaryRange: listing.salaryRange ?? "",
    publishedAt: listing.publishedAt ?? "",
    expiresAt: listing.expiresAt ?? "",
    startDate: listing.startDate ?? "",
    requirements: listing.requirements.map((requirement) => ({
      text: requirement.text,
      kind: requirement.kind,
      interpretation: requirement.interpretation ?? "",
      isCondition: requirement.isCondition,
      conditionText: requirement.conditionText ?? "",
    })),
  };
}

/** Maps the editor's draft shape to the API's requirement payload. */
function toRequirementPayload(requirements: RequirementDraft[]) {
  return requirements
    .filter((requirement) => requirement.text.trim())
    .map((requirement) => ({
      text: requirement.text.trim(),
      kind: requirement.kind,
      interpretation: requirement.interpretation.trim(),
      isCondition: requirement.isCondition,
      conditionText: requirement.isCondition
        ? requirement.conditionText.trim() || requirement.text.trim()
        : undefined,
    }));
}

export default function JobListingsSection({ listings, total, page, totalPages, q, status, tenantSlug, editId, creating = false, trial, publicationAccess }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const overviewHref = editId ? `/recruiter/jobs/${editId}/overview` : undefined;
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [description, setDescription] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [createRequirements, setCreateRequirements] = useState<RequirementDraft[]>(
    [],
  );
  const [editState, setEditState] = useState<EditState>(() => {
    const listing = listings.find((item) => item.id === editId);
    return listing ? toEditState(listing) : null;
  });
  const [editError, setEditError] = useState<string | null>(null);
  const [isEditSubmitting, setIsEditSubmitting] = useState(false);
  const [searchInput, setSearchInput] = useState(q);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const [questionsDraft, setQuestionsDraft] = useState<QuestionDraft[]>([]);
  const [questionsLoading, setQuestionsLoading] = useState(() => Boolean(editId));
  const [questionsError, setQuestionsError] = useState<string | null>(null);

  useEffect(() => () => clearTimeout(searchTimerRef.current), []);

  const activeEditId = editState?.id;
  const questionsReqRef = useRef(0);

  // Fetch the listing's screening questions whenever the edit form opens, so the
  // form is the single place to edit both requirements and questions. State is
  // only touched once the request settles, keeping opening to a single render.
  useEffect(() => {
    if (!activeEditId) {
      questionsReqRef.current++;
      return;
    }
    const req = ++questionsReqRef.current;
    const isStale = () => req !== questionsReqRef.current;
    fetch(`/api/job-listings/${activeEditId}/questions?manage=1`)
      .then(async (res) => {
        if (!res.ok) {
          if (!isStale()) setQuestionsError("Failed to load questions.");
          return;
        }
        const data = await res.json();
        if (isStale()) return;
        setQuestionsDraft(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (data.questions as any[]).map((question) => ({
            text: question.text,
            type: question.type as "SINGLE" | "MULTIPLE",
            options: question.options.map((option: { text: string }) => ({
              text: option.text,
            })),
          })),
        );
        setQuestionsError(null);
      })
      .catch(() => {
        if (!isStale()) {
          setQuestionsError("Failed to load questions.");
          setQuestionsDraft([]);
        }
      })
      .finally(() => {
        if (!isStale()) setQuestionsLoading(false);
      });
  }, [activeEditId]);

  function addQuestion() {
    setQuestionsDraft((d) => [
      ...d,
      { text: "", type: "SINGLE", options: [{ text: "" }, { text: "" }] },
    ]);
  }

  function removeQuestion(qi: number) {
    setQuestionsDraft((d) => d.filter((_, i) => i !== qi));
  }

  function updateQuestion(qi: number, field: "text" | "type", value: string) {
    setQuestionsDraft((d) =>
      d.map((q, i) => (i === qi ? { ...q, [field]: value } : q)),
    );
  }

  function addOption(qi: number) {
    setQuestionsDraft((d) =>
      d.map((q, i) =>
        i === qi ? { ...q, options: [...q.options, { text: "" }] } : q,
      ),
    );
  }

  function removeOption(qi: number, oi: number) {
    setQuestionsDraft((d) =>
      d.map((q, i) =>
        i === qi
          ? { ...q, options: q.options.filter((_, j) => j !== oi) }
          : q,
      ),
    );
  }

  function updateOption(qi: number, oi: number, value: string) {
    setQuestionsDraft((d) =>
      d.map((q, i) =>
        i === qi
          ? {
              ...q,
              options: q.options.map((o, j) =>
                j === oi ? { text: value } : o,
              ),
            }
          : q,
      ),
    );
  }

  function buildUrl(overrides: Partial<{ q: string; status: string; page: string }>) {
    const params = new URLSearchParams();
    const q_ = "q" in overrides ? overrides.q! : q;
    const status_ = "status" in overrides ? overrides.status! : status;
    const page_ = "page" in overrides ? overrides.page! : String(page);
    if (q_) params.set("q", q_);
    if (status_ !== "all") params.set("status", status_);
    if (page_ !== "1") params.set("page", page_);
    const qs = params.toString();
    return `/recruiter${qs ? `?${qs}` : ""}`;
  }

  function handleSearchChange(val: string) {
    setSearchInput(val);
    clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => {
      startTransition(() => router.push(buildUrl({ q: val, page: "1" })));
    }, 300);
  }

  /**
   * Drafts a description with AI. Returns the HTML, or null on failure (the
   * error is surfaced as a toast). Shared by the create and edit forms so both
   * behave identically.
   */
  async function generateDescription(
    title: string,
    requirements: RequirementDraft[],
  ): Promise<string | null> {
    if (!title?.trim()) {
      toast("Please enter a job title first.");
      return null;
    }
    setIsGenerating(true);
    try {
      const res = await fetch("/api/jobs/generate-description", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          requirements: requirements
            .filter((r) => r.text.trim())
            .map((r) => ({ text: r.text, kind: r.kind })),
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        toast(err.error ?? "Failed to generate description");
        return null;
      }
      const data = await res.json();
      return data.description as string;
    } catch {
      toast("Network error. Please try again.");
      return null;
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setIsSubmitting(true);

    const data = new FormData(e.currentTarget);
    const body = {
      title: data.get("title") as string,
      description,
      isActive: false,
      location: (data.get("location") as string) || undefined,
      salaryRange: (data.get("salaryRange") as string) || undefined,
      publishedAt: (data.get("publishedAt") as string) || undefined,
      expiresAt: (data.get("expiresAt") as string) || undefined,
      startDate: (data.get("startDate") as string) || undefined,
      requirements: toRequirementPayload(createRequirements),
    };

    if (!body.description || body.description === "<p></p>") {
      setFormError("Description is required.");
      setIsSubmitting(false);
      return;
    }

    try {
      const res = await fetch("/api/job-listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const json = await res.json();
        setFormError(json.error ?? "Failed to create listing");
        return;
      }

      const listing = await res.json();
      router.replace(`/recruiter/jobs/${listing.id}/overview`);
    } catch {
      setFormError("Network error. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleUpdate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editState) return;
    setEditError(null);
    setIsEditSubmitting(true);

    if (!editState.description || editState.description === "<p></p>") {
      setEditError("Description is required.");
      setIsEditSubmitting(false);
      return;
    }

    for (const question of questionsDraft) {
      if (!question.text.trim()) {
        setEditError("All questions must have text.");
        setIsEditSubmitting(false);
        return;
      }
      if (question.options.length < 2) {
        setEditError("Each question must have at least 2 options.");
        setIsEditSubmitting(false);
        return;
      }
      if (question.options.some((option) => !option.text.trim())) {
        setEditError("All options must have text.");
        setIsEditSubmitting(false);
        return;
      }
    }

    const data = new FormData(e.currentTarget);
    const body = {
      title: data.get("edit-title") as string,
      description: editState.description,
      location: String(data.get("edit-location") ?? ""),
      salaryRange: String(data.get("edit-salaryRange") ?? ""),
      publishedAt: String(data.get("edit-publishedAt") ?? ""),
      expiresAt: String(data.get("edit-expiresAt") ?? ""),
      startDate: String(data.get("edit-startDate") ?? ""),
    };

    try {
      const res = await fetch(`/api/job-listings/${editState.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const json = await res.json();
        setEditError(json.error ?? "Failed to update listing");
        return;
      }

      // Requirements are saved as a set via their own endpoint, mirroring create.
      const requirementsRes = await fetch(
        `/api/job-listings/${editState.id}/requirements`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ requirements: toRequirementPayload(editState.requirements) }),
        },
      );
      if (!requirementsRes.ok) {
        const json = await requirementsRes.json().catch(() => ({}));
        setEditError(json.error ?? "Failed to update requirements");
        return;
      }

      // Screening questions are saved as a set via their own endpoint.
      const questionsRes = await fetch(
        `/api/job-listings/${editState.id}/questions`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ questions: questionsDraft }),
        },
      );
      if (!questionsRes.ok) {
        const json = await questionsRes.json().catch(() => ({}));
        setEditError(json.error ?? "Failed to update questions");
        return;
      }

      setEditState(null);
      toast.success("Listing updated");
      startTransition(() => router.refresh());
    } catch {
      setEditError("Network error. Please try again.");
    } finally {
      setIsEditSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      const res = await fetch(`/api/job-listings/${id}`, { method: "DELETE" });
      if (!res.ok) {
        toast.error("Could not delete the listing. Please try again.");
        return;
      }
      toast.success("Listing deleted");
      startTransition(() => router.refresh());
    } catch {
      toast.error("Network error. Could not delete the listing.");
    }
  }

  const filtered = Boolean(q) || status !== "all";
  const firstListing = !filtered && page === 1 && total === 0;
  return (
    <div className={isPending ? "opacity-60 pointer-events-none" : ""}>
      <div className="mb-5 flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight">
            {editId ? listings[0]?.title : creating ? "Add listing" : "Job Listings"}
          </h1>
          {!editId && !creating && (
            <div className="text-sm text-muted-foreground">
              {total} {total === 1 ? "listing" : "listings"}
            </div>
          )}
        </div>
        {overviewHref ? (
          <Button asChild variant="outline"><Link href={overviewHref}>Back to listing</Link></Button>
        ) : creating || firstListing ? null : (
          <Button asChild variant="default">
            <Link href="/recruiter/add">Add listing</Link>
          </Button>
        )}
      </div>

      {/* Create form */}
      {creating && (
        <Card className="mb-4 w-full [--padding:1.5rem] [--outer-radius:2rem]">
          <CardHeader>
            <CardDescription>{trial ? "Save a draft to preview it privately." : "Save the listing, then publish it when it’s ready."}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="jl-title">Title</Label>
                  <Input
                    id="jl-title"
                    name="title"
                    placeholder="e.g. Senior Backend Engineer"
                    required
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="jl-location">Location</Label>
                  <Input
                    id="jl-location"
                    name="location"
                    placeholder="e.g. Remote / Berlin, DE (optional)"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="jl-salary">Salary range</Label>
                  <Input
                    id="jl-salary"
                    name="salaryRange"
                    placeholder="e.g. £50,000–£70,000"
                   
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="jl-published">Published</Label>
                  <Input
                    id="jl-published"
                    name="publishedAt"
                    disabled={trial}
                    type="date"
                   
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="jl-expires">Expires</Label>
                  <Input
                    id="jl-expires"
                    name="expiresAt"
                    type="date"
                   
                  />
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="jl-start">Start date <span className="font-normal text-muted-foreground">(optional)</span></Label>
                <Input
                  id="jl-start"
                  name="startDate"
                  placeholder="e.g. ASAP, January 2025, or a specific date"
                 
                />
              </div>
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <Label>Description</Label>
                  <Button
                    type="button"
                    variant="outline"
                    className="gap-1"
                    disabled={trial || isGenerating}
                    onClick={async () => {
                      const titleEl = document.getElementById("jl-title") as HTMLInputElement;
                      const next = await generateDescription(
                        titleEl?.value ?? "",
                        createRequirements,
                      );
                      if (next) setDescription(next);
                    }}
                  >
                    {isGenerating ? <SpinnerGapIcon className="size-3 animate-spin" /> : <CopySimpleIcon className="size-3" />}
                    {isGenerating ? "Generating…" : "Write with AI"}
                  </Button>
                </div>
                <RichTextEditor
                  value={description}
                  onChange={setDescription}
                  placeholder="Describe the role, requirements, and responsibilities…"
                />
              </div>
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <Label>Requirements</Label>
                  <span className="text-xs text-muted-foreground">
                    The AI scores against these
                  </span>
                </div>
                <RequirementsEditor
                  value={createRequirements}
                  onChange={setCreateRequirements}
                />
              </div>
              {formError && (
                <p role="alert" className="text-sm text-destructive">{formError}</p>
              )}
              <div className="flex justify-end gap-2">
                <Button asChild variant="outline">
                  <Link href="/recruiter">Cancel</Link>
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Saving…" : "Save unpublished listing"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {!editId && !creating && (
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-xs w-full">
            <MagnifyingGlassIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground pointer-events-none" />
            <Input className="pl-8"
              placeholder="Search listings…"
              value={searchInput}
              onChange={(e) => handleSearchChange(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(["all", "active", "inactive", "archived"] as const).map((s) => (
              <Button
                key={s}
                variant={status === s ? "default" : "outline"}
                className="capitalize"
                onClick={() =>
                  startTransition(() =>
                    router.push(buildUrl({ status: s, page: "1" }))
                  )
                }
              >
                {s === "all"
                  ? "All"
                  : s === "active"
                    ? "Published"
                    : s === "inactive"
                      ? "Unpublished"
                      : "Archived"}
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* Listings */}
      {!creating && (listings.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
            <BriefcaseIcon className="size-10 text-muted-foreground" weight="thin" />
            <div>
              <p className="text-sm font-semibold">{firstListing ? "No listings yet" : "No results"}</p>
              <p className="text-sm text-muted-foreground mt-1">
                {firstListing
                  ? "Create your first job listing to start receiving applications."
                  : "Return to all listings to see available jobs."}
              </p>
            </div>
            {!firstListing ? (
              <Button variant="outline" onClick={() => {
                clearTimeout(searchTimerRef.current);
                setSearchInput("");
                router.push("/recruiter");
              }}>
                {filtered ? "Clear filters" : "View all listings"}
              </Button>
            ) : (
              <Button asChild>
                <Link href="/recruiter/add">Create your first listing</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {listings.map((listing) => {
            const isEditing = editState?.id === listing.id;
            return (
              <Card
                key={listing.id}
                className={cn(
                  "[--padding:1.25rem] [--outer-radius:1.75rem]",
                  isEditing && "[--padding:1.5rem] [--outer-radius:2rem]",
                )}
              >
                <CardContent className="flex flex-col gap-3">
                  {isEditing ? (
                    /* ── Edit form ── */
                    <form onSubmit={handleUpdate} className="flex w-full flex-col gap-4">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium">Edit listing</p>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label="Close edit"
                          onClick={() => {
                            setEditState(null);
                            setEditError(null);
                          }}
                        >
                          <XIcon className="size-4" />
                        </Button>
                      </div>
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        <div className="flex flex-col gap-2">
                          <Label htmlFor={`edit-title-${listing.id}`}>Title</Label>
                          <Input
                            id={`edit-title-${listing.id}`}
                            name="edit-title"
                            defaultValue={editState.title}
                            required
                          />
                        </div>
                        <div className="flex flex-col gap-2">
                          <Label htmlFor={`edit-location-${listing.id}`}>Location</Label>
                          <Input
                            id={`edit-location-${listing.id}`}
                            name="edit-location"
                            defaultValue={editState.location}
                            placeholder="e.g. Remote / Berlin, DE (optional)"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="flex flex-col gap-2">
                          <Label htmlFor={`edit-salary-${listing.id}`}>Salary range</Label>
                          <Input
                            id={`edit-salary-${listing.id}`}
                            name="edit-salaryRange"
                            defaultValue={editState.salaryRange}
                            placeholder="e.g. £50,000–£70,000"
                           
                          />
                        </div>
                        <div className="flex flex-col gap-2">
                          <Label htmlFor={`edit-published-${listing.id}`}>Published</Label>
                          <Input
                            id={`edit-published-${listing.id}`}
                            name="edit-publishedAt"
                            disabled={trial}
                            type="date"
                            defaultValue={editState.publishedAt ? editState.publishedAt.split("T")[0] : ""}
                           
                          />
                        </div>
                        <div className="flex flex-col gap-2">
                          <Label htmlFor={`edit-expires-${listing.id}`}>Expires</Label>
                          <Input
                            id={`edit-expires-${listing.id}`}
                            name="edit-expiresAt"
                            type="date"
                            defaultValue={editState.expiresAt ? editState.expiresAt.split("T")[0] : ""}
                           
                          />
                        </div>
                      </div>
                      <div className="flex flex-col gap-2">
                        <Label htmlFor={`edit-start-${listing.id}`}>Start date <span className="font-normal text-muted-foreground">(optional)</span></Label>
                        <Input
                          id={`edit-start-${listing.id}`}
                          name="edit-startDate"
                          defaultValue={editState.startDate}
                          placeholder="e.g. ASAP, January 2025, or a specific date"
                         
                        />
                      </div>
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <Label>Description</Label>
                          <Button
                            type="button"
                            variant="outline"
                            className="gap-1"
                            disabled={trial || isGenerating}
                            onClick={async () => {
                              const next = await generateDescription(
                                editState.title,
                                editState.requirements,
                              );
                              if (next) {
                                setEditState((s) =>
                                  s && { ...s, description: next },
                                );
                              }
                            }}
                          >
                            {isGenerating ? (
                              <SpinnerGapIcon className="size-3 animate-spin" />
                            ) : (
                              <CopySimpleIcon className="size-3" />
                            )}
                            {isGenerating ? "Generating…" : "Write with AI"}
                          </Button>
                        </div>
                        <RichTextEditor
                          value={editState.description}
                          onChange={(html) =>
                            setEditState((s) => s && { ...s, description: html })
                          }
                        />
                      </div>
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <Label>Requirements</Label>
                          <span className="text-xs text-muted-foreground">
                            The AI scores against these
                          </span>
                        </div>
                        <RequirementsEditor
                          value={editState.requirements}
                          onChange={(requirements) =>
                            setEditState((s) => s && { ...s, requirements })
                          }
                        />
                      </div>
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <Label>Screening questions</Label>
                          <span className="text-xs text-muted-foreground">
                            Asked on the application form
                          </span>
                        </div>
                        {questionsLoading ? (
                          <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                            <SpinnerGapIcon className="size-4 animate-spin" />
                            Loading…
                          </div>
                        ) : (
                          <div className="flex flex-col gap-3">
                            {questionsDraft.length === 0 && (
                              <p className="text-sm text-muted-foreground">
                                No questions yet. Add your first screening question below.
                              </p>
                            )}
                            {questionsDraft.map((question, qi) => (
                              <div
                                key={qi}
                                className="box-in flex flex-col gap-3 border bg-muted/30 p-4"
                              >
                                <div className="flex items-start gap-2">
                                  <div className="flex flex-1 flex-col gap-2">
                                    <Label className="text-xs text-muted-foreground">
                                      Question {qi + 1}
                                    </Label>
                                    <Input
                                      value={question.text}
                                      onChange={(e) =>
                                        updateQuestion(qi, "text", e.target.value)
                                      }
                                      placeholder="e.g. How many years of experience do you have?"
                                    />
                                  </div>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="mt-5 shrink-0 text-muted-foreground hover:text-destructive"
                                    onClick={() => removeQuestion(qi)}
                                    aria-label={`Remove question ${qi + 1}`}
                                  >
                                    <TrashIcon className="size-4" />
                                  </Button>
                                </div>
                                <div
                                  role="group"
                                  aria-labelledby={`question-type-${qi}`}
                                  className="flex flex-col gap-2"
                                >
                                  <span
                                    id={`question-type-${qi}`}
                                    className="text-xs text-muted-foreground"
                                  >
                                    Type
                                  </span>
                                  <div className="flex flex-wrap gap-2">
                                    {(["SINGLE", "MULTIPLE"] as const).map((type) => (
                                      <Button
                                        key={type}
                                        type="button"
                                        variant="outline"
                                        aria-pressed={question.type === type}
                                        onClick={() => updateQuestion(qi, "type", type)}
                                        className={cn(
                                          "font-medium transition-colors",
                                          question.type === type
                                            ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
                                            : "border-border bg-background text-muted-foreground hover:border-foreground/40",
                                        )}
                                      >
                                        {type === "SINGLE"
                                          ? "Single choice"
                                          : "Multiple choice"}
                                      </Button>
                                    ))}
                                  </div>
                                </div>
                                <div className="flex flex-col gap-2">
                                  <span className="text-xs text-muted-foreground">Options</span>
                                  {question.options.map((option, oi) => (
                                    <div key={oi} className="flex items-center gap-2">
                                      <Input
                                        value={option.text}
                                        maxLength={100}
                                        onChange={(e) =>
                                          updateOption(qi, oi, e.target.value)
                                        }
                                        placeholder={`Option ${oi + 1}`}
                                      />
                                      {question.options.length > 2 && (
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="icon"
                                          className="shrink-0 text-muted-foreground hover:text-destructive"
                                          onClick={() => removeOption(qi, oi)}
                                          aria-label={`Remove option ${oi + 1} of question ${qi + 1}`}
                                        >
                                          <XIcon className="size-3.5" />
                                        </Button>
                                      )}
                                    </div>
                                  ))}
                                  {question.options.length < 10 && (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      className="self-start"
                                      onClick={() => addOption(qi)}
                                    >
                                      <PlusCircleIcon data-icon="inline-start" />
                                      Add option
                                    </Button>
                                  )}
                                </div>
                              </div>
                            ))}
                            <Button
                              type="button"
                              variant="outline"
                              className="self-start"
                              onClick={addQuestion}
                              disabled={questionsDraft.length >= 20}
                            >
                              <PlusCircleIcon data-icon="inline-start" />
                              Add question
                            </Button>
                          </div>
                        )}
                        {questionsError && (
                          <p className="text-sm text-destructive">{questionsError}</p>
                        )}
                      </div>
                      {editError && (
                        <p role="alert" className="text-sm text-destructive">{editError}</p>
                      )}
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                         
                          onClick={() => {
                            setEditState(null);
                            setEditError(null);
                          }}
                        >
                          Cancel
                        </Button>
                        <Button type="submit" disabled={isEditSubmitting || questionsLoading}>
                          {isEditSubmitting ? "Saving…" : "Save changes"}
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <>
                      {/* ── Read view ── */}
                      <div className="flex flex-col gap-3">
                        <div className="flex flex-col gap-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <Link
                              href={`/recruiter/jobs/${listing.id}/overview`}
                              className="truncate text-base font-semibold hover:text-primary hover:underline"
                            >
                              {listing.title}
                            </Link>
                            <Badge
                              variant={
                                listing.archivedAt
                                  ? "secondary"
                                  : listing.isActive
                                    ? "default"
                                    : "secondary"
                              }
                              className="shrink-0 text-xs"
                            >
                              {listing.archivedAt
                                ? "Archived"
                                : listing.isActive
                                  ? "Published"
                                  : "Unpublished"}
                            </Badge>
                          </div>
                          {listing.location && (
                            <div className="flex items-center gap-1 text-xs text-muted-foreground">
                              <MapPinIcon className="size-3 shrink-0" />
                              {listing.location}
                            </div>
                          )}
                          <div
                            className="prose text-muted-foreground line-clamp-2 mt-0.5 **:text-muted-foreground"
                            dangerouslySetInnerHTML={{ __html: listing.description }}
                          />
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5">
                            <p className="text-xs text-muted-foreground">
                              {listing._count.applications}{" "}
                              {listing._count.applications === 1 ? "application" : "applications"}
                            </p>
                            {listing._count.screeningQuestions > 0 && (
                              <>
                                <span className="text-xs text-muted-foreground">·</span>
                                <p className="text-xs text-primary font-medium">
                                  {listing._count.screeningQuestions}{" "}
                                  {listing._count.screeningQuestions === 1
                                    ? "question"
                                    : "questions"}
                                </p>
                              </>
                            )}
                            {listing.requirements.length > 0 && (
                              <>
                                <span className="text-xs text-muted-foreground">·</span>
                                <p className="text-xs text-primary font-medium">
                                  {listing.requirements.length}{" "}
                                  {listing.requirements.length === 1
                                    ? "requirement"
                                    : "requirements"}
                                </p>
                              </>
                            )}
                            {listing.salaryRange && (
                              <>
                                <span className="text-xs text-muted-foreground">·</span>
                                <p className="text-xs text-muted-foreground">{listing.salaryRange}</p>
                              </>
                            )}
                            {listing.startDate && (
                              <>
                                <span className="text-xs text-muted-foreground">·</span>
                                <p className="text-xs text-muted-foreground">{listing.startDate}</p>
                              </>
                            )}
                            {listing.publishedAt && (
                              <>
                                <span className="text-xs text-muted-foreground">·</span>
                                <p className="text-xs text-muted-foreground">
                                  Published {new Date(listing.publishedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                                </p>
                              </>
                            )}
                            {listing.expiresAt && (
                              <>
                                <span className="text-xs text-muted-foreground">·</span>
                                <p className="text-xs text-muted-foreground">
                                  Expires {new Date(listing.expiresAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                                </p>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Button asChild>
                            <Link
                              href={`/recruiter/all?job=${encodeURIComponent(listing.id)}`}
                            >
                              Applications
                            </Link>
                          </Button>
                          {listing.isActive && <Button
                            variant="outline"
                            size="icon"
                            aria-label="Copy public job link"
                            onClick={() => {
                              const url = `${window.location.origin}/t/${encodeURIComponent(tenantSlug)}/jobs/${encodeURIComponent(listing.slug)}`;
                              navigator.clipboard.writeText(url).then(() => {
                                toast("Link copied to clipboard");
                              }).catch(() => {
                                // Clipboard API not available
                              });
                            }}
                            title="Copy public job link"
                          >
                            <LinkSimpleIcon />
                          </Button>}
                          <DuplicateListing id={listing.id} title={listing.title} />
                          <Button
                            variant="outline"
                            onClick={() => {
                              setQuestionsError(null);
                              setQuestionsDraft([]);
                              setQuestionsLoading(true);
                              setEditState(toEditState(listing));
                              setEditError(null);
                            }}
                          >
                            <PencilSimpleIcon data-icon="inline-start" />
                            Edit
                          </Button>
                          {!listing.archivedAt && (
                            <ListingPublication
                              id={listing.id}
                              published={listing.isActive}
                              access={publicationAccess}
                            />
                          )}
                          <ListingArchive
                            id={listing.id}
                            archived={Boolean(listing.archivedAt)}
                          />
                          <Button
                            variant="ghost"
                            onClick={() => handleDelete(listing.id)}
                            aria-label={`Delete listing ${listing.title}`}
                            className="text-destructive hover:text-destructive"
                          >
                            <TrashIcon />
                          </Button>
                        </div>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ))}

      {/* Pagination */}
      {!creating && totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            Page {page} of {totalPages}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              disabled={page <= 1}
              onClick={() =>
                startTransition(() =>
                  router.push(buildUrl({ page: String(page - 1) }))
                )
              }
            >
              <CaretLeftIcon data-icon="inline-start" />
              Previous
            </Button>
            <Button
              variant="outline"
              disabled={page >= totalPages}
              onClick={() =>
                startTransition(() =>
                  router.push(buildUrl({ page: String(page + 1) }))
                )
              }
            >
              Next
              <CaretRightIcon data-icon="inline-end" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
