import sanitizeHtml from "sanitize-html";

const ALLOWED_TAGS = [
  "p",
  "br",
  "strong",
  "em",
  "u",
  "s",
  "blockquote",
  "ul",
  "ol",
  "li",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "code",
  "pre",
  "hr",
  "a",
];

export function sanitizeRichText(html: string | null | undefined): string {
  if (!html) return "";

  return sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      a: ["href"],
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesAppliedToAttributes: ["href"],
    disallowedTagsMode: "discard",
  }).trim();
}

/**
 * Repairs an admin-written email template so a broken tag cannot ship.
 *
 * Unlike {@link sanitizeRichText} this keeps every tag and attribute (the
 * templates are full styled HTML documents), but it re-parses and re-serialises
 * the markup, which closes anything left open and drops `javascript:` URLs. The
 * result is what is stored, so a template can be saved but never left malformed.
 */
export function normalizeEmailHtml(html: string | null | undefined): string {
  if (!html) return "";

  return sanitizeHtml(html, {
    allowedTags: false,
    allowedAttributes: false,
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowProtocolRelative: true,
    nonTextTags: [],
  }).trim();
}