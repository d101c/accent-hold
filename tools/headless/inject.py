# Inject key events into the headless shell through Mutter's RemoteDesktop.
# Usage: inject.py "down:e p:700 up:e e e ret"
#   name        tap (press + release)
#   down:name   press and keep
#   up:name     release
#   p:ms        pause
import sys
import time

from gi.repository import Gio, GLib

CODES = {'meta': 125, 'ctrl': 29, 'x': 45, 'r': 19, 'esc': 1, 'bksp': 14, 'sp': 57, 'alt': 56, 'ret': 28, 'e': 18, 'tab': 15, 'up': 103, 'right': 106, 'left': 105, '1': 2, '2': 3, '3': 4}
bus = Gio.bus_get_sync(Gio.BusType.SESSION)


def call(path, iface, method, args=None, sig=None):
    return bus.call_sync('org.gnome.Mutter.RemoteDesktop', path, iface, method, args,
                         GLib.VariantType(sig) if sig else None, 0, -1, None)


path = call('/org/gnome/Mutter/RemoteDesktop', 'org.gnome.Mutter.RemoteDesktop',
            'CreateSession', None, '(o)').unpack()[0]
S = 'org.gnome.Mutter.RemoteDesktop.Session'
call(path, S, 'Start')
time.sleep(0.3)


def key(code, pressed):
    call(path, S, 'NotifyKeyboardKeycode', GLib.Variant('(ub)', (code, pressed)))


# The first key of a new virtual keyboard does not reach the client: spend
# it on Shift.
key(42, True)
key(42, False)
time.sleep(0.5)

for tok in sys.argv[1].split():
    if tok.startswith('p:'):
        time.sleep(int(tok[2:]) / 1000)
    elif tok.startswith('down:'):
        key(CODES[tok[5:]], True)
    elif tok.startswith('up:'):
        key(CODES[tok[3:]], False)
    else:
        key(CODES[tok], True)
        time.sleep(0.05)
        key(CODES[tok], False)
    time.sleep(0.12)
call(path, S, 'Stop')
