import { ExternalLink } from "lucide-react";

import { GithubIcon } from "@/components/icons";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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

export function ProjectCard({ project }: { project: Project }) {
  const inProgress = project.status === "in-progress";

  return (
    <Card
      className={cn(
        "gap-4 transition-shadow hover:shadow-md",
        inProgress && "border-dashed",
      )}
    >
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
          {project.title}
          {inProgress && <InProgressBadge />}
        </CardTitle>
        <CardDescription>{project.description}</CardDescription>
        <CardAction className="flex gap-2 text-muted-foreground">
          {project.github && (
            <a
              href={project.github}
              target="_blank"
              rel="noreferrer"
              aria-label={`${project.title} on GitHub`}
              className="transition-colors hover:text-foreground"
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
              className="transition-colors hover:text-foreground"
            >
              <ExternalLink className="size-4" />
            </a>
          )}
        </CardAction>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-1.5">
          {project.tech.map((t) => (
            <Badge key={t} variant="secondary">
              {t}
            </Badge>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
