import { useRef, useState } from "react";
import {
  ChevronDown,
  PanelRightClose,
  GripVertical,
  Move,
  Hand,
  Orbit,
  MousePointer2,
  Expand,
  Minimize,
} from "lucide-react";
import type { GestureId } from "../features/gestures/activeGestures";
export const guideWidthBounds = (viewport: number) => ({
  min: viewport <= 760 ? 120 : viewport <= 1050 ? 190 : 220,
  max: Math.max(viewport <= 760 ? 160 : 220, Math.min(440, viewport * 0.3)),
});
const items = [
  {
    id: "move",
    name: "Move Hand",
    cn: "移动手掌",
    icon: Move,
    action: "让手掌在画面中移动；加快移动可增加扰动。",
    feedback: "手掌位置引导局部粒子，移动速度影响旋转扰动。",
  },
  {
    id: "open",
    name: "Open Palm",
    cn: "张开手掌",
    icon: Hand,
    action: "自然张开手指，面向摄像头。",
    feedback: "粒子在掌心周围向外扩散、舒展。",
  },
  {
    id: "fist",
    name: "Fist",
    cn: "握拳",
    icon: Orbit,
    action: "握紧手掌，再缓慢松开。",
    feedback: "握拳吸引聚合，松开后释放脉冲。",
  },
  {
    id: "pinch",
    name: "Pinch",
    cn: "捏合",
    icon: MousePointer2,
    action: "将拇指与食指靠拢，然后分开。",
    feedback: "捏合形成局部吸引，释放时触发波纹。",
  },
  {
    id: "apart",
    name: "Hands Apart",
    cn: "双手拉开",
    icon: Expand,
    action: "让完整双手进入画面，向两侧拉开。",
    feedback: "增加粒子整体尺度；快速拉开触发扩散脉冲。",
  },
  {
    id: "together",
    name: "Hands Together",
    cn: "双手靠拢",
    icon: Minimize,
    action: "让两只手掌逐渐靠近。",
    feedback: "整体收缩，两个影响区域逐渐合并。",
  },
] as const;
export default function GestureGuide({
  width,
  onWidth,
  onHide,
  active,
}: {
  width: number;
  onWidth: (n: number) => void;
  onHide: () => void;
  active: GestureId[];
}) {
  const [open, setOpen] = useState<string[]>(["move"]);
  const drag = useRef<{ x: number; width: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const change = (value: number) => {
    const b = guideWidthBounds(innerWidth);
    onWidth(Math.min(b.max, Math.max(b.min, value)));
  };
  return (
    <aside className="gesture-guide ui" aria-label="手势交互指南">
      <div
        role="separator"
        tabIndex={0}
        aria-label="调整手势指南宽度"
        aria-orientation="vertical"
        aria-valuenow={Math.round(width)}
        aria-valuemin={guideWidthBounds(innerWidth).min}
        aria-valuemax={Math.round(guideWidthBounds(innerWidth).max)}
        className={`guide-resizer ${dragging ? "dragging" : ""}`}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          drag.current = { x: e.clientX, width };
          setDragging(true);
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (drag.current) {
            e.stopPropagation();
            change(drag.current.width + drag.current.x - e.clientX);
          }
        }}
        onPointerUp={(e) => {
          drag.current = null;
          setDragging(false);
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            e.currentTarget.releasePointerCapture(e.pointerId);
        }}
        onPointerCancel={() => {
          drag.current = null;
          setDragging(false);
        }}
        onLostPointerCapture={() => {
          drag.current = null;
          setDragging(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            e.preventDefault();
            change(width + (e.key === "ArrowLeft" ? 16 : -16));
          }
        }}
      >
        <GripVertical size={15} />
      </div>
      <div className="guide-heading">
        <div>
          <small>INTERACTION GUIDE</small>
          <h2>手势交互</h2>
        </div>
        <button
          className="icon-button"
          aria-label="隐藏指南面板"
          onClick={onHide}
        >
          <PanelRightClose size={17} />
        </button>
      </div>
      <p className="guide-intro">动作与光，在此相遇。</p>
      <div className="guide-list">
        {items.map((item) => {
          const expanded = open.includes(item.id),
            recognized = active.includes(item.id);
          return (
            <section
              className={`guide-item ${recognized ? "recognized" : ""}`}
              key={item.id}
              data-gesture={item.id}
            >
              <button
                aria-expanded={expanded}
                aria-controls={`gesture-${item.id}`}
                onClick={() =>
                  setOpen((v) =>
                    expanded
                      ? v.filter((id) => id !== item.id)
                      : [...v, item.id],
                  )
                }
              >
                <item.icon size={18} strokeWidth={1.3} />
                <span>
                  {item.name}
                  <small>
                    {item.cn}
                    {recognized ? " · 已识别" : ""}
                  </small>
                </span>
                <ChevronDown size={14} className={expanded ? "rotated" : ""} />
              </button>
              <div id={`gesture-${item.id}`} hidden={!expanded}>
                <p>
                  <b>动作</b>
                  {item.action}
                </p>
                <p>
                  <b>光的回应</b>
                  {item.feedback}
                </p>
              </div>
            </section>
          );
        })}
      </div>
      <p className="guide-footnote">完整手掌入镜 · 保持光线充足</p>
    </aside>
  );
}
