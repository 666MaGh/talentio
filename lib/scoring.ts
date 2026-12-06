/**
 * The three fixed score bands.
 *
 * A Job has no threshold any more: every Application is read on the same
 * 0–100 scale, and the band is only a label for how the score should be read.
 * The AI never moves or rejects an Application; the band is information for a
 * Recruiter, nothing more.
 */

export type ScoreBandId = "strong" | "partial" | "low";

export type ScoreBand = {
  id: ScoreBandId;
  label: string;
  min: number;
  max: number;
};

export const SCORE_BANDS: readonly ScoreBand[] = [
  { id: "strong", label: "Strong match", min: 75, max: 100 },
  { id: "partial", label: "Partial match", min: 40, max: 74 },
  { id: "low", label: "Low match", min: 0, max: 39 },
];

export function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function scoreBand(score: number): ScoreBand {
  const value = clampScore(score);
  return (
    SCORE_BANDS.find((band) => value >= band.min && value <= band.max) ??
    SCORE_BANDS[SCORE_BANDS.length - 1]
  );
}

/** The text used in the AI prompt, so the model and the UI agree on the bands. */
export const SCORE_BAND_PROMPT = `Score bands (fixed, not set per Job):
- 75–100: strong match. Every Must have is shown with evidence, and at least one Nice to have is shown.
- 40–74: partial match. At least one Must have is shown, but some are missing or unclear.
- 0–39: low match. No Must have is clearly shown, or the materials are too thin to judge.`;
/**
 * The colour of a score, from dark red (0, insufficient match) through orange
 * and yellow to green (100, perfect match). It is a reading aid only: the
 * three bands above stay the labels the AI and the audit trail use.
 */
const COLOR_STOPS: readonly { at: number; l: number; c: number; h: number }[] =
  [
    { at: 0, l: 0.36, c: 0.13, h: 25 },
    { at: 20, l: 0.46, c: 0.18, h: 27 },
    { at: 45, l: 0.62, c: 0.15, h: 55 },
    { at: 65, l: 0.66, c: 0.15, h: 95 },
    { at: 85, l: 0.6, c: 0.17, h: 135 },
    { at: 100, l: 0.52, c: 0.16, h: 150 },
  ];

function oklch(l: number, c: number, h: number): string {
  return `oklch(${l.toFixed(3)} ${c.toFixed(3)} ${h.toFixed(1)})`;
}

export function scoreAccent(score: number): string {
  const value = clampScore(score);
  const upper = COLOR_STOPS.findIndex((stop) => stop.at >= value);
  const to = COLOR_STOPS[Math.max(upper, 1)];
  const from = COLOR_STOPS[Math.max(upper, 1) - 1];
  const t = (value - from.at) / (to.at - from.at);
  return oklch(
    from.l + (to.l - from.l) * t,
    from.c + (to.c - from.c) * t,
    from.h + (to.h - from.h) * t,
  );
}

/** The accent, a number-safe text colour in either theme, and a faint fill. */
export function scoreColors(score: number): {
  accent: string;
  text: string;
  tint: string;
} {
  const accent = scoreAccent(score);
  return {
    accent,
    // oklab, not oklch: mixing hues would swing a red through purple.
    text: `color-mix(in oklab, ${accent} 78%, var(--foreground))`,
    tint: `color-mix(in oklab, ${accent} 12%, transparent)`,
  };
}

/** The whole scale as a gradient, for a legend: perfect (green) on the left, insufficient (dark red) on the right. */
export const SCORE_GRADIENT = `linear-gradient(to left, ${COLOR_STOPS.map(
  (stop) => `${oklch(stop.l, stop.c, stop.h)} ${stop.at}%`,
).join(", ")})`;

export const SCORE_SCALE_ENDS = {
  low: "Insufficient match",
  high: "Perfect match",
} as const;
