const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./load");

const ctx = load("src/core/random.js");

test("the same seed gives the same sequence", () => {
    const a = ctx.createRng(42);
    const b = ctx.createRng(42);
    for (let i = 0; i < 100; i++) assert.equal(a(), b());
});

test("different seeds give different sequences", () => {
    const a = ctx.createRng(1);
    const b = ctx.createRng(2);
    const same = Array.from({ length: 20 }, () => a() === b()).filter(Boolean);
    assert.ok(same.length < 2);
});

test("string seeds work and are stable", () => {
    assert.equal(ctx.hashSeed("highway"), ctx.hashSeed("highway"));
    assert.notEqual(ctx.hashSeed("highway"), ctx.hashSeed("Highway"));
    assert.equal(ctx.createRng("abc")(), ctx.createRng("abc")());
});

test("numbers and their string form are the same seed", () => {
    assert.equal(ctx.hashSeed(7), ctx.hashSeed("7"));
});

test("values are in [0, 1) and roughly uniform", () => {
    const rng = ctx.createRng(123);
    let sum = 0;
    const n = 10000;
    for (let i = 0; i < n; i++) {
        const v = rng();
        assert.ok(v >= 0 && v < 1);
        sum += v;
    }
    assert.ok(Math.abs(sum / n - 0.5) < 0.02);
});

test("randomInt stays inside the inclusive range and hits both ends", () => {
    const rng = ctx.createRng(5);
    const seen = new Set();
    for (let i = 0; i < 500; i++) {
        const v = ctx.randomInt(rng, 2, 4);
        assert.ok(v >= 2 && v <= 4 && Number.isInteger(v));
        seen.add(v);
    }
    assert.deepEqual([...seen].sort(), [2, 3, 4]);
});

test("shuffled returns a permutation and leaves the input alone", () => {
    const input = [1, 2, 3, 4, 5, 6];
    const out = ctx.shuffled(ctx.createRng(9), input);
    assert.deepEqual(input, [1, 2, 3, 4, 5, 6]);
    assert.deepEqual([...out].sort(), input);
});
