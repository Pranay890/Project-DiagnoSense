const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const path = require("node:path");
const url = "http://127.0.0.1:" + process.argv[2];
const errors = [];
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    p.setDefaultTimeout(25000);
    p.on("pageerror", (err) => errors.push(err.message));
    p.on("response", (res) => {
      if (res.status() >= 400) errors.push(res.status() + " " + res.url());
    });
    await p.goto(url);
    const button = (name, parent = p) =>
      parent.getByRole("button", { name, exact: true });
    const d = p.locator("dialog");
    const input = d.getByLabel("Your input");
    await button("Pause animation").click();
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForFunction(() => {
      const canvas = document.querySelector("canvas");
      const gl = canvas.getContext("webgl");
      const rgba = new Uint8Array(4);
      gl.readPixels(
        canvas.width / 2,
        canvas.height / 2,
        1,
        1,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        rgba,
      );
      return canvas.width === canvas.clientWidth && rgba[3] === 255;
    });
    await p.setViewportSize({ width: 1440, height: 900 });
    await button("Play animation").click();
    await p.getByRole("button", { name: /HbA1c/ }).click();
    await p.locator("h3").filter({ hasText: "HbA1c" }).waitFor();
    await button("Symptoms", p.locator(".switch")).click();
    await p.getByText("Describe what changed").waitFor();
    await button("Try a sample").click();
    assert.match(await input.inputValue(), /headache/);
    await button("Explore", d).click();
    await d.locator(".note").first().waitFor();
    await d.locator(".evidence summary").first().click();
    await d.locator(".evidence mark").first().waitFor();
    await input.fill("What about it?");
    await button("Ask", d).click();
    await d.locator(".answer").nth(1).locator(".note").first().waitFor();
    await button("Start over").click();
    await input.fill("I have chest pain");
    await button("Explore", d).click();
    await d.getByText("Possible emergency").waitFor();
    await p.keyboard.press("Escape");
    await button("Analyze a report").click();
    await d
      .getByLabel("Attach file")
      .setInputFiles(path.resolve(__dirname, "../Data/medical_guidelines.pdf"));
    await button("Confirm and analyze").waitFor();
    assert.ok((await input.inputValue()).length > 30);
    await input.fill("Hemoglobin 10.5 g/dL (12-16)");
    await button("Confirm and analyze").click();
    await d.getByText(/Below printed range/).waitFor();
    await button("Close assistant").click();
    console.log(
      "Motion controls, feature preview, symptoms, citation, follow-up, urgent routing and PDF review passed",
    );
    for (const width of [320, 360, 390, 768, 1440]) {
      await p.setViewportSize({ width, height: 850 });
      const sizes = await p.locator(".hero-bottom button").evaluateAll((els) =>
        els.map((el) => [el.offsetWidth, el.offsetHeight]),
      );
      assert.equal(sizes.length, 2);
      assert.deepEqual(sizes[0], sizes[1]);
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.locator(".heart.still").waitFor();
    await button("Check symptoms").click();
    await d.getByLabel("Duration").fill("Two days");
    await d.getByLabel("Severity").selectOption("Mild");
    await button("Use example", d).click();
    assert.ok(await button("Explore", d).isEnabled());
    assert.ok(await d.evaluate((el) => el.scrollWidth <= el.clientWidth));
    await button("Close assistant").click();
    await button("Menu").click();
    await button("Ask AI", p.locator("nav")).click();
    await input.fill("how do I fix my laptop");
    await button("Ask", d).click();
    await d.getByText(/couldn’t find relevant evidence/).waitFor();
    assert.equal(
      await d.evaluate((el) => el.scrollWidth <= el.clientWidth),
      true,
    );
    await button("Close assistant").click();
    await p.locator("#sources summary").first().click();
    await p.locator("#sources a").first().waitFor();
    await p.locator(".login").click();
    await p.locator("input[name=login]").waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "Phone, reduced motion, abstention, evidence details and clinic login passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
