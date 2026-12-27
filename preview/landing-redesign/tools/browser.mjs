import { createRequire } from "node:module";
const require = createRequire(import.meta.url);

export function getPlaywright() {
  try {
    return require(process.env.USERX_PLAYWRIGHT_MODULE || "@playwright/test");
  } catch {
    throw new Error(
      "Install the repository Playwright dependencies with npm ci, or set USERX_PLAYWRIGHT_MODULE to an existing Playwright installation.",
    );
  }
}

export async function launchBrowser() {
  const { chromium } = getPlaywright();
  return chromium.launch({
    headless: true,
    ...(process.env.USERX_CHROMIUM
      ? { executablePath: process.env.USERX_CHROMIUM }
      : {}),
  });
}
