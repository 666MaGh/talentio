import { createHmac, timingSafeEqual } from "crypto";

/**
 * The address an applicant's reply goes to, one per application:
 * `r-<application id>-<10 hex of an HMAC>@<INBOUND_DOMAIN>`.
 *
 * It is all lowercase because some mail systems lowercase the part before the
 * @, and short because that part is limited to 64 characters. The signature
 * stops anyone from guessing another application's address. Without
 * INBOUND_DOMAIN there is no address and mail falls back to the recruiter's own
 * reply-to, as before.
 */
const LOCAL = /^r-([a-z0-9]{8,40})-([0-9a-f]{10})$/;

function signature(applicationId: string): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is required to build reply addresses");
  return createHmac("sha256", secret)
    .update(`reply:${applicationId}`)
    .digest("hex")
    .slice(0, 10);
}

export function inboundDomain(): string | null {
  const domain = process.env.INBOUND_DOMAIN?.trim().toLowerCase();
  return domain ? domain : null;
}

/** The unique reply address for an application, or null when none is set up. */
export function replyAddressFor(applicationId: string): string | null {
  const domain = inboundDomain();
  if (!domain) return null;
  const id = applicationId.toLowerCase();
  if (!/^[a-z0-9]{8,40}$/.test(id)) return null;
  return `r-${id}-${signature(id)}@${domain}`;
}

/** `"Ada" <a@b.se>` and `a@b.se` both give `a@b.se`, lowercased. */
export function bareAddress(value: string): string {
  const match = value.match(/<([^>]+)>/);
  return (match ? match[1] : value).trim().toLowerCase();
}

/**
 * The application a reply address belongs to, or null when the address is not
 * one of ours, is on another domain, or its signature does not match.
 */
export function applicationIdFromAddress(value: string): string | null {
  const address = bareAddress(value);
  const at = address.lastIndexOf("@");
  if (at < 1) return null;
  const domain = inboundDomain();
  if (!domain || address.slice(at + 1) !== domain) return null;

  const match = LOCAL.exec(address.slice(0, at));
  if (!match) return null;
  const [, id, given] = match;

  const expected = Buffer.from(signature(id));
  const provided = Buffer.from(given);
  if (expected.length !== provided.length) return null;
  return timingSafeEqual(expected, provided) ? id : null;
}

/** The first of `addresses` that is a reply address, with its application. */
export function findReplyTarget(
  addresses: readonly string[],
): { applicationId: string; address: string } | null {
  for (const raw of addresses) {
    const applicationId = applicationIdFromAddress(raw);
    if (applicationId) return { applicationId, address: bareAddress(raw) };
  }
  return null;
}
