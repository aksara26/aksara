import { app, BrowserWindow, dialog, ipcMain, protocol, shell } from "electron";
import { autoUpdater } from "electron-updater";
import fs from "node:fs";
import fsP from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const AKAR = path.join(DIR, "..");
const DIST = path.join(AKAR, "dist");

protocol.registerSchemesAsPrivileged([
  {
    scheme: "app",
    privileges: { standard: true, secure: true, supportFetchAPI: true },
  },
]);

// Auto-update
autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = true;

autoUpdater.on("update-available", (info) => {
  dialog.showMessageBox(jendela, {
    type: "info",
    title: "Pembaruan tersedia",
    message: `Versi ${info.version} siap diunduh. Versi saat ini: ${app.getVersion()}`,
    buttons: ["Unduh sekarang", "Nanti"],
    defaultId: 0,
  }).then(({ response }) => {
    if (response === 0) autoUpdater.downloadUpdate();
  });
});

autoUpdater.on("update-not-available", () => {
  console.log("Tidak ada pembaruan.");
});

autoUpdater.on("error", (err) => {
  console.error("Auto-update error:", err);
  dialog.showErrorBox("Gagal cek pembaruan", err.message);
});

autoUpdater.on("update-downloaded", (info) => {
  dialog.showMessageBox(jendela, {
    type: "info",
    title: "Pembaruan siap",
    message: `Versi ${info.version} sudah diunduh. Aplikasi akan diperbarui saat ditutup.`,
    buttons: ["Restart sekarang", "Nanti"],
    defaultId: 0,
  }).then(({ response }) => {
    if (response === 0) autoUpdater.quitAndInstall();
  });
});

// Cek update saat startup (setelah jendela siap)
function cekPembaruan() {
  autoUpdater.checkForUpdates().catch((err) => console.error("Cek update gagal:", err));
}

// Uji asap memakai profil sementara agar tidak mengubah sesi dan pengaturan
// pengguna sungguhan di mesin yang sama.
if (process.argv.includes("--smoke")) {
  app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "aksara-smoke-")));
}

// Hanya jalur yang pernah dipilih pengguna yang boleh diakses renderer.
const izin = new Set();
let jendela = null;

function berkasIzin() {
  return path.join(app.getPath("userData"), "izin.json");
}

function muatIzin() {
  try {
    const isi = JSON.parse(fs.readFileSync(berkasIzin(), "utf8"));
    for (const jalur of isi) {
      if (typeof jalur === "string") izin.add(path.resolve(jalur));
    }
  } catch {
    // Belum ada izin tersimpan.
  }
}

function simpanIzin() {
  try {
    fs.mkdirSync(path.dirname(berkasIzin()), { recursive: true });
    fs.writeFileSync(berkasIzin(), JSON.stringify([...izin], null, 2));
  } catch (galat) {
    console.warn("Gagal menyimpan izin:", galat);
  }
}

function boleh(jalur) {
  const penuh = path.resolve(jalur);
  for (const akar of izin) {
    if (penuh === akar) return true;
    if (penuh.startsWith(akar + path.sep)) return true;
  }
  return false;
}

function pastikan(jalur) {
  if (!boleh(jalur)) {
    throw new Error("Akses ke jalur ini belum diizinkan. Pilih folder lewat Buka folder.");
  }
  return path.resolve(jalur);
}

function namaSaja(jalur) {
  return path.basename(jalur);
}

function tolakNama(nama) {
  if (
    typeof nama !== "string" ||
    !nama.trim() ||
    nama === "." ||
    nama === ".." ||
    nama.includes("/") ||
    nama.includes("\\")
  ) {
    throw new Error("Nama berkas tidak sah.");
  }
  return nama;
}

const JENIS = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".map": "application/json",
};

async function layaniApp(permintaan) {
  const url = new URL(permintaan.url);
  let jalur = decodeURIComponent(url.pathname);
  if (jalur === "/" || jalur === "") jalur = "/index.html";

  const berkas = path.join(DIST, jalur);
  if (!berkas.startsWith(DIST + path.sep) && berkas !== path.join(DIST, "index.html")) {
    return new Response("Tidak ditemukan", { status: 404 });
  }

  try {
    const data = await fsP.readFile(berkas);
    const jenis = JENIS[path.extname(berkas).toLowerCase()] ?? "application/octet-stream";
    return new Response(data, { headers: { "content-type": jenis } });
  } catch {
    return new Response("Tidak ditemukan", { status: 404 });
  }
}

function daftarIpc() {
  ipcMain.handle("desktop:versi", () => app.getVersion());

  ipcMain.handle("desktop:cek-update", async () => {
    const result = await autoUpdater.checkForUpdates();
    return result?.updateInfo ?? null;
  });

  ipcMain.handle("desktop:download-update", async () => {
    await autoUpdater.downloadUpdate();
    return { success: true };
  });

  ipcMain.handle("desktop:install-update", async () => {
    autoUpdater.quitAndInstall();
    return { success: true };
  });

  ipcMain.handle("desktop:pilih-folder", async () => {
    const hasil = await dialog.showOpenDialog(jendela, {
      title: "Buka folder proyek",
      properties: ["openDirectory"],
    });
    if (hasil.canceled || !hasil.filePaths[0]) return null;
    const jalur = path.resolve(hasil.filePaths[0]);
    izin.add(jalur);
    simpanIzin();
    return jalur;
  });

  ipcMain.handle("desktop:pilih-simpan", async (_peristiwa, nama) => {
    const hasil = await dialog.showSaveDialog(jendela, {
      title: "Simpan berkas",
      defaultPath: path.join(app.getPath("documents"), nama || "untitled.txt"),
    });
    if (hasil.canceled || !hasil.filePath) return null;
    const jalur = path.resolve(hasil.filePath);
    izin.add(jalur);
    simpanIzin();
    return jalur;
  });

  ipcMain.handle("desktop:daftar", async (_peristiwa, jalur) => {
    const penuh = pastikan(jalur);
    const entri = await fsP.readdir(penuh, { withFileTypes: true });
    return entri.map((e) => {
      const anak = path.join(penuh, e.name);
      // Tautan simbolik diperlakukan sebagai berkas agar tidak menjelajah keluar izin.
      return {
        name: e.name,
        kind: e.isDirectory() ? "directory" : "file",
        jalur: anak,
      };
    });
  });

  ipcMain.handle("desktop:baca", async (_peristiwa, jalur) => {
    const penuh = pastikan(jalur);
    const info = await fsP.stat(penuh);
    if (!info.isFile()) throw new Error("Bukan berkas.");
    const teks = await fsP.readFile(penuh, "utf8");
    return { nama: namaSaja(penuh), teks, ukuran: info.size };
  });

  ipcMain.handle("desktop:tulis", async (_peristiwa, jalur, teks) => {
    const penuh = pastikan(jalur);
    if (typeof teks !== "string") throw new Error("Isi berkas harus teks.");
    await fsP.writeFile(penuh, teks, "utf8");
    return true;
  });

  ipcMain.handle("desktop:buat-file", async (_peristiwa, folder, nama) => {
    const induk = pastikan(folder);
    const target = path.join(induk, tolakNama(nama));
    // "a" membuat berkas bila belum ada tanpa mengosongkan berkas yang sudah ada.
    const pegangan = await fsP.open(target, "a");
    await pegangan.close();
    return target;
  });

  ipcMain.handle("desktop:hapus", async (_peristiwa, jalur, rekursif) => {
    const penuh = pastikan(jalur);
    await fsP.rm(penuh, { recursive: Boolean(rekursif), force: false });
    return true;
  });

  ipcMain.handle("desktop:ubah-nama", async (_peristiwa, jalur, namaBaru) => {
    const lama = pastikan(jalur);
    const baru = path.join(path.dirname(lama), tolakNama(namaBaru));
    if (!boleh(baru)) {
      throw new Error("Tujuan ubah nama berada di luar folder yang diizinkan.");
    }
    await fsP.rename(lama, baru);
    izin.delete(lama);
    izin.add(baru);
    simpanIzin();
    return baru;
  });
}

async function ujiLevel3(jendela) {
  const sumberPlugin = `export default {
  nama: "Uji Level 3",
  activate(api) {
    api.addCommand("Sisipkan Penanda", () => api.insert("PENANDA"));
  },
};`;

  const hasil = await jendela.webContents.executeJavaScript(
    `(async () => {
      const tunggu = (ms) => new Promise((selesai) => setTimeout(selesai, ms));

      async function sampai(cek, batas, label) {
        const mulai = Date.now();
        while (Date.now() - mulai < batas) {
          try {
            if (cek()) return;
          } catch {
            // elemen belum ada
          }
          await tunggu(50);
        }
        throw new Error("Waktu habis menunggu " + label);
      }

      function berkasBaru(nama, isi) {
        const berkas = new File([isi], nama, { type: "text/plain" });
        const dt = new DataTransfer();
        dt.items.add(berkas);
        const input = document.querySelector("#open");
        input.files = dt.files;
        input.dispatchEvent(new Event("change", { bubbles: true }));
      }

      // Command palette dan perintah bawaan.
      document.querySelector("#palet").click();
      const palet = document.querySelector(".palet");
      await sampai(() => palet?.open, 3000, "palette");
      const cari = palet.querySelector(".palet-input");
      cari.value = "tab baru";
      cari.dispatchEvent(new Event("input", { bubbles: true }));
      const item = palet.querySelector(".palet-item");
      if (!item?.textContent.includes("Tab baru")) throw new Error("Perintah Tab baru tidak ada");
      const sebelum = document.querySelectorAll(".tab").length;
      item.click();
      await sampai(() => document.querySelectorAll(".tab").length === sebelum + 1, 3000, "tab baru");

      // Format dengan Prettier (memuat chunk dinamis lewat app://).
      berkasBaru("uji.js", "const x={a:1,b:2};");
      await sampai(
        () => document.querySelector(".tab.aktif .tab-nama")?.textContent === "uji.js",
        3000,
        "tab uji.js",
      );
      document.querySelector("#format").click();
      await sampai(
        () => document.querySelector(".cm-content")?.textContent.includes("const x = { a: 1, b: 2 };"),
        15000,
        "format Prettier",
      );

      // Plugin dari blob URL dan perintahnya lewat palette.
      document.querySelector("#plugin").click();
      const dialogPlugin = document.querySelector(".plugin-aksara");
      await sampai(() => dialogPlugin?.open, 3000, "dialog plugin");
      const isiPlugin = ${JSON.stringify(sumberPlugin)};
      const berkasPlugin = new File([isiPlugin], "uji-plugin.js", { type: "text/javascript" });
      const dtPlugin = new DataTransfer();
      dtPlugin.items.add(berkasPlugin);
      const inputPlugin = document.querySelector("#plugin-berkas");
      inputPlugin.files = dtPlugin.files;
      dialogPlugin.querySelector("button.utama").click();
      await sampai(() => !document.querySelector(".plugin-aksara"), 5000, "plugin terpasang");

      document.querySelector("#palet").click();
      await sampai(() => palet.open, 3000, "palette plugin");
      cari.value = "penanda";
      cari.dispatchEvent(new Event("input", { bubbles: true }));
      const itemPlugin = palet.querySelector(".palet-item");
      if (!itemPlugin?.textContent.includes("Sisipkan Penanda")) {
        throw new Error("Perintah plugin tidak muncul di palette");
      }
      itemPlugin.click();
      await sampai(
        () => document.querySelector(".cm-content")?.textContent.includes("PENANDA"),
        3000,
        "perintah plugin",
      );

      // Pratinjau Markdown (memuat marked) di iframe ber-sandbox.
      berkasBaru("README.md", "# Judul Uji\\n\\nHalo **dunia**.");
      await sampai(
        () => document.querySelector(".tab.aktif .tab-nama")?.textContent === "README.md",
        3000,
        "tab README.md",
      );
      document.querySelector("#pratinjau").click();
      await sampai(() => {
        const iframe = document.querySelector(".bingkai-pratinjau");
        return document.querySelector(".pratinjau-aksara")?.open && iframe?.srcdoc.includes("<h1>");
      }, 8000, "pratinjau Markdown");
      const bingkai = document.querySelector(".bingkai-pratinjau");
      if (bingkai.getAttribute("sandbox") !== "") {
        throw new Error("Iframe pratinjau tidak ter-sandbox");
      }
      document.querySelector(".pratinjau-kepala button").click();

      // Pengaturan tampilan.
      document.querySelector("#pengaturan").click();
      const dialogSet = document.querySelector(".pengaturan-aksara");
      await sampai(() => dialogSet?.open, 3000, "dialog pengaturan");
      dialogSet.querySelector('input[name="ukuranFont"]').value = "18";
      dialogSet.querySelector('input[name="ukuranTab"]').value = "4";
      dialogSet.querySelector('input[name="bungkusBaris"]').checked = true;
      dialogSet.querySelector("button.utama").click();
      await sampai(
        () => getComputedStyle(document.querySelector(".cm-content")).fontSize === "18px",
        3000,
        "ukuran font baru",
      );

      const simpan = JSON.parse(localStorage.getItem("aksara-pengaturan") || "{}");
      if (simpan.ukuranFont !== 18 || simpan.ukuranTab !== 4 || simpan.bungkusBaris !== true) {
        throw new Error("Pengaturan tidak tersimpan: " + JSON.stringify(simpan));
      }

      return JSON.stringify({
        tab: document.querySelectorAll(".tab").length,
        font: getComputedStyle(document.querySelector(".cm-content")).fontSize,
        pratinjau: bingkai.srcdoc.includes("<strong>dunia</strong>"),
        pengaturan: simpan,
      });
    })()`,
  );

  console.log("SMOKE_LEVEL3 " + hasil);
}

function buatJendela() {
  jendela = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 500,
    title: "Aksara",
    backgroundColor: "#0f172a",
    autoHideMenuBar: process.platform !== "darwin",
    webPreferences: {
      preload: path.join(DIR, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  jendela.loadURL("app://aksara/");

  // Mode asap (smoke test): dipakai untuk memastikan jendela benar-benar
  // memuat aplikasi tanpa membuka GUI interaktif.
  if (process.argv.includes("--smoke")) {
    jendela.webContents.once("did-finish-load", async () => {
      try {
        // Uji jembatan berkas dengan folder sementara.
        const folderUji = await fsP.mkdtemp(path.join(os.tmpdir(), "aksara-uji-"));
        izin.add(folderUji);
        const uji = path.join(folderUji, "uji.txt");
        const ganti = path.join(folderUji, "ganti.txt");
        try {
          const hasilBerkas = await jendela.webContents.executeJavaScript(
            `(async () => {
              const api = window.aksaraDesktop;
              await api.tulis(${JSON.stringify(uji)}, "halo dunia");
              const baca = await api.baca(${JSON.stringify(uji)});
              await api.ubahNama(${JSON.stringify(uji)}, "ganti.txt");
              const isi = await api.baca(${JSON.stringify(ganti)});
              const daftar = await api.daftar(${JSON.stringify(folderUji)});
              await api.hapus(${JSON.stringify(ganti)}, false);
              const sisa = await api.daftar(${JSON.stringify(folderUji)});
              return JSON.stringify({
                teks: baca.teks,
                ukuran: baca.ukuran,
                ubah: isi.teks,
                daftar: daftar.map((e) => e.name),
                sisa: sisa.map((e) => e.name),
              });
            })()`,
          );
          console.log("SMOKE_BERKAS " + hasilBerkas);
          const cek = JSON.parse(hasilBerkas);
          if (cek.teks !== "halo dunia" || cek.ubah !== "halo dunia") {
            throw new Error("Isi berkas tidak sesuai setelah tulis/ubah nama.");
          }
          if (!cek.sisa || cek.sisa.length !== 0) {
            throw new Error("Berkas uji tidak terhapus.");
          }
        } finally {
          await fsP.rm(folderUji, { recursive: true, force: true });
        }

        // Tunggu tab pertama muncul; pemulihan sesi berjalan asinkron.
        for (let i = 0; i < 40; i += 1) {
          const jumlah = await jendela.webContents.executeJavaScript(
            'document.querySelectorAll(".tab").length',
          );
          if (jumlah > 0) break;
          await new Promise((selesai) => setTimeout(selesai, 100));
        }

        await ujiLevel3(jendela);

        const ringkas = await jendela.webContents.executeJavaScript(
          `(async () => JSON.stringify({
            judul: document.title,
            tab: document.querySelectorAll(".tab").length,
            status: document.querySelector("#status")?.textContent ?? "",
            desktop: Boolean(window.aksaraDesktop),
            versi: await window.aksaraDesktop.versi(),
          }))()`,
        );
        console.log("SMOKE_OK " + ringkas);
        app.exit(0);
      } catch (galat) {
        console.error("SMOKE_GAGAL", galat);
        app.exit(1);
      }
    });
    jendela.webContents.once("did-fail-load", (_e, kode, keterangan) => {
      console.error("SMOKE_GAGAL muat", kode, keterangan);
      app.exit(1);
    });
  }

  jendela.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: "deny" };
  });

  jendela.webContents.on("will-navigate", (peristiwa, url) => {
    if (!url.startsWith("app://aksara/")) {
      peristiwa.preventDefault();
      void shell.openExternal(url);
    }
  });
}

app.whenReady().then(() => {
  protocol.handle("app", layaniApp);
  muatIzin();
  daftarIpc();
  buatJendela();

  // Cek pembaruan setelah jendela siap
  setTimeout(cekPembaruan, 3000);

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) buatJendela();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
