import { createHash, timingSafeEqual } from "crypto";
import { createMcpHandler } from "mcp-handler";
import { z } from "zod";

import {
  createDraft,
  deletePost,
  getTemplate,
  listPosts,
  listSections,
  publishDraft,
  readPost,
  updateDraft,
  updatePost,
  uploadImage,
} from "@/lib/blog-store";

const INSTRUCTIONS = `Tools for writing posts on Kaiwei's blog. Posts are markdown files grouped into sections (folders).
Workflow: call list_sections, then get_template for the target section, then create_draft.
New posts are always saved as hidden drafts. Only call publish_draft when the user explicitly asks to publish.
Edit drafts with update_draft. update_post changes a published post on the live site: only call it when the user asks to change that post, and read_post first so you keep the parts they didn't ask to change.
Only call delete_post when the user explicitly asks to delete a specific post; confirm the title with them first.
Pass the markdown body without a frontmatter block; title, date, description and tags are separate fields.
To add an image to a post, call upload_image with the post's section and slug, then put the markdown it returns into the draft's body.`;

// Tool handlers return JSON text; thrown errors become MCP tool errors the model can read.
async function run(fn: () => Promise<unknown>) {
  try {
    const result = await fn();
    return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
  } catch (err) {
    return {
      isError: true,
      content: [{ type: "text" as const, text: err instanceof Error ? err.message : String(err) }],
    };
  }
}

const section = z
  .string()
  .min(1)
  .describe('Section (folder) name, e.g. "Quotes". Case-insensitive.');
const slug = z
  .string()
  .describe('URL slug: lowercase letters, digits and hyphens, e.g. "my-first-post".');
const date = z.string().describe("Date as YYYY-MM-DD.");

const mcpHandler = createMcpHandler(
  (server) => {
    server.registerTool(
      "list_sections",
      {
        title: "List blog sections",
        description: "List the blog's sections with counts of published posts and drafts.",
        inputSchema: z.object({}),
        annotations: { readOnlyHint: true },
      },
      () => run(() => listSections()),
    );

    server.registerTool(
      "list_posts",
      {
        title: "List posts",
        description: "List posts and drafts with their frontmatter, newest first. Optionally limit to one section.",
        inputSchema: z.object({ section: section.optional() }),
        annotations: { readOnlyHint: true },
      },
      ({ section }) => run(() => listPosts(section)),
    );

    server.registerTool(
      "read_post",
      {
        title: "Read post",
        description: "Read the full markdown (including frontmatter) of a post or draft.",
        inputSchema: z.object({ section, slug }),
        annotations: { readOnlyHint: true },
      },
      ({ section, slug }) => run(() => readPost(section, slug)),
    );

    server.registerTool(
      "get_template",
      {
        title: "Get section template",
        description: "Get the writing template for a section (its _template.md), or a default template.",
        inputSchema: z.object({ section }),
        annotations: { readOnlyHint: true },
      },
      ({ section }) => run(() => getTemplate(section)),
    );

    server.registerTool(
      "create_draft",
      {
        title: "Create draft",
        description:
          "Create a new hidden draft post. A new section folder is created if the section does not exist. Fails if the slug is taken.",
        inputSchema: z.object({
          section,
          slug,
          title: z.string().min(1),
          description: z.string().describe("One-line summary shown in the post list."),
          tags: z.array(z.string()).default([]),
          body: z.string().min(1).describe("Markdown body, without frontmatter."),
          date: date.optional().describe("YYYY-MM-DD; defaults to today."),
        }),
        annotations: { readOnlyHint: false, destructiveHint: false },
      },
      (input) => run(() => createDraft(input)),
    );

    const editFields = {
      section,
      slug,
      title: z.string().min(1).optional(),
      description: z.string().optional(),
      tags: z.array(z.string()).optional(),
      body: z.string().min(1).optional().describe("New full markdown body, without frontmatter."),
      date: date.optional(),
    };

    server.registerTool(
      "update_draft",
      {
        title: "Update draft",
        description:
          "Edit an existing draft. Only the fields you pass are changed; body replaces the whole body. For published posts use update_post.",
        inputSchema: z.object(editFields),
        annotations: { readOnlyHint: false, destructiveHint: false },
      },
      (input) => run(() => updateDraft(input)),
    );

    server.registerTool(
      "update_post",
      {
        title: "Update published post",
        description:
          "Edit a published post; the change goes live after the next deployment. Only the fields you pass are changed; body replaces the whole body, so read_post first. Only call this when the user asks to change this post. For drafts use update_draft.",
        inputSchema: z.object(editFields),
        annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
      },
      (input) => run(() => updatePost(input)),
    );

    server.registerTool(
      "upload_image",
      {
        title: "Upload image",
        description:
          "Upload an image (PNG, JPEG, GIF, WebP or AVIF, up to 4 MB) for a post. It is served at /blog/<section>/media/<note>/<name>.<ext>. Pass exactly one of data (base64) or url (https). Returns a markdown snippet to put in that post's body. Fails if the name is taken for that post.",
        inputSchema: z.object({
          section,
          note: slug.describe(
            'Slug of the post the image belongs to, e.g. "my-first-post". The post does not need to exist yet.',
          ),
          name: z
            .string()
            .describe('File name without extension: lowercase letters, digits, "-" or "_", e.g. "attention_diagram".'),
          alt: z.string().optional().describe("Alt text describing the image; defaults to the name."),
          data: z.string().optional().describe("The image as base64, or as a data: URL."),
          url: z.string().optional().describe("An https:// URL to fetch the image from."),
        }),
        annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
      },
      (input) => run(() => uploadImage(input)),
    );

    server.registerTool(
      "publish_draft",
      {
        title: "Publish draft",
        description:
          "Publish a draft so it appears on the live site. Only call this when the user explicitly asks to publish.",
        inputSchema: z.object({
          section,
          slug,
          date: date.optional().describe("Optionally set the post date (YYYY-MM-DD) when publishing."),
        }),
        annotations: { readOnlyHint: false, destructiveHint: false },
      },
      (input) => run(() => publishDraft(input)),
    );

    server.registerTool(
      "delete_post",
      {
        title: "Delete post",
        description:
          "Delete a draft or published post (removes it from the site). Only call this when the user explicitly asks to delete this post. If the slug exists as both a draft and a published post, pass status.",
        inputSchema: z.object({
          section,
          slug,
          status: z
            .enum(["draft", "published"])
            .optional()
            .describe("Which version to delete; only needed if both exist."),
        }),
        annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false },
      },
      (input) => run(() => deletePost(input)),
    );
  },
  {
    serverInfo: { name: "kaiwei-blog", version: "1.0.0" },
    instructions: INSTRUCTIONS,
  },
);

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

// Constant-time bearer token check against BLOG_MCP_TOKEN. With no token
// configured, every request is rejected.
function isAuthorized(request: Request): boolean {
  const expected = process.env.BLOG_MCP_TOKEN;
  if (!expected) return false;
  const match = /^Bearer\s+(.+)$/i.exec(request.headers.get("authorization") ?? "");
  if (!match) return false;
  return timingSafeEqual(digest(match[1].trim()), digest(expected));
}

async function handler(request: Request) {
  if (!isAuthorized(request)) {
    return new Response("Unauthorized", {
      status: 401,
      headers: { "WWW-Authenticate": 'Bearer realm="kaiwei-blog"' },
    });
  }
  return mcpHandler(request);
}

export { handler as GET, handler as POST, handler as DELETE };
