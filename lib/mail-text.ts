/** Plain text out of a mail's HTML, for the conversation view and notices. */
export function htmlToText(html: string): string {
  return html
    .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h[1-6]|blockquote)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replaceAll("&nbsp;", " ")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&amp;", "&")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Cuts the quoted earlier mail off a reply, so the conversation shows only what
 * the applicant wrote. Handles the usual markers in English and Swedish. If
 * nothing is left, the whole text is kept: a reply that is all quote is better
 * shown whole than empty.
 */
export function stripQuotedReply(text: string): string {
  const lines = text.replaceAll("\r\n", "\n").split("\n");
  // Some Swedish clients open with the date and no "Den". The date and time are
  // required, so a sentence such as "Som jag skrev igår:" is kept.
  const marker =
    /^(on .{5,200} wrote:|den .{5,200} skrev .{0,200}:|(\d{4}-\d{2}-\d{2}|\d{1,2} [a-zåäö]{3,9}\.? \d{4}),? (kl\.? )?\d{1,2}[:.]\d{2},? skrev .{1,200}:|-{2,}\s*(original message|ursprungligt meddelande)\s*-{2,}|from:\s.+|från:\s.+|_{5,})\s*$/i;

  let cut = lines.length;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    // A marker can wrap onto a second line ("On Mon, ... \n wrote:").
    const joined = `${line} ${lines[i + 1]?.trim() ?? ""}`.trim();
    if (marker.test(line) || (i + 1 < lines.length && marker.test(joined))) {
      cut = i;
      break;
    }
    if (line.startsWith(">")) {
      cut = i;
      break;
    }
  }

  const kept = lines.slice(0, cut).join("\n").trim();
  return kept || text.trim();
}

/** A short excerpt for a notice: first lines, cut at a word. */
export function excerpt(text: string, max = 400): string {
  const flat = text.trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 40))}…`;
}
