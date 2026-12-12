// The little demonstrations of the preferences: for each way of picking a
// variant, a list of key presses played through the real HoldMachine, so
// what the animation shows is what the extension does. No GTK or Shell
// import here: tested with plain gjs.
import {HoldMachine, makeKey} from './holdMachine.js';

export const MODES = ['stay', 'release', 'same-key'];

const TABLE = {e: ['é', 'è', 'ê', 'ë']};
// What is already in the text field when the demonstration starts.
const BEFORE = 'tr';

const KEYS = {
    e: makeKey({keyval: 0x65, keycode: 18, char: 'e'}),
    right: makeKey({keyval: 0xff53, keycode: 106, name: 'Right'}),
    two: makeKey({keyval: 0x32, keycode: 3, char: '2'}),
    enter: makeKey({keyval: 0xff0d, keycode: 28, name: 'Return'}),
};
// Left to right, as drawn.
export const KEY_ORDER = ['e', 'right', 'two', 'enter'];

// Each step, in seconds from the start: a key going down or up, or the hold
// delay running out; `caption` names the sentence shown from then on.
const SCRIPTS = {
    'stay': [
        {at: 0.7, down: 'e', caption: 'hold'},
        {at: 1.5, hold: true},
        {at: 2.6, up: 'e', caption: 'stays'},
        {at: 3.9, down: 'two', caption: 'number'},
        {at: 4.2, up: 'two'},
    ],
    'release': [
        {at: 0.7, down: 'e', caption: 'hold'},
        {at: 1.5, hold: true},
        {at: 2.5, down: 'right', caption: 'arrows'},
        {at: 2.75, up: 'right'},
        {at: 3.3, down: 'right'},
        {at: 3.55, up: 'right'},
        {at: 4.5, up: 'e', caption: 'released'},
    ],
    'same-key': [
        {at: 0.7, down: 'e', caption: 'hold'},
        {at: 1.5, hold: true},
        {at: 2.5, up: 'e', caption: 'letgo'},
        {at: 3.4, down: 'e', caption: 'again'},
        {at: 3.65, up: 'e'},
        {at: 4.7, down: 'enter', caption: 'enter'},
        {at: 4.95, up: 'enter'},
    ],
};
// Time the result stays on screen before the loop starts again.
const REST = 2.2;

// Plays a mode and returns {duration, presses, frames}. A frame is the state
// from its `at` on: {at, caption, text, popup} with popup null or
// {candidates, index}. `presses` lists, per key, the [down, up] times.
export function play(mode) {
    const machine = new HoldMachine(() => TABLE,
        () => mode === 'release', () => mode === 'same-key');
    let text = BEFORE, popup = null, caption = '';
    const presses = Object.fromEntries(KEY_ORDER.map(k => [k, []]));
    const frames = [{at: 0, caption, text, popup}];

    const run = actions => {
        for (const [kind, ...args] of actions) {
            if (kind === 'show')
                popup = {candidates: args[0], index: args[1]};
            else if (kind === 'move')
                popup = {...popup, index: args[0]};
            else if (kind === 'hide')
                popup = null;
            else if (kind === 'replace')
                text = text.slice(0, text.length - args[0].length) + args[1];
        }
    };

    for (const step of SCRIPTS[mode]) {
        if (step.hold) {
            run(machine.holdElapsed());
        } else if (step.down) {
            const key = KEYS[step.down];
            const result = machine.key(key);
            // A key the extension lets through reaches the application.
            if (!result.consumed && key.char)
                text += key.char;
            run(result.actions);
            presses[step.down].push([step.at, Infinity]);
        } else {
            run(machine.key({...KEYS[step.up], release: true}).actions);
            presses[step.up].at(-1)[1] = step.at;
        }
        if (step.caption)
            caption = step.caption;
        frames.push({at: step.at, caption, text, popup});
    }
    return {duration: frames.at(-1).at + REST, presses, frames};
}

export function frameAt(demo, time) {
    let frame = demo.frames[0];
    for (const f of demo.frames) {
        if (f.at <= time)
            frame = f;
    }
    return frame;
}
