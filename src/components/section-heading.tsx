import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { cn } from "@/lib/utils";

/** Section title in the display face, with an optional subtitle and "see all" link. */
export function SectionHeading({
  id,
  title,
  description,
  href,
  linkLabel,
  className,
}: {
  id?: string;
  title: string;
  description?: string;
  href?: string;
  linkLabel?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-x-4 gap-y-2", className)}>
      <div className="space-y-1">
        <h2 id={id} className="font-display text-[1.875rem] leading-tight font-semibold tracking-[-0.02em]">
          {title}
        </h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {href && linkLabel && (
        <Link
          href={href}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          {linkLabel}
          <ArrowRight className="size-3.5" />
        </Link>
      )}
    </div>
  );
}

/** Small uppercase mono label used for eyebrows, categories and list keys. */
export function Eyebrow({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      className={cn("font-mono text-[11px] tracking-[0.06em] text-muted-foreground uppercase", className)}
      {...props}
    />
  );
}
