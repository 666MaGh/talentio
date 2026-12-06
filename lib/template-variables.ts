/**
 * The variables an admin may use in an email template, kept apart from the
 * mailer so both the editor (browser) and the save endpoint (server) agree on
 * what is valid without pulling the HTML sanitiser into the client bundle.
 */
export const TEMPLATE_VARIABLES = [
  "candidateName",
  "jobTitle",
  "companyName",
  "statusPageUrl",
  "retentionDate",
  "bookingUrl",
] as const;

export type TemplateVariable = (typeof TEMPLATE_VARIABLES)[number];

/** Sample values, so the editor can preview a template with realistic data. */
export const SAMPLE_TEMPLATE_VARS: Record<TemplateVariable, string> = {
  candidateName: "Jane Smith",
  jobTitle: "Senior Frontend Engineer",
  companyName: "Acme Corp",
  statusPageUrl: "https://example.com/status/preview",
  retentionDate: "1 January 2027",
  bookingUrl: "https://example.com/book/preview",
};

/**
 * The `{{...}}` tokens in `text` that are not known variables. A typo such as
 * `{{jobtitle}}` shows up here so it can be fixed before the mail goes out.
 */
export function unknownTemplateVariables(text: string): string[] {
  const known = new Set<string>(TEMPLATE_VARIABLES);
  const found = new Set<string>();
  for (const match of text.matchAll(/\{\{(\w+)\}\}/g)) {
    if (!known.has(match[1])) found.add(match[1]);
  }
  return [...found];
}

/** Replaces every known `{{variable}}` with its sample value. */
export function interpolatePreview(template: string): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) =>
    key in SAMPLE_TEMPLATE_VARS
      ? SAMPLE_TEMPLATE_VARS[key as TemplateVariable]
      : `{{${key}}}`,
  );
}