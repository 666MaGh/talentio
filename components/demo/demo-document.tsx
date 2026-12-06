import { parseFindings } from "@/lib/assessment";
import { getDemoTenant } from "@/lib/demo";
import { prisma } from "@/lib/prisma";

/**
 * A CV or cover letter for a demo applicant.
 *
 * The seeded applications carry no uploaded files, so the document is written
 * on request from what the AI assessment quotes from them. That keeps the two
 * consistent: every quote in the assessment can be found here.
 */
export default async function DemoDocument({
  id,
  kind,
}: {
  id: string;
  kind: "cv" | "cover-letter";
}) {
  const tenant = await getDemoTenant();
  if (!tenant) return null;

  const application = await prisma.application.findFirst({
    where: { id, tenantId: tenant.id },
    select: {
      name: true,
      email: true,
      phone: true,
      job: { select: { title: true } },
      evaluation: { select: { findings: true } },
    },
  });
  if (!application) return null;

  const findings = parseFindings(application.evaluation?.findings ?? "[]");
  const quotes = (source: "CV" | "COVER_LETTER") =>
    findings
      .filter((f) => f.outcome === "MATCHED" && f.quote && f.source === source)
      .map((f) => f.quote as string);
  const cvQuotes = quotes("CV");
  const letterQuotes = quotes("COVER_LETTER");
  const jobTitle = application.job?.title ?? "the open position";
  const first = application.name.split(" ")[0];

  return (
    <article className="box border border-border bg-card px-8 py-10 [--padding:2rem] text-card-foreground">
      {kind === "cv" ? (
        <>
          <header className="mb-8 border-b border-border pb-6">
            <h1 className="text-3xl font-bold tracking-tight">
              {application.name}
            </h1>
            <p className="mt-1 text-base text-muted-foreground">
              Applying for {jobTitle}
            </p>
            <p className="mt-3 text-sm text-muted-foreground">
              {application.email}
              {application.phone && <> · {application.phone}</>}
            </p>
          </header>
          <section className="flex flex-col gap-4">
            <h2 className="text-xl font-semibold">Experience and skills</h2>
            {cvQuotes.length > 0 ? (
              <ul className="flex list-disc flex-col gap-3 pl-5 text-base leading-relaxed">
                {cvQuotes.map((quote) => (
                  <li key={quote}>{quote}</li>
                ))}
              </ul>
            ) : (
              <p className="text-base text-muted-foreground">
                This CV is short and does not mention the listing&apos;s
                requirements directly.
              </p>
            )}
          </section>
        </>
      ) : (
        <>
          <header className="mb-8">
            <p className="text-sm text-muted-foreground">
              {application.name} · {application.email}
            </p>
            <h1 className="mt-4 text-2xl font-bold tracking-tight">
              Application for {jobTitle}
            </h1>
          </header>
          <div className="flex flex-col gap-4 text-base leading-relaxed">
            <p>Dear hiring team at {tenant.name},</p>
            <p>
              I am writing to apply for the {jobTitle} position. I would like to
              tell you briefly why I think I would be a good fit.
            </p>
            {letterQuotes.map((quote) => (
              <p key={quote}>{quote}</p>
            ))}
            {letterQuotes.length === 0 &&
              cvQuotes.slice(0, 2).map((quote) => <p key={quote}>{quote}</p>)}
            <p>
              I would be glad to talk more about how I can contribute to the
              team.
            </p>
            <p>
              Kind regards,
              <br />
              {first}
            </p>
          </div>
        </>
      )}
      <p className="mt-10 border-t border-border pt-4 text-xs text-muted-foreground">
        Fictional document written for the demo. Real applications show the file
        the applicant uploaded.
      </p>
    </article>
  );
}
