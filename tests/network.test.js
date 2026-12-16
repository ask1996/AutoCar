const test = require("node:test");
const assert = require("node:assert/strict");
const { load, lookup } = require("./load");

const ctx = load("src/core/math.js", "src/core/bounds.js", "src/core/intersection.js", "src/core/color.js", "src/core/network.js");
const NeuralNetwork = lookup(ctx, "NeuralNetwork");

function snapshot(network) {
    return JSON.parse(JSON.stringify(network));
}

test("network has one level per pair of neuron counts", () => {
    const net = new NeuralNetwork([5, 6, 4]);
    assert.equal(net.levels.length, 2);
    assert.equal(net.levels[0].inputs.length, 5);
    assert.equal(net.levels[0].outputs.length, 6);
    assert.equal(net.levels[1].inputs.length, 6);
    assert.equal(net.levels[1].outputs.length, 4);
});

test("weights and biases start inside [-1, 1]", () => {
    const net = new NeuralNetwork([5, 6, 4]);
    for (const level of net.levels) {
        for (const b of level.biases) assert.ok(b >= -1 && b <= 1);
        for (const row of level.weights) {
            for (const w of row) assert.ok(w >= -1 && w <= 1);
        }
    }
});

test("feedForward returns one binary output per output neuron", () => {
    const net = new NeuralNetwork([5, 6, 4]);
    const outputs = NeuralNetwork.feedForward([0, 0.2, 0.5, 0.8, 1], net);
    assert.equal(outputs.length, 4);
    for (const o of outputs) assert.ok(o === 0 || o === 1);
});

test("an output fires only when the weighted sum is above its bias", () => {
    const net = new NeuralNetwork([2, 2]);
    const level = net.levels[0];
    level.weights = [[1, 1], [1, 1]];
    level.biases = [0.5, 3];
    const outputs = NeuralNetwork.feedForward([1, 1], net);
    assert.deepEqual(Array.from(outputs), [1, 0]);
});

test("mutate with amount 0 leaves the network unchanged", () => {
    const net = new NeuralNetwork([5, 6, 4]);
    const before = snapshot(net);
    NeuralNetwork.mutate(net, 0);
    assert.deepEqual(snapshot(net), before);
});

test("mutate with amount 1 replaces the parameters", () => {
    const net = new NeuralNetwork([5, 6, 4]);
    const before = snapshot(net);
    NeuralNetwork.mutate(net, 1);
    assert.notDeepEqual(snapshot(net), before);
});

test("clone makes an independent deep copy", () => {
    const net = new NeuralNetwork([5, 6, 4]);
    const copy = NeuralNetwork.clone(net);
    assert.deepEqual(snapshot(copy), snapshot(net));
    NeuralNetwork.mutate(copy, 1);
    assert.notDeepEqual(snapshot(copy), snapshot(net));
});

test("clone of a stored brain can be fed forward", () => {
    const stored = JSON.parse(JSON.stringify(new NeuralNetwork([5, 6, 4])));
    const outputs = NeuralNetwork.feedForward([0, 0, 0, 0, 0], NeuralNetwork.clone(stored));
    assert.equal(outputs.length, 4);
});

test("mutated parameters stay inside [-1, 1]", () => {
    const net = new NeuralNetwork([5, 6, 4]);
    for (let round = 0; round < 50; round++) {
        NeuralNetwork.mutate(net, Math.random());
    }
    for (const level of net.levels) {
        for (const b of level.biases) assert.ok(b >= -1 && b <= 1);
        for (const row of level.weights) {
            for (const w of row) assert.ok(w >= -1 && w <= 1);
        }
    }
});

test("a partial mutation moves each value part of the way", () => {
    const net = new NeuralNetwork([1, 1]);
    net.levels[0].weights[0][0] = 0;
    net.levels[0].biases[0] = 0;
    NeuralNetwork.mutate(net, 0.5);
    // lerp(0, r, 0.5) = r / 2 with r in [-1, 1].
    assert.ok(Math.abs(net.levels[0].weights[0][0]) <= 0.5);
    assert.ok(Math.abs(net.levels[0].biases[0]) <= 0.5);
});

test("a seeded rng makes construction and mutation reproducible", () => {
    const rctx = load("src/core/random.js");
    const make = () => {
        const rng = rctx.createRng("seed");
        const net = new NeuralNetwork([5, 6, 4], rng);
        NeuralNetwork.mutate(net, 0.3, rng);
        return snapshot(net);
    };
    assert.deepEqual(make(), make());
});

test("different seeds give different networks", () => {
    const rctx = load("src/core/random.js");
    const a = snapshot(new NeuralNetwork([5, 6, 4], rctx.createRng(1)));
    const b = snapshot(new NeuralNetwork([5, 6, 4], rctx.createRng(2)));
    assert.notDeepEqual(a, b);
});
