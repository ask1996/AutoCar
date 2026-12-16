const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./load");

const ctx = load("src/app/geometry.js");
const { polygonAt, pointInPolygon, drawPolygon } = ctx;

const close = (a, b) => Math.abs(a - b) < 1e-9;

test("polygonAt at angle 0 is an axis-aligned box centred on the point", () => {
    const poly = polygonAt(100, 200, 0, 30, 50);
    assert.equal(poly.length, 4);
    const xs = poly.map(p => p.x), ys = poly.map(p => p.y);
    assert.ok(close(Math.min(...xs), 85) && close(Math.max(...xs), 115));
    assert.ok(close(Math.min(...ys), 175) && close(Math.max(...ys), 225));
});

test("polygonAt rotated a quarter turn swaps width and height", () => {
    const poly = polygonAt(0, 0, Math.PI / 2, 30, 50);
    const xs = poly.map(p => p.x), ys = poly.map(p => p.y);
    assert.ok(close(Math.max(...xs) - Math.min(...xs), 50));
    assert.ok(close(Math.max(...ys) - Math.min(...ys), 30));
});

test("pointInPolygon finds points inside and outside a car outline", () => {
    const poly = polygonAt(0, 0, 0, 30, 50);
    assert.equal(pointInPolygon({ x: 0, y: 0 }, poly), true);
    assert.equal(pointInPolygon({ x: 14, y: 24 }, poly), true);
    assert.equal(pointInPolygon({ x: 16, y: 0 }, poly), false);
    assert.equal(pointInPolygon({ x: 0, y: -26 }, poly), false);
});

test("pointInPolygon follows the rotation of the outline", () => {
    const poly = polygonAt(0, 0, Math.PI / 2, 30, 50);
    assert.equal(pointInPolygon({ x: 20, y: 0 }, poly), true);
    assert.equal(pointInPolygon({ x: 0, y: 20 }, poly), false);
});

test("drawPolygon traces every point once and fills", () => {
    const calls = [];
    const fakeCtx = {
        beginPath: () => calls.push("begin"),
        moveTo: (x, y) => calls.push(["move", x, y]),
        lineTo: (x, y) => calls.push(["line", x, y]),
        fill: () => calls.push("fill"),
    };
    drawPolygon(fakeCtx, [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }]);
    assert.deepEqual(calls, ["begin", ["move", 0, 0], ["line", 1, 0], ["line", 1, 1], "fill"]);
});
