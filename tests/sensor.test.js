const test = require("node:test");
const assert = require("node:assert/strict");
const { load, lookup } = require("./load");

const Sensor = lookup(load("utils.js", "sensor.js"), "Sensor");

// A minimal stand-in for a car: the sensor only reads x, y and angle.
const car = { x: 0, y: 0, angle: 0 };

test("casts rayCount rays of rayLength, spread evenly in front of the car", () => {
    const sensor = new Sensor(car);
    sensor.update([], []);
    assert.equal(sensor.rays.length, sensor.rayCount);
    for (const [start, end] of sensor.rays) {
        assert.deepEqual({ ...start }, { x: 0, y: 0 });
        const length = Math.hypot(end.x - start.x, end.y - start.y);
        assert.ok(Math.abs(length - sensor.rayLength) < 1e-9);
    }
    const middle = sensor.rays[Math.floor(sensor.rayCount / 2)][1];
    assert.ok(Math.abs(middle.x) < 1e-9, "middle ray points straight ahead");
    assert.ok(middle.y < 0);
});

test("readings are null when nothing is in range", () => {
    const sensor = new Sensor(car);
    sensor.update([], []);
    assert.deepEqual(Array.from(sensor.readings), new Array(sensor.rayCount).fill(null));
});

test("a wall straight ahead is read at the right distance", () => {
    const sensor = new Sensor(car);
    const wall = [[{ x: -500, y: -75 }, { x: 500, y: -75 }]];
    sensor.update(wall, []);
    const middle = sensor.readings[Math.floor(sensor.rayCount / 2)];
    assert.ok(Math.abs(middle.y - -75) < 1e-9);
    assert.ok(Math.abs(middle.offset - 0.5) < 1e-9);
});

test("the nearest obstacle wins when a ray crosses several", () => {
    const sensor = new Sensor(car);
    const walls = [
        [{ x: -500, y: -120 }, { x: 500, y: -120 }],
        [{ x: -500, y: -30 }, { x: 500, y: -30 }],
    ];
    sensor.update(walls, []);
    const middle = sensor.readings[Math.floor(sensor.rayCount / 2)];
    assert.ok(Math.abs(middle.offset - 0.2) < 1e-9);
});

test("traffic polygons are detected too", () => {
    const sensor = new Sensor(car);
    const box = [
        { x: -10, y: -60 }, { x: 10, y: -60 },
        { x: 10, y: -40 }, { x: -10, y: -40 },
    ];
    sensor.update([], [{ polygon: box }]);
    const middle = sensor.readings[Math.floor(sensor.rayCount / 2)];
    assert.ok(Math.abs(middle.y - -40) < 1e-9);
});
