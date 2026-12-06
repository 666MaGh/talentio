import DemoDocument from "@/components/demo/demo-document";
import { notFound } from "next/navigation";

export const metadata = {
  title: "Demo — Document",
};

/** A demo applicant's CV or cover letter on a page of its own. */
export default async function DemoDocumentPage({
  params,
}: {
  params: Promise<{ id: string; kind: string }>;
}) {
  const { id, kind } = await params;
  if (kind !== "cv" && kind !== "cover-letter") notFound();

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 md:px-8">
      <DemoDocument id={id} kind={kind} />
    </main>
  );
}
