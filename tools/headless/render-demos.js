// Renders the "How a variant is picked" group of the preferences, as the
// preferences build it, to PNG frames at a fixed rate (for a GIF or to
// look at it without the Shell's preferences process). Needs a display.
//   gjs -m tools/headless/render-demos.js <out dir> [seconds] [fps] [dark]
import Adw from 'gi://Adw?version=1';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk?version=4.0';
import Gettext from 'gettext';
import {buildPickGroup} from '../../extension/demo.js';

const [out, seconds = '7.5', fps = '20', scheme = 'light'] = ARGV;
const ext = GLib.build_filenamev([GLib.path_get_dirname(import.meta.url.slice(7)), '..', '..', 'extension']);
Gettext.bindtextdomain('accent-hold', `${ext}/locale`);
const _ = Gettext.domain('accent-hold').gettext;

// The demonstrations follow the frame clock: hand them our own time.
const ticks = [];
let fake = 1;
Gtk.Widget.prototype.add_tick_callback = function (callback) {
    ticks.push(() => callback(this, {get_frame_time: () => fake * 1e6}));
    return 0;
};

const app = new Adw.Application({application_id: 'io.github.d101c.AccentHoldDemos'});
app.connect('activate', () => {
    Adw.StyleManager.get_default().color_scheme =
        scheme === 'dark' ? Adw.ColorScheme.FORCE_DARK : Adw.ColorScheme.FORCE_LIGHT;
    const source = Gio.SettingsSchemaSource.new_from_directory(`${ext}/schemas`, null, false);
    const settings = new Gio.Settings({
        settings_schema: source.lookup('org.gnome.shell.extensions.accent-hold', false),
        backend: Gio.memory_settings_backend_new(),
    });
    const group = buildPickGroup(settings, _);
    const clamp = new Adw.Clamp({
        child: group, maximum_size: 560,
        margin_top: 20, margin_bottom: 20, margin_start: 20, margin_end: 20,
    });
    const win = new Adw.ApplicationWindow({application: app, content: clamp, default_width: 620});
    win.present();

    const total = Math.round(Number(seconds) * Number(fps));
    let n = 0;
    GLib.timeout_add(GLib.PRIORITY_LOW, 60, () => {
        if (n > 0) {
            // The whole window's content, drawn by GTK itself.
            const paintable = new Gtk.WidgetPaintable({widget: win});
            const snapshot = new Gtk.Snapshot();
            paintable.snapshot(snapshot, win.get_width(), win.get_height());
            const texture = win.get_renderer().render_texture(snapshot.to_node(), null);
            texture.save_to_png(`${out}/f${String(n).padStart(3, '0')}.png`);
        }
        if (n === total) {
            app.quit();
            return GLib.SOURCE_REMOVE;
        }
        fake = 1 + n / Number(fps);
        ticks.forEach(tick => tick());
        n++;
        return GLib.SOURCE_CONTINUE;
    });
});
app.run([]);
