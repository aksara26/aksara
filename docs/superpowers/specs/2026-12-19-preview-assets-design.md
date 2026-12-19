# Pratinjau Aset Lokal — Design

## Intent

Perbaiki pratinjau HTML dan Markdown agar stylesheet dan gambar relatif tampil seperti saat dokumen dibuka dari proyek. Saat ini pemanggil pratinjau membuang jalur/handle berkas, sehingga iframe `srcdoc` tidak mengetahui folder asal.

## Goals

- Resolusi aset relatif berdasarkan folder proyek yang dipilih, untuk pratinjau HTML dan Markdown.
- Dukung stylesheet lokal, gambar HTML/Markdown, dan URL aset `url(...)` di CSS.
- Pertahankan iframe `sandbox` tanpa skrip dan isolasi aplikasi.
- Batasi pembacaan aset pada folder proyek yang sudah dipilih; jangan membuka akses filesystem arbitrer.
- Tampilkan penjelasan bila aset relatif tidak bisa diakses, misalnya berkas dibuka sendiri tanpa folder proyek.

## Non-goals

- Menjalankan JavaScript dalam pratinjau.
- Mengubah fitur editor, penyimpanan, plugin, atau LSP.
- Mengubah cara aset `http(s):`, `data:`, dan fragmen URL diperlakukan.
- Membuka direktori di luar folder proyek atau mendukung URL filesystem absolut.

## Approaches

1. **Sematkan aset lokal sebagai data URL (dipilih).** Baca aset melalui kapabilitas folder yang sudah dipilih, ubah referensi lokal, lalu render pada iframe sandbox. Lebih banyak kerja daripada `base URL`, tetapi konsisten di Electron/browser dan tidak memberi dokumen akses path langsung.
2. **Atur `base URL` ke folder sumber.** Perubahan lebih kecil, tetapi bergantung pada perilaku origin/file di browser dan Electron serta lebih sulit membatasi pembacaan ke folder yang dipilih.

## Constraints and decisions

- Sumber berkas dan folder harus berasal dari handle/jalur yang sudah diotorisasi oleh penjelajah proyek.
- Referensi yang keluar dari root atau tidak bisa dibaca tidak boleh diam-diam membuka path lain; laporkan aset yang gagal dengan jelas.
- Stylesheet lokal di-inline dan URL aset di dalamnya diselesaikan relatif terhadap stylesheet tersebut.
- Hanya inline `text/css`, gambar PNG/JPEG/GIF/WebP/AVIF/SVG/ICO, dan font WOFF/WOFF2/TTF/OTF; jangan baca HTML atau JavaScript sebagai aset.
- Tanpa folder proyek, pratinjau tetap tersedia tetapi memberi pesan bahwa aset relatif tidak dapat dimuat.
- Tidak menambah dependency; gunakan parser/primitive yang sudah tersedia.

## Verification

- Tes unit untuk resolusi path, MIME/data URL, CSS, referensi eksternal, dan penolakan path di luar root.
- Tes browser untuk Markdown dan HTML dengan stylesheet serta gambar relatif yang dibuka dari proyek, dan untuk iframe yang tetap tanpa skrip.
- Jalankan suite unit, E2E, build, dan smoke Electron setelah perubahan.

## Builder calls

- Untuk file yang dibuka tanpa folder proyek, aset relatif tidak dimuat; minta pengguna membuka folder yang memuat berkas.
- Pertahankan URL eksternal yang eksplisit seperti `https:` tanpa mengambil atau mengubahnya di backend lokal.
