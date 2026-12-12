import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

import { CAT_DEPTH_SCALE, hingeAngle, previewPose } from "./hinge.ts";

describe("the front door hinge", () => {
  const rest = { look: 0, opened: 0 };

  test("the cat sits in front of the entire sweep of the Blender panel", () => {
    const model = readFileSync("public/prairie/threshold.bin");
    const eye = 5400;
    let nearestPanel = Infinity;
    let farthestCat = -Infinity;
    for (let i = 0; i < model.readUInt32LE(0); i += 1) {
      const start = 4 + i * 8;
      const material = model.readUInt8(start + 6);
      const hinged = model.readUInt8(start + 7);
      const x = model.readInt16LE(start);
      const y = model.readInt16LE(start + 2);
      if (material === 4) {
        farthestCat = Math.max(farthestCat, (eye + y) * CAT_DEPTH_SCALE);
      } else if (hinged) {
        const radius = Math.hypot(x - 500, y + 50);
        nearestPanel = Math.min(nearestPanel, eye - 50 - radius);
      }
    }
    expect(Number.isFinite(nearestPanel - farthestCat)).toBeTruthy();
    expect(farthestCat).toBeLessThan(nearestPanel);
  });

  test("a second grip moves from the visible hinge and viewpoint", () => {
    const grip = { look: 0, opened: 0.52 };
    const right = previewPose(grip, 8, 375);
    expect(right.opened).toBeCloseTo(0.602);
    expect(right.look).toBeCloseTo(0.0103);
    expect(previewPose(grip, 0, 375)).toStrictEqual(grip);
    expect(previewPose(grip, -8, 375).opened).toBeLessThan(grip.opened);
  });

  test("a 90px reverse pull still brings the door nearly shut on a phone", () => {
    expect(hingeAngle(previewPose(rest, -90, 375).opened)).toBeCloseTo(0.312);
  });

  test("the print and both stops retain their original angles at any width", () => {
    for (const width of [320, 375, 883, 1343]) {
      expect(hingeAngle(previewPose(rest, -width, width).opened)).toBeCloseTo(
        0.312
      );
      expect(hingeAngle(previewPose(rest, 0, width).opened)).toBeCloseTo(1.11);
      expect(hingeAngle(previewPose(rest, width, width).opened)).toBeCloseTo(
        2.25
      );
    }
  });
});
