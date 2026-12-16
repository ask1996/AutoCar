const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

function memoryStorage(initial = {}) {
    const data = { ...initial };
    return {
        data,
        getItem: k => (k in data ? data[k] : null),
        setItem: (k, v) => { data[k] = String(v); },
        removeItem: k => { delete data[k]; },
    };
}

function loadStats(storage) {
    const context = vm.createContext({ Math, JSON, localStorage: storage });
    for (const file of ["src/core/stats.js", "src/ui/statsChart.js"]) {
        const code = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
        vm.runInContext(code, context, { filename: file });
    }
    return vm.runInContext("GenerationStats", context);
}

test("starts empty when nothing is stored", () => {
    const GenerationStats = loadStats(memoryStorage());
    const stats = new GenerationStats();
    assert.equal(stats.generation, 0);
    assert.equal(stats.history.length, 0);
});

test("records the best distance once per generation and persists it", () => {
    const storage = memoryStorage();
    const GenerationStats = loadStats(storage);
    const stats = new GenerationStats();
    stats.trackDistance(120.4);
    stats.trackDistance(80);
    stats.recordGeneration();
    stats.recordGeneration();
    assert.equal(stats.generation, 1);
    assert.deepEqual(JSON.parse(storage.data.genStats), [{ gen: 1, distance: 120 }]);
});

test("keeps only the last 30 generations", () => {
    const GenerationStats = loadStats(memoryStorage());
    const stats = new GenerationStats();
    for (let i = 0; i < 35; i++) {
        stats._recorded = false;
        stats.recordGeneration();
    }
    assert.equal(stats.history.length, 30);
    assert.equal(stats.history[0].gen, 6);
});

test("clearHistory resets the counters and removes the stored entry", () => {
    const storage = memoryStorage();
    const GenerationStats = loadStats(storage);
    const stats = new GenerationStats();
    stats.recordGeneration();
    stats.clearHistory();
    assert.equal(stats.generation, 0);
    assert.equal("genStats" in storage.data, false);
});

test("ignores corrupted stored history", () => {
    for (const bad of ["{not json", '{"gen":1}', "null"]) {
        const GenerationStats = loadStats(memoryStorage({ genStats: bad }));
        assert.deepEqual(Array.from(new GenerationStats().history), []);
    }
});

test("the generation count survives a reload after the history is capped", () => {
    const storage = memoryStorage();
    const GenerationStats = loadStats(storage);
    const first = new GenerationStats();
    for (let i = 0; i < 45; i++) {
        first._recorded = false;
        first.recordGeneration();
    }
    assert.equal(first.generation, 45);
    const reloaded = new (loadStats(storage))();
    assert.equal(reloaded.generation, 45);
    reloaded.recordGeneration();
    assert.equal(reloaded.history[reloaded.history.length - 1].gen, 46);
});

test("summarize computes best, mean and median", () => {
    const GenerationStats = loadStats(memoryStorage());
    assert.deepEqual({ ...GenerationStats.summarize([10, 40, 20, 30]) }, { best: 40, mean: 25, median: 25 });
    assert.deepEqual({ ...GenerationStats.summarize([5, 1, 9]) }, { best: 9, mean: 5, median: 5 });
    assert.deepEqual({ ...GenerationStats.summarize([]) }, { best: 0, mean: 0, median: 0 });
    assert.deepEqual({ ...GenerationStats.summarize([NaN, 4]) }, { best: 4, mean: 4, median: 4 });
});

test("countOutcomes splits crashed, stalled and timed-out cars", () => {
    const GenerationStats = loadStats(memoryStorage());
    const cars = [
        { damaged: true, retiredBy: null },
        { damaged: true, retiredBy: "stalled" },
        { damaged: true, retiredBy: "timeout" },
        { damaged: true },
        { damaged: false },
    ];
    assert.deepEqual({ ...GenerationStats.countOutcomes(cars) }, { crashed: 2, stalled: 1, timeout: 1 });
});

test("recordGeneration stores the population summary and outcomes", () => {
    const storage = memoryStorage();
    const GenerationStats = loadStats(storage);
    const stats = new GenerationStats();
    stats.trackDistance(50);
    stats.recordGeneration({ distances: [10, 20, 90], outcomes: { crashed: 3, stalled: 0, timeout: 0 } });
    const saved = JSON.parse(storage.data.genStats)[0];
    assert.deepEqual(saved, {
        gen: 1, distance: 90, mean: 40, median: 20,
        outcomes: { crashed: 3, stalled: 0, timeout: 0 },
    });
});

test("the chart draws old and new history entries without errors", () => {
    const storage = memoryStorage({
        genStats: JSON.stringify([{ gen: 1, distance: 100 }, { gen: 2, distance: 150, mean: 60, median: 55 }]),
    });
    const GenerationStats = loadStats(storage);
    const stats = new GenerationStats();
    const calls = [];
    const ctx = new Proxy({ canvas: { width: 300, height: 600 } }, {
        get: (target, prop) => (prop in target ? target[prop] : (...args) => calls.push([prop, args])),
        set: (target, prop, value) => { target[prop] = value; return true; },
    });
    stats.draw(ctx);
    const rects = calls.filter(([name]) => name === "fillRect");
    // background + 2 bars + 1 mean tick
    assert.equal(rects.length, 4);
});

test("recordGeneration keeps the population diversity to three decimals", () => {
    const storage = memoryStorage();
    const GenerationStats = loadStats(storage);
    const stats = new GenerationStats();
    stats.recordGeneration({ distances: [1, 2], diversity: 0.123456 });
    assert.equal(JSON.parse(storage.data.genStats)[0].diversity, 0.123);
    stats._recorded = false;
    stats.recordGeneration({ distances: [1, 2], diversity: NaN });
    assert.equal("diversity" in JSON.parse(storage.data.genStats)[1], false);
});

test("toCSV writes a header and one row per generation, blank for missing fields", () => {
    const GenerationStats = loadStats(memoryStorage());
    const csv = GenerationStats.toCSV([
        { gen: 1, distance: 100 },
        { gen: 2, distance: 150, mean: 60, median: 55,
          outcomes: { crashed: 90, stalled: 8, timeout: 2 }, diversity: 0.4 },
    ]);
    assert.equal(csv,
        "gen,best,mean,median,crashed,stalled,timeout,diversity\n" +
        "1,100,,,,,,\n" +
        "2,150,60,55,90,8,2,0.4\n");
});

test("toCSV of an empty history is just the header", () => {
    const GenerationStats = loadStats(memoryStorage());
    assert.equal(GenerationStats.toCSV([]), "gen,best,mean,median,crashed,stalled,timeout,diversity\n");
});

test("movingAverage averages a trailing window", () => {
    const GenerationStats = loadStats(memoryStorage());
    assert.deepEqual(Array.from(GenerationStats.movingAverage([2, 4, 6, 8, 10], 3)), [2, 3, 4, 6, 8]);
    assert.deepEqual(Array.from(GenerationStats.movingAverage([5, 7], 1)), [5, 7]);
    assert.deepEqual(Array.from(GenerationStats.movingAverage([], 5)), []);
    assert.throws(() => GenerationStats.movingAverage([1], 0), /at least 1/);
});

test("the chart draws a trend line once there are two generations", () => {
    const storage = memoryStorage({
        genStats: JSON.stringify([{ gen: 1, distance: 100 }, { gen: 2, distance: 200 }, { gen: 3, distance: 300 }]),
    });
    const stats = new (loadStats(storage))();
    const calls = [];
    const ctx = new Proxy({ canvas: { width: 300, height: 600 } }, {
        get: (target, prop) => (prop in target ? target[prop] : (...args) => calls.push([prop, args])),
        set: (target, prop, value) => { target[prop] = value; return true; },
    });
    stats.draw(ctx);
    assert.equal(calls.filter(([n]) => n === "moveTo").length, 1);
    assert.equal(calls.filter(([n]) => n === "lineTo").length, 2);
    assert.equal(calls.filter(([n]) => n === "stroke").length, 1);
});
