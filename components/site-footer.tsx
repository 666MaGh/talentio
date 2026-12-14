import BrandLogo from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { COMPANY_NAME } from "@/lib/brand";
import Link from "next/link";

export default function SiteFooter({ marketing = false }: { marketing?: boolean }) {
  return (
    <footer className="mt-auto border-t border-border bg-card">
      {marketing && (
        <div className="px-5 pt-14 sm:px-8 sm:pt-20">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <h2 className="text-[clamp(2rem,4vw,4rem)] font-bold">Let’s move forward</h2>
              <p className="mt-4 text-lg text-muted-foreground">You’ve got a business to run.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild><Link href="/signup">Start hiring</Link></Button>
              <Button asChild variant="outline"><Link href="/demo">Explore the demo</Link></Button>
            </div>
          </div>
          <Link href="/" aria-label="Talentio home" className="mt-14 block border-b border-border pb-6 text-foreground sm:mt-20">
            <BrandLogo className="block h-auto w-full" />
          </Link>
        </div>
      )}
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
