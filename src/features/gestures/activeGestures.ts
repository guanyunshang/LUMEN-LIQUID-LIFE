import type { Influence } from "../../types";
export type GestureId =
  "move" | "open" | "fist" | "pinch" | "apart" | "together";
export function activeGestures(
  points: Influence[],
  spread: number,
): GestureId[] {
  const ids = new Set<GestureId>();
  for (const p of points) {
    if (p.speed > 0.15) ids.add("move");
    if (p.fist) ids.add("fist");
    else if (p.pinch > 0.4) ids.add("pinch");
    else if (p.openness > 0.5) ids.add("open");
  }
  if (points.length === 2) {
    if (spread >= 1.05) ids.add("apart");
    else if (spread <= 0.95) ids.add("together");
  }
  return [...ids];
}
