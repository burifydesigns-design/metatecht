import Link from "next/link";
import { PageContainer } from "@/components/shared/page";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-[#151515] text-[#f3efe8]">
      <PageContainer className="grid gap-10 py-14 md:grid-cols-4">
        <div className="md:col-span-2">
          <p className="font-serif text-3xl">Metatecht</p>
          <p className="mt-4 max-w-md text-sm leading-6 text-[#cfc7ba]">
            The international ecosystem for architecture, engineering, construction, development, and the wider built environment.
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#b9b0a1]">Platform</p>
          <div className="mt-4 flex flex-col gap-2 text-sm text-[#ddd6cb]">
            <Link href="/projects">Projects</Link>
            <Link href="/professionals">Professionals</Link>
            <Link href="/companies">Companies</Link>
            <Link href="/opportunities">Opportunities</Link>
          </div>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#b9b0a1]">Company</p>
          <div className="mt-4 flex flex-col gap-2 text-sm text-[#ddd6cb]">
            <Link href="/about">About</Link>
            <Link href="/contact">Contact</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
          </div>
        </div>
      </PageContainer>
    </footer>
  );
}
