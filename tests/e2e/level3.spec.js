import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const AKAR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PLUGIN_CONTOH = path.join(AKAR, "extensions/contoh-plugin.js");

async function bukaBerkas(page, nama, isi) {
  await page.setInputFiles("#open", {
    name: nama,
    mimeType: "text/plain",
    buffer: Buffer.from(isi, "utf8"),
  });
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(async () => {
    localStorage.clear();
    await new Promise((selesai) => {
      const permintaan = indexedDB.deleteDatabase("aksara");
      permintaan.onsuccess = selesai;
      permintaan.onerror = selesai;
      permintaan.onblocked = selesai;
    });
  });
  await page.reload();
});

test("command palette dibuka dengan keyboard dan menjalankan perintah", async ({ page }) => {
  await page.locator(".cm-content").click();
  await page.keyboard.press("Control+Shift+P");

  await expect(page.locator(".palet")).toBeVisible();
  await page.locator(".palet-input").fill("tab baru");
  await expect(page.locator(".palet-item")).toHaveCount(1);
  await page.keyboard.press("Enter");

  await expect(page.locator(".palet")).toBeHidden();
  await expect(page.locator(".tab")).toHaveCount(2);
});

test("pengaturan font, tab, dan word wrap bertahan setelah muat ulang", async ({ page }) => {
  await page.locator("#pengaturan").click();
  await expect(page.locator(".pengaturan-aksara")).toBeVisible();

  await page.locator('.pengaturan-aksara input[name="ukuranFont"]').fill("18");
  await page.locator('.pengaturan-aksara input[name="ukuranTab"]').fill("4");
  await page.locator('.pengaturan-aksara input[name="bungkusBaris"]').check();
  await page.locator(".pengaturan-aksara button.utama").click();

  await expect(page.locator(".pengaturan-aksara")).toHaveCount(0);
  await expect
    .poll(() => page.locator(".cm-content").evaluate((el) => getComputedStyle(el).fontSize))
    .toBe("18px");

  const tersimpan = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("aksara-pengaturan")),
  );
  expect(tersimpan).toMatchObject({
    ukuranFont: 18,
    ukuranTab: 4,
    bungkusBaris: true,
  });

  await page.reload();
  await expect(page.locator(".cm-content")).toBeVisible();
  await expect
    .poll(() => page.locator(".cm-content").evaluate((el) => getComputedStyle(el).fontSize))
    .toBe("18px");
});

test("format JavaScript memakai Prettier dan menandai tab kotor", async ({ page }) => {
  await bukaBerkas(page, "app.js", "const x={a:1,b:2};");
  await expect(page.locator(".tab.aktif .tab-nama")).toHaveText("app.js");

  await page.locator("#format").click();

  await expect(page.locator(".cm-content")).toContainText("const x = { a: 1, b: 2 };", {
    timeout: 15_000,
  });
  await expect(page.locator(".tab.aktif")).toHaveClass(/kotor/);
  await expect(page.locator(".toast")).toContainText("Diformat");
});

test("format menolak bahasa yang belum didukung dengan pesan jelas", async ({ page }) => {
  await bukaBerkas(page, "skrip.py", "print('halo')");

  await page.locator("#format").click();
  await expect(page.locator(".toast.galat")).toContainText("belum tersedia", {
    timeout: 10_000,
  });
});

test("plugin contoh bisa dipasang dan perintahnya berjalan", async ({ page }) => {
  await page.locator("#plugin").click();
  await expect(page.locator(".plugin-peringatan")).toContainText("akses penuh");

  await page.locator("#plugin-berkas").setInputFiles(PLUGIN_CONTOH);
  await page.locator(".plugin-aksara button.utama").click();

  await expect(page.locator(".toast")).toContainText("Plugin", { timeout: 10_000 });
  await expect(page.locator(".toast")).toContainText("2 perintah");

  await page.locator(".cm-content").click();
  await page.keyboard.type("halo dunia");
  await page.keyboard.press("Control+a");

  await page.keyboard.press("Control+Shift+P");
  await page.locator(".palet-input").fill("huruf besar");
  await expect(page.locator(".palet-item").first()).toContainText("Huruf Besar");
  await page.keyboard.press("Enter");

  await expect(page.locator(".cm-content")).toHaveText("HALO DUNIA");
});

test("pratinjau Markdown tampil di iframe yang ter-sandbox", async ({ page }) => {
  await bukaBerkas(page, "README.md", "# Judul\n\nHalo **dunia**.");
  await expect(page.locator(".tab.aktif .tab-nama")).toHaveText("README.md");

  await page.locator("#pratinjau").click();
  await expect(page.locator(".pratinjau-aksara")).toBeVisible();
  await expect(page.locator(".bingkai-pratinjau")).toHaveAttribute("sandbox", "");

  const bingkai = page.frameLocator(".bingkai-pratinjau");
  await expect(bingkai.locator("h1")).toHaveText("Judul");
  await expect(bingkai.locator("strong")).toHaveText("dunia");

  await page.locator(".pratinjau-kepala button").click();
  await expect(page.locator(".pratinjau-aksara")).toHaveCount(0);
});
