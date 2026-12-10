import { describe, it, expect } from "vitest";
import { activeGestures } from "./activeGestures";
import type { Influence } from "../../types";
const palm: Influence = {
  x: 0,
  y: 0,
  openness: 0.8,
  pinch: 0,
  fist: false,
  speed: 0,
  confidence: 1,
};
describe("guide highlights from existing continuous controls", () => {
  it("shows open palm and movement together", () =>
    expect(activeGestures([{ ...palm, speed: 1 }], 1)).toEqual([
      "move",
      "open",
    ]));
  it("prioritizes fist or pinch over open palm", () => {
    expect(activeGestures([{ ...palm, fist: true }], 1)).toEqual(["fist"]);
    expect(activeGestures([{ ...palm, pinch: 0.9 }], 1)).toEqual(["pinch"]);
  });
  it("distinguishes apart and together only for two detected hands", () => {
    expect(activeGestures([palm, palm], 1.2)).toContain("apart");
    expect(activeGestures([palm, palm], 0.8)).toContain("together");
    expect(activeGestures([palm], 1.2)).not.toContain("apart");
    expect(activeGestures([], 1)).toEqual([]);
  });
});
