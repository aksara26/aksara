import { languages } from "@codemirror/language-data";

// Nama tampilan -> LanguageDescription. Isinya dibangun sekali saat halaman
// dimuat, supaya pemilihan manual tidak perlu mencocokkan nama lagi.
const peta = new Map();

export function isiDaftarBahasa(select) {
  peta.clear();
  select.replaceChildren(new Option("Otomatis (nama file)", ""));

  const daftar = [...languages].sort((a, b) => a.name.localeCompare(b.name, "id"));
  for (const deskripsi of daftar) {
    if (peta.has(deskripsi.name)) continue;
    peta.set(deskripsi.name, deskripsi);
    select.append(new Option(deskripsi.name, deskripsi.name));
  }
}

export async function muatPilihan(nama) {
  const deskripsi = peta.get(nama);
  if (!deskripsi) return null;
  try {
    return { support: await deskripsi.load(), label: deskripsi.name };
  } catch (galat) {
    console.warn(`Gagal memuat bahasa ${nama}:`, galat);
    return { support: [], label: "Teks biasa" };
  }
}
