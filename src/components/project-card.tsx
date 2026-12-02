import { ExternalLink } from "lucide-react";

import { GithubIcon } from "@/components/icons";
import { Eyebrow } from "@/components/section-heading";
import { Badge } from "@/components/ui/badge";
import type { Project } from "@/lib/projects";
import { cn } from "@/lib/utils";

function InProgressBadge() {
  return (
    <Badge
      variant="outline"
      className="gap-1.5 border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"
    >
      <span className="relative flex size-1.5">
        <span className="absolute inline-flex size-full rounded-full bg-amber-500 opacity-75 motion-safe:animate-ping" />
        <span className="relative inline-flex size-1.5 rounded-full bg-amber-500" />
      </span>
      In progress
    </Badge>
  );
}

const iconLink =
  "inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground";

export function ProjectCard({ project }: { project: Project }) {
  const inProgress = project.status === "in-progress";

  return (
    <article
      className={cn(
        "flex flex-col gap-3 rounded-xl border bg-card p-5 text-card-foreground transition-shadow hover:shadow-md",
        inProgress && "border-dashed",
      )}
    >
      <div className="flex min-h-7 items-center justify-between gap-2">
        {inProgress ? (
          <InProgressBadge />
        ) : (
          <Eyebrow>{project.category === "personal" ? "Personal" : "Course"}</Eyebrow>
        )}
        <div className="flex gap-1">
          {project.github && (
            <a
              href={project.github}
              target="_blank"
              rel="noreferrer"
              aria-label={`${project.title} on GitHub`}
              className={iconLink}
            >
              <GithubIcon className="size-4" />
            </a>
          )}
          {project.demo && (
            <a
              href={project.demo}
              target="_blank"
              rel="noreferrer"
              aria-label={`${project.title} live demo`}
              className={iconLink}
            >
              <ExternalLink className="size-4" />
            </a>
          )}
        </div>
      </div>
      <h3 className="text-[17px] font-semibold tracking-tight">{project.title}</h3>
      <p className="flex-1 text-sm leading-relaxed text-muted-foreground">{project.description}</p>
      <div className="flex flex-wrap gap-1.5">
        {project.tech.map((t) => (
          <Badge key={t} variant="secondary">
            {t}
          </Badge>
        ))}
      </div>
    </article>
  );
}
