"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ArrowLeftIcon, ArrowRightIcon } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import CardSwap, { type CardSwapControls } from "./hiring-showcase/card-swap";

const steps = [
  {
    label: "Job setup",
    title: "Set your requirements",
    description: "Create a job listing and say what the person needs to bring. Add screening questions for anything a CV can’t tell you.",
    page: "New job listing",
    heading: "Senior Frontend Developer",
    rows: [
      { label: "Must have", value: "Experience building React apps" },
      { label: "Nice to have", value: "Experience with design systems" },
    ],
  },
  {
    label: "Applications",
    title: "Share your listing",
    description: "Post your job link wherever you recruit. Candidates apply on your branded job page, and their CVs and answers arrive together.",
    page: "Senior Frontend Developer",
    heading: "Anna Lindberg",
    rows: [
      { label: "CV", value: "anna-lindberg.pdf" },
      { label: "Screening answer", value: "Yes, I can work from Stockholm" },
    ],
  },
  {
    label: "Review",
    title: "Review the evidence",
    description: "Read the reasons behind each match and see which requirements need a closer look. Your team decides who moves forward.",
    page: "Application review",
    heading: "Anna Lindberg · 92 of 100",
    rows: [
      { label: "React experience", value: "Seven years building React applications" },
      { label: "Design systems", value: "Built two design systems used by product teams" },
    ],
  },
];

type Step = (typeof steps)[number];

function SlidePreview({ step }: { step: Step }) {
  return (
    <div className="box-in @container flex aspect-video min-w-0 flex-col overflow-hidden border border-border bg-muted/50">
      <div className="flex items-center justify-between gap-2 border-b border-border bg-card px-[4cqw] py-[2.4cqw] text-[3.3cqw] font-semibold">
        <span>Talentio</span>
        <span className="font-medium text-muted-foreground">{step.page}</span>
      </div>
      <div className="px-[5cqw] py-[3cqw] text-[3.3cqw]">
        <p className="text-[4.7cqw] font-semibold tracking-tight">{step.heading}</p>
        <dl className="mt-[2cqw] divide-y divide-border border-y border-border">
          {step.rows.map(({ label, value }) => (
            <div key={label} className="grid grid-cols-[1fr_2fr] items-baseline gap-[2cqw] py-[2cqw]">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

export function HiringShowcase() {
  const deck = useRef<CardSwapControls>(null);
  const container = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const selected = openIndex === null ? null : steps[openIndex];

  function moveDialog(direction: number) {
    setOpenIndex((current) => {
      if (current === null) return null;
      return (current + direction + steps.length) % steps.length;
    });
  }

  return (
    <div ref={container} className="min-w-0">
      <CardSwap
        ref={deck}
        label="How Talentio works"
        width={420}
        height={320}
        cardDistance={40}
        verticalDistance={53}
        depth={60}
        skewAmount={0}
        visibleCards={steps.length}
        hoverSpread={0.3}
        cardRadius={24}
        autoplay={false}
        onCardClick={setOpenIndex}
        onChange={setActive}
      >
        {steps.map((step) => (
          <article key={step.title} className="box flex h-full flex-col gap-3 border border-border bg-card p-4 text-card-foreground">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">{step.label}</p>
              <h3 className="mt-1 text-xl font-bold">{step.title}</h3>
            </div>
            <SlidePreview step={step} />
          </article>
        ))}
      </CardSwap>
      <div role="group" aria-label="Slide controls" className="mt-3 flex items-center justify-center gap-2">
        <Button type="button" size="icon" variant="outline" aria-label="Previous step" onClick={() => deck.current?.previous()}>
          <ArrowLeftIcon aria-hidden="true" />
        </Button>
        {steps.map((step, index) => (
          <Button
            key={step.title}
            type="button"
            size="icon"
            variant="ghost"
            aria-label={`Step ${index + 1}: ${step.title}`}
            aria-current={active === index ? "step" : undefined}
            onClick={() => deck.current?.goTo(index)}
          >
            <span aria-hidden="true" className={`rounded-full bg-current ${active === index ? "h-2 w-5 text-primary" : "size-2 opacity-50"}`} />
          </Button>
        ))}
        <Button type="button" size="icon" variant="outline" aria-label="Next step" onClick={() => deck.current?.next()}>
          <ArrowRightIcon aria-hidden="true" />
        </Button>
      </div>
      <p id="hiring-showcase-status" role="status" className="sr-only">
        Step {active + 1} of {steps.length}: {steps[active].title}. Press Enter to open the walkthrough.
      </p>
      <Dialog open={selected !== null} onOpenChange={(open) => { if (!open) setOpenIndex(null); }}>
        {selected && (
          <DialogContent
            className="box max-h-[calc(100dvh-2rem)] overflow-y-auto [--padding:1.5rem] sm:max-w-5xl"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              container.current?.querySelector<HTMLElement>(".card-swap")?.focus({ preventScroll: true });
            }}
          >
            <div className="grid items-center gap-6 pt-8 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">{selected.label}</p>
                <DialogTitle className="mt-2 text-2xl font-bold">{selected.title}</DialogTitle>
                <DialogDescription className="mt-3 text-base leading-relaxed">{selected.description}</DialogDescription>
                <div className="mt-5 flex items-center gap-2" aria-label="Walkthrough navigation">
                  <Button type="button" size="icon" variant="outline" aria-label="Previous walkthrough step" onClick={() => moveDialog(-1)}>
                    <ArrowLeftIcon aria-hidden="true" />
                  </Button>
                  <span className="measured text-sm text-muted-foreground" aria-live="polite">{(openIndex ?? 0) + 1} / {steps.length}</span>
                  <Button type="button" size="icon" variant="outline" aria-label="Next walkthrough step" onClick={() => moveDialog(1)}>
                    <ArrowRightIcon aria-hidden="true" />
                  </Button>
                </div>
              </div>
              <SlidePreview step={selected} />
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
