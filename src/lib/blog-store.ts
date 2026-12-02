// GitHub-backed blog operations for the MCP server. Mirrors the rules in
// posts.ts: each folder under content/blog is a section, files are <slug>.md,
// and files starting with "_" are hidden (drafts, plus the _template.md file).

import matter from "gray-matter";

import { deleteFile, getFile, listDir, moveFile, putFile } from "@/lib/github";
import { formatCategoryLabel, isHidden, slugify } from "@/lib/posts";

const BLOG_ROOT = "content/blog";
const TEMPLATE_FILE = "_template.md";
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SECTION_RE = /^[A-Za-z0-9][A-Za-z0-9 _-]{0,59}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const DEFAULT_TEMPLATE = `---
title: "Post Title"
date: "YYYY-MM-DD"
description: "One-line summary shown in the post list."
tags: ["Tag1", "Tag2"]
---

Opening paragraph.

## Section heading

Body in GitHub-flavored markdown (tables, task lists, fenced code blocks).
`;

export type PostStatus = "draft" | "published";

type Section = { dir: string; slug: string; label: string };

export type PostSummary = {
  section: string;
  slug: string;
  status: PostStatus;
  title: string;
  date: string;
  description: string;
  tags: string[];
};

type Frontmatter = {
  title: string;
  date: string;
  description: string;
  tags: string[];
};

// ---------- validation & paths ----------

function assertSlug(slug: string) {
  if (!SLUG_RE.test(slug)) {
    throw new Error(
      `Invalid slug "${slug}". Use lowercase letters, digits and single hyphens, e.g. "my-first-post".`,
    );
  }
  // The draft path for "template" would be _template.md, the section template.
  if (`_${slug}.md` === TEMPLATE_FILE) {
    throw new Error(`"${slug}" is reserved for the section template. Pick another slug.`);
  }
}

function assertDate(date: string) {
  if (!DATE_RE.test(date) || Number.isNaN(Date.parse(date))) {
    throw new Error(`Invalid date "${date}". Use YYYY-MM-DD.`);
  }
}

function assertBody(body: string) {
  if (/^\s*---\s*\n/.test(body)) {
    throw new Error(
      "Pass only the markdown body. Title, date, description and tags go in their own fields, not in a --- frontmatter block.",
    );
  }
}

function today(): string {
  // en-CA formats as YYYY-MM-DD.
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
}

function postPath(section: Section, slug: string, status: PostStatus): string {
  const file = status === "draft" ? `_${slug}.md` : `${slug}.md`;
  return `${BLOG_ROOT}/${section.dir}/${file}`;
}

function siteUrl(path: string): string {
  const base =
    process.env.SITE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "");
  return `${base.replace(/\/$/, "")}${path}`;
}

function commitMessage(action: string, section: Section, slug: string): string {
  return `blog: ${action} ${section.slug}/${slug} (via MCP)`;
}

function toMarkdown(fm: Frontmatter, body: string): string {
  return matter.stringify(body.trim() + "\n", fm);
}

function parse(raw: string): { fm: Frontmatter; body: string } {
  const { data, content } = matter(raw);
  return {
    fm: {
      title: String(data.title ?? ""),
      date: data.date instanceof Date ? data.date.toISOString().slice(0, 10) : String(data.date ?? ""),
      description: String(data.description ?? ""),
      tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    },
    body: content.replace(/^\n+/, ""),
  };
}

// ---------- sections ----------

async function sectionDirs(): Promise<string[]> {
  return (await listDir(BLOG_ROOT)).filter((e) => e.type === "dir").map((e) => e.name);
}

async function resolveSection(name: string, create = false): Promise<Section> {
  const trimmed = name.trim();
  const slug = slugify(trimmed);
  const dirs = await sectionDirs();
  const existing = dirs.find((dir) => slugify(dir) === slug);
  if (existing) return { dir: existing, slug, label: formatCategoryLabel(existing) };

  if (!create) {
    throw new Error(
      `Section "${name}" not found. Existing sections: ${dirs.map(formatCategoryLabel).join(", ") || "(none)"}.`,
    );
  }
  if (!SECTION_RE.test(trimmed) || !slug) {
    throw new Error(
      `Invalid section name "${name}". Use letters, digits, spaces, "-" or "_" (max 60 characters).`,
    );
  }
  return { dir: trimmed, slug, label: formatCategoryLabel(trimmed) };
}

function slugFromFile(file: string): { slug: string; status: PostStatus } | null {
  if (!file.endsWith(".md") || file === TEMPLATE_FILE) return null;
  const base = file.slice(0, -3);
  return isHidden(base)
    ? { slug: base.slice(1), status: "draft" }
    : { slug: base, status: "published" };
}

export async function listSections() {
  const dirs = await sectionDirs();
  return Promise.all(
    dirs.map(async (dir) => {
      const files = (await listDir(`${BLOG_ROOT}/${dir}`)).map((e) => slugFromFile(e.name));
      return {
        name: formatCategoryLabel(dir),
        folder: dir,
        urlSlug: slugify(dir),
        published: files.filter((f) => f?.status === "published").length,
        drafts: files.filter((f) => f?.status === "draft").length,
        url: siteUrl(`/blog/${slugify(dir)}`),
      };
    }),
  );
}

// ---------- posts ----------

export async function listPosts(sectionName?: string): Promise<PostSummary[]> {
  const sections = sectionName
    ? [await resolveSection(sectionName)]
    : (await sectionDirs()).map((dir) => ({
        dir,
        slug: slugify(dir),
        label: formatCategoryLabel(dir),
      }));

  const posts = await Promise.all(
    sections.map(async (section) => {
      const entries = await listDir(`${BLOG_ROOT}/${section.dir}`);
      return Promise.all(
        entries.map(async (entry) => {
          const info = slugFromFile(entry.name);
          if (!info) return null;
          const file = await getFile(entry.path);
          if (!file) return null;
          const { fm } = parse(file.content);
          return { section: section.label, ...info, ...fm } satisfies PostSummary;
        }),
      );
    }),
  );

  return posts
    .flat()
    .filter((p): p is PostSummary => p !== null)
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

export async function readPost(sectionName: string, slug: string) {
  assertSlug(slug);
  const section = await resolveSection(sectionName);
  for (const status of ["draft", "published"] as const) {
    const file = await getFile(postPath(section, slug, status));
    if (file) {
      return {
        section: section.label,
        slug,
        status,
        githubUrl: file.htmlUrl,
        ...(status === "published" ? { url: siteUrl(`/blog/${section.slug}/${slug}`) } : {}),
        markdown: file.content,
      };
    }
  }
  throw new Error(`No post "${slug}" in section ${section.label}.`);
}

export async function getTemplate(sectionName: string) {
  const section = await resolveSection(sectionName).catch(() => null);
  const file = section ? await getFile(`${BLOG_ROOT}/${section.dir}/${TEMPLATE_FILE}`) : null;
  return {
    source: file ? `${section!.label}/${TEMPLATE_FILE}` : "default",
    template: file?.content ?? DEFAULT_TEMPLATE,
  };
}

export async function createDraft(input: {
  section: string;
  slug: string;
  title: string;
  description: string;
  tags: string[];
  body: string;
  date?: string;
}) {
  assertSlug(input.slug);
  assertBody(input.body);
  const date = input.date ?? today();
  assertDate(date);

  const section = await resolveSection(input.section, true);
  for (const status of ["draft", "published"] as const) {
    if (await getFile(postPath(section, input.slug, status))) {
      throw new Error(
        `A ${status} post "${input.slug}" already exists in ${section.label}. Pick another slug${status === "draft" ? " or use update_draft" : ""}.`,
      );
    }
  }

  const markdown = toMarkdown(
    { title: input.title, date, description: input.description, tags: input.tags },
    input.body,
  );
  const result = await putFile(
    postPath(section, input.slug, "draft"),
    markdown,
    commitMessage("draft", section, input.slug),
  );
  return {
    status: "draft" as const,
    section: section.label,
    slug: input.slug,
    githubUrl: result.htmlUrl,
    commitUrl: result.commitUrl,
    note: "Saved as a draft; it is not visible on the site until published with publish_draft.",
  };
}

export async function updateDraft(input: {
  section: string;
  slug: string;
  title?: string;
  description?: string;
  tags?: string[];
  body?: string;
  date?: string;
}) {
  assertSlug(input.slug);
  if (input.body !== undefined) assertBody(input.body);
  if (input.date !== undefined) assertDate(input.date);

  const section = await resolveSection(input.section);
  const path = postPath(section, input.slug, "draft");
  const file = await getFile(path);
  if (!file) {
    const published = await getFile(postPath(section, input.slug, "published"));
    throw new Error(
      published
        ? `"${input.slug}" is already published. Only drafts can be edited through MCP; edit published posts in the repo.`
        : `No draft "${input.slug}" in section ${section.label}.`,
    );
  }

  const { fm, body } = parse(file.content);
  const markdown = toMarkdown(
    {
      title: input.title ?? fm.title,
      date: input.date ?? fm.date,
      description: input.description ?? fm.description,
      tags: input.tags ?? fm.tags,
    },
    input.body ?? body,
  );
  const result = await putFile(path, markdown, commitMessage("update draft", section, input.slug), file.sha);
  return {
    status: "draft" as const,
    section: section.label,
    slug: input.slug,
    githubUrl: result.htmlUrl,
    commitUrl: result.commitUrl,
  };
}

export async function deletePost(input: { section: string; slug: string; status?: PostStatus }) {
  assertSlug(input.slug);
  const section = await resolveSection(input.section);

  const candidates = (
    await Promise.all(
      (input.status ? [input.status] : (["draft", "published"] as const)).map(async (status) => {
        const path = postPath(section, input.slug, status);
        const file = await getFile(path);
        return file ? { status, path, file } : null;
      }),
    )
  ).filter((c) => c !== null);

  if (candidates.length === 0) {
    const kind = input.status ? `${input.status} post` : "post or draft";
    throw new Error(`No ${kind} "${input.slug}" in section ${section.label}.`);
  }
  if (candidates.length > 1) {
    throw new Error(
      `"${input.slug}" exists as both a draft and a published post in ${section.label}. Pass status "draft" or "published".`,
    );
  }

  const [{ status, path, file }] = candidates;
  const { fm } = parse(file.content);
  const result = await deleteFile(
    path,
    file.sha,
    commitMessage(status === "draft" ? "delete draft" : "delete", section, input.slug),
  );
  return {
    deleted: true,
    status,
    section: section.label,
    slug: input.slug,
    title: fm.title,
    commitUrl: result.commitUrl,
    note:
      status === "published"
        ? "Removed from the site after the next Vercel deployment. Recoverable from git history (the file's last version is in the parent of this commit)."
        : "Draft deleted. Recoverable from git history (the file's last version is in the parent of this commit).",
  };
}

export async function publishDraft(input: { section: string; slug: string; date?: string }) {
  assertSlug(input.slug);
  if (input.date !== undefined) assertDate(input.date);

  const section = await resolveSection(input.section);
  const draftPath = postPath(section, input.slug, "draft");
  const livePath = postPath(section, input.slug, "published");
  const draft = await getFile(draftPath);
  if (!draft) throw new Error(`No draft "${input.slug}" in section ${section.label}.`);
  if (await getFile(livePath)) {
    throw new Error(`A published post "${input.slug}" already exists in ${section.label}.`);
  }

  let content = draft.content;
  if (input.date) {
    const { fm, body } = parse(draft.content);
    content = toMarkdown({ ...fm, date: input.date }, body);
  }

  const result = await moveFile(draftPath, livePath, content, commitMessage("publish", section, input.slug));
  return {
    status: "published" as const,
    section: section.label,
    slug: input.slug,
    url: siteUrl(`/blog/${section.slug}/${input.slug}`),
    githubUrl: result.htmlUrl,
    commitUrl: result.commitUrl,
    note: "Live after the next Vercel deployment finishes (usually 1-2 minutes).",
  };
}
