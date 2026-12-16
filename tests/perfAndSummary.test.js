const test = require("node:test");
const assert = require("node:assert/strict");
const { load, lookup } = require("./load");

const ctx = load(
    "src/core/random.js", "src/core/math.js", "src/core/network.js", "src/core/genetics.js",
    "src/core/perfMeter.js", "src/core/trainingSummary.js", "src/ui/perfOverlay.js"
);
const PerfMeter = lookup(ctx, "PerfMeter");
const TrainingSummary = lookup(ctx, "TrainingSummary");
const { formatPerf } = ctx;

test("a perf meter needs two frames before it reports", () => {
    const meter = new PerfMeter();
    assert.equal(meter.fps, 0);
    meter.tick(0, 1);
    assert.equal(meter.fps, 0);
    assert.equal(meter.stepsPerSecond, 0);
});

test("frames and steps per second at a steady 60 fps, 4 steps a frame", () => {
    const meter = new PerfMeter(1000);
    for (let i = 0; i <= 60; i++) meter.tick(i * 1000 / 60, 4);
    assert.ok(Math.abs(meter.fps - 60) < 0.5, "fps " + meter.fps);
    assert.ok(Math.abs(meter.stepsPerSecond - 240) < 2, "steps " + meter.stepsPerSecond);
    assert.equal(formatPerf(meter), "60 fps · 240 steps/s");
});

test("old frames fall out of the window", () => {
    const meter = new PerfMeter(1000);
    for (let i = 0; i <= 30; i++) meter.tick(i * 100, 1);   // 10 fps for 3 s
    for (let i = 1; i <= 60; i++) meter.tick(3000 + i * 1000 / 60, 1);   // then 60 fps for 1 s
    assert.ok(meter.fps > 50, "fps " + meter.fps);
});

test("paused frames count as frames but not steps", () => {
    const meter = new PerfMeter(1000);
    for (let i = 0; i <= 10; i++) meter.tick(i * 100, 0);
    assert.ok(meter.fps > 9);
    assert.equal(meter.stepsPerSecond, 0);
});

test("a clock that goes backwards starts the meter over", () => {
    const meter = new PerfMeter();
    meter.tick(5000, 1);
    meter.tick(5100, 1);
    meter.tick(10, 1);
    assert.equal(meter.samples.length, 1);
    assert.throws(() => new PerfMeter(0), /positive/);
});

test("an empty history summarises to zeros", () => {
    const summary = TrainingSummary.of([]);
    assert.equal(summary.generations, 0);
    assert.equal(TrainingSummary.describe(summary), "No generations recorded yet");
    assert.equal(TrainingSummary.of(null).generations, 0);
});

test("the summary finds the best generation and recent progress", () => {
    const history = [
        { gen: 1, distance: 100 }, { gen: 2, distance: 300 }, { gen: 3, distance: 250 },
        { gen: 4, distance: 500, mean: 120.4 }, { gen: 5, distance: 450, mean: 130.6 },
    ];
    const summary = TrainingSummary.of(history, 3);
    assert.equal(summary.best, 500);
    assert.equal(summary.bestGen, 4);
    assert.equal(summary.recentGenerations, 3);
    assert.equal(summary.recentGain, 200);
    assert.equal(summary.perGeneration, 100);
    assert.equal(summary.stagnant, 1);
    assert.equal(summary.latestMean, 131);
    assert.equal(TrainingSummary.describe(summary), "Best 500px (gen 4) · +200px over 3 gens · stuck 1");
});

test("entries without a distance are ignored and a fall shows as negative", () => {
    const summary = TrainingSummary.of([{ gen: 1, distance: 400 }, { gen: 2 }, null, { gen: 3, distance: 300 }]);
    assert.equal(summary.generations, 2);
    assert.equal(summary.recentGain, -100);
    assert.match(TrainingSummary.describe(summary), /-100px over 2 gens/);
});
