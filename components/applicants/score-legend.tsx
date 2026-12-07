import { SCORE_SCALE_ENDS } from "@/lib/scoring";

/** The colour scale the scores use, from perfect (green) to insufficient (dark red). */
export default function ScoreLegend() {
  return (
    <div
      className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground"
      role="img"
      aria-label={`Score colours: ${SCORE_SCALE_ENDS.high} (100) to ${SCORE_SCALE_ENDS.low} (0)`}
    >
      <span className="shrink-0">{SCORE_SCALE_ENDS.high}</span>
      <span
        aria-hidden
        className="score-legend-bar h-2 w-24 shrink-0 rounded-full sm:w-36"
      />
      <span className="shrink-0">{SCORE_SCALE_ENDS.low}</span>
    </div>
  );
}
