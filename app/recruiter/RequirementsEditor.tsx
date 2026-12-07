"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { PlusCircleIcon, TrashIcon } from "@phosphor-icons/react";

export type RequirementDraft = {
  text: string;
  kind: "MUST" | "NICE";
  interpretation: string;
  isCondition: boolean;
  conditionText: string;
};

export function emptyRequirement(): RequirementDraft {
  return {
    text: "",
    kind: "MUST",
    interpretation: "",
    isCondition: false,
    conditionText: "",
  };
}

/**
 * The Requirements editor. Requirements are the unit the AI score is built
 * from, so the text and the interpretation are both editable. A Condition is
 * a Requirement the Applicant answers Yes/No instead of proving from a CV.
 */
export default function RequirementsEditor({
  value,
  onChange,
  disabled = false,
}: {
  value: RequirementDraft[];
  onChange: (next: RequirementDraft[]) => void;
  disabled?: boolean;
}) {
  function update(index: number, patch: Partial<RequirementDraft>) {
    onChange(
      value.map((requirement, i) =>
        i === index ? { ...requirement, ...patch } : requirement,
      ),
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {value.length === 0 && (
        <p className="box-in border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">
          No requirements yet. Add the things an Applicant must show, or the
          conditions they need to answer.
        </p>
      )}

      {value.map((requirement, index) => (
        <div
          key={index}
          className="flex flex-col gap-3 box-in border bg-muted/20 p-3 [--padding:0.75rem]"
        >
          <div className="flex items-start gap-2">
            <div className="flex flex-1 flex-col gap-2">
              <Label className="text-xs text-muted-foreground">
                Requirement {index + 1}
              </Label>
              <Input
                value={requirement.text}
                onChange={(event) =>
                  update(index, { text: event.target.value })
                }
                placeholder="e.g. 5+ years of React in production"
               
                disabled={disabled}
              />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="mt-5 shrink-0 text-muted-foreground hover:text-destructive"
              onClick={() =>
                onChange(value.filter((_, i) => i !== index))
              }
              aria-label={`Remove requirement ${index + 1}`}
              disabled={disabled}
            >
              <TrashIcon className="size-4" />
            </Button>
          </div>

          <div
            role="group"
            aria-labelledby={`req-weight-${index}`}
            className="flex flex-col gap-2"
          >
            <span
              id={`req-weight-${index}`}
              className="text-xs text-muted-foreground"
            >
              Weight
            </span>
            <div className="flex flex-wrap gap-2">
              {(["MUST", "NICE"] as const).map((kind) => (
                <Button
                  key={kind}
                  type="button"
                  variant="outline"
                  aria-pressed={requirement.kind === kind}
                  onClick={() => update(index, { kind })}
                  className={cn(
                    "font-medium",
                    requirement.kind === kind
                      ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
                      : "bg-background text-muted-foreground",
                  )}
                  disabled={disabled}
                >
                  {kind === "MUST" ? "Must have" : "Nice to have"}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label
              htmlFor={`req-interpretation-${index}`}
              className="text-xs text-muted-foreground"
            >
              What counts as evidence?{" "}
              <span className="font-normal">(optional, shown to the AI)</span>
            </Label>
            <Textarea
              id={`req-interpretation-${index}`}
              value={requirement.interpretation}
              onChange={(event) =>
                update(index, { interpretation: event.target.value })
              }
              rows={2}
              maxLength={1_000}
              placeholder="e.g. Shipped React features to production, not coursework or tutorials."
              className="text-sm"
              disabled={disabled}
            />
          </div>

          <label className="flex items-start gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={requirement.isCondition}
              onChange={(event) =>
                update(index, { isCondition: event.target.checked })
              }
              className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-primary"
              disabled={disabled}
            />
            <span>
              Ask this as a Yes/No condition in the application form. Conditions
              cannot be read from a CV, so they do not affect the score.
            </span>
          </label>

          {requirement.isCondition && (
            <div className="flex flex-col gap-2 pl-6">
              <Label
                htmlFor={`req-condition-${index}`}
                className="text-xs text-muted-foreground"
              >
                Question shown to the Applicant
              </Label>
              <Input
                id={`req-condition-${index}`}
                value={requirement.conditionText}
                onChange={(event) =>
                  update(index, { conditionText: event.target.value })
                }
                placeholder="e.g. Do you have the right to work in the UK?"
               
                disabled={disabled}
              />
            </div>
          )}
        </div>
      ))}

      <Button
        type="button"
        variant="outline"
       
        className="self-start"
        onClick={() => onChange([...value, emptyRequirement()])}
        disabled={disabled || value.length >= 30}
      >
        <PlusCircleIcon data-icon="inline-start" />
        Add requirement
      </Button>
    </div>
  );
}