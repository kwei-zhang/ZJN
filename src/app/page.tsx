import Link from "next/link";
import { ArrowRight, Clock, Mail } from "lucide-react";

import { GithubIcon, LinkedinIcon } from "@/components/icons";
import { LocalTime } from "@/components/local-time";
import { ProjectCard } from "@/components/project-card";
import { Eyebrow, SectionHeading } from "@/components/section-heading";
import { TokenActivity } from "@/components/token-activity";
import { getAiUsage } from "@/lib/ai-usage";
import { experiences } from "@/lib/experience";
import { getAllPosts, getPostsByCategory } from "@/lib/posts";
import { projects } from "@/lib/projects";
import { cn } from "@/lib/utils";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const EMAIL = "mailto:hello@example.com";
const GITHUB = "https://github.com/kwei-zhang/";
const LINKEDIN = "https://www.linkedin.com/in/kwei-zhang/";

const now = [
  { label: "Working", value: "Software Engineer Intern · Canadian Museums" },
  { label: "Studying", value: "MEng, Electrical & Computer Engineering · UofT" },
  { label: "Building", value: "ZhiJN Desk Pet — an AI desk robot on a Raspberry Pi" },
];

const toolbox = [
  { group: "Languages", items: ["TypeScript", "Python", "Go", "Java", "C"] },
  { group: "Web", items: ["React", "Next.js", "Node.js", "Vue", "Tailwind CSS"] },
  { group: "Data & infra", items: ["PostgreSQL", "Docker", "Kubernetes", "Azure"] },
  { group: "AI / ML", items: ["PyTorch", "RAG", "LLMs", "FAISS"] },
];

const shortDate = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
const formatShort = (date: string) => shortDate.format(new Date(`${date}T00:00:00Z`));

const iconLink =
  "inline-flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground";

export default function Home() {
  const usage = getAiUsage();
  const featured = projects.filter((p) => p.featured);
  const categoryLabels = new Map(getPostsByCategory().map((c) => [c.slug, c.label]));
  const latestPosts = getAllPosts().slice(0, 2);

  return (
    <div className="space-y-20">
      {/* Hero */}
      <section className="flex flex-wrap items-stretch gap-10 pt-6">
        <div className="min-w-0 flex-[999_1_460px] space-y-5">
          <p className="font-mono text-[13px] text-muted-foreground">Toronto, Canada</p>
          <h1 className="font-display text-[2.5rem] leading-[1.06] font-semibold tracking-[-0.02em] sm:text-[3.5rem]">
            Hi, I&apos;m Kevin <span className="text-muted-foreground italic">(Kaiwei)</span> Zhang
          </h1>
          <p className="text-lg text-muted-foreground">
            AI / Full Stack developer &amp; Master of Engineering student at the University of Toronto.
          </p>
          <p className="max-w-[36rem] leading-relaxed text-muted-foreground">
            I build web applications and developer tools, with a focus on distributed systems,
            software security, and natural language processing. This site collects my projects,
            experience, and writing.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button asChild>
              <Link href="/projects">
                View projects <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/blog">Read the blog</Link>
            </Button>
            <span aria-hidden className="mx-1 hidden h-5 w-px bg-border sm:block" />
            <a href={GITHUB} target="_blank" rel="noreferrer" aria-label="GitHub" className={iconLink}>
              <GithubIcon className="size-5" />
            </a>
            <a href={LINKEDIN} target="_blank" rel="noreferrer" aria-label="LinkedIn" className={iconLink}>
              <LinkedinIcon className="size-5" />
            </a>
            <a href={EMAIL} aria-label="Email" className={iconLink}>
              <Mail className="size-5" />
            </a>
          </div>
        </div>

        <aside
          aria-label="What I'm up to now"
          className="flex min-w-0 flex-[1_1_280px] flex-col gap-4 rounded-2xl border bg-card p-5"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">Now</span>
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="relative flex size-1.5">
                <span className="absolute inline-flex size-full rounded-full bg-green-500 opacity-70 motion-safe:animate-ping" />
                <span className="relative inline-flex size-1.5 rounded-full bg-green-500" />
              </span>
              Updated Dec 2026
            </span>
          </div>
          <dl className="flex flex-1 flex-col justify-evenly gap-4 text-sm">
            {now.map((item) => (
              <div key={item.label} className="space-y-0.5">
                <dt>
                  <Eyebrow>{item.label}</Eyebrow>
                </dt>
                <dd className="font-medium">{item.value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-auto flex items-center justify-between gap-3 border-t pt-4 text-[13px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Clock className="size-3.5" aria-hidden />
              <LocalTime /> in Toronto
            </span>
            <a
              href={EMAIL}
              className="inline-flex items-center gap-1 font-medium text-foreground transition-colors hover:text-muted-foreground"
            >
              Say hi <ArrowRight className="size-3.5" />
            </a>
          </div>
        </aside>
      </section>

      {/* Featured projects */}
      <section aria-labelledby="featured-h" className="space-y-5">
        <SectionHeading
          id="featured-h"
          title="Featured projects"
          description="A few things I've built recently."
          href="/projects"
          linkLabel="All projects"
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((project) => (
            <ProjectCard key={project.title} project={project} />
          ))}
        </div>
      </section>

      {/* Experience + writing */}
      <div className="flex flex-wrap gap-12">
        <section aria-labelledby="exp-h" className="min-w-0 flex-[3_1_420px] space-y-5">
          <SectionHeading id="exp-h" title="Experience" href="/experience" linkLabel="Full timeline" />
          <ol>
            {experiences.map((exp, i) => (
              <li key={`${exp.role}-${exp.organization}`} className="group relative pb-6 pl-7 last:pb-0">
                <span
                  className={cn(
                    "absolute top-1.5 left-0 size-3 rounded-full border-2 border-primary",
                    i === 0 ? "bg-primary" : "bg-background",
                  )}
                />
                <span aria-hidden className="absolute top-5 bottom-0 left-[5px] w-px bg-border group-last:hidden" />
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <h3 className="font-semibold">
                    {exp.role} <span className="font-normal text-muted-foreground">· {exp.organization}</span>
                  </h3>
                  <span className="text-[13px] text-muted-foreground tabular-nums">
                    {exp.start} – {exp.end}
                  </span>
                </div>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{exp.summary}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="writing-h" className="min-w-0 flex-[2_1_300px] space-y-5">
          <SectionHeading id="writing-h" title="Latest writing" href="/blog" linkLabel="Blog" />
          {latestPosts.length === 0 ? (
            <p className="text-sm text-muted-foreground">No posts yet.</p>
          ) : (
            <div className="divide-y overflow-hidden rounded-xl border">
              {latestPosts.map((post) => (
                <Link
                  key={post.slug}
                  href={`/blog/${post.slug}`}
                  className="flex flex-col gap-1.5 px-4.5 py-4 transition-colors hover:bg-muted"
                >
                  <span className="font-mono text-xs text-muted-foreground">
                    {post.date && formatShort(post.date)} · {categoryLabels.get(post.category) ?? post.category}
                  </span>
                  <span className="leading-snug font-semibold">{post.title}</span>
                  <span className="text-sm leading-relaxed text-muted-foreground">{post.description}</span>
                  {post.tags.length > 0 && (
                    <span className="flex flex-wrap gap-1.5 pt-0.5">
                      {post.tags.map((tag) => (
                        <Badge key={tag} variant="outline">
                          {tag}
                        </Badge>
                      ))}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Toolbox */}
      <section aria-labelledby="skills-h" className="space-y-5">
        <SectionHeading
          id="skills-h"
          title="Toolbox"
          description="What I reach for across work, coursework, and side projects."
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {toolbox.map(({ group, items }) => (
            <div key={group} className="space-y-3 rounded-xl border px-4.5 py-4">
              <Eyebrow>{group}</Eyebrow>
              <div className="flex flex-wrap gap-1.5">
                {items.map((item) => (
                  <Badge key={item} variant="secondary">
                    {item}
                  </Badge>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* AI token usage */}
      <section aria-labelledby="usage-h" className="space-y-6 rounded-2xl border p-5 sm:p-7">
        <SectionHeading
          id="usage-h"
          title="AI Token Usage"
          description={`Combined across Claude Code, Codex, Antigravity, DeepSeek and Grok · updated ${formatShort(usage.asOf)}`}
        />
        <TokenActivity data={usage} />
      </section>

      {/* Contact */}
      <section
        aria-labelledby="contact-h"
        className="flex flex-wrap items-center justify-between gap-5 rounded-2xl bg-muted p-7"
      >
        <div className="max-w-[32rem] space-y-1">
          <h2 id="contact-h" className="font-display text-2xl leading-tight font-semibold tracking-[-0.02em]">
            Let&apos;s build something
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            I&apos;m open to full-time software and AI engineering roles. The fastest way to reach me
            is email or LinkedIn.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button asChild>
            <a href={EMAIL}>
              <Mail className="size-4" /> Email me
            </a>
          </Button>
          <Button variant="outline" className="bg-background" asChild>
            <a href={LINKEDIN} target="_blank" rel="noreferrer">
              LinkedIn
            </a>
          </Button>
        </div>
      </section>
    </div>
  );
}
