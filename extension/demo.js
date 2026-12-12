// The animated demonstration shown under each way of picking a variant in
// the preferences: a text field with the variants, four keys and the
// fingers pressing them. The states come from demoScript.js, which plays
// the keys through the real HoldMachine.
import Adw from 'gi://Adw';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import Pango from 'gi://Pango';
import PangoCairo from 'gi://PangoCairo';

import {KEY_ORDER, play, frameAt} from './demoScript.js';

const HEIGHT = 116;
const MIN_WIDTH = 400;
const KEY = 42, KEY_GAP = 8;
const KEY_LABELS = {e: 'e', right: '→', two: '2', enter: '↵'};
// Seconds a finger takes to come down on a key or to leave it.
const FINGER = 0.28;
// The colours of the real popup (stylesheet.css).
const POPUP_BG = [40 / 255, 40 / 255, 40 / 255, 0.95];
const ACCENT = [0x35 / 255, 0x84 / 255, 0xe4 / 255];

function smooth(x) {
    x = Math.min(1, Math.max(0, x));
    return x * x * (3 - 2 * x);
}

function roundedRect(cr, x, y, w, h, r) {
    cr.newSubPath();
    cr.arc(x + w - r, y + r, r, -Math.PI / 2, 0);
    cr.arc(x + w - r, y + h - r, r, 0, Math.PI / 2);
    cr.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
    cr.arc(x + r, y + r, r, Math.PI, 1.5 * Math.PI);
    cr.closePath();
}

// A box with the animation and, under it, the sentence for the current
// step. `captions` maps the caption names of demoScript.js to sentences.
function buildDemo(mode, captions) {
    const demo = play(mode);
    const popupAt = demo.frames.find(f => f.popup)?.at ?? 0;
    const area = new Gtk.DrawingArea({
        content_width: MIN_WIDTH,
        content_height: HEIGHT,
        hexpand: true,
        accessible_role: Gtk.AccessibleRole.PRESENTATION,
    });
    const label = new Gtk.Label({
        xalign: 0,
        wrap: true,
        css_classes: ['caption'],
    });
    const box = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 6,
    });
    box.append(area);
    box.append(label);

    let start = 0, now = 0, shown = null;
    const setCaption = name => {
        if (name === shown)
            return;
        shown = name;
        // A space keeps the line's height while nothing is said.
        label.label = captions[name] ?? ' ';
    };
    setCaption('');

    // Runs with the frame clock, so only while the window is shown.
    area.add_tick_callback((_widget, clock) => {
        const seconds = clock.get_frame_time() / 1e6;
        if (!start)
            start = seconds;
        now = (seconds - start) % demo.duration;
        setCaption(frameAt(demo, now).caption);
        area.queue_draw();
        return GLib.SOURCE_CONTINUE;
    });

    const text = (cr, string, size, weight = Pango.Weight.NORMAL) => {
        const layout = area.create_pango_layout(string);
        const font = area.get_pango_context().get_font_description().copy();
        font.set_absolute_size(size * Pango.SCALE);
        font.set_weight(weight);
        layout.set_font_description(font);
        const [, logical] = layout.get_pixel_extents();
        return {layout, width: logical.width, height: logical.height};
    };
    const show = (cr, t, x, y) => {
        cr.moveTo(x, y);
        PangoCairo.show_layout(cr, t.layout);
    };

    area.set_draw_func((_area, cr, width) => {
        const fg = area.get_color();
        const ink = alpha => cr.setSourceRGBA(fg.red, fg.green, fg.blue, alpha);
        const animated = Gtk.Settings.get_default().gtk_enable_animations;
        const frame = frameAt(demo, now);
        const keysWidth = KEY_ORDER.length * KEY + (KEY_ORDER.length - 1) * KEY_GAP;
        const keysX = width - keysWidth - 2;
        const screenWidth = keysX - 24;

        // -- the text field ---------------------------------------------
        roundedRect(cr, 1, 1, screenWidth, 36, 8);
        ink(0.06);
        cr.fillPreserve();
        ink(0.18);
        cr.setLineWidth(1);
        cr.stroke();
        const typed = text(cr, frame.text, 17);
        ink(0.9);
        show(cr, typed, 14, 1 + (36 - typed.height) / 2);
        // The text cursor.
        const cursorX = 14 + typed.width + 2;
        cr.rectangle(cursorX, 9, 1.5, 20);
        cr.setSourceRGB(...ACCENT);
        cr.fill();

        // -- the variants, under the cursor ------------------------------
        if (frame.popup) {
            const chip = 32, pad = 6;
            const n = frame.popup.candidates.length;
            const w = n * chip + (n - 1) * 4 + 2 * pad;
            const x = Math.max(1, Math.min(cursorX - 20, screenWidth - w));
            const y = 44;
            roundedRect(cr, x, y, w, 56, 11);
            cr.setSourceRGBA(...POPUP_BG);
            cr.fillPreserve();
            // Keeps its edge on a dark window.
            cr.setSourceRGBA(1, 1, 1, 0.14);
            cr.setLineWidth(1);
            cr.stroke();
            frame.popup.candidates.forEach((variant, i) => {
                const cx = x + pad + i * (chip + 4);
                if (i === frame.popup.index) {
                    roundedRect(cr, cx, y + pad, chip, 56 - 2 * pad, 7);
                    cr.setSourceRGB(...ACCENT);
                    cr.fill();
                }
                const char = text(cr, variant, 17);
                cr.setSourceRGB(1, 1, 1);
                show(cr, char, cx + (chip - char.width) / 2, y + pad + 2);
                const number = text(cr, String(i + 1), 10);
                cr.setSourceRGBA(1, 1, 1, i === frame.popup.index ? 1 : 0.7);
                show(cr, number, cx + (chip - number.width) / 2, y + 56 - pad - number.height - 2);
            });
        }

        // -- the keys and the fingers -----------------------------------
        const keysY = 16;
        KEY_ORDER.forEach((name, i) => {
            const presses = demo.presses[name];
            const down = presses.some(([d, u]) => now >= d && now < u);
            const x = keysX + i * (KEY + KEY_GAP);
            const y = keysY + (down ? 2 : 0);
            // The step under the key cap, hidden while it is pressed.
            if (!down) {
                roundedRect(cr, x, keysY + 3, KEY, KEY, 8);
                ink(0.16);
                cr.fill();
            }
            roundedRect(cr, x, y, KEY, KEY, 8);
            if (down) {
                cr.setSourceRGBA(...ACCENT, 0.28);
                cr.fillPreserve();
                cr.setSourceRGB(...ACCENT);
            } else {
                ink(presses.length ? 0.08 : 0.03);
                cr.fillPreserve();
                ink(presses.length ? 0.35 : 0.14);
            }
            cr.setLineWidth(1.2);
            cr.stroke();
            const cap = text(cr, KEY_LABELS[name], 17, Pango.Weight.MEDIUM);
            ink(presses.length ? 0.9 : 0.35);
            // In the upper part: the finger covers the lower one.
            show(cr, cap, x + (KEY - cap.width) / 2, y + 2);

            // The finger: comes up onto the key, stays while it is down.
            let reach = 0;
            for (const [d, u] of presses) {
                if (now >= d && now < u)
                    reach = 1;
                else if (now < d)
                    reach = Math.max(reach, smooth(1 - (d - now) / FINGER));
                else
                    reach = Math.max(reach, smooth(1 - (now - u) / FINGER));
            }
            if (!animated)
                reach = down ? 1 : 0;
            if (reach > 0) {
                // A fingertip coming from below the keys: a rounded bar
                // with a nail, its tip on the middle of the key.
                const fx = x + KEY / 2;
                const tip = y + KEY / 2 + 4 + (1 - reach) * 18;
                roundedRect(cr, fx - 12, tip, 24, HEIGHT - tip + 14, 12);
                ink(0.34 * reach);
                cr.fillPreserve();
                ink(0.6 * reach);
                cr.setLineWidth(1.2);
                cr.stroke();
                roundedRect(cr, fx - 7, tip + 4, 14, 11, 5);
                ink(0.22 * reach);
                cr.fill();
                // While the letter is held and the variants are not there
                // yet: the hold delay filling up above the key.
                const [d, u] = presses[0];
                if (name === 'e' && now >= d && now < Math.min(u, popupAt)) {
                    roundedRect(cr, x, keysY - 9, KEY, 4, 2);
                    ink(0.12);
                    cr.fill();
                    roundedRect(cr, x, keysY - 9, Math.max(4, KEY * (now - d) / (popupAt - d)), 4, 2);
                    cr.setSourceRGB(...ACCENT);
                    cr.fill();
                }
            }
        });
        cr.$dispose();
    });
    return box;
}

// The group of the preferences: one way of picking at a time, each with
// its demonstration. `_` is the extension's gettext.
export function buildPickGroup(settings, _) {
    const group = new Adw.PreferencesGroup({
        title: _('How a variant is picked'),
        description: _('Choose one. Each animation shows the keys pressed and what is typed.'),
    });
    const captions = {
        hold: _('Hold the letter: it is typed, then its variants appear.'),
        stays: _('Let go: the variants stay.'),
        number: _('Press a number (or the arrows then Enter, or click).'),
        arrows: _('Keep the letter held and move with the arrows.'),
        released: _('Let go: the highlighted variant is picked.'),
        letgo: _('Let go: the variants stay.'),
        again: _('Press the same letter again: the next variant.'),
        enter: _('Enter picks it.'),
    };
    const checks = new Map();
    let first = null;
    for (const [mode, title, subtitle] of [
        ['stay', _('The variants stay open'),
            _('As on macOS. After letting go, a number, Enter or a click picks.')],
        ['release', _('Pick on release'),
            _('Nothing is highlighted at first. Move with the arrows while holding; letting go picks. Letting go without moving keeps the plain letter.')],
        ['same-key', _('Same letter for the next variant'),
            _('After letting go, the letter itself moves the highlight, one variant at a time; Enter picks.')],
    ]) {
        const check = new Gtk.CheckButton({valign: Gtk.Align.START});
        if (first)
            check.set_group(first);
        else
            first = check;
        checks.set(mode, check);

        const titles = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 2, hexpand: true});
        titles.append(new Gtk.Label({label: title, xalign: 0, css_classes: ['heading']}));
        titles.append(new Gtk.Label({label: subtitle, xalign: 0, wrap: true, css_classes: ['dim-label']}));
        const head = new Gtk.Box({spacing: 12});
        head.append(check);
        head.append(titles);
        const content = new Gtk.Box({
            orientation: Gtk.Orientation.VERTICAL,
            spacing: 14,
            margin_top: 14, margin_bottom: 12, margin_start: 14, margin_end: 14,
        });
        content.append(head);
        content.append(buildDemo(mode, captions));

        const row = new Adw.PreferencesRow({activatable: true, child: content});
        row.update_property([Gtk.AccessibleProperty.LABEL, Gtk.AccessibleProperty.DESCRIPTION],
            [title, subtitle]);
        // The whole card picks the mode, not the small button alone.
        const click = new Gtk.GestureClick();
        click.connect('released', () => check.set_active(true));
        row.add_controller(click);
        row.connect('activate', () => check.set_active(true));
        group.add(row);

        check.connect('toggled', () => {
            if (check.active && settings.get_string('pick-mode') !== mode)
                settings.set_string('pick-mode', mode);
        });
    }
    const sync = () => checks.get(settings.get_string('pick-mode'))?.set_active(true);
    sync();
    const changedId = settings.connect('changed::pick-mode', sync);
    group.connect('destroy', () => settings.disconnect(changedId));
    return group;
}
