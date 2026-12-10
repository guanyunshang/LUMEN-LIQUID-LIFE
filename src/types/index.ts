export type Mode = "breath" | "bloom" | "pulse" | "collapse";
export type Quality = "low" | "medium" | "high";
export interface Settings {
  quality: Quality;
  flow: number;
  response: number;
  glow: number;
  theme: "aqua" | "biolumina";
}
export interface Influence {
  x: number;
  y: number;
  openness: number;
  pinch: number;
  fist: boolean;
  speed: number;
  confidence: number;
}
export interface InteractionState {
  source: "pointer" | "camera";
  points: Influence[];
  spread: number;
  pulse: number;
  pressed: boolean;
  lastInput: number;
}
export const initialSettings: Settings = {
  quality: "medium",
  flow: 45,
  response: 60,
  glow: 55,
  theme: "aqua",
};
export const createInteraction = (): InteractionState => ({
  source: "pointer",
  points: [],
  spread: 1,
  pulse: 0,
  pressed: false,
  lastInput: 0,
});
