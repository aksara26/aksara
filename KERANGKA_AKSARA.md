# Aksara: kerangka teknis

Dokumen ini adalah **dasar pembangunan** Aksara: keputusan teknis, sistem bahasa, struktur folder, dan kode yang diperlukan.

Untuk penjelasan aplikasi dan cara memakainya, buka [README.md](./README.md). Dokumen ini untuk saat menulis kode.

> **Status:** Level 1, Level 2, dan Level 3 **sudah ditulis, dijalankan, dan diuji otomatis**, termasuk paket desktop Linux (Electron, AppImage). Bagian 5 berisi salinan berkas asli sampai Level 3 dan jembatan desktop. Terminal (bagian 7) masih rancangan dan belum diuji.

Isi: [1. Ringkasan](#1-ringkasan) · [2. Keputusan arsitektur](#2-keputusan-arsitektur) · [3. Sistem bahasa](#3-sistem-bahasa) · [4. Struktur folder](#4-struktur-folder) · [5. Kode Level 1 sampai Level 3](#5-kode-level-1-sampai-level-3) · [6. Plugin](#6-plugin) · [7. Terminal](#7-terminal) · [8. Keamanan](#8-keamanan) · [9. Roadmap](#9-roadmap) · [10. Verifikasi Level 1 sampai Level 3](#10-verifikasi-level-1-sampai-level-3) · [11. Glosarium](#11-glosarium) · [12. Referensi](#12-referensi)

---

## 1. Ringkasan

Aksara adalah editor kode berbasis web. Bagian intinya:

| Bagian | Teknologi | Mulai dipakai |
|---|---|---|
| Editor | CodeMirror 6 | Level 1 |
| Build dan dev server | Vite | Level 1 |
| Penyorotan sintaks | `@codemirror/language-data` | Level 1 |
| Tab, sesi, dan penjelajah folder | CodeMirror `EditorState`, IndexedDB, File System Access API | Level 2 |
| Aplikasi desktop Linux | Electron + protokol `app://` | Level 2 |
| Formatter di browser | Prettier standalone | Level 3 |
| Pratinjau Markdown/HTML | `marked` + iframe ber-sandbox | Level 3 |
| Jembatan LSP | Node.js + WebSocket | Level 4 |
| Terminal | xterm.js + node-pty | Level 5 |
| Paket desktop lintas platform | Tauri atau Electron | Level 6 |

Prinsip yang dipegang sepanjang pengerjaan:

1. **Selesaikan satu level sebelum pindah.** Level dianggap selesai hanya jika daftar centangnya lulus.
2. **Satu bahasa selesai penuh sebelum bahasa kedua.** Ini berlaku untuk LSP, bukan untuk penyorotan sintaks.
3. **Tambah bahasa = tambah data, bukan ubah kode inti.**
4. **Keamanan adalah batas, bukan tambahan.** Terminal dan runner tidak pernah dibuka ke internet.
5. **Jangan mengklaim sesuatu berjalan sebelum dicoba.** Status di dokumen harus jujur.

### Non-goals

Sengaja **tidak** dikerjakan, agar lingkupnya tidak melebar:

- Editor untuk ponsel. Targetnya layar lebar dengan keyboard.
- Menjalankan kode orang lain atau membuka Aksara sebagai layanan publik.
- Dukungan LSP untuk semua bahasa sekaligus. Satu per satu.
- Kolaborasi real-time sebelum Level 6.
- Menjadi pengganti penuh VS Code. Aksara adalah editor ringan untuk belajar dan proyek kecil.

---

## 2. Keputusan arsitektur

Keputusan dicatat di sini supaya tidak dipertanyakan ulang di tengah jalan.

### 2.1 Bahasa pemrograman: JavaScript dulu

| Level | Bahasa |
|---|---|
| 1–3 | JavaScript |
| 4–6 | Evaluasi TypeScript |

Alasan: kerangka ini seluruhnya JavaScript, dan biaya migrasi masih rendah selama file masih sedikit. Menambah TypeScript di awal berarti belajar dua hal sekaligus.

**Pemicu pindah ke TypeScript** (mana pun yang lebih dulu):

1. File sumber lebih dari 20, atau
2. Mulai menyambung LSP di Level 4, atau
3. Bug "salah nama field" sering baru ketahuan saat aplikasi berjalan.

Catatan penting: TypeScript memeriksa **kode sendiri**, bukan data yang datang dari jaringan. Data dari WebSocket tetap perlu diperiksa manual, dengan atau tanpa TypeScript.

### 2.2 Frontend dulu, backend menyusul

Level 1–3 hanya butuh browser dan Vite. Server Node.js baru muncul di Level 4 (LSP) dan Level 5 (terminal, runner). Jangan membuat folder `server/` sebelum ada isinya.

### 2.3 Node.js atau Tauri

**Putuskan sebelum Level 4.** Alasannya: `node-pty` dan language server adalah proses Node.js. Jika akhirnya memilih Tauri, backend Node harus dijalankan sebagai proses terpisah atau ditulis ulang dalam Rust. Ini pekerjaan besar, jadi jangan ditunda sampai Level 5.

Rekomendasi awal: tetap Node.js sampai Level 5 selesai, baru evaluasi Tauri.

**Keputusan sementara (Level 2, 13 Desember 2026): Electron.** Versi desktop dibangun lebih awal dengan Electron 45 dan dibungkus sebagai AppImage Linux. Alasannya:

- Aplikasi sudah berbasis web; Electron memuat hasil build Vite tanpa menulis ulang UI.
- File System Access API tidak tersedia di Electron maupun Tauri, jadi akses berkas tetap butuh jembatan native. Di Electron jembatan itu cukup IPC + modul `fs`, tanpa Rust.
- `node-pty` dan language server (Level 4–5) nanti berjalan langsung di proses Node.js yang sama.

Konsekuensinya, ukuran paket besar (sekitar 121 MB) karena membawa Chromium. Tauri tetap dipertimbangkan bila ukuran paket menjadi masalah. Keputusan akhir Node.js vs Tauri tetap ditunda sampai Level 4.

### 2.4 Model plugin

Plugin adalah satu file `.js` yang dipasang pengguna lewat tombol **Plugin**, lalu dijalankan di halaman yang sama dengan editor. Implementasinya sudah ada sejak Level 3 (kode di 5.26, contoh di 5.28).

- **Pemuatan:** isi berkas diubah menjadi `Blob`, lalu diimpor dengan `import(URL.createObjectURL(...))`.
- **Penyimpanan:** teks sumber plugin disimpan di `localStorage` dengan kunci `aksara-plugin-terpasang`, lalu dimuat ulang otomatis setiap halaman dibuka. Memasang plugin dengan nama yang sama mengganti entri lama, dan tombol **Hapus** mencabut perintahnya tanpa reload.
- **API sempit:** plugin hanya menerima `getDoc`, `getSelection`, `replaceSelection`, `insert`, `addCommand`, dan `pesan`.
- **Tanpa kotak pasir.** Plugin punya akses penuh ke halaman, termasuk DOM, `localStorage`, jaringan, dan data editor. UI wajib menampilkan peringatan sebelum memasang.
- **Hanya untuk kode sendiri.** README dan dialog pemasangan memperingatkan ini, termasuk bahwa plugin tersimpan berjalan otomatis.
- **Tidak bisa `import` paket npm.** Blob tidak punya resolusi modul. Plugin harus satu berkas mandiri.

Alternatif yang lebih aman (iframe terpisah + pesan terstruktur) sengaja ditunda ke Level 6 bersama "sistem plugin dengan izin terbatas".

### 2.5 Penyimpanan

| Level | Cara |
|---|---|
| 1 | Unduh salinan lewat Blob. Tidak menyentuh file asli. |
| 2 | File System Access API (`showSaveFilePicker`, handle folder), hanya Chromium, butuh secure context. Sesi tab disimpan di IndexedDB. Firefox dan Safari tetap mengunduh salinan |
| 3 | Pengaturan tampilan, pintasan, tema aktif, tema kustom, dan sumber plugin di `localStorage`. Plugin yang tersimpan dimuat otomatis saat halaman dibuka |
| 6 | Tauri: akses file langsung |

Setiap tab **wajib** punya tanda "belum disimpan". Tanpa itu, pengguna bisa mengira berkas asli sudah berubah padahal belum, terutama di browser yang hanya mengunduh salinan.

---

## 3. Sistem bahasa

Ini bagian inti Aksara. Targetnya banyak bahasa, jadi sistemnya harus dibuat agar menambah bahasa tidak menyentuh kode inti.

### 3.1 Empat lapis dukungan

Setiap bahasa bisa didukung bertahap. Tidak semua bahasa butuh keempat lapis.

| Lapis | Wajib | Yang dibutuhkan | Contoh |
|---|---|---|---|
| 1. Penyorotan sintaks | **Ya** | `@codemirror/language-data` | semua bahasa di daftar |
| 2. LSP: pelengkapan otomatis, hover, penanda error | Tidak | language server + jembatan WebSocket | Pyright, clangd, gopls |
| 3. Formatter | Tidak | program CLI | Ruff, clang-format, Prettier |
| 4. Runner dan debugger | Tidak | program CLI | `python3`, `g++`, debugpy |

Lapis 1 murah dan bisa menyala untuk puluhan bahasa sekaligus. Lapis 2–4 mahal: tiap bahasa butuh program tambahan, konfigurasi, dan pengujian.

Sejak Level 3, lapis 3 punya dua jalur. **Prettier** berjalan di browser untuk JavaScript/TypeScript, CSS/SCSS/LESS, HTML/Vue, JSON/JSONC, Markdown/MDX, dan YAML. Bahasa yang tidak punya formatter JavaScript (Python, C, C++, Go, Rust) nanti memakai program CLI di `server/`. Karena itu, aturan "frontend tidak menyimpan perintah" berlaku untuk perintah proses, bukan untuk Prettier yang seluruhnya berjalan di halaman.

### 3.2 Aturan penambahan bahasa

1. **Lapis 1 tidak diedit per bahasa.** `@codemirror/language-data` sudah memetakan ekstensi file ke mode penyorotan. Menambah bahasa berarti memastikan ekstensinya dikenali, bukan menulis kode baru.
2. **Lapis 2–4 satu bahasa dulu sampai selesai**, memenuhi daftar di bagian 3.5, baru bahasa kedua.
3. **Frontend tidak menyimpan perintah proses.** Perintah LSP, formatter CLI, dan runner hidup di `server/`. Pengecualian: formatter JavaScript murni seperti Prettier boleh berjalan di browser karena tidak memanggil proses sistem.
4. **Perintah dijalankan sebagai daftar argumen, tanpa shell.** Nama file diisi sebagai satu argumen utuh, sehingga nama file aneh tidak bisa menyisipkan perintah lain.
5. **Pemuatan bahasa bersifat lazy.** `desc.load()` memuat paket bahasa saat file dibuka. Jangan mengimpor semua bahasa di awal.
6. **Deteksi otomatis selalu bisa ditimpa manual.** Nama file tidak selalu cukup: berkas tanpa ekstensi, ekstensi ambigu, atau kode yang ditempel ke editor kosong. Dropdown bahasa menyelesaikannya tanpa mengubah deteksi otomatis.

### 3.3 Pembagian tanggung jawab

```text
Frontend (src/languages/)
  nama file  ->  LanguageDescription  ->  dukungan penyorotan
  hanya itu. Tidak ada daftar perintah.

Frontend (src/format/)
  nama file  ->  parser Prettier  ->  teks diformat di browser
  hanya untuk bahasa yang didukung Prettier.

Backend (server/languages/)
  id bahasa  ->  { lsp, format, build, run }
  menjalankan proses, menangani stdout/stderr, mengirim hasil
```

Frontend **tidak** mengirim perintah proses apa pun ke backend. Yang dikirim hanya id bahasa dan isi file. Backend memutuskan perintahnya sendiri. Ini mencegah halaman web menyuruh server menjalankan apa saja.

### 3.4 Bentuk entri registry (Level 4 ke atas)

Satu berkas per bahasa di `server/languages/`:

```js
// server/languages/python.js
export default {
  nama: "Python",
  ekstensi: [".py"],
  highlight: "python", // id di @codemirror/language-data, hanya untuk rujukan
  lsp: { cmd: "pyright-langserver", args: ["--stdio"] },
  format: { cmd: "ruff", args: ["format", "${file}"] },
  run: { cmd: "python3", args: ["${file}"] },
};
```

```js
// server/languages/cpp.js
export default {
  nama: "C++",
  ekstensi: [".cpp", ".cc", ".cxx"],
  header: [".h", ".hpp"], // tidak bisa dijalankan
  highlight: "cpp",
  lsp: { cmd: "clangd", args: [] },
  format: { cmd: "clang-format", args: ["-i", "${file}"] },
  build: { cmd: "g++", args: ["-O2", "-o", "${out}", "${file}"] },
  run: { cmd: "${out}", args: [] },
};
```

Aturan pengisian:

- `${file}` diganti nama file masukan.
- `${out}` diganti nama berkas hasil build di folder kerja sementara. Nilainya **selalu** dibuat backend, tidak pernah dari frontend.
- Setiap entri divalidasi saat dimuat: perintah harus ada, `ekstensi` tidak boleh kosong.
- Jika program belum terpasang, backend mengembalikan pesan jelas: *"clangd tidak ditemukan. Pasang lewat package manager."* Bukan error mentah.

### 3.5 Syarat satu bahasa dianggap selesai

Untuk setiap bahasa yang didukung penuh:

- [ ] Penyorotan sintaks benar untuk berkas contoh
- [ ] Pelengkapan otomatis dan penanda error muncul
- [ ] Format berjalan dan hasilnya masuk ke editor
- [ ] Kode bisa dijalankan dan keluarannya tampil
- [ ] Pesan jelas jika program pendukung belum terpasang
- [ ] Tidak ada peringatan di konsol browser maupun terminal server

### 3.6 Gelombang bahasa

Penyorotan sintaks (lapis 1) tersedia untuk semua bahasa di tabel ini sejak Level 1. Kolom LSP dan seterusnya dikerjakan sesuai level.

**Gelombang 1** — target utama:

| Bahasa | Ekstensi | Language server | Formatter | Menjalankan |
|---|---|---|---|---|
| Python | `.py` | Pyright | Ruff | `python3` |
| JavaScript / TypeScript | `.js` `.mjs` `.ts` `.jsx` `.tsx` | typescript-language-server | Prettier | `node` |
| HTML / CSS / JSON | `.html` `.css` `.json` | vscode-langservers-extracted | Prettier | browser (HTML/CSS) |
| C / C++ | `.c` `.cpp` `.h` `.hpp` | clangd | clang-format | `gcc` / `g++` |

**Gelombang 2:**

| Bahasa | Ekstensi | Language server | Formatter | Menjalankan |
|---|---|---|---|---|
| PHP | `.php` | Intelephense (sebagian berbayar) atau Phpactor | PHP-CS-Fixer | `php` |
| Java | `.java` | Eclipse JDT LS | google-java-format | `javac`, `java` |
| Go | `.go` | gopls | gofmt | `go run` |
| Rust | `.rs` | rust-analyzer | rustfmt | `cargo run` |

**Gelombang 3:**

| Bahasa | Ekstensi | Language server | Formatter | Menjalankan |
|---|---|---|---|---|
| C# | `.cs` | roslyn-language-server | CSharpier | `dotnet run` |
| Kotlin | `.kt` `.kts` | kotlin-lsp | ktlint | `kotlinc` / Gradle |
| Bash | `.sh` | bash-language-server | shfmt | `bash` |
| Lua | `.lua` | lua-language-server | StyLua | `lua` |
| Dart | `.dart` | `dart language-server` | `dart format` | `dart run` |
| SQL | `.sql` | sqls | sql-formatter | klien database |

Dukungan LSP beberapa proyek di atas masih berubah status. **Verifikasi ulang saat bahasa itu dikerjakan**, jangan menganggap tabel ini berlaku selamanya.

**Penyorotan saja** — tidak direncanakan punya LSP, tapi tetap berwarna:

| Berkas | Ekstensi |
|---|---|
| Markdown | `.md` `.markdown` |
| YAML | `.yml` `.yaml` |
| TOML | `.toml` |
| XML | `.xml` |
| Dockerfile | `Dockerfile` |
| Teks biasa | sisanya, termasuk `Makefile` dan `.gitignore` |

`Makefile` dan `.gitignore` tidak punya mode penyorotan di `@codemirror/language-data`. Keduanya tampil sebagai teks biasa. Jika suatu saat diperlukan, mode-nya harus ditulis sendiri atau diambil dari `@codemirror/legacy-modes`.

---

## 4. Struktur folder

### 4.1 Sekarang

```text
editorcode/
├── README.md
├── KERANGKA_AKSARA.md
├── index.html
├── styles.css
├── package.json
├── vite.config.js
├── playwright.config.js
├── vitest.config.js
├── desktop/
│   ├── main.js           # proses utama Electron
│   └── preload.cjs       # jembatan IPC ke renderer
├── build/
│   └── icon.png          # ikon aplikasi
├── extensions/
│   └── contoh-plugin.js  # plugin contoh untuk Level 3
├── src/
│   ├── main.js
│   ├── editor/
│   │   ├── setup.js      # EditorView, Compartment, keymap
│   │   └── status.js     # status bar
│   ├── languages/
│   │   ├── detect.js     # nama file -> dukungan bahasa
│   │   └── picker.js     # daftar bahasa untuk pemilihan manual
│   ├── tabs/
│   │   ├── model.js      # data tab dan penanda kotor
│   │   └── ui.js         # tab bar
│   ├── files/
│   │   ├── io.js         # baca, simpan, unduh, izin handle
│   │   ├── store.js      # sesi di IndexedDB
│   │   └── explorer.js   # penjelajah folder
│   ├── search/
│   │   └── cari.js       # cari di teks dan folder
│   ├── platform/
│   │   └── desktop.js    # deteksi Electron dan handle berkas native
│   ├── settings/
│   │   └── settings.js   # pengaturan tampilan di localStorage
│   ├── commands/
│   │   └── registry.js   # pendaftaran dan pencarian perintah
│   ├── format/
│   │   ├── parsers.js    # nama file -> parser Prettier
│   │   └── format.js     # pemuatan Prettier dan pluginnya
│   ├── plugins/
│   │   └── loader.js     # impor plugin dari blob URL
│   ├── preview/
│   │   └── preview.js    # pratinjau Markdown/HTML ber-sandbox
│   ├── ui/
│   │   ├── dialog.js     # dialog teks pengganti window.prompt
│   │   ├── palette.js    # command palette
│   │   ├── settings.js   # dialog pengaturan
│   │   ├── shortcut.js   # normalisasi dan pencocokan pintasan
│   │   └── toast.js      # pesan singkat
│   └── themes/
│       ├── aksara.js     # id tema -> ekstensi CodeMirror
│       └── custom.js     # data tema bawaan dan tema kustom
├── tests/
│   ├── unit/
│   │   ├── model.test.js
│   │   ├── cari.test.js
│   │   ├── format.test.js
│   │   ├── perintah.test.js
│   │   └── shortcut.test.js
│   └── e2e/
│       ├── editor.spec.js
│       ├── folder.spec.js
│       ├── kustom.spec.js
│       └── level3.spec.js
├── dist/                 # hasil build web, tidak disimpan di git
└── rilis/                # paket AppImage + SHA256SUMS, tidak disimpan di git
```

### 4.2 Target Level 1 (sudah tercapai)

```text
editorcode/
├── index.html
├── styles.css
├── package.json
├── vite.config.js
├── .gitignore
└── src/
    ├── main.js
    ├── editor/
    │   ├── setup.js      # EditorView, Compartment, keymap
    │   └── status.js     # status bar
    ├── languages/
    │   ├── detect.js     # nama file -> dukungan bahasa
    │   └── picker.js     # daftar bahasa untuk pemilihan manual
    ├── files/
    │   └── io.js         # baca berkas, unduh salinan
    └── themes/
        └── aksara.js     # tema gelap dan terang
```

### 4.3 Target akhir

```text
editorcode/
├── src/
│   ├── main.js
│   ├── editor/       # setup editor (Level 1)
│   ├── languages/    # deteksi bahasa (Level 1), registry tampilan (Level 3)
│   ├── files/        # buka, unduh (Level 1), tab dan explorer (Level 2)
│   ├── settings/     # pengaturan tampilan dan pintasan (Level 3)
│   ├── commands/     # registry perintah (Level 3)
│   ├── format/       # formatter Prettier (Level 3)
│   ├── plugins/      # pemuat plugin (Level 3)
│   ├── preview/      # pratinjau Markdown/HTML (Level 3)
│   ├── terminal/     # tampilan xterm.js (Level 5)
│   ├── platform/     # jembatan desktop (Level 2)
│   ├── ui/           # dialog, palette, toast, pintasan (Level 2–3)
│   ├── themes/       # tema bawaan dan tema kustom (Level 1–3)
│   └── lsp/          # klien LSP (Level 4)
├── desktop/          # Electron: proses utama dan preload (Level 2)
├── extensions/       # plugin contoh (Level 3)
└── server/
    ├── languages/    # registry perintah per bahasa (Level 4)
    ├── lsp.js        # jembatan WebSocket ke language server (Level 4)
    └── terminal.js   # node-pty (Level 5)
```

Folder dibuat saat isinya mulai ditulis, bukan sebelumnya.

---

## 5. Kode Level 1 sampai Level 3

Bagian ini adalah salinan berkas asli yang **sudah dijalankan** dan diuji di proyek. Anggap sebagai dokumentasi kode sekaligus rujukan saat mengubahnya.

Perbedaan dari rancangan awal, beserta alasannya:

| Rancangan awal | Yang dipakai sekarang | Alasan |
|---|---|---|
| `if (name !== fileName) return;` | Penghitung `nomorPermintaan` | Penjaga balapan yang andal |
| `desc.load()` tanpa penanganan | `try/catch` | Paket bahasa gagal dimuat tidak mematikan editor |
| Tema hanya gelap | Dua tema + `localStorage` | Level 1 meminta gelap dan terang |
| Warna di-hardcode | Variabel CSS | Satu sumber warna, mudah diubah |
| `revokeObjectURL` langsung | Ditunda 1 detik | Unduhan bisa gagal di sebagian browser |
| Tanpa petunjuk penyimpanan | Penanda "belum disimpan" | Pengguna tidak boleh mengira berkas asli sudah berubah |
| Hanya deteksi otomatis | Deteksi otomatis + dropdown 143 bahasa | Nama berkas tidak selalu cukup |
| Satu dokumen, satu `EditorState` | Satu `EditorState` per tab, satu `EditorView` bersama | Riwayat undo terpisah tiap tab tanpa membuat banyak view |
| Sesi hilang saat muat ulang | Sesi tab di IndexedDB | Nama, isi, bahasa, dan jalur kembali setelah reload |
| Simpan hanya mengunduh salinan | Handle berkas + File System Access API | Menulis ke berkas asli di Chromium; unduhan tetap jadi cadangan |
| Tanpa pencarian proyek | Cari di tab terbuka dan folder di disk | Satu tempat untuk menemukan teks di seluruh proyek |
| Tanpa pengaturan | Compartment CodeMirror + `localStorage` | Font, tab, dan word wrap berubah tanpa membuat ulang state |
| Formatter hanya rancangan | Prettier standalone dimuat dinamis | Chunk besar tidak masuk bundel awal |
| Plugin belum ada | Pemuat blob URL + registry perintah + penyimpanan sumber | Perintah bawaan dan plugin memakai jalur yang sama, plugin bertahan setelah reload |
| Tema hanya dua pilihan | Tema bawaan berupa data + tema kustom buatan pengguna | Warna bisa diubah tanpa menyentuh kode |
| Pintasan hardcode | Satu pencocok pintasan global + pengaturan | Semua perintah memakai jalur yang sama dan bisa diubah |
| Pratinjau belum ada | iframe dengan `sandbox` kosong | Markdown/HTML tidak bisa menyentuh aplikasi |
| Tanpa test otomatis | Vitest 45 unit test + Playwright 24 uji browser | Perubahan tidak merusak alur yang sudah jalan |

Pola Level 2 dan 3, sebelum masuk ke kode:

- **Satu `EditorView`, satu `EditorState` per tab.** View adalah wadah yang tampil di halaman; state menyimpan dokumen, riwayat undo, dan pilihan. Saat pindah tab, `view.setState()` menukar state. Karena itu `extensions` harus dibuat di dalam `buatEditor`, bukan di tingkat modul.
- **Sesi adalah data biasa.** Setiap tab disimpan sebagai `{ nama, teks, teksTersimpan, bahasaNama, jalur, handle }`. IndexedDB menampungnya, dengan debounce 400 ms saat mengetik dan simpan langsung setelah aksi penting.
- **Simpan memakai handle.** Handle berkas (atau folder) adalah pegangan ke lokasi asli. Browser bisa mencabut izinnya kapan saja, jadi setiap simpan memeriksa `queryPermission` dan meminta ulang bila perlu.
- **Pencarian menggabungkan dua sumber.** Tab yang terbuka dibaca dari memori; sisanya dibaca dari folder di disk. Hasil dideduplikasi lewat `jalur`.
- **Desktop memakai jembatan IPC.** Electron tidak menyediakan File System Access API. Di sana, `src/platform/desktop.js` membaca `window.aksaraDesktop` (dipasang preload) dan memakai handle berupa data biasa `{ __aksara, jalur }` yang bisa disimpan di IndexedDB.
- **Perintah adalah data.** Registry menyimpan `{ id, label, jalan, pintasan, keterangan }`. Command palette, tombol, dan pintasan keyboard memanggil id yang sama. Plugin menambah perintah lewat registry, jadi tidak perlu mengubah UI palette.
- **Pengaturan memakai Compartment.** Font, lebar tab, dan word wrap hidup di satu compartment. Saat pengaturan berubah, hanya compartment itu yang dikonfigurasi ulang; dokumen dan riwayat undo tetap utuh. Tab yang tidak aktif dikonfigurasi ulang saat dipilih.
- **Prettier dimuat dinamis.** `src/format/parsers.js` hanya memetakan nama berkas ke parser. Modul Prettier dan pluginnya baru diimpor saat Format dijalankan, lalu di-cache per kelompok parser.
- **Plugin memakai API sempit.** `src/plugins/loader.js` mengubah berkas menjadi blob, mengimpor default export, lalu menyerahkan objek API yang hanya berisi operasi editor. Sumbernya disimpan `main.js` agar bisa dimuat lagi saat halaman dibuka. Plugin tetap berjalan di halaman yang sama, jadi ini bukan kotak pasir.
- **Pintasan dicocokkan sekali.** `src/ui/shortcut.js` menormalkan dan mencocokkan kombinasi tombol. `main.js` mendengarkan `keydown` di fase capture, lalu menjalankan perintah dari registry. Tidak ada keymap per perintah yang bisa memicu aksi ganda.
- **Tema adalah data.** `src/themes/custom.js` menyimpan tema bawaan dan tema kustom dalam bentuk `{ nama, variabel, highlight }`. `temaDari(id)` mengubahnya menjadi ekstensi CodeMirror, sehingga tema buatan pengguna langsung dipakai tanpa mendaftar ulang.
- **Pratinjau di origin opaque.** iframe memakai atribut `sandbox` kosong: tanpa `allow-scripts`, tanpa `allow-same-origin`. Dokumen yang dipratinjau tidak bisa membaca `localStorage` aplikasi atau mengubah DOM induk.

### 5.1 `index.html`

```html
<!doctype html>
<html lang="id" data-theme="gelap">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Aksara</title>
    <link rel="stylesheet" href="/styles.css" />
  </head>
  <body>
    <header id="bar">
      <label class="tombol">
        Buka
        <input type="file" id="open" hidden multiple />
      </label>
      <button id="baru" type="button" title="Tab baru">Baru</button>
      <button id="save" type="button" title="Simpan (Ctrl+S)">Simpan</button>
      <button id="format" type="button" title="Format kode (Shift+Alt+F)">Format</button>
      <button id="pratinjau" type="button" title="Pratinjau Markdown atau HTML (Ctrl+Shift+V)">Pratinjau</button>
      <button id="palet" type="button" title="Command palette (Ctrl+Shift+P)">Perintah</button>
      <button id="theme" type="button" title="Ganti tema cepat (Ctrl+T)">Tema</button>
      <button id="pengaturan" type="button" title="Pengaturan editor (Ctrl+,)">Pengaturan</button>
      <button id="plugin" type="button" title="Kelola plugin JavaScript">Plugin</button>
      <label class="pilihan">
        Bahasa
        <select id="bahasa" title="Pilih bahasa secara manual"></select>
      </label>
      <span id="status"></span>
    </header>

    <div id="tabbar" role="tablist" aria-label="Berkas terbuka"></div>

    <div id="badan">
      <aside id="sisi">
        <section class="sisi-bagian">
          <div class="sisi-judul">
            <span>Proyek</span>
            <span class="sisi-aksi">
              <button id="pilih-folder" type="button">Buka folder</button>
              <button id="segarkan" type="button" title="Muat ulang daftar berkas">↻</button>
            </span>
          </div>
          <div class="sisi-alat">
            <button id="berkas-baru" type="button">+ Berkas</button>
            <button id="ubah-nama" type="button">Ubah nama</button>
            <button id="hapus" type="button">Hapus</button>
          </div>
          <div id="pohon" class="pohon-wadah"></div>
          <p id="pesan-folder" class="pesan"></p>
        </section>

        <section class="sisi-bagian">
          <div class="sisi-judul"><span>Cari di proyek</span></div>
          <form id="form-cari" class="form-cari">
            <input id="kata-cari" type="search" placeholder="kata atau regex" />
            <button type="submit">Cari</button>
          </form>
          <p id="ringkas-cari" class="pesan"></p>
          <div id="hasil-cari" class="hasil-cari"></div>
        </section>
      </aside>

      <main id="editor"></main>
    </div>

    <script type="module" src="/src/main.js"></script>
  </body>
</html>
```

### 5.2 `styles.css`

```css
:root,
[data-theme="gelap"] {
  --bg: #0f172a;
  --teks: #e2e8f0;
  --bg-panel: #111c33;
  --bg-tab: #0b1424;
  --garis: #1e293b;
  --aksen: #38bdf8;
  --editor-bg: #0f172a;
  --editor-fg: #e2e8f0;
  --editor-caret: #38bdf8;
  --editor-selection: #1e3a5f;
  --editor-gutter: #64748b;
  --editor-active-line: #16233b;
  --editor-match: #3b2f16;
  --font-editor: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  --ukuran-font: 14px;
}

[data-theme="terang"] {
  --bg: #f8fafc;
  --teks: #1e293b;
  --bg-panel: #f1f5f9;
  --bg-tab: #e8eef6;
  --garis: #e2e8f0;
  --aksen: #0284c7;
  --editor-bg: #ffffff;
  --editor-fg: #1e293b;
  --editor-caret: #0284c7;
  --editor-selection: #dbeafe;
  --editor-gutter: #94a3b8;
  --editor-active-line: #f1f5f9;
  --editor-match: #fef3c7;
}

html,
body {
  height: 100%;
  margin: 0;
}

body {
  display: flex;
  flex-direction: column;
  background: var(--bg);
  color: var(--teks);
  font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
}

#bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem;
  border-bottom: 1px solid var(--garis);
  background: var(--bg-panel);
}

.tombol,
button {
  font: inherit;
  font-size: 0.85rem;
  padding: 0.3rem 0.7rem;
  border-radius: 0.375rem;
  border: 1px solid var(--garis);
  background: transparent;
  color: inherit;
  cursor: pointer;
}

.tombol:hover,
button:hover {
  border-color: var(--aksen);
}

.pilihan {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.85rem;
}

select {
  font: inherit;
  font-size: 0.85rem;
  padding: 0.3rem 0.4rem;
  border-radius: 0.375rem;
  border: 1px solid var(--garis);
  background: var(--bg);
  color: inherit;
  max-width: 14rem;
}

#status {
  margin-left: auto;
  font-size: 0.8rem;
  color: var(--editor-gutter);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

#tabbar {
  display: flex;
  gap: 0.25rem;
  padding: 0.35rem 0.5rem 0;
  overflow-x: auto;
  background: var(--bg-tab);
  border-bottom: 1px solid var(--garis);
  scrollbar-width: thin;
}

#tabbar:empty {
  display: none;
}

.tab {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  max-width: 14rem;
  padding: 0.3rem 0.5rem 0.35rem 0.7rem;
  border: 1px solid transparent;
  border-bottom: none;
  border-radius: 0.4rem 0.4rem 0 0;
  background: transparent;
  color: var(--editor-gutter);
  white-space: nowrap;
  flex: none;
}

.tab:hover {
  border-color: var(--garis);
  color: var(--teks);
}

.tab.aktif {
  background: var(--editor-bg);
  border-color: var(--garis);
  color: var(--teks);
}

.tab-nama {
  overflow: hidden;
  text-overflow: ellipsis;
}

.tab.kotor .tab-nama::before {
  content: "● ";
  color: var(--aksen);
}

.tab-tutup {
  padding: 0 0.2rem;
  border-radius: 0.2rem;
  font-size: 1rem;
  line-height: 1;
  opacity: 0.6;
}

.tab-tutup:hover {
  opacity: 1;
  background: rgba(127, 127, 127, 0.25);
}

#editor {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  font-size: var(--ukuran-font);
}

.cm-editor {
  height: 100%;
}

/* ---------- badan: sisi + editor ---------- */

#badan {
  flex: 1;
  min-height: 0;
  display: flex;
}

#sisi {
  width: 260px;
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.5rem;
  overflow-y: auto;
  background: var(--bg-panel);
  border-right: 1px solid var(--garis);
  font-size: 0.82rem;
}

#sisi[hidden] {
  display: none;
}

.sisi-bagian {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding-bottom: 0.6rem;
  border-bottom: 1px solid var(--garis);
}

.sisi-judul {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
  font-weight: 600;
  color: var(--teks);
}

.sisi-judul button,
.sisi-alat button,
.form-cari button {
  padding: 0.2rem 0.45rem;
  font-size: 0.75rem;
}

.sisi-aksi {
  display: flex;
  gap: 0.25rem;
}

.sisi-alat {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
}

.pohon-wadah {
  min-height: 2rem;
  max-height: 40vh;
  overflow: auto;
}

.pohon {
  list-style: none;
  margin: 0;
  padding-left: 0.75rem;
}

.pohon-wadah > .pohon {
  padding-left: 0;
}

.pohon li {
  margin: 0;
}

.entri {
  display: block;
  width: 100%;
  padding: 0.15rem 0.3rem;
  border: none;
  border-radius: 0.25rem;
  background: transparent;
  color: inherit;
  text-align: left;
  font-size: 0.8rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.entri:hover {
  background: rgba(127, 127, 127, 0.12);
}

.entri.terpilih {
  background: rgba(56, 189, 248, 0.18);
}

.entri.directory {
  color: var(--teks);
}

.entri.file {
  color: var(--editor-gutter);
}

.pesan {
  margin: 0;
  font-size: 0.72rem;
  color: var(--editor-gutter);
  min-height: 1rem;
}

.form-cari {
  display: flex;
  gap: 0.25rem;
}

.form-cari input {
  flex: 1;
  min-width: 0;
  padding: 0.2rem 0.4rem;
  border-radius: 0.25rem;
  border: 1px solid var(--garis);
  background: var(--bg);
  color: inherit;
  font: inherit;
  font-size: 0.78rem;
}

.hasil-cari {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  max-height: 40vh;
  overflow: auto;
}

.hasil {
  display: block;
  width: 100%;
  padding: 0.25rem 0.3rem;
  border: none;
  border-radius: 0.25rem;
  background: transparent;
  color: inherit;
  text-align: left;
  font-size: 0.75rem;
  line-height: 1.25;
}

.hasil:hover {
  background: rgba(127, 127, 127, 0.12);
}

.hasil strong {
  display: block;
  font-weight: 600;
  color: var(--teks);
}

.hasil span {
  color: var(--editor-gutter);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  display: block;
}

/* ---------- dialog ---------- */

.dialog-aksara {
  min-width: 22rem;
  max-width: 90vw;
  padding: 1rem 1.1rem;
  border: 1px solid var(--garis);
  border-radius: 0.6rem;
  background: var(--bg-panel);
  color: var(--teks);
}

.dialog-aksara::backdrop {
  background: rgba(0, 0, 0, 0.45);
}

.dialog-aksara h2 {
  margin: 0 0 0.75rem;
  font-size: 1rem;
}

.dialog-label {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  font-size: 0.8rem;
  color: var(--editor-gutter);
}

.dialog-label input {
  font: inherit;
  font-size: 0.9rem;
  padding: 0.4rem 0.5rem;
  border-radius: 0.35rem;
  border: 1px solid var(--garis);
  background: var(--bg);
  color: var(--teks);
}

.dialog-aksi {
  display: flex;
  justify-content: flex-end;
  gap: 0.4rem;
  margin-top: 1rem;
}

.dialog-aksi .utama {
  border-color: var(--aksen);
  color: var(--aksen);
}

/* ---------- command palette ---------- */

.palet {
  width: min(38rem, 92vw);
  max-height: min(70vh, 34rem);
  padding: 0;
  border: 1px solid var(--garis);
  border-radius: 0.6rem;
  background: var(--bg-panel);
  color: var(--teks);
  overflow: hidden;
}

.palet::backdrop {
  background: rgba(0, 0, 0, 0.45);
}

.palet-kotak {
  display: flex;
  flex-direction: column;
  max-height: inherit;
}

.palet-input {
  font: inherit;
  font-size: 1rem;
  padding: 0.8rem 1rem;
  border: none;
  border-bottom: 1px solid var(--garis);
  background: var(--bg);
  color: var(--teks);
  outline: none;
}

.palet-daftar {
  list-style: none;
  margin: 0;
  padding: 0.35rem;
  overflow-y: auto;
  flex: 1;
}

.palet-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  width: 100%;
  padding: 0.5rem 0.65rem;
  border: none;
  border-radius: 0.35rem;
  background: transparent;
  color: inherit;
  text-align: left;
  font-size: 0.9rem;
}

.palet-item:hover,
.palet-item.terpilih {
  background: rgba(56, 189, 248, 0.16);
}

.palet-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.palet-pintasan {
  color: var(--editor-gutter);
  font-size: 0.72rem;
  white-space: nowrap;
}

.palet-kosong {
  padding: 0.8rem;
  color: var(--editor-gutter);
  font-size: 0.85rem;
}

.palet-petunjuk {
  margin: 0;
  padding: 0.45rem 1rem;
  border-top: 1px solid var(--garis);
  color: var(--editor-gutter);
  font-size: 0.72rem;
}

/* ---------- pengaturan ---------- */

.pengaturan-aksara {
  width: min(24rem, 92vw);
}

.baris-pengaturan {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin: 0.55rem 0;
  font-size: 0.85rem;
}

.baris-pengaturan input[type="number"] {
  width: 5.5rem;
  font: inherit;
  font-size: 0.85rem;
  padding: 0.3rem 0.4rem;
  border-radius: 0.35rem;
  border: 1px solid var(--garis);
  background: var(--bg);
  color: var(--teks);
}

.baris-centang {
  justify-content: flex-start;
}

.baris-centang input {
  accent-color: var(--aksen);
}

.catatan-pengaturan {
  margin: 0.75rem 0 0;
  color: var(--editor-gutter);
  font-size: 0.72rem;
  line-height: 1.4;
}

/* ---------- plugin ---------- */

.plugin-aksara {
  width: min(30rem, 92vw);
}

.plugin-peringatan {
  border: 1px solid #b45309;
  background: rgba(180, 83, 9, 0.12);
  padding: 0.6rem 0.7rem;
  border-radius: 0.4rem;
  font-size: 0.78rem;
  line-height: 1.45;
}

.plugin-peringatan strong {
  color: #f59e0b;
}

.plugin-aksara input[type="file"] {
  width: 100%;
  margin: 0.7rem 0 0.2rem;
  font-size: 0.8rem;
  color: var(--teks);
}

.plugin-pesan {
  margin: 0.4rem 0 0;
  color: #f87171;
  font-size: 0.78rem;
  min-height: 1rem;
}

/* ---------- pratinjau ---------- */

.pratinjau-aksara {
  width: min(92vw, 72rem);
  height: min(88vh, 54rem);
  padding: 0;
  border: 1px solid var(--garis);
  border-radius: 0.6rem;
  background: var(--bg);
  color: var(--teks);
  overflow: hidden;
}

.pratinjau-aksara::backdrop {
  background: rgba(0, 0, 0, 0.5);
}

.pratinjau-aksara[open] {
  display: flex;
  flex-direction: column;
}

.pratinjau-kepala {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.55rem 0.75rem;
  border-bottom: 1px solid var(--garis);
  background: var(--bg-panel);
}

.pratinjau-kepala h2 {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bingkai-pratinjau {
  flex: 1;
  width: 100%;
  border: 0;
  background: #fff;
}

/* ---------- toast ---------- */

.toast-wadah {
  position: fixed;
  right: 1rem;
  bottom: 1rem;
  z-index: 50;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  max-width: min(24rem, 90vw);
  pointer-events: none;
}

.toast {
  padding: 0.55rem 0.75rem;
  border: 1px solid var(--garis);
  border-left: 3px solid var(--aksen);
  border-radius: 0.4rem;
  background: var(--bg-panel);
  color: var(--teks);
  font-size: 0.8rem;
  line-height: 1.35;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
  animation: toast-masuk 0.15s ease-out;
}

.toast.galat {
  border-left-color: #f87171;
}

@keyframes toast-masuk {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
```

### 5.3 `src/themes/aksara.js`

```js
import { TEMA_BAWAAN, buatTemaCodeMirror, daftarTema } from "./custom.js";

// Mengubah id tema menjadi ekstensi CodeMirror. Tema bawaan dan tema kustom
// memakai jalur yang sama, jadi tema buatan pengguna langsung terpakai di
// editor tanpa menambah daftar di sini.
export function temaDari(id) {
  const tema = daftarTema()[id] ?? TEMA_BAWAAN.gelap;
  return buatTemaCodeMirror(tema);
}
```

Catatan: `daftarTema()` menggabungkan tema bawaan (`gelap`, `terang`, dan variannya) dengan tema kustom dari `localStorage`. Bila id tidak dikenal, editor jatuh ke tema gelap. Tema kustom memakai id `kustom-<nama>` dan tidak perlu ditambahkan ke berkas ini; lihat 5.30.

### 5.4 `src/editor/setup.js`

```js
import { basicSetup } from "codemirror";
import { Compartment, EditorState, Prec } from "@codemirror/state";
import { indentUnit } from "@codemirror/language";
import { EditorView, keymap } from "@codemirror/view";
import { indentWithTab } from "@codemirror/commands";
import { temaDari } from "../themes/aksara.js";

// Satu EditorView dipakai untuk semua tab. Setiap tab menyimpan EditorState
// sendiri, sehingga riwayat undo terpisah. Compartment dipakai agar bahasa,
// tema, dan pengaturan tampilan bisa diganti tanpa membuat ulang state.
//
// Pintasan perintah tidak dipasang di sini: main.js mencocokkannya sekali di
// tingkat window agar tetap bekerja saat fokus berada di panel lain.
export function buatEditor({ parent, tema, pengaturan, onUpdate }) {
  const compartBahasa = new Compartment();
  const compartTema = new Compartment();
  const compartTampilan = new Compartment();

  function ekstensiTampilan({ ukuranFont, ukuranTab, bungkusBaris }) {
    return [
      Prec.highest(EditorState.tabSize.of(ukuranTab)),
      Prec.high(indentUnit.of(" ".repeat(ukuranTab))),
      EditorView.theme({
        "&": { fontSize: `${ukuranFont}px` },
        ".cm-content": { fontSize: "inherit" },
        ".cm-gutters": { fontSize: "inherit" },
      }),
      bungkusBaris ? EditorView.lineWrapping : [],
    ];
  }

  const tampilanAwal = pengaturan ?? {
    ukuranFont: 14,
    ukuranTab: 2,
    bungkusBaris: false,
  };

  const extensions = [
    basicSetup,
    compartTema.of(temaDari(tema)),
    compartBahasa.of([]),
    compartTampilan.of(ekstensiTampilan(tampilanAwal)),
    keymap.of([indentWithTab]),
    EditorView.updateListener.of((update) => onUpdate && onUpdate(update)),
  ];

  const view = new EditorView({
    state: EditorState.create({ doc: "", extensions }),
    parent,
  });

  return {
    view,
    stateBaru(doc) {
      return EditorState.create({ doc, extensions });
    },
    pasangBahasa(support) {
      view.dispatch({ effects: compartBahasa.reconfigure(support) });
    },
    pasangTema(namaTema) {
      view.dispatch({ effects: compartTema.reconfigure(temaDari(namaTema)) });
    },
    pasangTampilan(pengaturanBaru) {
      view.dispatch({
        effects: compartTampilan.reconfigure(ekstensiTampilan(pengaturanBaru)),
      });
    },
  };
}
```

Yang sudah disediakan `basicSetup`: nomor baris, undo/redo, lipat kode, auto-tutup kurung, penyorotan kurung, dan panel cari-ganti.

### 5.5 `src/editor/status.js`

```js
export function buatStatus(elemen) {
  const data = {
    berkas: "untitled.txt",
    bahasa: "Teks biasa",
    kotor: false,
    baris: 1,
    kolom: 1,
  };

  function gambar() {
    const tanda = data.kotor ? "● " : "";
    elemen.textContent = `${tanda}${data.berkas} · ${data.bahasa} · ${data.baris}:${data.kolom}`;
    elemen.title = data.kotor ? "Ada perubahan yang belum diunduh" : "";
  }

  gambar();

  return {
    setBerkas(nama) {
      data.berkas = nama;
      gambar();
    },
    setBahasa(nama) {
      data.bahasa = nama;
      gambar();
    },
    setKotor(kotor) {
      data.kotor = kotor;
      gambar();
    },
    setKursor(baris, kolom) {
      data.baris = baris;
      data.kolom = kolom;
      gambar();
    },
  };
}
```

### 5.6 `src/languages/detect.js`

```js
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
```

`LanguageDescription.matchFilename` mencocokkan nama berkas utuh **dan** ekstensinya. Hasil uji terhadap 13 nama berkas:

| Berkas | Terdeteksi |
|---|---|
| `app.py` | Python |
| `main.cpp` | C++ |
| `index.html` | HTML |
| `skrip.js` | JavaScript |
| `gaya.css` | CSS |
| `data.json` | JSON |
| `skema.sql` | SQL |
| `lib.rs` | Rust |
| `utama.go` | Go |
| `Dockerfile` | Dockerfile |
| `catatan.txt` | Teks biasa |
| `tanpa-ekstensi` | Teks biasa |
| `Makefile` | Teks biasa |

### 5.7 `src/files/io.js`

```js
import {
  bacaDesktop,
  desktop,
  pilihSimpanDesktop,
  tulisDesktop,
} from "../platform/desktop.js";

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

// File System Access API. Tersedia di Chromium, dan di Electron digantikan
// jembatan desktop (window.aksaraDesktop).
export const dukungSimpanLangsung =
  desktop || (typeof window !== "undefined" && "showSaveFilePicker" in window);

export function handleDesktop(handle) {
  return Boolean(handle && handle.__aksara);
}

export async function bacaHandle(handle) {
  if (handleDesktop(handle)) {
    return bacaDesktop(handle);
  }
  const berkas = await handle.getFile();
  return { nama: berkas.name, teks: await berkas.text(), ukuran: berkas.size };
}

export async function tulisHandle(handle, teks) {
  if (handleDesktop(handle)) {
    await tulisDesktop(handle, teks);
    return;
  }
  const aliran = await handle.createWritable();
  await aliran.write(teks);
  await aliran.close();
}

export async function izinTulis(handle, mintaIzin = false) {
  if (handleDesktop(handle)) return true;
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
  if (desktop) return pilihSimpanDesktop(nama);
  const handle = await window.showSaveFilePicker({ suggestedName: nama });
  return handle;
}
```

### 5.8 `src/languages/picker.js`

```js
import { languages } from "@codemirror/language-data";

// Nama tampilan -> LanguageDescription. Isinya dibangun sekali saat halaman
// dimuat, supaya pemilihan manual tidak perlu mencocokkan nama lagi.
const peta = new Map();

export function isiDaftarBahasa(select) {
  peta.clear();
  select.replaceChildren(new Option("Otomatis (nama file)", ""));

  const daftar = [...languages].sort((a, b) => a.name.localeCompare(b.name, "id"));
  for (const deskripsi of daftar) {
    if (peta.has(deskripsi.name)) continue;
    peta.set(deskripsi.name, deskripsi);
    select.append(new Option(deskripsi.name, deskripsi.name));
  }
}

export async function muatPilihan(nama) {
  const deskripsi = peta.get(nama);
  if (!deskripsi) return null;
  try {
    return { support: await deskripsi.load(), label: deskripsi.name };
  } catch (galat) {
    console.warn(`Gagal memuat bahasa ${nama}:`, galat);
    return { support: [], label: "Teks biasa" };
  }
}
```

Dropdown diisi sekali saat halaman dimuat. Isinya 143 bahasa, diurutkan menurut nama. Nilai kosong berarti "Otomatis (nama file)".

### 5.9 `src/main.js`

```js
import { buatEditor } from "./editor/setup.js";
import { buatStatus } from "./editor/status.js";
import { muatBahasa } from "./languages/detect.js";
import { isiDaftarBahasa, muatPilihan } from "./languages/picker.js";
import {
  bacaBerkas,
  bacaHandle,
  dukungSimpanLangsung,
  izinTulis,
  pilihTujuanSimpan,
  tulisHandle,
  unduhBerkas,
} from "./files/io.js";
import { buatPenjelajah, dukungFolder } from "./files/explorer.js";
import { desktop, samaDesktop } from "./platform/desktop.js";
import { mintaTeks } from "./ui/dialog.js";
import { bacaPengaturan, simpanPengaturan, bacaShortcut, simpanShortcut } from "./settings/settings.js";
import {
  daftarkanPerintah,
  hapusPerintahDenganAwalan,
  jalankanPerintah,
  semuaPerintah,
  cariPerintah,
} from "./commands/registry.js";
import { buatPalette } from "./ui/palette.js";
import { tampilkanPesan } from "./ui/toast.js";
import { formatTeks } from "./format/format.js";
import { aktifkanPlugin, pasangPlugin } from "./plugins/loader.js";
import { bukaPratinjau, jenisPratinjau } from "./preview/preview.js";
import { cariDiFolder, cariDiTeks } from "./search/cari.js";
import {
  adaYangKotor,
  buatTab,
  cariTab,
  kotor,
  namaBelumDipakai,
  tabDariData,
} from "./tabs/model.js";
import { buatTabBar } from "./tabs/ui.js";
import { muatSesi, simpanSesi } from "./files/store.js";
import {
  daftarTema,
  ambilTemaAktif,
  simpanTemaAktif,
  terapkanVariabelCSS,
  TEMA_BAWAAN,
  hapusTema,
  simpanTemaKustom,
} from "./themes/custom.js";
import { SHORTCUT_AWAL } from "./settings/settings.js";
import { cocokPintasan, normalisasiPintasan } from "./ui/shortcut.js";

const el = {
  status: document.querySelector("#status"),
  buka: document.querySelector("#open"),
  baru: document.querySelector("#baru"),
  simpan: document.querySelector("#save"),
  format: document.querySelector("#format"),
  pratinjau: document.querySelector("#pratinjau"),
  palet: document.querySelector("#palet"),
  tema: document.querySelector("#theme"),
  pengaturan: document.querySelector("#pengaturan"),
  plugin: document.querySelector("#plugin"),
  bahasa: document.querySelector("#bahasa"),
  tabbar: document.querySelector("#tabbar"),
  editor: document.querySelector("#editor"),
  pilihFolder: document.querySelector("#pilih-folder"),
  segarkan: document.querySelector("#segarkan"),
  berkasBaru: document.querySelector("#berkas-baru"),
  ubahNama: document.querySelector("#ubah-nama"),
  hapus: document.querySelector("#hapus"),
  pohon: document.querySelector("#pohon"),
  pesanFolder: document.querySelector("#pesan-folder"),
  formCari: document.querySelector("#form-cari"),
  kataCari: document.querySelector("#kata-cari"),
  hasilCari: document.querySelector("#hasil-cari"),
  ringkasCari: document.querySelector("#ringkas-cari"),
};

const status = buatStatus(el.status);
const tabs = [];
let idAktif = null;
let temaAktif = ambilTemaAktif();
let pengaturanAktif = bacaPengaturan();
let shortcutAktif = bacaShortcut();
let nomorPermintaan = 0;
let timerSimpan = null;

document.documentElement.dataset.theme = temaAktif;
terapkanVariabelCSS(daftarTema()[temaAktif]?.variabel);
document.documentElement.style.setProperty(
  "--ukuran-font",
  `${pengaturanAktif.ukuranFont}px`,
);
isiDaftarBahasa(el.bahasa);

const editor = buatEditor({
  parent: el.editor,
  tema: temaAktif,
  pengaturan: pengaturanAktif,
  onUpdate: saatBerubah,
});
const view = editor.view;

const palette = buatPalette({
  onPesan: (teks) => tampilkanPesan(teks, { galat: true }),
});

const tabbar = buatTabBar(el.tabbar, {
  onPilih: (id) => aktifkan(id),
  onTutup: (id) => tutupTab(id),
});

const penjelajah = buatPenjelajah({
  elemen: el.pohon,
  onPesan: (teks) => {
    el.pesanFolder.textContent = teks;
  },
  onBukaBerkas: (handle, nama, jalur) => bukaHandle(handle, nama, jalur),
});

if (!dukungFolder) {
  el.pilihFolder.disabled = true;
  el.pilihFolder.title = "Membuka folder hanya tersedia di browser Chromium";
  el.berkasBaru.disabled = true;
  el.ubahNama.disabled = true;
  el.hapus.disabled = true;
}

// ---------- pengelolaan tab ----------

function tabAktif() {
  return idAktif ? cariTab(tabs, idAktif) : null;
}

function saatBerubah(update) {
  const tab = tabAktif();
  if (!tab) return;

  if (update.docChanged) {
    tab.doc = update.state.doc;
    status.setKotor(kotor(tab));
    tabbar.gambar(tabs, idAktif);
    jadwalkanSimpan();
  }

  if (update.docChanged || update.selectionSet) {
    const posisi = update.state.selection.main.head;
    const baris = update.state.doc.lineAt(posisi);
    tab.baris = baris.number;
    tab.kolom = posisi - baris.from + 1;
    status.setKursor(tab.baris, tab.kolom);
  }
}

function aktifkan(id) {
  const tujuan = cariTab(tabs, id);
  if (!tujuan || id === idAktif) return;

  const lama = tabAktif();
  if (lama) {
    lama.state = view.state;
    lama.doc = view.state.doc;
  }

  idAktif = id;

  if (tujuan.state) {
    view.setState(tujuan.state);
  } else {
    tujuan.state = editor.stateBaru(tujuan.doc);
    view.setState(tujuan.state);
  }

  editor.pasangTema(temaAktif);
  editor.pasangTampilan(pengaturanAktif);
  tujuan.state = view.state;

  status.setBerkas(tujuan.nama);
  status.setKotor(kotor(tujuan));
  status.setKursor(tujuan.baris, tujuan.kolom);
  status.setBahasa(tujuan.labelBahasa);
  el.bahasa.value = tujuan.bahasaNama;
  tabbar.gambar(tabs, idAktif);
  void terapkanBahasa(tujuan);
  view.focus();
}

function tambahTab({ nama, teks = "", handle = null, jalur = null }) {
  const tab = buatTab({ nama, teks, handle, jalur });
  tabs.push(tab);
  aktifkan(tab.id);
  jadwalkanSimpan();
  return tab;
}

function buatTabKosong() {
  return tambahTab({ nama: namaBelumDipakai(tabs) });
}

function tutupTab(id) {
  const i = tabs.findIndex((t) => t.id === id);
  if (i < 0) return;

  const tab = tabs[i];
  if (kotor(tab) && !confirm(`"${tab.nama}" punya perubahan yang belum disimpan. Tutup?`)) {
    return;
  }

  tabs.splice(i, 1);

  if (idAktif === id) {
    idAktif = null;
    const berikut = tabs[i] ?? tabs[i - 1] ?? null;
    if (berikut) aktifkan(berikut.id);
    else buatTabKosong();
  } else {
    tabbar.gambar(tabs, idAktif);
  }

  void simpanSekarang();
}

async function tabDenganHandle(handle) {
  for (const t of tabs) {
    if (!t.handle) continue;
    if (t.handle === handle) return t;
    if (t.handle.__aksara || handle?.__aksara) {
      if (samaDesktop(t.handle, handle)) return t;
      continue;
    }
    if (typeof t.handle.isSameEntry === "function") {
      try {
        if (await t.handle.isSameEntry(handle)) return t;
      } catch {
        // bukan handle yang sama, lanjut
      }
    }
  }
  return null;
}

async function bukaHandle(handle, nama, jalur) {
  const sudah = await tabDenganHandle(handle);
  if (sudah) {
    aktifkan(sudah.id);
    return sudah;
  }
  const { teks } = await bacaHandle(handle);
  return tambahTab({ nama, teks, handle, jalur });
}

// ---------- bahasa ----------

async function terapkanBahasa(tab) {
  const nomor = ++nomorPermintaan;
  const hasil = tab.bahasaNama
    ? await muatPilihan(tab.bahasaNama)
    : await muatBahasa(tab.nama);
  if (nomor !== nomorPermintaan || tab.id !== idAktif) return;

  editor.pasangBahasa(hasil.support);
  tab.state = view.state;
  tab.labelBahasa = hasil.label;
  status.setBahasa(hasil.label);
}

// ---------- simpan ----------

async function simpanTabAktif() {
  const tab = tabAktif();
  if (!tab) return true;

  const teks = view.state.doc.toString();

  try {
    if (tab.handle) {
      const boleh = await izinTulis(tab.handle, true);
      if (!boleh) {
        tab.handle = null;
        throw new Error("Izin menulis ke berkas ditolak");
      }
      await tulisHandle(tab.handle, teks);
    } else if (dukungSimpanLangsung) {
      const handle = await pilihTujuanSimpan(tab.nama);
      // Di desktop, dialog simpan yang dibatalkan mengembalikan null.
      if (!handle) return true;
      await tulisHandle(handle, teks);
      tab.handle = handle;
      tab.jalur = null;
      if (handle.name && handle.name !== tab.nama) {
        tab.nama = handle.name;
        status.setBerkas(tab.nama);
        void terapkanBahasa(tab);
      }
    } else {
      unduhBerkas(teks, tab.nama);
    }

    const doc = view.state.doc;
    tab.doc = doc;
    tab.docTersimpan = doc;
    status.setKotor(false);
    tabbar.gambar(tabs, idAktif);
    void simpanSekarang();
  } catch (galat) {
    if (galat?.name !== "AbortError") {
      alert(`Gagal menyimpan: ${galat?.message ?? galat}`);
    }
  }

  return true;
}

// ---------- sesi ----------

function kumpulkanSesi() {
  const aktif = tabAktif();
  if (aktif) {
    aktif.state = view.state;
    aktif.doc = view.state.doc;
  }

  return {
    idAktif,
    tabs: tabs.map((tab) => ({
      id: tab.id,
      nama: tab.nama,
      teks: tab.doc.toString(),
      teksTersimpan: tab.docTersimpan.toString(),
      bahasaNama: tab.bahasaNama,
      jalur: tab.jalur,
      handle: tab.handle ?? null,
    })),
  };
}

function simpanSekarang() {
  clearTimeout(timerSimpan);
  return simpanSesi(kumpulkanSesi()).catch((galat) =>
    console.warn("Gagal menyimpan sesi:", galat),
  );
}

function jadwalkanSimpan() {
  clearTimeout(timerSimpan);
  timerSimpan = setTimeout(simpanSekarang, 400);
}

// ---------- tema ----------

function toggleTema() {
  temaAktif = temaAktif === "gelap" ? "terang" : "gelap";
  document.documentElement.dataset.theme = temaAktif;
  terapkanVariabelCSS(daftarTema()[temaAktif]?.variabel);
  simpanTemaAktif(temaAktif);
  editor.pasangTema(temaAktif);
  const tab = tabAktif();
  if (tab) tab.state = view.state;
}

function gantiTema() {
  const temas = daftarTema();
  const ids = Object.keys(temas);
  const idx = ids.indexOf(temaAktif);
  const next = ids[(idx + 1) % ids.length];
  temaAktif = next;
  document.documentElement.dataset.theme = temaAktif;
  terapkanVariabelCSS(temas[temaAktif]?.variabel);
  simpanTemaAktif(temaAktif);
  editor.pasangTema(temaAktif);
  const tab = tabAktif();
  if (tab) tab.state = view.state;
}

function bukaDialogTema() {
  const temas = daftarTema();
  const dialog = document.createElement("dialog");
  dialog.className = "dialog-aksara tema-aksara";
  dialog.style.minWidth = "32rem";

  const form = document.createElement("form");
  form.method = "dialog";

  const judul = document.createElement("h2");
  judul.textContent = "Tema editor";

  const daftar = document.createElement("div");
  daftar.style.display = "flex";
  daftar.style.flexDirection = "column";
  daftar.style.gap = "0.5rem";
  daftar.style.maxHeight = "40vh";
  daftar.style.overflow = "auto";

  for (const [id, tema] of Object.entries(temas)) {
    const item = document.createElement("label");
    item.style.display = "flex";
    item.style.alignItems = "center";
    item.style.gap = "0.75rem";
    item.style.padding = "0.5rem";
    item.style.borderRadius = "0.375rem";
    item.style.border = `1px solid ${id === temaAktif ? "var(--aksen)" : "var(--garis)"}`;
    item.style.background = id === temaAktif ? "rgba(56, 189, 248, 0.1)" : "transparent";
    item.style.cursor = "pointer";

    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "tema";
    radio.value = id;
    radio.checked = id === temaAktif;
    radio.style.accentColor = "var(--aksen)";

    const info = document.createElement("div");
    info.style.flex = "1";

    const nama = document.createElement("div");
    nama.textContent = tema.nama;
    nama.style.fontWeight = "600";

    const preview = document.createElement("div");
    preview.style.display = "flex";
    preview.style.gap = "0.25rem";
    preview.style.marginTop = "0.25rem";
    for (const [kunci, nilai] of Object.entries(tema.variabel)) {
      if (kunci.startsWith("--bg") || kunci.startsWith("--editor-bg") || kunci === "--aksen") {
        const swatch = document.createElement("span");
        swatch.style.width = "1rem";
        swatch.style.height = "1rem";
        swatch.style.borderRadius = "0.25rem";
        swatch.style.background = nilai;
        swatch.style.border = "1px solid var(--garis)";
        preview.append(swatch);
      }
    }

    const aksi = document.createElement("div");
    aksi.style.display = "flex";
    aksi.style.gap = "0.25rem";

    if (!TEMA_BAWAAN[id]) {
      const hapus = document.createElement("button");
      hapus.type = "button";
      hapus.textContent = "Hapus";
      hapus.style.padding = "0.2rem 0.5rem";
      hapus.style.fontSize = "0.75rem";
      hapus.addEventListener("click", (e) => {
        e.stopPropagation();
        if (confirm(`Hapus tema "${tema.nama}"?`)) {
          if (hapusTema(id)) {
            if (id === temaAktif) {
              gantiTema();
            }
            dialog.close();
            bukaDialogTema();
          }
        }
      });
      aksi.append(hapus);
    }

    item.append(radio, info, aksi);
    info.append(nama, preview);
    daftar.append(item);
  }

  const tambah = document.createElement("button");
  tambah.type = "button";
  tambah.textContent = "+ Buat tema baru";
  tambah.style.marginTop = "0.5rem";
  tambah.style.padding = "0.4rem 0.75rem";
  tambah.addEventListener("click", () => {
    dialog.close();
    bukaDialogBuatTema();
  });

  const catatan = document.createElement("p");
  catatan.style.fontSize = "0.72rem";
  catatan.style.color = "var(--editor-gutter)";
  catatan.style.marginTop = "0.75rem";
  catatan.textContent = "Tema disimpan di perangkat ini. Pilih tema untuk menerapkannya langsung.";

  const aksi = document.createElement("div");
  aksi.className = "dialog-aksi";

  const tutup = document.createElement("button");
  tutup.type = "button";
  tutup.textContent = "Tutup";
  tutup.addEventListener("click", () => dialog.close());

  aksi.append(tutup);
  form.append(judul, daftar, tambah, catatan, aksi);
  dialog.append(form);
  document.body.append(dialog);

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const pilih = form.querySelector('input[name="tema"]:checked');
    if (pilih && pilih.value !== temaAktif) {
      temaAktif = pilih.value;
      document.documentElement.dataset.theme = temaAktif;
      terapkanVariabelCSS(temas[temaAktif].variabel);
      simpanTemaAktif(temaAktif);
      editor.pasangTema(temaAktif);
      const tab = tabAktif();
      if (tab) tab.state = view.state;
    }
    dialog.close();
  });

  dialog.addEventListener("close", () => dialog.remove());
  dialog.showModal();
}

function bukaDialogBuatTema() {
  const dialog = document.createElement("dialog");
  dialog.className = "dialog-aksara tema-aksara tema-buat-aksara";
  dialog.style.minWidth = "32rem";

  const form = document.createElement("form");
  form.method = "dialog";

  const judul = document.createElement("h2");
  judul.textContent = "Buat tema kustom";

  const fields = [
    { id: "nama", label: "Nama tema", type: "text", placeholder: "Tema saya" },
    { id: "bg", label: "Background (--bg)", type: "color", value: "#0f172a" },
    { id: "teks", label: "Teks (--teks)", type: "color", value: "#e2e8f0" },
    { id: "panel", label: "Panel (--bg-panel)", type: "color", value: "#111c33" },
    { id: "tab", label: "Tab (--bg-tab)", type: "color", value: "#0b1424" },
    { id: "garis", label: "Garis (--garis)", type: "color", value: "#1e293b" },
    { id: "aksen", label: "Aksen (--aksen)", type: "color", value: "#38bdf8" },
    { id: "editorBg", label: "Editor BG (--editor-bg)", type: "color", value: "#0f172a" },
    { id: "editorFg", label: "Editor FG (--editor-fg)", type: "color", value: "#e2e8f0" },
    { id: "caret", label: "Kursor (--editor-caret)", type: "color", value: "#38bdf8" },
    { id: "selection", label: "Seleksi (--editor-selection)", type: "color", value: "#1e3a5f" },
    { id: "gutter", label: "Gutter (--editor-gutter)", type: "color", value: "#64748b" },
    { id: "activeLine", label: "Baris aktif (--editor-active-line)", type: "color", value: "#16233b" },
    { id: "match", label: "Pencocokan (--editor-match)", type: "color", value: "#3b2f16" },
  ];

  const inputs = {};
  for (const field of fields) {
    const baris = document.createElement("label");
    baris.className = "baris-pengaturan";
    baris.style.flexDirection = "row";
    baris.style.alignItems = "center";

    const label = document.createElement("span");
    label.textContent = field.label;
    label.style.minWidth = "14rem";

    const input = document.createElement("input");
    input.type = field.type;
    input.id = field.id;
    input.name = field.id;
    if (field.value) input.value = field.value;
    if (field.placeholder) input.placeholder = field.placeholder;
    input.style.width = "8rem";

    baris.append(label, input);
    form.append(baris);
    inputs[field.id] = input;
  }

  const highlightFields = [
    { id: "hlKeyword", label: "Keyword", value: "#c084fc" },
    { id: "hlString", label: "String", value: "#86efac" },
    { id: "hlNumber", label: "Number", value: "#fdba74" },
    { id: "hlBool", label: "Boolean", value: "#fdba74" },
    { id: "hlComment", label: "Comment", value: "#64748b" },
    { id: "hlFunction", label: "Function", value: "#7dd3fc" },
    { id: "hlDefinition", label: "Definition", value: "#e2e8f0" },
    { id: "hlType", label: "Type", value: "#5eead4" },
    { id: "hlClass", label: "Class", value: "#5eead4" },
    { id: "hlProperty", label: "Property", value: "#93c5fd" },
    { id: "hlTag", label: "Tag", value: "#fca5a5" },
    { id: "hlAttr", label: "Attribute", value: "#fdba74" },
    { id: "hlOperator", label: "Operator", value: "#94a3b8" },
    { id: "hlInvalid", label: "Invalid", value: "#f87171" },
  ];

  const highlightTitle = document.createElement("h3");
  highlightTitle.textContent = "Penyorotan sintaks";
  highlightTitle.style.margin = "1rem 0 0.5rem";
  highlightTitle.style.fontSize = "0.85rem";
  form.append(highlightTitle);

  for (const field of highlightFields) {
    const baris = document.createElement("label");
    baris.className = "baris-pengaturan";
    baris.style.flexDirection = "row";
    baris.style.alignItems = "center";

    const label = document.createElement("span");
    label.textContent = field.label;
    label.style.minWidth = "14rem";

    const input = document.createElement("input");
    input.type = "color";
    input.id = field.id;
    input.name = field.id;
    input.value = field.value;
    input.style.width = "8rem";

    baris.append(label, input);
    form.append(baris);
    inputs[field.id] = input;
  }

  const aksi = document.createElement("div");
  aksi.className = "dialog-aksi";

  const batal = document.createElement("button");
  batal.type = "button";
  batal.textContent = "Batal";
  batal.addEventListener("click", () => dialog.close());

  const simpan = document.createElement("button");
  simpan.type = "submit";
  simpan.className = "utama";
  simpan.textContent = "Simpan";

  aksi.append(batal, simpan);
  form.append(aksi);
  dialog.append(form);
  document.body.append(dialog);

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const nama = inputs.nama.value.trim() || "Tema kustom";
    const id = "kustom-" + nama.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

    const variabel = {
      "--bg": inputs.bg.value,
      "--teks": inputs.teks.value,
      "--bg-panel": inputs.panel.value,
      "--bg-tab": inputs.tab.value,
      "--garis": inputs.garis.value,
      "--aksen": inputs.aksen.value,
      "--editor-bg": inputs.editorBg.value,
      "--editor-fg": inputs.editorFg.value,
      "--editor-caret": inputs.caret.value,
      "--editor-selection": inputs.selection.value,
      "--editor-gutter": inputs.gutter.value,
      "--editor-active-line": inputs.activeLine.value,
      "--editor-match": inputs.match.value,
    };

    const highlight = {
      keyword: inputs.hlKeyword.value,
      string: inputs.hlString.value,
      number: inputs.hlNumber.value,
      bool: inputs.hlBool.value,
      comment: inputs.hlComment.value,
      function: inputs.hlFunction.value,
      definition: inputs.hlDefinition.value,
      typeName: inputs.hlType.value,
      className: inputs.hlClass.value,
      propertyName: inputs.hlProperty.value,
      tagName: inputs.hlTag.value,
      attributeName: inputs.hlAttr.value,
      operator: inputs.hlOperator.value,
      invalid: inputs.hlInvalid.value,
    };

    simpanTemaKustom(id, { nama, variabel, highlight });

    temaAktif = id;
    document.documentElement.dataset.theme = temaAktif;
    terapkanVariabelCSS(variabel);
    simpanTemaAktif(temaAktif);

    editor.pasangTema(temaAktif);
    const tab = tabAktif();
    if (tab) tab.state = view.state;

    dialog.close();
    tampilkanPesan(`Tema "${nama}" dibuat dan diterapkan.`);
  });

  dialog.addEventListener("close", () => dialog.remove());
  dialog.showModal();
  inputs.nama.focus();
}

el.tema.addEventListener("click", toggleTema);

// ---------- pengaturan tampilan ----------

function terapkanPengaturan(baru) {
  pengaturanAktif = simpanPengaturan(baru);
  document.documentElement.style.setProperty(
    "--ukuran-font",
    `${pengaturanAktif.ukuranFont}px`,
  );
  editor.pasangTampilan(pengaturanAktif);
  const tab = tabAktif();
  if (tab) tab.state = view.state;
}

function terapkanShortcut(baru) {
  shortcutAktif = simpanShortcut(baru);
  // Update command palette shortcuts display
  for (const [id, kunci] of Object.entries(shortcutAktif)) {
    const cmd = cariPerintah(id);
    if (cmd) {
      cmd.pintasan = kunci;
    }
  }
}

function bukaDialogPengaturan() {
  const dialog = document.createElement("dialog");
  dialog.className = "dialog-aksara pengaturan-aksara";
  dialog.style.minWidth = "36rem";

  const form = document.createElement("form");
  form.method = "dialog";

  const tabsContainer = document.createElement("div");
  tabsContainer.style.display = "flex";
  tabsContainer.style.borderBottom = "1px solid var(--garis)";
  tabsContainer.style.marginBottom = "1rem";

  const panels = document.createElement("div");

  const tabButtons = [
    { id: "editor", label: "Editor" },
    { id: "shortcut", label: "Shortcut" },
    { id: "tema", label: "Tema" },
  ];

  const panelContents = {};

  for (const tb of tabButtons) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = tb.label;
    btn.style.padding = "0.5rem 1rem";
    btn.style.border = "none";
    btn.style.background = "transparent";
    btn.style.color = "var(--teks)";
    btn.style.cursor = "pointer";
    btn.style.borderBottom = "2px solid transparent";
    btn.style.marginBottom = "-1px";
    btn.dataset.tab = tb.id;

    const panel = document.createElement("div");
    panel.dataset.tab = tb.id;
    panel.style.display = "none";
    panel.style.flexDirection = "column";
    panel.style.gap = "0.75rem";

    tabsContainer.append(btn);
    panels.append(panel);
    panelContents[tb.id] = panel;

    btn.addEventListener("click", () => {
      for (const b of tabsContainer.querySelectorAll("button")) {
        b.style.borderBottomColor = "transparent";
        b.style.fontWeight = "400";
      }
      btn.style.borderBottomColor = "var(--aksen)";
      btn.style.fontWeight = "600";
      for (const p of panels.querySelectorAll("[data-tab]")) {
        p.style.display = "none";
      }
      panel.style.display = "flex";
    });
  }

  // Activate first tab
  tabsContainer.querySelector("button").click();

  // --- Editor panel ---
  const editorPanel = panelContents.editor;
  const barisFont = document.createElement("label");
  barisFont.className = "baris-pengaturan";
  const labelFont = document.createElement("span");
  labelFont.textContent = "Ukuran font (px)";
  const inputFont = document.createElement("input");
  inputFont.type = "number";
  inputFont.name = "ukuranFont";
  inputFont.min = "10";
  inputFont.max = "24";
  inputFont.step = "1";
  inputFont.value = String(pengaturanAktif.ukuranFont);
  barisFont.append(labelFont, inputFont);

  const barisTab = document.createElement("label");
  barisTab.className = "baris-pengaturan";
  const labelTab = document.createElement("span");
  labelTab.textContent = "Lebar tab (spasi)";
  const inputTab = document.createElement("input");
  inputTab.type = "number";
  inputTab.name = "ukuranTab";
  inputTab.min = "1";
  inputTab.max = "8";
  inputTab.step = "1";
  inputTab.value = String(pengaturanAktif.ukuranTab);
  barisTab.append(labelTab, inputTab);

  const barisBungkus = document.createElement("label");
  barisBungkus.className = "baris-pengaturan baris-centang";
  const inputBungkus = document.createElement("input");
  inputBungkus.type = "checkbox";
  inputBungkus.name = "bungkusBaris";
  inputBungkus.checked = Boolean(pengaturanAktif.bungkusBaris);
  const labelBungkus = document.createElement("span");
  labelBungkus.textContent = "Bungkus baris panjang (word wrap)";
  barisBungkus.append(inputBungkus, labelBungkus);

  editorPanel.append(barisFont, barisTab, barisBungkus);

  // --- Shortcut panel ---
  const shortcutPanel = panelContents.shortcut;
  const daftarPerintah = semuaPerintah();

  const shortcutInputs = {};

  for (const cmd of daftarPerintah) {
    const baris = document.createElement("label");
    baris.className = "baris-pengaturan";
    baris.style.flexDirection = "row";
    baris.style.alignItems = "center";
    baris.style.gap = "1rem";

    const label = document.createElement("span");
    label.textContent = cmd.label;
    label.style.minWidth = "16rem";
    label.style.fontSize = "0.85rem";

    const keterangan = document.createElement("span");
    keterangan.textContent = cmd.keterangan || "";
    keterangan.style.fontSize = "0.72rem";
    keterangan.style.color = "var(--editor-gutter)";
    keterangan.style.flex = "1";

    const input = document.createElement("input");
    input.type = "text";
    input.name = cmd.id;
    input.value = shortcutAktif[cmd.id] || "";
    input.placeholder = "cth: Ctrl+Shift+P";
    input.style.width = "14rem";
    input.style.fontFamily = "monospace";
    input.style.fontSize = "0.8rem";

    shortcutInputs[cmd.id] = input;

    baris.append(label, keterangan, input);
    shortcutPanel.append(baris);
  }

  const resetBtn = document.createElement("button");
  resetBtn.type = "button";
  resetBtn.textContent = "Reset ke default";
  resetBtn.style.marginTop = "0.5rem";
  resetBtn.style.padding = "0.3rem 0.75rem";
  resetBtn.addEventListener("click", () => {
    for (const [id, val] of Object.entries(SHORTCUT_AWAL)) {
      if (shortcutInputs[id]) shortcutInputs[id].value = val;
    }
  });
  const pesanShortcut = document.createElement("p");
  pesanShortcut.className = "catatan-pengaturan";
  pesanShortcut.style.color = "#f87171";
  pesanShortcut.style.minHeight = "1rem";

  shortcutPanel.append(resetBtn, pesanShortcut);

  // --- Tema panel ---
  const temaPanel = panelContents.tema;
  const temaBtn = document.createElement("button");
  temaBtn.type = "button";
  temaBtn.textContent = "Kelola tema";
  temaBtn.className = "sekunder";
  temaBtn.style.width = "fit-content";
  temaBtn.addEventListener("click", () => {
    dialog.close();
    bukaDialogTema();
  });
  temaPanel.append(temaBtn);

  const catatan = document.createElement("p");
  catatan.className = "catatan-pengaturan";
  catatan.textContent = "Pengaturan disimpan di perangkat ini dan langsung berlaku.";

  const aksi = document.createElement("div");
  aksi.className = "dialog-aksi";

  const batal = document.createElement("button");
  batal.type = "button";
  batal.textContent = "Batal";
  batal.addEventListener("click", () => dialog.close());

  const simpan = document.createElement("button");
  simpan.type = "submit";
  simpan.className = "utama";
  simpan.id = "pengaturan-simpan";
  simpan.textContent = "Simpan";

  aksi.append(batal, simpan);
  form.append(tabsContainer, panels, catatan, aksi);
  dialog.append(form);
  document.body.append(dialog);

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    terapkanPengaturan({
      ukuranFont: inputFont.value,
      ukuranTab: inputTab.value,
      bungkusBaris: inputBungkus.checked,
    });

    const shortcutBaru = {};
    for (const [id, input] of Object.entries(shortcutInputs)) {
      const mentah = input.value.trim();
      if (!mentah) continue;
      const baku = normalisasiPintasan(mentah);
      if (!baku) {
        pesanShortcut.textContent = `Pintasan "${mentah}" tidak dikenal. Contoh: Ctrl+Shift+P.`;
        input.focus();
        return;
      }
      shortcutBaru[id] = baku;
    }
    terapkanShortcut(shortcutBaru);

    tampilkanPesan("Pengaturan disimpan.");
    dialog.close();
  });

  dialog.addEventListener("close", () => dialog.remove());
  dialog.showModal();
  inputFont.focus();
  inputFont.select();
}

// ---------- format ----------

async function formatTabAktif() {
  const tab = tabAktif();
  if (!tab) return;

  const teks = view.state.doc.toString();

  try {
    const hasil = await formatTeks({
      teks,
      nama: tab.nama,
      bahasa: tab.labelBahasa,
      ukuranTab: pengaturanAktif.ukuranTab,
    });

    if (hasil.teks === teks) {
      tampilkanPesan("Dokumen sudah rapi.");
      return;
    }

    const posisi = Math.min(view.state.selection.main.head, hasil.teks.length);
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: hasil.teks },
      selection: { anchor: posisi },
    });
    tampilkanPesan(`Diformat dengan Prettier (${hasil.parser}).`);
  } catch (galat) {
    const pesan = String(galat?.message ?? galat).split("\n")[0];
    tampilkanPesan(`Format gagal: ${pesan}`, { galat: true, lama: 6000 });
  }
}

// ---------- pratinjau ----------

async function pratinjauTabAktif() {
  const tab = tabAktif();
  if (!tab) return;

  if (!jenisPratinjau(tab.nama, tab.labelBahasa)) {
    tampilkanPesan("Pratinjau hanya tersedia untuk Markdown dan HTML.", { galat: true });
    return;
  }

  await bukaPratinjau({
    nama: tab.nama,
    bahasa: tab.labelBahasa,
    teks: view.state.doc.toString(),
    onPesan: (teks) => tampilkanPesan(teks, { galat: true }),
  });
}

// ---------- plugin ----------

const KUNCI_PLUGIN = "aksara-plugin-terpasang";

function bacaPluginTerpasang() {
  try {
    const mentah = localStorage.getItem(KUNCI_PLUGIN);
    const data = mentah ? JSON.parse(mentah) : [];
    if (!Array.isArray(data)) return [];
    // Entri lama hanya menyimpan blob URL yang sudah tidak berlaku; entri baru
    // menyimpan teks sumber. Abaikan yang tidak punya sumber.
    return data.filter(
      (info) =>
        info &&
        typeof info.id === "string" &&
        typeof info.nama === "string" &&
        typeof info.sumber === "string",
    );
  } catch {
    return [];
  }
}

function simpanPluginTerpasang(daftar) {
  try {
    localStorage.setItem(KUNCI_PLUGIN, JSON.stringify(daftar));
    return true;
  } catch {
    // localStorage penuh atau diblokir. Plugin tetap aktif untuk sesi ini.
    return false;
  }
}

async function muatPluginTerpasang() {
  let gagal = 0;
  for (const info of bacaPluginTerpasang()) {
    try {
      await aktifkanPlugin({
        sumber: info.sumber,
        nama: info.nama,
        view,
        awalan: info.id,
        pesan: (teks) => tampilkanPesan(teks),
      });
    } catch (galat) {
      gagal += 1;
      console.warn(`Gagal memuat plugin "${info.nama}":`, galat);
    }
  }
  if (gagal) {
    tampilkanPesan(
      `${gagal} plugin tersimpan gagal dimuat. Periksa konsol atau hapus plugin itu.`,
      { galat: true, lama: 6000 },
    );
  }
}

function bukaDialogPlugin() {
  const dialog = document.createElement("dialog");
  dialog.className = "dialog-aksara plugin-aksara";
  dialog.style.minWidth = "36rem";

  const form = document.createElement("form");
  form.method = "dialog";

  const judul = document.createElement("h2");
  judul.textContent = "Kelola plugin";

  const peringatan = document.createElement("div");
  peringatan.className = "plugin-peringatan";
  const tebal = document.createElement("strong");
  tebal.textContent = "Peringatan: ";
  peringatan.append(
    tebal,
    document.createTextNode(
      "Plugin berjalan di halaman ini dengan akses penuh ke editor, DOM, localStorage, dan jaringan. Plugin yang tersimpan juga dimuat otomatis setiap halaman dibuka. Pasang hanya plugin yang kamu tulis atau sudah kamu baca seluruhnya.",
    ),
  );

  // Daftar plugin terpasang
  const daftarEl = document.createElement("div");
  daftarEl.style.marginTop = "1rem";
  daftarEl.style.maxHeight = "30vh";
  daftarEl.style.overflow = "auto";
  daftarEl.style.border = "1px solid var(--garis)";
  daftarEl.style.borderRadius = "0.375rem";

  function renderDaftarPlugin() {
    const terpasang = bacaPluginTerpasang();
    daftarEl.replaceChildren();

    if (!terpasang.length) {
      const kosong = document.createElement("p");
      kosong.style.padding = "1rem";
      kosong.style.color = "var(--editor-gutter)";
      kosong.style.margin = 0;
      kosong.textContent = "Belum ada plugin terpasang.";
      daftarEl.append(kosong);
      return;
    }

    for (const info of terpasang) {
      const item = document.createElement("div");
      item.style.display = "flex";
      item.style.alignItems = "center";
      item.style.justifyContent = "space-between";
      item.style.padding = "0.5rem 0.75rem";
      item.style.borderBottom = "1px solid var(--garis)";

      const infoDiv = document.createElement("div");
      const nama = document.createElement("strong");
      nama.textContent = info.nama;
      const ukuran = document.createElement("span");
      ukuran.style.fontSize = "0.72rem";
      ukuran.style.color = "var(--editor-gutter)";
      ukuran.style.marginLeft = "0.5rem";
      ukuran.textContent = `tersimpan · ${Math.max(1, Math.round(info.sumber.length / 1024))} KB`;
      infoDiv.append(nama, ukuran);

      const hapus = document.createElement("button");
      hapus.type = "button";
      hapus.textContent = "Hapus";
      hapus.style.padding = "0.2rem 0.5rem";
      hapus.style.fontSize = "0.75rem";
      hapus.addEventListener("click", () => {
        if (confirm(`Hapus plugin "${info.nama}"?`)) {
          hapusPerintahDenganAwalan(`${info.id}-`);
          const baru = terpasang.filter((p) => p.id !== info.id);
          simpanPluginTerpasang(baru);
          renderDaftarPlugin();
          tampilkanPesan(`Plugin "${info.nama}" dihapus.`);
        }
      });

      item.append(infoDiv, hapus);
      daftarEl.append(item);
    }
  }

  renderDaftarPlugin();

  // Form pasang plugin baru
  const input = document.createElement("input");
  input.type = "file";
  input.id = "plugin-berkas";
  input.accept = ".js,text/javascript";
  input.style.marginTop = "1rem";
  input.style.width = "100%";

  const pesanEl = document.createElement("p");
  pesanEl.className = "plugin-pesan";

  const aksi = document.createElement("div");
  aksi.className = "dialog-aksi";

  const batal = document.createElement("button");
  batal.type = "button";
  batal.textContent = "Tutup";
  batal.addEventListener("click", () => dialog.close());

  const tombolPasang = document.createElement("button");
  tombolPasang.type = "submit";
  tombolPasang.className = "utama";
  tombolPasang.textContent = "Pasang";

  aksi.append(batal, tombolPasang);
  form.append(judul, peringatan, daftarEl, input, pesanEl, aksi);
  dialog.append(form);
  document.body.append(dialog);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const berkas = input.files?.[0];
    if (!berkas) {
      pesanEl.textContent = "Pilih berkas plugin .js dulu.";
      return;
    }

    tombolPasang.disabled = true;
    pesanEl.textContent = "Memuat plugin…";

    try {
      const id = `plugin-${Date.now()}`;
      const hasil = await pasangPlugin({
        berkas,
        view,
        pesan: (teks) => tampilkanPesan(teks),
        awalan: id,
      });

      // Ganti plugin dengan nama yang sama agar pemasangan ulang tidak
      // menumpuk perintah dan entri tersimpan.
      const terpasang = bacaPluginTerpasang();
      const lama = terpasang.find((info) => info.nama === hasil.nama);
      if (lama) hapusPerintahDenganAwalan(`${lama.id}-`);

      const tanpaLama = terpasang.filter((info) => info.nama !== hasil.nama);
      tanpaLama.push({
        id,
        nama: hasil.nama,
        sumber: hasil.sumber,
        waktu: Date.now(),
      });
      const tersimpan = simpanPluginTerpasang(tanpaLama);

      dialog.close();
      tampilkanPesan(
        tersimpan
          ? `Plugin "${hasil.nama}" dipasang dengan ${hasil.jumlahPerintah} perintah dan akan dimuat otomatis.`
          : `Plugin "${hasil.nama}" aktif, tetapi gagal disimpan dan akan hilang saat halaman dimuat ulang.`,
        { galat: !tersimpan, lama: 6000 },
      );
    } catch (galat) {
      tombolPasang.disabled = false;
      pesanEl.textContent = `Gagal memasang: ${galat?.message ?? galat}`;
    }
  });

  dialog.addEventListener("close", () => dialog.remove());
  dialog.showModal();
}

// ---------- interaksi dasar ----------

el.buka.addEventListener("change", async (e) => {
  const daftar = [...(e.target.files ?? [])];
  e.target.value = "";
  for (const berkas of daftar) {
    const { nama, teks } = await bacaBerkas(berkas);
    tambahTab({ nama, teks });
  }
});

el.baru.addEventListener("click", () => buatTabKosong());
el.simpan.addEventListener("click", () => void simpanTabAktif());

el.bahasa.addEventListener("change", async () => {
  const tab = tabAktif();
  if (!tab) return;
  tab.bahasaNama = el.bahasa.value;
  await terapkanBahasa(tab);
  void simpanSekarang();
});

el.format.addEventListener("click", () => void formatTabAktif());
el.pratinjau.addEventListener("click", () => void pratinjauTabAktif());
el.palet.addEventListener("click", () => palette.buka());
el.pengaturan.addEventListener("click", () => bukaDialogPengaturan());
el.plugin.addEventListener("click", () => bukaDialogPlugin());

function adaDialogTerbuka() {
  return Boolean(document.querySelector("dialog[open]"));
}

// Pintasan global. Fase capture dipakai supaya tidak tertelan fokus editor
// atau menu bawaan browser. Semua pintasan yang bisa diubah dibaca dari
// shortcutAktif, jadi tidak ada daftar tombol kedua yang harus disamakan.
function jalankanPintasan(e) {
  const cocok = Object.entries(shortcutAktif).find(([, kunci]) =>
    cocokPintasan(e, kunci),
  );
  if (!cocok) return false;

  const [id] = cocok;

  // Palette boleh ditutup dengan pintasannya sendiri meski sedang terbuka.
  if (id === "palet.buka") {
    e.preventDefault();
    if (palette.terbuka) palette.tutup();
    else if (!adaDialogTerbuka()) palette.buka();
    return true;
  }

  // Dialog lain menahan pintasan agar input di dalamnya tidak memicu aksi.
  if (adaDialogTerbuka()) return false;

  e.preventDefault();
  void Promise.resolve(jalankanPerintah(id)).catch((galat) => {
    tampilkanPesan(`Perintah gagal: ${galat?.message ?? galat}`, { galat: true });
  });
  return true;
}

window.addEventListener(
  "keydown",
  (e) => {
    if (e.isComposing || e.repeat) return;
    jalankanPintasan(e);
  },
  true,
);

window.addEventListener("beforeunload", (e) => {
  if (adaYangKotor(tabs)) {
    e.preventDefault();
    e.returnValue = "";
  }
});

// ---------- penjelajah folder ----------

el.pilihFolder.addEventListener("click", async () => {
  try {
    await penjelajah.pilihFolder();
    el.pesanFolder.textContent = "";
  } catch (galat) {
    if (galat?.name !== "AbortError") {
      el.pesanFolder.textContent = `Gagal membuka folder: ${galat?.message ?? galat}`;
    }
  }
});

el.segarkan.addEventListener("click", () => void penjelajah.segarkan());

el.berkasBaru.addEventListener("click", async () => {
  const nama = await mintaTeks({
    judul: "Berkas baru",
    label: "Nama berkas",
    tombol: "Buat",
  });
  if (!nama) return;
  try {
    const { handle, jalur } = await penjelajah.berkasBaru(nama);
    await bukaHandle(handle, nama, jalur);
  } catch (galat) {
    alert(`Gagal membuat berkas: ${galat?.message ?? galat}`);
  }
});

el.ubahNama.addEventListener("click", async () => {
  const pilihan = penjelajah.terpilih();
  if (!pilihan) {
    alert("Pilih berkas di daftar proyek dulu.");
    return;
  }

  const baru = await mintaTeks({
    judul: "Ubah nama",
    label: `Nama baru untuk ${pilihan.nama}`,
    nilaiAwal: pilihan.nama,
    tombol: "Ubah",
  });
  if (!baru || baru === pilihan.nama) return;

  try {
    const hasil = await penjelajah.ubahNama(baru);
    // Tab yang terbuka masih memegang handle lama. Ganti dengan handle baru
    // supaya simpan berikutnya menulis ke berkas yang benar.
    const tab = await tabDenganHandle(pilihan.handle);
    if (tab) {
      tab.nama = baru;
      tab.jalur = hasil.jalur;
      tab.handle = hasil.handle;
      if (tab.id === idAktif) status.setBerkas(baru);
      tabbar.gambar(tabs, idAktif);
      void terapkanBahasa(tab);
      void simpanSekarang();
    }
  } catch (galat) {
    alert(`Gagal mengubah nama: ${galat?.message ?? galat}`);
  }
});

el.hapus.addEventListener("click", async () => {
  if (!penjelajah.terpilih()) {
    alert("Pilih berkas atau folder di daftar proyek dulu.");
    return;
  }
  try {
    await penjelajah.hapus();
  } catch (galat) {
    alert(`Gagal menghapus: ${galat?.message ?? galat}`);
  }
});

// ---------- cari di proyek ----------

el.formCari.addEventListener("submit", async (e) => {
  e.preventDefault();
  await jalankanCari(el.kataCari.value);
});

async function jalankanCari(kata) {
  const pola = kata.trim();
  el.hasilCari.replaceChildren();

  if (!pola) {
    el.ringkasCari.textContent = "";
    return;
  }

  el.ringkasCari.textContent = "Mencari…";

  const hasil = [];
  const jalurTerbuka = new Set(tabs.map((t) => t.jalur).filter(Boolean));

  for (const tab of tabs) {
    for (const m of cariDiTeks(tab.doc.toString(), pola, { batas: 20 })) {
      hasil.push({
        nama: tab.nama,
        jalur: tab.jalur,
        baris: m.baris,
        kolom: m.kolom,
        cuplikan: m.cuplikan,
        tabId: tab.id,
      });
    }
  }

  const akar = penjelajah.akar();
  if (akar) {
    const dariDisk = await cariDiFolder(akar, pola, { batas: 80, maksBerkas: 200 });
    for (const m of dariDisk) {
      if (jalurTerbuka.has(m.jalur)) continue;
      hasil.push(m);
    }
  }

  el.ringkasCari.textContent = hasil.length
    ? `${hasil.length} hasil${hasil.length > 100 ? " (ditampilkan 100)" : ""}`
    : "Tidak ditemukan.";

  for (const m of hasil.slice(0, 100)) {
    const tombol = document.createElement("button");
    tombol.type = "button";
    tombol.className = "hasil";

    const judul = document.createElement("strong");
    judul.textContent = `${m.jalur ?? m.nama}:${m.baris}`;

    const isi = document.createElement("span");
    isi.textContent = m.cuplikan;

    tombol.append(judul, isi);
    tombol.addEventListener("click", () => void lompatKe(m));
    el.hasilCari.append(tombol);
  }
}

async function lompatKe(m) {
  let tab = m.tabId ? cariTab(tabs, m.tabId) : null;
  if (!tab && m.handle) tab = await tabDenganHandle(m.handle);
  if (!tab && m.handle) {
    const { teks } = await bacaHandle(m.handle);
    tab = tambahTab({ nama: m.nama, teks, handle: m.handle, jalur: m.jalur });
  }
  if (!tab) return;

  aktifkan(tab.id);

  const doc = view.state.doc;
  const nomorBaris = Math.min(Math.max(1, m.baris ?? 1), doc.lines);
  const posisi = Math.min(
    doc.line(nomorBaris).from + Math.max(0, (m.kolom ?? 1) - 1),
    doc.length,
  );
  view.dispatch({ selection: { anchor: posisi }, scrollIntoView: true });
  view.focus();
}

// ---------- registry perintah ----------

daftarkanPerintah({
  id: "palet.buka",
  label: "Command palette",
  pintasan: "Ctrl+Shift+P",
  jalan: () => palette.buka(),
});
daftarkanPerintah({
  id: "tab.baru",
  label: "Tab baru",
  jalan: () => buatTabKosong(),
});
daftarkanPerintah({
  id: "tab.simpan",
  label: "Simpan tab aktif",
  pintasan: "Ctrl+S",
  jalan: () => simpanTabAktif(),
});
daftarkanPerintah({
  id: "tab.tutup",
  label: "Tutup tab aktif",
  jalan: () => {
    if (idAktif) tutupTab(idAktif);
  },
});
daftarkanPerintah({
  id: "berkas.format",
  label: "Format dokumen",
  pintasan: "Shift+Alt+F",
  jalan: () => formatTabAktif(),
});
daftarkanPerintah({
  id: "berkas.pratinjau",
  label: "Pratinjau Markdown/HTML",
  pintasan: "Ctrl+Shift+V",
  jalan: () => pratinjauTabAktif(),
});
daftarkanPerintah({
  id: "tampilan.tema",
  label: "Ganti tema (gelap/terang)",
  pintasan: "Ctrl+T",
  jalan: () => toggleTema(),
});
daftarkanPerintah({
  id: "tampilan.tema-dialog",
  label: "Kelola tema…",
  jalan: () => bukaDialogTema(),
});
daftarkanPerintah({
  id: "tampilan.pengaturan",
  label: "Buka pengaturan editor",
  pintasan: "Ctrl+,",
  jalan: () => bukaDialogPengaturan(),
});
daftarkanPerintah({
  id: "proyek.folder",
  label: "Buka folder proyek",
  jalan: async () => {
    if (!dukungFolder) {
      throw new Error("Folder hanya tersedia di Chromium atau aplikasi desktop.");
    }
    await penjelajah.pilihFolder();
    el.pesanFolder.textContent = "";
  },
});
daftarkanPerintah({
  id: "proyek.cari",
  label: "Fokus pencarian proyek",
  jalan: () => el.kataCari.focus(),
});
daftarkanPerintah({
  id: "plugin.pasang",
  label: "Pasang plugin…",
  jalan: () => bukaDialogPlugin(),
});

// Tampilkan pintasan yang tersimpan (mungkin sudah diubah pengguna) di
// command palette sejak halaman pertama dimuat.
for (const [id, kunci] of Object.entries(shortcutAktif)) {
  const perintah = cariPerintah(id);
  if (perintah) perintah.pintasan = kunci;
}

// ---------- mulai ----------

async function mulai() {
  // Muat plugin terpasang sebelum pulihkan sesi
  await muatPluginTerpasang();

  let data = null;
  try {
    data = await muatSesi();
  } catch {
    // Penyimpanan sesi tidak tersedia; mulai kosong.
  }

  if (data?.tabs?.length) {
    const dipulihkan = [];
    for (const isi of data.tabs) {
      try {
        dipulihkan.push(tabDariData(isi));
      } catch {
        // lewati data tab yang rusak
      }
    }
    if (dipulihkan.length) {
      tabs.push(...dipulihkan);
      const target =
        data.idAktif && cariTab(tabs, data.idAktif) ? data.idAktif : tabs[0].id;
      aktifkan(target);
      return;
    }
  }

  buatTabKosong();
}

void mulai();
```

### 5.10 `src/tabs/model.js`

Model tab sengaja dipisah dari UI dan dari CodeMirror. Fungsinya kecil dan murni, sehingga bisa diuji tanpa browser. `doc` dan `docTersimpan` memakai `Text` dari CodeMirror: perbandingan `eq` murah, dan isi dokumen bisa dibagi dengan `EditorState` tanpa salinan.

```js
import { Text } from "@codemirror/state";

let nomor = 0;

export function buatTab({ nama, teks = "", handle = null, bahasaNama = "", jalur = null }) {
  const doc = Text.of(teks.split("\n"));
  return {
    id: `tab-${++nomor}`,
    nama,
    doc,
    docTersimpan: doc,
    handle,
    jalur, // jalur relatif jika dibuka dari folder proyek
    bahasaNama, // "" berarti otomatis dari nama berkas
    labelBahasa: "Teks biasa",
    baris: 1,
    kolom: 1,
    state: null, // EditorState, diisi saat tab pertama kali dibuka
  };
}

export function tabDariData(data) {
  const tab = buatTab({
    nama: data.nama ?? "untitled.txt",
    teks: typeof data.teks === "string" ? data.teks : "",
    handle: data.handle ?? null,
    bahasaNama: data.bahasaNama ?? "",
    jalur: data.jalur ?? null,
  });
  if (typeof data.teksTersimpan === "string") {
    tab.docTersimpan = Text.of(data.teksTersimpan.split("\n"));
  }
  return tab;
}

export function kotor(tab) {
  return !tab.doc.eq(tab.docTersimpan);
}

export function cariTab(tabs, id) {
  return tabs.find((t) => t.id === id) ?? null;
}

export function namaBelumDipakai(tabs, dasar = "untitled") {
  const terpakai = new Set(tabs.map((t) => t.nama));
  let calon = `${dasar}.txt`;
  let n = 1;
  while (terpakai.has(calon)) {
    n += 1;
    calon = `${dasar}-${n}.txt`;
  }
  return calon;
}

export function adaYangKotor(tabs) {
  return tabs.some(kotor);
}
```

### 5.11 `src/tabs/ui.js`

Tab bar hanya menggambar ulang dari data. Tidak ada state di dalamnya. Tombol tab memakai `role="tab"` agar pembaca layar dan uji otomatis bisa menemukannya. Tombol tutup berada di dalam tab, jadi klik tutup memanggil `stopPropagation` supaya tidak ikut memilih tab.

```js
import { kotor } from "./model.js";

export function buatTabBar(elemen, { onPilih, onTutup }) {
  return {
    gambar(tabs, idAktif) {
      elemen.replaceChildren(
        ...tabs.map((tab) => {
          const tombol = document.createElement("button");
          tombol.type = "button";
          tombol.className = "tab";
          tombol.setAttribute("role", "tab");
          tombol.setAttribute("aria-selected", String(tab.id === idAktif));
          tombol.title = tab.nama;
          if (tab.id === idAktif) tombol.classList.add("aktif");
          if (kotor(tab)) tombol.classList.add("kotor");

          const nama = document.createElement("span");
          nama.className = "tab-nama";
          nama.textContent = tab.nama;

          const silang = document.createElement("span");
          silang.className = "tab-tutup";
          silang.textContent = "×";
          silang.setAttribute("role", "button");
          silang.setAttribute("aria-label", `Tutup ${tab.nama}`);
          silang.tabIndex = -1;
          silang.addEventListener("click", (e) => {
            e.stopPropagation();
            onTutup(tab.id);
          });

          tombol.append(nama, silang);
          tombol.addEventListener("click", () => onPilih(tab.id));
          return tombol;
        }),
      );
    },
  };
}
```

### 5.12 `src/files/store.js`

Sesi disimpan di IndexedDB, bukan `localStorage`, karena isi dokumen bisa besar dan handle berkas adalah objek terstruktur yang tidak bisa disimpan sebagai teks. Jika browser menolak menyimpan handle (`DataCloneError`), sesi disimpan ulang tanpa handle: isi tab tetap selamat, hanya hubungan ke berkas di disk yang hilang.

```js
const NAMA_DB = "aksara";
const NAMA_TABEL = "sesi";
const KUNCI = "terakhir";
const VERSI = 1;

let janjiDb = null;

function bukaDb() {
  if (!janjiDb) {
    janjiDb = new Promise((selesai, gagal) => {
      const permintaan = indexedDB.open(NAMA_DB, VERSI);
      permintaan.onupgradeneeded = () => {
        const db = permintaan.result;
        if (!db.objectStoreNames.contains(NAMA_TABEL)) {
          db.createObjectStore(NAMA_TABEL);
        }
      };
      permintaan.onsuccess = () => selesai(permintaan.result);
      permintaan.onerror = () => gagal(permintaan.error);
    });
  }
  return janjiDb;
}

async function jalankan(mode, fn) {
  const db = await bukaDb();
  return new Promise((selesai, gagal) => {
    const tx = db.transaction(NAMA_TABEL, mode);
    const permintaan = fn(tx.objectStore(NAMA_TABEL));
    tx.oncomplete = () => selesai(permintaan ? permintaan.result : undefined);
    tx.onerror = () => gagal(tx.error);
    tx.onabort = () => gagal(tx.error);
  });
}

export async function simpanSesi(data) {
  try {
    await jalankan("readwrite", (tabel) => tabel.put(data, KUNCI));
  } catch (galat) {
    // File handle tidak selalu bisa disimpan. Simpan sisanya saja.
    if (galat?.name !== "DataCloneError") throw galat;
    const tanpaHandle = {
      ...data,
      tabs: data.tabs.map(({ handle, ...sisa }) => sisa),
    };
    await jalankan("readwrite", (tabel) => tabel.put(tanpaHandle, KUNCI));
  }
}

export async function muatSesi() {
  try {
    return await jalankan("readonly", (tabel) => tabel.get(KUNCI));
  } catch {
    return null;
  }
}
```

### 5.13 `src/files/explorer.js`

Penjelajah folder memakai File System Access API. Folder seperti `node_modules`, `.git`, dan `dist` dilewati agar pohon tidak penuh. Kedalaman dibatasi 4 tingkat. Mengubah nama dilakukan dengan membaca berkas, membuat berkas baru, menulis, lalu menghapus yang lama, karena `move()` belum tersedia seragam di semua browser.

```js
// Penjelajah folder memakai File System Access API (Chromium) atau jembatan
// native saat berjalan sebagai aplikasi desktop (Electron).
// Di browser lain, bagian ini diganti pesan bahwa fitur tidak tersedia.

import {
  buatBerkasDesktop,
  daftarDesktop,
  desktop,
  hapusDesktop,
  pilihFolderDesktop,
  ubahNamaDesktop,
} from "../platform/desktop.js";

const ABAIKAN = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  ".cache",
  "venv",
  ".venv",
  "__pycache__",
  ".next",
  "target",
  ".idea",
  ".vscode",
]);

const KEDALAMAN_MAKS = 4;

export const dukungFolder =
  desktop || (typeof window !== "undefined" && "showDirectoryPicker" in window);

function urutkan(hasil) {
  hasil.sort((a, b) => {
    if (a.jenis !== b.jenis) return a.jenis === "directory" ? -1 : 1;
    return a.nama.localeCompare(b.nama);
  });
  return hasil;
}

export async function daftarEntri(dir) {
  if (dir?.__aksara) {
    const isi = await daftarDesktop(dir);
    const hasil = isi
      .filter((e) => !ABAIKAN.has(e.name))
      .map((e) => ({ nama: e.name, jenis: e.kind, handle: e }));
    return urutkan(hasil);
  }

  const hasil = [];
  for await (const [nama, handle] of dir.entries()) {
    if (ABAIKAN.has(nama)) continue;
    hasil.push({ nama, jenis: handle.kind, handle });
  }
  return urutkan(hasil);
}

export function buatPenjelajah({ elemen, onBukaBerkas, onPilih, onPesan }) {
  let akar = null;
  let terpilih = null; // { dir, nama, jenis, handle }
  let barisTerpilih = null;

  function tandai(baris) {
    if (barisTerpilih) barisTerpilih.classList.remove("terpilih");
    barisTerpilih = baris;
    barisTerpilih?.classList.add("terpilih");
  }

  function pesan(teks) {
    if (onPesan) onPesan(teks);
  }

  async function buatCabang(dir, jalurInduk, level) {
    const ul = document.createElement("ul");
    ul.className = "pohon";

    let entri;
    try {
      entri = await daftarEntri(dir);
    } catch (galat) {
      pesan(`Tidak bisa membaca folder: ${galat.message}`);
      return ul;
    }

    for (const e of entri) {
      const li = document.createElement("li");
      const baris = document.createElement("button");
      baris.type = "button";
      baris.className = `entri ${e.jenis}`;
      baris.textContent = (e.jenis === "directory" ? "▸ " : "") + e.nama;
      baris.title = e.nama;
      li.append(baris);
      ul.append(li);

      const jalur = jalurInduk ? `${jalurInduk}/${e.nama}` : e.nama;

      if (e.jenis === "directory") {
        let terbuka = false;
        let anak = null;

        baris.addEventListener("click", async () => {
          terpilih = { dir, jalur, ...e };
          tandai(baris);
          onPilih?.(terpilih);

          if (!terbuka) {
            baris.textContent = `▾ ${e.nama}`;
            if (level + 1 > KEDALAMAN_MAKS) {
              pesan("Folder terlalu dalam untuk ditampilkan.");
              return;
            }
            anak = await buatCabang(e.handle, jalur, level + 1);
            anak.classList.add("anak");
            li.append(anak);
            terbuka = true;
          } else {
            baris.textContent = `▸ ${e.nama}`;
            anak?.remove();
            anak = null;
            terbuka = false;
          }
        });
      } else {
        baris.addEventListener("click", async () => {
          terpilih = { dir, jalur, ...e };
          tandai(baris);
          onPilih?.(terpilih);
          try {
            await onBukaBerkas(e.handle, e.nama, jalur);
          } catch (galat) {
            pesan(`Gagal membuka ${e.nama}: ${galat.message}`);
          }
        });
      }
    }

    return ul;
  }

  // Folder tujuan untuk berkas baru: folder yang dipilih, atau folder
  // induk dari berkas yang dipilih, atau akar proyek.
  function lokasiTulis() {
    if (terpilih?.jenis === "directory") {
      return { dir: terpilih.handle, awalan: `${terpilih.jalur}/` };
    }
    if (terpilih?.jenis === "file") {
      const potong = terpilih.jalur.lastIndexOf("/") + 1;
      return { dir: terpilih.dir, awalan: terpilih.jalur.slice(0, potong) };
    }
    return { dir: akar, awalan: "" };
  }

  async function gambar() {
    elemen.replaceChildren();
    terpilih = null;
    barisTerpilih = null;

    if (!akar) {
      elemen.textContent = dukungFolder
        ? "Belum ada folder. Pilih Buka folder."
        : "Membuka folder hanya tersedia di browser Chromium.";
      return;
    }

    elemen.append(await buatCabang(akar, "", 0));
  }

  return {
    dukung: dukungFolder,
    akar: () => akar,
    terpilih: () => terpilih,

    async pilihFolder() {
      if (!dukungFolder) return null;
      if (desktop) {
        akar = await pilihFolderDesktop();
        if (!akar) return null;
        await gambar();
        return akar;
      }
      akar = await window.showDirectoryPicker({ mode: "readwrite" });
      await gambar();
      return akar;
    },

    async segarkan() {
      await gambar();
    },

    async berkasBaru(nama) {
      if (!akar) throw new Error("Belum ada folder yang dibuka");
      const { dir, awalan } = lokasiTulis();
      const handle = dir.__aksara
        ? await buatBerkasDesktop(dir, nama)
        : await dir.getFileHandle(nama, { create: true });
      await gambar();
      return { handle, jalur: `${awalan}${nama}` };
    },

    async hapus() {
      if (!terpilih) throw new Error("Pilih berkas atau folder dulu");
      const { dir, nama, jenis } = terpilih;
      const yakin = confirm(
        jenis === "directory"
          ? `Hapus folder "${nama}" beserta isinya?`
          : `Hapus berkas "${nama}"?`,
      );
      if (!yakin) return false;
      if (terpilih.handle?.__aksara) {
        await hapusDesktop(terpilih.handle);
      } else {
        await dir.removeEntry(nama, { recursive: jenis === "directory" });
      }
      await gambar();
      return true;
    },

    async ubahNama(namaBaru) {
      if (!terpilih) throw new Error("Pilih berkas dulu");
      if (terpilih.jenis !== "file") {
        throw new Error("Mengubah nama folder belum didukung");
      }

      const { dir, nama, handle, jalur } = terpilih;
      const awalan = jalur.slice(0, jalur.lastIndexOf("/") + 1);

      if (handle.__aksara) {
        const baru = await ubahNamaDesktop(handle, namaBaru);
        await gambar();
        return { handle: baru, jalur: `${awalan}${namaBaru}` };
      }

      const berkas = await handle.getFile();
      const teks = await berkas.text();
      const baru = await dir.getFileHandle(namaBaru, { create: true });
      const aliran = await baru.createWritable();
      await aliran.write(teks);
      await aliran.close();
      await dir.removeEntry(nama);
      await gambar();
      return { handle: baru, jalur: `${awalan}${namaBaru}` };
    },
  };
}
```

### 5.14 `src/search/cari.js`

Pencarian berjalan di dua tempat: teks tab yang sudah ada di memori, dan berkas di folder proyek. `cariDiTeks` tidak membedakan huruf besar-kecil, mendukung regex opsional, dan memotong cuplikan menjadi 160 karakter. `cariDiFolder` hanya membaca berkas teks yang dikenal, maksimal 1 MB per berkas, 200 berkas, dan 80 hasil.

```js
import { daftarEntri } from "../files/explorer.js";
import { bacaHandle } from "../files/io.js";

const EKSTENSI_TEKS = new Set([
  "js", "mjs", "cjs", "jsx", "ts", "tsx", "py", "rb", "go", "rs",
  "c", "h", "cpp", "hpp", "cc", "cxx", "cs", "java", "kt", "kts",
  "php", "lua", "sh", "bash", "zsh", "html", "htm", "css", "scss",
  "less", "json", "md", "markdown", "txt", "yml", "yaml", "toml",
  "xml", "sql", "dart", "swift", "vue", "svelte", "ini", "cfg",
  "conf", "env", "gradle", "cmake",
]);

const NAMA_TEKS = new Set(["Dockerfile", "Makefile", ".gitignore", ".editorconfig", "LICENSE"]);

const BATAS_UKURAN = 1024 * 1024;

function potong(teks) {
  const rapi = teks.trim();
  return rapi.length > 160 ? `${rapi.slice(0, 160)}…` : rapi;
}

export function cariDiTeks(teks, pola, { regex = false, batas = 50 } = {}) {
  const hasil = [];
  if (!pola) return hasil;

  let pencari = null;
  if (regex) {
    try {
      pencari = new RegExp(pola, "gi");
    } catch {
      return hasil;
    }
  }

  const baris = teks.split("\n");
  const kataRendah = regex ? "" : pola.toLowerCase();

  for (let i = 0; i < baris.length && hasil.length < batas; i++) {
    const isi = baris[i];

    if (regex) {
      pencari.lastIndex = 0;
      let cocok;
      while ((cocok = pencari.exec(isi)) && hasil.length < batas) {
        hasil.push({ baris: i + 1, kolom: cocok.index + 1, cuplikan: potong(isi) });
        if (cocok[0].length === 0) pencari.lastIndex += 1;
      }
      continue;
    }

    const isiRendah = isi.toLowerCase();
    let dari = 0;
    while (hasil.length < batas) {
      const posisi = isiRendah.indexOf(kataRendah, dari);
      if (posisi < 0) break;
      hasil.push({ baris: i + 1, kolom: posisi + 1, cuplikan: potong(isi) });
      dari = posisi + Math.max(1, kataRendah.length);
    }
  }

  return hasil;
}

export function layakCari(nama) {
  if (NAMA_TEKS.has(nama)) return true;
  const titik = nama.lastIndexOf(".");
  if (titik < 0) return false;
  return EKSTENSI_TEKS.has(nama.slice(titik + 1).toLowerCase());
}

export async function cariDiFolder(
  akar,
  pola,
  { batas = 50, maksBerkas = 200, kedalaman = 6 } = {},
) {
  const hasil = [];
  let jumlahBerkas = 0;

  async function jelajah(dir, jalurInduk, level) {
    if (level > kedalaman || hasil.length >= batas || jumlahBerkas >= maksBerkas) return;

    let entri;
    try {
      entri = await daftarEntri(dir);
    } catch {
      return;
    }

    for (const e of entri) {
      if (hasil.length >= batas || jumlahBerkas >= maksBerkas) return;

      const jalur = jalurInduk ? `${jalurInduk}/${e.nama}` : e.nama;

      if (e.jenis === "directory") {
        await jelajah(e.handle, jalur, level + 1);
        continue;
      }

      if (!layakCari(e.nama)) continue;
      jumlahBerkas += 1;

      try {
        const { teks, ukuran } = await bacaHandle(e.handle);
        if (ukuran > BATAS_UKURAN) continue;
        for (const m of cariDiTeks(teks, pola, { batas: batas - hasil.length })) {
          hasil.push({ nama: e.nama, jalur, handle: e.handle, ...m });
        }
      } catch {
        // berkas tidak terbaca, lewati
      }
    }
  }

  await jelajah(akar, "", 0);
  return hasil;
}
```

### 5.15 `desktop/main.js`

Proses utama Electron. Tugasnya: menyajikan hasil build lewat protokol `app://` (bukan `file://`, agar origin stabil untuk IndexedDB), membuka jendela dengan sandbox, dan menangani operasi berkas lewat IPC. Setiap operasi memeriksa daftar izin yang hanya diisi saat pengguna memilih folder atau lokasi simpan. Daftar itu disimpan di `userData/izin.json`.

Argumen `--smoke` dipakai untuk uji asap tanpa GUI: memuat halaman, menguji tulis/baca/ubah nama/hapus di folder sementara, lalu keluar.

```js
import { app, BrowserWindow, dialog, ipcMain, protocol, shell } from "electron";
import fs from "node:fs";
import fsP from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const AKAR = path.join(DIR, "..");
const DIST = path.join(AKAR, "dist");

protocol.registerSchemesAsPrivileged([
  {
    scheme: "app",
    privileges: { standard: true, secure: true, supportFetchAPI: true },
  },
]);

// Uji asap memakai profil sementara agar tidak mengubah sesi dan pengaturan
// pengguna sungguhan di mesin yang sama.
if (process.argv.includes("--smoke")) {
  app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "aksara-smoke-")));
}

// Hanya jalur yang pernah dipilih pengguna yang boleh diakses renderer.
const izin = new Set();
let jendela = null;

function berkasIzin() {
  return path.join(app.getPath("userData"), "izin.json");
}

function muatIzin() {
  try {
    const isi = JSON.parse(fs.readFileSync(berkasIzin(), "utf8"));
    for (const jalur of isi) {
      if (typeof jalur === "string") izin.add(path.resolve(jalur));
    }
  } catch {
    // Belum ada izin tersimpan.
  }
}

function simpanIzin() {
  try {
    fs.mkdirSync(path.dirname(berkasIzin()), { recursive: true });
    fs.writeFileSync(berkasIzin(), JSON.stringify([...izin], null, 2));
  } catch (galat) {
    console.warn("Gagal menyimpan izin:", galat);
  }
}

function boleh(jalur) {
  const penuh = path.resolve(jalur);
  for (const akar of izin) {
    if (penuh === akar) return true;
    if (penuh.startsWith(akar + path.sep)) return true;
  }
  return false;
}

function pastikan(jalur) {
  if (!boleh(jalur)) {
    throw new Error("Akses ke jalur ini belum diizinkan. Pilih folder lewat Buka folder.");
  }
  return path.resolve(jalur);
}

function namaSaja(jalur) {
  return path.basename(jalur);
}

function tolakNama(nama) {
  if (
    typeof nama !== "string" ||
    !nama.trim() ||
    nama === "." ||
    nama === ".." ||
    nama.includes("/") ||
    nama.includes("\\")
  ) {
    throw new Error("Nama berkas tidak sah.");
  }
  return nama;
}

const JENIS = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".map": "application/json",
};

async function layaniApp(permintaan) {
  const url = new URL(permintaan.url);
  let jalur = decodeURIComponent(url.pathname);
  if (jalur === "/" || jalur === "") jalur = "/index.html";

  const berkas = path.join(DIST, jalur);
  if (!berkas.startsWith(DIST + path.sep) && berkas !== path.join(DIST, "index.html")) {
    return new Response("Tidak ditemukan", { status: 404 });
  }

  try {
    const data = await fsP.readFile(berkas);
    const jenis = JENIS[path.extname(berkas).toLowerCase()] ?? "application/octet-stream";
    return new Response(data, { headers: { "content-type": jenis } });
  } catch {
    return new Response("Tidak ditemukan", { status: 404 });
  }
}

function daftarIpc() {
  ipcMain.handle("desktop:versi", () => app.getVersion());

  ipcMain.handle("desktop:pilih-folder", async () => {
    const hasil = await dialog.showOpenDialog(jendela, {
      title: "Buka folder proyek",
      properties: ["openDirectory"],
    });
    if (hasil.canceled || !hasil.filePaths[0]) return null;
    const jalur = path.resolve(hasil.filePaths[0]);
    izin.add(jalur);
    simpanIzin();
    return jalur;
  });

  ipcMain.handle("desktop:pilih-simpan", async (_peristiwa, nama) => {
    const hasil = await dialog.showSaveDialog(jendela, {
      title: "Simpan berkas",
      defaultPath: path.join(app.getPath("documents"), nama || "untitled.txt"),
    });
    if (hasil.canceled || !hasil.filePath) return null;
    const jalur = path.resolve(hasil.filePath);
    izin.add(jalur);
    simpanIzin();
    return jalur;
  });

  ipcMain.handle("desktop:daftar", async (_peristiwa, jalur) => {
    const penuh = pastikan(jalur);
    const entri = await fsP.readdir(penuh, { withFileTypes: true });
    return entri.map((e) => {
      const anak = path.join(penuh, e.name);
      // Tautan simbolik diperlakukan sebagai berkas agar tidak menjelajah keluar izin.
      return {
        name: e.name,
        kind: e.isDirectory() ? "directory" : "file",
        jalur: anak,
      };
    });
  });

  ipcMain.handle("desktop:baca", async (_peristiwa, jalur) => {
    const penuh = pastikan(jalur);
    const info = await fsP.stat(penuh);
    if (!info.isFile()) throw new Error("Bukan berkas.");
    const teks = await fsP.readFile(penuh, "utf8");
    return { nama: namaSaja(penuh), teks, ukuran: info.size };
  });

  ipcMain.handle("desktop:tulis", async (_peristiwa, jalur, teks) => {
    const penuh = pastikan(jalur);
    if (typeof teks !== "string") throw new Error("Isi berkas harus teks.");
    await fsP.writeFile(penuh, teks, "utf8");
    return true;
  });

  ipcMain.handle("desktop:buat-file", async (_peristiwa, folder, nama) => {
    const induk = pastikan(folder);
    const target = path.join(induk, tolakNama(nama));
    // "a" membuat berkas bila belum ada tanpa mengosongkan berkas yang sudah ada.
    const pegangan = await fsP.open(target, "a");
    await pegangan.close();
    return target;
  });

  ipcMain.handle("desktop:hapus", async (_peristiwa, jalur, rekursif) => {
    const penuh = pastikan(jalur);
    await fsP.rm(penuh, { recursive: Boolean(rekursif), force: false });
    return true;
  });

  ipcMain.handle("desktop:ubah-nama", async (_peristiwa, jalur, namaBaru) => {
    const lama = pastikan(jalur);
    const baru = path.join(path.dirname(lama), tolakNama(namaBaru));
    if (!boleh(baru)) {
      throw new Error("Tujuan ubah nama berada di luar folder yang diizinkan.");
    }
    await fsP.rename(lama, baru);
    izin.delete(lama);
    izin.add(baru);
    simpanIzin();
    return baru;
  });
}

async function ujiLevel3(jendela) {
  const sumberPlugin = `export default {
  nama: "Uji Level 3",
  activate(api) {
    api.addCommand("Sisipkan Penanda", () => api.insert("PENANDA"));
  },
};`;

  const hasil = await jendela.webContents.executeJavaScript(
    `(async () => {
      const tunggu = (ms) => new Promise((selesai) => setTimeout(selesai, ms));

      async function sampai(cek, batas, label) {
        const mulai = Date.now();
        while (Date.now() - mulai < batas) {
          try {
            if (cek()) return;
          } catch {
            // elemen belum ada
          }
          await tunggu(50);
        }
        throw new Error("Waktu habis menunggu " + label);
      }

      function berkasBaru(nama, isi) {
        const berkas = new File([isi], nama, { type: "text/plain" });
        const dt = new DataTransfer();
        dt.items.add(berkas);
        const input = document.querySelector("#open");
        input.files = dt.files;
        input.dispatchEvent(new Event("change", { bubbles: true }));
      }

      // Command palette dan perintah bawaan.
      document.querySelector("#palet").click();
      const palet = document.querySelector(".palet");
      await sampai(() => palet?.open, 3000, "palette");
      const cari = palet.querySelector(".palet-input");
      cari.value = "tab baru";
      cari.dispatchEvent(new Event("input", { bubbles: true }));
      const item = palet.querySelector(".palet-item");
      if (!item?.textContent.includes("Tab baru")) throw new Error("Perintah Tab baru tidak ada");
      const sebelum = document.querySelectorAll(".tab").length;
      item.click();
      await sampai(() => document.querySelectorAll(".tab").length === sebelum + 1, 3000, "tab baru");

      // Format dengan Prettier (memuat chunk dinamis lewat app://).
      berkasBaru("uji.js", "const x={a:1,b:2};");
      await sampai(
        () => document.querySelector(".tab.aktif .tab-nama")?.textContent === "uji.js",
        3000,
        "tab uji.js",
      );
      document.querySelector("#format").click();
      await sampai(
        () => document.querySelector(".cm-content")?.textContent.includes("const x = { a: 1, b: 2 };"),
        15000,
        "format Prettier",
      );

      // Plugin dari blob URL dan perintahnya lewat palette.
      document.querySelector("#plugin").click();
      const dialogPlugin = document.querySelector(".plugin-aksara");
      await sampai(() => dialogPlugin?.open, 3000, "dialog plugin");
      const isiPlugin = ${JSON.stringify(sumberPlugin)};
      const berkasPlugin = new File([isiPlugin], "uji-plugin.js", { type: "text/javascript" });
      const dtPlugin = new DataTransfer();
      dtPlugin.items.add(berkasPlugin);
      const inputPlugin = document.querySelector("#plugin-berkas");
      inputPlugin.files = dtPlugin.files;
      dialogPlugin.querySelector("button.utama").click();
      await sampai(() => !document.querySelector(".plugin-aksara"), 5000, "plugin terpasang");

      document.querySelector("#palet").click();
      await sampai(() => palet.open, 3000, "palette plugin");
      cari.value = "penanda";
      cari.dispatchEvent(new Event("input", { bubbles: true }));
      const itemPlugin = palet.querySelector(".palet-item");
      if (!itemPlugin?.textContent.includes("Sisipkan Penanda")) {
        throw new Error("Perintah plugin tidak muncul di palette");
      }
      itemPlugin.click();
      await sampai(
        () => document.querySelector(".cm-content")?.textContent.includes("PENANDA"),
        3000,
        "perintah plugin",
      );

      // Pratinjau Markdown (memuat marked) di iframe ber-sandbox.
      berkasBaru("README.md", "# Judul Uji\\n\\nHalo **dunia**.");
      await sampai(
        () => document.querySelector(".tab.aktif .tab-nama")?.textContent === "README.md",
        3000,
        "tab README.md",
      );
      document.querySelector("#pratinjau").click();
      await sampai(() => {
        const iframe = document.querySelector(".bingkai-pratinjau");
        return document.querySelector(".pratinjau-aksara")?.open && iframe?.srcdoc.includes("<h1>");
      }, 8000, "pratinjau Markdown");
      const bingkai = document.querySelector(".bingkai-pratinjau");
      if (bingkai.getAttribute("sandbox") !== "") {
        throw new Error("Iframe pratinjau tidak ter-sandbox");
      }
      document.querySelector(".pratinjau-kepala button").click();

      // Pengaturan tampilan.
      document.querySelector("#pengaturan").click();
      const dialogSet = document.querySelector(".pengaturan-aksara");
      await sampai(() => dialogSet?.open, 3000, "dialog pengaturan");
      dialogSet.querySelector('input[name="ukuranFont"]').value = "18";
      dialogSet.querySelector('input[name="ukuranTab"]').value = "4";
      dialogSet.querySelector('input[name="bungkusBaris"]').checked = true;
      dialogSet.querySelector("button.utama").click();
      await sampai(
        () => getComputedStyle(document.querySelector(".cm-content")).fontSize === "18px",
        3000,
        "ukuran font baru",
      );

      const simpan = JSON.parse(localStorage.getItem("aksara-pengaturan") || "{}");
      if (simpan.ukuranFont !== 18 || simpan.ukuranTab !== 4 || simpan.bungkusBaris !== true) {
        throw new Error("Pengaturan tidak tersimpan: " + JSON.stringify(simpan));
      }

      return JSON.stringify({
        tab: document.querySelectorAll(".tab").length,
        font: getComputedStyle(document.querySelector(".cm-content")).fontSize,
        pratinjau: bingkai.srcdoc.includes("<strong>dunia</strong>"),
        pengaturan: simpan,
      });
    })()`,
  );

  console.log("SMOKE_LEVEL3 " + hasil);
}

function buatJendela() {
  jendela = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 500,
    title: "Aksara",
    backgroundColor: "#0f172a",
    autoHideMenuBar: process.platform !== "darwin",
    webPreferences: {
      preload: path.join(DIR, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  jendela.loadURL("app://aksara/");

  // Mode asap (smoke test): dipakai untuk memastikan jendela benar-benar
  // memuat aplikasi tanpa membuka GUI interaktif.
  if (process.argv.includes("--smoke")) {
    jendela.webContents.once("did-finish-load", async () => {
      try {
        // Uji jembatan berkas dengan folder sementara.
        const folderUji = await fsP.mkdtemp(path.join(os.tmpdir(), "aksara-uji-"));
        izin.add(folderUji);
        const uji = path.join(folderUji, "uji.txt");
        const ganti = path.join(folderUji, "ganti.txt");
        try {
          const hasilBerkas = await jendela.webContents.executeJavaScript(
            `(async () => {
              const api = window.aksaraDesktop;
              await api.tulis(${JSON.stringify(uji)}, "halo dunia");
              const baca = await api.baca(${JSON.stringify(uji)});
              await api.ubahNama(${JSON.stringify(uji)}, "ganti.txt");
              const isi = await api.baca(${JSON.stringify(ganti)});
              const daftar = await api.daftar(${JSON.stringify(folderUji)});
              await api.hapus(${JSON.stringify(ganti)}, false);
              const sisa = await api.daftar(${JSON.stringify(folderUji)});
              return JSON.stringify({
                teks: baca.teks,
                ukuran: baca.ukuran,
                ubah: isi.teks,
                daftar: daftar.map((e) => e.name),
                sisa: sisa.map((e) => e.name),
              });
            })()`,
          );
          console.log("SMOKE_BERKAS " + hasilBerkas);
          const cek = JSON.parse(hasilBerkas);
          if (cek.teks !== "halo dunia" || cek.ubah !== "halo dunia") {
            throw new Error("Isi berkas tidak sesuai setelah tulis/ubah nama.");
          }
          if (!cek.sisa || cek.sisa.length !== 0) {
            throw new Error("Berkas uji tidak terhapus.");
          }
        } finally {
          await fsP.rm(folderUji, { recursive: true, force: true });
        }

        // Tunggu tab pertama muncul; pemulihan sesi berjalan asinkron.
        for (let i = 0; i < 40; i += 1) {
          const jumlah = await jendela.webContents.executeJavaScript(
            'document.querySelectorAll(".tab").length',
          );
          if (jumlah > 0) break;
          await new Promise((selesai) => setTimeout(selesai, 100));
        }

        await ujiLevel3(jendela);

        const ringkas = await jendela.webContents.executeJavaScript(
          `(async () => JSON.stringify({
            judul: document.title,
            tab: document.querySelectorAll(".tab").length,
            status: document.querySelector("#status")?.textContent ?? "",
            desktop: Boolean(window.aksaraDesktop),
            versi: await window.aksaraDesktop.versi(),
          }))()`,
        );
        console.log("SMOKE_OK " + ringkas);
        app.exit(0);
      } catch (galat) {
        console.error("SMOKE_GAGAL", galat);
        app.exit(1);
      }
    });
    jendela.webContents.once("did-fail-load", (_e, kode, keterangan) => {
      console.error("SMOKE_GAGAL muat", kode, keterangan);
      app.exit(1);
    });
  }

  jendela.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: "deny" };
  });

  jendela.webContents.on("will-navigate", (peristiwa, url) => {
    if (!url.startsWith("app://aksara/")) {
      peristiwa.preventDefault();
      void shell.openExternal(url);
    }
  });
}

app.whenReady().then(() => {
  protocol.handle("app", layaniApp);
  muatIzin();
  daftarIpc();
  buatJendela();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) buatJendela();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
```

### 5.16 `desktop/preload.cjs`

Preload berjalan dengan `contextIsolation`, jadi renderer tidak pernah menerima `require` atau `fs`. Hanya fungsi yang terdaftar di sini yang tersedia sebagai `window.aksaraDesktop`.

```js
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("aksaraDesktop", {
  versi: () => ipcRenderer.invoke("desktop:versi"),
  pilihFolder: () => ipcRenderer.invoke("desktop:pilih-folder"),
  pilihSimpan: (nama) => ipcRenderer.invoke("desktop:pilih-simpan", nama),
  daftar: (jalur) => ipcRenderer.invoke("desktop:daftar", jalur),
  baca: (jalur) => ipcRenderer.invoke("desktop:baca", jalur),
  tulis: (jalur, teks) => ipcRenderer.invoke("desktop:tulis", jalur, teks),
  buatFile: (folder, nama) => ipcRenderer.invoke("desktop:buat-file", folder, nama),
  hapus: (jalur, rekursif) => ipcRenderer.invoke("desktop:hapus", jalur, rekursif),
  ubahNama: (jalur, namaBaru) => ipcRenderer.invoke("desktop:ubah-nama", jalur, namaBaru),
});
```

### 5.17 `src/platform/desktop.js`

Modul ini aktif hanya jika `window.aksaraDesktop` ada. Handle desktop sengaja tidak punya method: bentuknya data biasa supaya bisa disimpan ke IndexedDB dan dipulihkan setelah aplikasi dibuka ulang. Modul `files/` dan `search/` memeriksa `handle.__aksara` untuk memilih jalur native atau File System Access API.

```js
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
```

### 5.18 `src/ui/dialog.js`

Electron tidak mendukung `window.prompt`, jadi dialog nama berkas dan ubah nama memakai elemen `<dialog>` sendiri. Hasilnya `Promise<string|null>`, sama seperti `prompt`, sehingga pemanggilnya sederhana.

```js
// Dialog teks sederhana. window.prompt tidak didukung di Electron, jadi
// aplikasi memakai <dialog> sendiri agar berjalan sama di browser dan desktop.
export function mintaTeks({ judul, label, nilaiAwal = "", tombol = "Simpan" }) {
  return new Promise((selesai) => {
    const dialog = document.createElement("dialog");
    dialog.className = "dialog-aksara";

    const form = document.createElement("form");
    form.method = "dialog";

    const kepala = document.createElement("h2");
    kepala.textContent = judul;

    const labelEl = document.createElement("label");
    labelEl.className = "dialog-label";
    labelEl.textContent = label;

    const input = document.createElement("input");
    input.type = "text";
    input.value = nilaiAwal;
    input.autocomplete = "off";
    labelEl.append(input);

    const aksi = document.createElement("div");
    aksi.className = "dialog-aksi";

    const batal = document.createElement("button");
    batal.type = "submit";
    batal.value = "batal";
    batal.textContent = "Batal";

    const ok = document.createElement("button");
    ok.type = "submit";
    ok.value = "ok";
    ok.textContent = tombol;
    ok.className = "utama";

    aksi.append(batal, ok);
    form.append(kepala, labelEl, aksi);
    dialog.append(form);
    document.body.append(dialog);

    form.addEventListener("submit", (e) => {
      if (e.submitter?.value === "ok" && !input.value.trim()) {
        e.preventDefault();
        input.focus();
      }
    });

    dialog.addEventListener("close", () => {
      const hasil = dialog.returnValue === "ok" ? input.value.trim() : null;
      dialog.remove();
      selesai(hasil || null);
    });

    dialog.addEventListener("cancel", (e) => {
      e.preventDefault();
      dialog.close("batal");
    });

    dialog.showModal();
    input.focus();
    input.select();
  });
}
```

### 5.19 `src/settings/settings.js`

Pengaturan tampilan disimpan sebagai JSON di `localStorage` dengan kunci `aksara-pengaturan`. Semua nilai masuk lewat `normalisasiPengaturan`, jadi angka aneh, `null`, atau data rusak tidak bisa membuat editor gagal tampil. Batasnya: font 10–24 px, lebar tab 1–8 spasi.

Pintasan disimpan terpisah dengan kunci `aksara-shortcut`. `normalisasiShortcut` memakai `normalisasiPintasan` dari 5.31, sehingga hanya kombinasi yang dikenal yang disimpan; entri kosong atau rusak kembali ke nilai awal.

```js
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
```

### 5.20 `src/commands/registry.js`

Registry adalah satu-satunya tempat perintah terdaftar. `daftarkanPerintah` mengganti perintah dengan id yang sama, sehingga plugin bisa mendaftar ulang tanpa menduplikasi. `hapusPerintahDenganAwalan` dipakai saat plugin dihapus: semua perintah milik plugin itu hilang dari palette tanpa memuat ulang halaman. `saringPerintah` memakai semua kata pencarian dan mendahulukan perintah yang cocok lewat label, bukan hanya keterangan.

```js
// Registry perintah. Command palette dan plugin mendaftar ke sini, sedangkan
// tombol serta pintasan keyboard memanggil perintah lewat id yang sama.

const daftar = [];

export function daftarkanPerintah({ id, label, jalan, pintasan = "", keterangan = "" }) {
  if (typeof id !== "string" || !id.trim()) {
    throw new Error("Perintah butuh id.");
  }
  if (typeof jalan !== "function") {
    throw new Error(`Perintah "${id}" butuh fungsi jalan.`);
  }

  const baru = {
    id,
    label: String(label || id),
    jalan,
    pintasan,
    keterangan,
  };

  const lama = daftar.find((p) => p.id === id);
  if (lama) {
    Object.assign(lama, baru);
  } else {
    daftar.push(baru);
  }
  return baru;
}

export function semuaPerintah() {
  return [...daftar];
}

export function cariPerintah(id) {
  return daftar.find((p) => p.id === id) ?? null;
}

// Dipakai saat plugin dilepas: perintah miliknya harus hilang dari palette
// tanpa perlu memuat ulang halaman.
export function hapusPerintahDenganAwalan(awalan) {
  let jumlah = 0;
  for (let i = daftar.length - 1; i >= 0; i -= 1) {
    if (daftar[i].id.startsWith(awalan)) {
      daftar.splice(i, 1);
      jumlah += 1;
    }
  }
  return jumlah;
}

export async function jalankanPerintah(id) {
  const perintah = cariPerintah(id);
  if (!perintah) throw new Error(`Perintah "${id}" tidak ditemukan.`);
  return perintah.jalan();
}

// Semua kata pada pencarian harus muncul di label atau keterangan. Urutan kata
// tidak penting, jadi "format dokumen" tetap menemukan "Format dokumen".
export function saringPerintah(perintah, kata) {
  const bagian = String(kata || "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  if (!bagian.length) return [...perintah];

  const cocok = perintah.filter((p) => {
    const teks = `${p.label} ${p.keterangan}`.toLowerCase();
    return bagian.every((b) => teks.includes(b));
  });

  // Perintah yang cocok lewat label didahulukan, lalu label terpendek. Tanpa
  // ini, dua perintah dari plugin yang sama bisa sama-sama muncul hanya karena
  // nama plugin ada di keterangan.
  return cocok.sort((a, b) => {
    const labelA = a.label.toLowerCase();
    const labelB = b.label.toLowerCase();
    const cocokLabelA = bagian.every((kata) => labelA.includes(kata)) ? 0 : 1;
    const cocokLabelB = bagian.every((kata) => labelB.includes(kata)) ? 0 : 1;
    if (cocokLabelA !== cocokLabelB) return cocokLabelA - cocokLabelB;
    return labelA.length - labelB.length;
  });
}
```

### 5.21 `src/ui/palette.js`

Palette berupa `<dialog>` yang dibuat sekali. Isinya dirender ulang setiap kali dibuka atau kata pencarian berubah. Navigasi memakai panah atas/bawah, Enter menjalankan, Escape menutup. Perintah dijalankan setelah dialog tertutup agar dialog lain (pengaturan, plugin) tidak bertabrakan.

Pemilihan lewat mouse memakai `mousemove`, bukan `mouseenter`. Dengan `mouseenter`, pointer yang kebetulan sudah berada di atas daftar saat palette terbuka bisa tiba-tiba memindahkan pilihan.

```js
// Command palette (Ctrl+Shift+P). Daftar perintah diambil dari registry, jadi
// perintah bawaan dan perintah dari plugin muncul di tempat yang sama.

import { jalankanPerintah, semuaPerintah, saringPerintah } from "../commands/registry.js";

export function buatPalette({ onPesan = () => {} } = {}) {
  const dialog = document.createElement("dialog");
  dialog.className = "palet";
  dialog.setAttribute("aria-label", "Command palette");

  const kotak = document.createElement("div");
  kotak.className = "palet-kotak";

  const input = document.createElement("input");
  input.className = "palet-input";
  input.type = "text";
  input.autocomplete = "off";
  input.spellcheck = false;
  input.placeholder = "Ketik nama perintah…";

  const daftarEl = document.createElement("ul");
  daftarEl.className = "palet-daftar";
  daftarEl.setAttribute("role", "listbox");

  const petunjuk = document.createElement("p");
  petunjuk.className = "palet-petunjuk";
  petunjuk.textContent = "↑↓ pilih · Enter jalankan · Esc tutup";

  kotak.append(input, daftarEl, petunjuk);
  dialog.append(kotak);
  document.body.append(dialog);

  let hasil = [];
  let aktif = 0;

  function tandai() {
    const tombol = [...daftarEl.querySelectorAll(".palet-item")];
    tombol.forEach((el, i) => {
      const terpilih = i === aktif;
      el.classList.toggle("terpilih", terpilih);
      el.setAttribute("aria-selected", terpilih ? "true" : "false");
    });
    tombol[aktif]?.scrollIntoView({ block: "nearest" });
  }

  function gambar() {
    hasil = saringPerintah(semuaPerintah(), input.value);
    if (aktif >= hasil.length) aktif = Math.max(0, hasil.length - 1);
    daftarEl.replaceChildren();

    if (!hasil.length) {
      const kosong = document.createElement("li");
      kosong.className = "palet-kosong";
      kosong.textContent = "Tidak ada perintah yang cocok.";
      daftarEl.append(kosong);
      return;
    }

    hasil.forEach((perintah, i) => {
      const li = document.createElement("li");
      const tombol = document.createElement("button");
      tombol.type = "button";
      tombol.className = "palet-item";
      tombol.dataset.id = perintah.id;
      tombol.setAttribute("role", "option");

      const label = document.createElement("span");
      label.className = "palet-label";
      label.textContent = perintah.label;

      const pintasan = document.createElement("span");
      pintasan.className = "palet-pintasan";
      pintasan.textContent = perintah.pintasan;

      tombol.append(label, pintasan);
      tombol.addEventListener("mousemove", () => {
        if (aktif === i) return;
        aktif = i;
        tandai();
      });
      tombol.addEventListener("click", () => jalankan(i));
      li.append(tombol);
      daftarEl.append(li);
    });

    tandai();
  }

  function jalankan(i) {
    const perintah = hasil[i];
    if (!perintah) return;

    dialog.close();

    // Jalankan setelah dialog benar-benar tertutup, supaya dialog lain yang
    // dibuka perintah tidak bertabrakan dengan modal palette.
    setTimeout(async () => {
      try {
        await jalankanPerintah(perintah.id);
      } catch (galat) {
        onPesan(`Perintah gagal: ${galat?.message ?? galat}`);
      }
    }, 0);
  }

  input.addEventListener("input", () => {
    aktif = 0;
    gambar();
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!hasil.length) return;
      aktif = (aktif + 1) % hasil.length;
      tandai();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!hasil.length) return;
      aktif = (aktif - 1 + hasil.length) % hasil.length;
      tandai();
    } else if (e.key === "Enter") {
      e.preventDefault();
      jalankan(aktif);
    }
  });

  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });

  dialog.addEventListener("close", () => {
    input.value = "";
    daftarEl.replaceChildren();
    hasil = [];
    aktif = 0;
  });

  return {
    buka() {
      if (dialog.open) return;
      input.value = "";
      aktif = 0;
      gambar();
      dialog.showModal();
      input.focus();
    },
    tutup() {
      if (dialog.open) dialog.close();
    },
    get terbuka() {
      return dialog.open;
    },
  };
}
```

### 5.22 `src/ui/settings.js`

Dialog pengaturan menerima nilai awal dan mengembalikan hasil lewat `onSimpan`. Validasi akhir tetap di `normalisasiPengaturan`, jadi dialog hanya perlu mengumpulkan angka.

```js
// Dialog pengaturan. Menerima nilai awal dan mengembalikan hasil lewat
// onSimpan. Validasi angka dilakukan lagi oleh normalisasiPengaturan.

export function bukaPengaturan({ nilai, onSimpan }) {
  const dialog = document.createElement("dialog");
  dialog.className = "dialog-aksara pengaturan-aksara";
  dialog.setAttribute("aria-label", "Pengaturan editor");

  const form = document.createElement("form");
  form.method = "dialog";

  const judul = document.createElement("h2");
  judul.textContent = "Pengaturan editor";

  const barisFont = document.createElement("label");
  barisFont.className = "baris-pengaturan";
  const labelFont = document.createElement("span");
  labelFont.textContent = "Ukuran font (px)";
  const inputFont = document.createElement("input");
  inputFont.type = "number";
  inputFont.name = "ukuranFont";
  inputFont.min = "10";
  inputFont.max = "24";
  inputFont.step = "1";
  inputFont.value = String(nilai.ukuranFont);
  barisFont.append(labelFont, inputFont);

  const barisTab = document.createElement("label");
  barisTab.className = "baris-pengaturan";
  const labelTab = document.createElement("span");
  labelTab.textContent = "Lebar tab (spasi)";
  const inputTab = document.createElement("input");
  inputTab.type = "number";
  inputTab.name = "ukuranTab";
  inputTab.min = "1";
  inputTab.max = "8";
  inputTab.step = "1";
  inputTab.value = String(nilai.ukuranTab);
  barisTab.append(labelTab, inputTab);

  const barisBungkus = document.createElement("label");
  barisBungkus.className = "baris-pengaturan baris-centang";
  const inputBungkus = document.createElement("input");
  inputBungkus.type = "checkbox";
  inputBungkus.name = "bungkusBaris";
  inputBungkus.checked = Boolean(nilai.bungkusBaris);
  const labelBungkus = document.createElement("span");
  labelBungkus.textContent = "Bungkus baris panjang (word wrap)";
  barisBungkus.append(inputBungkus, labelBungkus);

  const catatan = document.createElement("p");
  catatan.className = "catatan-pengaturan";
  catatan.textContent = "Pengaturan disimpan di perangkat ini dan langsung berlaku.";

  const aksi = document.createElement("div");
  aksi.className = "dialog-aksi";

  const batal = document.createElement("button");
  batal.type = "button";
  batal.textContent = "Batal";
  batal.addEventListener("click", () => dialog.close());

  const simpan = document.createElement("button");
  simpan.type = "submit";
  simpan.className = "utama";
  simpan.textContent = "Simpan";

  aksi.append(batal, simpan);
  form.append(judul, barisFont, barisTab, barisBungkus, catatan, aksi);
  dialog.append(form);
  document.body.append(dialog);

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    onSimpan({
      ukuranFont: inputFont.value,
      ukuranTab: inputTab.value,
      bungkusBaris: inputBungkus.checked,
    });
    dialog.close();
  });

  dialog.addEventListener("close", () => dialog.remove());
  dialog.showModal();
  inputFont.focus();
  inputFont.select();
  return dialog;
}
```

### 5.23 `src/ui/toast.js`

Pesan singkat untuk hasil format, plugin, dan kesalahan ringan. Maksimal tiga pesan ditampilkan agar tidak menutupi editor. Pesan galat memakai garis kiri merah.

```js
// Pesan singkat di pojok bawah. Dipakai untuk hasil format, plugin, dan
// kesalahan ringan yang tidak perlu memblokir pekerjaan pengguna.

let wadah = null;

function pastikanWadah() {
  if (wadah?.isConnected) return wadah;
  wadah = document.createElement("div");
  wadah.className = "toast-wadah";
  wadah.setAttribute("aria-live", "polite");
  document.body.append(wadah);
  return wadah;
}

export function tampilkanPesan(teks, { galat = false, lama = 2800 } = {}) {
  const kotak = pastikanWadah();

  const pesan = document.createElement("div");
  pesan.className = galat ? "toast galat" : "toast";
  pesan.setAttribute("role", "status");
  pesan.textContent = teks;
  kotak.append(pesan);

  // Batasi tumpukan agar pesan lama tidak menutupi editor.
  while (kotak.children.length > 3) kotak.firstElementChild.remove();

  setTimeout(() => pesan.remove(), Math.max(1200, lama));
}
```

### 5.24 `src/format/parsers.js`

Modul ini tidak mengimpor Prettier. Tugasnya hanya memetakan nama berkas ke nama parser. Nama berkas lebih dipercaya daripada label bahasa karena label bisa berasal dari pilihan manual yang tidak cocok dengan isi dokumen.

```js
// Pemetaan nama berkas ke parser Prettier. Modul ini sengaja tidak mengimpor
// Prettier, supaya bisa diuji cepat dan supaya bundel Prettier baru dimuat saat
// pengguna benar-benar menjalankan format.

const PETA_EKSTENSI = {
  js: "babel",
  jsx: "babel",
  mjs: "babel",
  cjs: "babel",
  ts: "typescript",
  tsx: "typescript",
  mts: "typescript",
  cts: "typescript",
  css: "css",
  scss: "scss",
  less: "less",
  html: "html",
  htm: "html",
  vue: "vue",
  json: "json",
  jsonc: "jsonc",
  json5: "json5",
  md: "markdown",
  markdown: "markdown",
  mdx: "mdx",
  yaml: "yaml",
  yml: "yaml",
};

const PETA_BAHASA = {
  javascript: "babel",
  jsx: "babel",
  typescript: "typescript",
  css: "css",
  scss: "scss",
  less: "less",
  html: "html",
  vue: "vue",
  json: "json",
  markdown: "markdown",
  yaml: "yaml",
};

export function ekstensiDari(nama = "") {
  const berkas = String(nama).split(/[\\/]/).pop() ?? "";
  const titik = berkas.lastIndexOf(".");
  if (titik < 0) return "";
  return berkas.slice(titik + 1).toLowerCase();
}

// Nama berkas lebih dipercaya daripada label bahasa, karena label bisa berasal
// dari pilihan manual yang tidak cocok dengan isi dokumen.
export function pilihParser(nama, bahasa = "") {
  const dariNama = PETA_EKSTENSI[ekstensiDari(nama)];
  if (dariNama) return dariNama;

  const label = String(bahasa).trim().toLowerCase();
  if (PETA_BAHASA[label]) return PETA_BAHASA[label];

  // Label CodeMirror kadang berbentuk "C++" atau "Markdown (GFM)".
  for (const [kunci, parser] of Object.entries(PETA_BAHASA)) {
    if (label.includes(kunci)) return parser;
  }
  return null;
}

export function didukungFormat(nama, bahasa = "") {
  return Boolean(pilihParser(nama, bahasa));
}
```

### 5.25 `src/format/format.js`

Prettier standalone dan pluginnya dimuat dinamis. Untuk JavaScript/TypeScript, plugin `estree` wajib ikut dimuat. HTML dan Vue juga memuat plugin Babel, estree, dan PostCSS agar blok `<script>` dan `<style>` ikut dirapikan.

Kegagalan muat tidak disimpan di cache, sehingga percobaan berikutnya bisa mengulang. Kesalahan sintaks dari Prettier dibiarkan naik ke pemanggil; UI menampilkan baris pertamanya dan tidak mengubah dokumen.

```js
// Formatter memakai Prettier standalone di browser. Prettier dan pluginnya
// dimuat dinamis, jadi bundel awal editor tetap kecil dan pengguna yang tidak
// pernah memformat tidak membayar biaya unduhnya.

import { pilihParser } from "./parsers.js";

const cachePlugin = new Map();

async function pluginUntuk(parser) {
  if (cachePlugin.has(parser)) return cachePlugin.get(parser);

  let janji;
  switch (parser) {
    case "babel":
    case "json":
    case "json5":
      janji = Promise.all([
        import("prettier/plugins/babel"),
        import("prettier/plugins/estree"),
      ]);
      break;
    case "typescript":
      janji = Promise.all([
        import("prettier/plugins/typescript"),
        import("prettier/plugins/estree"),
      ]);
      break;
    case "css":
    case "scss":
    case "less":
      janji = Promise.all([import("prettier/plugins/postcss")]);
      break;
    case "html":
    case "vue":
      // Plugin tambahan dipakai untuk blok <script> dan <style> di dalam HTML
      // serta komponen Vue.
      janji = Promise.all([
        import("prettier/plugins/html"),
        import("prettier/plugins/babel"),
        import("prettier/plugins/estree"),
        import("prettier/plugins/postcss"),
      ]);
      break;
    case "markdown":
    case "mdx":
      janji = Promise.all([import("prettier/plugins/markdown")]);
      break;
    case "yaml":
      janji = Promise.all([import("prettier/plugins/yaml")]);
      break;
    default:
      throw new Error(`Parser "${parser}" belum didukung.`);
  }

  janji = janji.catch((galat) => {
    // Jangan simpan kegagalan muat; percobaan berikutnya boleh mengulang.
    cachePlugin.delete(parser);
    throw galat;
  });

  cachePlugin.set(parser, janji);
  return janji;
}

export async function formatTeks({ teks, nama, bahasa = "", ukuranTab = 2 }) {
  const parser = pilihParser(nama, bahasa);
  if (!parser) {
    throw new Error(
      "Format belum tersedia untuk bahasa ini. Yang didukung: JavaScript, TypeScript, CSS/SCSS/LESS, HTML/Vue, JSON, Markdown, dan YAML.",
    );
  }

  const [prettier, plugin] = await Promise.all([
    import("prettier/standalone"),
    pluginUntuk(parser),
  ]);

  const hasil = await prettier.format(teks, {
    parser,
    plugins: plugin,
    tabWidth: ukuranTab,
    printWidth: 100,
    endOfLine: "lf",
  });

  return { teks: hasil, parser };
}
```

### 5.26 `src/plugins/loader.js`

Plugin diubah menjadi blob JavaScript lalu diimpor. API yang diberikan hanya operasi editor. Setiap `addCommand` mendaftar ke registry dengan id berawalan id plugin, sehingga dua plugin boleh memakai label yang sama dan perintah satu plugin bisa dicabut tanpa menyentuh plugin lain.

`aktifkanPlugin` menerima teks sumber; `pasangPlugin` membungkusnya untuk dialog pemasangan dan mengembalikan sumber itu agar `main.js` bisa menyimpannya di `localStorage`. Bila `activate` melempar galat, perintah yang sempat didaftarkan dibersihkan lagi.

```js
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
```

### 5.27 `src/preview/preview.js`

Pratinjau memakai iframe dengan atribut `sandbox` kosong: tanpa skrip dan tanpa origin yang sama. Markdown diubah dengan `marked` lalu dibungkus gaya yang mengikuti tema aktif. HTML ditampilkan apa adanya, tetapi skripnya tetap diblokir sandbox.

Mode terang/gelap dibaca dari `document.documentElement.dataset.mode` yang diisi `terapkanVariabelCSS`. Nilai itu dihitung dari luminansi warna latar tema, jadi tema kustom ikut menentukan tampilan pratinjau.

```js
// Pratinjau Markdown dan HTML di dalam iframe ber-sandbox. Sandbox kosong
// berarti skrip tidak berjalan dan iframe berada di origin opaque, sehingga
// dokumen yang dipratinjau tidak bisa menyentuh aplikasi atau localStorage.

export function jenisPratinjau(nama = "", bahasa = "") {
  const berkas = String(nama).split(/[\\/]/).pop() ?? "";
  const titik = berkas.lastIndexOf(".");
  const ekstensi = titik < 0 ? "" : berkas.slice(titik + 1).toLowerCase();

  if (["md", "markdown", "mdx"].includes(ekstensi)) return "markdown";
  if (["html", "htm"].includes(ekstensi)) return "html";

  const label = String(bahasa).toLowerCase();
  if (label.includes("markdown")) return "markdown";
  if (label.includes("html")) return "html";
  return null;
}

function gayaMarkdown() {
  const mode = document.documentElement.dataset.mode;
  const gelap = mode
    ? mode === "gelap"
    : document.documentElement.dataset.theme === "gelap";
  const latar = gelap ? "#0f172a" : "#ffffff";
  const teks = gelap ? "#e2e8f0" : "#1e293b";
  const redup = gelap ? "#94a3b8" : "#64748b";
  const garis = gelap ? "#1e293b" : "#e2e8f0";
  const aksen = gelap ? "#38bdf8" : "#0284c7";
  const kode = gelap ? "rgba(148, 163, 184, 0.14)" : "rgba(148, 163, 184, 0.18)";

  return `
    :root { color-scheme: ${gelap ? "dark" : "light"}; }
    body {
      margin: 0;
      padding: 1.5rem 1.75rem 3rem;
      font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
      font-size: 16px;
      line-height: 1.65;
      background: ${latar};
      color: ${teks};
    }
    h1, h2, h3, h4 { line-height: 1.25; margin: 1.4em 0 0.5em; }
    h1:first-child { margin-top: 0; }
    a { color: ${aksen}; }
    code, pre { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    code { background: ${kode}; padding: 0.1em 0.3em; border-radius: 0.25rem; font-size: 0.9em; }
    pre { background: ${kode}; padding: 0.85rem 1rem; border-radius: 0.45rem; overflow: auto; }
    pre code { background: none; padding: 0; }
    blockquote { margin: 0; padding-left: 1rem; border-left: 3px solid ${aksen}; color: ${redup}; }
    table { border-collapse: collapse; margin: 1rem 0; }
    th, td { border: 1px solid ${garis}; padding: 0.35rem 0.6rem; text-align: left; }
    img { max-width: 100%; height: auto; }
    hr { border: none; border-top: 1px solid ${garis}; margin: 1.5rem 0; }
  `;
}

export async function bukaPratinjau({ nama, bahasa = "", teks, onPesan = () => {} }) {
  const jenis = jenisPratinjau(nama, bahasa);
  if (!jenis) {
    onPesan("Pratinjau hanya tersedia untuk Markdown dan HTML.");
    return false;
  }

  let isi = teks;
  if (jenis === "markdown") {
    const { marked } = await import("marked");
    const badan = marked.parse(teks);
    isi = `<!doctype html><html lang="id"><head><meta charset="utf-8"><style>${gayaMarkdown()}</style></head><body>${badan}</body></html>`;
  }

  const dialog = document.createElement("dialog");
  dialog.className = "pratinjau-aksara";

  const kepala = document.createElement("div");
  kepala.className = "pratinjau-kepala";

  const judul = document.createElement("h2");
  judul.textContent = `Pratinjau: ${nama}`;

  const tutup = document.createElement("button");
  tutup.type = "button";
  tutup.textContent = "Tutup";
  tutup.addEventListener("click", () => dialog.close());

  kepala.append(judul, tutup);

  const bingkai = document.createElement("iframe");
  bingkai.className = "bingkai-pratinjau";
  bingkai.title = `Pratinjau ${nama}`;
  // Sandbox tanpa allow-scripts: dokumen tidak bisa menjalankan skrip.
  bingkai.setAttribute("sandbox", "");
  bingkai.setAttribute("referrerpolicy", "no-referrer");
  bingkai.srcdoc = isi;

  dialog.append(kepala, bingkai);
  document.body.append(dialog);

  dialog.addEventListener("close", () => dialog.remove());
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });

  dialog.showModal();
  return true;
}
```

### 5.28 `extensions/contoh-plugin.js`

Plugin contoh untuk syarat Level 3. Ia mendaftarkan dua perintah: mengubah teks terpilih menjadi huruf besar dan menyisipkan tanggal. Berkas ini juga dipakai uji browser dan uji asap desktop.

```js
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
```

### 5.29 Jebakan yang sudah ditangani

| Jebakan | Penanganan |
|---|---|
| Editor tidak bisa digulir, seluruh halaman ikut bergerak | `body` flex, `#editor` dengan `flex: 1` dan `min-height: 0`, `.cm-editor { height: 100% }` |
| Ctrl+S memunculkan dialog simpan browser | Pencocok pintasan global memanggil `tab.simpan` dan memanggil `preventDefault()` |
| Dua berkas dibuka cepat, status bahasa salah | Penghitung `nomorPermintaan` |
| Deteksi otomatis dan pilihan manual saling menimpa | Keduanya memakai penghitung `nomorPermintaan` yang sama |
| Memilih *Otomatis* tidak memicu event | Mengatur `select.value` lewat kode tidak memicu `change`; pemanggilan bahasa dilakukan eksplisit setelah membuka berkas |
| Paket bahasa gagal dimuat | `try/catch` → jatuh ke teks biasa tanpa mematikan editor |
| Unduhan gagal | `revokeObjectURL` ditunda 1 detik |
| Perubahan hilang tanpa peringatan | Penanda "belum disimpan", `confirm()` saat menutup tab kotor, `beforeunload` |
| Tema pucat saat mode terang | Dua `HighlightStyle` terpisah, bukan satu dengan `dark: false` |
| Tab tidak bisa keluar dari editor | `indentWithTab`; keluar dengan **Escape** lalu **Tab** |
| Berkas 5 MB terasa berat | Diketahui dan diterima; editor belum punya virtualisasi khusus |
| `extensions` di tingkat modul | Dipindah ke dalam `buatEditor`; tiap `EditorView` punya daftar sendiri |
| Dropdown terlalu lebar | `max-width` pada `select`, teks pilihan dipendekkan |
| Riwayat undo bercampur antar tab | Satu `EditorState` per tab; `view.setState` saat pindah tab |
| Tab kotor tidak terlihat | Kelas `kotor`, titik di nama tab, dan tanda ● di status bar |
| Sesi hilang saat muat ulang | `simpanSesi` dengan debounce 400 ms, dan simpan segera setelah simpan berkas, ganti bahasa, atau tutup tab |
| Handle berkas tidak bisa disimpan | `DataCloneError` ditangkap; sesi disimpan tanpa handle |
| Berkas yang sama terbuka dua kali | `tabDenganHandle` memakai `isSameEntry` |
| Tab memegang handle lama setelah rename | `ubahNama` mengembalikan handle baru; tab memakainya untuk simpan berikutnya |
| Berkas biner ikut dicari | `layakCari` membatasi ekstensi teks; berkas di atas 1 MB dilewati |
| Pencarian folder menggantung | Batas hasil, jumlah berkas, dan kedalaman jelajah |
| `move()` tidak tersedia merata | Rename = baca, tulis berkas baru, hapus berkas lama |
| Izin tulis dicabut browser | `izinTulis(handle, true)` meminta ulang; jika ditolak, pengguna diberi tahu |
| Penjelajah dipakai di Firefox | `dukungFolder` memeriksa `showDirectoryPicker`; tombol dinonaktifkan dengan penjelasan |
| Berkas baru di subfolder punya jalur salah | `berkasBaru` mengembalikan `jalur` dari folder terpilih |
| Electron tidak mendukung `window.prompt` | Dialog `<dialog>` sendiri lewat `mintaTeks` |
| File System Access API tidak ada di Electron | Jembatan IPC; handle desktop berupa data biasa `{ __aksara, jalur }` |
| Handle desktop hilang setelah aplikasi ditutup | Izin folder disimpan di `userData/izin.json` |
| Renderer bisa membaca jalur sembarang | Proses utama menolak jalur di luar izin; nama berkas divalidasi |
| Aset Vite tidak ditemukan di `app://` | `base: "./"` di `vite.config.js` + protokol `app://` menyajikan `dist/` |
| AppImage gagal jalan tanpa FUSE | Jalankan dengan `--appimage-extract-and-run`, atau pasang `libfuse2` |
| Prettier standalone gagal mem-parse JS/TS | Plugin `estree` dimuat bersama Babel/TypeScript |
| Format HTML tidak merapikan `<script>`/`<style>` | Plugin Babel, estree, dan PostCSS ikut dimuat untuk parser HTML/Vue |
| Format gagal karena sintaks | Toast menampilkan baris pertama galat; dokumen tidak diubah |
| Pointer mengubah pilihan palette saat baru dibuka | Pemilihan mouse memakai `mousemove`, bukan `mouseenter` |
| Dialog palette dianggap masih ada setelah ditutup | `<dialog>` tetap di DOM dengan `open=false`; uji memeriksa visibilitas |
| Font berubah tetapi ukuran baris CodeMirror salah | Font dan word wrap berada di compartment yang dikonfigurasi ulang |
| Satu tombol menjalankan dua aksi | Semua pintasan perintah dipindah ke satu pendengar `keydown`; keymap per perintah dihapus |
| Pintasan yang diketik pengguna tidak dikenal | `normalisasiPintasan` menolak dan dialog menampilkan pesan di tempat, tanpa menyimpan |
| Ctrl+S ikut menangkap Ctrl+Shift+S | `cocokPintasan` mensyaratkan modifier sama persis |
| Tema kustom gelap dianggap terang | Mode dihitung dari luminansi warna latar, bukan awalan kode warna |
| Plugin hilang setelah halaman dimuat ulang | Sumber plugin disimpan di `localStorage` dan dimuat lagi saat mulai |
| Plugin yang sama dipasang dua kali menumpuk perintah | Entri dengan nama sama diganti; perintah lama dicabut lebih dulu |
| Plugin dihapus tetapi perintahnya masih muncul | `hapusPerintahDenganAwalan` membersihkan registry saat tombol Hapus dipakai |
| `localStorage` diblokir | `simpanPengaturan` menangkap galat; pengaturan tetap berlaku untuk sesi itu |
| Plugin gagal karena CSP memblokir `blob:` | Galat ditampilkan di dialog plugin, bukan hanya di konsol |
| Pratinjau HTML tidak menjalankan skrip | Disengaja: sandbox kosong. Dokumentasikan sebagai batasan |

---

### 5.30 `src/themes/custom.js`

Tema adalah data, bukan kode. Tema bawaan dan tema kustom memakai bentuk yang sama:
`{ nama, variabel, highlight }`. `variabel` berisi pasangan variabel CSS untuk kerangka
aplikasi, sedangkan `highlight` berisi warna token untuk CodeMirror. Tema kustom disimpan
di `localStorage` dengan kunci `aksara-tema-kustom` dan id `kustom-<nama>`.

Mode terang/gelap tidak ditebak dari awalan warna, tetapi dihitung dari luminansi warna
latar. Dengan begitu tema buatan pengguna tetap dianggap gelap bila latarnya gelap, dan
pratinjau Markdown memakai mode yang sama.

```js
// Tema kustom yang bisa diatur pengguna. Disimpan di localStorage.

import { EditorView } from "@codemirror/view";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags as t } from "@lezer/highlight";

const KUNCI_TEMA = "aksara-tema-kustom";
const KUNCI_TEMA_AKTIF = "aksara-tema-aktif";

export const TEMA_BAWAAN = Object.freeze({
  gelap: {
    nama: "Gelap (bawaan)",
    variabel: {
      "--bg": "#0f172a",
      "--teks": "#e2e8f0",
      "--bg-panel": "#111c33",
      "--bg-tab": "#0b1424",
      "--garis": "#1e293b",
      "--aksen": "#38bdf8",
      "--editor-bg": "#0f172a",
      "--editor-fg": "#e2e8f0",
      "--editor-caret": "#38bdf8",
      "--editor-selection": "#1e3a5f",
      "--editor-gutter": "#64748b",
      "--editor-active-line": "#16233b",
      "--editor-match": "#3b2f16",
    },
    highlight: {
      keyword: "#c084fc",
      string: "#86efac",
      number: "#fdba74",
      bool: "#fdba74",
      comment: "#64748b",
      function: "#7dd3fc",
      definition: "#e2e8f0",
      typeName: "#5eead4",
      className: "#5eead4",
      propertyName: "#93c5fd",
      tagName: "#fca5a5",
      attributeName: "#fdba74",
      operator: "#94a3b8",
      invalid: "#f87171",
    },
  },
  terang: {
    nama: "Terang (bawaan)",
    variabel: {
      "--bg": "#f8fafc",
      "--teks": "#1e293b",
      "--bg-panel": "#f1f5f9",
      "--bg-tab": "#e8eef6",
      "--garis": "#e2e8f0",
      "--aksen": "#0284c7",
      "--editor-bg": "#ffffff",
      "--editor-fg": "#1e293b",
      "--editor-caret": "#0284c7",
      "--editor-selection": "#dbeafe",
      "--editor-gutter": "#94a3b8",
      "--editor-active-line": "#f1f5f9",
      "--editor-match": "#fef3c7",
    },
    highlight: {
      keyword: "#7c3aed",
      string: "#15803d",
      number: "#c2410c",
      bool: "#c2410c",
      comment: "#94a3b8",
      function: "#0369a1",
      definition: "#1e293b",
      typeName: "#0f766e",
      className: "#0f766e",
      propertyName: "#1d4ed8",
      tagName: "#b91c1c",
      attributeName: "#c2410c",
      operator: "#475569",
      invalid: "#dc2626",
    },
  },
});

function temaSah(tema) {
  return (
    tema &&
    typeof tema.nama === "string" &&
    tema.variabel &&
    typeof tema.variabel === "object" &&
    tema.highlight &&
    typeof tema.highlight === "object"
  );
}

function ambilKustom() {
  try {
    const mentah = localStorage.getItem(KUNCI_TEMA);
    const data = mentah ? JSON.parse(mentah) : {};
    if (!data || typeof data !== "object") return {};
    // Data lama atau rusak tidak boleh membuat editor gagal tampil.
    return Object.fromEntries(
      Object.entries(data).filter(([, tema]) => temaSah(tema)),
    );
  } catch {
    return {};
  }
}

function komponen(warna) {
  const teks = String(warna ?? "").trim();
  const hex = teks.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    const nilai = hex[1].length === 3
      ? [...hex[1]].map((huruf) => huruf + huruf).join("")
      : hex[1];
    return [0, 2, 4].map((i) => parseInt(nilai.slice(i, i + 2), 16));
  }
  const rgb = teks.match(/^rgba?\(([^)]+)\)$/i);
  if (rgb) {
    const bagian = rgb[1].split(",").slice(0, 3).map((angka) => Number(angka.trim()));
    if (bagian.length === 3 && bagian.every((angka) => Number.isFinite(angka))) {
      return bagian;
    }
  }
  return null;
}

// Menentukan mode terang/gelap dari warna latar. Dipakai CodeMirror dan
// pratinjau agar tema kustom ikut dianggap gelap bila latarnya gelap.
export function apakahGelap(warna) {
  const bagian = komponen(warna);
  if (!bagian) return true;
  const [r, g, b] = bagian.map((angka) => {
    const n = angka / 255;
    return n <= 0.03928 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.5;
}

function simpanKustom(data) {
  try {
    localStorage.setItem(KUNCI_TEMA, JSON.stringify(data));
  } catch {
    // localStorage diblokir
  }
}

export function daftarTema() {
  const kustom = ambilKustom();
  return {
    ...TEMA_BAWAAN,
    ...kustom,
  };
}

export function ambilTemaAktif() {
  try {
    const tersimpan = localStorage.getItem(KUNCI_TEMA_AKTIF);
    if (tersimpan && daftarTema()[tersimpan]) return tersimpan;
  } catch {
    // abaikan
  }
  if (typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: light)").matches) {
    return "terang";
  }
  return "gelap";
}

export function simpanTemaAktif(id) {
  try {
    localStorage.setItem(KUNCI_TEMA_AKTIF, id);
  } catch {
    // abaikan
  }
}

export function hapusTema(id) {
  if (TEMA_BAWAAN[id]) return false; // tidak bisa hapus tema bawaan
  const kustom = ambilKustom();
  if (!kustom[id]) return false;
  delete kustom[id];
  simpanKustom(kustom);
  return true;
}

export function simpanTemaKustom(id, { nama, variabel, highlight }) {
  const kustom = ambilKustom();
  kustom[id] = { nama, variabel, highlight };
  simpanKustom(kustom);
}

export function terapkanVariabelCSS(variabel) {
  for (const [kunci, nilai] of Object.entries(variabel ?? {})) {
    document.documentElement.style.setProperty(kunci, nilai);
  }
  document.documentElement.dataset.mode = apakahGelap(variabel?.["--bg"])
    ? "gelap"
    : "terang";
}


function bangunHighlightStyle(highlight) {
  return HighlightStyle.define([
    { tag: t.keyword, color: highlight.keyword },
    { tag: t.string, color: highlight.string },
    { tag: t.number, color: highlight.number },
    { tag: t.bool, color: highlight.bool },
    { tag: t.comment, color: highlight.comment, fontStyle: "italic" },
    { tag: t.function(t.variableName), color: highlight.function },
    { tag: t.definition(t.variableName), color: highlight.definition },
    { tag: t.typeName, color: highlight.typeName },
    { tag: t.className, color: highlight.className },
    { tag: t.propertyName, color: highlight.propertyName },
    { tag: t.tagName, color: highlight.tagName },
    { tag: t.attributeName, color: highlight.attributeName },
    { tag: t.operator, color: highlight.operator },
    { tag: t.invalid, color: highlight.invalid },
  ]);
}

export function buatTemaCodeMirror(tema) {
  const kerangka = {
    "&": {
      height: "100%",
      backgroundColor: "var(--editor-bg)",
      color: "var(--editor-fg)",
    },
    "&.cm-focused": { outline: "none" },
    ".cm-content": {
      fontFamily: "var(--font-editor)",
      fontSize: "inherit",
      caretColor: "var(--editor-caret)",
    },
    ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--editor-caret)" },
    ".cm-selectionBackground, .cm-content ::selection": {
      backgroundColor: "var(--editor-selection) !important",
    },
    ".cm-gutters": {
      backgroundColor: "var(--editor-bg)",
      color: "var(--editor-gutter)",
      border: "none",
    },
    ".cm-activeLine": { backgroundColor: "var(--editor-active-line)" },
    ".cm-activeLineGutter": { backgroundColor: "var(--editor-active-line)" },
    ".cm-panels": {
      backgroundColor: "var(--editor-bg)",
      color: "var(--editor-fg)",
      borderTop: "1px solid var(--garis)",
    },
    ".cm-searchMatch": { backgroundColor: "var(--editor-match)" },
    ".cm-tooltip": {
      backgroundColor: "var(--editor-bg)",
      color: "var(--editor-fg)",
      border: "1px solid var(--garis)",
    },
  };

  const tampilan = EditorView.theme(kerangka, {
    dark: apakahGelap(tema.variabel["--bg"]),
  });
  const highlight = bangunHighlightStyle(tema.highlight);

  return [tampilan, syntaxHighlighting(highlight)];
}
```

### 5.31 `src/ui/shortcut.js`

Pencocokan pintasan dibuat satu kali untuk semua perintah yang bisa diubah. Sebelumnya
setiap perintah memasang keymap CodeMirror sendiri, sehingga satu tombol bisa memicu dua
aksi. Sekarang `main.js` membaca `shortcutAktif` dan memanggil perintah lewat registry,
baik saat fokus berada di editor maupun di panel lain.

`normalisasiPintasan` menyeragamkan urutan modifier dan nama tombol, lalu menolak
pintasan yang tidak dikenal. Satu huruf tanpa modifier juga ditolak agar tidak menangkap
ketikan biasa. `cocokPintasan` mensyaratkan modifier sama persis, sehingga `Ctrl+S` tidak
ikut menangkap `Ctrl+Shift+S`.

```js
// Pencocokan pintasan keyboard. Dipakai satu kali di main.js untuk semua
// perintah yang bisa diubah, sehingga tombol dan keyboard memakai registry
// perintah yang sama.

const NAMA_KUNCI = {
  esc: "Escape",
  escape: "Escape",
  space: "Space",
  " ": "Space",
  up: "ArrowUp",
  arrowup: "ArrowUp",
  down: "ArrowDown",
  arrowdown: "ArrowDown",
  left: "ArrowLeft",
  arrowleft: "ArrowLeft",
  right: "ArrowRight",
  arrowright: "ArrowRight",
  del: "Delete",
  delete: "Delete",
  backspace: "Backspace",
  return: "Enter",
  enter: "Enter",
  tab: "Tab",
  home: "Home",
  end: "End",
  pageup: "PageUp",
  pagedown: "PageDown",
  insert: "Insert",
};

const URUTAN_MODIFIER = ["Ctrl", "Shift", "Alt", "Meta"];

function namaKunci(teks) {
  const kecil = teks.toLowerCase();
  if (NAMA_KUNCI[kecil]) return NAMA_KUNCI[kecil];
  if (/^f([1-9]|1[0-2])$/.test(kecil)) return kecil.toUpperCase();
  if ([...teks].length === 1) return teks.toUpperCase();
  return null;
}

function pecahPintasan(teks) {
  const bagian = String(teks ?? "")
    .split("+")
    .map((bagian) => bagian.trim())
    .filter(Boolean);
  if (!bagian.length) return null;

  const kunci = namaKunci(bagian[bagian.length - 1]);
  if (!kunci) return null;

  const modifier = new Set();
  for (const bagianMod of bagian.slice(0, -1)) {
    const kecil = bagianMod.toLowerCase();
    if (kecil === "ctrl" || kecil === "control") modifier.add("Ctrl");
    else if (kecil === "shift") modifier.add("Shift");
    else if (kecil === "alt") modifier.add("Alt");
    else if (kecil === "meta" || kecil === "cmd" || kecil === "command") modifier.add("Meta");
    else if (kecil === "mod") modifier.add("Mod");
    else return null;
  }

  if (modifier.has("Mod")) {
    modifier.delete("Mod");
    const mac = typeof navigator !== "undefined" && /Mac/i.test(navigator.platform);
    modifier.add(mac ? "Meta" : "Ctrl");
  }

  // Tanpa modifier, satu huruf akan menangkap ketikan biasa di editor.
  if (modifier.size === 0 && [...kunci].length === 1) return null;

  return { modifier, kunci };
}

// Mengembalikan bentuk baku untuk ditampilkan, atau "" bila tidak valid.
export function normalisasiPintasan(teks) {
  const hasil = pecahPintasan(teks);
  if (!hasil) return "";

  const urut = URUTAN_MODIFIER.filter((nama) => hasil.modifier.has(nama));
  return [...urut, hasil.kunci].join("+");
}

// true bila event keyboard persis memenuhi pintasan. Kelebihan modifier
// dianggap tidak cocok, supaya Ctrl+S tidak ikut menangkap Ctrl+Shift+S.
export function cocokPintasan(event, teks) {
  const hasil = pecahPintasan(teks);
  if (!hasil) return false;

  const ditekan = {
    Ctrl: Boolean(event.ctrlKey),
    Shift: Boolean(event.shiftKey),
    Alt: Boolean(event.altKey),
    Meta: Boolean(event.metaKey),
  };

  for (const nama of URUTAN_MODIFIER) {
    if (hasil.modifier.has(nama) !== ditekan[nama]) return false;
  }

  // Shift mengubah angka menjadi simbol (!, @, ...), jadi kembalikan ke
  // angka aslinya agar "Ctrl+Shift+9" tetap bisa dicocokkan.
  const simbolAngka = {
    "!": "1", "@": "2", "#": "3", "$": "4", "%": "5",
    "^": "6", "&": "7", "*": "8", "(": "9", ")": "0",
  };
  let kunciEvent = event.key === " " ? "Space" : event.key;
  if (event.shiftKey && simbolAngka[kunciEvent]) kunciEvent = simbolAngka[kunciEvent];

  return kunciEvent.toLowerCase() === hasil.kunci.toLowerCase();
}
```

---

## 6. Plugin

Dipakai sejak Level 3. Implementasi lengkapnya ada di 5.26, contoh di 5.28.

### 6.1 Kontrak plugin

Satu berkas `.js` dengan default export:

```js
export default {
  nama: "Contoh",
  activate(api) {
    api.addCommand("Huruf Besar", () => {
      api.replaceSelection(api.getSelection().toUpperCase());
    });
  },
};
```

`activate` boleh `async`. Jika `activate` melempar galat, dialog pemasangan menampilkan pesannya dan plugin dianggap gagal.

### 6.2 API yang tersedia

| Anggota | Guna |
|---|---|
| `getDoc()` | Seluruh isi dokumen sebagai teks |
| `getSelection()` | Teks yang sedang dipilih (string kosong bila tidak ada) |
| `replaceSelection(teks)` | Mengganti pilihan dengan teks baru |
| `insert(teks)` | Sama dengan `replaceSelection`; disediakan agar niat plugin jelas |
| `addCommand(label, jalan)` | Mendaftarkan perintah ke command palette; mengembalikan id |
| `pesan(teks)` | Menampilkan toast singkat |

API ini sengaja sempit. Plugin **tidak** menerima `EditorView`, `document`, atau `window` lewat parameter. Tetapi karena kode plugin berjalan di halaman yang sama, ia tetap bisa mengakses semuanya lewat global. API sempit bukan batas keamanan.

### 6.3 Cara memasang dan menjalankan

1. Klik **Plugin** di header.
2. Baca peringatan, lalu pilih satu berkas `.js`.
3. Klik **Pasang**.
4. Buka command palette dengan **Ctrl+Shift+P**, lalu cari label perintah yang didaftarkan plugin.

Setelah dipasang, sumber plugin disimpan di `localStorage` dan dimuat otomatis pada setiap halaman dibuka. Memasang plugin dengan nama yang sama mengganti versi lama. Tombol **Hapus** di dialog Plugin mencabut perintahnya dan menghapus entri tersimpan.

Plugin contoh ada di `extensions/contoh-plugin.js` dan mendaftarkan **Huruf Besar** serta **Sisipkan Tanggal**.

### 6.4 Batasan yang harus diingat

- **Tersimpan dan berjalan otomatis.** Sumber plugin disimpan di `localStorage`; setiap halaman yang dibuka akan menjalankannya lagi. Hapus plugin yang tidak dipakai.
- **Tidak bisa memakai `import` paket npm.** Blob tidak punya resolusi modul. Semua kode harus ada di satu berkas.
- **Punya akses penuh ke halaman:** DOM, `localStorage`, isi editor, cookie, dan jaringan. Ini bukan kotak pasir.
- **Beberapa konfigurasi CSP memblokir impor `blob:`.** Jika terjadi, plugin tidak jalan dan pesan galatnya tampil di dialog.
- **Tidak ada izin bertingkat.** Plugin yang aktif bisa mendaftarkan perintah apa pun dan mengubah dokumen.
- **Gagal disimpan berarti hilang saat reload.** Bila `localStorage` penuh atau diblokir, toast memberi tahu bahwa plugin hanya aktif untuk sesi itu.

**Peringatan yang wajib tampil di UI:** *"Plugin berjalan di halaman ini dengan akses penuh ke editor, DOM, localStorage, dan jaringan. Plugin yang tersimpan juga dimuat otomatis setiap halaman dibuka. Pasang hanya plugin yang kamu tulis atau sudah kamu baca seluruhnya."*

---

## 7. Terminal

Dipakai mulai Level 5. **Ini bagian paling berbahaya di seluruh proyek.**

### 7.1 Pemasangan

```bash
npm install @xterm/xterm @xterm/addon-fit
mkdir server && cd server
npm init -y
npm pkg set type=module
npm install ws node-pty
```

`node-pty` membangun kode native:

- Linux: butuh `python3`, `make`, `g++`
- Windows: butuh Visual Studio Build Tools
- macOS: butuh Xcode Command Line Tools

### 7.2 Server

```js
// server/terminal.js
import { WebSocketServer } from "ws";
import pty from "node-pty";
import os from "node:os";

const PORT = 3001;
const TOKEN = process.env.AKSARA_TOKEN || process.argv[2];
const ASAL_DIIZINKAN = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);

if (!TOKEN) {
  console.error(
    "Token wajib. Jalankan: AKSARA_TOKEN=<rahasia> node server/terminal.js"
  );
  process.exit(1);
}

const wss = new WebSocketServer({ host: "127.0.0.1", port: PORT });

wss.on("connection", (ws, req) => {
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${PORT}`);
  const tokenCocok = url.searchParams.get("token") === TOKEN;
  const asalCocok = ASAL_DIIZINKAN.has(req.headers.origin);

  if (!tokenCocok || !asalCocok) {
    ws.close(1008, "ditolak");
    return;
  }

  const shell =
    os.platform() === "win32" ? "powershell.exe" : process.env.SHELL || "bash";

  const term = pty.spawn(shell, [], {
    name: "xterm-256color",
    cols: 80,
    rows: 24,
    cwd: process.cwd(),
    env: process.env,
  });

  term.onData((data) => ws.send(data));
  term.onExit(() => ws.close());

  ws.on("message", (raw) => {
    let pesan;
    try {
      pesan = JSON.parse(raw.toString());
    } catch {
      return; // abaikan pesan rusak, jangan matikan proses
    }

    if (pesan.type === "input" && typeof pesan.data === "string") {
      term.write(pesan.data);
    }

    if (pesan.type === "resize") {
      const kolom = Number(pesan.cols);
      const baris = Number(pesan.rows);
      if (Number.isInteger(kolom) && Number.isInteger(baris) && kolom > 0 && baris > 0) {
        term.resize(kolom, baris);
      }
    }
  });

  ws.on("close", () => term.kill());
});

console.log(`Terminal siap di ws://127.0.0.1:${PORT}`);
```

Perbedaan dari versi sebelumnya dan alasannya:

| Sebelum | Sekarang | Alasan |
|---|---|---|
| `verifyClient` | Pemeriksaan di `connection` | `ws` mendorong pemeriksaan di handler koneksi |
| Token dibuat acak lalu dicetak | Token dari env atau argumen | Bisa dipakai ulang tanpa menyalin dari log |
| `JSON.parse` tanpa penjagaan | `try/catch` | Pesan rusak tidak mematikan sesi |
| `term.resize` tanpa validasi | Cek bilangan bulat positif | Nilai aneh dari browser tidak membuat xterm melempar galat |
| Origin hanya `localhost` | `localhost` dan `127.0.0.1` | Vite sering dibuka lewat `127.0.0.1` |
| Tanpa cek path | Path tidak dibatasi, cukup token + origin | Disederhanakan; token adalah pembeda utama |

### 7.3 Klien

```js
// src/terminal/terminal.js
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";

export function bukaTerminal(elemen, token) {
  const term = new Terminal({ fontSize: 13 });
  const fit = new FitAddon();
  term.loadAddon(fit);
  term.open(elemen);
  // Ukuran elemen belum final tepat setelah open(); tunggu satu frame.
  requestAnimationFrame(() => fit.fit());

  const ws = new WebSocket(
    `ws://127.0.0.1:3001/?token=${encodeURIComponent(token)}`
  );

  const kirim = (pesan) => {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(pesan));
  };

  const sesuaikan = () =>
    kirim({ type: "resize", cols: term.cols, rows: term.rows });

  ws.onopen = sesuaikan;
  ws.onmessage = (e) => term.write(e.data);
  ws.onclose = () => term.write("\r\n[terminal terputus]\r\n");
  term.onData((data) => kirim({ type: "input", data }));
  term.onResize(sesuaikan);

  window.addEventListener("resize", () => fit.fit());
}
```

### 7.4 Menjalankan

Dua terminal sistem:

```bash
AKSARA_TOKEN=rahasia-panjang node server/terminal.js
npm run dev
```

Lalu di halaman, masukkan token yang sama.

### 7.5 Batasan yang harus diingat

- Token dikirim lewat query string karena browser tidak bisa menetapkan header pada WebSocket. Token bisa muncul di log server. **Hanya untuk lokal.**
- Siapa pun yang punya token dan bisa membuka halaman pada origin yang diizinkan bisa menjalankan perintah di komputermu.
- Jangan pernah membuka port 3001 ke jaringan, apalagi internet.
- Plugin yang terpasang di halaman yang sama juga bisa memakai terminal ini.

---

## 8. Keamanan

Aturan yang tidak boleh dilanggar, berlaku di semua level.

### 8.1 Batas tegas

1. **Hanya lokal.** Backend mengikat `127.0.0.1`, bukan `0.0.0.0`.
2. **Autentikasi wajib.** Token acak minimal 24 byte. Tanpa token, koneksi ditolak.
3. **Cek origin.** Hanya origin dev server yang diizinkan.
4. **Tanpa shell saat menjalankan perintah.** Selalu bentuk `argv` sebagai daftar, jangan menyusun string perintah.
5. **Validasi masukan.** Tipe pesan, panjang data, nilai `cols`/`rows`.
6. **Jangan menjalankan kode yang tidak dipercaya.** Ini bukan fitur Aksara; ini di luar lingkup.
7. **Desktop: renderer tanpa Node.** Di Electron, `nodeIntegration` mati, `contextIsolation` dan sandbox menyala, dan preload hanya membuka fungsi berkas yang dibutuhkan. Proses utama menolak jalur di luar folder atau berkas yang pernah dipilih pengguna. Daftar izin disimpan di `userData/izin.json` agar tab yang dipulihkan tetap bisa disimpan.
8. **Plugin bukan kotak pasir.** Plugin berjalan di halaman yang sama dan bisa membaca semua data editor. Dialog pemasangan wajib menampilkan peringatan. Sumber plugin disimpan di `localStorage` dan dijalankan lagi otomatis saat halaman dibuka, jadi pengguna harus bisa menghapusnya dengan jelas.
9. **Pratinjau memakai sandbox kosong.** iframe tidak mendapat `allow-scripts` maupun `allow-same-origin`. Dokumen yang dipratinjau tidak boleh bisa mengakses `localStorage`, DOM induk, atau API desktop.
10. **Formatter berjalan lokal.** Prettier dimuat dari bundel aplikasi; isi berkas tidak dikirim ke server mana pun.

### 8.2 Jika suatu saat ingin mengeksekusi kode orang lain

Jangan pakai Docker biasa tanpa batas. Yang dibutuhkan:

- Batas CPU, memori, waktu, dan jumlah proses
- Tanpa akses jaringan
- Sistem berkas hanya-baca, dengan folder kerja sementara
- Pengguna sistem tanpa hak istimewa
- Batas ukuran keluaran
- Antrean dan pembatasan laju

Itu proyek tersendiri, bukan tambahan kecil. Selama belum ada, jangan buka Aksara untuk publik.

### 8.3 Data sensitif

- API key untuk asisten AI (Level 6) disimpan di backend, tidak pernah dikirim ke frontend.
- Token terminal tidak ditulis ke `localStorage`.
- Berkas pengguna tidak dikirim ke mana pun kecuali backend lokal yang sudah dipilih.

---

## 9. Roadmap

Kerjakan berurutan. Pindah level hanya jika "Selesai jika" terpenuhi.

### Level 1: Editor dasar

Kode lengkapnya ada di bagian 5.

- [x] Editor CodeMirror tampil dengan nomor baris
- [x] Penyorotan sintaks banyak bahasa
- [x] Deteksi bahasa otomatis dan pemilihan manual
- [x] Status bar: berkas, bahasa, posisi kursor
- [x] Tema gelap dan terang tampil benar
- [x] Undo/redo — diuji otomatis per tab. Cari-ganti bawaan `basicSetup` belum dicoba manual
- [ ] Buka berkas dan unduh salinan — membuka diuji otomatis; unduhan asli belum dicoba manual
- [x] Tanda "belum disimpan" dan peringatan perubahan — diuji otomatis saat menutup tab; `beforeunload` belum
- [x] Pilihan tema tersimpan setelah muat ulang — diuji otomatis

**Selesai jika:** berkas `.js`, `.py`, `.cpp`, dan `.html` terbuka dengan warna yang benar di kedua tema. Checklist lengkap di bagian 10.

### Level 2: Kelola proyek

Kode lengkapnya ada di bagian 5.10–5.14. Diuji otomatis; rincian di bagian 10.3.

- [x] Banyak tab, satu `EditorState` per berkas
- [x] Tanda berkas belum disimpan per tab
- [x] File explorer: buka folder, buat, ubah nama, hapus
- [x] Simpan langsung ke berkas asli (File System Access API; Chromium saja)
- [x] Pemulihan sesi setelah halaman dimuat ulang
- [x] Cari di seluruh proyek

**Selesai jika:** satu folder proyek bisa diedit tanpa kehilangan perubahan. Terpenuhi di uji otomatis dengan folder tiruan; uji manual di Chromium asli masih dicatat di bagian 10.4.

Catatan: `extensions` sudah dipindah ke dalam `buatEditor`, jadi tiap `EditorView` punya daftar sendiri. Lihat 5.4.

### Level 3: Kenyamanan

Kode di bagian 5.19–5.31, penjelasan plugin di bagian 6, verifikasi di 10.5.

- [x] Command palette (Ctrl+Shift+P)
- [x] Halaman pengaturan: font, ukuran tab, word wrap
- [x] Tema kustom: buat, terapkan, dan simpan dari dialog Tema
- [x] Shortcut yang bisa diubah lewat Pengaturan, dengan validasi dan reset
- [x] Plugin dengan pemuat di bagian 6, tersimpan dan dimuat otomatis
- [ ] Split view — belum dibuat
- [x] Format kode dengan Prettier: JavaScript/TypeScript, CSS/SCSS/LESS, HTML/Vue, JSON, Markdown, YAML. Ruff dan clang-format belum
- [x] Pratinjau HTML dan Markdown di iframe ber-`sandbox`

**Selesai jika:** plugin contoh bisa dipasang dan berjalan, dan format bekerja untuk satu bahasa. **Terpenuhi:** plugin contoh berjalan di browser dan desktop, dan format JavaScript diuji otomatis.

Satu butir sengaja tidak dicentang: **split view**. Fitur itu belum ada di kode, jadi tidak boleh dihitung selesai.

### Level 4: Kecerdasan kode (LSP)

- [ ] Registry bahasa di `server/languages/`
- [ ] Jembatan WebSocket dari frontend ke language server
- [ ] `@codemirror/lsp-client` di frontend
- [ ] Pelengkapan otomatis, hover, penanda error
- [ ] Lompat ke definisi, cari referensi, ubah nama simbol

**Selesai jika:** semua di atas berjalan untuk **satu** bahasa. Baru tambahkan bahasa kedua.

Sebelum level ini: putuskan Node.js atau Tauri (bagian 2.3), dan evaluasi TypeScript (bagian 2.1).

### Level 5: Menjalankan kode dan Git

- [ ] Terminal: `@xterm/xterm` + `node-pty` (bagian 7)
- [ ] Runner dengan registry `build`/`run` (bagian 3.4)
- [ ] Pesan jelas jika program pendukung belum terpasang
- [ ] Git: status, diff (`@codemirror/merge`), commit, branch

**Selesai jika:** satu bahasa bisa dijalankan dari tombol Run dan keluarannya tampil.

### Level 6: Lanjutan

- [ ] Debugger (Debug Adapter Protocol, misalnya `debugpy`)
- [ ] Sistem plugin berizin (iframe terpisah + pesan terstruktur)
- [ ] Kolaborasi real-time (`yjs` + `y-codemirror.next`)
- [ ] Asisten AI, API key di backend
- [x] Aplikasi desktop Linux (Electron + AppImage). Windows dan macOS belum dibangun

**Selesai jika:** satu bahasa bisa di-debug dengan breakpoint, atau plugin berjalan tanpa akses penuh ke halaman.

### Kualitas, berjalan di semua level

- [x] Commit kecil dan teratur
- [x] Unit test (Vitest) untuk fungsi murni
- [x] Uji browser (Playwright) untuk alur utama
- [ ] Uji berkas besar
- [ ] Bisa dipakai penuh lewat keyboard
- [ ] README dan CHANGELOG diperbarui
- [ ] Lisensi ditetapkan sebelum publikasi

---

## 10. Verifikasi Level 1 sampai Level 3

Diuji pertama pada 13 Desember 2026 dan diuji ulang pada 16 Desember 2026. Lingkungan: Node v22.23.4, npm 10.9.9, Vite 8.4.2, Chromium headless 160 lewat Playwright, Firefox 162 (headless) untuk pemeriksaan awal Level 1.

### 10.1 Level 1 — sudah terverifikasi

| Yang diuji | Cara | Hasil |
|---|---|---|
| Instalasi dan build | `npm install`, `npm run build` | Berhasil, 0 kerentanan |
| Halaman tampil | Firefox headless, tangkapan layar | Header, editor, dan status bar muncul |
| Penyorotan Python | Berkas contoh `.py` | Keyword, string, angka, komentar berwarna benar |
| Penyorotan JavaScript | Berkas contoh `.js` | Benar |
| Penyorotan C++ | Berkas contoh `.cpp` | Benar |
| Penyorotan HTML | Berkas contoh `.html` | Tag dan atribut berwarna benar |
| Deteksi bahasa | 13 nama berkas lewat `matchFilename` | Sesuai tabel di 5.6 |
| Isi dropdown bahasa | Dihitung di halaman | 143 pilihan |
| Tema gelap | `data-theme="gelap"` + `dark: true` | Editor, gutter, dan status sesuai |
| Tema terang | Preferensi sistem `light` | Editor, gutter, dan status sesuai |
| Status bar | Elemen `#status` | `untitled.txt · Teks biasa · 1:1` |

### 10.2 Level 1 — belum terverifikasi manual

Centang ini tidak boleh dianggap lulus sebelum dicoba:

- [ ] Ctrl+F membuka panel cari, Ctrl+H mengganti teks
- [ ] Ctrl+Z dan Ctrl+Y bekerja setelah mengetik di browser sungguhan (undo per tab sudah diuji otomatis)
- [ ] Ctrl+S mengunduh berkas dengan nama yang sama di browser tanpa File System Access API
- [ ] Escape lalu Tab memindahkan fokus keluar editor
- [ ] Berkas 1 MB terbuka tanpa terasa macet
- [ ] `npm run preview` menampilkan hasil yang sama dengan `npm run dev`

### 10.3 Level 2 — sudah terverifikasi otomatis

| Yang diuji | Alat | Hasil |
|---|---|---|
| Build produksi | `npm run build` | Berhasil |
| Model tab: id unik, kotor/bersih, nama unik, pemulihan data | Vitest, 11 test | Lulus |
| Pencarian: huruf besar-kecil, banyak kecocokan per baris, regex, batas hasil, cuplikan, filter ekstensi | Vitest, 9 test | Lulus |
| Tab ganda, undo per tab, tanda kotor, konfirmasi tutup tab | Playwright | Lulus |
| Pemulihan isi tab setelah muat ulang | Playwright | Lulus |
| Pemilihan bahasa manual bertahan setelah muat ulang | Playwright | Lulus |
| Buka banyak berkas sekaligus | Playwright | Lulus |
| Pohon folder, buka berkas dari pohon, simpan langsung ke handle | Playwright, folder tiruan | Lulus |
| Cari di proyek dan lompat ke baris hasil | Playwright, folder tiruan | Lulus |
| Berkas baru dan ubah nama yang ikut memperbarui tab | Playwright, folder tiruan | Lulus |

Pada Level 2, totalnya 20 unit test dan 15 uji browser.

Uji Playwright memakai `showDirectoryPicker` dan handle tiruan dengan `queryPermission`, `requestPermission`, `getFile`, dan `createWritable`. Dialog izin asli tidak bisa diotomatiskan.

### 10.4 Level 2 — belum terverifikasi manual

- [ ] Dialog izin folder muncul dan folder terbuka di Chromium asli
- [ ] Izin folder bertahan setelah halaman dimuat ulang, atau bisa diminta ulang
- [ ] Simpan langsung benar-benar menulis ke berkas asli di disk
- [ ] Ubah nama dan hapus berkas di disk asli
- [ ] Ubah nama folder memberi pesan jelas bahwa belum didukung
- [ ] Simpan sebagai untuk tab baru dan berkas dari tombol Buka
- [ ] Firefox: tombol Buka folder nonaktif dan Ctrl+S mengunduh salinan
- [ ] Folder dengan lebih dari 200 berkas dan berkas di atas 1 MB tidak membuat pencarian macet
- [ ] Peringatan `beforeunload` saat halaman ditutup dengan tab kotor

### 10.5 Level 3 — sudah terverifikasi otomatis

| Yang diuji | Alat | Hasil |
|---|---|---|
| Command palette dari keyboard, pencarian, Enter menjalankan perintah | Playwright | Lulus |
| Pengaturan font 18 px, lebar tab 4, word wrap, bertahan setelah reload | Playwright | Lulus |
| Format JavaScript dengan Prettier dan penanda tab kotor | Playwright | Lulus |
| Format Python ditolak dengan pesan yang jelas | Playwright | Lulus |
| Plugin contoh dipasang, dua perintah terdaftar, Huruf Besar mengubah pilihan | Playwright | Lulus |
| Pratinjau Markdown di iframe `sandbox=""`, heading dan tebal benar | Playwright | Lulus |
| Pintasan diubah lewat Pengaturan, bertahan setelah reload, pintasan lama tidak lagi aktif | Playwright | Lulus |
| Tema kustom dibuat, warna `--bg` berubah, mode gelap terdeteksi, bertahan setelah reload | Playwright | Lulus |
| Plugin tersimpan dimuat otomatis setelah reload, perintahnya jalan, lalu bisa dihapus | Playwright | Lulus |
| Pemetaan parser, normalisasi pengaturan, normalisasi/pencocokan pintasan, filter perintah, jenis pratinjau | Vitest, 45 test | Lulus |

Total setelah Level 3: **45 unit test** dan **24 uji browser**.

### 10.6 Level 3 — belum terverifikasi manual

- [ ] Navigasi palette dengan mouse dan gulir saat daftar perintah panjang
- [ ] Format TypeScript, CSS, LESS, HTML, Vue, JSON, Markdown, dan YAML dengan berkas nyata
- [ ] Format berkas besar (di atas 500 KB) terasa wajar
- [ ] Tema kustom dengan warna terang dan warna penyorotan sintaks yang berbeda terlihat benar di sesi grafis sungguhan
- [ ] Plugin tersimpan dimuat ulang di jendela browser yang benar-benar ditutup, bukan hanya reload halaman
- [ ] Pesan galat saat CSP memblokir impor `blob:`
- [ ] Tampilan pratinjau gelap dan terang di sesi grafis sungguhan
- [ ] Pratinjau HTML yang berisi `<script>` benar-benar tidak menjalankan skrip
- [ ] Ctrl+, Shift+Alt+F, dan Ctrl+Shift+9 hasil ubahan di keyboard serta browser sungguhan
- [ ] Tidak ada benturan pintasan di Firefox

### 10.7 Verifikasi paket desktop

| Yang diuji | Cara | Hasil |
|---|---|---|
| Build AppImage | `npm run dist` | `rilis/Aksara-0.3.0-x86_64.AppImage` (121 MB) |
| Jendela memuat | AppImage + `--smoke` headless | Judul Aksara, tab, status terisi |
| Preload | `--smoke` | `window.aksaraDesktop` ada, versi 0.3.0 |
| IPC berkas | Tulis, baca, ubah nama, daftar, hapus di folder sementara | Isi dan hasil sesuai |
| Command palette | `--smoke` | Perintah Tab baru berjalan |
| Format Prettier | `--smoke` | `const x={a:1,b:2};` menjadi `const x = { a: 1, b: 2 };` |
| Plugin dari `blob:` | `--smoke` | Plugin uji terpasang, perintahnya berjalan |
| Pratinjau Markdown | `--smoke` | `marked` dimuat, iframe ber-sandbox berisi `<h1>` |
| Pengaturan | `--smoke` | Font 18 px, tab 4, word wrap tersimpan |
| Aset `app://` + chunk dinamis | AppImage dijalankan | CSS, JS, chunk Prettier, dan marked termuat |
| AppImage langsung | `--appimage-extract-and-run --smoke` | Smoke Level 3 lulus dari paket, versi 0.3.0 |
| Checksum | `sha256sum rilis/Aksara-0.3.0-x86_64.AppImage` | `f211457d2ac9cb673dcac5105b5c4838cb69622d0effaebf198ee88628b26626` |

Mode `--smoke` memakai folder `userData` sementara agar tidak mengubah sesi dan pengaturan pengguna sungguhan.

Belum diuji: membuka jendela pada sesi grafis sungguhan, dialog folder dan simpan native, serta paket Windows dan macOS.

### 10.8 Catatan

- `Makefile` dan `.gitignore` tampil sebagai teks biasa karena tidak punya mode di `@codemirror/language-data`.
- Test otomatis dijalankan dengan `npm test` (Vitest) dan `npm run test:e2e` (Playwright). Playwright memakai port 5199 agar tidak bentrok dengan dev server.
- Matriks uji browser baru Chromium headless. Firefox dan Safari belum masuk uji otomatis.
- Uji plugin memakai `extensions/contoh-plugin.js` yang sama dengan contoh pengguna, termasuk pemuatan otomatis setelah reload dan penghapusan perintah.
- Uji pratinjau memeriksa isi iframe lewat `frameLocator`, termasuk heading dan teks tebal.
- Uji pintasan memakai kombinasi `Ctrl+Shift+9` agar tidak bentrok dengan pintasan bawaan. `tests/unit/shortcut.test.js` memeriksa normalisasi, penolakan satu huruf tanpa modifier, dan pencocokan modifier secara persis.
- Uji tema kustom memeriksa `localStorage`, nilai `--bg`, dan atribut `data-mode` sebelum dan sesudah reload.
- Bukti tangkapan layar disimpan di `/tmp/opencode/` selama sesi; hasilnya tidak ikut masuk repositori.

---

## 11. Glosarium

Istilah dipakai konsisten di semua dokumen.

| Istilah | Arti | Jangan disebut |
|---|---|---|
| **Aksara** | Nama aplikasi ini | — |
| **Penyorotan sintaks** | Pewarnaan teks kode berdasarkan jenis token | "warna sintaks", "highlight" |
| **Ekstensi berkas** | Akhiran nama berkas, misalnya `.py` | "ekstensi" saja |
| **Plugin** | Kode pihak ketiga yang dipasang pengguna dan berjalan di halaman | "ekstensi", "addon" |
| **LSP** | Language Server Protocol, protokol komunikasi editor dengan language server | "LSP" untuk menyebut programnya |
| **Language server** | Program yang menyediakan pelengkapan otomatis, hover, dan diagnostik | "server LSP", "LS" |
| **Pelengkapan otomatis** | Saran kode saat mengetik | "autocomplete" di teks Indonesia |
| **Formatter** | Program yang merapikan format kode | — |
| **Runner** | Bagian backend yang menjalankan kode pengguna | "runner" untuk tombolnya |
| **Registry bahasa** | Kumpulan data per bahasa: ekstensi, perintah, label | — |
| **Command palette** | Kotak pencarian perintah yang dibuka dengan Ctrl+Shift+P | "palet perintah", "quick open" |
| **Registry perintah** | Daftar perintah `{ id, label, jalan }` yang dipakai palette, tombol, dan plugin | — |
| **Compartment** | Mekanisme CodeMirror untuk mengganti sebagian konfigurasi tanpa membuat ulang state | — |
| **Prettier** | Formatter JavaScript yang berjalan di browser lewat bundel standalone | "plugin format" |
| **Sandbox** | Atribut iframe yang memblokir skrip dan origin yang sama | "iframe aman" |
| **Tema** | Kumpulan warna untuk editor | "custom style", "skin" |
| **Status bar** | Bilah informasi di bawah atau atas editor | — |

---

## 12. Referensi

Alat dan protokol:

- CodeMirror 6 — <https://codemirror.net>
- `@codemirror/language-data` — <https://github.com/codemirror/language-data>
- `@codemirror/lsp-client` — <https://github.com/codemirror/lsp-client>
- Prettier — <https://prettier.io/docs/browser>
- `marked` — <https://marked.js.org>
- Electron — <https://www.electronjs.org>
- Vite — <https://vite.dev>
- Language Server Protocol — <https://microsoft.github.io/language-server-protocol/>
- Debug Adapter Protocol — <https://microsoft.github.io/debug-adapter-protocol/>
- xterm.js — <https://xtermjs.org>
- `node-pty` — <https://github.com/microsoft/node-pty>
- `ws` — <https://github.com/websockets/ws>
- Yjs — <https://docs.yjs.dev>
- Tauri — <https://tauri.app>

Language server yang dipakai di gelombang bahasa:

- Pyright — <https://github.com/microsoft/pyright>
- typescript-language-server — <https://github.com/typescript-language-server/typescript-language-server>
- vscode-langservers-extracted — <https://github.com/hrsh7th/vscode-langservers-extracted>
- clangd — <https://clangd.llvm.org>
- gopls — <https://pkg.go.dev/golang.org/x/tools/gopls>
- rust-analyzer — <https://rust-analyzer.github.io>
- Eclipse JDT LS — <https://github.com/eclipse-jdtls/eclipse.jdt.ls>
- bash-language-server — <https://github.com/bash-lsp/bash-language-server>
- lua-language-server — <https://github.com/LuaLS/lua-language-server>
