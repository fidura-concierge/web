// Full-page screenshot of one route at phone size.
// Usage (via `make shot p=/dev/ui o=gallery`): node shot.mjs <path> <out.png> [width] [height]
import { chromium } from "@playwright/test";

const [path = "/", out = "shots/shot.png", width = "390", height = "760"] = process.argv.slice(2);
const base = process.env.BASE_URL ?? "http://frontend:5173";

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: Number(width), height: Number(height) } });
  await page.goto(new URL(path, base).href, { waitUntil: "networkidle" });
  await page.screenshot({ path: out, fullPage: true });
  console.log(`saved ${out}`);
} finally {
  await browser.close();
}
