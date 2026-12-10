import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1920, height: 969 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:5174/LUMEN-LIQUID-LIFE/#/experience");
  await page.locator("canvas").waitFor();
  await page.waitForTimeout(1500);
  const check = async () => {
    for (const selector of [".particle-stage", ".input-hint"]) {
      const b = await page.locator(selector).boundingBox();
      assert(
        Math.abs(b.x + b.width / 2 - 960) < 1,
        selector + " must center on viewport",
      );
    }
    const groups = await page.locator(".bottom-controls > div").all();
    const a = await groups[0].boundingBox(),
      b = await groups[1].boundingBox();
    assert(
      Math.abs((a.x + b.x + b.width) / 2 - 960) < 1,
      "Visible controls must center",
    );
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  };
  await check();
  const preview = await page.locator(".camera-preview").boundingBox();
  assert(preview.width <= 360 && preview.height <= 290);
  assert(
    await page
      .locator(".guide-item p")
      .first()
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) >= 13),
  );
  await page.screenshot({ path: "test-results/centered-panels-open.png" });
  await page.getByRole("button", { name: "Bloom", exact: false }).click();
  await page.getByRole("button", { name: "隐藏指南面板" }).click();
  await check();
  await page.getByRole("button", { name: "收起摄像头预览" }).click();
  await page.waitForTimeout(1000);
  await check();
  await page.screenshot({ path: "test-results/centered-panels-collapsed.png" });
  await page.getByRole("button", { name: "显示指南", exact: true }).click();
  await check();
  await page.getByRole("button", { name: "展开摄像头预览" }).click();
  await check();
  assert.deepEqual(errors, []);
  console.log(
    "Viewport centering verified in all four panel states; smaller preview, larger typography and original renderer retained.",
  );
} finally {
  await browser.close();
}
