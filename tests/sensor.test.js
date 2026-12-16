const test = require("node:test");
const assert = require("node:assert/strict");
const { load, lookup } = require("./load");

const Sensor = lookup(load("src/core/math.js", "src/core/bounds.js", "src/core/intersection.js", "src/core/color.js", "src/core/sensor.js"), "Sensor");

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

// Reference implementation without any culling: nearest hit over every
// border and every traffic edge.
function bruteForceReading(utils, ray, borders, traffic) {
    const segments = [...borders];
    for (const t of traffic) {
        const p = t.polygon;
        for (let j = 0; j < p.length; j++) segments.push([p[j], p[(j + 1) % p.length]]);
    }
    let best = null;
    for (const [a, b] of segments) {
        const hit = utils.getIntersection(ray[0], ray[1], a, b);
        if (hit && (!best || hit.offset < best.offset)) best = hit;
    }
    return best;
}

test("culling far traffic never changes a reading", () => {
    const sctx = load("src/core/random.js", "src/core/math.js", "src/core/bounds.js", "src/core/intersection.js", "src/core/color.js", "src/core/sensor.js");
    const SensorClass = lookup(sctx, "Sensor");
    const rng = sctx.createRng("sensor-cull");
    for (let trial = 0; trial < 200; trial++) {
        const carPos = { x: rng() * 200, y: rng() * 400 - 200, angle: rng() * 2 - 1 };
        const traffic = [];
        for (let k = 0; k < 15; k++) {
            const x = rng() * 600 - 200, y = rng() * 800 - 400;
            traffic.push({ polygon: [
                { x, y }, { x: x + 30, y }, { x: x + 30, y: y + 50 }, { x, y: y + 50 },
            ] });
        }
        const borders = [[{ x: 0, y: -1e6 }, { x: 0, y: 1e6 }]];
        const sensor = new SensorClass(carPos);
        sensor.update(borders, traffic);
        sensor.rays.forEach((ray, i) => {
            const expected = bruteForceReading(sctx, ray, borders, traffic);
            const got = sensor.readings[i];
            assert.equal(got === null, expected === null, "trial " + trial + " ray " + i);
            if (got) assert.ok(Math.abs(got.offset - expected.offset) < 1e-12);
        });
    }
});

// A stand-in 2D context that records the lines drawn.
function recordingCtx() {
    const lines = [];
    return {
        lines,
        beginPath() {},
        moveTo(x, y) { this.from = { x, y }; },
        lineTo(x, y) { lines.push([this.from, { x, y }]); },
        stroke() {},
    };
}

test("a sensor that has not cast its rays yet draws nothing instead of throwing", () => {
    // Auto-evolve can restart the cars on the last step of a frame, so a
    // brand-new car is drawn before its first update.
    const sensor = new Sensor(car);
    const ctx = recordingCtx();
    assert.doesNotThrow(() => sensor.draw(ctx));
    assert.equal(ctx.lines.length, 0);
});

test("after an update every ray is drawn as a lit and a dark segment", () => {
    const sensor = new Sensor(car);
    sensor.update([], []);
    const ctx = recordingCtx();
    sensor.draw(ctx);
    assert.equal(ctx.lines.length, sensor.rayCount * 2);
});
