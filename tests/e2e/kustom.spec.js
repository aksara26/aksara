import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const AKAR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PLUGIN_CONTOH = path.join(AKAR, "extensions/contoh-plugin.js");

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

test("pintasan bisa diubah dan bertahan setelah muat ulang", async ({ page }) => {
  await page.locator("#pengaturan").click();
  const dialog = page.locator(".pengaturan-aksara");
  await dialog.locator('button[data-tab="shortcut"]').click();

  await dialog.locator('input[name="tampilan.pengaturan"]').fill("Ctrl+Shift+9");
  await dialog.locator("button.utama").click();
  await expect(dialog).toHaveCount(0);

  const tersimpan = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("aksara-shortcut")),
  );
  expect(tersimpan["tampilan.pengaturan"]).toBe("Ctrl+Shift+9");

  // Pintasan lama tidak lagi membuka pengaturan.
  await page.keyboard.press("Control+,");
  await page.waitForTimeout(250);
  await expect(page.locator(".pengaturan-aksara")).toHaveCount(0);

  await page.keyboard.press("Control+Shift+9");
  await expect(page.locator(".pengaturan-aksara")).toBeVisible();
  await page.locator(".pengaturan-aksara", { hasText: "Batal" }).getByRole("button", { name: "Batal" }).click();

  // Setelah reload, pintasan baru tetap dipakai.
  await page.reload();
  await page.locator(".cm-content").click();
  await page.keyboard.press("Control+Shift+9");
  await expect(page.locator(".pengaturan-aksara")).toBeVisible();
});

test("tema kustom dibuat, diterapkan, dan bertahan setelah muat ulang", async ({ page }) => {
  await page.locator("#pengaturan").click();
  const pengaturan = page.locator(".pengaturan-aksara");
  await pengaturan.locator('button[data-tab="tema"]').click();
  await pengaturan.getByRole("button", { name: "Kelola tema" }).click();

  const kelola = page.locator(".tema-aksara");
  await expect(kelola).toBeVisible();
  await kelola.getByRole("button", { name: "+ Buat tema baru" }).click();

  const buat = page.locator(".tema-buat-aksara");
  await expect(buat).toBeVisible();
  await buat.locator('input[name="nama"]').fill("Uji Tema");
  await buat
    .locator('input[name="bg"]')
    .evaluate((el) => {
      el.value = "#123456";
    });
  await buat.locator("button.utama").click();

  await expect(page.locator(".toast")).toContainText("dibuat dan diterapkan");
  await expect(buat).toHaveCount(0);

  const hasil = await page.evaluate(() => ({
    kustom: JSON.parse(localStorage.getItem("aksara-tema-kustom") || "{}"),
    aktif: localStorage.getItem("aksara-tema-aktif"),
    bg: getComputedStyle(document.documentElement).getPropertyValue("--bg").trim(),
    mode: document.documentElement.dataset.mode,
  }));

  expect(hasil.aktif).toBe("kustom-uji-tema");
  expect(hasil.kustom["kustom-uji-tema"].nama).toBe("Uji Tema");
  expect(hasil.bg).toBe("#123456");
  expect(hasil.mode).toBe("gelap");

  await page.reload();
  await expect(page.locator(".cm-content")).toBeVisible();
  expect(
    await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue("--bg").trim(),
    ),
  ).toBe("#123456");
});

test("plugin tersimpan dimuat otomatis setelah reload dan bisa dihapus", async ({ page }) => {
  await page.locator("#plugin").click();
  await page.locator("#plugin-berkas").setInputFiles(PLUGIN_CONTOH);
  await page.locator(".plugin-aksara button.utama").click();
  await expect(page.locator(".toast")).toContainText("dimuat otomatis");

  await page.reload();
  await page.locator(".cm-content").click();
  await page.keyboard.type("halo");
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Control+Shift+P");
  await page.locator(".palet-input").fill("huruf besar");
  await expect(page.locator(".palet-item").first()).toContainText("Huruf Besar");
  await page.keyboard.press("Enter");
  await expect(page.locator(".cm-content")).toHaveText("HALO");

  page.on("dialog", (dialog) => dialog.accept());
  await page.locator("#plugin").click();
  const kelola = page.locator(".plugin-aksara");
  await kelola.getByRole("button", { name: "Hapus" }).first().click();
  await expect(page.locator(".toast")).toContainText("dihapus");

  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("aksara-plugin-terpasang") || "[]"),
    ),
  ).toEqual([]);

  await kelola.getByRole("button", { name: "Tutup" }).click();
  await expect(kelola).toHaveCount(0);

  await page.keyboard.press("Control+Shift+P");
  await page.locator(".palet-input").fill("huruf besar");
  await expect(page.locator(".palet-kosong")).toContainText("Tidak ada");
});
