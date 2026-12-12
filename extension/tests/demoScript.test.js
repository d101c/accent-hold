// Run: gjs -m extension/tests/demoScript.test.js
import System from 'system';
import {MODES, KEY_ORDER, play, frameAt} from '../demoScript.js';

let failures = 0;
function test(name, fn) {
    try {
        fn();
        print(`PASS ${name}`);
    } catch (e) {
        failures++;
        print(`FAIL ${name}: ${e.message}`);
    }
}
function check(cond, msg) {
    if (!cond)
        throw new Error(msg);
}

for (const mode of MODES) {
    test(`${mode}: the letter is typed at once, then replaced by the second variant`, () => {
        const demo = play(mode);
        check(demo.frames[0].text === 'tr', 'starts with tr');
        check(demo.frames[1].text === 'tre', 'the letter reaches the application on press');
        const last = demo.frames.at(-1);
        check(last.text === 'trè', `ends with ${last.text}`);
        check(last.popup === null, 'variants closed at the end');
    });

    test(`${mode}: every press has its release and the loop rests on the result`, () => {
        const demo = play(mode);
        for (const key of KEY_ORDER) {
            for (const [down, up] of demo.presses[key])
                check(up > down && up !== Infinity, `${key} released`);
        }
        check(demo.duration > demo.frames.at(-1).at + 1, 'time to read the result');
        check(frameAt(demo, demo.duration).text === 'trè', 'result shown until the end');
    });
}

test('stay: the variants open with the first one highlighted and stay after the release', () => {
    const demo = play('stay');
    const shown = demo.frames.find(f => f.popup);
    check(shown.popup.index === 0, 'first highlighted');
    const afterRelease = demo.frames.find(f => f.caption === 'stays');
    check(afterRelease.popup !== null && afterRelease.text === 'tre', 'still shown, nothing picked');
});

test('release: nothing highlighted at first, the arrows move, letting go picks', () => {
    const demo = play('release');
    check(demo.frames.find(f => f.popup).popup.index === -1, 'nothing highlighted');
    const released = demo.frames.find(f => f.caption === 'released');
    check(released.text === 'trè' && released.popup === null, 'picked on release');
});

test('same-key: the letter again moves the highlight without typing, Enter picks', () => {
    const demo = play('same-key');
    const again = demo.frames.find(f => f.caption === 'again');
    check(again.text === 'tre', 'no second e in the text');
    check(again.popup.index === 1, 'second variant highlighted');
    check(demo.frames.find(f => f.caption === 'enter').text === 'trè', 'picked by Enter');
});

if (failures)
    System.exit(1);
