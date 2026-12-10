#!/usr/bin/env node
// Refreshes content/ai-usage.json, the aggregate AI token usage shown on the homepage.
//
//   Codex        → the Codex app-server's `account/usage/read` (server-side daily history for
//                  the signed-in ChatGPT account). Falls back to local logs via ccusage.
//   Claude Code, Antigravity, DeepSeek, Grok → local agent logs via ccusage.
//
// Usage: npm run usage:sync [-- --since 2026-01-01]
//
// Only per-day token totals per source are stored: no costs, models, sessions, or project
// paths. Dates already in the file are kept, so history
// survives after the agents prune their local logs.

import { execFileSync, spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

// Agent ids, in display order.
const SOURCES = ["claude", "codex", "antigravity", "dsh", "grok"];

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outFile = join(root, "content", "ai-usage.json");
const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

/** @returns {Map<string, Map<string, number>>} source → date → tokens */
function readCcusage() {
  const args = ["-y", "ccusage@latest", "daily", "--json", "--by-agent", "--timezone", timeZone];
  const sinceIndex = process.argv.indexOf("--since");
  if (sinceIndex !== -1 && process.argv[sinceIndex + 1]) args.push("--since", process.argv[sinceIndex + 1]);

  console.log(`ccusage: npx ${args.slice(1).join(" ")}`);
  const report = JSON.parse(
    execFileSync("npx", args, {
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
      stdio: ["ignore", "pipe", "inherit"],
      env: { ...process.env, CCUSAGE_TELEMETRY_DISABLED: "1" },
    }),
  );

  const bySource = new Map(SOURCES.map((s) => [s, new Map()]));
  for (const row of report.daily ?? []) {
    const date = row.period ?? row.date;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? "")) continue;
    for (const entry of row.agents ?? []) {
      const days = bySource.get(entry.agent);
      if (days && entry.totalTokens > 0) days.set(date, (days.get(date) ?? 0) + entry.totalTokens);
    }
  }
  return bySource;
}

function findCodex() {
  const candidates = [
    process.env.CODEX_BIN,
    "/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex",
    "/Applications/Codex.app/Contents/Resources/codex",
  ].filter(Boolean);
  const found = candidates.find((path) => existsSync(path));
  if (found) return found;
  try {
    return execFileSync("which", ["codex"], { encoding: "utf8" }).trim() || null;
  } catch {
    return null;
  }
}

/**
 * Asks the local Codex app-server (JSON-RPC over stdio) for the account's token activity.
 * @returns {Promise<Map<string, number>>} date → tokens
 */
function readCodexAppServer(bin) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, ["app-server"], { stdio: ["pipe", "pipe", "ignore"] });
    const send = (msg) => child.stdin.write(JSON.stringify(msg) + "\n");
    const finish = (fn) => {
      clearTimeout(timer);
      child.kill();
      fn();
    };
    const timer = setTimeout(() => finish(() => reject(new Error("timed out"))), 60_000);
    child.on("error", (error) => finish(() => reject(error)));

    createInterface({ input: child.stdout }).on("line", (line) => {
      let msg;
      try {
        msg = JSON.parse(line);
      } catch {
        return;
      }
      if (msg.id === 1) {
        if (msg.error) return finish(() => reject(new Error(msg.error.message)));
        send({ method: "initialized" });
        send({ id: 2, method: "account/usage/read", params: {} });
      } else if (msg.id === 2) {
        if (msg.error) return finish(() => reject(new Error(msg.error.message)));
        const { dailyUsageBuckets } = msg.result ?? {};
        if (!Array.isArray(dailyUsageBuckets)) return finish(() => reject(new Error("no daily usage buckets")));
        const days = new Map();
        for (const bucket of dailyUsageBuckets) {
          const tokens = Number(bucket.tokens);
          if (/^\d{4}-\d{2}-\d{2}$/.test(bucket.startDate) && tokens > 0) days.set(bucket.startDate, tokens);
        }
        finish(() => resolve(days));
      }
    });

    send({
      id: 1,
      method: "initialize",
      params: { clientInfo: { name: "zjn-site-usage-sync", title: null, version: "1.0.0" }, capabilities: null },
    });
  });
}

const previous = existsSync(outFile) ? JSON.parse(readFileSync(outFile, "utf8")) : { days: [] };
const fresh = readCcusage();
let codexFromServer = false;

const codexBin = findCodex();
if (codexBin) {
  try {
    const codexDays = await readCodexAppServer(codexBin);
    fresh.set("codex", codexDays);
    codexFromServer = true;
    console.log(`codex: ${codexDays.size} days from app-server (${codexBin})`);
  } catch (error) {
    console.warn(`codex: app-server failed (${error.message}); using local logs from ccusage instead`);
  }
} else {
  console.warn("codex: no Codex CLI found (set CODEX_BIN); using local logs from ccusage instead");
}

// date → source → tokens, starting from what is already in the file.
const merged = new Map();
for (const day of previous.days ?? []) merged.set(day.date, { ...day.bySource });

// The app-server returns the account's full history, so it replaces older Codex numbers
// (which may have come from local logs) from its first day onward.
if (codexFromServer) {
  const first = [...fresh.get("codex").keys()].sort()[0];
  for (const [date, sources] of merged) if (!first || date >= first) delete sources.codex;
}
for (const [source, days] of fresh) {
  for (const [date, tokens] of days) {
    if (!merged.has(date)) merged.set(date, {});
    merged.get(date)[source] = tokens;
  }
}

const days = [...merged.entries()]
  .map(([date, sources]) => {
    const bySource = Object.fromEntries(SOURCES.filter((s) => sources[s] > 0).map((s) => [s, sources[s]]));
    return { date, total: Object.values(bySource).reduce((sum, n) => sum + n, 0), bySource };
  })
  .filter((day) => day.total > 0)
  .sort((a, b) => a.date.localeCompare(b.date));

const asOf = new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());
writeFileSync(
  outFile,
  JSON.stringify({ updatedAt: new Date().toISOString(), asOf, timeZone, sources: SOURCES, days }, null, 2) +
    "\n",
);

const lifetime = days.reduce((sum, d) => sum + d.total, 0);
console.log(`Wrote ${days.length} days, ${lifetime.toLocaleString()} tokens → content/ai-usage.json`);
