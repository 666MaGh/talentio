import { AiDisclosure } from "@/components/ai-disclosure";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/prisma";
import { verifyStatusToken } from "@/lib/public-tokens";
import {
    CheckCircleIcon,
    ClockIcon,
    SparkleIcon,
} from "@phosphor-icons/react/dist/ssr";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { APPLICANT_STATUS, stageBadgeVariant, type StageValue } from "@/lib/stages";
import ReviewWithoutAiButton from "./ReviewWithoutAiButton";

const STAGE_ICON: Record<StageValue, ReactNode> = {
  NEW: <ClockIcon className="size-8 text-muted-foreground" weight="fill" />,
  INTERVIEW: <SparkleIcon className="size-8 text-primary" weight="fill" />,
  OFFER: <SparkleIcon className="size-8 text-primary" weight="fill" />,
  HIRED: <CheckCircleIcon className="size-8 text-ok" weight="fill" />,
  REJECTED: <CheckCircleIcon className="size-8 text-muted-foreground" weight="fill" />,
};

export default async function StatusPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: token } = await params;
  const applicationId = verifyStatusToken(token);

  if (!applicationId) return notFound();

  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    select: {
      id: true,
      name: true,
      stage: true,
      appliedAt: true,
      reviewRequestedWithoutAi: true,
      job: { select: { title: true } },
    },
  });

  if (!application) return notFound();

  const stage = application.stage as StageValue;
  const config = application.reviewRequestedWithoutAi
    ? {
        label: "Review requested",
        description:
          "You asked for a review by a person. The AI score is hidden and a recruiter will read your application.",
      }
    : APPLICANT_STATUS[stage];

  return (
    <div className="flex min-h-[89vh] items-center justify-center bg-background p-6">
      <div className="w-full max-w-md">
        <Card>
          <CardHeader className="text-center">
            <div className="flex justify-center mb-3">{STAGE_ICON[stage]}</div>
            <CardTitle>{config.label}</CardTitle>
            <CardDescription>{config.description}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="box-in bg-muted/40 border p-4 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Applicant</span>
                <span className="text-xs font-medium">{application.name}</span>
              </div>
              {application.job && (
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Position</span>
                  <span className="text-xs font-medium">{application.job.title}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Applied</span>
                <span className="text-xs font-medium">
                  {new Date(application.appliedAt).toLocaleDateString("en-GB", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Status</span>
                <Badge variant={stageBadgeVariant(stage)} className="text-xs">
                  {config.label}
                </Badge>
              </div>
            </div>

            {application.reviewRequestedWithoutAi ? (
              <div className="box-in border border-primary/30 bg-primary/5 p-4">
                <p className="text-xs font-medium">
                  A person will review your application.
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  The AI score is hidden for this application.
                </p>
              </div>
            ) : (
              <ReviewWithoutAiButton token={token} />
            )}

            {/* EU AI Act Art. 50 — the applicant must be able to see that an AI
                system is involved, and how to reach a human, at any point. */}
            <AiDisclosure compact />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}