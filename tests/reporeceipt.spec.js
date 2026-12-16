const { test, expect } = require("@playwright/test");
const { zipSync, strToU8 } = require("fflate");
const fs = require("node:fs/promises");
const vm = require("node:vm");

function makeZip(files, options = {}) {
  const input = Object.fromEntries(Object.entries(files).map(([name, value]) => [
    name, value instanceof Uint8Array ? value : strToU8(value)
  ]));
  return zipSync(input, options);
}
function locateRecords(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("EOCD not found in test ZIP");
  return { view, eocd, central: view.getUint32(eocd + 16, true) };
}
async function upload(page, bytes, name = "fixture.zip") {
  await page.locator("#file").setInputFiles({
    name, mimeType: "application/zip", buffer: Buffer.from(bytes)
  });
}

test("external application script and stylesheet are linked correctly", async () => {
  const html = await fs.readFile("index.html", "utf8");
  const app = await fs.readFile("app.js", "utf8");
  expect(html).toContain('src="app.js"');
  expect(html).toContain('href="styles.css"');
  expect(app).toContain('"use strict"');
  new vm.Script(app);
});

test("demo renders and exports SVG plus metadata-only JSON", async ({ page }, testInfo) => {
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

test("analyzes a nested ZIP locally and never exports README contents", async ({ page }, testInfo) => {
  const zip = makeZip({
    "sample-app/package.json": JSON.stringify({ name: "sample-app", dependencies: { react: "^18.0.0" } }),
    "sample-app/README.md": "# PRIVATE_README_SENTINEL",
    "sample-app/src/main.tsx": "export const app = true;",
    "sample-app/src/styles.css": "body { margin: 0 }",
    "sample-app/node_modules/ignored/index.js": "ignored"
  });
  await page.goto("/");
  await upload(page, zip, "sample-app.zip");
  await expect(page.locator("#projectname")).toHaveText("sample-app");
  await expect(page.locator("#ecosystem")).toContainText("Node.js");
  await expect(page.locator("#filetypes")).toContainText("TypeScript");
  await expect(page.locator("#tree")).not.toContainText("node_modules");
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download JSON" }).click();
  const download = await downloadEvent;
  const reportPath = testInfo.outputPath("real-report.json");
  await download.saveAs(reportPath);
  expect(await fs.readFile(reportPath, "utf8")).not.toContain("PRIVATE_README_SENTINEL");
});

test("rejects a non-ZIP and a truncated ZIP with visible errors", async ({ page }) => {
  await page.goto("/");
  await upload(page, Buffer.from("not a zip archive"), "broken.zip");
  await expect(page.getByRole("alert")).toContainText("ZIP");
  const valid = makeZip({ "project/index.js": "console.log('ok')" });
  await upload(page, valid.slice(0, -8), "truncated.zip");
  await expect(page.getByRole("alert")).toContainText(/complete|end record/i);
});

test("rejects a central directory whose entry count is inconsistent", async ({ page }) => {
  const zip = makeZip({ "project/index.js": "ok" });
  const { view, eocd } = locateRecords(zip);
  view.setUint16(eocd + 8, 2, true);
  view.setUint16(eocd + 10, 2, true);
  await page.goto("/");
  await upload(page, zip);
  await expect(page.getByRole("alert")).toContainText("central directory");
});

test("rejects traditional, strong, and central-directory encryption flags", async ({ page }) => {
  for (const bit of [1, 64, 8192]) {
    const zip = makeZip({ "project/package.json": '{"dependencies":{"x":"1"}}' });
    const { view, central } = locateRecords(zip);
    const local = view.getUint32(central + 42, true);
    view.setUint16(central + 8, view.getUint16(central + 8, true) | bit, true);
    view.setUint16(local + 6, view.getUint16(local + 6, true) | bit, true);
    await page.goto("/");
    await upload(page, zip);
    await expect(page.getByRole("alert")).toContainText("Encrypted ZIP");
  }
});
test("detects CRC corruption in a root manifest", async ({ page }) => {
  const zip = makeZip({ "project/package.json": '{"dependencies":{"x":"1"}}' });
  const { view, central } = locateRecords(zip);
  view.setUint32(central + 16, view.getUint32(central + 16, true) ^ 1, true);
  await page.goto("/");
  await upload(page, zip);
  await expect(page.getByRole("alert")).toContainText(/CRC integrity/i);
});

test("uses the root package manifest instead of a nested workspace manifest", async ({ page }) => {
  const zip = makeZip({
    "monorepo/package.json": JSON.stringify({ dependencies: { rootDependency: "1" } }),
    "monorepo/packages/child/package.json": JSON.stringify({ dependencies: { childOnlyDependency: "1" } }),
    "monorepo/packages/child/index.js": "export {}"
  });
  await page.goto("/");
  await upload(page, zip, "monorepo.zip");
  await expect(page.locator("#projectname")).toHaveText("monorepo");
  await expect(page.locator("#ecosystem")).toContainText("rootDependency");
  await expect(page.locator("#ecosystem")).not.toContainText("childOnlyDependency");
});

test("skips traversal paths and reports that filtering happened", async ({ page }) => {
  const zip = makeZip({
    "../outside.js": "bad",
    "project/src/index.js": "good"
  });
  await page.goto("/");
  await upload(page, zip, "project.zip");
  await expect(page.locator("#projectname")).toHaveText("project");
  await expect(page.locator("#tree")).not.toContainText("outside.js");
  await expect(page.locator("#subtitle")).toContainText("unsafe paths skipped");
});

test("rejects a manifest whose decompressed size contradicts its ZIP metadata", async ({ page }) => {
  const zip = makeZip({ "project/package.json": '{"dependencies":{"sample":"1"}}' });
  const { view, central } = locateRecords(zip);
  view.setUint32(central + 24, 1, true);
  await page.goto("/");
  await upload(page, zip);
  await expect(page.getByRole("alert")).toContainText(/expanded beyond|actual size/i);
});

test("does not silently include a file above the per-file safety limit", async ({ page }) => {
  const large = new Uint8Array(26 * 1024 * 1024);
  const zip = makeZip({ "project/big.bin": large, "project/src/index.js": "ok" });
  await page.goto("/");
  await upload(page, zip, "large-entry.zip");
  await expect(page.locator("#projectname")).toHaveText("project");
  await expect(page.locator("#subtitle")).toContainText("1 large files omitted");
  await expect(page.locator("#tree")).not.toContainText("big.bin");
});

test("renders correctly at a narrow mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  await page.getByRole("button", { name: "Explore a demo" }).click();
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    page: document.documentElement.scrollWidth
  }));
  expect(dimensions.page).toBeLessThanOrEqual(dimensions.viewport);
});

test("the application makes no third-party network requests during ZIP analysis", async ({ page }) => {
  const external = [];
  page.on("request", request => {
    if (!request.url().startsWith("http://127.0.0.1:4173/")) external.push(request.url());
  });
  await page.goto("/");
  const zip = makeZip({
    "private-project/package.json": JSON.stringify({ dependencies: { localOnly: "1" } }),
    "private-project/src/app.js": "const privateSource = true;"
  });
  await upload(page, zip, "private-project.zip");
  await expect(page.locator("#projectname")).toHaveText("private-project");
  expect(external).toEqual([]);
});
test("share dialog exposes dialog semantics and closes with Escape", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Explore a demo" }).click();
  await page.getByRole("button", { name: "Share card" }).click();
  const dialog = page.getByRole("dialog", { name: "Your project, share-ready." });
  await expect(dialog).toBeVisible();
  await expect(page.getByRole("button", { name: "Close" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "Share card" })).toBeFocused();
});

test("rejects a local ZIP header whose filename disagrees with the central directory", async ({ page }) => {
  const zip = makeZip({ "project/package.json": '{"dependencies":{"x":"1"}}' });
  const { view, central } = locateRecords(zip);
  const local = view.getUint32(central + 42, true);
  zip[local + 30] ^= 1;
  await page.goto("/");
  await upload(page, zip);
  await expect(page.getByRole("alert")).toContainText("name does not match");
});

test("rejects ZIP64 and multi-disk archive markers explicitly", async ({ page }) => {
  const zip64 = makeZip({ "project/a.js": "x" });
  const z = locateRecords(zip64);
  z.view.setUint16(z.eocd + 8, 0xffff, true);
  z.view.setUint16(z.eocd + 10, 0xffff, true);
  await page.goto("/");
  await upload(page, zip64, "zip64.zip");
  await expect(page.getByRole("alert")).toContainText("ZIP64");
  const multi = makeZip({ "project/a.js": "x" });
  const m = locateRecords(multi);
  m.view.setUint16(m.eocd + 4, 1, true);
  await upload(page, multi, "multi-disk.zip");
  await expect(page.getByRole("alert")).toContainText("Multi-disk");
});

test("enforces entry-count and total-expanded-size limits from directory metadata", async ({ page }) => {
  const many = makeZip({ "project/a.js": "x" });
  const a = locateRecords(many);
  a.view.setUint16(a.eocd + 8, 15001, true);
  a.view.setUint16(a.eocd + 10, 15001, true);
  await page.goto("/");
  await upload(page, many, "too-many.zip");
  await expect(page.getByRole("alert")).toContainText("15,000");
  const huge = makeZip({ "project/a.js": "x" });
  const b = locateRecords(huge);
  b.view.setUint32(b.central + 24, 201 * 1024 * 1024, true);
  await upload(page, huge, "too-large-expanded.zip");
  await expect(page.getByRole("alert")).toContainText("200 MB");
});

test("rejects unsupported compression when reading the root manifest", async ({ page }) => {
  const zip = makeZip({ "project/package.json": '{"dependencies":{"x":"1"}}' });
  const { view, central } = locateRecords(zip);
  const local = view.getUint32(central + 42, true);
  view.setUint16(central + 10, 99, true);
  view.setUint16(local + 8, 99, true);
  await page.goto("/");
  await upload(page, zip);
  await expect(page.getByRole("alert")).toContainText("Unsupported ZIP compression method");
});

test("escapes untrusted dependency names instead of rendering them as HTML", async ({ page }) => {
  const dangerous = '<img src=x onerror="window.__xss=1">';
  const zip = makeZip({ "project/package.json": JSON.stringify({ dependencies: { [dangerous]: "1" } }) });
  await page.goto("/");
  await upload(page, zip);
  await expect(page.locator("#projectname")).toHaveText("project");
  expect(await page.locator("#ecosystem img").count()).toBe(0);
  expect(await page.evaluate(() => window.__xss || 0)).toBe(0);
});

test("supports a flat ZIP without a wrapper folder and an empty ZIP", async ({ page }) => {
  const flat = makeZip({
    "package.json": JSON.stringify({ dependencies: { flatRoot: "1" } }),
    "src/app.js": "export {}"
  });
  await page.goto("/");
  await upload(page, flat, "flat-project.zip");
  await expect(page.locator("#projectname")).toHaveText("flat-project");
  await expect(page.locator("#ecosystem")).toContainText("flatRoot");
  const empty = makeZip({});
  await upload(page, empty, "empty-project.zip");
  await expect(page.locator("#projectname")).toHaveText("empty-project");
  await expect(page.locator("#filetypes")).toContainText("No recognizable source files");
});

test("handles a JSON null manifest without crashing the report", async ({ page }) => {
  const zip = makeZip({
    "project/package.json": "null",
    "project/src/app.js": "export {}"
  });
  await page.goto("/");
  await upload(page, zip);
  await expect(page.locator("#projectname")).toHaveText("project");
  await expect(page.locator("#stats")).toContainText("Dependencies");
});

test("counts recognized file types without treating extensionless files as languages", async ({ page }) => {
  const zip = makeZip({
    "project/LICENSE": "MIT",
    "project/Makefile": "all:",
    "project/src/app.js": "export {}"
  });
  await page.goto("/");
  await upload(page, zip);
  const typeStat = page.locator("#stats .stat").nth(1);
  await expect(typeStat).toContainText("File types");
  await expect(typeStat).toContainText("1");
  await expect(page.locator("#filetypes")).toContainText("JavaScript");
  await expect(page.locator("#filetypes")).not.toContainText("No extension");
});

test("shows the file-path truncation note only when paths are actually omitted", async ({ page }) => {
  const exactly180 = makeZip(Object.fromEntries(
    Array.from({ length: 180 }, (_, i) => [`project/file-${i}.js`, "x"])
  ));
  await page.goto("/");
  await upload(page, exactly180);
  await expect(page.locator("#tree")).not.toContainText("additional paths omitted");
  const over180 = makeZip(Object.fromEntries(
    Array.from({ length: 181 }, (_, i) => [`project/file-${i}.js`, "x"])
  ));
  await upload(page, over180);
  await expect(page.locator("#tree")).toContainText("additional paths omitted");
});

test("detects the actual project root when an OS metadata file is at archive root", async ({ page }) => {
  const zip = makeZip({
    ".DS_Store": "metadata",
    "README.md": "Archive-level notes",
    "project/package.json": JSON.stringify({ dependencies: { rootApp: "1" } }),
    "project/src/index.js": "export {}"
  });
  await page.goto("/");
  await upload(page, zip, "mixed-wrapper.zip");
  await expect(page.locator("#projectname")).toHaveText("project");
  await expect(page.locator("#ecosystem")).toContainText("rootApp");
  await expect(page.locator("#tree")).not.toContainText(".DS_Store");
});

test("accepts a valid ZIP archive comment", async ({ page }) => {
  const original = makeZip({ "project/src/index.js": "ok" });
  const { view, eocd } = locateRecords(original);
  const comment = Buffer.from("RepoReceipt test comment");
  const withComment = Buffer.concat([Buffer.from(original), comment]);
  new DataView(withComment.buffer, withComment.byteOffset, withComment.byteLength)
    .setUint16(eocd + 20, comment.length, true);
  await page.goto("/");
  await upload(page, withComment);
  await expect(page.locator("#projectname")).toHaveText("project");
});

test("reads a stored (uncompressed) root manifest and verifies its CRC", async ({ page }) => {
  const zip = makeZip({
    "project/package.json": JSON.stringify({ dependencies: { storedDependency: "1" } })
  }, { level: 0 });
  await page.goto("/");
  await upload(page, zip);
  await expect(page.locator("#ecosystem")).toContainText("storedDependency");
});

test("rejects Windows-style traversal paths", async ({ page }) => {
  const zip = makeZip({
    "..\\outside.js": "bad",
    "project/src/index.js": "good"
  });
  await page.goto("/");
  await upload(page, zip, "windows-path.zip");
  await expect(page.locator("#projectname")).toHaveText("project");
  await expect(page.locator("#tree")).not.toContainText("outside.js");
  await expect(page.locator("#subtitle")).toContainText("unsafe paths skipped");
});

test("survives deterministic single-bit ZIP mutation fuzzing without uncaught page errors", async ({ page }) => {
  const base = makeZip({
    "fuzz-project/package.json": JSON.stringify({ dependencies: { fuzzFixture: "1" } }),
    "fuzz-project/src/index.js": "export const ok = true;"
  });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.goto("/");
  let seed = 0x5eed1234;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed;
  };
  for (let i = 0; i < 40; i++) {
    const mutated = Buffer.from(base);
    const position = next() % mutated.length;
    mutated[position] ^= 1 << (next() % 8);
    await upload(page, mutated, `mutant-${i}.zip`);
    await expect(page.locator("#results:not(.hidden), #error:not(.hidden)")).toBeVisible();
  }
  expect(pageErrors).toEqual([]);
});
