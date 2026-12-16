const test = require("node:test");
const assert = require("node:assert/strict");
const { load, lookup } = require("./load");

const ctx = load("src/app/settingsSchema.js", "src/app/settingsStore.js", "src/app/urlSettings.js");
ctx.URLSearchParams = URLSearchParams;
const SCHEMA = lookup(ctx, "SETTINGS_SCHEMA");
const KEY = lookup(ctx, "SETTINGS_STORAGE_KEY");
const { sanitizeSetting, sanitizeSettings, formatSettingLabel, collectSettings, applySettingsToPage,
    loadStoredSettings, saveSettings, forgetStoredSettings, parseSettingsQuery, buildSettingsQuery } = ctx;

const plain = value => JSON.parse(JSON.stringify(value));

function memoryStorage(initial = {}) {
    const data = { ...initial };
    return {
        data,
        getItem: k => (k in data ? data[k] : null),
        setItem: (k, v) => { data[k] = String(v); },
        removeItem: k => { delete data[k]; },
    };
}

// Just enough of a document for collectSettings / applySettingsToPage.
function fakeDocument(values = {}) {
    const elements = {};
    for (const [id, spec] of Object.entries(SCHEMA)) {
        elements[id] = spec.type === "bool" ? { checked: !!values[id] } : { value: values[id] ?? "" };
        if (spec.label) elements[spec.label] = { textContent: "" };
    }
    return { elements, getElementById: id => elements[id] || null };
}

test("numbers are clamped into range and rounded", () => {
    assert.equal(sanitizeSetting(SCHEMA.mutationRate, "0.123"), 0.12);
    assert.equal(sanitizeSetting(SCHEMA.mutationRate, 5), 1);
    assert.equal(sanitizeSetting(SCHEMA.mutationRate, -1), 0);
    assert.equal(sanitizeSetting(SCHEMA.mutationRate, "abc"), undefined);
    assert.equal(sanitizeSetting(SCHEMA.mutationRate, ""), undefined);
});

test("ints snap to the slider step", () => {
    assert.equal(sanitizeSetting(SCHEMA.populationSize, "84"), 80);
    assert.equal(sanitizeSetting(SCHEMA.populationSize, 86), 90);
    assert.equal(sanitizeSetting(SCHEMA.populationSize, 1000), 200);
    assert.equal(sanitizeSetting(SCHEMA.populationSize, 3), 20);
    assert.equal(sanitizeSetting(SCHEMA.replayPackSize, "7"), 7);
});

test("choices, text and booleans", () => {
    assert.equal(sanitizeSetting(SCHEMA.simSpeed, 4), "4");
    assert.equal(sanitizeSetting(SCHEMA.simSpeed, "3"), undefined);
    assert.equal(sanitizeSetting(SCHEMA.course, "endless"), "endless");
    assert.equal(sanitizeSetting(SCHEMA.course, "moon"), undefined);
    assert.equal(sanitizeSetting(SCHEMA.courseSeed, "  highway  "), "highway");
    assert.equal(sanitizeSetting(SCHEMA.courseSeed, "x".repeat(40)).length, 20);
    assert.equal(sanitizeSetting(SCHEMA.courseSeed, "   "), undefined);
    assert.equal(sanitizeSetting(SCHEMA.autoEvolve, "1"), true);
    assert.equal(sanitizeSetting(SCHEMA.autoEvolve, "false"), false);
    assert.equal(sanitizeSetting(SCHEMA.autoEvolve, "yes"), undefined);
});

test("sanitizeSettings keeps only known, valid entries", () => {
    const out = plain(sanitizeSettings({ populationSize: 150, course: "moon", hacker: 1, autoEvolve: true }));
    assert.deepEqual(out, { populationSize: 150, autoEvolve: true });
    assert.deepEqual(plain(sanitizeSettings(null)), {});
    assert.deepEqual(plain(sanitizeSettings([1, 2])), {});
});

test("slider labels use the schema's digits", () => {
    assert.equal(formatSettingLabel(SCHEMA.mutationRate, 0.1), "0.10");
    assert.equal(formatSettingLabel(SCHEMA.populationSize, 80), "80");
});

test("settings survive a save and load through storage", () => {
    const storage = memoryStorage();
    saveSettings({ populationSize: 60, course: "endless", courseRamp: true, junk: 5 }, storage);
    assert.deepEqual(JSON.parse(storage.data[KEY]), { populationSize: 60, course: "endless", courseRamp: true });
    assert.deepEqual(plain(loadStoredSettings(storage)), { populationSize: 60, course: "endless", courseRamp: true });
    forgetStoredSettings(storage);
    assert.deepEqual(plain(loadStoredSettings(storage)), {});
});

test("unreadable stored settings are ignored", () => {
    const warn = ctx.console.warn;
    ctx.console.warn = () => {};
    try {
        assert.deepEqual(plain(loadStoredSettings(memoryStorage({ [KEY]: "{broken" }))), {});
    } finally {
        ctx.console.warn = warn;
    }
});

test("collect and apply round-trip through the page controls", () => {
    const doc = fakeDocument({ mutationRate: "0.25", populationSize: "120", simSpeed: "8", course: "classic",
        courseSeed: "abc", replayPackSize: "5", autoEvolve: true });
    const settings = plain(collectSettings(doc));
    assert.equal(settings.mutationRate, 0.25);
    assert.equal(settings.autoEvolve, true);
    assert.equal(settings.adaptiveMutation, false);

    const target = fakeDocument();
    applySettingsToPage(settings, target);
    assert.equal(target.elements.populationSize.value, "120");
    assert.equal(target.elements.popValue.textContent, "120");
    assert.equal(target.elements.mutationValue.textContent, "0.25");
    assert.equal(target.elements.autoEvolve.checked, true);
});

test("share links read only known query names", () => {
    const settings = plain(parseSettingsQuery("?pop=70&mut=0.3&course=endless&seed=hwy&auto=1&evil=1"));
    assert.deepEqual(settings, { mutationRate: 0.3, populationSize: 70, course: "endless", courseSeed: "hwy", autoEvolve: true });
    assert.deepEqual(plain(parseSettingsQuery("")), {});
    assert.deepEqual(plain(parseSettingsQuery("?pop=lots")), {});
});

test("a share link parses back to the same settings", () => {
    const settings = { populationSize: 80, mutationRate: 0.15, simSpeed: "4", course: "endless",
        courseSeed: "road 7", courseRotate: true, adaptiveMutation: false, replayPackSize: 12 };
    const query = buildSettingsQuery(settings);
    assert.match(query, /^\?mut=0\.15&pop=80&speed=4&course=endless&seed=road\+7&rotate=1&adapt=0&ghosts=12$/);
    assert.deepEqual(plain(parseSettingsQuery(query)), settings);
    assert.equal(buildSettingsQuery({}), "");
});
