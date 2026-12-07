import { COMPANY_NAME } from "@/lib/brand";
import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="border-t bg-card mt-auto">
      <div className="mx-auto flex flex-wrap  h-[5vh] min-h-18 max-w-6xl items-center justify-between px-4 md:px-6">
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <p>&copy; {new Date().getFullYear()} {COMPANY_NAME}. All rights reserved.</p>
          <span className="hidden sm:inline text-border">|</span>
          <a
            href="https://talentio.cloud"
            target="_blank"
            rel="noopener"
            className="hover:text-foreground transition-colors underline underline-offset-3"
          >
            Powered by Talentio
          </a>
        </div>
        <Link
          href="/privacy"
          className="text-sm text-muted-foreground hover:text-foreground transition-colors underline underline-offset-3"
        >
          Privacy Policy
        </Link>
      </div>
    </footer>
  );
}
