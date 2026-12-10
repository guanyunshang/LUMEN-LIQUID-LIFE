import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
const base =
  process.env.LUMEN_URL || "http://127.0.0.1:5174/LUMEN-LIQUID-LIFE/";
await mkdir("test-results", { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: [
    "--enable-webgl",
    "--enable-unsafe-swiftshader",
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
const results = [];
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base);
  await page.locator("canvas").waitFor();
  await page.waitForTimeout(1800);
  assert.equal(await page.locator("canvas").count(), 1);
  await page.screenshot({ path: "test-results/landing-desktop.png" });
  await page.getByRole("link", { name: "进入光域" }).click();
  for (const name of ["Breath", "Bloom", "Pulse", "Collapse"]) {
    await page.getByRole("button", { name: new RegExp(name) }).click();
    await page.waitForTimeout(900);
    await page.screenshot({ path: `test-results/${name.toLowerCase()}.png` });
  }
  await page.mouse.move(720, 450);
  await page.mouse.down();
  await page.mouse.move(950, 300, { steps: 15 });
  await page.mouse.up();
  await page.getByRole("button", { name: "调整参数" }).click();
  await page.getByLabel("发光强度").fill("80");
  await page.getByRole("button", { name: "Biolumina" }).click();
  await page.screenshot({ path: "test-results/settings.png" });
  await page.getByRole("button", { name: "关闭参数" }).click();
  await page.keyboard.press("h");
  assert(await page.getByRole("button", { name: "显示界面" }).isVisible());
  await page.keyboard.press("h");
  await page.getByRole("button", { name: "手势指南" }).click();
  assert(await page.getByRole("dialog").isVisible());
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "test-results/mobile.png" });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  for (const button of await page.locator(".bottom-controls button").all()) {
    const b = await button.boundingBox();
    assert(b && b.x >= 0 && b.x + b.width <= 390);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    window.__testStreams = [];
    const original = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    navigator.mediaDevices.getUserMedia = async (c) => {
      const s = await original(c);
      window.__testStreams.push(s);
      return s;
    };
  });
  await page.reload();
  await page.getByRole("button", { name: "启用手势" }).click();
  await page.getByRole("button", { name: "允许并开启摄像头" }).click();
  await page.waitForFunction(
    () =>
      /No hands|Tracking|Camera error/.test(
        document.querySelector(".camera-state")?.textContent || "",
      ),
    {},
    { timeout: 120000 },
  );
  assert(
    !(await page.getByRole("alert").count()),
    "Fake camera and real model should load without errors",
  );
  await page.getByRole("button", { name: "关闭摄像头" }).click();
  assert(
    await page.evaluate(() =>
      window.__testStreams.every((s) =>
        s.getTracks().every((t) => t.readyState === "ended"),
      ),
    ),
  );
  results.push(
    "Camera/model startup, no-hands status, and track stop passed with synthetic camera",
  );
  await page.getByRole("button", { name: "启用手势" }).click();
  await page.getByRole("button", { name: "允许并开启摄像头" }).click();
  await page.getByRole("link", { name: "返回首页" }).click();
  await page.waitForTimeout(300);
  assert(
    await page.evaluate(() =>
      window.__testStreams.every((s) =>
        s.getTracks().every((t) => t.readyState === "ended"),
      ),
    ),
  );
  results.push("Leaving experience during camera startup releases all tracks");
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("Denied", "NotAllowedError");
    };
  });
  await page.goto(`${base}#/experience`);
  await page.reload();
  await page.getByRole("button", { name: "启用手势" }).click();
  await page.getByRole("button", { name: "允许并开启摄像头" }).click();
  await page.getByRole("alert").waitFor();
  assert((await page.getByRole("alert").innerText()).includes("权限被拒绝"));
  await page.getByRole("button", { name: "继续鼠标体验" }).click();
  assert.equal(await page.locator("canvas").count(), 1);
  results.push("Permission denial preserves pointer fallback");
  assert.deepEqual(errors, []);
  results.push(
    "Landing, four modes, pointer drag, settings, guide, keyboard shortcuts, mobile overflow: passed",
  );
  if (process.argv.includes("--soak")) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Performance.enable");
    const metrics = [];
    for (let i = 0; i <= 5; i++) {
      if (i) await page.waitForTimeout(60000);
      const data = await cdp.send("Performance.getMetrics");
      metrics.push({
        minute: i,
        heap: data.metrics.find((m) => m.name === "JSHeapUsedSize")?.value,
      });
      await page
        .getByRole("button", {
          name: new RegExp(["Breath", "Bloom", "Pulse", "Collapse"][i % 4]),
        })
        .click();
      assert.equal(await page.locator("canvas").count(), 1);
      console.log(JSON.stringify(metrics.at(-1)));
    }
    assert.deepEqual(errors, []);
    results.push({
      soak: "5 minutes without page errors or extra canvases",
      metrics,
    });
  }
  console.log(JSON.stringify(results, null, 2));
  await writeFile(
    "test-results/browser-report.json",
    JSON.stringify(results, null, 2),
  );
} finally {
  await browser.close();
}
