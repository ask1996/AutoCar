const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./load");

const ctx = load("utils.js");

test("lerp interpolates between two values", () => {
    assert.equal(ctx.lerp(0, 10, 0), 0);
    assert.equal(ctx.lerp(0, 10, 1), 10);
    assert.equal(ctx.lerp(0, 10, 0.5), 5);
    assert.equal(ctx.lerp(-4, 4, 0.25), -2);
});

test("getIntersection finds the crossing point of two segments", () => {
    const hit = ctx.getIntersection(
        { x: 0, y: 0 }, { x: 10, y: 10 },
        { x: 0, y: 10 }, { x: 10, y: 0 }
    );
    assert.equal(hit.x, 5);
    assert.equal(hit.y, 5);
    assert.equal(hit.offset, 0.5);
});

test("getIntersection returns null for parallel segments", () => {
    const hit = ctx.getIntersection(
        { x: 0, y: 0 }, { x: 10, y: 0 },
        { x: 0, y: 5 }, { x: 10, y: 5 }
    );
    assert.equal(hit, null);
});

test("getIntersection returns null when segments would only meet if extended", () => {
    const hit = ctx.getIntersection(
        { x: 0, y: 0 }, { x: 1, y: 1 },
        { x: 0, y: 10 }, { x: 10, y: 0 }
    );
    assert.equal(hit, null);
});

test("polysIntersect detects overlapping and separate polygons", () => {
    const square = (x, y) => [
        { x, y }, { x: x + 2, y }, { x: x + 2, y: y + 2 }, { x, y: y + 2 },
    ];
    assert.equal(ctx.polysIntersect(square(0, 0), square(1, 1)), true);
    assert.equal(ctx.polysIntersect(square(0, 0), square(5, 5)), false);
});

test("getRGBA maps positive values to yellow and negative to blue", () => {
    assert.equal(ctx.getRGBA(1), "rgba(255,255,0,1)");
    assert.equal(ctx.getRGBA(-0.5), "rgba(0,0,255,0.5)");
});
