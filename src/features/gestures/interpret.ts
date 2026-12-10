import type { Influence, InteractionState } from "../../types";
export interface Landmark {
  x: number;
  y: number;
  z: number;
}
export interface TrackedHand {
  landmarks: Landmark[];
  confidence: number;
  label: string;
}
const distance = (a: Landmark, b: Landmark) =>
  Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v));

export function interpretHand(
  hand: TrackedHand,
  previous?: Influence,
  dt = 0.04,
): Influence {
  const p = hand.landmarks;
  const scale = Math.max(distance(p[0], p[9]), 0.02);
  const openness = clamp(
    ([8, 12, 16, 20].reduce((s, i) => s + distance(p[i], p[0]) / scale, 0) / 4 -
      1.05) /
      1.05,
  );
  const pinchDistance = distance(p[4], p[8]) / scale;
  // Different entry/exit thresholds stabilize fist and pinch boundaries.
  const pinch = clamp(
    1 - pinchDistance / (previous && previous.pinch > 0.4 ? 0.65 : 0.48),
  );
  const fist = openness < (previous?.fist ? 0.35 : 0.2);
  const cx = (p[0].x + p[5].x + p[9].x + p[13].x + p[17].x) / 5;
  const cy = (p[0].y + p[5].y + p[9].y + p[13].y + p[17].y) / 5;
  const x = clamp(1 - cx) * 2 - 1,
    y = 1 - clamp(cy) * 2;
  const blend = 1 - Math.exp(-dt * 13);
  return {
    x: previous ? previous.x + (x - previous.x) * blend : x,
    y: previous ? previous.y + (y - previous.y) * blend : y,
    openness: previous
      ? previous.openness + (openness - previous.openness) * blend
      : openness,
    pinch,
    fist,
    confidence: hand.confidence,
    speed: previous
      ? clamp(
          Math.hypot(x - previous.x, y - previous.y) / Math.max(dt, 0.01),
          0,
          4,
        )
      : 0,
  };
}

export class GestureMapper {
  private previous = new Map<string, Influence>();
  private previousDistance: number | undefined;
  private last = 0;
  update(hands: TrackedHand[], state: InteractionState, now: number) {
    const dt = this.last ? clamp((now - this.last) / 1000, 0.01, 0.15) : 0.04;
    this.last = now;
    const next = new Map<string, Influence>();
    const points = hands
      .filter((h) => h.confidence >= 0.5)
      .slice(0, 2)
      .map((h, index) => {
        const key = h.label || String(index);
        const old = this.previous.get(key);
        const point = interpretHand(h, old, dt);
        next.set(key, point);
        if (
          old &&
          ((old.fist && !point.fist) || (old.pinch > 0.5 && point.pinch < 0.2))
        )
          state.pulse = 1;
        return point;
      });
    const dist =
      points.length === 2
        ? Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y)
        : undefined;
    if (
      dist !== undefined &&
      this.previousDistance !== undefined &&
      (dist - this.previousDistance) / dt > 1.8
    )
      state.pulse = 1;
    state.points = points;
    state.spread = dist === undefined ? 1 : clamp(0.65 + dist * 0.5, 0.65, 1.7);
    state.lastInput = now;
    this.previousDistance = dist;
    this.previous = next;
    return points;
  }
}
