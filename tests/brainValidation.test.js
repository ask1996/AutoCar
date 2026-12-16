const test = require("node:test");
const assert = require("node:assert/strict");
const { load, lookup } = require("./load");

const ctx = load("src/core/random.js", "src/core/math.js", "src/core/bounds.js", "src/core/intersection.js", "src/core/color.js", "src/core/network.js", "src/app/brainValidation.js");
const NeuralNetwork = lookup(ctx, "NeuralNetwork");
const { isCompatibleBrain, isFiniteNumberArray, cleanBrain } = ctx;

const plain = value => JSON.parse(JSON.stringify(value));
const reference = new NeuralNetwork([5, 6, 4], ctx.createRng("ref"));

test("isFiniteNumberArray checks length and that every entry is finite", () => {
    assert.equal(isFiniteNumberArray([1, 2.5, -3], 3), true);
    assert.equal(isFiniteNumberArray([1, 2], 3), false);
    assert.equal(isFiniteNumberArray([1, NaN, 3], 3), false);
    assert.equal(isFiniteNumberArray([1, Infinity, 3], 3), false);
    assert.equal(isFiniteNumberArray([1, "2", 3], 3), false);
    assert.equal(isFiniteNumberArray("abc", 3), false);
});

test("a brain of the same shape is compatible, after a JSON round trip too", () => {
    const other = new NeuralNetwork([5, 6, 4], ctx.createRng("other"));
    assert.equal(isCompatibleBrain(other, reference), true);
    assert.equal(isCompatibleBrain(plain(other), reference), true);
});

test("a brain of another shape is rejected", () => {
    const wider = new NeuralNetwork([5, 8, 4], ctx.createRng("w"));
    const deeper = new NeuralNetwork([5, 6, 6, 4], ctx.createRng("d"));
    assert.equal(isCompatibleBrain(plain(wider), reference), false);
    assert.equal(isCompatibleBrain(plain(deeper), reference), false);
});

test("missing or broken weights are rejected", () => {
    assert.equal(isCompatibleBrain(null, reference), false);
    assert.equal(isCompatibleBrain({}, reference), false);
    const broken = plain(reference);
    broken.levels[0].weights[2][1] = null;
    assert.equal(isCompatibleBrain(broken, reference), false);
    const shortBiases = plain(reference);
    shortBiases.levels[1].biases.pop();
    assert.equal(isCompatibleBrain(shortBiases, reference), false);
});

test("cleanBrain copies weights and biases and zeroes the scratch arrays", () => {
    const source = plain(reference);
    source.levels[0].inputs = source.levels[0].inputs.map(() => 7);
    source.levels[0].extra = "ignored";
    const clean = plain(cleanBrain(source));

    assert.deepEqual(clean.levels[0].inputs, new Array(5).fill(0));
    assert.deepEqual(clean.levels[0].outputs, new Array(6).fill(0));
    assert.deepEqual(clean.levels[0].weights, source.levels[0].weights);
    assert.deepEqual(clean.levels[1].biases, source.levels[1].biases);
    assert.equal("extra" in clean.levels[0], false);

    const raw = cleanBrain(source);
    raw.levels[0].weights[0][0] = 99;
    assert.notEqual(source.levels[0].weights[0][0], 99, "a copy, not shared rows");
});
