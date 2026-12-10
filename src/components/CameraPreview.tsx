import { useEffect, useRef } from "react";
import { Camera, ChevronDown, ChevronUp } from "lucide-react";
import type { CameraStatus } from "../features/tracking/useHandTracking";
export default function CameraPreview({
  stream,
  status,
  onStart,
  collapsed,
  onCollapsedChange,
}: {
  stream: MediaStream | null;
  status: CameraStatus;
  onStart: () => void;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const element = video.current!;
    element.srcObject = stream;
    if (stream) void element.play().catch(() => {});
    return () => {
      element.srcObject = null;
    };
  }, [stream]);
  const busy = status === "requesting" || status === "loading";
  return (
    <aside
      className={`camera-preview ui ${collapsed ? "collapsed" : ""}`}
      aria-label="摄像头预览"
    >
      <div className="preview-header">
        <span>
          <i className={stream ? "live" : ""} />
          {stream ? "Camera On" : "Camera Off"}
        </span>
        <button
          className="icon-button"
          aria-label={collapsed ? "展开摄像头预览" : "收起摄像头预览"}
          aria-expanded={!collapsed}
          onClick={() => onCollapsedChange(!collapsed)}
        >
          {collapsed ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      </div>
      <div className="preview-body" hidden={collapsed}>
        <video
          ref={video}
          autoPlay
          muted
          playsInline
          aria-label="实时镜像摄像头画面"
          className={stream ? "has-stream" : ""}
        />
        {!stream && (
          <div className="preview-placeholder">
            <Camera size={30} strokeWidth={1} />
            <p>{busy ? "正在启动摄像头…" : "让光看见你的双手"}</p>
            <button
              className="control-button"
              disabled={busy}
              onClick={onStart}
            >
              开启摄像头
            </button>
            <small>画面仅在浏览器本地处理</small>
          </div>
        )}
        {stream && <span className="preview-caption">LIVE · MIRRORED</span>}
      </div>
    </aside>
  );
}
