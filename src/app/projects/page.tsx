import type { Metadata } from "next";

import { ProjectGrid } from "@/components/project-grid";
import { projects } from "@/lib/projects";

export const metadata: Metadata = {
  title: "Projects",
  description: "Projects I've built.",
};

export default function ProjectsPage() {
  return (
    <div className="space-y-8">
      <div className="space-y-2 pt-6">
        <h1 className="font-display text-[2.5rem] leading-[1.05] font-semibold tracking-[-0.02em] sm:text-5xl">
          Projects
        </h1>
        <p className="max-w-[38rem] leading-relaxed text-muted-foreground">
          A selection of things I&apos;ve built — side projects I keep coming back to, and course
          work from UofT that went further than the assignment.
        </p>
      </div>
      <ProjectGrid projects={projects} />
    </div>
  );
}
