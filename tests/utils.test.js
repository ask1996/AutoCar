const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./load");

const ctx = load("src/core/math.js", "src/core/bounds.js", "src/core/intersection.js", "src/core/color.js");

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

test("getIntersection counts segments that touch at an endpoint", () => {
    const hit = ctx.getIntersection(
        { x: 0, y: 0 }, { x: 10, y: 0 },
        { x: 10, y: -5 }, { x: 10, y: 5 }
    );
    assert.equal(hit.x, 10);
    assert.equal(hit.y, 0);
    assert.equal(hit.offset, 1);
});

test("getIntersection offset is measured along the first segment", () => {
    const hit = ctx.getIntersection(
        { x: 0, y: 0 }, { x: 0, y: -100 },
        { x: -5, y: -25 }, { x: 5, y: -25 }
    );
    assert.equal(hit.offset, 0.25);
});

test("polysIntersect works with an open polyline such as a road border", () => {
    const border = [{ x: 5, y: -100 }, { x: 5, y: 100 }];
    const box = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }];
    assert.equal(ctx.polysIntersect(box, border), true);
});

test("polysIntersect only checks edges, so a polygon fully inside another is not a hit", () => {
    // Documents current behaviour: cars never fit inside each other, so the
    // game only needs edge crossings.
    const outer = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }];
    const inner = [{ x: 4, y: 4 }, { x: 6, y: 4 }, { x: 6, y: 6 }, { x: 4, y: 6 }];
    assert.equal(ctx.polysIntersect(outer, inner), false);
});

test("polygonBounds returns the enclosing box", () => {
    const b = ctx.polygonBounds([{ x: 3, y: -1 }, { x: -2, y: 4 }, { x: 0, y: 0 }]);
    assert.deepEqual({ ...b }, { minX: -2, maxX: 3, minY: -1, maxY: 4 });
});

test("boundsOverlap detects overlap, touching and separation", () => {
    const box = (minX, minY, size) => ({ minX, minY, maxX: minX + size, maxY: minY + size });
    assert.equal(ctx.boundsOverlap(box(0, 0, 2), box(1, 1, 2)), true);
    assert.equal(ctx.boundsOverlap(box(0, 0, 2), box(2, 0, 2)), true, "touching edges");
    assert.equal(ctx.boundsOverlap(box(0, 0, 2), box(3, 0, 2)), false);
    assert.equal(ctx.boundsOverlap(box(0, 0, 2), box(0, 5, 2)), false);
});
