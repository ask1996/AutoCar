const test = require("node:test");
const assert = require("node:assert/strict");
const { load, lookup } = require("./load");

const ctx = load("src/core/math.js", "src/core/bounds.js", "src/core/intersection.js", "src/core/color.js", "src/core/network.js", "src/core/sensor.js", "src/core/controls.js", "src/core/car.js");
const Car = lookup(ctx, "Car");

// Borders far away from the car so nothing collides unless a test wants it.
const farBorders = [
    [{ x: -1000, y: -1e6 }, { x: -1000, y: 1e6 }],
    [{ x: 1000, y: -1e6 }, { x: 1000, y: 1e6 }],
];

function run(car, frames, borders = farBorders, traffic = []) {
    for (let i = 0; i < frames; i++) car.update(borders, traffic);
}

test("a dummy car drives forward and never exceeds its max speed", () => {
    const car = new Car(0, 0, 30, 50, "Dummy", 2);
    run(car, 100);
    assert.ok(car.speed <= 2);
    assert.ok(car.y < 0, "car should have moved up the road");
    assert.equal(car.x, 0, "car should not drift sideways");
});

test("reverse speed is capped at half the max speed", () => {
    const car = new Car(0, 0, 30, 50, "Dummy", 4);
    car.controls.forward = false;
    car.controls.reverse = true;
    run(car, 100);
    assert.ok(car.speed >= -2);
    assert.ok(car.speed < 0);
});

test("friction brings a coasting car to a stop", () => {
    const car = new Car(0, 0, 30, 50, "Dummy", 3);
    run(car, 30);
    car.controls.forward = false;
    run(car, 200);
    assert.equal(car.speed, 0);
});

test("steering only turns the car while it is moving", () => {
    const car = new Car(0, 0, 30, 50, "Dummy", 3);
    car.controls.forward = false;
    car.controls.left = true;
    run(car, 10);
    assert.equal(car.angle, 0);

    car.controls.forward = true;
    run(car, 10);
    assert.ok(car.angle > 0);
});

test("a car hitting the road border is damaged and stops moving", () => {
    const car = new Car(0, 0, 30, 50, "Dummy", 3);
    const wall = [[{ x: -100, y: -5 }, { x: 100, y: -5 }]];
    run(car, 50, wall);
    assert.equal(car.damaged, true);
    const y = car.y;
    run(car, 10, wall);
    assert.equal(car.y, y);
});

test("only AI cars get a sensor and a brain", () => {
    assert.equal(new Car(0, 0, 30, 50, "Dummy").sensor, undefined);
    const ai = new Car(0, 0, 30, 50, "AI");
    assert.ok(ai.sensor);
    assert.equal(ai.brain.levels.length, 2);
    assert.equal(ai.useBrain, true);
});

test("polygon corners match the car's size and position", () => {
    const car = new Car(50, 80, 30, 50, "Dummy", 0);
    car.controls.forward = false;
    run(car, 1);
    const xs = car.polygon.map(p => p.x);
    const ys = car.polygon.map(p => p.y);
    const close = (a, b) => Math.abs(a - b) < 1e-9;
    assert.equal(car.polygon.length, 4);
    assert.ok(close(Math.min(...xs), 35) && close(Math.max(...xs), 65));
    assert.ok(close(Math.min(...ys), 55) && close(Math.max(...ys), 105));
});

test("polygon rotates with the car", () => {
    const car = new Car(0, 0, 30, 50, "Dummy", 0);
    car.controls.forward = false;
    car.angle = Math.PI / 2;
    run(car, 1);
    const xs = car.polygon.map(p => p.x);
    const ys = car.polygon.map(p => p.y);
    // Turned 90 degrees, the 50px length now lies along x.
    assert.ok(Math.abs(Math.max(...xs) - Math.min(...xs) - 50) < 1e-9);
    assert.ok(Math.abs(Math.max(...ys) - Math.min(...ys) - 30) < 1e-9);
});

// Sets every weight and bias of a brain so that each output is fixed:
// with all weights 0 the weighted sum is 0, and an output fires when
// 0 > bias, so a bias of -1 means "on" and 1 means "off".
function hardwire(brain, outputsOn) {
    for (const level of brain.levels) {
        level.weights = level.weights.map(row => row.map(() => 0));
        level.biases = level.biases.map(() => -1);
    }
    const last = brain.levels[brain.levels.length - 1];
    last.biases = outputsOn.map(on => (on ? -1 : 1));
}

test("an AI car follows its brain's outputs", () => {
    const car = new Car(0, 0, 30, 50, "AI", 3);
    hardwire(car.brain, [true, true, false, false]); // forward + left
    run(car, 20);
    assert.equal(car.controls.forward, 1);
    assert.equal(car.controls.left, 1);
    assert.equal(car.controls.right, 0);
    assert.ok(car.y < 0, "moved forward");
    assert.ok(car.angle > 0, "turned left");
});

test("an AI car whose brain outputs nothing stays put", () => {
    const car = new Car(0, 0, 30, 50, "AI", 3);
    hardwire(car.brain, [false, false, false, false]);
    run(car, 20);
    assert.equal(car.y, 0);
    assert.equal(car.speed, 0);
});

test("a parked car stalls after the frame limit and is retired", () => {
    const car = new Car(0, 0, 30, 50, "Dummy", 3);
    car.controls.forward = false;
    run(car, 99);
    assert.equal(car.checkStall(100), false);
    run(car, 1);
    assert.equal(car.checkStall(100), true);
    assert.equal(car.damaged, true);
    assert.equal(car.stalled, true);
    assert.equal(car.checkStall(100), false, "only retired once");
});

test("a car driving forward never stalls", () => {
    const car = new Car(0, 0, 30, 50, "Dummy", 3);
    run(car, 500);
    assert.equal(car.checkStall(100), false);
    assert.equal(car.framesSinceProgress, 0);
});

test("reversing is not progress", () => {
    const car = new Car(0, 0, 30, 50, "Dummy", 3);
    run(car, 20);
    car.controls.forward = false;
    car.controls.reverse = true;
    run(car, 60);
    assert.ok(car.framesSinceProgress > 30);
});

test("crashed cars are not reported as stalled", () => {
    const car = new Car(0, 0, 30, 50, "Dummy", 3);
    const wall = [[{ x: -100, y: -5 }, { x: 100, y: -5 }]];
    run(car, 300, wall);
    assert.equal(car.damaged, true);
    assert.equal(car.checkStall(10), false);
    assert.equal(car.stalled, false);
});

test("cars keep an up-to-date bounding box", () => {
    const car = new Car(0, 0, 30, 50, "Dummy", 3);
    run(car, 10);
    const b = car.bounds;
    for (const p of car.polygon) {
        assert.ok(p.x >= b.minX && p.x <= b.maxX && p.y >= b.minY && p.y <= b.maxY);
    }
});

test("collisions with traffic are still detected with the bounding-box check", () => {
    const car = new Car(0, 0, 30, 50, "Dummy", 3);
    const blocker = new Car(0, -60, 30, 50, "Dummy", 0);
    blocker.controls.forward = false;
    blocker.update(farBorders, []);
    run(car, 60, farBorders, [blocker]);
    assert.equal(car.damaged, true);
    assert.equal(car.stalled, false);
});

test("a new car has an outline before its first update", () => {
    const car = new Car(10, 20, 30, 50, "AI");
    assert.equal(car.polygon.length, 4);
    assert.ok(car.bounds.minX < 10 && car.bounds.maxX > 10);
});

test("retire takes a car out and records why", () => {
    const car = new Car(0, 0, 30, 50, "Dummy", 3);
    car.retire("timeout");
    assert.equal(car.damaged, true);
    assert.equal(car.retiredBy, "timeout");
    assert.equal(car.stalled, false);
    const y = car.y;
    run(car, 10);
    assert.equal(car.y, y, "retired cars stop");
});

test("stalled cars are retired with reason stalled", () => {
    const car = new Car(0, 0, 30, 50, "Dummy", 3);
    car.controls.forward = false;
    run(car, 5);
    car.checkStall(5);
    assert.equal(car.retiredBy, "stalled");
    assert.equal(car.stalled, true);
});

test("a car that is out stops sensing and running its network", () => {
    const car = new Car(0, 0, 30, 50, "AI", 3);
    run(car, 2);
    let sensed = 0;
    const original = car.sensor.update.bind(car.sensor);
    car.sensor.update = (...args) => { sensed++; return original(...args); };
    run(car, 3);
    assert.equal(sensed, 3);
    car.retire("timeout");
    run(car, 5);
    assert.equal(sensed, 3, "no sensing after retiring");
});
