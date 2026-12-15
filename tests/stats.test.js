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
    const code = fs.readFileSync(path.join(__dirname, "..", "stats.js"), "utf8");
    vm.runInContext(code, context);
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
