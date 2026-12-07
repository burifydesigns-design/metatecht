import HomePage from "@/app/(public)/page";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";

export default function Home() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main>
        <HomePage />
      </main>
      <SiteFooter />
    </div>
  );
}
