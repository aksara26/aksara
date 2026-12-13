export async function bacaBerkas(berkas) {
  return { nama: berkas.name, teks: await berkas.text() };
}

export function unduhBerkas(teks, nama) {
  const blob = new Blob([teks], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const tautan = document.createElement("a");
  tautan.href = url;
  tautan.download = nama;
  document.body.append(tautan);
  tautan.click();
  tautan.remove();
  // Jangan cabut URL segera; sebagian browser membatalkan unduhan.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// File System Access API. Hanya tersedia di browser berbasis Chromium.
export const dukungSimpanLangsung =
  typeof window !== "undefined" && "showSaveFilePicker" in window;

export async function bacaHandle(handle) {
  const berkas = await handle.getFile();
  return { nama: berkas.name, teks: await berkas.text() };
}

export async function tulisHandle(handle, teks) {
  const aliran = await handle.createWritable();
  await aliran.write(teks);
  await aliran.close();
}

export async function izinTulis(handle, mintaIzin = false) {
  if (!handle || typeof handle.queryPermission !== "function") return false;
  const opsi = { mode: "readwrite" };
  const status = await handle.queryPermission(opsi);
  if (status === "granted") return true;
  if (!mintaIzin) return false;
  try {
    return (await handle.requestPermission(opsi)) === "granted";
  } catch {
    return false;
  }
}

export async function pilihTujuanSimpan(nama) {
  return window.showSaveFilePicker({ suggestedName: nama });
}
