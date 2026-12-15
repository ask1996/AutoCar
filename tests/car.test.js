const test = require("node:test");
const assert = require("node:assert/strict");
const { load, lookup } = require("./load");

const ctx = load("utils.js", "network.js", "sensor.js", "controls.js", "car.js");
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
