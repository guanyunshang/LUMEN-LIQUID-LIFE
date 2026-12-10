# LUMEN — Codex 第一轮开发总指令

你是 LUMEN（液态生命）项目的创意前端工程师、实时图形开发工程师和交互设计工程师。请直接在当前项目中开发可运行的 V1.0，不要只输出计划或代码片段。

## 1. 开始前
- 检查当前目录、文件和 Git 状态。
- 阅读 `docs/LUMEN_PRD.md` 与 `docs/LUMEN_DESIGN_SPEC.md`。
- 不覆盖用户未提交的修改。
- 检查 React、Vite、TypeScript 是否已初始化；若未初始化，在当前目录初始化，不要创建嵌套项目。
- 先简要报告项目状态和执行顺序，然后继续执行，不需要每个阶段都等待批准。

## 2. V1.0 范围
必须完成：首页、体验页、手势说明浮层、About 浮层、Three.js 液态粒子场、Breath/Bloom/Pulse/Collapse 四种模式、MediaPipe Hand Landmarker、单手/双手位置和基础手势、鼠标/触控备用交互、参数面板、摄像头状态和错误处理、全屏、隐藏 UI、响应式、GitHub Pages 兼容。
不做登录、后端、云同步、社区、多人互动、音频反应、用户作品上传、AI API、复杂粒子编辑器和真实流体求解器。

## 3. 视觉要求
严格遵循 `docs/LUMEN_DESIGN_SPEC.md`。深墨色背景，青绿/薄荷/青蓝为主，少量淡紫和柔粉；有机、流动、半透明、发光、生命感；UI 轻量克制。四种模式必须在形态和运动上有明显差异，不能只换颜色。不得做成 SaaS 后台、游戏 HUD 或廉价赛博朋克模板。

## 4. 技术与架构
使用 React + TypeScript + Vite、Three.js、`@mediapipe/tasks-vision` Hand Landmarker、Lucide React、CSS Variables。若项目已有兼容选型，先检查，不要无理由替换。
建议目录：
- `src/app/`
- `src/pages/`
- `src/components/`
- `src/features/tracking/`
- `src/features/gestures/`
- `src/features/particles/`
- `src/features/controls/`
- `src/styles/`
- `src/types/`
- `src/utils/`

分层：UI、Tracking、Gesture Interpretation、Interaction Mapping、Particle Engine、Settings。UI 不直接操作 Three.js 对象。用统一 InteractionState 传递平滑后的控制数据。不得在 React 高频 state 中逐帧保存粒子坐标。

## 5. 粒子引擎
- Three.js 场景只初始化一次。
- 复用 BufferGeometry、BufferAttribute、材质和 typed arrays。
- 使用单一、可控的 requestAnimationFrame 循环。
- 手势输入要平滑、限幅，带惯性和衰减。
- 无手部输入时保留轻微自主运动。
- 四种模式要有不同的空间结构、运动场和反馈逻辑。
- 提供 Low/Medium/High 质量档位，默认 Medium。
- 页面隐藏时降低/暂停渲染。
- 离开体验页时释放 renderer、geometry、material、texture、监听器和动画循环。
- 不引入高成本真实流体求解器。

## 6. 手部追踪
- 摄像头权限必须由用户主动点击触发。
- 使用浏览器本地手部识别。
- 追踪模块输出标准化手部数据，不直接控制粒子。
- 平滑关键点，处理未检测到手、单手、双手和低置信度。
- 处理权限拒绝、设备不存在/占用、模型加载失败和浏览器不支持。
- 关闭摄像头必须停止所有 MediaStreamTrack。
- 离开体验页必须清理摄像头资源。
- 摄像头失败时仍可切换鼠标/触控模式。
- 如实说明本地处理方式，不做超出实际架构的隐私承诺。

## 7. 手势映射
手部中心坐标→影响点位置；双手中心距离→扩张/收缩；张开程度→排斥/扩散；握拳→聚合/蓄能；拇指食指距离→局部吸引；移动速度→扰动强度。
使用阈值迟滞或状态稳定机制，避免识别在边界反复跳变。优先实现连续控制，不追求手势数量。

## 8. 页面与交互
首页含品牌、标语、简短说明和进入入口，背景粒子预览需控制性能。体验页突出粒子主体；模式切换和状态轻量展示；参数面板默认折叠；手势说明和 About 使用可关闭浮层。
鼠标模式至少支持指针位置影响粒子、按住/拖动产生持续扰动、点击触发脉冲。触控端使用 Pointer Events。

## 9. GitHub Pages
目标托管平台是 GitHub Pages，不使用 Vercel。Vite `base` 必须适配仓库子路径；路由优先 HashRouter；提供 GitHub Actions workflow。未经用户授权不得推送代码或修改远程仓库。不得提交密钥、摄像头数据或个人数据。

## 10. 执行顺序
A. 检查项目并初始化依赖。  
B. 建立设计变量、全局布局和基础 UI。  
C. 实现 Three.js 粒子引擎和四种模式，先用鼠标输入验证视觉。  
D. 接入 MediaPipe 和摄像头追踪。  
E. 实现手势映射、模式切换和参数面板。  
F. 完成异常处理、鼠标/触控降级、全屏和隐藏 UI。  
G. 完成响应式、资源清理和性能档位。  
H. 构建、测试、修复并汇报。

不要每个阶段都停下来等待批准；遇到确实需要用户选择、授权或无法安全决定的事项时再询问。

## 11. 验证
运行 TypeScript 检查、`npm run build`、已配置的 lint 和可执行的浏览器检查。测试摄像头拒绝路径、无摄像头鼠标模式、模式切换和资源释放。无法在当前环境验证真实摄像头时，明确标记为待用户本机验证，不得声称已通过。

## 12. 最终报告
汇报完成页面和功能、主要文件、依赖、本地启动命令、构建与测试结果、需用户实机验证项目、未完成项和下一轮建议。

现在开始检查当前项目并直接开发 LUMEN V1.0，优先交付稳定、流畅、有独立视觉身份的互动体验闭环。
