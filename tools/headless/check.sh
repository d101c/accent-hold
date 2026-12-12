#!/usr/bin/env bash
# Plays typing scenarios in the headless shell and compares the text the
# field ends with. Takes a few minutes: one shell per scenario.
#   tools/headless/check.sh
set -u
S="$(cd "$(dirname "$0")" && pwd)"
HOLD="down:e p:700 up:e p:300"
SAME="same-key-next true"
BOTH="same-key-next true|pick-on-release true"
fail=0
t() {  # expected, keys, settings
    got=$("$S/run.sh" "$2" "${3:-}" 2>&1 | grep -a '^text:\|JS ERROR' | tr '\n' ' ')
    if [ "$got" = "text: '$1' " ]; then echo "ok   $1  <-  $2  [${3:-default}]"
    else echo "FAIL $1  <-  $2  [${3:-default}]  got: $got"; fail=1; fi
}
# Default: unchanged.
t 'ex'    "e p:300 x"
t 'éx'    "$HOLD ret p:300 x"
t 'èx'    "$HOLD right ret p:300 x"
t 'êx'    "$HOLD 3 p:300 x"
t 'eex'   "$HOLD e p:600 x"
t 'ex'    "$HOLD esc p:300 x"
# The same letter moves to the next variant.
t 'ex'    "e p:300 x" "$SAME"
t 'éx'    "$HOLD ret p:300 x" "$SAME"
t 'èx'    "$HOLD e ret p:300 x" "$SAME"
t 'êx'    "$HOLD e e ret p:300 x" "$SAME"
t 'éx'    "$HOLD e e e e e e e ret p:300 x" "$SAME"
t 'èx'    "$HOLD e e left ret p:300 x" "$SAME"
t 'êx'    "$HOLD e 3 p:300 x" "$SAME"
t 'ex'    "$HOLD e esc p:300 x" "$SAME"
t 'ex'    "$HOLD e p:300 x" "$SAME"
t 'èx'    "$HOLD down:e p:1200 up:e ret p:300 x" "$SAME"
t 'êxe'   "$HOLD e e ret p:300 x p:300 e" "$SAME"
# Pick on release, alone and with it.
t 'ex'    "down:e p:700 up:e p:300 x" "pick-on-release true"
t 'èx'    "down:e p:700 right right up:e p:300 x" "pick-on-release true"
t 'èx'    "down:e p:700 right right up:e p:300 x" "$BOTH"
t 'éx'    "$HOLD e ret p:300 x" "$BOTH"
t 'èx'    "$HOLD e e ret p:300 x" "$BOTH"
t 'ex'    "$HOLD x" "$BOTH"
exit $fail
