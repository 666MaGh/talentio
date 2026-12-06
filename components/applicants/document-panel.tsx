import { Card } from "@/components/ui/card";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr";

/**
 * What an applicant sent, shown on the page: the text read from their upload,
 * or the text they typed. The original file is one click away and downloads
 * rather than opening a new window.
 */
export default function DocumentPanel({
  title,
  text,
  downloadHref,
}: {
  title: string;
  text: string;
  /** The uploaded file, when there is one. */
  downloadHref: string | null;
}) {
  return (
    <Card className="gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{title}</h2>
        {downloadHref && (
          <a
            href={downloadHref}
            download
            className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
          >
            <DownloadSimpleIcon className="size-4" />
            Download original
          </a>
        )}
      </div>
      {text.trim() ? (
        <p className="whitespace-pre-wrap text-base leading-relaxed">
          {text.trim()}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          No text could be read from this document.
          {downloadHref && " Download the original to see it."}
        </p>
      )}
    </Card>
  );
}
