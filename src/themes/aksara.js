import { TEMA_BAWAAN, buatTemaCodeMirror, daftarTema } from "./custom.js";

// Mengubah id tema menjadi ekstensi CodeMirror. Tema bawaan dan tema kustom
// memakai jalur yang sama, jadi tema buatan pengguna langsung terpakai di
// editor tanpa menambah daftar di sini.
export function temaDari(id) {
  const tema = daftarTema()[id] ?? TEMA_BAWAAN.gelap;
  return buatTemaCodeMirror(tema);
}
