import { useCallback, useEffect, useRef, useState } from "react";
import type { HandLandmarker } from "@mediapipe/tasks-vision";
import { GestureMapper } from "../gestures/interpret";
import { activeGestures, type GestureId } from "../gestures/activeGestures";
import type { InteractionState } from "../../types";

export type CameraStatus =
  "off" | "requesting" | "loading" | "tracking" | "no-hands" | "error";
const errors: Record<string, string> = {
  NotAllowedError:
    "摄像头权限被拒绝。可在浏览器地址栏重新允许，或继续使用鼠标 / 触控。",
  NotFoundError: "没有找到摄像头。你仍可使用鼠标 / 触控体验。",
  NotReadableError:
    "摄像头被占用或无法读取。请关闭其他使用摄像头的应用后重试。",
  OverconstrainedError: "摄像头不支持当前设置，请换一个设备重试。",
};
export function useHandTracking(
  interaction: React.RefObject<InteractionState>,
) {
  const [status, setStatus] = useState<CameraStatus>("off");
  const [message, setMessage] = useState("");
  const [gesture, setGesture] = useState("");
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [recognized, setRecognized] = useState<GestureId[]>([]);
  const resources = useRef<{
    stream?: MediaStream;
    video?: HTMLVideoElement;
    model?: HandLandmarker;
    timer?: ReturnType<typeof setTimeout>;
  }>({});
  const generation = useRef(0);
  const release = useCallback(() => {
    generation.current++;
    const r = resources.current;
    clearTimeout(r.timer);
    r.stream?.getTracks().forEach((t) => t.stop());
    r.video?.pause();
    if (r.video) r.video.srcObject = null;
    r.model?.close();
    resources.current = {};
    setStream(null);
    setRecognized([]);
    interaction.current.source = "pointer";
    interaction.current.points = [];
    interaction.current.spread = 1;
  }, [interaction]);
  const stop = useCallback(() => {
    release();
    setStatus("off");
    setMessage("");
    setGesture("");
  }, [release]);
  const start = useCallback(async () => {
    release();
    const id = generation.current;
    setMessage("");
    setStatus("requesting");
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setStatus("error");
      setMessage(
        "摄像头需要 HTTPS 或 localhost，以及支持摄像头的浏览器。鼠标 / 触控仍可使用。",
      );
      return;
    }
    let phase = "camera";
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
      if (id !== generation.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      resources.current.stream = stream;
      setStream(stream);
      const video = document.createElement("video");
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      resources.current.video = video;
      await video.play();
      if (id !== generation.current) return;
      phase = "model";
      setStatus("loading");
      const { FilesetResolver, HandLandmarker } =
        await import("@mediapipe/tasks-vision");
      const files = await FilesetResolver.forVisionTasks(
        `${import.meta.env.BASE_URL}mediapipe`,
      );
      if (id !== generation.current) return;
      const options = {
        baseOptions: {
          modelAssetPath: `${import.meta.env.BASE_URL}models/hand_landmarker.task`,
        },
        runningMode: "VIDEO" as const,
        numHands: 2,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      };
      let model: HandLandmarker;
      try {
        model = await HandLandmarker.createFromOptions(files, {
          ...options,
          baseOptions: { ...options.baseOptions, delegate: "GPU" },
        });
      } catch {
        if (id !== generation.current) return;
        model = await HandLandmarker.createFromOptions(files, options);
      }
      if (id !== generation.current) {
        model.close();
        return;
      }
      resources.current.model = model;
      interaction.current.source = "camera";
      const mapper = new GestureMapper();
      let lastVideoTime = -1,
        label = "";
      const detect = () => {
        if (id !== generation.current) return;
        try {
          if (
            !document.hidden &&
            video.readyState >= 2 &&
            video.currentTime !== lastVideoTime
          ) {
            lastVideoTime = video.currentTime;
            const now = performance.now();
            const result = model.detectForVideo(video, now);
            const points = mapper.update(
              result.landmarks.map((landmarks, i) => ({
                landmarks,
                confidence: result.handedness[i]?.[0]?.score ?? 0,
                label: result.handedness[i]?.[0]?.categoryName ?? String(i),
              })),
              interaction.current,
              now,
            );
            setStatus(points.length ? "tracking" : "no-hands");
            const ids = activeGestures(points, interaction.current.spread);
            setRecognized((previous) =>
              previous.join() === ids.join() ? previous : ids,
            );
            const next =
              points.length === 2
                ? "双手 · 拉开或靠拢"
                : points[0]?.fist
                  ? "握拳 · 能量聚合"
                  : (points[0]?.pinch ?? 0) > 0.4
                    ? "捏合 · 局部吸引"
                    : points.length
                      ? "手掌 · 流动扩散"
                      : "";
            if (next !== label) {
              label = next;
              setGesture(next);
            }
          }
          resources.current.timer = setTimeout(
            detect,
            document.hidden ? 250 : 50,
          );
        } catch {
          release();
          setStatus("error");
          setMessage("手部识别中断，请重试摄像头，或继续使用鼠标 / 触控。");
        }
      };
      stream.getVideoTracks()[0]?.addEventListener(
        "ended",
        () => {
          if (id === generation.current) {
            release();
            setStatus("error");
            setMessage("摄像头连接已断开，可重试或继续使用鼠标。");
          }
        },
        { once: true },
      );
      detect();
    } catch (error) {
      if (id !== generation.current) return;
      release();
      setStatus("error");
      setMessage(
        phase === "model"
          ? "手势模型加载失败。请检查网络后重试，鼠标 / 触控仍可使用。"
          : (errors[(error as Error).name] ??
              "摄像头启动失败，请重试或使用鼠标 / 触控。"),
      );
    }
  }, [interaction, release]);
  useEffect(() => release, [release]);
  return { status, message, gesture, start, stop, stream, recognized };
}
