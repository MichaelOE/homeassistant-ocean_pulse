import { chromium } from "playwright";
import { writeFile } from "node:fs/promises";
const browser = await chromium.launch({
  headless: true,
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1050 },
  });
  await page.goto("http://127.0.0.1:8766/demo.html");
  await page.waitForFunction(
    () => document.querySelector("#card")?.twin?.topSnapshot,
  );
  const png = await page.evaluate(
    () => document.querySelector("#card").twin.topSnapshot,
  );
  await writeFile(
    "custom_components/ocean_pulse/frontend/ocean-top.png",
    Buffer.from(png.split(",")[1], "base64"),
  );
} finally {
  await browser.close();
}
