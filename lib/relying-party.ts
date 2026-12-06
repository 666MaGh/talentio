import { COMPANY_NAME } from "@/lib/brand";

export interface RelyingParty {
  name: string;
  /** The domain a passkey is bound to. */
  rpID: string;
  /** The only origin a passkey response is accepted from. */
  origin: string;
}

/**
 * The site passkeys belong to. Read from APP_URL only: the Host header is set
 * by whoever sends the request, so it must never decide this. Without a usable
 * APP_URL passkeys are off.
 */
export function relyingParty(appUrl: string | undefined = process.env.APP_URL): RelyingParty | null {
  if (!appUrl) return null;
  try {
    const url = new URL(appUrl.trim());
    return { name: COMPANY_NAME, rpID: url.hostname, origin: url.origin };
  } catch {
    return null;
  }
}
