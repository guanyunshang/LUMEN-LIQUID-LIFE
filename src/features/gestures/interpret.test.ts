import { describe, it, expect } from "vitest";
import { GestureMapper, interpretHand, type TrackedHand } from "./interpret";
import { createInteraction } from "../../types";

function hand(open = true, label = "Left", cx = 0.5): TrackedHand {
  const landmarks = Array.from({ length: 21 }, () => ({
    x: cx,
    y: 0.55,
    z: 0,
  }));
  landmarks[0] = { x: cx, y: 0.8, z: 0 };
  [5, 9, 13, 17].forEach((i, j) => {
    landmarks[i] = { x: cx + (j - 1.5) * 0.04, y: 0.6, z: 0 };
  });
  [8, 12, 16, 20].forEach((i, j) => {
    landmarks[i] = { x: cx + (j - 1.5) * 0.04, y: open ? 0.3 : 0.67, z: 0 };
  });
  landmarks[4] = { x: cx - 0.15, y: 0.5, z: 0 };
  return { landmarks, confidence: 0.95, label };
}
describe("continuous hand interpretation", () => {
  it("mirrors camera x coordinates and distinguishes open palms from fists", () => {
    expect(interpretHand(hand(true, "Left", 0.25)).x).toBeCloseTo(0.5);
    expect(interpretHand(hand()).openness).toBeGreaterThan(0.8);
    expect(interpretHand(hand(false)).fist).toBe(true);
  });
  it("produces a release pulse and clears missing or low confidence hands", () => {
    const mapper = new GestureMapper(),
      state = createInteraction();
    mapper.update([hand(false)], state, 100);
    mapper.update([hand(true)], state, 250);
    expect(state.pulse).toBe(1);
    const weak = hand();
    weak.confidence = 0.2;
    mapper.update([weak], state, 300);
    expect(state.points).toHaveLength(0);
    expect(state.spread).toBe(1);
  });
  it("maps two hand distance into expansion and tracks hands by identity across reorder", () => {
    const mapper = new GestureMapper(),
      state = createInteraction();
    mapper.update(
      [hand(true, "Left", 0.2), hand(true, "Right", 0.8)],
      state,
      100,
    );
    const original = state.points[0].x;
    expect(state.spread).toBeGreaterThan(1);
    mapper.update(
      [hand(true, "Right", 0.8), hand(true, "Left", 0.2)],
      state,
      150,
    );
    expect(state.points[1].x).toBeCloseTo(original);
  });
  it("recognizes pinch relative to hand scale", () => {
    const h = hand();
    h.landmarks[4] = { ...h.landmarks[8] };
    expect(interpretHand(h).pinch).toBe(1);
  });
});
