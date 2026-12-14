"use client";

import { Button } from "@/components/ui/button";
import { ArrowRightIcon, PlayIcon, StopIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useState } from "react";

const sequence = [
  { duration: 1400, status: "Two applications for the same role." },
  { duration: 2600, status: "Anna’s CV shows seven years of React experience." },
  { duration: 2600, status: "The second CV does not show how long the candidate worked with React." },
  { duration: 2600, status: "The recruiter adds Anna to the shortlist." },
];

export function CandidateReviewDemo({ demoAvailable }: { demoAvailable: boolean }) {
  const [step, setStep] = useState<number | null>(null);
  const [played, setPlayed] = useState(false);

  useEffect(() => {
    if (step === null) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finish = () => setStep(null);
    const stopIfReduced = () => {
      if (reduced.matches) finish();
    };
    reduced.addEventListener("change", stopIfReduced);
    const timer = window.setTimeout(
      () => setStep(step + 1 < sequence.length ? step + 1 : null),
      sequence[step].duration,
    );
    return () => {
      window.clearTimeout(timer);
      reduced.removeEventListener("change", stopIfReduced);
    };
  }, [step]);

  function toggle() {
    if (step !== null) {
      setStep(null);
      return;
    }
    setPlayed(true);
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) setStep(0);
  }

  const showMatch = step === null || step >= 1;
  const showGap = step === null || step >= 2;
  const showDecision = step === null || step >= 3;

  return (
    <div className="box col-span-full grid gap-4 border border-border bg-card p-4" data-playing={step !== null}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">Example · Senior Frontend Developer</p>
          <h3 className="mt-1 text-xl font-semibold">5+ years of React</h3>
        </div>
        <Button type="button" variant="outline" onClick={toggle}>
          {step === null ? <PlayIcon aria-hidden="true" /> : <StopIcon aria-hidden="true" />}
          {step !== null ? "End preview" : played ? "Replay candidate review" : "Play candidate review"}
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <article className={`box-in min-w-0 border bg-background p-4 ${step === 1 ? "border-primary" : "border-border"}`}>
          <h4 className="font-semibold">Anna Lindberg</h4>
          <div className="candidate-demo-evidence mt-3 grid gap-2" data-revealed={showMatch}>
            <p className="text-sm font-semibold">Requirement met</p>
            <blockquote className="text-sm text-muted-foreground">
              “Seven years building React applications for web and mobile.”
              <cite className="mt-2 block text-xs not-italic">CV · Work experience</cite>
            </blockquote>
          </div>
        </article>
        <article className={`box-in min-w-0 border bg-background p-4 ${step === 2 ? "border-primary" : "border-border"}`}>
          <h4 className="font-semibold">Samira Berg</h4>
          <div className="candidate-demo-evidence mt-3 grid gap-2" data-revealed={showGap}>
            <p className="text-sm font-semibold">Not shown</p>
            <p className="text-sm text-muted-foreground">The CV mentions React. It gives no dates for that work.</p>
          </div>
        </article>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="candidate-demo-evidence text-sm" data-revealed={showDecision}>
          <strong>Recruiter decision</strong> · Anna added to shortlist
        </p>
        {demoAvailable && (
          <Button asChild variant="ghost">
            <Link href="/demo?view=candidate">Explore the interactive demo <ArrowRightIcon aria-hidden="true" data-icon="inline-end" /></Link>
          </Button>
        )}
      </div>
      <p className="sr-only" role="status">{step !== null ? sequence[step].status : played ? "Candidate review complete." : ""}</p>
    </div>
  );
}
