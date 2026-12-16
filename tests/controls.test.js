const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

// A fake document that records listeners so tests can fire key events.
function fakeDocument() {
    const listeners = {};
    return {
        addEventListener(type, fn) {
            (listeners[type] = listeners[type] || []).push(fn);
        },
        fire(type, key) {
            for (const fn of listeners[type] || []) fn({ key });
        },
        listeners,
    };
}

function loadControls(document) {
    const context = vm.createContext({ document });
    const code = fs.readFileSync(path.join(__dirname, "..", "src/core/controls.js"), "utf8");
    vm.runInContext(code, context);
    return vm.runInContext("Controls", context);
}

test("Dummy controls always drive forward", () => {
    const Controls = loadControls(fakeDocument());
    const c = new Controls("Dummy");
    assert.equal(c.forward, true);
    assert.equal(c.left || c.right || c.reverse, false);
});

test("AI controls start idle and do not listen to the keyboard", () => {
    const doc = fakeDocument();
    const Controls = loadControls(doc);
    const c = new Controls("AI");
    assert.equal(c.forward || c.left || c.right || c.reverse, false);
    assert.deepEqual(Object.keys(doc.listeners), []);
});

test("Keys controls follow arrow key presses and releases", () => {
    const doc = fakeDocument();
    const Controls = loadControls(doc);
    const c = new Controls("Keys");

    const map = { ArrowUp: "forward", ArrowDown: "reverse", ArrowLeft: "left", ArrowRight: "right" };
    for (const [key, field] of Object.entries(map)) {
        doc.fire("keydown", key);
        assert.equal(c[field], true, key + " down");
        doc.fire("keyup", key);
        assert.equal(c[field], false, key + " up");
    }
});

test("other keys do not change the controls", () => {
    const doc = fakeDocument();
    const Controls = loadControls(doc);
    const c = new Controls("Keys");
    doc.fire("keydown", "a");
    doc.fire("keydown", " ");
    assert.equal(c.forward || c.left || c.right || c.reverse, false);
});

test("two Keys cars both receive keyboard input", () => {
    const doc = fakeDocument();
    const Controls = loadControls(doc);
    const a = new Controls("Keys");
    const b = new Controls("Keys");
    doc.fire("keydown", "ArrowUp");
    assert.equal(a.forward, true);
    assert.equal(b.forward, true);
});
