#!/usr/bin/env bash
# Runs inside the private D-Bus session set up by run.sh.
set -u
S="$(cd "$(dirname "$0")" && pwd)"; T="$S/env"
U=accent-hold@griffit.gmail.com
SCHEMAS="$T/data/gnome-shell/extensions/$U/schemas"
gsettings set org.gnome.shell disable-user-extensions false
gsettings set org.gnome.desktop.input-sources sources "[('xkb','us')]"
if [ -n "$2" ]; then
    IFS='|' read -ra KV <<< "$2"
    for kv in "${KV[@]}"; do
        gsettings --schemadir "$SCHEMAS" set org.gnome.shell.extensions.accent-hold "${kv%% *}" "${kv#* }"
    done
fi
gnome-shell --headless --wayland --no-x11 --virtual-monitor 1280x800 --wayland-display=wayland-t > "$T/shell.log" 2>&1 &
SH=$!
sleep 6
gnome-extensions enable "$U"
sleep 1
WAYLAND_DISPLAY=wayland-t GDK_BACKEND=wayland GTK_A11Y=none NO_AT_BRIDGE=1 python3 "$S/client.py" "$T/client.log" > "$T/client.err" 2>&1 &
sleep 3
python3 "$S/inject.py" "$1"
sleep 0.6
kill $SH; wait $SH 2>/dev/null
echo "text: $(grep ' text ' "$T/client.log" | tail -1 | sed "s/^.* text //")"
grep -E "JS ERROR|accent-hold" "$T/shell.log" | tail -5
