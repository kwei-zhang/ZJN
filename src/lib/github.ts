// Minimal GitHub REST client for committing blog content to the site's repo.
// Used by the blog MCP server, since the deployed filesystem is read-only.

function config() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN is not configured on the server.");
  return {
    token,
    // Overridable for testing against a fake API.
    api: (process.env.GITHUB_API_URL || "https://api.github.com").replace(/\/$/, ""),
    repo: process.env.GITHUB_REPO || "kwei-zhang/ZJN",
    branch: process.env.GITHUB_BRANCH || "main",
  };
}

export class GitHubError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function gh<T>(method: string, route: string, body?: unknown): Promise<T> {
  const { token, api } = config();
  const res = await fetch(`${api}${route}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new GitHubError(
      `GitHub ${method} ${route} failed: ${res.status} ${detail.slice(0, 300)}`,
      res.status,
    );
  }
  return (await res.json()) as T;
}

// Encode each path segment; folder names may contain spaces.
function encodePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

function contentsRoute(path: string): string {
  const { repo } = config();
  return `/repos/${repo}/contents/${encodePath(path)}`;
}

export type DirEntry = { name: string; path: string; type: "file" | "dir" | string };

/** List a directory. Returns [] if it does not exist. */
export async function listDir(path: string): Promise<DirEntry[]> {
  const { branch } = config();
  try {
    const data = await gh<DirEntry[] | DirEntry>(
      "GET",
      `${contentsRoute(path)}?ref=${encodeURIComponent(branch)}`,
    );
    return Array.isArray(data) ? data : [];
  } catch (err) {
    if (err instanceof GitHubError && err.status === 404) return [];
    throw err;
  }
}

export type RepoFile = { content: string; sha: string; htmlUrl: string };

/** Read a UTF-8 file. Returns null if it does not exist. */
export async function getFile(path: string): Promise<RepoFile | null> {
  const { branch } = config();
  try {
    const data = await gh<{ content: string; sha: string; html_url: string; type: string }>(
      "GET",
      `${contentsRoute(path)}?ref=${encodeURIComponent(branch)}`,
    );
    if (data.type !== "file") return null;
    return {
      content: Buffer.from(data.content, "base64").toString("utf8"),
      sha: data.sha,
      htmlUrl: data.html_url,
    };
  } catch (err) {
    if (err instanceof GitHubError && err.status === 404) return null;
    throw err;
  }
}

/**
 * Create a file, or update it when `sha` (its current blob sha) is given.
 * A string is written as UTF-8 text; a Buffer is written as-is (binary files).
 */
export async function putFile(
  path: string,
  content: string | Buffer,
  message: string,
  sha?: string,
): Promise<{ htmlUrl: string; commitUrl: string }> {
  const { branch } = config();
  const bytes = typeof content === "string" ? Buffer.from(content, "utf8") : content;
  const data = await gh<{ content: { html_url: string }; commit: { html_url: string } }>(
    "PUT",
    contentsRoute(path),
    {
      message,
      content: bytes.toString("base64"),
      branch,
      ...(sha ? { sha } : {}),
    },
  );
  return { htmlUrl: data.content.html_url, commitUrl: data.commit.html_url };
}

/** Delete a file; `sha` must be its current blob sha. */
export async function deleteFile(
  path: string,
  sha: string,
  message: string,
): Promise<{ commitUrl: string; commitSha: string }> {
  const { branch } = config();
  const data = await gh<{ commit: { html_url: string; sha: string } }>(
    "DELETE",
    contentsRoute(path),
    { message, sha, branch },
  );
  return { commitUrl: data.commit.html_url, commitSha: data.commit.sha };
}

/**
 * Move a file (optionally with new content) in a single commit, so a
 * rename triggers one deployment instead of two.
 */
export async function moveFile(
  from: string,
  to: string,
  content: string,
  message: string,
): Promise<{ htmlUrl: string; commitUrl: string }> {
  const { repo, branch } = config();
  const ref = `/repos/${repo}/git/ref/heads/${branch}`;
  const head = await gh<{ object: { sha: string } }>("GET", ref);
  const parent = await gh<{ tree: { sha: string } }>(
    "GET",
    `/repos/${repo}/git/commits/${head.object.sha}`,
  );
  const tree = await gh<{ sha: string }>("POST", `/repos/${repo}/git/trees`, {
    base_tree: parent.tree.sha,
    tree: [
      { path: to, mode: "100644", type: "blob", content },
      { path: from, mode: "100644", type: "blob", sha: null },
    ],
  });
  const commit = await gh<{ sha: string; html_url: string }>(
    "POST",
    `/repos/${repo}/git/commits`,
    { message, tree: tree.sha, parents: [head.object.sha] },
  );
  // Not forced: fails if the branch moved meanwhile, instead of dropping commits.
  await gh("PATCH", `/repos/${repo}/git/refs/heads/${branch}`, {
    sha: commit.sha,
  });
  return {
    htmlUrl: `https://github.com/${repo}/blob/${branch}/${encodePath(to)}`,
    commitUrl: commit.html_url,
  };
}
