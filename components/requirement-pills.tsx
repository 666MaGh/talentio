import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type RequirementPillData = {
  id: string;
  text: string;
  kind: "MUST" | "NICE";
  interpretation?: string | null;
};

function Pill({ requirement }: { requirement: RequirementPillData }) {
  const isMust = requirement.kind === "MUST";
  return (
    <li
      className={cn(
        "flex max-w-full flex-col gap-0.5 rounded-lg border px-2.5 py-1.5",
        isMust
          ? "border-primary/30 bg-primary/5"
          : "border-border bg-muted/20",
      )}
    >
      <span className="flex items-start gap-1.5 text-xs font-medium leading-snug">
        <span
          className={cn(
            "mt-px shrink-0 text-xs font-semibold uppercase tracking-wide",
            isMust ? "text-primary" : "text-muted-foreground",
          )}
        >
          {isMust ? "Must" : "Nice"}
        </span>
        <span className="min-w-0">{requirement.text}</span>
      </span>
      {requirement.interpretation && (
        <span className="text-xs leading-snug text-muted-foreground">
          {requirement.interpretation}
        </span>
      )}
    </li>
  );
}

/**
 * Requirement pills: Must have and Nice to have, with the Recruiter's
 * interpretation shown underneath. Conditions are not rendered here — the
 * Applicant answers them as Yes/No questions in the form.
 */
export default function RequirementPills({
  requirements,
  emptyLabel = "No requirements set.",
  className,
}: {
  requirements: RequirementPillData[];
  emptyLabel?: string;
  className?: string;
}) {
  if (requirements.length === 0) {
    return (
      <p className={cn("text-xs text-muted-foreground", className)}>
        {emptyLabel}
      </p>
    );
  }

  const musts = requirements.filter((requirement) => requirement.kind === "MUST");
  const nice = requirements.filter((requirement) => requirement.kind === "NICE");

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {musts.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <Badge variant="secondary" className="w-fit text-xs uppercase tracking-wide">
            Must have
          </Badge>
          <ul className="flex flex-wrap gap-1.5">
            {musts.map((requirement) => (
              <Pill key={requirement.id} requirement={requirement} />
            ))}
          </ul>
        </div>
      )}
      {nice.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <Badge variant="outline" className="w-fit text-xs uppercase tracking-wide">
            Nice to have
          </Badge>
          <ul className="flex flex-wrap gap-1.5">
            {nice.map((requirement) => (
              <Pill key={requirement.id} requirement={requirement} />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}