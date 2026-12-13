// Jembatan desktop. Saat halaman dibuka di browser biasa, modul ini pasif dan
// aplikasi memakai File System Access API atau unduhan seperti sebelumnya.
// Di Electron, preload menyediakan window.aksaraDesktop yang memanggil proses
// utama lewat IPC.

const api = typeof window !== "undefined" ? window.aksaraDesktop : null;

export const desktop = Boolean(api);

function namaDariJalur(jalur) {
  const bagian = jalur.split(/[\\/]/);
  return bagian[bagian.length - 1] || jalur;
}

// Handle desktop sengaja berupa data biasa tanpa method, supaya bisa disimpan
// ke IndexedDB dan dipulihkan setelah aplikasi dibuka ulang.
export function folderDariJalur(jalur, nama = namaDariJalur(jalur)) {
  return { __aksara: true, kind: "directory", name: nama, jalur };
}

export function berkasDariJalur(jalur, nama = namaDariJalur(jalur)) {
  return { __aksara: true, kind: "file", name: nama, jalur };
}

export async function pilihFolderDesktop() {
  const jalur = await api.pilihFolder();
  return jalur ? folderDariJalur(jalur) : null;
}

export async function pilihSimpanDesktop(nama) {
  const jalur = await api.pilihSimpan(nama);
  return jalur ? berkasDariJalur(jalur) : null;
}

export async function daftarDesktop(folder) {
  const entri = await api.daftar(folder.jalur);
  return entri.map((e) =>
    e.kind === "directory" ? folderDariJalur(e.jalur, e.name) : berkasDariJalur(e.jalur, e.name),
  );
}

export function bacaDesktop(berkas) {
  return api.baca(berkas.jalur);
}

export function tulisDesktop(berkas, teks) {
  return api.tulis(berkas.jalur, teks);
}

export async function buatBerkasDesktop(folder, nama) {
  const jalur = await api.buatFile(folder.jalur, nama);
  return berkasDariJalur(jalur, nama);
}

export function hapusDesktop(berkas) {
  return api.hapus(berkas.jalur, berkas.kind === "directory");
}

export async function ubahNamaDesktop(berkas, namaBaru) {
  const jalur = await api.ubahNama(berkas.jalur, namaBaru);
  return berkasDariJalur(jalur, namaBaru);
}

export function samaDesktop(a, b) {
  return Boolean(a?.__aksara && b?.__aksara && a.jalur === b.jalur);
}
