"use client";

import { useState } from "react";

import { ProjectCard } from "@/components/project-card";
import type { Project } from "@/lib/projects";
import { cn } from "@/lib/utils";

const FILTERS: { id: string; label: string; test: (p: Project) => boolean }[] = [
  { id: "all", label: "All", test: () => true },
  { id: "personal", label: "Personal", test: (p) => p.category === "personal" },
  { id: "course", label: "Course", test: (p) => p.category === "course" },
  { id: "wip", label: "In progress", test: (p) => p.status === "in-progress" },
];

export function ProjectGrid({ projects }: { projects: Project[] }) {
  const [filter, setFilter] = useState("all");
  const active = FILTERS.find((f) => f.id === filter) ?? FILTERS[0];
  const shown = projects.filter(active.test);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-5">
        <div role="group" aria-label="Filter projects" className="flex flex-wrap gap-2">
          {FILTERS.map((f) => {
            const on = f.id === filter;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={on}
                onClick={() => setFilter(f.id)}
                className={cn(
                  "inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors",
                  on
                    ? "border-primary bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {f.label}
                <span className="font-mono text-xs opacity-70">{projects.filter(f.test).length}</span>
              </button>
            );
          })}
        </div>
        <span className="text-[13px] text-muted-foreground" aria-live="polite">
          Showing {shown.length} {shown.length === 1 ? "project" : "projects"}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((project) => (
          <ProjectCard key={project.title} project={project} />
        ))}
      </div>
    </div>
  );
}
