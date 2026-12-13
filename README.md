# Aksara

Editor kode berbasis web dengan penyorotan sintaks untuk banyak bahasa. Dibuat dengan CodeMirror 6 dan Vite, dan bisa dijalankan langsung di browser tanpa memasang aplikasi apa pun.

Tujuan jangka panjangnya adalah editor ringan yang nyaman untuk belajar dan mengerjakan proyek kecil: banyak bahasa, terminal, dan fitur bantuan kode. Peta jalannya ada di [KERANGKA_AKSARA.md](./KERANGKA_AKSARA.md).

> **Status:** Level 1 sudah berjalan di browser. Editor bisa membuka file, mewarnai sintaks, dan menyimpan salinan. Belum ada test otomatis, dan fitur Level 2 ke atas belum dibuat.

## 1. Fitur

Tiga label status dipakai di seluruh dokumen ini:

- **Siap** — sudah ada, sudah dicoba, berjalan.
- **Contoh kode** — kode ada di [KERANGKA_AKSARA.md](./KERANGKA_AKSARA.md), belum diuji jalan.
- **Rencana** — belum dibuat.

| Fitur | Status |
|---|---|
| Editor dengan nomor baris, undo/redo, cari dan ganti | Siap |
| Penyorotan sintaks banyak bahasa (143 bahasa) | Siap |
| Deteksi bahasa otomatis dari nama file | Siap |
| Pemilihan bahasa manual lewat dropdown | Siap |
| Buka file dan unduh salinan (Ctrl+S) | Siap |
| Tema gelap dan terang | Siap |
| Status bar: nama file, bahasa, posisi kursor | Siap |
| Tab dan file explorer | Rencana |
| Pelengkapan otomatis dan penanda error (LSP) | Rencana |
| Terminal | Contoh kode |
| Plugin buatan sendiri | Contoh kode |
| Menjalankan kode (runner) | Rencana |
| Debugger, Git, kolaborasi | Rencana |

## 2. Yang perlu dipasang

| Program | Versi | Untuk |
|---|---|---|
| Node.js | 20.19+ atau 22.12+ | Menjalankan Vite |
| npm | ikut Node.js | Memasang paket |
| Git | versi apa pun yang terbaru | Menyimpan riwayat |
| Browser modern | Chrome, Firefox, Safari, atau Edge terbaru | Membuka editor |

Versi yang sudah dicoba di mesin pengembangan:

```
node v22.23.4
npm  10.9.9
git  2.56.1
```

Cek versimu sendiri:

```bash
node -v
npm -v
git --version
```

## 3. Menjalankan

Proyek sudah berisi kode dan paket. Cukup jalankan:

```bash
npm run dev
```

Buka alamat yang muncul di terminal, biasanya `http://localhost:5173`.

Jika `node_modules` belum ada (misalnya setelah mengunduh proyek ini dari tempat lain):

```bash
npm install
```

Perintah lain:

```bash
npm run build     # hasil produksi di folder dist/
npm run preview   # mencoba hasil build
```

Jika ingin membangun proyek ini dari nol di folder kosong:

```bash
npm create vite@latest . -- --template vanilla
npm install
npm install codemirror @codemirror/state @codemirror/view @codemirror/commands @codemirror/language @codemirror/language-data @lezer/highlight
```

Saat `npm create vite` bertanya karena folder tidak kosong, pilih **Ignore files and continue**. Jangan pilih *Remove existing files*, karena dokumen ini dan kode akan terhapus.

## 4. Cara pakai

| Aksi | Cara |
|---|---|
| Membuka file | Tombol **Buka**, lalu pilih file `.js`, `.py`, `.cpp`, `.html`, dan seterusnya |
| Memilih bahasa manual | Dropdown **Bahasa**. Pilih *Otomatis (nama file)* untuk kembali ke deteksi otomatis |
| Menyimpan salinan | Tombol **Unduh** atau **Ctrl+S** (Mac: **Cmd+S**) |
| Mencari teks | **Ctrl+F** |
| Mengganti teks | **Ctrl+H** atau lewat panel cari |
| Undo / redo | **Ctrl+Z** / **Ctrl+Y** |
| Mengganti tema | Tombol **Tema** di bagian atas |
| Indentasi dengan Tab | Tekan **Tab**; untuk keluar dari editor pakai **Escape** lalu **Tab** |

Deteksi bahasa berjalan otomatis dari **nama file**. File `skrip.txt` yang isinya kode Python tetap dianggap teks biasa; untuk kasus itu, pilih bahasanya lewat dropdown. Pilihan manual berlaku untuk file yang sedang terbuka dan kembali ke otomatis saat kamu membuka file lain.

Yang perlu dipahami: tombol **Unduh** mengunduh **salinan** file, bukan menimpa file asli di komputermu. Browser tidak diberi izin menulis ke disk. Penyimpanan langsung ke file asli baru direncanakan di Level 2 lewat File System Access API (hanya browser berbasis Chromium) atau lewat aplikasi desktop.

## 5. Struktur folder

Saat ini:

```
editorcode/
├── README.md               # dokumen ini
├── KERANGKA_AKSARA.md      # dasar teknis dan sistem bahasa
├── index.html
├── styles.css
├── package.json
└── src/
    ├── main.js
    ├── editor/             # setup CodeMirror, status bar
    ├── languages/          # deteksi otomatis, pilihan manual
    ├── files/              # buka dan unduh
    └── themes/             # tema gelap dan terang
```

Folder `server/` belum dibuat. Isinya baru diperlukan mulai Level 4 (LSP) dan Level 5 (terminal, runner).

Rincian tiap file dan kode yang diperlukan ada di [KERANGKA_AKSARA.md](./KERANGKA_AKSARA.md).

## 6. Keamanan

Aksara dirancang untuk dipakai di komputer sendiri. Beberapa hal yang harus diingat:

1. **Terminal dan runner memberi akses penuh ke komputermu.** Batasi ke `localhost`, jangan pernah membukanya ke internet.
2. **Plugin adalah kode yang berjalan di halamanmu.** Hanya pasang plugin yang kamu tulis atau sudah kamu baca seluruhnya.
3. **Jangan menjalankan kode orang lain di server tanpa isolasi.** Butuh batas CPU, memori, waktu, dan jaringan. Container Docker biasa belum tentu cukup.
4. **Jangan taruh API key di frontend.** Simpan di backend.
5. **Ini bukan kotak pasir.** Fitur-fitur ini adalah alat untuk kodemu sendiri, bukan tempat mengeksekusi kode yang tidak dipercaya.

## 7. Masalah umum

| Masalah | Yang dicek |
|---|---|
| `npm` tidak dikenali | Node.js belum terpasang, atau terminal belum dibuka ulang setelah pemasangan |
| Vite gagal jalan | Versi Node.js terlalu lama; cek dengan `node -v` |
| `Failed to resolve import` | Ulangi `npm install` di bagian 3 |
| Penyorotan sintaks tidak muncul | Nama ekstensi file tidak dikenali CodeMirror; coba file dengan ekstensi yang jelas |
| Halaman kosong setelah `npm run dev` | Buka konsol browser (F12); biasanya ada error JavaScript di sana |
| Ctrl+S memunculkan dialog simpan browser | Keymap `Mod-s` belum terpasang dengan benar |
| `node-pty` gagal dipasang (Level 5) | Linux: butuh `python3`, `make`, `g++`. Windows: butuh Visual Studio Build Tools |
| Terminal menolak koneksi | Asal halaman tidak cocok. Jalankan Vite di `localhost` atau `127.0.0.1`, bukan alamat IP lain |

## 8. Tahapan

Pengerjaan dibagi enam level. Satu level dianggap selesai hanya jika seluruh daftar centangnya terpenuhi. Urutan lengkapnya ada di [KERANGKA_AKSARA.md](./KERANGKA_AKSARA.md), bagian 9.

| Level | Isi | Status |
|---|---|---|
| 1 | Editor dasar: penyorotan sintaks, buka/unduh, tema | Selesai, diuji di browser |
| 2 | Kelola proyek: tab, file explorer, simpan langsung | Belum mulai |
| 3 | Kenyamanan: command palette, pengaturan, format kode | Belum mulai |
| 4 | Kecerdasan kode: LSP untuk satu bahasa | Belum mulai |
| 5 | Menjalankan kode: terminal dan runner | Belum mulai |
| 6 | Lanjutan: debugger, plugin berizin, kolaborasi, AI | Belum mulai |

Level 1 sudah lulus uji manual: berkas `.js`, `.py`, `.cpp`, dan `.html` terbuka dengan warna yang benar di browser, dan `npm run build` berhasil. Yang belum ada adalah test otomatis dan pengujian di banyak browser. Catatan lengkapnya ada di KERANGKA bagian 10.

Target berikutnya adalah **Level 2**: tab, file explorer, dan simpan langsung ke berkas asli.

## 9. Untuk pengembang

Dokumen ini hanya menjelaskan **apa** aplikasinya dan **cara memakainya**. Untuk **cara membangunnya** — struktur kode, sistem bahasa, contoh kode editor, tema, plugin, terminal, dan keputusan teknis — buka [KERANGKA_AKSARA.md](./KERANGKA_AKSARA.md).

Lisensi belum ditetapkan. Tambahkan sebelum proyek dibagikan ke publik.

## 10. Referensi

- CodeMirror 6 — <https://codemirror.net>
- Vite — <https://vite.dev>
- Language Server Protocol — <https://microsoft.github.io/language-server-protocol/>
- xterm.js — <https://xtermjs.org>
- Tauri (aplikasi desktop) — <https://tauri.app>
