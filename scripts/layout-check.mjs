import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
const browser = await chromium.launch({
  args: [
    "--enable-unsafe-swiftshader",
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
await mkdir("test-results", { recursive: true });
const report = [];
try {
  const context = await browser.newContext({
    viewport: { width: 1920, height: 969 },
    hasTouch: true,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    window.__streams = [];
    const get = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    navigator.mediaDevices.getUserMedia = async (o) => {
      const s = await get(o);
      window.__streams.push(s);
      return s;
    };
  });
  await page.goto("http://127.0.0.1:5174/LUMEN-LIQUID-LIFE/#/experience");
  await page.locator("canvas").waitFor();
  await page.waitForTimeout(1200);
  const box = (selector) => page.locator(selector).boundingBox();
  const noOverlap = (a, b) =>
    a.x + a.width <= b.x + 1 ||
    b.x + b.width <= a.x + 1 ||
    a.y + a.height <= b.y + 1 ||
    b.y + b.height <= a.y + 1;
  const verify = async () => {
    const cam = await box(".camera-preview"),
      stage = await box(".particle-stage"),
      guide = await box(".gesture-guide"),
      header = await box(".topbar"),
      bottom = await box(".bottom-controls"),
      title = await box(".experience-heading");
    assert(cam && stage && guide);
    assert(noOverlap(cam, stage));
    assert(noOverlap(stage, guide));
    assert(noOverlap(cam, title));
    assert(noOverlap(header, guide));
    assert(noOverlap(bottom, guide));
    assert(noOverlap(bottom, cam));
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  };
  await verify();
  await page.screenshot({ path: "test-results/layout-desktop.png" });
  report.push(
    "1920×969 screenshot regions: no preview/title/canvas/guide/header/control overlap",
  );
  await page.evaluate(
    () => (document.querySelector("canvas").__sameRenderer = true),
  );
  const before = await box(".particle-stage");
  const handle = await box("[role=separator]");
  await page.mouse.move(
    handle.x + handle.width / 2,
    handle.y + handle.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(handle.x - 110, handle.y + handle.height / 2, {
    steps: 12,
  });
  await page.mouse.up();
  await page.waitForTimeout(200);
  const after = await box(".particle-stage");
  assert(after.width < before.width - 50);
  await verify();
  assert(
    await page.evaluate(() => {
      const c = document.querySelector("canvas");
      return (
        c.__sameRenderer &&
        Math.abs(c.width - c.getBoundingClientRect().width) < 2
      );
    }),
  );
  const saved = await box(".gesture-guide");
  await page.getByRole("button", { name: "隐藏指南面板" }).click();
  await page.waitForTimeout(150);
  assert((await box(".particle-stage")).width > after.width + 100);
  await page.getByRole("button", { name: "显示指南", exact: true }).click();
  await page.waitForTimeout(150);
  assert(Math.abs((await box(".gesture-guide")).width - saved.width) < 2);
  report.push(
    "Mouse resize, canvas buffer resize without renderer recreation, hide/restore and retained width",
  );
  await page.getByRole("separator").focus();
  await page.keyboard.press("ArrowRight");
  assert((await box(".gesture-guide")).width < saved.width);
  const touch = await box("[role=separator]");
  const cdp = await context.newCDPSession(page);
  const tx = touch.x + touch.width / 2,
    ty = touch.y + touch.height / 2;
  const tw = (await box(".gesture-guide")).width;
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: tx, y: ty }],
  });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: tx + 70, y: ty }],
  });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  assert((await box(".gesture-guide")).width < tw - 30);
  report.push("Touch separator drag and keyboard separator adjustment");
  await page.setViewportSize({ width: 1280, height: 800 });
  await verify();
  await page.screenshot({ path: "test-results/layout-laptop.png" });
  for (const name of [
    "Open Palm",
    "Fist",
    "Pinch",
    "Hands Apart",
    "Hands Together",
  ])
    await page.getByRole("button", { name: new RegExp(name) }).click();
  assert(
    await page
      .locator(".guide-list")
      .evaluate((el) => el.scrollHeight > el.clientHeight),
  );
  await page.getByRole("button", { name: "进入全屏" }).click();
  await page.waitForTimeout(200);
  assert(await page.evaluate(() => Boolean(document.fullscreenElement)));
  await verify();
  await page.getByRole("button", { name: "退出全屏" }).click();
  report.push(
    "1280×800, independent guide scrolling and real Fullscreen API layout",
  );
  await page.getByRole("button", { name: "开启摄像头", exact: true }).click();
  await page.getByRole("button", { name: "允许并开启摄像头" }).click();
  await page.waitForFunction(
    () =>
      /Tracking|No hands|Camera error/.test(
        document.querySelector(".camera-state").textContent,
      ),
    {},
    { timeout: 120000 },
  );
  assert.equal(await page.getByRole("alert").count(), 0);
  assert(
    await page
      .locator(".preview-body video")
      .evaluate(
        (v) =>
          v.srcObject instanceof MediaStream &&
          v.videoWidth > 0 &&
          getComputedStyle(v).transform === "matrix(-1, 0, 0, 1, 0, 0)",
      ),
  );
  const time = await page.locator("video").evaluate((v) => v.currentTime);
  const width = (await box(".particle-stage")).width;
  await page.getByRole("button", { name: "收起摄像头预览" }).click();
  await page.waitForTimeout(500);
  assert(
    await page.evaluate(() =>
      window.__streams.every((s) =>
        s.getTracks().every((t) => t.readyState === "live"),
      ),
    ),
  );
  assert((await page.locator("video").evaluate((v) => v.currentTime)) > time);
  assert.equal((await box(".particle-stage")).width, width);
  await page.getByRole("button", { name: "展开摄像头预览" }).click();
  assert(await page.locator("video").isVisible());
  await page.getByRole("button", { name: "关闭摄像头", exact: true }).click();
  assert(
    await page.evaluate(() =>
      window.__streams.every((s) =>
        s.getTracks().every((t) => t.readyState === "ended"),
      ),
    ),
  );
  report.push(
    "Synthetic camera with real MediaPipe: live mirrored video, collapse keeps stream/video clock running, reopen, stop ends tracks",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await verify();
  await page.screenshot({ path: "test-results/layout-mobile.png" });
  report.push(
    "390×844 touch layout without horizontal overflow or panel occlusion",
  );
  for (const name of ["Breath", "Bloom", "Pulse", "Collapse"])
    await page.getByRole("button", { name: new RegExp("^" + name) }).click();
  assert(
    await page.evaluate(() => document.querySelector("canvas").__sameRenderer),
  );
  assert.deepEqual(errors, []);
  report.push("Four original modes retained, no page errors");
  await writeFile(
    "test-results/layout-report.json",
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
