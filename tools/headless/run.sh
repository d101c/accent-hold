#!/usr/bin/env bash
# Types into a real text field in a headless GNOME Shell, isolated from the
# user's session: private HOME/XDG dirs and a private D-Bus session, so
# nothing here touches the real dconf.
#
#   tools/headless/run.sh "key sequence" ["key value|key value"]
#
# The second argument sets keys of the extension, e.g. "same-key-next true".
# Prints the last text of the field. Logs: tools/headless/env/.
set -u
S="$(cd "$(dirname "$0")" && pwd)"; REPO="$(cd "$S/../.." && pwd)"; T="$S/env"
U=accent-hold@griffit.gmail.com
rm -rf "$T"; RT=$(mktemp -d /tmp/ahd.XXXX)
mkdir -p "$T/config" "$T/data/gnome-shell/extensions"
cp -r "$REPO/extension" "$T/data/gnome-shell/extensions/$U"
glib-compile-schemas "$T/data/gnome-shell/extensions/$U/schemas"
env -u WAYLAND_DISPLAY -u DISPLAY -u DBUS_SESSION_BUS_ADDRESS \
  HOME="$T" XDG_CONFIG_HOME="$T/config" XDG_DATA_HOME="$T/data" XDG_CACHE_HOME="$RT/c" \
  XDG_RUNTIME_DIR="$RT" GSETTINGS_BACKEND=dconf \
  dbus-run-session -- "$S/inner.sh" "$1" "${2:-}"
rm -rf "$RT"
