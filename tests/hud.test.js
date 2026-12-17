const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./load");

const { generationEndLabel } = load("src/app/hud.js");

const ended = (crashed, stalled, timeout) => generationEndLabel({ crashed, stalled, timeout });

test("a generation where every car crashed says so", () => {
    assert.equal(ended(40, 0, 0), "All crashed");
});

test("a generation where every car stalled says so", () => {
    assert.equal(ended(0, 40, 0), "All stalled");
});

test("any car reaching the time limit means time ran out", () => {
    assert.equal(ended(30, 5, 5), "Time's up");
    assert.equal(ended(0, 0, 40), "Time's up");
});

test("a mix of crashes and stalls is reported as all out", () => {
    assert.equal(ended(20, 20, 0), "All out");
});
