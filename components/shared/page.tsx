import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import { VantaWavesBackground } from "@/components/shared/vanta-waves";

export function PageContainer({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8", className)}>{children}</div>;
}


export function VantaHero({
  children,
  className,
  contentClassName,
}: {
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
}) {
  return (
    <section className={cn("relative isolate overflow-hidden bg-[#142b26] text-[#f7f5f1]", className)}>
      <VantaWavesBackground />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 bg-[linear-gradient(90deg,rgba(13,34,29,0.32)_0%,rgba(13,34,29,0.18)_55%,rgba(13,34,29,0.08)_100%)]"
      />
      <div className={cn("relative z-20", contentClassName)}>{children}</div>
    </section>
  );
}

export function PageHero({
  eyebrow,
  title,
  description,
  children,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <VantaHero className={className}>
      <PageContainer className="py-16 sm:py-20 lg:py-24">
        <div className="max-w-4xl">
          {eyebrow ? (
            <p className="mb-4 text-xs font-semibold uppercase tracking-[0.24em] text-[#c7d7ce]">
              {eyebrow}
            </p>
          ) : null}
          <h1 className="max-w-4xl font-serif text-4xl leading-[1.02] tracking-tight text-[#f7f5f1] sm:text-5xl lg:text-6xl">
            {title}
          </h1>
          {description ? (
            <p className="mt-5 max-w-3xl text-base leading-7 text-[#d6e0da] sm:text-lg sm:leading-8">
              {description}
            </p>
          ) : null}
          {children}
        </div>
      </PageContainer>
    </VantaHero>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  className?: string;
}) {
  return (
    <div className={cn("max-w-3xl", className)}>
      {eyebrow ? <p className="mb-3 text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">{eyebrow}</p> : null}
      <h2 className="font-serif text-3xl tracking-tight sm:text-4xl">{title}</h2>
      {description ? <p className="mt-4 text-base leading-7 text-muted-foreground">{description}</p> : null}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionHref,
  actionLabel,
}: {
  title: string;
  description: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <div className="border border-dashed border-border bg-card p-8 text-center">
      <h3 className="font-serif text-xl">{title}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{description}</p>
      {actionHref && actionLabel ? (
        <Link href={actionHref} className="mt-4 inline-flex h-10 items-center bg-primary px-4 text-sm font-medium text-primary-foreground">
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}
