// Pemuat plugin. Plugin adalah satu berkas JavaScript yang mengekspor default
// { nama, activate(api) }. Plugin berjalan di halaman yang sama dengan editor,
// jadi UI wajib menampilkan peringatan sebelum memasang.
//
// Sumber plugin disimpan pemanggil (main.js) agar bisa dimuat lagi saat halaman
// dibuka. Fungsi di sini hanya mengubah teks sumber menjadi perintah aktif.

import { daftarkanPerintah, hapusPerintahDenganAwalan } from "../commands/registry.js";

function idAman(teks) {
  const bersih = String(teks)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return bersih || "perintah";
}

function buatApi({ view, pesan, awalan, namaPlugin, idPerintah }) {
  return {
    getDoc: () => view.state.doc.toString(),
    getSelection() {
      const { from, to } = view.state.selection.main;
      return view.state.sliceDoc(from, to);
    },
    replaceSelection(teksBaru) {
      view.dispatch(view.state.replaceSelection(String(teksBaru)));
    },
    insert(teksBaru) {
      view.dispatch(view.state.replaceSelection(String(teksBaru)));
    },
    addCommand(label, jalan) {
      if (typeof label !== "string" || !label.trim()) {
        throw new Error("addCommand butuh label teks.");
      }
      if (typeof jalan !== "function") {
        throw new Error("addCommand butuh fungsi.");
      }
      const id = `${awalan}-${idAman(label)}`;
      daftarkanPerintah({
        id,
        label,
        keterangan: `Plugin: ${namaPlugin}`,
        jalan,
      });
      idPerintah.push(id);
      return id;
    },
    pesan: (teksPesan) => pesan(String(teksPesan)),
  };
}

// Mengaktifkan plugin dari teks sumber. `awalan` menjadi awalan id perintah,
// sehingga main.js bisa mencabut semua perintah plugin itu tanpa memuat ulang.
export async function aktifkanPlugin({
  sumber,
  nama = "Plugin",
  view,
  pesan = () => {},
  awalan = "plugin",
}) {
  const url = URL.createObjectURL(new Blob([sumber], { type: "text/javascript" }));
  const idPerintah = [];

  try {
    // Vite tidak boleh mencoba membundel URL blob ini.
    const modul = await import(/* @vite-ignore */ url);
    const plugin = modul.default;

    if (!plugin || typeof plugin.activate !== "function") {
      throw new Error("Plugin harus mengekspor default { nama, activate(api) }.");
    }

    const namaPlugin = plugin.nama ?? nama;
    const api = buatApi({ view, pesan, awalan, namaPlugin, idPerintah });

    try {
      await plugin.activate(api);
    } catch (galat) {
      // Jangan tinggalkan perintah setengah jadi bila activate gagal.
      hapusPerintahDenganAwalan(`${awalan}-`);
      throw galat;
    }

    return { nama: namaPlugin, jumlahPerintah: idPerintah.length, idPerintah };
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Dipakai dialog pemasangan: membaca berkas, mengaktifkan, dan mengembalikan
// sumbernya agar pemanggil bisa menyimpannya.
export async function pasangPlugin({ berkas, view, pesan, awalan }) {
  const sumber = await berkas.text();
  const hasil = await aktifkanPlugin({
    sumber,
    nama: berkas.name,
    view,
    pesan,
    awalan,
  });
  return { ...hasil, sumber };
}
