# Aksara

Editor kode berbasis web dengan penyorotan sintaks untuk banyak bahasa. Dibuat dengan CodeMirror 6 dan Vite, dan bisa dijalankan langsung di browser tanpa memasang aplikasi apa pun.

Tujuan jangka panjangnya adalah editor ringan yang nyaman untuk belajar dan mengerjakan proyek kecil: banyak bahasa, terminal, dan fitur bantuan kode. Peta jalannya ada di [KERANGKA_AKSARA.md](./KERANGKA_AKSARA.md).

> **Status:** Level 1, Level 2, dan Level 3 sudah berjalan, baik di browser maupun sebagai aplikasi desktop Linux. Editor punya tab, penjelajah folder, simpan langsung ke berkas asli, pencarian proyek, pemulihan sesi, command palette, pengaturan tampilan, formatter, tema kustom, pintasan yang bisa diubah, plugin tersimpan, dan pratinjau Markdown/HTML. Level 4 ke atas belum dibuat.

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
| Banyak tab, masing-masing dengan isi dan riwayat undo sendiri | Siap |
| Penanda berkas belum disimpan per tab | Siap |
| Buka file dan simpan (Ctrl+S) | Siap |
| Penjelajah folder: buka, buat, ubah nama, hapus | Siap, Chromium saja |
| Simpan langsung ke berkas asli lewat File System Access API | Siap, Chromium saja |
| Cari di seluruh proyek dan lompat ke hasil | Siap |
| Pemulihan tab setelah halaman dimuat ulang | Siap |
| Tema gelap dan terang | Siap |
| Status bar: nama file, bahasa, posisi kursor | Siap |
| Command palette (Ctrl+Shift+P) | Siap |
| Pengaturan font, lebar tab, dan word wrap | Siap |
| Format kode dengan Prettier (JS/TS, CSS, HTML, JSON, Markdown, YAML) | Siap |
| Tema kustom yang dibuat dan disimpan dari dalam aplikasi | Siap |
| Pintasan keyboard yang bisa diubah lewat Pengaturan | Siap |
| Plugin JavaScript dengan pemuat dan penyimpanan otomatis | Siap, tanpa kotak pasir |
| Pratinjau Markdown dan HTML di iframe ber-sandbox | Siap, skrip diblokir |
| Unit test (Vitest) dan uji browser (Playwright) | Siap |
| Aplikasi desktop Linux (Electron, AppImage) | Siap |
| Pelengkapan otomatis dan penanda error (LSP) | Rencana |
| Terminal | Contoh kode |
| Split view | Rencana |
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

```text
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
npm test          # unit test (Vitest)
npm run test:e2e  # uji browser (Playwright)
npm run desktop   # build lalu jalankan versi desktop
npm run dist      # paket AppImage di folder rilis/
```

### Versi desktop

Paket siap pakai untuk Linux ada di `rilis/Aksara-0.3.0-x86_64.AppImage` (sekitar 121 MB), dan di [GitHub Releases](https://github.com/aksara26/aksara/releases).

Unduh lewat terminal:

```bash
curl -L -O https://github.com/aksara26/aksara/releases/download/v0.3.0/Aksara-0.3.0-x86_64.AppImage
chmod +x Aksara-0.3.0-x86_64.AppImage
./Aksara-0.3.0-x86_64.AppImage
```

Atau dengan `wget`:

```bash
wget https://github.com/aksara26/aksara/releases/download/v0.3.0/Aksara-0.3.0-x86_64.AppImage
```

Versi terbaru selalu ada di <https://github.com/aksara26/aksara/releases/latest>.

Setiap rilis juga menyertakan `SHA256SUMS.txt`. Unduh berkas itu ke folder yang sama, lalu periksa paket:

```bash
curl -L -O https://github.com/aksara26/aksara/releases/download/v0.3.0/SHA256SUMS.txt
sha256sum -c SHA256SUMS.txt
```

Jika muncul galat FUSE, jalankan `./Aksara-0.3.0-x86_64.AppImage --appimage-extract-and-run`, atau pasang `libfuse2`.

Di versi desktop, membuka folder dan menyimpan berkas memakai dialog bawaan sistem, bukan prompt izin browser. Isi tab tetap dipulihkan setelah aplikasi ditutup. Paket Windows dan macOS belum dibangun; membangunnya butuh mesin atau CI dengan sistem operasi tersebut.

Jika ingin membangun proyek ini dari nol di folder kosong:

```bash
npm create vite@latest . -- --template vanilla
npm install
npm install codemirror @codemirror/state @codemirror/view @codemirror/commands @codemirror/language @codemirror/language-data @lezer/highlight prettier marked
```

Saat `npm create vite` bertanya karena folder tidak kosong, pilih **Ignore files and continue**. Jangan pilih *Remove existing files*, karena dokumen ini dan kode akan terhapus.

## 4. Cara pakai

| Aksi | Cara |
|---|---|
| Membuka file | Tombol **Buka**, lalu pilih satu atau beberapa file |
| Tab baru | Tombol **Baru** |
| Pindah tab | Klik tab. Setiap tab menyimpan isi dan riwayat undo sendiri |
| Menutup tab | Klik **×** pada tab. Tab yang belum disimpan akan meminta konfirmasi |
| Membuka folder proyek | Tombol **Buka folder** di panel kiri (Chromium saja) |
| Berkas baru di proyek | Pilih folder tujuan, lalu **+ Berkas** |
| Ubah nama atau hapus | Pilih berkas di daftar proyek, lalu **Ubah nama** atau **Hapus** |
| Cari di proyek | Isi kolom **Cari di proyek**, tekan Enter, lalu klik hasil untuk lompat ke barisnya |
| Memilih bahasa manual | Dropdown **Bahasa**. Pilih *Otomatis (nama file)* untuk kembali ke deteksi otomatis |
| Menyimpan | Tombol **Simpan** atau **Ctrl+S** (Mac: **Cmd+S**) |
| Mencari teks di tab aktif | **Ctrl+F** |
| Mengganti teks | **Ctrl+H** atau lewat panel cari |
| Undo / redo | **Ctrl+Z** / **Ctrl+Y** |
| Mengganti tema cepat | Tombol **Tema** atau **Ctrl+T** (bergantian gelap/terang) |
| Mengelola dan membuat tema | **Pengaturan** → tab **Tema** → **Kelola tema** |
| Membuka command palette | **Ctrl+Shift+P**, atau tombol **Perintah** |
| Mengubah font, lebar tab, word wrap | Tombol **Pengaturan**, atau **Ctrl+,** |
| Mengubah pintasan keyboard | **Pengaturan** → tab **Shortcut**, lalu isi kombinasi baru |
| Memformat dokumen | Tombol **Format** atau **Shift+Alt+F** |
| Pratinjau Markdown/HTML | Tombol **Pratinjau** atau **Ctrl+Shift+V** |
| Memasang plugin | Tombol **Plugin**, lalu pilih satu berkas `.js` |
| Menghapus plugin | Tombol **Plugin**, lalu **Hapus** pada plugin yang dipasang |
| Indentasi dengan Tab | Tekan **Tab**; untuk keluar dari editor pakai **Escape** lalu **Tab** |

Deteksi bahasa berjalan otomatis dari **nama file**. File `skrip.txt` yang isinya kode Python tetap dianggap teks biasa; untuk kasus itu, pilih bahasanya lewat dropdown. Pilihan manual berlaku untuk file yang sedang terbuka dan ikut tersimpan saat halaman dimuat ulang.

Cara **Simpan** bergantung pada asal berkas dan browser:

| Keadaan | Yang terjadi saat Ctrl+S |
|---|---|
| Berkas dibuka dari folder proyek (Chromium) | Langsung menulis ke berkas asli. Browser mungkin meminta izin sekali |
| Berkas dibuka lewat tombol **Buka** | Membuka dialog **Simpan sebagai**, lalu menulis ke lokasi yang dipilih (Chromium) |
| Tab baru yang belum punya berkas | Sama seperti di atas: dialog **Simpan sebagai** (Chromium) |
| Firefox atau Safari | Mengunduh salinan berkas; berkas asli tidak berubah |

Penjelajah folder dan simpan langsung memakai File System Access API, yang saat ini hanya ada di browser berbasis Chromium (Chrome, Edge, Opera). Di Firefox dan Safari, tombol **Buka folder** dinonaktifkan dan tombol **Simpan** mengunduh salinan.

Di aplikasi desktop, tabel di atas tetap berlaku, tetapi dialog izin browser diganti dialog bawaan sistem. Setelah aplikasi dibuka ulang, folder yang pernah dipilih masih bisa ditulis tanpa bertanya lagi.

Isi tab, nama, bahasa pilihan, dan isi berkas disimpan di IndexedDB. Saat halaman dimuat ulang, tab-tab itu kembali. Izin menulis ke berkas tidak selalu bisa dipulihkan otomatis oleh browser; jika diminta, setujui izinnya sekali lagi. Untuk folder proyek, pilih ulang folder yang sama lewat **Buka folder** setelah memuat ulang.

**Format** memakai Prettier yang dimuat saat pertama kali dipakai. Bahasa yang didukung saat ini: JavaScript/JSX, TypeScript/TSX, CSS/SCSS/LESS, HTML/Vue, JSON/JSONC, Markdown/MDX, dan YAML. Python, C, C++, Go, dan Rust belum punya formatter; tombol Format akan menampilkan pesan bahwa bahasa itu belum didukung.

**Tema** bisa diganti cepat lewat tombol **Tema** (gelap/terang) atau diatur dari **Pengaturan** → tab **Tema**. Di sana ada tema bawaan dan tombol **Kelola tema** untuk membuat tema kustom: pilih warna latar, teks, panel, dan warna penyorotan sintaks. Tema kustom disimpan di `localStorage` dan tetap dipakai setelah halaman dimuat ulang.

**Plugin** adalah satu berkas `.js` yang mengekspor `{ nama, activate(api) }`. Plugin berjalan di halaman yang sama dengan editor dan punya akses penuh ke DOM, localStorage, isi dokumen, serta jaringan. Sumber plugin disimpan di `localStorage`, lalu dimuat otomatis setiap halaman dibuka. Pasang hanya plugin yang kamu tulis sendiri atau sudah kamu baca seluruhnya, dan hapus lewat tombol **Plugin** bila tidak dipakai lagi. Contoh ada di `extensions/contoh-plugin.js`.

**Pratinjau** membuka Markdown atau HTML di iframe dengan `sandbox` kosong. Artinya skrip di dalam dokumen tidak berjalan dan dokumen tidak bisa menyentuh aplikasi. Untuk HTML yang butuh JavaScript, pratinjau ini hanya menampilkan tampilan statis.

**Pintasan** bawaan dapat diubah di **Pengaturan** → tab **Shortcut**. Isinya kombinasi seperti `Ctrl+Shift+P` atau `Shift+Alt+F`. Tombol **Reset ke default** mengembalikan pintasan bawaan. Pintasan yang tidak dikenal ditolak dengan pesan di dialog.

## 5. Struktur folder

Saat ini:

```text
editorcode/
├── README.md               # dokumen ini
├── KERANGKA_AKSARA.md      # dasar teknis dan sistem bahasa
├── index.html
├── styles.css
├── package.json
├── vite.config.js
├── playwright.config.js
├── vitest.config.js
├── desktop/               # proses utama Electron dan preload
├── build/                 # ikon aplikasi
├── src/
│   ├── main.js
│   ├── editor/             # setup CodeMirror, status bar
│   ├── languages/          # deteksi otomatis, pilihan manual
│   ├── tabs/               # model tab dan tab bar
│   ├── files/              # buka, simpan, sesi, penjelajah folder
│   ├── search/             # pencarian teks dan folder
│   ├── platform/           # deteksi desktop dan jembatan berkas
│   ├── settings/           # pengaturan tampilan di localStorage
│   ├── commands/           # registry perintah
│   ├── format/             # pemetaan parser dan Prettier
│   ├── plugins/            # pemuat plugin
│   ├── preview/            # pratinjau Markdown/HTML
│   ├── ui/                 # dialog, palette, toast, pencocokan pintasan
│   └── themes/             # tema bawaan dan tema kustom
├── extensions/             # contoh plugin
├── tests/
│   ├── unit/               # Vitest
│   └── e2e/                # Playwright
└── rilis/                  # paket AppImage
```

Folder `server/` belum dibuat. Isinya baru diperlukan mulai Level 4 (LSP) dan Level 5 (terminal, runner).

Rincian tiap file dan kode yang diperlukan ada di [KERANGKA_AKSARA.md](./KERANGKA_AKSARA.md).

## 6. Keamanan

Aksara dirancang untuk dipakai di komputer sendiri. Beberapa hal yang harus diingat:

1. **Terminal dan runner memberi akses penuh ke komputermu.** Batasi ke `localhost`, jangan pernah membukanya ke internet.
2. **Plugin adalah kode yang berjalan di halamanmu.** Hanya pasang plugin yang kamu tulis atau sudah kamu baca seluruhnya.
3. **Jangan menjalankan kode orang lain di server tanpa isolasi.** Butuh batas CPU, memori, waktu, dan jaringan. Container Docker biasa belum tentu cukup.
4. **Jangan taruh API key di frontend.** Simpan di backend.
5. **Izin tulis hanya sebatas yang kamu setujui.** Aksara tidak bisa membaca atau menulis berkas di luar folder yang kamu pilih. Saat memilih folder, hanya buka folder yang kamu percaya, karena Aksara bisa membuat, mengubah nama, dan menghapus berkas di dalamnya.
6. **Ini bukan kotak pasir.** Fitur-fitur ini adalah alat untuk kodemu sendiri, bukan tempat mengeksekusi kode yang tidak dipercaya.
7. **Plugin tersimpan berjalan otomatis.** Sumber plugin disimpan di browser dan dijalankan lagi setiap halaman dibuka. Hapus plugin yang tidak dipakai lewat tombol **Plugin**.

## 7. Masalah umum

| Masalah | Yang dicek |
|---|---|
| `npm` tidak dikenali | Node.js belum terpasang, atau terminal belum dibuka ulang setelah pemasangan |
| Vite gagal jalan | Versi Node.js terlalu lama; cek dengan `node -v` |
| `Failed to resolve import` | Ulangi `npm install` di bagian 3 |
| Penyorotan sintaks tidak muncul | Nama ekstensi file tidak dikenali CodeMirror; coba file dengan ekstensi yang jelas |
| Halaman kosong setelah `npm run dev` | Buka konsol browser (F12); biasanya ada error JavaScript di sana |
| Ctrl+S memunculkan dialog simpan browser | Keymap `Mod-s` belum terpasang dengan benar |
| Ctrl+S membuka dialog **Simpan sebagai** | Tab belum terhubung ke berkas di disk; ini normal untuk tab baru atau berkas yang dibuka lewat tombol **Buka** |
| Perubahan tidak masuk ke berkas asli | Browser bukan Chromium (memakai unduhan), atau izin tulis ditolak |
| Tombol **Buka folder** tidak aktif | Browser bukan Chromium. Pakai Chrome atau Edge |
| Daftar proyek kosong setelah muat ulang | Di browser, izin folder tidak dipulihkan otomatis; klik **Buka folder** dan pilih folder yang sama |
| Format menolak berkas | Bahasa itu belum punya formatter. Yang didukung: JS/TS, CSS, HTML, JSON, Markdown, YAML |
| Format gagal dengan pesan sintaks | Prettier menemukan kesalahan sintaks; perbaiki dulu berkasnya |
| Plugin tidak mau dipasang | Pastikan berkas `.js` mengekspor default `{ nama, activate(api) }`. Beberapa konfigurasi CSP memblokir impor `blob:` |
| Plugin hilang setelah menutup browser | `localStorage` diblokir atau penuh, sehingga sumber plugin gagal disimpan |
| Pintasan baru tidak bekerja | Pastikan formatnya dikenal, misalnya `Ctrl+Shift+P`; pintasan yang bentrok dengan sistem tetap bisa direbut browser |
| Pratinjau HTML kosong | Skrip diblokir oleh sandbox. Pratinjau hanya menampilkan HTML statis |
| AppImage tidak mau jalan | Pasang `libfuse2`, atau jalankan dengan `--appimage-extract-and-run` |
| `node-pty` gagal dipasang (Level 5) | Linux: butuh `python3`, `make`, `g++`. Windows: butuh Visual Studio Build Tools |
| Terminal menolak koneksi | Asal halaman tidak cocok. Jalankan Vite di `localhost` atau `127.0.0.1`, bukan alamat IP lain |

## 8. Tahapan

Pengerjaan dibagi enam level. Satu level dianggap selesai hanya jika seluruh daftar centangnya terpenuhi. Urutan lengkapnya ada di [KERANGKA_AKSARA.md](./KERANGKA_AKSARA.md), bagian 9.

| Level | Isi | Status |
|---|---|---|
| 1 | Editor dasar: penyorotan sintaks, buka/unduh, tema | Selesai, diuji di browser |
| 2 | Kelola proyek: tab, penjelajah folder, simpan langsung, cari proyek | Selesai, diuji otomatis |
| 3 | Kenyamanan: command palette, pengaturan, tema kustom, pintasan, format kode, plugin, pratinjau | Selesai, diuji otomatis |
| 4 | Kecerdasan kode: LSP untuk satu bahasa | Berikutnya |
| 5 | Menjalankan kode: terminal dan runner | Belum mulai |
| 6 | Lanjutan: debugger, plugin berizin, kolaborasi, AI | Belum mulai |

Level 3 lulus uji otomatis: 45 unit test (Vitest) dan 24 uji browser (Playwright di Chromium headless). Uji browser mencakup command palette, pengaturan yang bertahan setelah muat ulang, pintasan yang diubah, tema kustom, format JavaScript, penolakan format Python, pemasangan plugin contoh beserta perintahnya, plugin yang dimuat otomatis setelah reload dan bisa dihapus, serta pratinjau Markdown di iframe ber-sandbox. Uji browser memakai folder dan handle tiruan, jadi dialog izin asli, ubah nama, dan hapus di disk tetap perlu dicoba manual sekali.

Versi desktop Linux sudah dibangun dan diuji asap tanpa GUI. Uji asapnya sekarang ikut menjalankan command palette, format Prettier, plugin dari `blob:`, pratinjau Markdown, dan pengaturan font. Tampilan di sesi grafis sungguhan dan paket Windows/macOS belum diuji. Catatan lengkapnya ada di KERANGKA bagian 10.

Satu butir Level 3 sengaja belum dikerjakan: **split view**. Fitur itu belum masuk kode dan tidak dihitung selesai. Target berikutnya adalah **Level 4**: LSP untuk satu bahasa.

## 9. Untuk pengembang

Dokumen ini hanya menjelaskan **apa** aplikasinya dan **cara memakainya**. Untuk **cara membangunnya** — struktur kode, sistem bahasa, contoh kode editor, tema, plugin, terminal, dan keputusan teknis — buka [KERANGKA_AKSARA.md](./KERANGKA_AKSARA.md).

Lisensi belum ditetapkan. Tambahkan sebelum proyek dibagikan ke publik.

## 10. Referensi

- CodeMirror 6 — <https://codemirror.net>
- Vite — <https://vite.dev>
- Prettier — <https://prettier.io/docs/browser>
- marked — <https://marked.js.org>
- Electron (aplikasi desktop) — <https://www.electronjs.org>
- Language Server Protocol — <https://microsoft.github.io/language-server-protocol/>
- xterm.js — <https://xtermjs.org>
- Tauri (alternatif desktop) — <https://tauri.app>
