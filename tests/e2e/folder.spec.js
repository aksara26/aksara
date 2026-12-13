import { expect, test } from "@playwright/test";

async function pasangFolderPalsu(page) {
  await page.addInitScript(() => {
    function berkas(nama, isi) {
      return {
        kind: "file",
        name: nama,
        _isi: isi,
        async queryPermission() {
          return "granted";
        },
        async requestPermission() {
          return "granted";
        },
        async getFile() {
          return new File([this._isi], this.name, { type: "text/plain" });
        },
        async createWritable() {
          const diri = this;
          return {
            async write(data) {
              diri._isi = String(data);
            },
            async close() {},
          };
        },
      };
    }

    function folder(nama, anak) {
      const isi = new Map(anak.map((a) => [a.name, a]));
      return {
        kind: "directory",
        name: nama,
        async *entries() {
          for (const [k, v] of isi) yield [k, v];
        },
        async getFileHandle(n, opsi) {
          if (!isi.has(n)) {
            if (!opsi?.create) throw new Error("berkas tidak ada");
            isi.set(n, berkas(n, ""));
          }
          return isi.get(n);
        },
        async removeEntry(n) {
          isi.delete(n);
        },
      };
    }

    const readme = berkas("readme.md", "# Proyek\ncari aku juga\n");
    const app = berkas("app.js", "const x = 1;\n// cari aku di sini\n");
    window.__readme = readme;
    window.__app = app;
    window.__akar = folder("proyek", [folder("src", [app]), readme]);
    window.showDirectoryPicker = async () => window.__akar;
  });
}

test.beforeEach(async ({ page }) => {
  await pasangFolderPalsu(page);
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

test("membuka folder menampilkan pohon berkas", async ({ page }) => {
  await page.locator("#pilih-folder").click();

  await expect(page.locator("#pohon .entri")).toHaveCount(2);
  await expect(page.locator("#pohon .entri").first()).toContainText("src");
  await expect(page.locator("#pohon .entri").nth(1)).toContainText("readme.md");
});

test("folder bisa diperluas dan berkasnya dibuka", async ({ page }) => {
  await page.locator("#pilih-folder").click();
  await page.locator("#pohon .entri", { hasText: "src" }).click();

  await expect(page.locator("#pohon .entri", { hasText: "app.js" })).toBeVisible();
  await page.locator("#pohon .entri", { hasText: "app.js" }).click();

  await expect(page.locator(".tab.aktif .tab-nama")).toHaveText("app.js");
  await expect(page.locator("#status")).toContainText("JavaScript");
  await expect(page.locator(".cm-content")).toContainText("cari aku di sini");
});

test("menyimpan langsung menulis ke berkas asli", async ({ page }) => {
  await page.locator("#pilih-folder").click();
  await page.locator("#pohon .entri", { hasText: "readme.md" }).click();
  await expect(page.locator(".tab.aktif .tab-nama")).toHaveText("readme.md");

  await page.locator(".cm-content").click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type("baris tambahan");

  await page.keyboard.press("Control+s");
  await expect(page.locator(".tab.aktif")).not.toHaveClass(/kotor/);

  const isi = await page.evaluate(() => window.__readme._isi);
  expect(isi).toContain("baris tambahan");
});

test("cari di proyek menemukan teks dan melompat ke baris", async ({ page }) => {
  await page.locator("#pilih-folder").click();
  await page.fill("#kata-cari", "cari aku");
  await page.locator("#form-cari button").click();

  await expect(page.locator("#ringkas-cari")).toContainText("hasil");
  await expect(page.locator(".hasil")).toHaveCount(2);

  await page.locator(".hasil").filter({ hasText: "readme.md" }).click();
  await expect(page.locator(".tab.aktif .tab-nama")).toHaveText("readme.md");
  await expect(page.locator("#status")).toContainText("2:");
});

test("mengubah nama berkas ikut memperbarui tab terbuka", async ({ page }) => {
  await page.locator("#pilih-folder").click();
  await page.locator("#pohon .entri", { hasText: "readme.md" }).click();
  await expect(page.locator(".tab.aktif .tab-nama")).toHaveText("readme.md");

  await page.locator("#ubah-nama").click();
  await page.locator(".dialog-aksara input").fill("panduan.md");
  await page.locator(".dialog-aksara button.utama").click();

  await expect(page.locator(".tab.aktif .tab-nama")).toHaveText("panduan.md");
  await expect(page.locator("#status")).toContainText("panduan.md");
  await expect(page.locator("#pohon .entri", { hasText: "panduan.md" })).toBeVisible();
  await expect(page.locator("#pohon .entri", { hasText: "readme.md" })).toHaveCount(0);
});

test("membuat berkas baru dari panel proyek", async ({ page }) => {
  await page.locator("#pilih-folder").click();

  await page.locator("#berkas-baru").click();
  await page.locator(".dialog-aksara input").fill("catatan.txt");
  await page.locator(".dialog-aksara button.utama").click();

  await expect(page.locator(".tab.aktif .tab-nama")).toHaveText("catatan.txt");
  await expect(page.locator("#pohon .entri", { hasText: "catatan.txt" })).toBeVisible();
});
