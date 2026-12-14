"use client";

import { Badge } from "@/components/ui/badge";
import { scoreColors } from "@/lib/scoring";
import { stageToneClass } from "@/lib/stages";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export function ReadingPanel({ demoAvailable }: { demoAvailable: boolean }) {
  const [score, setScore] = useState(92);
  const [playing, setPlaying] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const colors = scoreColors(score);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (preference.matches || !panel.current) return;

    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      setScore(12);
      setPlaying(true);
      const start = performance.now();

      function tick(now: number) {
        const progress = Math.min(1, (now - start) / 1400);
        setScore(Math.round(12 + 80 * (1 - (1 - progress) ** 2)));
        if (progress < 1) frame = requestAnimationFrame(tick);
      }

      frame = requestAnimationFrame(tick);
    }, { threshold: 0.35 });
    observer.observe(panel.current);

    function stopMotion() {
      if (!preference.matches) return;
      observer.disconnect();
      cancelAnimationFrame(frame);
      setScore(92);
      setPlaying(false);
    }
    preference.addEventListener("change", stopMotion);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      preference.removeEventListener("change", stopMotion);
    };
  }, []);

  return (
    <div ref={panel} className="min-w-0">
      <ol aria-label="Other sample applicants" className="mb-3 grid gap-2">
        {[
          { score: 34, name: "Noah Berg", result: "Limited evidence", order: "motion-safe:[animation-delay:200ms]" },
          { score: 61, name: "Maya Chen", result: "Partial match", order: "motion-safe:[animation-delay:450ms]" },
        ].map((candidate) => (
          <li key={candidate.name} className={`box flex items-center gap-3 border border-border bg-card px-4 py-2 text-sm ${playing ? `motion-safe:animate-[hero-candidate_400ms_ease-out_both] ${candidate.order}` : ""}`}>
            <span className="measured font-semibold" style={{ color: scoreColors(candidate.score).text }}>{candidate.score}</span>
            <span className="font-medium">{candidate.name}</span>
            <span className="ml-auto text-right text-xs text-muted-foreground">{candidate.result}</span>
          </li>
        ))}
      </ol>
      <article className="flex min-w-0 flex-col box overflow-hidden border border-border/50 bg-card">
        <div className="flex items-start justify-between gap-3 px-5 py-4">
          <div className="min-w-0">
            <p className="block truncate text-lg font-semibold tracking-tight">
              Anna Lindberg
            </p>
            <p className="measured mt-1 truncate text-sm text-muted-foreground">
              Senior Frontend Developer
            </p>
          </div>
          <Badge variant="outline" className={`shrink-0 ${stageToneClass("NEW")}`}>
            New
          </Badge>
        </div>

        <div className="px-5 py-4" style={{ backgroundColor: colors.tint }}>
          <div className="flex items-end gap-3">
            <span className="sr-only">92 of 100, strong match</span>
            <span
              aria-hidden="true"
              className="measured text-5xl leading-none tabular-nums font-normal tracking-tight"
              style={{ color: colors.text }}
            >
              {score}
            </span>
            <span aria-hidden="true" className="measured pb-1 text-sm text-muted-foreground">
              of 100, {score === 92 ? "strong match" : "assessing…"}
            </span>
          </div>
        </div>

        <div className="bg-muted/60 px-5 py-3">
          <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
            Seven years building React applications, including two design systems
            used by several product teams. Strong accessibility background.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-px bg-border/50">
          <div className="bg-card px-5 py-3">
            <p className="measured text-xs font-medium uppercase tracking-wide text-muted-foreground">strengths</p>
            <ul className="mt-1.5 flex flex-col gap-1">
              <li className="text-sm text-muted-foreground">
                <span className="text-ok">+</span> 7 years of React in production
              </li>
              <li className="text-sm text-muted-foreground">
                <span className="text-ok">+</span> Built a design system
              </li>
            </ul>
          </div>
          <div className="bg-card px-5 py-3">
            <p className="measured text-xs font-medium uppercase tracking-wide text-muted-foreground">gaps</p>
            <ul className="mt-1.5 flex flex-col gap-1">
              <li className="text-sm text-muted-foreground">
                No gaps identified
              </li>
            </ul>
          </div>
        </div>

        {demoAvailable && (
          <div className="border-t border-border/50 px-5 py-3">
            <Link href="/demo?view=candidate" className="text-sm font-medium underline underline-offset-4 hover:text-primary">
              Explore this candidate
            </Link>
          </div>
        )}
      </article>
    </div>
  );
}
