import { cp, mkdir, access } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
await mkdir("public/mediapipe", { recursive: true });
await mkdir("public/models", { recursive: true });
await cp("node_modules/@mediapipe/tasks-vision/wasm", "public/mediapipe", {
  recursive: true,
});
const model = "public/models/hand_landmarker.task";
try {
  await access(model);
} catch {
  const url =
    "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Model download failed: ${res.status}`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(`${model}.tmp`));
  const { rename } = await import("node:fs/promises");
  await rename(`${model}.tmp`, model);
}
console.log(
  "MediaPipe WASM and hand model ready (served locally with the app).",
);
