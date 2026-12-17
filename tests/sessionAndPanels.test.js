const test = require("node:test");
const assert = require("node:assert/strict");
const { load, lookup } = require("./load");

const ctx = load(
    "src/core/random.js", "src/core/math.js", "src/core/network.js", "src/core/genetics.js",
    "src/core/hallOfFame.js",
    "src/app/settingsSchema.js", "src/app/settingsStore.js", "src/app/brainValidation.js",
    "src/app/checkpointFile.js", "src/app/presetBundle.js", "src/app/sessionFile.js",
    "src/app/importRouter.js", "src/app/hallOfFamePanel.js", "src/app/helpOverlay.js"
);
// The stats history is capped at GenerationStats.MAX_HISTORY entries.
ctx.GenerationStats = { MAX_HISTORY: 30 };
// sliderRange() falls back to its defaults without a page.
ctx.document = { getElementById: () => null };

const NeuralNetwork = lookup(ctx, "NeuralNetwork");
const HallOfFame = lookup(ctx, "HallOfFame");
const SESSION = lookup(ctx, "SESSION_FILE_TYPE");
const SETTINGS_KEY = lookup(ctx, "SETTINGS_STORAGE_KEY");
const SHORTCUTS = lookup(ctx, "KEYBOARD_SHORTCUTS");
const { buildSessionFile, sessionFileName, sanitizeStatsHistory, parseSessionFile, applySession,
    classifyImportData, hallOfFameRows, formatShortcutKeys } = ctx;

const plain = value => JSON.parse(JSON.stringify(value));
const reference = new NeuralNetwork([5, 6, 4], ctx.createRng("ref"));
const brain = seed => plain(new NeuralNetwork([5, 6, 4], ctx.createRng(seed)));

function memoryStorage() {
    const data = {};
    return {
        data,
        getItem: k => (k in data ? data[k] : null),
        setItem: (k, v) => { data[k] = String(v); },
        removeItem: k => { delete data[k]; },
    };
}

function fullSession() {
    return plain(buildSessionFile({
        now: new Date("2026-05-06T07:08:09Z"),
        settings: { populationSize: 60, course: "endless" },
        presets: { Fast: { population: 40, mutation: 0.05 } },
        statsHistory: [{ gen: 1, distance: 120.4, mean: 50.2 }, { gen: 2, distance: 300 }],
        hallOfFame: [{ fitness: 300, brain: brain("h1") }],
        bestBrain: brain("best"),
        bestDistance: 300.6,
    }));
}

test("a session file carries every part of the training state", () => {
    const file = fullSession();
    assert.equal(file.type, SESSION);
    assert.equal(file.version, 1);
    assert.equal(file.createdAt, "2026-05-06T07:08:09.000Z");
    assert.equal(file.bestDistance, 301);
    assert.equal(classifyImportData(file), "session");
    assert.equal(sessionFileName(new Date("2026-05-06T07:08:09Z")), "session-2026-05-06.json");
});

test("a session without a saved brain leaves the brain fields out", () => {
    const file = plain(buildSessionFile({}));
    assert.equal("bestBrain" in file, false);
    assert.deepEqual(file.statsHistory, []);
});

test("a valid session parses with no warnings", () => {
    const { session, warnings } = parseSessionFile(fullSession(), reference);
    assert.deepEqual(plain(warnings), []);
    assert.deepEqual(plain(session.settings), { populationSize: 60, course: "endless" });
    assert.equal(session.statsHistory.length, 2);
    assert.equal(session.statsHistory[0].distance, 120);
    assert.equal(session.hallOfFame.length, 1);
    assert.deepEqual(Object.keys(session.presets), ["Fast"]);
    assert.equal(session.bestDistance, 301);
});

test("broken parts are skipped with a warning, the rest is kept", () => {
    const file = fullSession();
    file.bestBrain = brain("x");
    file.bestBrain.levels.pop();
    file.hallOfFame.push({ fitness: "high", brain: brain("h2") });
    file.presets.Bad = { population: 9999, mutation: 0.1 };
    file.settings.course = "moon";
    const { session, warnings } = parseSessionFile(file, reference);
    assert.equal(session.bestBrain, null);
    assert.equal(session.hallOfFame.length, 1);
    assert.deepEqual(Object.keys(session.presets), ["Fast"]);
    assert.deepEqual(plain(session.settings), { populationSize: 60 });
    assert.equal(warnings.length, 3);
    assert.match(warnings.join("\n"), /saved brain/);
    assert.match(warnings.join("\n"), /hall of fame #2/);
    assert.match(warnings.join("\n"), /Bad/);
});

test("other files are rejected as sessions", () => {
    assert.throws(() => parseSessionFile([], reference), /not a session/);
    assert.throws(() => parseSessionFile(brain("b"), reference), /not a session/);
    assert.throws(() => parseSessionFile({ type: SESSION, version: 9 }, reference), /version 9/);
});

test("stats history is cleaned, sorted and capped", () => {
    const history = [
        { gen: 3, distance: 30, outcomes: { crashed: 4, stalled: -1, bogus: 2 } },
        { gen: 1, distance: 10.6 },
        { gen: "2", distance: 20 },
        { gen: 4, distance: Infinity },
    ];
    assert.deepEqual(plain(sanitizeStatsHistory(history)), [
        { gen: 1, distance: 11 },
        { gen: 3, distance: 30, outcomes: { crashed: 4 } },
    ]);
    const long = Array.from({ length: 40 }, (_, i) => ({ gen: i + 1, distance: i }));
    const capped = sanitizeStatsHistory(long);
    assert.equal(capped.length, 30);
    assert.equal(capped[0].gen, 11);
    assert.deepEqual(plain(sanitizeStatsHistory("nope")), []);
});

test("applying a session writes every storage key", () => {
    const { session } = parseSessionFile(fullSession(), reference);
    const storage = memoryStorage();
    applySession(session, storage);
    assert.ok(storage.data.bestBrain);
    assert.equal(storage.data.bestDistance, "301");
    assert.equal(JSON.parse(storage.data.hallOfFame).length, 1);
    assert.equal(JSON.parse(storage.data.genStats).length, 2);
    assert.deepEqual(Object.keys(JSON.parse(storage.data.customPresets)), ["Fast"]);
    assert.deepEqual(JSON.parse(storage.data[SETTINGS_KEY]), { populationSize: 60, course: "endless" });
});

test("a session without a brain clears the saved brain", () => {
    const { session } = parseSessionFile(plain(buildSessionFile({})), reference);
    const storage = memoryStorage();
    storage.setItem("bestBrain", "{}");
    storage.setItem("bestDistance", "5");
    applySession(session, storage);
    assert.equal(storage.getItem("bestBrain"), null);
    assert.equal(storage.getItem("bestDistance"), null);
});

test("hall of fame rows are ranked with rounded distances", () => {
    const hall = new HallOfFame(3);
    hall.add(brain("a"), 120.4);
    hall.add(brain("b"), 980.7);
    assert.deepEqual(plain(hallOfFameRows(hall)), [
        { rank: 1, distance: 981, label: "#1  981px" },
        { rank: 2, distance: 120, label: "#2  120px" },
    ]);
    assert.deepEqual(plain(hallOfFameRows(null)), []);
});

test("every shortcut has keys and an action, and keys are formatted", () => {
    assert.ok(SHORTCUTS.length >= 8);
    for (const s of SHORTCUTS) {
        assert.ok(s.keys.length > 0 && s.action.length > 0);
    }
    assert.equal(formatShortcutKeys(["+", "-"]), "+ / -");
    assert.ok(SHORTCUTS.some(s => s.keys.includes("?")));
});

test("every shortcut in the help list is documented in the README", () => {
    const readme = require("fs").readFileSync(require("path").join(__dirname, "..", "README.md"), "utf8");
    for (const s of SHORTCUTS) {
        for (const key of s.keys) {
            assert.ok(readme.includes("`" + key + "`"), "README does not mention `" + key + "`");
        }
    }
});
