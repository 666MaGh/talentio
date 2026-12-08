import { auth } from "@/lib/auth";
import { updateDbContext, withDbContextScope } from "@/lib/db-context";
import { verifyInviteToken } from "@/lib/invite-token";
import { prisma } from "@/lib/prisma";
import { AcceptInvite } from "./accept-invite";

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex min-h-[89vh] items-center justify-center p-4">
      <div className="w-full max-w-sm text-center">
        <h1 className="text-xl font-semibold">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{body}</p>
      </div>
    </div>
  );
}

export default withDbContextScope(async function InvitePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const payload = token ? verifyInviteToken(token) : null;
  if (!token || !payload) {
    return (
      <Notice
        title="Invitation not valid"
        body="This link is wrong or has expired. Ask your organisation's admin to send a new one."
      />
    );
  }

  const tenant = await prisma.tenant.findUnique({
    where: { id: payload.tenantId },
    select: { name: true },
  });
  if (!tenant) {
    return (
      <Notice
        title="Organisation gone"
        body="The organisation that invited you no longer exists."
      />
    );
  }

  const session = await auth();
  const invitedUser = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { email: true },
  });

  if (!session) {
    return (
      <Notice
        title={`Invitation to ${tenant.name}`}
        body={`Sign in as ${invitedUser?.email ?? "the invited account"}, then open this link again to accept it.`}
      />
    );
  }
  const sessionUserId = session.user?.id;
  if (!sessionUserId || sessionUserId !== payload.userId) {
    return (
      <Notice
        title="Another account is invited"
        body={`This invitation was sent to ${invitedUser?.email ?? "another account"}. Sign out, sign in with that account, then open this link again.`}
      />
    );
  }

  updateDbContext({ userId: sessionUserId });

  return <AcceptInvite token={token} orgName={tenant.name} role={payload.role} />;
});
