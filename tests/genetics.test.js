const test = require("node:test");
const assert = require("node:assert/strict");
const { load, lookup } = require("./load");

const ctx = load("random.js", "utils.js", "network.js", "genetics.js");
const Genetics = lookup(ctx, "Genetics");
const NeuralNetwork = lookup(ctx, "NeuralNetwork");

const plain = value => JSON.parse(JSON.stringify(value));
const brain = seed => new NeuralNetwork([5, 6, 4], ctx.createRng(seed));

// Every parameter of a network as one flat list, for gene-by-gene checks.
function genes(net) {
    const out = [];
    for (const level of net.levels) {
        out.push(...level.biases);
        for (const row of level.weights) out.push(...row);
    }
    return out;
}

test("fitness is the furthest distance reached, never negative", () => {
    assert.equal(Genetics.fitnessOf({ y: 40, bestY: 40 }, 100), 60);
    assert.equal(Genetics.fitnessOf({ y: 90, bestY: -50 }, 100), 150, "reversing after progress");
    assert.equal(Genetics.fitnessOf({ y: 300, bestY: 300 }, 100), 0);
    assert.equal(Genetics.fitnessOf({ y: 10 }, 100), 90, "works without bestY");
});

test("rank sorts fittest first and keeps ties in order", () => {
    const entries = [
        { id: "a", fitness: 5 }, { id: "b", fitness: 9 },
        { id: "c", fitness: 5 }, { id: "d", fitness: 1 },
    ];
    assert.deepEqual(Genetics.rank(entries).map(e => e.id), ["b", "a", "c", "d"]);
    assert.deepEqual(entries.map(e => e.id), ["a", "b", "c", "d"], "input untouched");
});

test("a tournament as large as the population favours the best", () => {
    const entries = [1, 7, 3, 7.5, 2].map(fitness => ({ fitness }));
    const rng = ctx.createRng("t");
    let bestWins = 0;
    for (let i = 0; i < 200; i++) {
        if (Genetics.tournament(entries, 20, rng).fitness === 7.5) bestWins++;
    }
    assert.ok(bestWins > 190);
});

test("a tournament of size 1 is a uniform random pick", () => {
    const entries = [0, 1, 2, 3].map(fitness => ({ fitness }));
    const rng = ctx.createRng("u");
    const seen = new Set();
    for (let i = 0; i < 200; i++) seen.add(Genetics.tournament(entries, 1, rng).fitness);
    assert.equal(seen.size, 4);
});

test("crossover takes every gene from one of the parents", () => {
    const a = brain(1), b = brain(2);
    const child = Genetics.crossover(a, b, ctx.createRng("x"));
    const [ga, gb, gc] = [genes(a), genes(b), genes(child)];
    let fromA = 0, fromB = 0;
    gc.forEach((g, i) => {
        assert.ok(g === ga[i] || g === gb[i], "gene " + i);
        if (g === ga[i]) fromA++;
        if (g === gb[i]) fromB++;
    });
    assert.ok(fromA > 10 && fromB > 10, "mixes both parents");
});

test("crossover leaves the parents unchanged", () => {
    const a = brain(1), b = brain(2);
    const [sa, sb] = [plain(a), plain(b)];
    Genetics.crossover(a, b, ctx.createRng("x"));
    assert.deepEqual(plain(a), sa);
    assert.deepEqual(plain(b), sb);
});

test("crossover is reproducible with a seed", () => {
    const a = brain(1), b = brain(2);
    assert.deepEqual(
        plain(Genetics.crossover(a, b, ctx.createRng("s"))),
        plain(Genetics.crossover(a, b, ctx.createRng("s")))
    );
});

test("crossover rejects brains of different shapes", () => {
    const small = new NeuralNetwork([5, 4], ctx.createRng(1));
    assert.throws(() => Genetics.crossover(brain(1), small), /different layer sizes/);
});

test("nextGeneration returns count brains with the elites first and unchanged", () => {
    const entries = [3, 10, 7, 1, 5].map((fitness, i) => ({ fitness, brain: brain(i) }));
    const next = Genetics.nextGeneration(entries, {
        count: 8, eliteCount: 2, mutationRate: 0.5, rng: ctx.createRng("g"),
    });
    assert.equal(next.length, 8);
    assert.deepEqual(plain(next[0]), plain(entries[1].brain), "fittest first");
    assert.deepEqual(plain(next[1]), plain(entries[2].brain), "second fittest");
    assert.notEqual(next[0], entries[1].brain, "elites are copies");
    for (const child of next.slice(2)) assert.equal(child.levels.length, 2);
});

test("with identical parents and no mutation every child equals the parent", () => {
    const parent = brain(1);
    const entries = [0, 1, 2].map(fitness => ({ fitness, brain: NeuralNetwork.clone(parent) }));
    const next = Genetics.nextGeneration(entries, { count: 6, mutationRate: 0, rng: ctx.createRng(3) });
    for (const child of next) assert.deepEqual(plain(child), plain(parent));
});

test("nextGeneration is reproducible with a seed", () => {
    const entries = [3, 10, 7].map((fitness, i) => ({ fitness, brain: brain(i) }));
    const run = () => plain(Genetics.nextGeneration(entries, { count: 5, rng: ctx.createRng("r") }));
    assert.deepEqual(run(), run());
});

test("nextGeneration clamps elites to the population size and rejects empty input", () => {
    const entries = [1, 2].map((fitness, i) => ({ fitness, brain: brain(i) }));
    assert.equal(Genetics.nextGeneration(entries, { count: 1, eliteCount: 5 }).length, 1);
    assert.throws(() => Genetics.nextGeneration([], { count: 3 }), /at least one entry/);
});

test("stagnation counts generations since the last new best", () => {
    const h = d => d.map(distance => ({ distance }));
    assert.equal(Genetics.stagnation([]), 0);
    assert.equal(Genetics.stagnation(h([10, 20, 30])), 0);
    assert.equal(Genetics.stagnation(h([10, 50, 40, 50, 20])), 3, "ties are not improvements");
    assert.equal(Genetics.stagnation(h([50, 10, 60])), 0);
});

test("adaptiveMutationRate boosts only after the patience runs out", () => {
    const opts = { patience: 3, step: 0.05, max: 0.5 };
    assert.equal(Genetics.adaptiveMutationRate(0.1, 0, opts), 0.1);
    assert.equal(Genetics.adaptiveMutationRate(0.1, 2, opts), 0.1);
    assert.ok(Math.abs(Genetics.adaptiveMutationRate(0.1, 3, opts) - 0.15) < 1e-12);
    assert.ok(Math.abs(Genetics.adaptiveMutationRate(0.1, 5, opts) - 0.25) < 1e-12);
    assert.equal(Genetics.adaptiveMutationRate(0.1, 100, opts), 0.5, "capped at max");
    assert.equal(Genetics.adaptiveMutationRate(0.8, 100, opts), 0.8, "never below base");
});

test("genes flattens biases and weights level by level", () => {
    const net = brain(1);
    const flat = Genetics.genes(net);
    assert.equal(flat.length, 6 + 5 * 6 + 4 + 6 * 4);
    assert.equal(flat[0], net.levels[0].biases[0]);
    assert.equal(flat[6], net.levels[0].weights[0][0]);
});

test("diversity is 0 for clones and about 0.82 for random brains", () => {
    const rng = ctx.createRng("div");
    const parent = brain(1);
    const clones = Array.from({ length: 10 }, () => NeuralNetwork.clone(parent));
    assert.equal(Genetics.diversity(clones, { rng }), 0);

    const randoms = Array.from({ length: 30 }, (_, i) => brain(100 + i));
    const d = Genetics.diversity(randoms, { rng, samples: 400 });
    // E|a-b|^2 for a, b uniform in [-1, 1] is 2/3, so RMS ~ sqrt(2/3).
    assert.ok(Math.abs(d - Math.sqrt(2 / 3)) < 0.05, "got " + d);
});

test("diversity drops as a population converges through mutation", () => {
    const rng = ctx.createRng("conv");
    const parent = brain(7);
    const spread = amount => Array.from({ length: 20 }, () => {
        const child = NeuralNetwork.clone(parent);
        NeuralNetwork.mutate(child, amount, rng);
        return child;
    });
    const wide = Genetics.diversity(spread(0.6), { rng });
    const narrow = Genetics.diversity(spread(0.05), { rng });
    assert.ok(narrow < wide);
});

test("diversity of fewer than two brains is 0", () => {
    assert.equal(Genetics.diversity([]), 0);
    assert.equal(Genetics.diversity([brain(1)]), 0);
});
