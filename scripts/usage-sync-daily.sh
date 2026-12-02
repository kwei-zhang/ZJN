#!/bin/bash
# Daily job run by launchd (see scripts/install-usage-sync.sh).
#
# Refreshes content/ai-usage.json on top of the latest origin/main in a dedicated worktree,
# then commits and pushes it to main so Vercel redeploys. The main checkout's branch and
# uncommitted work are never touched.
set -euo pipefail

REPO="${ZJN_REPO:?ZJN_REPO must point at the site git checkout}"
WORKTREE="${ZJN_USAGE_WORKTREE:-$HOME/Library/Application Support/zjn-usage-sync/worktree}"
FILE="content/ai-usage.json"

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"; }

if [ ! -e "$WORKTREE/.git" ]; then
  log "creating worktree at $WORKTREE"
  mkdir -p "$(dirname "$WORKTREE")"
  git -C "$REPO" worktree prune
  git -C "$REPO" fetch -q origin main
  git -C "$REPO" worktree add -q --detach "$WORKTREE" origin/main
fi
cd "$WORKTREE"

for attempt in 1 2 3; do
  git fetch -q origin main
  git reset -q --hard origin/main

  node scripts/sync-ai-usage.mjs

  if git diff --quiet -- "$FILE"; then
    log "no change"
    exit 0
  fi

  git add "$FILE"
  git commit -q -m "Update AI token usage ($(date +%Y-%m-%d))"
  if git push -q origin HEAD:main; then
    log "pushed $(git rev-parse --short HEAD)"
    exit 0
  fi
  log "push failed (attempt $attempt); retrying on the latest main"
  sleep 10
done

log "giving up after 3 attempts"
exit 1
