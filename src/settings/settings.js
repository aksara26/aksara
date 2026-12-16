// Pengaturan tampilan editor. Disimpan di localStorage supaya bertahan setelah
// halaman dimuat ulang. Nilai selalu dinormalisasi agar data lama atau rusak
// tidak membuat editor gagal tampil.

import { normalisasiPintasan } from "../ui/shortcut.js";

const KUNCI = "aksara-pengaturan";
const KUNCI_SHORTCUT = "aksara-shortcut";

export const PENGATURAN_AWAL = Object.freeze({
  ukuranFont: 14,
  ukuranTab: 2,
  bungkusBaris: false,
});

export const SHORTCUT_AWAL = Object.freeze({
  "palet.buka": "Ctrl+Shift+P",
  "tab.simpan": "Ctrl+S",
  "berkas.format": "Shift+Alt+F",
  "berkas.pratinjau": "Ctrl+Shift+V",
  "tampilan.pengaturan": "Ctrl+,",
});

function angkaDalam(nilai, min, maks, cadangan) {
  if (nilai === null || nilai === undefined || nilai === "" || typeof nilai === "boolean") {
    return cadangan;
  }
  const angka = Number(nilai);
  if (!Number.isFinite(angka)) return cadangan;
  return Math.min(maks, Math.max(min, Math.round(angka)));
}

export function normalisasiPengaturan(data) {
  return {
    ukuranFont: angkaDalam(data?.ukuranFont, 10, 24, PENGATURAN_AWAL.ukuranFont),
    ukuranTab: angkaDalam(data?.ukuranTab, 1, 8, PENGATURAN_AWAL.ukuranTab),
    bungkusBaris: Boolean(data?.bungkusBaris),
  };
}

export function normalisasiShortcut(data) {
  const bersih = {};
  for (const [id, kunci] of Object.entries(data || {})) {
    if (typeof kunci !== "string" || !kunci.trim()) continue;
    const baku = normalisasiPintasan(kunci);
    if (baku) bersih[id] = baku;
  }
  return { ...SHORTCUT_AWAL, ...bersih };
}

export function bacaPengaturan() {
  try {
    const mentah = localStorage.getItem(KUNCI);
    return normalisasiPengaturan(mentah ? JSON.parse(mentah) : {});
  } catch {
    return { ...PENGATURAN_AWAL };
  }
}

export function simpanPengaturan(data) {
  const bersih = normalisasiPengaturan(data);
  try {
    localStorage.setItem(KUNCI, JSON.stringify(bersih));
  } catch {
    // localStorage bisa diblokir; pengaturan tetap berlaku untuk sesi ini.
  }
  return bersih;
}

export function bacaShortcut() {
  try {
    const mentah = localStorage.getItem(KUNCI_SHORTCUT);
    return normalisasiShortcut(mentah ? JSON.parse(mentah) : {});
  } catch {
    return { ...SHORTCUT_AWAL };
  }
}

export function simpanShortcut(data) {
  const bersih = normalisasiShortcut(data);
  try {
    localStorage.setItem(KUNCI_SHORTCUT, JSON.stringify(bersih));
  } catch {
    // localStorage bisa diblokir
  }
  return bersih;
}

export function resetShortcut() {
  try {
    localStorage.removeItem(KUNCI_SHORTCUT);
  } catch {
    // abaikan
  }
  return { ...SHORTCUT_AWAL };
}
