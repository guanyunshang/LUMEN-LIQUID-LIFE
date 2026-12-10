# LUMEN — Liquid Life

用双手，唤醒流动的光。浏览器端互动数字艺术体验，基于 React、TypeScript、Three.js 和 MediaPipe Hand Landmarker。

## 本地开发

需要 Node.js 22+ 与 npm。

```sh
npm ci
npm run dev
```

首次启动或构建会复制 MediaPipe WASM，并从 Google 官方模型仓库下载 Hand Landmarker 模型（约 8 MB）。模型与 WASM 随构建输出静态托管；摄像头画面在浏览器内处理，不录制、不上传。字体来自 Google Fonts，无法访问时使用系统字体。

## 体验

- 首页与 `#/experience` 体验页，四种模式 Breath / Bloom / Pulse / Collapse。
- 鼠标或触控：移动影响粒子，按住拖动持续扰动，点击释放脉冲。
- 摄像头：用户主动开启；手掌移动、张掌、握拳松开、捏合释放、双手距离映射至粒子反馈。首次模型加载可能需要片刻。错误时可继续使用鼠标。
- 参数：低 / 中 / 高粒子密度、Flow、Response、Glow、Aqua Life / Biolumina。
- 快捷键：`1–4` 切换模式，`H` 隐藏界面，`F` 全屏，`Esc` 关闭浮层或恢复界面。
- 摄像头需要 HTTPS 或 localhost。优先近期桌面 Chrome / Edge / Safari；移动端提供触控体验。

## 验证

```sh
npm test
npm run typecheck
npm run build
npm run preview
```

浏览器回归检查（需先启动本地服务器）：

```sh
npx playwright install chromium
# 将 LUMEN_URL 设置为实际 dev / preview 地址（默认端口 5174）
node scripts/browser-check.mjs
node scripts/browser-check.mjs --soak
```

检查包括首页、四模式、参数、浮层、移动布局、模拟摄像头与真实识别模型加载、拒绝权限、摄像头关闭与离页时停止轨道。`--soak` 增加五分钟运行观察与 JS 堆记录。真实手势识别质量、不同摄像头和目标设备帧率仍需实机验证。

## GitHub Pages

仓库：<https://github.com/guanyunshang/LUMEN-LIQUID-LIFE>

目标地址：<https://guanyunshang.github.io/LUMEN-LIQUID-LIFE/>

`vite.config.ts` 中的 `base` 已配置为 `/LUMEN-LIQUID-LIFE/`，页面通过 hash 切换，刷新体验页不会请求不存在的服务器路径。`.github/workflows/pages.yml` 在推送至 `main` 后运行测试、构建和 Pages 部署。仓库 Settings → Pages 的部署源需设为 **GitHub Actions**。若改仓库名，需同步修改 Vite `base`。

## 目录

```text
docs/                         产品需求与视觉规范（原始资料）
src/app/                      页面和交互编排
src/components/               原生 dialog 浮层与焦点管理
src/features/particles/       单一 Three.js 场景、GPU 形态计算
src/features/gestures/        归一化、平滑、迟滞、手势映射及测试
src/features/tracking/        摄像头与模型生命周期
src/styles/                   响应式布局、主题与动态偏好
scripts/                      模型准备和浏览器回归检查
```

UI 通过统一 InteractionState 与渲染层通信，不逐帧更新 React 粒子状态。粒子几何和材质复用；后台暂停绘制与检测；页面卸载销毁 WebGL 资源；返回首页关闭摄像头并保留低密度粒子预览。V1.0 不含账号、后端或云存档。
