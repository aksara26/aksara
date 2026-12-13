import { LanguageDescription } from "@codemirror/language";
import { languages } from "@codemirror/language-data";

export function cariDeskripsi(namaBerkas) {
  return LanguageDescription.matchFilename(languages, namaBerkas) ?? null;
}

export async function muatBahasa(namaBerkas) {
  const deskripsi = cariDeskripsi(namaBerkas);
  if (!deskripsi) {
    return { support: [], label: "Teks biasa" };
  }
  try {
    const support = await deskripsi.load();
    return { support, label: deskripsi.name };
  } catch (galat) {
    console.warn(`Gagal memuat bahasa untuk ${namaBerkas}:`, galat);
    return { support: [], label: "Teks biasa" };
  }
}
