const test = require("node:test");
const assert = require("node:assert/strict");
const { load, lookup } = require("./load");

const ctx = load(
    "src/core/random.js", "src/core/math.js", "src/core/bounds.js", "src/core/intersection.js", "src/core/color.js", "src/core/network.js",
    "src/app/brainValidation.js", "src/app/checkpointFile.js", "src/app/presetBundle.js", "src/app/sessionFile.js", "src/app/importRouter.js"
);
// sliderRange() reads the slider limits from the page; with no page it
// falls back to the defaults (population 20-200, mutation 0-1).
ctx.document = { getElementById: () => null };

const NeuralNetwork = lookup(ctx, "NeuralNetwork");
const CHECKPOINT = lookup(ctx, "CHECKPOINT_FILE_TYPE");
const BUNDLE = lookup(ctx, "BUNDLE_FILE_TYPE");
const { parseCheckpointFile, buildCheckpointFile, checkpointFileName, uniquePresetName,
    buildPresetBundle, presetBundleFileName, classifyImportData, describeBundleAdded } = ctx;

const plain = value => JSON.parse(JSON.stringify(value));
const reference = new NeuralNetwork([5, 6, 4], ctx.createRng("ref"));
const brain = plain(new NeuralNetwork([5, 6, 4], ctx.createRng("b")));

test("checkpointFileName makes a safe slug", () => {
    assert.equal(checkpointFileName("My Fast Run!"), "checkpoint-my-fast-run.json");
    assert.equal(checkpointFileName("***"), "checkpoint-preset.json");
});

test("uniquePresetName never overwrites an existing preset", () => {
    assert.equal(uniquePresetName("Fast", {}), "Fast");
    assert.equal(uniquePresetName("Fast", { Fast: {} }), "Fast (2)");
    assert.equal(uniquePresetName("Fast", { Fast: {}, "Fast (2)": {} }), "Fast (3)");
});

test("a checkpoint survives build then parse", () => {
    const preset = { population: 80, mutation: 0.15, brain, generation: 12, distance: 3400 };
    const file = plain(buildCheckpointFile("Run A", preset));
    assert.equal(file.type, CHECKPOINT);
    const { name, preset: parsed } = parseCheckpointFile(file, "fallback", reference);
    assert.equal(name, "Run A");
    assert.equal(parsed.population, 80);
    assert.equal(parsed.generation, 12);
    assert.deepEqual(plain(parsed.brain.levels[0].weights), brain.levels[0].weights);
});

test("a plain preset has no brain fields", () => {
    const file = plain(buildCheckpointFile("Sliders", { population: 40, mutation: 0.05 }));
    assert.equal("brain" in file, false);
    const { preset } = parseCheckpointFile(file, "x", reference);
    assert.deepEqual(plain(preset), { population: 40, mutation: 0.05 });
});

test("parseCheckpointFile points at the right import button for other files", () => {
    assert.throws(() => parseCheckpointFile([], "x", reference), /replay/);
    assert.throws(() => parseCheckpointFile(brain, "x", reference), /bare brain/);
    assert.throws(() => parseCheckpointFile({ type: BUNDLE }, "x", reference), /bundle/);
    assert.throws(() => parseCheckpointFile({ type: "other" }, "x", reference), /not a checkpoint/);
});

test("parseCheckpointFile rejects out-of-range values", () => {
    const base = { type: CHECKPOINT, version: 1, population: 80, mutation: 0.1 };
    assert.throws(() => parseCheckpointFile({ ...base, version: 2 }, "x", reference), /version/);
    assert.throws(() => parseCheckpointFile({ ...base, population: 5 }, "x", reference), /population/);
    assert.throws(() => parseCheckpointFile({ ...base, population: 80.5 }, "x", reference), /population/);
    assert.throws(() => parseCheckpointFile({ ...base, mutation: 2 }, "x", reference), /mutation/);
    const wrongBrain = plain(new NeuralNetwork([5, 8, 4], ctx.createRng("w")));
    assert.throws(() => parseCheckpointFile({ ...base, brain: wrongBrain }, "x", reference), /5-6-4 expected/);
});

test("parseCheckpointFile falls back to the file name and trims long names", () => {
    const base = { type: CHECKPOINT, version: 1, population: 80, mutation: 0.1 };
    assert.equal(parseCheckpointFile(base, " from-file ", reference).name, "from-file");
    assert.equal(parseCheckpointFile({ ...base, name: "x".repeat(100) }, "", reference).name.length, 60);
});

test("bad brain metadata is replaced, not fatal", () => {
    const file = { type: CHECKPOINT, version: 1, population: 80, mutation: 0.1, brain, generation: -3, distance: "far" };
    const { preset } = parseCheckpointFile(file, "x", reference);
    assert.equal(preset.generation, 0);
    assert.equal(preset.distance, 0);
});

test("a preset bundle holds one checkpoint per preset", () => {
    const bundle = buildPresetBundle({ a: { population: 50, mutation: 0.1 }, b: { population: 60, mutation: 0.2 } });
    assert.equal(bundle.type, BUNDLE);
    assert.deepEqual(plain(bundle.presets.map(p => p.name)), ["a", "b"]);
    assert.equal(presetBundleFileName(new Date("2026-03-04T10:00:00Z")), "presets-2026-03-04.json");
});

test("classifyImportData tells the four file kinds apart", () => {
    assert.equal(classifyImportData([{ x: 0, y: 0, angle: 0 }]), "replay");
    assert.equal(classifyImportData({ type: CHECKPOINT }), "checkpoint");
    assert.equal(classifyImportData({ type: BUNDLE }), "bundle");
    assert.equal(classifyImportData(brain), "brain");
    assert.equal(classifyImportData({}), null);
    assert.equal(classifyImportData("text"), null);
});

test("describeBundleAdded summarises how many presets were added", () => {
    assert.equal(describeBundleAdded([]), "");
    assert.equal(describeBundleAdded(["Fast"]), "Added preset “Fast”");
    assert.equal(describeBundleAdded(["a", "b", "c"]), "Added 3 presets");
});
