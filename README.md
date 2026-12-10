# Personal Website

A personal website built with [Next.js](https://nextjs.org) (App Router), [Tailwind CSS](https://tailwindcss.com), and [shadcn/ui](https://ui.shadcn.com).

## Pages

- `/` — bio, about, and skills
- `/projects` — project cards (edit `src/lib/projects.ts`)
- `/experience` — experience timeline (edit `src/lib/experience.ts`)
- `/blog` — markdown blog with tag filtering

## Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Updating AI token usage

The homepage's "AI Token Usage" panel reads `content/ai-usage.json`. Refresh it, then commit and push:

- **Codex**: the signed-in account's full daily history, from the Codex app-server (`codex app-server`, method `account/usage/read`). The script finds the Codex CLI bundled with ChatGPT.app, or set `CODEX_BIN`. If it can't reach Codex, it falls back to local logs.
- **Claude Code, Antigravity, DeepSeek Harness, Grok Build CLI**: local logs, via [ccusage](https://github.com/ryoppippi/ccusage). Claude Code has no CLI or API for daily usage on a subscription plan.

The app-server's sign-in isn't allowed for hosted services, so run this on your own machine, never on Vercel.

```bash
npm run usage:sync
git add content/ai-usage.json && git commit -m "Update AI token usage" && git push
```

Only daily token totals per source are stored, with no costs, models, sessions or project paths. Dates already in the file are kept, so history survives after the agents prune their logs. Edit `SOURCES` in `scripts/sync-ai-usage.mjs` to change which agents are counted.

### Daily automatic sync (macOS)

`scripts/install-usage-sync.sh` installs a launchd agent (`com.zjn.usage-sync`) that runs `scripts/usage-sync-daily.sh` every day at 23:30, or right after the Mac wakes if it was asleep. The job works in its own detached worktree under `~/Library/Application Support/zjn-usage-sync/`. It resets that worktree to `origin/main`, runs the sync, and commits and pushes `content/ai-usage.json` to `main` if anything changed. Your own checkout is never touched.

```bash
scripts/install-usage-sync.sh          # install, daily at 23:30
scripts/install-usage-sync.sh 8 15     # or pick a time (hour, minute)
launchctl kickstart -k gui/$(id -u)/com.zjn.usage-sync   # run it now
tail ~/Library/Logs/zjn-usage-sync.log
scripts/install-usage-sync.sh --uninstall
```

Things to know:

- **Only changes get pushed.** A commit (`Update AI token usage (YYYY-MM-DD)`) is pushed only when the JSON changed. In practice that's about one commit, and one Vercel deploy, a day.
- **Push retries.** If the push is rejected because `main` moved, the job resets to the new `origin/main`, re-runs the sync and tries again, up to 3 times.
- **The Mac must be on and logged in.** Nothing runs while it's shut down or logged out. Days missed that way are filled in on the next run, because ccusage and the Codex app-server both return full history.
- **Paths are fixed at install time.** The installer records the current `node` directory and this repo's path. Re-run it after switching Node versions (nvm) or moving the repo.
- **launchd runs a copy.** After changing `usage-sync-daily.sh`, re-run the installer.
- **Where to look:** the log is `~/Library/Logs/zjn-usage-sync.log`. Run `launchctl print gui/$(id -u)/com.zjn.usage-sync` to see the agent's state and schedule.

## Writing a blog post

Add a markdown file to a folder under `content/blog/` (e.g. `content/blog/Quotes/my-post.md`). Each folder is a blog section, and the filename becomes the URL slug (`/blog/quotes/my-post`).

Files whose names start with `_` (such as `content/blog/Quotes/_template.md`) are ignored by the site, so they can be used as templates or drafts.

```markdown
---
title: "My Post Title"
date: "2026-06-09"
description: "One-line summary shown on the blog index."
tags: ["tag1", "tag2"]
---

Post content in markdown...
```

Posts support GitHub-flavored markdown (tables, task lists) and syntax-highlighted code blocks.

## Blog MCP server

`/api/mcp` is a remote [MCP](https://modelcontextprotocol.io) server that lets an AI assistant (claude.ai, Claude Desktop, Claude Code) write posts. The deployed filesystem is read-only, so it commits markdown files to this GitHub repo, and Vercel redeploys.

New posts are saved as hidden drafts (`_<slug>.md`). They go live only when `publish_draft` renames them to `<slug>.md`. `update_post` edits a published post in place, and `delete_post` removes drafts or published posts. Each change is a commit, so earlier versions can be restored from git history.

| Tool | What it does |
|---|---|
| `list_sections` | Sections with published/draft counts |
| `list_posts` | Posts and drafts, optionally for one section |
| `read_post` | Full markdown of a post or draft |
| `get_template` | The section's `_template.md`, or a default template |
| `create_draft` | New draft (creates the section folder if needed) |
| `update_draft` | Edit a draft's fields or body |
| `update_post` | Edit a published post's fields or body (goes live on the next deploy) |
| `publish_draft` | Draft → published, in one commit |
| `delete_post` | Delete a draft or published post |
| `upload_image` | Commit an image (base64 or an https URL) for a post and return its markdown |

### Environment variables

| Variable | Required | Notes |
|---|---|---|
| `BLOG_MCP_TOKEN` | yes | Shared secret clients send as `Authorization: Bearer <token>`. Generate with `openssl rand -hex 32`. |
| `GITHUB_TOKEN` | yes | Fine-grained personal access token with access to **only this repo** and **Contents: Read and write**. |
| `GITHUB_REPO` | no | Defaults to `kwei-zhang/ZJN`. |
| `GITHUB_BRANCH` | no | Defaults to `main`. Point it at a test branch for local testing. |
| `SITE_URL` | no | Used for links in tool results. Defaults to Vercel's production URL. |

Set them in the Vercel project settings, and in `.env.local` for local development.

### Connecting

- **claude.ai:** Settings → Connectors → Add custom connector. URL `https://<your-domain>/api/mcp`, and under Request headers add `Authorization: Bearer <BLOG_MCP_TOKEN>`.
- **Claude Code:** `claude mcp add --transport http blog https://<your-domain>/api/mcp --header "Authorization: Bearer <BLOG_MCP_TOKEN>"`

Commits that only touch draft files (`content/blog/*/_*.md`) don't trigger a Vercel build (see `ignoreCommand` in `vercel.json`). Image uploads do, since the site has to serve the new file.

A post's media is stored at `public/blog/<section>/media/<note>/<name>.<ext>` and served at `/blog/<section>/media/<note>/<name>.<ext>`, where `<section>` and `<note>` are the URL slugs of the section and the post. Images are PNG, JPEG, GIF, WebP or AVIF up to 4 MB (Vercel's request limit), with the format checked from the file's bytes. SVG isn't accepted, because the site would serve it from its own origin.

## Customizing

- Name, social links: `src/components/site-nav.tsx`, `src/components/site-footer.tsx`, `src/app/page.tsx`
- Projects: `src/lib/projects.ts`
- Experience: `src/lib/experience.ts`
