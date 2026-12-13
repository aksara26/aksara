// Penjelajah folder memakai File System Access API (Chromium) atau jembatan
// native saat berjalan sebagai aplikasi desktop (Electron).
// Di browser lain, bagian ini diganti pesan bahwa fitur tidak tersedia.

import {
  buatBerkasDesktop,
  daftarDesktop,
  desktop,
  hapusDesktop,
  pilihFolderDesktop,
  ubahNamaDesktop,
} from "../platform/desktop.js";

const ABAIKAN = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  ".cache",
  "venv",
  ".venv",
  "__pycache__",
  ".next",
  "target",
  ".idea",
  ".vscode",
]);

const KEDALAMAN_MAKS = 4;

export const dukungFolder =
  desktop || (typeof window !== "undefined" && "showDirectoryPicker" in window);

function urutkan(hasil) {
  hasil.sort((a, b) => {
    if (a.jenis !== b.jenis) return a.jenis === "directory" ? -1 : 1;
    return a.nama.localeCompare(b.nama);
  });
  return hasil;
}

export async function daftarEntri(dir) {
  if (dir?.__aksara) {
    const isi = await daftarDesktop(dir);
    const hasil = isi
      .filter((e) => !ABAIKAN.has(e.name))
      .map((e) => ({ nama: e.name, jenis: e.kind, handle: e }));
    return urutkan(hasil);
  }

  const hasil = [];
  for await (const [nama, handle] of dir.entries()) {
    if (ABAIKAN.has(nama)) continue;
    hasil.push({ nama, jenis: handle.kind, handle });
  }
  return urutkan(hasil);
}

export function buatPenjelajah({ elemen, onBukaBerkas, onPilih, onPesan }) {
  let akar = null;
  let terpilih = null; // { dir, nama, jenis, handle }
  let barisTerpilih = null;

  function tandai(baris) {
    if (barisTerpilih) barisTerpilih.classList.remove("terpilih");
    barisTerpilih = baris;
    barisTerpilih?.classList.add("terpilih");
  }

  function pesan(teks) {
    if (onPesan) onPesan(teks);
  }

  async function buatCabang(dir, jalurInduk, level) {
    const ul = document.createElement("ul");
    ul.className = "pohon";

    let entri;
    try {
      entri = await daftarEntri(dir);
    } catch (galat) {
      pesan(`Tidak bisa membaca folder: ${galat.message}`);
      return ul;
    }

    for (const e of entri) {
      const li = document.createElement("li");
      const baris = document.createElement("button");
      baris.type = "button";
      baris.className = `entri ${e.jenis}`;
      baris.textContent = (e.jenis === "directory" ? "▸ " : "") + e.nama;
      baris.title = e.nama;
      li.append(baris);
      ul.append(li);

      const jalur = jalurInduk ? `${jalurInduk}/${e.nama}` : e.nama;

      if (e.jenis === "directory") {
        let terbuka = false;
        let anak = null;

        baris.addEventListener("click", async () => {
          terpilih = { dir, jalur, ...e };
          tandai(baris);
          onPilih?.(terpilih);

          if (!terbuka) {
            baris.textContent = `▾ ${e.nama}`;
            if (level + 1 > KEDALAMAN_MAKS) {
              pesan("Folder terlalu dalam untuk ditampilkan.");
              return;
            }
            anak = await buatCabang(e.handle, jalur, level + 1);
            anak.classList.add("anak");
            li.append(anak);
            terbuka = true;
          } else {
            baris.textContent = `▸ ${e.nama}`;
            anak?.remove();
            anak = null;
            terbuka = false;
          }
        });
      } else {
        baris.addEventListener("click", async () => {
          terpilih = { dir, jalur, ...e };
          tandai(baris);
          onPilih?.(terpilih);
          try {
            await onBukaBerkas(e.handle, e.nama, jalur);
          } catch (galat) {
            pesan(`Gagal membuka ${e.nama}: ${galat.message}`);
          }
        });
      }
    }

    return ul;
  }

  // Folder tujuan untuk berkas baru: folder yang dipilih, atau folder
  // induk dari berkas yang dipilih, atau akar proyek.
  function lokasiTulis() {
    if (terpilih?.jenis === "directory") {
      return { dir: terpilih.handle, awalan: `${terpilih.jalur}/` };
    }
    if (terpilih?.jenis === "file") {
      const potong = terpilih.jalur.lastIndexOf("/") + 1;
      return { dir: terpilih.dir, awalan: terpilih.jalur.slice(0, potong) };
    }
    return { dir: akar, awalan: "" };
  }

  async function gambar() {
    elemen.replaceChildren();
    terpilih = null;
    barisTerpilih = null;

    if (!akar) {
      elemen.textContent = dukungFolder
        ? "Belum ada folder. Pilih Buka folder."
        : "Membuka folder hanya tersedia di browser Chromium.";
      return;
    }

    elemen.append(await buatCabang(akar, "", 0));
  }

  return {
    dukung: dukungFolder,
    akar: () => akar,
    terpilih: () => terpilih,

    async pilihFolder() {
      if (!dukungFolder) return null;
      if (desktop) {
        akar = await pilihFolderDesktop();
        if (!akar) return null;
        await gambar();
        return akar;
      }
      akar = await window.showDirectoryPicker({ mode: "readwrite" });
      await gambar();
      return akar;
    },

    async segarkan() {
      await gambar();
    },

    async berkasBaru(nama) {
      if (!akar) throw new Error("Belum ada folder yang dibuka");
      const { dir, awalan } = lokasiTulis();
      const handle = dir.__aksara
        ? await buatBerkasDesktop(dir, nama)
        : await dir.getFileHandle(nama, { create: true });
      await gambar();
      return { handle, jalur: `${awalan}${nama}` };
    },

    async hapus() {
      if (!terpilih) throw new Error("Pilih berkas atau folder dulu");
      const { dir, nama, jenis } = terpilih;
      const yakin = confirm(
        jenis === "directory"
          ? `Hapus folder "${nama}" beserta isinya?`
          : `Hapus berkas "${nama}"?`,
      );
      if (!yakin) return false;
      if (terpilih.handle?.__aksara) {
        await hapusDesktop(terpilih.handle);
      } else {
        await dir.removeEntry(nama, { recursive: jenis === "directory" });
      }
      await gambar();
      return true;
    },

    async ubahNama(namaBaru) {
      if (!terpilih) throw new Error("Pilih berkas dulu");
      if (terpilih.jenis !== "file") {
        throw new Error("Mengubah nama folder belum didukung");
      }

      const { dir, nama, handle, jalur } = terpilih;
      const awalan = jalur.slice(0, jalur.lastIndexOf("/") + 1);

      if (handle.__aksara) {
        const baru = await ubahNamaDesktop(handle, namaBaru);
        await gambar();
        return { handle: baru, jalur: `${awalan}${namaBaru}` };
      }

      const berkas = await handle.getFile();
      const teks = await berkas.text();
      const baru = await dir.getFileHandle(namaBaru, { create: true });
      const aliran = await baru.createWritable();
      await aliran.write(teks);
      await aliran.close();
      await dir.removeEntry(nama);
      await gambar();
      return { handle: baru, jalur: `${awalan}${namaBaru}` };
    },
  };
}
