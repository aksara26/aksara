import { daftarEntri } from "../files/explorer.js";
import { bacaHandle } from "../files/io.js";

const EKSTENSI_TEKS = new Set([
  "js", "mjs", "cjs", "jsx", "ts", "tsx", "py", "rb", "go", "rs",
  "c", "h", "cpp", "hpp", "cc", "cxx", "cs", "java", "kt", "kts",
  "php", "lua", "sh", "bash", "zsh", "html", "htm", "css", "scss",
  "less", "json", "md", "markdown", "txt", "yml", "yaml", "toml",
  "xml", "sql", "dart", "swift", "vue", "svelte", "ini", "cfg",
  "conf", "env", "gradle", "cmake",
]);

const NAMA_TEKS = new Set(["Dockerfile", "Makefile", ".gitignore", ".editorconfig", "LICENSE"]);

const BATAS_UKURAN = 1024 * 1024;

function potong(teks) {
  const rapi = teks.trim();
  return rapi.length > 160 ? `${rapi.slice(0, 160)}…` : rapi;
}

export function cariDiTeks(teks, pola, { regex = false, batas = 50 } = {}) {
  const hasil = [];
  if (!pola) return hasil;

  let pencari = null;
  if (regex) {
    try {
      pencari = new RegExp(pola, "gi");
    } catch {
      return hasil;
    }
  }

  const baris = teks.split("\n");
  const kataRendah = regex ? "" : pola.toLowerCase();

  for (let i = 0; i < baris.length && hasil.length < batas; i++) {
    const isi = baris[i];

    if (regex) {
      pencari.lastIndex = 0;
      let cocok;
      while ((cocok = pencari.exec(isi)) && hasil.length < batas) {
        hasil.push({ baris: i + 1, kolom: cocok.index + 1, cuplikan: potong(isi) });
        if (cocok[0].length === 0) pencari.lastIndex += 1;
      }
      continue;
    }

    const isiRendah = isi.toLowerCase();
    let dari = 0;
    while (hasil.length < batas) {
      const posisi = isiRendah.indexOf(kataRendah, dari);
      if (posisi < 0) break;
      hasil.push({ baris: i + 1, kolom: posisi + 1, cuplikan: potong(isi) });
      dari = posisi + Math.max(1, kataRendah.length);
    }
  }

  return hasil;
}

export function layakCari(nama) {
  if (NAMA_TEKS.has(nama)) return true;
  const titik = nama.lastIndexOf(".");
  if (titik < 0) return false;
  return EKSTENSI_TEKS.has(nama.slice(titik + 1).toLowerCase());
}

export async function cariDiFolder(
  akar,
  pola,
  { batas = 50, maksBerkas = 200, kedalaman = 6 } = {},
) {
  const hasil = [];
  let jumlahBerkas = 0;

  async function jelajah(dir, jalurInduk, level) {
    if (level > kedalaman || hasil.length >= batas || jumlahBerkas >= maksBerkas) return;

    let entri;
    try {
      entri = await daftarEntri(dir);
    } catch {
      return;
    }

    for (const e of entri) {
      if (hasil.length >= batas || jumlahBerkas >= maksBerkas) return;

      const jalur = jalurInduk ? `${jalurInduk}/${e.nama}` : e.nama;

      if (e.jenis === "directory") {
        await jelajah(e.handle, jalur, level + 1);
        continue;
      }

      if (!layakCari(e.nama)) continue;
      jumlahBerkas += 1;

      try {
        const { teks, ukuran } = await bacaHandle(e.handle);
        if (ukuran > BATAS_UKURAN) continue;
        for (const m of cariDiTeks(teks, pola, { batas: batas - hasil.length })) {
          hasil.push({ nama: e.nama, jalur, handle: e.handle, ...m });
        }
      } catch {
        // berkas tidak terbaca, lewati
      }
    }
  }

  await jelajah(akar, "", 0);
  return hasil;
}
