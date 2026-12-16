const test = require("node:test");
const assert = require("node:assert/strict");
const { load, lookup } = require("./load");

const Road = lookup(load("src/core/math.js", "src/core/bounds.js", "src/core/intersection.js", "src/core/color.js", "src/core/road.js"), "Road");

test("road edges are centred on x", () => {
    const road = new Road(100, 180);
    assert.equal(road.left, 10);
    assert.equal(road.right, 190);
});

test("lane centres are evenly spaced across the road", () => {
    const road = new Road(100, 180, 3);
    assert.equal(road.getLaneCenter(0), 40);
    assert.equal(road.getLaneCenter(1), 100);
    assert.equal(road.getLaneCenter(2), 160);
});

test("out-of-range lane indexes are clamped to the outer lanes", () => {
    const road = new Road(100, 180, 3);
    assert.equal(road.getLaneCenter(7), road.getLaneCenter(2));
    assert.equal(road.getLaneCenter(-2), road.getLaneCenter(0));
});

test("road has a left and a right border", () => {
    const road = new Road(100, 180);
    assert.equal(road.borders.length, 2);
    assert.equal(road.borders[0][0].x, road.left);
    assert.equal(road.borders[1][0].x, road.right);
});
