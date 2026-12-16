// Contoh plugin Aksara.
//
// Cara memasang: klik tombol "Plugin" di aplikasi, pilih berkas ini, lalu
// jalankan perintahnya dari command palette (Ctrl+Shift+P).
//
// PERINGATAN: plugin berjalan di halaman yang sama dengan editor dan punya
// akses penuh ke DOM, localStorage, isi dokumen, dan jaringan. Pasang hanya
// plugin yang kamu tulis sendiri atau sudah kamu baca seluruhnya.

export default {
  nama: "Contoh: Huruf Besar",

  activate(api) {
    api.addCommand("Huruf Besar", () => {
      const teks = api.getSelection();
      if (!teks) {
        api.pesan("Pilih teks dulu, lalu jalankan perintah Huruf Besar.");
        return;
      }
      api.replaceSelection(teks.toUpperCase());
    });

    api.addCommand("Sisipkan Tanggal", () => {
      const tanggal = new Date().toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      });
      api.insert(tanggal);
    });
  },
};
