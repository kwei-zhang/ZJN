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

type PostEdit = {
  section: string;
  slug: string;
  title?: string;
  description?: string;
  tags?: string[];
  body?: string;
  date?: string;
};

// Rewrites one version of a post: only the fields passed change, and frontmatter keys
// this tool doesn't know about are kept. The sha makes GitHub refuse the write if the
// file changed since it was read, instead of overwriting someone else's edit.
async function editPost(input: PostEdit, status: PostStatus) {
  assertSlug(input.slug);
  if (input.body !== undefined) assertBody(input.body);
  if (input.date !== undefined) assertDate(input.date);
  const changes = (["title", "description", "tags", "body", "date"] as const).filter((k) => input[k] !== undefined);
  if (changes.length === 0) throw new Error("Nothing to change: pass at least one of title, description, tags, body or date.");

  const section = await resolveSection(input.section);
  const path = postPath(section, input.slug, status);
  const file = await getFile(path);
  if (!file) {
    const other = status === "draft" ? "published" : "draft";
    const exists = await getFile(postPath(section, input.slug, other));
    throw new Error(
      exists
        ? `"${input.slug}" in ${section.label} is ${other === "draft" ? "a draft" : "published"}. Use ${other === "draft" ? "update_draft" : "update_post"} instead.`
        : `No ${status === "draft" ? "draft" : "published post"} "${input.slug}" in section ${section.label}.`,
    );
  }

  const { data } = matter(file.content);
  const { fm, body } = parse(file.content);
  const markdown = matter.stringify((input.body ?? body).trim() + "\n", {
    ...data,
    title: input.title ?? fm.title,
    date: input.date ?? fm.date,
    description: input.description ?? fm.description,
    tags: input.tags ?? fm.tags,
  });
  const action = status === "draft" ? "update draft" : "update";
  const result = await putFile(path, markdown, commitMessage(action, section, input.slug), file.sha);
  return { section, result, changes };
}

export async function updateDraft(input: PostEdit) {
  const { section, result, changes } = await editPost(input, "draft");
  return {
    status: "draft" as const,
    section: section.label,
    slug: input.slug,
    changed: changes,
    githubUrl: result.htmlUrl,
    commitUrl: result.commitUrl,
  };
}

export async function updatePost(input: PostEdit) {
  const { section, result, changes } = await editPost(input, "published");
  return {
    status: "published" as const,
    section: section.label,
    slug: input.slug,
    changed: changes,
    url: siteUrl(`/blog/${section.slug}/${input.slug}`),
    githubUrl: result.htmlUrl,
    commitUrl: result.commitUrl,
    note: "Live after the next Vercel deployment finishes (usually 1-2 minutes). The previous version is in git history.",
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

// ---------- images ----------

// Media for a post lives in public/blog/<section>/media/<note>/, so the site serves it at
// /blog/<section>/media/<note>/<name>.<ext>, where <section> and <note> are URL slugs.
const MEDIA_RE = /^[a-z0-9]+([-_][a-z0-9]+)*$/;

function mediaDir(section: Section, note: string): string {
  return `blog/${section.slug}/media/${note}`;
}
// Vercel caps a function's request body at 4.5 MB, and base64 adds a third.
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

// The format comes from the file's own bytes, never from the caller's name or type.
// SVG is left out on purpose: served from the site's origin it could run scripts.
function sniffImage(bytes: Buffer): { ext: string; mime: string } | null {
  const ascii = (start: number, end: number) => bytes.subarray(start, end).toString("latin1");
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { ext: "png", mime: "image/png" };
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  if (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a") return { ext: "gif", mime: "image/gif" };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { ext: "webp", mime: "image/webp" };
  if (ascii(4, 8) === "ftyp" && /^avi[fs]$/.test(ascii(8, 12))) return { ext: "avif", mime: "image/avif" };
  return null;
}

function decodeBase64(data: string): Buffer {
  const base64 = data.replace(/^data:[^;,]*;base64,/, "").replace(/\s+/g, "");
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(base64) || base64.length === 0) {
    throw new Error("`data` must be base64 (optionally a data: URL), with no other text.");
  }
  return Buffer.from(base64, "base64");
}

async function fetchImage(url: string): Promise<Buffer> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`Invalid url "${url}".`);
  }
  if (parsed.protocol !== "https:") throw new Error("Only https:// image URLs are supported.");

  const res = await fetch(parsed, { signal: AbortSignal.timeout(15_000), cache: "no-store" });
  if (!res.ok) throw new Error(`Fetching the image failed: ${res.status} ${res.statusText}`);
  const declared = Number(res.headers.get("content-length"));
  if (declared > MAX_IMAGE_BYTES) throw new Error(tooLarge(declared));
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length > MAX_IMAGE_BYTES) throw new Error(tooLarge(bytes.length));
  return bytes;
}

function tooLarge(bytes: number): string {
  const mb = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `Image is ${mb(bytes)}; the limit is ${mb(MAX_IMAGE_BYTES)}. Resize or compress it first.`;
}

export async function uploadImage(input: {
  section: string;
  note: string;
  name: string;
  alt?: string;
  data?: string;
  url?: string;
}) {
  if (Boolean(input.data) === Boolean(input.url)) {
    throw new Error("Pass exactly one of `data` (base64) or `url` (https).");
  }
  assertSlug(input.note);
  if (!MEDIA_RE.test(input.name)) {
    throw new Error(
      `Invalid image name "${input.name}". Use lowercase letters, digits, "-" or "_", without an extension, e.g. "attention_diagram".`,
    );
  }

  const bytes = input.data ? decodeBase64(input.data) : await fetchImage(input.url!);
  if (bytes.length > MAX_IMAGE_BYTES) throw new Error(tooLarge(bytes.length));
  const format = sniffImage(bytes);
  if (!format) throw new Error("Not a supported image. Use PNG, JPEG, GIF, WebP or AVIF.");

  // A section that does not exist yet is fine: the draft that uses the image may create it.
  const section = await resolveSection(input.section, true);
  const dir = mediaDir(section, input.note);
  const file = `${input.name}.${format.ext}`;
  const path = `public/${dir}/${file}`;
  if ((await listDir(`public/${dir}`)).some((e) => e.name.replace(/\.[^.]+$/, "") === input.name)) {
    throw new Error(
      `An image named "${input.name}" already exists for ${section.label}/${input.note}. Pick another name.`,
    );
  }

  const result = await putFile(path, bytes, `blog: add media ${section.slug}/${input.note}/${file} (via MCP)`);
  const sitePath = `/${dir}/${file}`;
  const alt = (input.alt ?? input.name.replace(/-/g, " ")).replace(/[[\]\n]/g, " ").trim();
  return {
    section: section.label,
    note: input.note,
    path,
    type: format.mime,
    bytes: bytes.length,
    url: siteUrl(sitePath),
    markdown: `![${alt}](${sitePath})`,
    githubUrl: result.htmlUrl,
    commitUrl: result.commitUrl,
    hint: "Put `markdown` in a draft's body to show the image. It is served by the site after the next Vercel deployment finishes (usually 1-2 minutes).",
  };
}
