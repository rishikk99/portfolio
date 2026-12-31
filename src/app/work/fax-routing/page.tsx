import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/lib/site";
import { FaxDemo } from "@/components/fax-demo";
import { ThemeToggle } from "@/components/theme-toggle";

const TITLE = "Fax routing";
const DESCRIPTION = "A mockup, with made-up faxes, of a tool that separates urgent faxes from non-urgent ones.";

export const metadata: Metadata = {
  title: `${TITLE} | ${site.name}`,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, siteName: site.name, type: "article", images: "/opengraph-image" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: "/opengraph-image" },
};

export default function FaxRouting() {
  return (
    <main className="mx-auto max-w-[660px] px-5 pb-24 pt-8 text-[17px] leading-[1.65]">
      <div className="sticky top-0 z-10 -mx-5 flex items-center justify-between gap-4 bg-background px-5 py-3">
        <Link href="/" className="py-1 text-muted hover:text-foreground">
          <span aria-hidden>← </span>Back to home
        </Link>
        <ThemeToggle />
      </div>

      <h1 className="mt-10 text-3xl font-semibold tracking-[-0.01em]">{TITLE}</h1>
      <p className="mt-1 text-muted">Arkansas Blue Cross and Blue Shield</p>

      <p className="mt-8 rounded-md border bg-surface px-4 py-3 text-[15px]">
        <strong className="font-semibold">DISCLAIMER:</strong> This is a mockup of a tool I built at work, for
        demonstration only. It is not the real system. All faxes, names and medications are fictional, and no company code,
        forms or data are included. This page does not represent the views of Arkansas Blue Cross and Blue Shield, and it is
        not sponsored or endorsed by the company.
      </p>
      <p className="my-8">
        The real one separates urgent faxes from non-urgent ones, which get routed differently. Thousands of
        faxes are processed this way each month. On urgent pharmacy faxes, it also lists the requested medications, so the
        team sees them right away. 97% of urgent faxes reach the pharmacy team with that list already there.
      </p>

      <FaxDemo />

      <p className="mt-8 text-sm text-muted">
        The real one uses LLMs. This one uses OCR software (Tesseract) that runs in your browser, plus a simple rule made
        just for this page. The first read downloads about 7 MB, and nothing is uploaded. The queue names
        are only examples.
      </p>

      <footer className="mt-20 flex flex-wrap gap-x-2 border-t pt-4 text-sm text-muted">
        <Link className="text-link" href="/">
          Back to home
        </Link>
        <span>/</span>
        <a className="text-link" href={`mailto:${site.email}`}>
          {site.email}
        </a>
      </footer>
    </main>
  );
}
