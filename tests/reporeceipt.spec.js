const { test, expect } = require("@playwright/test");
const { zipSync, strToU8 } = require("fflate");
const fs = require("node:fs/promises");
const vm = require("node:vm");

test("inline application JavaScript parses", async () => {
  const html = await fs.readFile("index.html", "utf8");
  const scripts = [...html.matchAll(/<script>([\\s\\S]*?)<\\/script>/gi)];
  expect(scripts.length).toBeGreaterThan(0);
  for (const match of scripts) new vm.Script(match[1]);
});

test("demo renders a report and exports a visual SVG and metadata-only JSON", async ({ page }, testInfo) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Explore a demo" }).click();
  await expect(page.locator("#projectname")).toHaveText("northstar-dashboard");
  await expect(page.locator("#stats")).toContainText("16");
  await page.getByRole("button", { name: "Share card" }).click();

  const svgDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download SVG" }).click();
  const svg = await svgDownload;
  const svgPath = testInfo.outputPath("share-card.svg");
  await svg.saveAs(svgPath);
  const svgText = await fs.readFile(svgPath, "utf8");
  expect(svgText).toContain("<svg");
  expect(svgText).toContain("northstar-dashboard");

  await page.getByRole("button", { name: "Close" }).click();
  const jsonDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download JSON" }).click();
  const json = await jsonDownload;
  const jsonPath = testInfo.outputPath("report.json");
  await json.saveAs(jsonPath);
  const report = JSON.parse(await fs.readFile(jsonPath, "utf8"));
  expect(report.name).toBe("northstar-dashboard");
  expect(report).not.toHaveProperty("readme");
});

test("analyzes a real nested ZIP locally", async ({ page }, testInfo) => {
  const zip = zipSync({
    "sample-app/package.json": strToU8(JSON.stringify({ name: "sample-app", dependencies: { react: "^18.0.0" } })),
    "sample-app/README.md": strToU8("# PRIVATE_README_SENTINEL"),
    "sample-app/src/main.tsx": strToU8("export const app = true;"),
    "sample-app/src/styles.css": strToU8("body { margin: 0 }"),
    "sample-app/node_modules/ignored/index.js": strToU8("ignored")
  });
  await page.goto("/");
  await page.locator("#file").setInputFiles({
    name: "sample-app.zip",
    mimeType: "application/zip",
    buffer: Buffer.from(zip)
  });
  await expect(page.locator("#projectname")).toHaveText("sample-app");
  await expect(page.locator("#ecosystem")).toContainText("Node.js");
  await expect(page.locator("#languages")).toContainText("TypeScript");
  await expect(page.locator("#tree")).not.toContainText("node_modules");
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download JSON" }).click();
  const download = await downloadEvent;
  const reportPath = testInfo.outputPath("real-report.json");
  await download.saveAs(reportPath);
  const reportText = await fs.readFile(reportPath, "utf8");
  expect(reportText).not.toContain("PRIVATE_README_SENTINEL");
});

test("rejects a malformed archive with a visible error", async ({ page }) => {
  await page.goto("/");
  await page.locator("#file").setInputFiles({
    name: "broken.zip",
    mimeType: "application/zip",
    buffer: Buffer.from("not a zip archive")
  });
  await expect(page.getByRole("alert")).toContainText("ZIP");
});
