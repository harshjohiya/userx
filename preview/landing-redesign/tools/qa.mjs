import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { once } from "node:events";
import path from "node:path";
import { pathToFileURL } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { createPreviewServer, previewRoot } from "./serve.mjs";
import { launchBrowser } from "./browser.mjs";

const report = {
  date: new Date().toISOString(),
  checks: [],
  viewports: [],
  accessibility: [],
  errors: [],
  externalRequests: [],
};
const server = createPreviewServer().listen(0, "127.0.0.1");
await once(server, "listening");
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await launchBrowser();
const output = path.join(previewRoot, "review");
await mkdir(output, { recursive: true });
const check = (label) => {
  report.checks.push(label);
  console.log(`PASS ${label}`);
};

async function audit(page, label) {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"])
    .analyze();
  report.accessibility.push({
    label,
    violations: result.violations.map((item) => ({
      id: item.id,
      impact: item.impact,
      nodes: item.nodes.map((node) => ({
        target: node.target,
        summary: node.failureSummary,
      })),
    })),
    needsManualReview: result.incomplete.map((item) => ({
      id: item.id,
      targets: item.nodes.map((node) => node.target),
    })),
  });
  assert.equal(
    result.violations.length,
    0,
    `${label}: ${JSON.stringify(report.accessibility.at(-1).violations)}`,
  );
}

function listen(page) {
  page.on("pageerror", (error) => report.errors.push(error.message));
  page.on("request", (request) => {
    if (!request.url().startsWith(origin) && !request.url().startsWith("data:"))
      report.externalRequests.push(request.url());
  });
  page.on("console", (message) => {
    if (message.type() === "error") report.errors.push(message.text());
  });
}

try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: "reduce",
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  listen(page);
  await page.goto(origin, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  const loadedFonts = await page.evaluate(() =>
    [...document.fonts]
      .filter((font) => font.status === "loaded")
      .map((font) => font.family.replaceAll('"', "")),
  );
  assert.ok(loadedFonts.includes("Inter"));
  assert.ok(loadedFonts.includes("Instrument Serif"));
  const background = await page.request.get(`${origin}/assets/coastal-sky.png`);
  assert.equal(background.status(), 200);
  check(
    "Inter, Instrument Serif and the original scenic background load locally",
  );
  assert.equal(await page.locator("h1").count(), 1);
  assert.match(
    await page.locator("h1").textContent(),
    /AI builds your app\.UserX verifies it\./,
  );
  assert.equal(
    await page.locator("#play-pause").getAttribute("aria-label"),
    "Play demonstration",
  );
  await page.waitForTimeout(500);
  assert.equal(
    await page.locator(".demo-workspace").getAttribute("data-stage"),
    "0",
  );
  assert.equal(
    await page.evaluate(
      () =>
        document
          .querySelector("#demo")
          .getAnimations({ subtree: true })
          .filter((animation) => animation.playState === "running").length,
    ),
    0,
  );
  check(
    "Reduced motion starts with a complete objective and no autoplay or moving animations",
  );

  const observed = [];
  for (let index = 0; index < 9; index++) {
    assert.equal(
      await page.locator(".demo-workspace").getAttribute("data-stage"),
      String(index),
    );
    observed.push((await page.locator("#stage-caption").textContent()).trim());
    if (index === 2)
      assert.match(
        await page.locator("#approval-button").textContent(),
        /Approve simulated execution/,
      );
    if (index === 3) {
      assert.equal(await page.locator(".saved-task-row").count(), 1);
      assert.equal(await page.locator("#app-toast").isVisible(), true);
    }
    if (index === 5) {
      assert.equal(await page.locator("#verdict").textContent(), "FAIL");
      assert.equal(await page.locator(".saved-peek-body>div").count(), 2);
      assert.match(
        await page.locator("#saved-description").textContent(),
        /2 saved records, expected 1/,
      );
    }
    if (index === 6)
      assert.equal(await page.locator("#repair-editor").isVisible(), true);
    if (index === 8) {
      assert.equal(await page.locator("#verdict").textContent(), "PASS");
      assert.equal(await page.locator(".saved-peek-body>div").count(), 1);
      assert.match(
        await page.locator(".contract-line").textContent(),
        /create-task\.v1/,
      );
    }
    if (index < 8) await page.locator("#next-step").click();
  }
  check(
    "All nine manual stages: approval → visible success → two saved records → developer repair → same-contract fresh retest → PASS",
  );
  report.manualStages = observed;
  await page.locator("#replay").click();
  assert.equal(
    await page.locator(".demo-workspace").getAttribute("data-stage"),
    "0",
  );
  assert.equal(await page.locator("#verdict").textContent(), "UNTESTED");
  check("Replay clears old evidence and verdicts");

  await page.getByRole("tab", { name: /Duplicate submissions/ }).focus();
  await page.keyboard.press("ArrowRight");
  assert.equal(
    await page.locator("#tab-data").getAttribute("aria-selected"),
    "true",
  );
  assert.match(await page.locator("#case-title").textContent(), /Wrong data/);
  await page.keyboard.press("End");
  assert.equal(
    await page.locator("#tab-trace").getAttribute("aria-selected"),
    "true",
  );
  assert.match(
    await page.locator("#case-description").textContent(),
    /summary/,
  );
  await page.keyboard.press("Home");
  assert.equal(
    await page.locator("#tab-duplicate").getAttribute("aria-selected"),
    "true",
  );
  for (const name of ["duplicate", "data", "trace"]) {
    await page.locator(`#tab-${name}`).click();
    await page.locator("#view-ui").click();
    assert.equal(
      await page.locator("#view-ui").getAttribute("aria-pressed"),
      "true",
    );
    assert.match(
      await page.locator("#case-visual").textContent(),
      /Not checked.*UI ONLY.*Saved state is unknown/s,
    );
    assert.doesNotMatch(
      await page.locator("#case-visual").textContent(),
      /PASS/,
    );
    await page.locator("#view-evidence").click();
    assert.match(await page.locator("#case-visual").textContent(), /FAIL/);
    assert.equal(await page.locator(".mini-data-line").count(), 2);
  }
  check(
    "Three use cases, keyboard tab navigation and UI-only / independent-evidence comparisons",
  );

  const question = page.locator(".faq-list summary").first();
  await question.focus();
  await page.keyboard.press("Enter");
  assert.equal(
    await page.locator(".faq-list details").first().getAttribute("open"),
    "",
  );
  await page.keyboard.press("Enter");
  assert.equal(
    await page.locator(".faq-list details").first().getAttribute("open"),
    null,
  );
  check("Native FAQ disclosures open and close by keyboard");

  assert.equal(await page.locator(".button-gated").isDisabled(), true);
  assert.equal(
    await page.locator('a[href$=".zip"],a[href$=".exe"]').count(),
    0,
  );
  assert.match(
    await page.locator("#release-gate").textContent(),
    /Awaiting release clearance/,
  );
  const checksum = await page.request.get(`${origin}/checksums.txt`);
  assert.equal(checksum.status(), 200);
  assert.match(
    await checksum.text(),
    /cc13bbbb5f547972e88448edaba11cfff16d5104aabc1f11f16bb173ca58650f/,
  );
  await page.locator(".checksum-detail summary").click();
  await page.locator("#copy-checksum").click();
  await page.waitForFunction(
    () => document.getElementById("copy-status").textContent === "Copied.",
  );
  assert.equal(await page.locator("#copy-status").textContent(), "Copied.");
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    "cc13bbbb5f547972e88448edaba11cfff16d5104aabc1f11f16bb173ca58650f",
  );
  check(
    "Download stays disabled; no executable link; checksum metadata and copy control work",
  );

  for (let index = 0; index < 5; index++)
    await page.locator("#next-step").click();
  for (const width of [320, 390, 768, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: width < 600 ? 844 : 1000 });
    const metrics = await page.evaluate(() => ({
      width: innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      brokenImages: [...document.images]
        .filter((img) => !img.complete || img.naturalWidth === 0)
        .map((img) => img.src),
    }));
    assert.equal(
      metrics.scrollWidth <= width,
      true,
      `Horizontal overflow at ${width}`,
    );
    assert.equal(metrics.brokenImages.length, 0);
    const evidenceInsideApp = await page.evaluate(() => {
      const evidence = document
        .getElementById("saved-state-peek")
        .getBoundingClientRect();
      const app = document
        .querySelector(".demo-application")
        .getBoundingClientRect();
      return (
        evidence.bottom < app.bottom &&
        evidence.left >= app.left &&
        evidence.right <= app.right
      );
    });
    assert.equal(
      evidenceInsideApp,
      true,
      `Evidence readout overlaps the controls at ${width}px`,
    );
    if (width <= 820) {
      const menu = page.getByRole("button", { name: "Open menu", exact: true });
      await menu.click();
      assert.equal(await page.locator("#mobile-nav").isVisible(), true);
      await page.keyboard.press("Escape");
      assert.equal(await page.locator("#mobile-nav").isVisible(), false);
      assert.equal(
        await page.evaluate(
          () =>
            document.activeElement === document.querySelector(".menu-toggle"),
        ),
        true,
      );
      await menu.click();
      await page
        .locator("#mobile-nav")
        .getByRole("link", { name: "Use cases", exact: true })
        .click();
      assert.equal(await page.locator("#mobile-nav").isVisible(), false);
    }
    report.viewports.push(metrics);
  }
  check(
    "Responsive layout and images at 320, 390, 768, 1280, 1440 and 1920px; mobile menu link and Escape behavior",
  );

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.locator("#replay").click();
  await page.locator("#tab-duplicate").click();
  for (let index = 0; index < 5; index++)
    await page.locator("#next-step").click();
  await audit(page, "desktop failure state");
  for (let index = 0; index < 3; index++)
    await page.locator("#next-step").click();
  await audit(page, "desktop passed state");
  await page.setViewportSize({ width: 390, height: 844 });
  await audit(page, "mobile passed state");

  for (const file of ["index.html", "docs.html", "evidence.html"]) {
    await page.goto(`${origin}/${file}`, { waitUntil: "networkidle" });
    assert.equal(await page.locator("main").count(), 1);
    const badAnchors = await page
      .locator('a[href^="#"]')
      .evaluateAll((links) =>
        links
          .map((link) => link.getAttribute("href"))
          .filter(
            (href) => href !== "#" && !document.getElementById(href.slice(1)),
          ),
      );
    assert.deepEqual(badAnchors, []);
    const localLinks = await page
      .locator("a[href]")
      .evaluateAll((links) => [
        ...new Set(
          links
            .map((link) => link.getAttribute("href"))
            .filter((href) => !/^(?:https?:|#)/.test(href)),
        ),
      ]);
    for (const href of localLinks) {
      const url = new URL(href, `${origin}/${file}`);
      const response = await page.request.get(url.href);
      assert.equal(
        response.status(),
        200,
        `Broken local link ${file}: ${href}`,
      );
    }
    if (file !== "index.html") await audit(page, file);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
  }
  check(
    "Local page links, anchor targets, documentation, evidence and checksum routes",
  );
  check(
    "Zero axe violations across five rendered states/pages (WCAG A/AA and best-practice rules)",
  );

  const offlineContext = await browser.newContext({ reducedMotion: "reduce" });
  const offline = await offlineContext.newPage();
  await offline.goto(pathToFileURL(path.join(previewRoot, "index.html")).href);
  for (let index = 0; index < 5; index++)
    await offline.locator("#next-step").click();
  assert.equal(await offline.locator("#verdict").textContent(), "FAIL");
  await offlineContext.close();
  const noScriptContext = await browser.newContext({
    javaScriptEnabled: false,
  });
  const noScript = await noScriptContext.newPage();
  await noScript.goto(origin);
  assert.equal(await noScript.locator(".noscript-note").isVisible(), true);
  await noScriptContext.close();
  check(
    "Direct-file offline playback works; JavaScript-disabled visitors receive an evidence walkthrough link",
  );

  // Exercise the actual animation clock, not a sped-up test-only state machine.
  const motionContext = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: "no-preference",
  });
  const motion = await motionContext.newPage();
  listen(motion);
  await motion.goto(origin, { waitUntil: "networkidle" });
  await motion.locator("#watch-demo").click();
  await motion.waitForTimeout(900);
  const typing = await motion.locator("#objective-text").textContent();
  assert.ok(typing.trim().length > 0 && typing.length < 46);
  await motion
    .getByRole("button", { name: "Pause demonstration", exact: true })
    .click();
  const frozen = await motion.locator("#objective-text").textContent();
  const frozenStage = await motion
    .locator(".demo-workspace")
    .getAttribute("data-stage");
  const frozenProgress = await motion
    .locator("#playback-progress")
    .getAttribute("style");
  await motion.waitForTimeout(600);
  assert.equal(await motion.locator("#objective-text").textContent(), frozen);
  assert.equal(
    await motion.locator(".demo-workspace").getAttribute("data-stage"),
    frozenStage,
  );
  assert.equal(
    await motion.locator("#playback-progress").getAttribute("style"),
    frozenProgress,
  );
  check("Real typing animation and pause freeze text, stage and progress");
  await motion
    .getByRole("button", { name: "Play demonstration", exact: true })
    .click();
  console.log("Running the full nine-stage playback at its authored timing…");
  await motion.waitForFunction(
    () => document.getElementById("verdict").textContent === "PASS",
    undefined,
    { timeout: 55000 },
  );
  assert.equal(await motion.locator(".saved-peek-body>div").count(), 1);
  assert.equal(
    await motion.locator(".demo-workspace").getAttribute("data-stage"),
    "8",
  );
  check("Full animation reaches PASS through the authored nine-stage sequence");
  await motion.locator("#replay").click();
  assert.equal(
    await motion.locator(".demo-workspace").getAttribute("data-stage"),
    "0",
  );
  await motion
    .getByRole("button", { name: "Pause demonstration", exact: true })
    .click();
  await motionContext.close();
  await context.close();

  assert.deepEqual(
    report.externalRequests,
    [],
    "Landing page made external requests",
  );
  assert.deepEqual(report.errors, [], "Browser errors");
  check("No external website requests or browser console/runtime errors");
  report.status = "PASS";
} catch (error) {
  report.status = "FAIL";
  report.failure = error.stack;
  throw error;
} finally {
  await writeFile(
    path.join(output, "qa-results.json"),
    JSON.stringify(report, null, 2),
  );
  await browser.close();
  server.close();
}
