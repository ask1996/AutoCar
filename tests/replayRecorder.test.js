const test = require("node:test");
const assert = require("node:assert/strict");
const { load, lookup } = require("./load");

const ctx = load("src/app/config.js", "src/app/replayRecorder.js");
const { capturePack, captureTraffic, isValidReplayFrames, isValidPackEntry } = ctx;

const car = (x, y, angle = 0, damaged = false) => ({ x, y, angle, damaged });

test("capturePack keeps the furthest cars, leader excluded, as rounded tuples", () => {
    const leader = car(100, -500);
    const list = [car(10.123, -100, 0.12345), leader, car(20, -300, 0, true), car(30, 50)];
    const pack = capturePack(list, leader, 2);
    assert.deepEqual(JSON.parse(JSON.stringify(pack)), [[20, -300, 0, 1], [10.1, -100, 0.123, 0]]);
});

test("capturePack with size 0 records nothing", () => {
    assert.equal(capturePack([car(0, 0), car(1, 1)], null, 0).length, 0);
});

test("captureTraffic records only traffic near the leader", () => {
    const range = lookup(ctx, "REPLAY_TRAFFIC_RANGE");
    const leader = car(0, -2000);
    const traffic = [car(50, -2000 + range), car(60, -2000 - range - 1), car(70.06, -2100)];
    const out = JSON.parse(JSON.stringify(captureTraffic(traffic, leader)));
    assert.deepEqual(out, [[50, -2000 + range], [70.1, -2100]]);
});

test("isValidPackEntry wants four numbers", () => {
    assert.equal(isValidPackEntry([1, 2, 0.5, 0]), true);
    assert.equal(isValidPackEntry([1, 2, 0.5]), false);
    assert.equal(isValidPackEntry([1, 2, "0.5", 0]), false);
});

test("isValidReplayFrames accepts old and new replay formats", () => {
    assert.equal(isValidReplayFrames([{ x: 1, y: 2, angle: 0 }]), true, "no pack, no traffic");
    assert.equal(isValidReplayFrames([{ x: 1, y: 2, angle: 0, pack: [[1, 2, 0, 1]], traffic: [[3, 4]] }]), true);
});

test("isValidReplayFrames rejects empty or malformed replays", () => {
    assert.equal(isValidReplayFrames([]), false);
    assert.equal(isValidReplayFrames({ x: 1, y: 2, angle: 0 }), false);
    assert.equal(isValidReplayFrames([{ x: 1, y: 2 }]), false);
    assert.equal(isValidReplayFrames([{ x: 1, y: 2, angle: 0, pack: [[1, 2]] }]), false);
    assert.equal(isValidReplayFrames([{ x: 1, y: 2, angle: 0, traffic: [[1, NaN]] }]), false);
});
