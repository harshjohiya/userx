import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { previewRoot } from "./serve.mjs";
import { launchBrowser } from "./browser.mjs";

const output = path.join(previewRoot, "review", "reference");
await mkdir(output, { recursive: true });
const browser = await launchBrowser();
const observations = {
  inspectedAt: new Date().toISOString(),
  url: "https://openbua.com/",
  interactions: [],
};
async function settleLazyContent(page) {
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = "auto";
  });
  const height = await page.evaluate(
    () => document.documentElement.scrollHeight,
  );
  for (let y = 0; y < height; y += 700) {
    await page.evaluate(
      (position) => window.scrollTo({ top: position, behavior: "instant" }),
      y,
    );
    await page.waitForTimeout(250);
  }
  await page.evaluate(async () => {
    await Promise.race([
      Promise.all(
        [...document.images]
          .filter((image) => image.complete)
          .map((image) => image.decode().catch(() => {})),
      ),
      new Promise((resolve) => setTimeout(resolve, 1500)),
    ]);
    window.scrollTo({ top: 0, behavior: "instant" });
  });
  await page.waitForTimeout(400);
}
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  await page.goto(observations.url, {
    waitUntil: "networkidle",
    timeout: 60000,
  });
  await settleLazyContent(page);
  await page.screenshot({
    path: path.join(output, "openbua-desktop-full.png"),
    fullPage: true,
  });
  await page.screenshot({
    path: path.join(output, "openbua-desktop-hero.png"),
  });
  for (const [name, heading] of [
    ["use-cases", "The work we take off your plate."],
    ["how-it-works", "From screen share to working agent."],
    ["founder", "Hi, I’m Ali Sharjeel."],
    ["faq", "Before you book."],
  ]) {
    await page
      .getByRole("heading", { name: heading, exact: true })
      .scrollIntoViewIfNeeded();
    await page.waitForTimeout(550);
    await page.screenshot({
      path: path.join(output, `openbua-desktop-${name}.png`),
    });
  }
  // Study rendered behavior only. No source, illustrations or copy are imported.
  await page.getByRole("button", { name: "Watch demo", exact: true }).click();
  await page.getByRole("button", { name: "Pause demo", exact: true }).click();
  observations.interactions.push({
    action: "Play then pause browser demonstration",
    pausedControl: await page
      .getByRole("button", { name: /resume|play/i })
      .allTextContents(),
  });
  for (const label of ["Google Sheets", "Slack", "Carrier Portal"]) {
    await page.getByRole("button", { name: label, exact: true }).click();
    await page.screenshot({
      path: path.join(
        output,
        `openbua-demo-${label.toLowerCase().replaceAll(" ", "-")}.png`,
      ),
    });
    observations.interactions.push({ action: `Inspect ${label} demo view` });
  }
  await page.getByRole("button", { name: "Restart demo", exact: true }).click();
  await page.getByRole("button", { name: "By hand", exact: true }).click();
  await page.screenshot({
    path: path.join(output, "openbua-use-cases-by-hand.png"),
  });
  await page.getByRole("button", { name: /With OpenBUA/ }).click();
  await page
    .getByRole("button", { name: /02.*We build and test your agent/ })
    .click();
  await page.screenshot({ path: path.join(output, "openbua-how-step-2.png") });
  await page.getByRole("button", { name: /03.*Run it with your team/ }).click();
  await page.screenshot({ path: path.join(output, "openbua-how-step-3.png") });
  observations.interactions.push({
    action: "Toggle use-case illustrations and process steps",
  });
  await page
    .getByText("Can we review actions before the agent submits them?", {
      exact: true,
    })
    .click();
  await page.screenshot({ path: path.join(output, "openbua-faq-open.png") });
  await page.locator("footer").scrollIntoViewIfNeeded();
  await page.screenshot({
    path: path.join(output, "openbua-desktop-footer.png"),
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(observations.url, {
    waitUntil: "networkidle",
    timeout: 60000,
  });
  await settleLazyContent(page);
  await page.screenshot({
    path: path.join(output, "openbua-mobile-full.png"),
    fullPage: true,
  });
  await page.screenshot({ path: path.join(output, "openbua-mobile-hero.png") });
  await page.getByRole("button", { name: "Open menu", exact: true }).click();
  await page.screenshot({
    path: path.join(output, "openbua-mobile-navigation.png"),
  });
  observations.interactions.push({
    action: "Open mobile navigation at 390 × 844",
  });
  await writeFile(
    path.join(output, "interaction-observations.json"),
    JSON.stringify(observations, null, 2),
  );
  console.log(JSON.stringify(observations, null, 2));
} finally {
  await browser.close();
}
