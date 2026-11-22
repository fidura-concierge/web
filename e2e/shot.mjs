// Full-page screenshot of one route at phone size.
// Usage (via `make shot p=/services/cleaning o=cleaning`): node shot.mjs <path> <out.png> [width] [height]
// CLICK=<selector> clicks an element first (e.g. to open a menu); FULL=0 captures only the viewport.
import { chromium } from "@playwright/test";

const [path = "/", out = "shots/shot.png", width = "390", height = "760"] = process.argv.slice(2);
const base = process.env.BASE_URL ?? "http://frontend:5173";

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: Number(width), height: Number(height) } });
  await page.goto(new URL(path, base).href, { waitUntil: "networkidle" });
  if (process.env.CLICK) {
    await page.click(process.env.CLICK);
    await page.waitForTimeout(300);
  }
  await page.screenshot({ path: out, fullPage: process.env.FULL !== "0" });
  console.log(`saved ${out}`);
} finally {
  await browser.close();
}
