const test = require("node:test");
const assert = require("node:assert/strict");
const { load, lookup } = require("./load");

const ctx = load(
    "src/core/random.js", "src/core/math.js", "src/core/bounds.js", "src/core/intersection.js",
    "src/core/color.js", "src/core/network.js", "src/core/sensor.js", "src/core/controls.js",
    "src/core/car.js", "src/core/road.js", "src/core/traffic.js", "src/core/genetics.js",
    "src/core/benchmark.js"
);
const Benchmark = lookup(ctx, "Benchmark");
const BenchmarkRoad = lookup(ctx, "BenchmarkRoad");
const NeuralNetwork = lookup(ctx, "NeuralNetwork");
const TrafficGenerator = lookup(ctx, "TrafficGenerator");
const Road = lookup(ctx, "Road");

const road = new Road(100, 180, 3);
const base = { road, startY: 100 };
const plain = value => JSON.parse(JSON.stringify(value));
const randomBrain = seed => plain(new NeuralNetwork([5, 6, 4], ctx.createRng(seed)));

// A brain whose outputs ignore the sensors: zero weights, and an output
// fires when its bias is below 0. `outputs` = [forward, left, right, reverse].
function fixedBrain(outputs) {
    const brain = randomBrain("fixed");
    for (const level of brain.levels) {
        for (const row of level.weights) row.fill(0);
    }
    brain.levels[0].biases.fill(-1);
    brain.levels[1].biases = outputs.map(on => (on ? -1 : 1));
    return brain;
}

test("benchmark seeds are numbered from the course seed and never a training road", () => {
    const seeds = Benchmark.seeds("highway", 3);
    assert.deepEqual(plain(seeds), ["highway/bench-1", "highway/bench-2", "highway/bench-3"]);
    assert.equal(Benchmark.seeds(" ", 1)[0], "1/bench-1");
    assert.equal(Benchmark.seeds("x").length, Benchmark.DEFAULT_ROADS);
    for (let gen = 1; gen <= 20; gen++) {
        for (const rotate of [false, true]) {
            assert.ok(!seeds.includes(TrafficGenerator.seedFor("highway", gen, rotate)));
        }
    }
});

test("a brain that never presses anything stalls without moving", () => {
    const result = Benchmark.runRoad(fixedBrain([0, 0, 0, 0]), { ...base, seed: "s", stallFrames: 50 });
    assert.equal(result.outcome, "stalled");
    assert.equal(result.distance, 0);
    assert.equal(result.frames, 50);
});

test("a car still driving at the frame limit counts as a timeout", () => {
    // 20 frames is too short to reach the first traffic row 200px ahead.
    const result = Benchmark.runRoad(fixedBrain([1, 0, 0, 0]), { ...base, seed: "s", maxFrames: 20 });
    assert.equal(result.outcome, "timeout");
    assert.equal(result.frames, 20);
    assert.ok(result.distance > 0);
});

test("a car that only drives straight ahead eventually crashes into traffic", () => {
    const result = Benchmark.runRoad(fixedBrain([1, 0, 0, 0]), { ...base, seed: "straight" });
    assert.equal(result.outcome, "crashed");
    assert.ok(result.distance > 0);
    assert.ok(result.frames < 3600);
});

test("the same brain on the same road always scores the same", () => {
    const brain = randomBrain("same");
    const a = Benchmark.runRoad(brain, { ...base, seed: "road" });
    const b = Benchmark.runRoad(brain, { ...base, seed: "road" });
    assert.deepEqual(plain(a), plain(b));
});

test("benchmarking leaves the caller's brain untouched", () => {
    const brain = randomBrain("untouched");
    const before = JSON.stringify(brain);
    Benchmark.run(brain, "seed", { ...base, roads: 2, maxFrames: 600 });
    assert.equal(JSON.stringify(brain), before);
});

test("stepping a road in slices gives the same result as running it at once", () => {
    const brain = randomBrain("slices");
    const whole = Benchmark.runRoad(brain, { ...base, seed: "sliced" });
    const run = new BenchmarkRoad(brain, { ...base, seed: "sliced" });
    let calls = 0;
    while (!run.step(7)) calls++;
    assert.ok(run.done);
    assert.ok(calls > 0);
    assert.deepEqual(plain(run.result()), plain(whole));
});

test("step never runs past the frame limit", () => {
    const run = new BenchmarkRoad(fixedBrain([1, 0, 0, 0]), { ...base, seed: "s", maxFrames: 10 });
    assert.equal(run.step(10), true);
    assert.equal(run.frames, 10);
    assert.equal(run.step(10), true);
    assert.equal(run.frames, 10);
});

test("run drives one road per seed and summarises them", () => {
    const { results, summary } = Benchmark.run(randomBrain("run"), "course", { ...base, roads: 3 });
    assert.deepEqual(plain(results.map(r => r.seed)), plain(Benchmark.seeds("course", 3)));
    assert.equal(summary.roads, 3);
    const total = summary.outcomes.crashed + summary.outcomes.stalled + summary.outcomes.timeout;
    assert.equal(total, 3);
});

test("summarize reports mean, worst, best and outcomes", () => {
    const summary = Benchmark.summarize([
        { distance: 100, outcome: "crashed" },
        { distance: 401, outcome: "timeout" },
        { distance: 50, outcome: "stalled" },
        { distance: 250, outcome: "crashed" },
    ]);
    assert.deepEqual(plain(summary), {
        roads: 4, mean: 200, worst: 50, best: 401,
        outcomes: { crashed: 2, stalled: 1, timeout: 1 },
    });
    assert.deepEqual(plain(Benchmark.summarize([])), {
        roads: 0, mean: 0, worst: 0, best: 0, outcomes: { crashed: 0, stalled: 0, timeout: 0 },
    });
});

test("describe turns a summary into short lines", () => {
    const lines = Benchmark.describe({
        roads: 10, mean: 3120, worst: 450, best: 9800,
        outcomes: { crashed: 7, stalled: 1, timeout: 2 },
    });
    assert.deepEqual(plain(lines), [
        "mean 3120px",
        "worst 450px · best 9800px",
        "2/10 lasted to the time limit",
    ]);
    assert.deepEqual(plain(Benchmark.describe(Benchmark.summarize([]))), ["No roads driven"]);
});
