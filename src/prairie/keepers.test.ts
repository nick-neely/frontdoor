import assert from "node:assert/strict";

import { describe, test } from "vitest";

import { startKeepers } from "./keepers.ts";

const point = (t: number, r: number) => ({
  x: 11 * r * Math.sin(t * 2 * Math.PI),
  y: 1.98,
  z: 7.65 * r * Math.cos(t * 2 * Math.PI),
});
function network() {
  const track = { lap: 60, position: 0 };
  const lamps: Parameters<typeof startKeepers>[1] = Array.from(
    { length: 16 },
    (_, i) => ({
      flash: 0,
      kind: "lamp",
      level: 0.87,
      p: point((i + 0.5) / 16, 1.12),
      s: (60 * (i + 0.5)) / 16,
    })
  );
  const flowers: Parameters<typeof startKeepers>[2] = Array.from(
    { length: 9 },
    (_, i) => ({
      kind: "flower",
      level: 0.85,
      p: point(i / 9, 0.79),
    })
  );
  const keepers = startKeepers(track, lamps, flowers);
  function tick(dt = 0.05, speed = 1.62) {
    track.position =
      (track.position + speed * dt * keepers.limit(dt)) % track.lap;
    keepers.update(dt);
  }
  return { flowers, keepers, lamps, tick, track };
}

describe("railway keepers", () => {
  test("a gust and an individual lamp are different disturbances", () => {
    const { keepers, lamps } = network();
    keepers.blow(lamps[4]);
    assert.deepEqual(
      lamps.filter((l) => l.level === 0),
      [lamps[4]]
    );
    keepers.blow();
    assert.deepEqual(
      lamps.filter((l) => l.level === 0),
      [lamps[0], lamps[1], lamps[2], lamps[4]]
    );
  });

  test("crew members divide the work and the train waits for a light before resuming", () => {
    const { keepers, track, lamps, tick } = network();
    keepers.blow();
    tick();
    const tasks = keepers.crew.map((b) => b.target);
    assert.ok(tasks.includes(lamps[0]));
    assert.equal(new Set(tasks).size, 3);
    for (let j = 0; j < 24; j += 1) {
      tick();
    }
    assert.ok(keepers.stopped);
    const initial = track.position;
    tick();
    assert.equal(initial, track.position);
    for (let j = 0; j < 220; j += 1) {
      tick();
    }
    assert.ok(track.position > initial);
    assert.ok(lamps[0].level > 0.2);
  });

  test("a keeper can abandon a routine refill to tend the upcoming signal", () => {
    const { keepers, lamps, tick } = network();
    lamps[6].level = 0.53;
    lamps[11].level = 0.59;
    tick();
    const previous = keepers.crew.map((b) => b.target);
    keepers.blow(lamps[0]);
    tick();
    const priority = lamps[0].owner;
    assert.ok(priority);
    const abandoned = previous[priority.i];
    assert.ok(abandoned);
    assert.notEqual(abandoned, lamps[0]);
    assert.equal(abandoned.owner, null);
  });

  test("the train and all keepers continue after repeated gusts and varied frame rates", () => {
    for (const dt of [0.016, 0.051, 0.14, 0.28]) {
      const { keepers, lamps, flowers, track, tick } = network();
      let time = 0;
      let next = 5;
      let stalled = 0;
      let maxStall = 0;
      let travel = 0;
      let { position } = track;
      while (time < 390) {
        if (time > next) {
          keepers.blow();
          next += 17.4;
        }
        tick(dt, time % 28 > 14 ? 3.1 : 1.53);
        time += dt;
        travel += (track.position - position + track.lap) % track.lap;
        ({ position } = track);
        const tasks = keepers.crew.map((b) => b.target).filter(Boolean);
        assert.equal(new Set(tasks).size, tasks.length);
        for (const o of [...lamps, ...flowers]) {
          assert.ok(o.level >= 0 && o.level <= 1);
          if (o.owner) {
            assert.equal(o.owner.target, o);
          }
        }
        for (const b of keepers.crew) {
          assert.ok(
            [b.p.x, b.p.y, b.p.z, b.light, b.yaw].every(Number.isFinite)
          );
          assert.ok(b.light >= 0 && b.light <= 1);
        }
        stalled = keepers.stopped ? stalled + dt : 0;
        maxStall = Math.max(maxStall, stalled);
      }
      assert.ok(travel > track.lap * 3);
      assert.ok(maxStall < 16);
      for (const b of keepers.crew) {
        assert.ok(b.deliveries > 8);
      }
    }
  });

  test("a second gust interrupts a transfer and the keeper finishes relighting the lamp", () => {
    const { keepers, lamps, tick } = network();
    const [lamp] = lamps;
    keepers.blow(lamp);
    for (let i = 0; i < 180 && lamp.level < 0.3; i += 1) {
      tick();
    }
    const keeper = lamp.owner;
    assert.ok(keeper);
    assert.equal(keeper.phase, "lighting");
    keepers.blow(lamp);
    tick();
    assert.ok(lamp.level < 0.02);
    assert.equal(lamp.owner, keeper);
    for (let i = 0; i < 20; i += 1) {
      tick();
    }
    assert.ok(lamp.level > 0.95);
    assert.equal(keepers.describe(keeper), `${keeper.name} just lit a lamp.`);
  });
});
