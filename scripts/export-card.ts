import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

async function main() {
  const slug = process.argv[2];
  if (!slug || !/^\d{4}-\d{2}-\d{2}$/.test(slug)) {
    console.error("Usage: npm run export-card -- YYYY-MM-DD");
    process.exit(1);
  }

  const baseUrl = process.env.BASE_URL || "http://localhost:3000";
  const targetUrl = `${baseUrl}/w/${slug}/card`;
  const outDir = path.join(process.cwd(), "public", "cards");
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, `${slug}.png`);

  console.log(`Capturing 1080x1350 card from ${targetUrl} ...`);

  const systemChrome =
    process.env.PLAYWRIGHT_CHROME_PATH ||
    (fs.existsSync("/usr/bin/google-chrome")
      ? "/usr/bin/google-chrome"
      : fs.existsSync("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
        ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
        : undefined);

  const browser = await chromium.launch({
    headless: true,
    ...(systemChrome ? { executablePath: systemChrome } : {}),
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });

  try {
    const context = await browser.newContext({
      viewport: { width: 1080, height: 1350 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();

    await page.goto(targetUrl, { waitUntil: "networkidle", timeout: 30000 });
    await page.waitForSelector('[data-card-root="true"][data-map-ready="true"]', {
      timeout: 15000,
    });
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    // Brief settle pause for final vector label placement
    await page.waitForTimeout(500);

    const card = page.locator('[data-card-root="true"]');
    await card.screenshot({
      path: outPath,
      type: "png",
    });

    console.log(`Saved static PNG card -> ${outPath}`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("Card export failed:", err);
  process.exit(1);
});
