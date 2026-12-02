import Link from "next/link";

const columns = [
  {
    title: "Site",
    links: [
      { href: "/projects", label: "Projects" },
      { href: "/experience", label: "Experience" },
      { href: "/blog", label: "Blog" },
    ],
  },
  {
    title: "Elsewhere",
    links: [
      { href: "https://github.com/kwei-zhang/", label: "GitHub", external: true },
      { href: "https://www.linkedin.com/in/kwei-zhang/", label: "LinkedIn", external: true },
      { href: "mailto:hello@example.com", label: "Email" },
    ],
  },
];

const linkClass = "text-muted-foreground transition-colors hover:text-foreground";

export function SiteFooter() {
  return (
    <footer className="mt-12 border-t">
      <div className="mx-auto flex max-w-4xl flex-wrap justify-between gap-6 px-4 py-8 sm:px-6">
        <div className="space-y-1.5">
          <p className="font-semibold">Kaiwei Zhang</p>
          <p className="text-[13px] text-muted-foreground">AI / Full Stack developer · Toronto</p>
          <p className="text-[13px] text-muted-foreground">
            © {new Date().getFullYear()} · Built with Next.js &amp; Tailwind CSS
          </p>
        </div>
        <nav aria-label="Footer" className="flex gap-10 text-sm">
          {columns.map((column) => (
            <div key={column.title} className="flex flex-col gap-2">
              <span className="font-mono text-[11px] tracking-[0.06em] text-muted-foreground uppercase">
                {column.title}
              </span>
              {column.links.map((link) =>
                link.href.startsWith("/") ? (
                  <Link key={link.label} href={link.href} className={linkClass}>
                    {link.label}
                  </Link>
                ) : (
                  <a
                    key={link.label}
                    href={link.href}
                    className={linkClass}
                    {...("external" in link && link.external ? { target: "_blank", rel: "noreferrer" } : {})}
                  >
                    {link.label}
                  </a>
                ),
              )}
            </div>
          ))}
        </nav>
      </div>
    </footer>
  );
}
