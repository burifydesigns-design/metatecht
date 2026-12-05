"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/lib/actions/auth";

export function AdminShell({
  children,
  userLabel,
  links,
}: {
  children: React.ReactNode;
  userLabel: string;
  links: { label: string; href: string }[];
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  return (
    <div
      className="min-h-screen bg-muted/30 lg:grid"
      style={{ gridTemplateColumns: collapsed ? "76px minmax(0,1fr)" : "250px minmax(0,1fr)" }}
    >
      <aside className="border-b border-border bg-[#203b34] text-[#f7f4ed] lg:min-h-screen lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between gap-2 px-4 py-5">
          <Link href="/admin" className={collapsed ? "sr-only lg:hidden" : "font-serif text-2xl tracking-tight"}>
            Metatecht
          </Link>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => setMobileOpen((value) => !value)} aria-label={mobileOpen ? "Close navigation" : "Open navigation"} className="grid size-9 place-items-center hover:bg-white/10 lg:hidden">
              {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <button type="button" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} className="hidden size-8 place-items-center hover:bg-white/10 lg:grid">
              {collapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
            </button>
          </div>
        </div>
        <p className={collapsed ? "sr-only" : "px-5 pb-3 text-[10px] uppercase tracking-[0.2em] text-[#c9d5ce]"}>
          Administration
        </p>
        <nav aria-label="Administration" className={mobileOpen ? "grid gap-1 px-3 pb-5 lg:grid" : "hidden gap-1 px-3 pb-5 lg:grid"}>
          {links.map((item) => {
            const active = pathname === item.href || (item.href !== "/admin" && pathname.startsWith(item.href + "/"));
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                onClick={() => setMobileOpen(false)}
                aria-current={active ? "page" : undefined}
                className={active ? "border-l-2 border-[#d4b98b] bg-white/10 px-3 py-2.5 text-sm text-white" : "border-l-2 border-transparent px-3 py-2.5 text-sm text-[#e1e9e4] hover:bg-white/5"}
              >
                <span className={collapsed ? "lg:sr-only" : ""}>{item.label}</span>
                {collapsed ? <span className="hidden text-xs lg:block">{item.label.slice(0, 1)}</span> : null}
              </Link>
            );
          })}
        </nav>
        <div className={collapsed ? "px-2 pb-5" : "px-5 pb-5"}>
          <p className={collapsed ? "sr-only" : "mb-3 truncate text-xs text-[#c9d5ce]"}>{userLabel}</p>
          <form action={signOutAction}>
            <Button type="submit" variant="outline" size="sm" className="w-full border-[#657d73] bg-transparent text-[#f7f4ed] hover:bg-white/5">
              {collapsed ? "Out" : "Sign out"}
            </Button>
          </form>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="border-b border-border bg-background px-4 py-4 sm:px-6">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Platform control</p>
          <p className="text-sm text-muted-foreground">Authorised administrative workspace</p>
        </header>
        <main className="min-w-0 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
