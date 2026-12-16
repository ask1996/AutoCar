const test = require("node:test");
const assert = require("node:assert/strict");
const { load, lookup } = require("./load");

const ctx = load(
    "src/core/random.js", "src/core/math.js", "src/core/bounds.js", "src/core/intersection.js", "src/core/color.js", "src/core/network.js", "src/core/sensor.js",
    "src/core/controls.js", "src/core/car.js", "src/core/road.js", "src/core/traffic.js"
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

test("blockedCount follows the difficulty", () => {
    const rng = ctx.createRng("count");
    for (let i = 0; i < 50; i++) {
        assert.equal(TrafficGenerator.blockedCount(2, 0, rng), 1);
        assert.equal(TrafficGenerator.blockedCount(2, 1, rng), 2);
    }
});

test("difficultyAt ramps from 0 to 1 over rampDistance and is off by default", () => {
    assert.equal(make("d").difficultyAt(-5000), null);
    const gen = make("d", { firstRowY: 0, rampDistance: 1000 });
    assert.equal(gen.difficultyAt(100), 0, "before the first row");
    assert.equal(gen.difficultyAt(0), 0);
    assert.equal(gen.difficultyAt(-500), 0.5);
    assert.equal(gen.difficultyAt(-1000), 1);
    assert.equal(gen.difficultyAt(-9000), 1, "capped");
});

test("a ramped course gets denser and tighter further along", () => {
    const gen = make("ramp", { firstRowY: 0, rampDistance: 6000, minGap: 150, maxGap: 300, despawnBehind: 1e9 });
    gen.update(-12000);
    const rows = rowsOf(gen.cars).sort((a, b) => b[0].y - a[0].y);
    const early = rows.filter(r => r[0].y > -1500);
    const late = rows.filter(r => r[0].y < -6000);
    const avg = list => list.reduce((s, r) => s + r.length, 0) / list.length;
    assert.ok(avg(early) < 1.4, "early rows mostly block one lane: " + avg(early));
    assert.ok(avg(late) === 2, "past the ramp every row blocks two lanes");
    const ys = late.map(r => r[0].y);
    for (let i = 1; i < ys.length; i++) assert.equal(ys[i - 1] - ys[i], 150, "gaps at minGap");
    for (const row of rows) assert.ok(row.length < 3, "still always passable");
});

test("a steady course is unchanged by the ramp support", () => {
    const layout = extra => {
        const gen = make("steady", extra);
        gen.update(-4000);
        return gen.cars.map(c => [c.lane, Math.round(c.y)]);
    };
    assert.deepEqual(layout({}), layout({ rampDistance: 0 }));
    assert.throws(() => make("x", { rampDistance: -1 }), /rampDistance/);
});

test("seedFor keeps the base seed unless rotation is on", () => {
    assert.equal(TrafficGenerator.seedFor("hwy", 7, false), "hwy");
    assert.equal(TrafficGenerator.seedFor("hwy", 7, true), "hwy#7");
    assert.equal(TrafficGenerator.seedFor("  ", 3, true), "1#3", "blank seed falls back to 1");
    assert.equal(TrafficGenerator.seedFor(42, 1, true), "42#1");
});

test("rotated seeds build different roads per generation, reproducibly", () => {
    const layout = seed => {
        const gen = new TrafficGenerator({ road, rng: ctx.createRng(seed) });
        gen.update(-3000);
        return gen.cars.map(c => [c.lane, Math.round(c.y)]);
    };
    const g1 = layout(TrafficGenerator.seedFor("hwy", 1, true));
    const g2 = layout(TrafficGenerator.seedFor("hwy", 2, true));
    assert.notDeepEqual(g1, g2);
    assert.deepEqual(g1, layout(TrafficGenerator.seedFor("hwy", 1, true)));
});
