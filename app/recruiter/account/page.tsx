import { isDemoAccountEmail } from "@/lib/demo-account";
import PageHeader from "@/components/layout/page-header";
import { requirePageSession } from "@/lib/page-guard";
import { relyingParty } from "@/lib/relying-party";
import PasskeySection from "./PasskeySection";

export default async function AccountPage(): Promise<React.ReactElement> {
  const session = await requirePageSession();
  const rp = relyingParty();

  return (
    <div className="min-h-[89vh] bg-background">
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
        <PageHeader title="Account" description={`Signed in as ${session.user.email}.`} />
        {isDemoAccountEmail(session.user.email) ? (
          <p className="text-sm text-muted-foreground">The shared demo account does not support passkeys.</p>
        ) : <PasskeySection
          rpId={rp?.rpID ?? null}
          userHandle={Buffer.from(session.user.id).toString("base64url")}
        />}
      </main>
    </div>
  );
}
