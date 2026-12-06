/**
 * The link an applicant uses to book an interview.
 *
 * Talentio does not run a calendar. An organisation points this at whatever it
 * already uses (a self-hosted Cal.diy, Cal.com, or any other booking page) and
 * Talentio puts it in the invitation, with the applicant's name and email filled in
 * so they do not type them again.
 */
export const BOOKING_URL_KEY = "BOOKING_URL";

/** Only web links: the value ends up in an email's href. */
export function isValidBookingUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export function buildBookingUrl(
  base: string,
  applicant: { name: string; email: string },
): string {
  const url = new URL(base);
  url.searchParams.set("name", applicant.name);
  url.searchParams.set("email", applicant.email);
  return url.toString();
}
