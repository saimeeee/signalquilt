// Optional end-to-end check. Supply Playwright plus a Chromium executable.
const { chromium } = require("playwright");
const { strict: assert } = require("node:assert");
const path = require("node:path");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 830 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(pathToFileURL(path.resolve(__dirname, "../index.html")).href);
    await page.waitForSelector(".cell.on");
    if (process.argv.includes("--preview")) {
      const file = path.resolve(__dirname, "../docs/preview.png");
      fs.mkdirSync(path.dirname(file), { recursive: true });
      await page.screenshot({ path: file });
    }
    const stitchCount = () => page.locator(".cell.on").count();
    const baseline = await stitchCount();
    await page.getByRole("button", { name: "Clear", exact: true }).click();
    assert.equal(await stitchCount(), 0);
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    assert.equal(await stitchCount(), baseline);
    const first = await page.getByRole("button", { name: "C5, step 2", exact: true }).boundingBox();
    const fourth = await page.getByRole("button", { name: "C5, step 5", exact: true }).boundingBox();
    await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
    await page.mouse.down();
    await page.mouse.move(fourth.x + fourth.width / 2, fourth.y + fourth.height / 2, { steps: 18 });
    await page.mouse.up();
    assert.equal(await stitchCount(), baseline + 4);
    await page.keyboard.press("Control+z");
    assert.equal(await stitchCount(), baseline);
    const button = page.getByRole("button", { name: "C5, step 1", exact: true });
    const before = await button.getAttribute("aria-pressed");
    await button.click();
    assert.notEqual(before, await button.getAttribute("aria-pressed"));
    await button.press("ArrowRight");
    const next = page.getByRole("button", { name: "C5, step 2", exact: true });
    const original = await next.getAttribute("aria-pressed");
    await page.keyboard.press("Space");
    assert.notEqual(original, await next.getAttribute("aria-pressed"));
    await page.getByRole("button", { name: "Night ferry", exact: true }).click();
    assert.equal(await page.locator("#pattern-title").innerText(), "Night ferry");
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    assert.equal(await page.locator("#pattern-title").innerText(), "Your quilt");
    await page.getByRole("button", { name: "Night ferry", exact: true }).click();
    await page.getByRole("button", { name: "Play loop", exact: true }).click();
    await page.waitForSelector(".playing .play-btn");
    await page.waitForFunction(() => !document.querySelector("#position").textContent.startsWith("01"));
    await page.getByRole("button", { name: "Reed", exact: true }).click();
    await page.getByRole("button", { name: "Stop loop", exact: true }).click();
    const pending = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export WAV" }).click();
    const data = fs.readFileSync(await (await pending).path());
    assert.equal(data.toString("ascii", 0, 4), "RIFF");
    assert.equal(data.readUInt16LE(22), 2);
    await page.getByRole("button", { name: "Quick guide" }).click();
    assert.ok(await page.getByRole("dialog").isVisible());
    await page.keyboard.press("Escape");
    await page.reload();
    assert.equal(await page.locator("#pattern-title").innerText(), "Night ferry");
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(await page.locator(".cell:visible").count(), 64);
    await page.getByRole("button", { name: "Steps 9–16" }).click();
    assert.ok(await page.getByRole("button", { name: "C5, step 16", exact: true }).isVisible());
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (process.argv.includes("--preview")) {
      await page.getByRole("button", { name: "Sunroom", exact: true }).click();
      await page.getByRole("button", { name: "Steps 1–8" }).click();
      await page.screenshot({ path: path.resolve(__dirname, "../docs/mobile.png"), fullPage: true });
    }
    for (const width of [320, 360, 768, 1024]) {
      await page.setViewportSize({ width, height: 800 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Overflow at " + width);
    }
    assert.deepEqual(errors, []);
    console.log("Desktop, mobile, transport, persistence and WAV download passed.");
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
