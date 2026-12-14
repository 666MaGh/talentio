import { auth } from "@/lib/auth";
import { parseBillingPlan, planLink } from "@/lib/billing-plans";
import { isDemoAccountEmail } from "@/lib/demo-account";
import { redirect } from "next/navigation";
import SignupForm from "./SignupForm";

export default async function SignupPage({ searchParams }: {
  searchParams: Promise<{ plan?: string }>;
}) {
  const plan = parseBillingPlan((await searchParams).plan);
  const session = await auth();
  const leaveDemo = isDemoAccountEmail(session?.user?.email);
  if (plan && session?.user?.id && !leaveDemo) redirect(planLink("/recruiter/billing", plan));
  return <SignupForm plan={plan} leaveDemo={leaveDemo} />;
}
