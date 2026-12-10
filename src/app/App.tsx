import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Camera,
  CameraOff,
  Check,
  CircleHelp,
  Expand,
  EyeOff,
  Hand,
  Info,
  Maximize,
  Minimize,
  MousePointer2,
  Move,
  Orbit,
  Radio,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import ParticleField from "../features/particles/ParticleField";
import { useHandTracking } from "../features/tracking/useHandTracking";
import {
  createInteraction,
  initialSettings,
  type Mode,
  type Settings,
} from "../types";
import Dialog from "../components/Dialog";
import CameraPreview from "../components/CameraPreview";
import GestureGuide, { guideWidthBounds } from "../components/GestureGuide";

const modes: {
  id: Mode;
  name: string;
  cn: string;
  description: string;
  icon: typeof Orbit;
}[] = [
  {
    id: "breath",
    name: "Breath",
    cn: "呼吸",
    description: "一呼一吸，万物生长。",
    icon: Orbit,
  },
  {
    id: "bloom",
    name: "Bloom",
    cn: "绽放",
    description: "让光，向你的掌心盛开。",
    icon: Sparkles,
  },
  {
    id: "pulse",
    name: "Pulse",
    cn: "脉冲",
    description: "每一次触碰，都有回响。",
    icon: Radio,
  },
  {
    id: "collapse",
    name: "Collapse",
    cn: "坍缩",
    description: "在引力之间，重新相遇。",
    icon: RotateCcw,
  },
];
const cameraLabels = {
  off: "Camera off",
  requesting: "等待摄像头授权",
  loading: "加载手势模型",
  tracking: "Tracking",
  "no-hands": "No hands",
  error: "Camera error",
};
function Brand({ onClick }: { onClick: () => void }) {
  return (
    <button className="brand" onClick={onClick} aria-label="LUMEN 首页">
      <span className="brand-mark">
        <Orbit size={24} />
      </span>
      <span>
        LUMEN<span className="brand-sub">LIQUID LIFE</span>
      </span>
    </button>
  );
}

export default function App() {
  const [experience, setExperience] = useState(
    location.hash === "#/experience",
  );
  const [mode, setMode] = useState<Mode>("breath");
  const [settings, setSettings] = useState<Settings>(initialSettings);
  const [panel, setPanel] = useState(false),
    [hidden, setHidden] = useState(false);
  const [modal, setModal] = useState<"guide" | "about" | "camera" | null>(null);
  const [fullscreen, setFullscreen] = useState(false),
    [error, setError] = useState("");
  const [guideVisible, setGuideVisible] = useState(true);
  const [cameraCollapsed, setCameraCollapsed] = useState(false);
  const [guideWidth, setGuideWidth] = useState(() =>
    Math.min(
      guideWidthBounds(innerWidth).max,
      Math.max(guideWidthBounds(innerWidth).min, innerWidth * 0.2),
    ),
  );
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const resize = () =>
      setGuideWidth((w) => {
        const b = guideWidthBounds(innerWidth);
        return Math.max(b.min, Math.min(b.max, w));
      });
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  const interaction = useRef(createInteraction());
  const tracking = useHandTracking(interaction);
  const trackStop = useRef(tracking.stop);
  trackStop.current = tracking.stop;
  const current = modes.find((m) => m.id === mode)!;
  const active = tracking.status !== "off" && tracking.status !== "error";
  const loading =
    tracking.status === "requesting" || tracking.status === "loading";
  const fullscreenToggle = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setError("此浏览器暂不支持全屏，可使用浏览器全屏快捷键。");
    }
  }, []);
  useEffect(() => {
    const navigate = () => {
      const next = location.hash === "#/experience";
      setExperience(next);
      setHidden(false);
      setPanel(false);
      if (!next) trackStop.current();
    };
    const fs = () => setFullscreen(Boolean(document.fullscreenElement));
    window.addEventListener("hashchange", navigate);
    document.addEventListener("fullscreenchange", fs);
    return () => {
      window.removeEventListener("hashchange", navigate);
      document.removeEventListener("fullscreenchange", fs);
    };
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        document.querySelector("dialog[open]")
      )
        return;
      if (e.key === "Escape") {
        setHidden(false);
        setPanel(false);
      }
      if (experience && e.key.toLowerCase() === "h") setHidden((v) => !v);
      if (experience && e.key.toLowerCase() === "f") void fullscreenToggle();
      if (experience && /^[1-4]$/.test(e.key))
        setMode(modes[Number(e.key) - 1].id);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [experience, fullscreenToggle]);
  const previousPointer = useRef({ x: 0, y: 0, time: 0 });
  const pointer = (e: React.PointerEvent<HTMLElement>) => {
    if (interaction.current.source === "camera") return;
    if (controlTarget(e.target)) return;
    const rect = stage.current?.getBoundingClientRect();
    if (
      !rect ||
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    )
      return;
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1,
      y = 1 - ((e.clientY - rect.top) / rect.height) * 2,
      now = performance.now();
    const prev = previousPointer.current;
    interaction.current.points = [
      {
        x,
        y,
        openness: 0.5,
        pinch: 0,
        fist: false,
        confidence: 1,
        speed: Math.min(
          4,
          Math.hypot(x - prev.x, y - prev.y) /
            Math.max((now - prev.time) / 1000, 0.016),
        ),
      },
    ];
    interaction.current.lastInput = now;
    previousPointer.current = { x, y, time: now };
  };
  const controlTarget = (target: EventTarget | null) =>
    target instanceof Element &&
    Boolean(
      target.closest(
        "button,a,input,select,dialog,.settings,.camera-preview,.gesture-guide",
      ),
    );
  return (
    <main
      className={`app ${experience ? "experience" : "landing"} ${hidden ? "ui-hidden" : ""}`}
      style={
        {
          "--guide-width": guideVisible ? `${guideWidth}px` : "0px",
        } as React.CSSProperties
      }
      data-guide-visible={guideVisible}
      data-camera-collapsed={cameraCollapsed}
      onPointerMove={pointer}
      onPointerDown={(e) => {
        if (
          controlTarget(e.target) ||
          !stage.current?.contains(e.target as Node)
        )
          return;
        pointer(e);
        interaction.current.pressed = true;
        interaction.current.pulse = 1;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerUp={() => {
        interaction.current.pressed = false;
      }}
      onPointerCancel={() => {
        interaction.current.pressed = false;
      }}
      onLostPointerCapture={() => {
        interaction.current.pressed = false;
      }}
    >
      <div className="ambient" />
      <div className="experience-workspace">
        <div className="particle-stage" ref={stage}>
          <ParticleField
            mode={mode}
            settings={settings}
            interaction={interaction}
            landing={!experience}
            onError={setError}
          />
        </div>
        {experience && (
          <>
            <CameraPreview
              collapsed={cameraCollapsed}
              onCollapsedChange={setCameraCollapsed}
              stream={tracking.stream}
              status={tracking.status}
              onStart={() => setModal("camera")}
            />
            {guideVisible && (
              <GestureGuide
                width={guideWidth}
                onWidth={setGuideWidth}
                onHide={() => setGuideVisible(false)}
                active={tracking.recognized}
              />
            )}
          </>
        )}
      </div>
      <div className="grain" />
      <header className="topbar ui">
        <Brand
          onClick={() => {
            location.hash = "#/";
          }}
        />
        {!experience ? (
          <nav>
            <button onClick={() => setModal("guide")}>
              交互指南 <ArrowRight size={14} />
            </button>
            <button onClick={() => setModal("about")}>
              关于 LUMEN <span className="nav-dot" />
            </button>
          </nav>
        ) : (
          <div className="experience-tools">
            {!guideVisible && (
              <button
                className="control-button reopen-guide"
                onClick={() => setGuideVisible(true)}
              >
                显示指南
              </button>
            )}
            <span
              className={`camera-state ${tracking.status === "tracking" ? "is-live" : ""}`}
              role="status"
            >
              <i />
              {cameraLabels[tracking.status]}
            </span>
            <button
              className="icon-button"
              aria-label="手势指南"
              onClick={() => setModal("guide")}
            >
              <CircleHelp size={18} />
            </button>
            <button
              className="icon-button"
              aria-label={fullscreen ? "退出全屏" : "进入全屏"}
              onClick={fullscreenToggle}
            >
              {fullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
            </button>
            <button
              className="icon-button"
              aria-label="隐藏界面 (H)"
              onClick={() => setHidden(true)}
            >
              <EyeOff size={18} />
            </button>
          </div>
        )}
      </header>
      {!experience ? (
        <>
          <section className="hero ui">
            <div className="eyebrow">
              <span /> AN EXPERIMENT IN LIVING LIGHT
            </div>
            <h1>
              Touch the
              <br />
              <em>living light.</em>
            </h1>
            <p className="hero-cn">用双手，唤醒流动的光。</p>
            <p className="hero-description">
              在手势与光之间，遇见一种新的生命。
              <br />
              一件由你参与、随你呼吸的互动数字艺术作品。
            </p>
            <a className="primary-button" href="#/experience">
              进入光域 <ArrowRight size={18} />
            </a>
            <div className="entry-note">
              <span /> 无需下载 · 鼠标或双手，即可开始
            </div>
          </section>
          <div className="specimen-label ui">
            <span className="specimen-line" />
            <span>
              01 — BREATH<small>自主呼吸中的光生命体</small>
            </span>
          </div>
          <footer className="landing-footer ui">
            <span>A LITTLE MOVEMENT. A LITTLE MAGIC.</span>
            <button onClick={() => setModal("guide")}>
              <span>探索交互方式</span>
              <ArrowDown size={14} />
            </button>
            <span>
              DESIGNED TO FEEL ALIVE <i>✳</i>
            </span>
          </footer>
        </>
      ) : (
        <>
          <div className="experience-heading ui">
            <a href="#/">
              <ArrowLeft size={13} /> 返回首页
            </a>
            <div className="eyebrow">
              LIVING STATE / 0{modes.findIndex((m) => m.id === mode) + 1}
            </div>
            <h1>
              {current.name}
              <span>{current.cn}</span>
            </h1>
            <p>{current.description}</p>
          </div>
          <div className="input-hint ui">
            <span className="hint-icon">
              {active ? <Hand size={17} /> : <MousePointer2 size={15} />}
            </span>
            <span>
              {active
                ? tracking.gesture || "将手掌放在摄像头前"
                : "移动以触碰 · 按住以扰动 · 点击释放脉冲"}
            </span>
          </div>
          <div className="bottom-controls ui">
            <div className="mode-switch" role="group" aria-label="粒子模式">
              {modes.map((m, i) => (
                <button
                  key={m.id}
                  onClick={() => setMode(m.id)}
                  aria-pressed={mode === m.id}
                  className={mode === m.id ? "selected" : ""}
                >
                  <m.icon size={18} />
                  <span>
                    {m.name}
                    <small>{m.cn}</small>
                  </span>
                  <kbd>{i + 1}</kbd>
                </button>
              ))}
            </div>
            <div className="utility-controls">
              <button
                className={`control-button ${active ? "enabled" : ""}`}
                onClick={() => (active ? tracking.stop() : setModal("camera"))}
              >
                {active ? <CameraOff size={16} /> : <Camera size={16} />}
                <span>{active ? "关闭摄像头" : "启用手势"}</span>
              </button>
              <button
                className={`control-button ${panel ? "enabled" : ""}`}
                aria-expanded={panel}
                aria-label="调整参数"
                onClick={() => setPanel((v) => !v)}
              >
                <SlidersHorizontal size={16} />
              </button>
            </div>
          </div>
          <div className="experience-footer ui">
            <span>
              <i /> {settings.theme === "aqua" ? "AQUA LIFE" : "BIOLUMINA"}
              <b> / </b>
              {settings.quality.toUpperCase()}
            </span>
            <button onClick={() => setModal("about")}>
              <Info size={13} /> 关于作品
            </button>
            <span>
              H 隐藏界面 <b>·</b> F 全屏
            </span>
          </div>
          {panel && (
            <aside className="settings ui" aria-label="参数面板">
              <div className="settings-heading">
                <span>调整生命的节奏</span>
                <button
                  className="icon-button"
                  aria-label="关闭参数"
                  onClick={() => setPanel(false)}
                >
                  <X size={16} />
                </button>
              </div>
              <label>
                粒子密度 <span>Density</span>
              </label>
              <div className="segmented">
                {(["low", "medium", "high"] as const).map((q, i) => (
                  <button
                    key={q}
                    aria-pressed={settings.quality === q}
                    onClick={() => setSettings((s) => ({ ...s, quality: q }))}
                  >
                    {["低", "中", "高"][i]}
                  </button>
                ))}
              </div>
              {(
                [
                  ["flow", "流动速度", "Flow"],
                  ["response", "响应强度", "Response"],
                  ["glow", "发光强度", "Glow"],
                ] as const
              ).map(([key, name, en]) => (
                <div className="range-control" key={key}>
                  <label htmlFor={key}>
                    {name}
                    <span>
                      {en} <output>{settings[key]}</output>
                    </span>
                  </label>
                  <input
                    id={key}
                    type="range"
                    min="0"
                    max="100"
                    value={settings[key]}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        [key]: Number(e.target.value),
                      }))
                    }
                  />
                </div>
              ))}
              <label>
                光的色彩<span>Theme</span>
              </label>
              <div className="theme-options">
                {(["aqua", "biolumina"] as const).map((t) => (
                  <button
                    aria-pressed={settings.theme === t}
                    key={t}
                    onClick={() => setSettings((s) => ({ ...s, theme: t }))}
                  >
                    <i className={t} />
                    {t === "aqua" ? "Aqua Life" : "Biolumina"}
                    {settings.theme === t && <Check size={13} />}
                  </button>
                ))}
              </div>
              <button
                className="reset"
                onClick={() => setSettings(initialSettings)}
              >
                <RotateCcw size={12} /> 恢复默认
              </button>
            </aside>
          )}
        </>
      )}
      {hidden && (
        <button className="restore-ui" onClick={() => setHidden(false)}>
          显示界面 <kbd>H</kbd>
        </button>
      )}
      {(error || tracking.message) && (
        <div className="error-message" role="alert">
          <p>{error || tracking.message}</p>
          <button
            onClick={() => {
              setError("");
              tracking.stop();
            }}
          >
            继续鼠标体验
          </button>
          {tracking.message && (
            <button onClick={() => void tracking.start()}>重试摄像头</button>
          )}
        </div>
      )}
      {modal === "guide" && (
        <Dialog title="让光，回应你的动作。" onClose={() => setModal(null)}>
          <p className="dialog-intro">
            开启摄像头，用一只手或双手探索。没有摄像头？鼠标和触控同样可以唤醒它。
          </p>
          <div className="gesture-grid">
            {[
              {
                icon: Move,
                title: "移动手掌",
                description: "引导光的方向，快速移动激起扰动。",
              },
              {
                icon: Hand,
                title: "张开手掌",
                description: "让周围粒子向外舒展、扩散。",
              },
              {
                icon: Orbit,
                title: "握拳与松开",
                description: "握紧蓄能，松开释放一道脉冲。",
              },
              {
                icon: MousePointer2,
                title: "捏合与释放",
                description: "拇指食指相捏形成吸引，松开释放波纹。",
              },
              {
                icon: Expand,
                title: "双手拉开与靠拢",
                description: "改变生命体的尺度，快速拉开触发绽放。",
              },
              {
                icon: MousePointer2,
                title: "鼠标 / 触控",
                description: "移动影响光，按住拖动扰动，点击触发脉冲。",
              },
            ].map((g) => (
              <div className="gesture-card" key={g.title}>
                <g.icon size={26} strokeWidth={1} />
                <h3>{g.title}</h3>
                <p>{g.description}</p>
              </div>
            ))}
          </div>
          <p className="dialog-note">
            请保持光线充足，让完整手掌出现在画面中。桌面端体验更佳。
          </p>
        </Dialog>
      )}
      {modal === "about" && (
        <Dialog title="光，也有生命。" onClose={() => setModal(null)}>
          <div className="about-symbol">
            <Orbit size={64} strokeWidth={0.6} />
          </div>
          <p className="about-lead">LUMEN / 液态生命</p>
          <p className="dialog-intro">
            一件生长在浏览器里的互动数字艺术作品。在呼吸、绽放、脉冲与坍缩之间，探索身体与数字生命的微小联系。
          </p>
          <p className="dialog-intro">
            由 Three.js 实时生成光的形态，MediaPipe
            在浏览器本地识别手部动作。摄像头画面不录制，也不上传；首次使用需要下载识别模型。
          </p>
          <a
            className="text-link"
            href="https://github.com/guanyunshang/LUMEN-LIQUID-LIFE"
            target="_blank"
            rel="noreferrer"
          >
            探索项目源码 <ArrowRight size={14} />
          </a>
          <span className="version">LUMEN — LIQUID LIFE / V1.0</span>
        </Dialog>
      )}
      {modal === "camera" && (
        <Dialog title="用双手，唤醒光。" onClose={() => setModal(null)}>
          <div className="about-symbol">
            <Hand size={60} strokeWidth={0.8} />
          </div>
          <p className="dialog-intro">
            LUMEN
            将使用摄像头识别手部动作。画面仅在你的浏览器本地处理，不录制、不上传。首次开启会加载手势模型，可能需要片刻。
          </p>
          <p className="dialog-note">
            你可以随时关闭摄像头，继续使用鼠标或触控。手机建议优先使用触控。
          </p>
          <button
            className="primary-button wide"
            disabled={loading}
            onClick={() => {
              setModal(null);
              void tracking.start();
            }}
          >
            <Camera size={16} /> 允许并开启摄像头 <ArrowRight size={16} />
          </button>
        </Dialog>
      )}
    </main>
  );
}
