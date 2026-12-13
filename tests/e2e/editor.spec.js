import { expect, test } from "@playwright/test";

const TEKS_PY = `# contoh\nprint("halo")\n`;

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

test("halaman memuat dengan satu tab kosong", async ({ page }) => {
  await page.goto("/");

  await expect(page.locator(".tab")).toHaveCount(1);
  await expect(page.locator(".tab.aktif .tab-nama")).toHaveText("untitled.txt");
  await expect(page.locator("#status")).toContainText("untitled.txt");
  await expect(page.locator("#status")).toContainText("Teks biasa");
  await expect(page.locator(".cm-editor")).toBeVisible();
});

test("mengetik menandai tab kotor, simpan membersihkan tanda", async ({ page }) => {
  await page.addInitScript(() => {
    window.__tersimpan = [];
    window.showSaveFilePicker = async ({ suggestedName }) => ({
      name: suggestedName,
      queryPermission: async () => "granted",
      requestPermission: async () => "granted",
      createWritable: async () => ({
        write: async (teks) => window.__tersimpan.push(teks),
        close: async () => {},
      }),
    });
  });

  await page.goto("/");
  const tab = page.locator(".tab").first();

  await expect(tab).not.toHaveClass(/kotor/);
  await page.locator(".cm-content").click();
  await page.keyboard.type("baris satu");
  await expect(tab).toHaveClass(/kotor/);
  await expect(page.locator("#status")).toContainText("●");

  await page.keyboard.press("Control+s");
  await expect(tab).not.toHaveClass(/kotor/);
  expect(await page.evaluate(() => window.__tersimpan)).toEqual(["baris satu"]);
});

test("setiap tab punya isi dan riwayat undo sendiri", async ({ page }) => {
  await page.goto("/");
  await page.locator(".cm-content").click();
  await page.keyboard.type("AAA");
  await expect(page.locator(".cm-content")).toHaveText("AAA");

  await page.locator("#baru").click();
  await expect(page.locator(".tab")).toHaveCount(2);
  await page.locator(".cm-content").click();
  await page.keyboard.type("BBB");
  await expect(page.locator(".cm-content")).toHaveText("BBB");

  await page.locator(".tab").first().click();
  await expect(page.locator(".cm-content")).toHaveText("AAA");

  await page.keyboard.press("Control+z");
  await expect(page.locator(".cm-content")).toHaveText("");
});

test("membuka berkas membuat tab dengan bahasa terdeteksi", async ({ page }) => {
  await page.goto("/");
  await bukaBerkas(page, "contoh.py", TEKS_PY);

  await expect(page.locator(".tab")).toHaveCount(2);
  await expect(page.locator(".tab.aktif .tab-nama")).toHaveText("contoh.py");
  await expect(page.locator("#status")).toContainText("Python");

  const jumlahToken = await page.locator(".cm-content .cm-line span").count();
  expect(jumlahToken).toBeGreaterThan(0);
});

test("membuka beberapa berkas sekaligus menambah beberapa tab", async ({ page }) => {
  await page.goto("/");
  await page.setInputFiles("#open", [
    { name: "a.js", mimeType: "text/plain", buffer: Buffer.from("const a = 1;", "utf8") },
    { name: "b.css", mimeType: "text/plain", buffer: Buffer.from("body { color: red; }", "utf8") },
  ]);

  await expect(page.locator(".tab")).toHaveCount(3);
  await expect(page.locator("#status")).toContainText("CSS");
});

test("menutup tab kotor meminta konfirmasi", async ({ page }) => {
  await page.goto("/");
  await page.locator(".cm-content").click();
  await page.keyboard.type("perubahan");

  let pesan = "";
  page.on("dialog", async (dialog) => {
    pesan = dialog.message();
    await dialog.dismiss();
  });

  await page.locator(".tab-tutup").first().click();
  await expect(page.locator(".tab")).toHaveCount(1);
  expect(pesan).toContain("belum disimpan");

  page.removeAllListeners("dialog");
  page.on("dialog", (dialog) => dialog.accept());
  await page.locator(".tab-tutup").first().click();
  await expect(page.locator(".tab")).toHaveCount(1);
  await expect(page.locator(".tab.aktif .tab-nama")).toHaveText("untitled.txt");
});

test("tema bertahan setelah muat ulang", async ({ page }) => {
  await page.goto("/");
  const awal = await page.getAttribute("html", "data-theme");

  await page.locator("#theme").click();
  const baru = await page.getAttribute("html", "data-theme");
  expect(baru).not.toBe(awal);

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", baru);
});

test("isi tab dipulihkan setelah muat ulang", async ({ page }) => {
  await page.goto("/");
  await page.locator(".cm-content").click();
  await page.keyboard.type("isi yang harus selamat");

  await page.waitForTimeout(700);
  await page.reload();

  await expect(page.locator(".cm-content")).toHaveText("isi yang harus selamat");
  await expect(page.locator(".tab")).toHaveCount(1);
});

test("memilih bahasa manual mengubah penyorotan tanpa mengubah nama", async ({ page }) => {
  await page.goto("/");
  await page.locator(".cm-content").click();
  await page.keyboard.type("def halo():\n    return 1");

  await page.selectOption("#bahasa", "Python");
  await expect(page.locator("#status")).toContainText("Python");

  await page.reload();
  await expect(page.locator("#status")).toContainText("Python");
});
