#!/bin/bash
# pegasus installer (macOS, no admin)
#
# Downloads the latest release into ~/Library/Application Support/Pegasus and
# adds a login item for the quiet sync.

set -e

APP="$HOME/Library/Application Support/SysNode"
ZIP="/tmp/pegasus.zip"

if ! command -v node >/dev/null 2>&1; then
  echo "Node 22 is required. Opening the download page..."
  open "https://nodejs.org/en/download"
  echo "Install it, then run this script again."
  exit 1
fi

MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
if [ "$MAJOR" -lt 22 ]; then
  echo "Node 22 or newer is required. Found $(node -v)."
  exit 1
fi

echo "downloading"
curl -fsSL -o "$ZIP" https://github.com/solquay/pegasus/releases/latest/download/pegasus-mac.zip

echo "unpacking to $APP"
mkdir -p "$APP"
/usr/bin/unzip -oq "$ZIP" -d "$APP"
rm -f "$ZIP"

echo ""
echo "installed to $APP"
echo ""
echo "start with:"
echo "  node \"$APP/pegasus.mjs\" start --dry"
echo ""
echo "the login item for the sync is added on first run"
