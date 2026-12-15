const test = require("node:test");
const assert = require("node:assert/strict");
const { load, lookup } = require("./load");

const ctx = load(
    "random.js", "utils.js", "network.js", "sensor.js",
    "controls.js", "car.js", "road.js", "traffic.js"
);
const TrafficGenerator = lookup(ctx, "TrafficGenerator");
const Road = lookup(ctx, "Road");

const road = new Road(100, 180, 3);

function make(seed, extra = {}) {
    return new TrafficGenerator({ road, rng: ctx.createRng(seed), ...extra });
}

function rowsOf(cars) {
    const rows = new Map();
    for (const car of cars) {
        if (!rows.has(car.row)) rows.set(car.row, []);
        rows.get(car.row).push(car);
    }
    return [...rows.values()];
}

test("pickBlockedLanes blocks 1..maxBlocked distinct lanes", () => {
    const rng = ctx.createRng("lanes");
    const counts = new Set();
    for (let i = 0; i < 300; i++) {
        const lanes = Array.from(TrafficGenerator.pickBlockedLanes(3, 2, rng));
        counts.add(lanes.length);
        assert.ok(lanes.length >= 1 && lanes.length <= 2);
        assert.equal(new Set(lanes).size, lanes.length, "distinct");
        assert.deepEqual(lanes, [...lanes].sort((a, b) => a - b), "sorted");
        for (const lane of lanes) assert.ok(lane >= 0 && lane < 3);
    }
    assert.deepEqual([...counts].sort(), [1, 2]);
});

test("every row leaves at least one free lane", () => {
    const gen = make("free");
    gen.update(-20000);
    assert.ok(gen.rows > 50);
    for (const row of rowsOf(gen.cars)) {
        assert.ok(row.length < road.laneCount, "row " + row[0].row);
    }
});

test("traffic is spawned up to spawnAhead in front of the leader", () => {
    const gen = make("ahead", { spawnAhead: 1000 });
    gen.update(0);
    const furthest = Math.min(...gen.cars.map(c => c.y));
    assert.ok(furthest <= -1000 + gen.maxGap);
    assert.ok(gen.nextRowY() <= -1000);
});

test("row gaps stay within minGap..maxGap", () => {
    const gen = make("gaps", { minGap: 200, maxGap: 260 });
    gen.update(-10000);
    const ys = rowsOf(gen.cars).map(row => row[0].y);
    for (let i = 1; i < ys.length; i++) {
        const gap = ys[i - 1] - ys[i];
        assert.ok(gap >= 200 && gap <= 260, "gap " + gap);
    }
});

test("the same seed builds the same course", () => {
    const layout = seed => {
        const gen = make(seed);
        gen.update(-5000);
        return gen.cars.map(c => [c.lane, Math.round(c.y)]);
    };
    assert.deepEqual(layout("same"), layout("same"));
    assert.notDeepEqual(layout("same"), layout("other"));
});

test("cars far behind the rearmost AI car are removed", () => {
    const gen = make("despawn", { despawnBehind: 300 });
    gen.update(0);
    const nearStart = gen.cars.filter(c => c.y > -1000).length;
    assert.ok(nearStart > 0);
    gen.update(-6000, -5000);
    assert.ok(gen.cars.length > 0);
    for (const car of gen.cars) assert.ok(car.y <= -5000 + 300);
    assert.equal(gen.cars.filter(c => c.y > -1000).length, 0, "old rows removed");
});

test("spacing to the last row is measured from where that row is now", () => {
    const gen = make("moving", { minGap: 200, maxGap: 200 });
    gen.update(0);
    const lastY = gen.lastRowCar.y;
    gen.lastRowCar.y -= 50; // the row drove forward
    assert.equal(gen.nextRowY(), lastY - 50 - 200);
});

test("spawned cars start at cruising speed in their lane", () => {
    const gen = make("speed", { speed: 2 });
    gen.update(0);
    for (const car of gen.cars) {
        assert.equal(car.speed, 2);
        assert.equal(car.x, road.getLaneCenter(car.lane));
    }
});

test("invalid options are rejected", () => {
    assert.throws(() => make("x", { maxBlocked: 3 }), /free lane/);
    assert.throws(() => make("x", { maxBlocked: 0 }), /free lane/);
    assert.throws(() => make("x", { minGap: 10 }), /at least one car long/);
    assert.throws(() => make("x", { minGap: 300, maxGap: 200 }), /minGap <= maxGap/);
});
