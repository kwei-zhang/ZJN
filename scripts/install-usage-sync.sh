#!/bin/bash
# Installs (or removes) a macOS launchd agent that runs scripts/usage-sync-daily.sh every day.
#
#   scripts/install-usage-sync.sh              # daily at 23:30
#   scripts/install-usage-sync.sh 8 15         # daily at 08:15
#   scripts/install-usage-sync.sh --uninstall
#
# Run it now:  launchctl kickstart -k gui/$(id -u)/com.zjn.usage-sync
# Log:         ~/Library/Logs/zjn-usage-sync.log
set -euo pipefail

LABEL="com.zjn.usage-sync"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
SUPPORT="$HOME/Library/Application Support/zjn-usage-sync"
LOG="$HOME/Library/Logs/zjn-usage-sync.log"
DOMAIN="gui/$(id -u)"
REPO="$(cd "$(dirname "$0")/.." && pwd)"

launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null || true

if [ "${1:-}" = "--uninstall" ]; then
  rm -f "$PLIST"
  git -C "$REPO" worktree remove --force "$SUPPORT/worktree" 2>/dev/null || true
  git -C "$REPO" worktree prune
  rm -rf "$SUPPORT"
  echo "Removed $LABEL."
  exit 0
fi

HOUR="${1:-23}"
MINUTE="${2:-30}"
NODE_DIR="$(dirname "$(command -v node)")"

# launchd runs the copy in Application Support, so switching branches in the repo can't break it.
mkdir -p "$SUPPORT" "$(dirname "$PLIST")" "$(dirname "$LOG")"
cp "$REPO/scripts/usage-sync-daily.sh" "$SUPPORT/usage-sync-daily.sh"
chmod +x "$SUPPORT/usage-sync-daily.sh"

cat > "$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/bash</string>
    <string>$SUPPORT/usage-sync-daily.sh</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key><string>$NODE_DIR:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin</string>
    <key>ZJN_REPO</key><string>$REPO</string>
  </dict>
  <key>StartCalendarInterval</key>
  <dict>
    <key>Hour</key><integer>$HOUR</integer>
    <key>Minute</key><integer>$MINUTE</integer>
  </dict>
  <key>StandardOutPath</key><string>$LOG</string>
  <key>StandardErrorPath</key><string>$LOG</string>
</dict>
</plist>
EOF

plutil -lint "$PLIST" >/dev/null
launchctl bootstrap "$DOMAIN" "$PLIST"
printf 'Installed %s: daily at %02d:%02d. Log: %s\n' "$LABEL" "$HOUR" "$MINUTE" "$LOG"
