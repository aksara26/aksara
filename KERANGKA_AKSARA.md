# Aksara: kerangka teknis

Dokumen ini adalah **dasar pembangunan** Aksara: keputusan teknis, sistem bahasa, struktur folder, dan kode yang diperlukan.

Untuk penjelasan aplikasi dan cara memakainya, buka [README.md](./README.md). Dokumen ini untuk saat menulis kode.

> **Status:** Level 1 dan Level 2 **sudah ditulis, dijalankan, dan diuji otomatis**, termasuk paket desktop Linux (Electron, AppImage). Bagian 5 berisi salinan berkas asli sampai Level 2 dan jembatan desktop. Kode plugin (bagian 6) dan terminal (bagian 7) masih rancangan dan belum diuji.

Isi: [1. Ringkasan](#1-ringkasan) · [2. Keputusan arsitektur](#2-keputusan-arsitektur) · [3. Sistem bahasa](#3-sistem-bahasa) · [4. Struktur folder](#4-struktur-folder) · [5. Kode Level 1 dan Level 2](#5-kode-level-1-dan-level-2) · [6. Plugin](#6-plugin) · [7. Terminal](#7-terminal) · [8. Keamanan](#8-keamanan) · [9. Roadmap](#9-roadmap) · [10. Verifikasi Level 1 dan Level 2](#10-verifikasi-level-1-dan-level-2) · [11. Glosarium](#11-glosarium) · [12. Referensi](#12-referensi)

---

## 1. Ringkasan

Aksara adalah editor kode berbasis web. Bagian intinya:

| Bagian | Teknologi | Mulai dipakai |
|---|---|---|
| Editor | CodeMirror 6 | Level 1 |
| Build dan dev server | Vite | Level 1 |
| Penyorotan sintaks | `@codemirror/language-data` | Level 1 |
| Tab, sesi, dan penjelajah folder | CodeMirror `EditorState`, IndexedDB, File System Access API | Level 2 |
| Jembatan LSP | Node.js + WebSocket | Level 4 |
| Terminal | xterm.js + node-pty | Level 5 |
| Aplikasi desktop | Tauri atau Electron | Level 6 |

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

Plugin adalah satu file `.js` yang dipasang pengguna lewat tombol, lalu dijalankan di halaman yang sama dengan editor.

- **Tanpa kotak pasir.** Plugin punya akses penuh ke halaman, termasuk data editor.
- **Hanya untuk kode sendiri.** Dokumen wajib memperingatkan ini, dan README sudah melakukannya.
- **Hilang saat halaman dimuat ulang.** Penyimpanan plugin tetap belum dirancang.

Alternatif yang lebih aman (iframe terpisah + pesan terstruktur) sengaja ditunda ke Level 6 bersama "sistem plugin dengan izin terbatas".

### 2.5 Penyimpanan

| Level | Cara |
|---|---|
| 1 | Unduh salinan lewat Blob. Tidak menyentuh file asli. |
| 2 | File System Access API (`showSaveFilePicker`, handle folder), hanya Chromium, butuh secure context. Sesi tab disimpan di IndexedDB. Firefox dan Safari tetap mengunduh salinan |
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

### 3.2 Aturan penambahan bahasa

1. **Lapis 1 tidak diedit per bahasa.** `@codemirror/language-data` sudah memetakan ekstensi file ke mode penyorotan. Menambah bahasa berarti memastikan ekstensinya dikenali, bukan menulis kode baru.
2. **Lapis 2–4 satu bahasa dulu sampai selesai**, memenuhi daftar di bagian 3.5, baru bahasa kedua.
3. **Frontend tidak menyimpan perintah.** Frontend hanya perlu tahu nama tampilan bahasa. Perintah LSP, formatter, dan runner hidup di `server/`.
4. **Perintah dijalankan sebagai daftar argumen, tanpa shell.** Nama file diisi sebagai satu argumen utuh, sehingga nama file aneh tidak bisa menyisipkan perintah lain.
5. **Pemuatan bahasa bersifat lazy.** `desc.load()` memuat paket bahasa saat file dibuka. Jangan mengimpor semua bahasa di awal.
6. **Deteksi otomatis selalu bisa ditimpa manual.** Nama file tidak selalu cukup: berkas tanpa ekstensi, ekstensi ambigu, atau kode yang ditempel ke editor kosong. Dropdown bahasa menyelesaikannya tanpa mengubah deteksi otomatis.

### 3.3 Pembagian tanggung jawab

```
Frontend (src/languages/)
  nama file  ->  LanguageDescription  ->  dukungan penyorotan
  hanya itu. Tidak ada daftar perintah.

Backend (server/languages/)
  id bahasa  ->  { lsp, format, build, run }
  menjalankan proses, menangani stdout/stderr, mengirim hasil
```

Frontend **tidak** mengirim perintah apa pun ke backend. Yang dikirim hanya id bahasa dan isi file. Backend memutuskan perintahnya sendiri. Ini mencegah halaman web menyuruh server menjalankan apa saja.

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

```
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
│   ├── ui/
│   │   └── dialog.js     # dialog teks pengganti window.prompt
│   └── themes/
│       └── aksara.js     # tema gelap dan terang
├── tests/
│   ├── unit/
│   │   ├── model.test.js
│   │   └── cari.test.js
│   └── e2e/
│       ├── editor.spec.js
│       └── folder.spec.js
├── dist/                 # hasil build web, tidak disimpan di git
└── rilis/                # paket AppImage, tidak disimpan di git
```

### 4.2 Target Level 1 (sudah tercapai)

```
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

```
editorcode/
├── src/
│   ├── main.js
│   ├── editor/       # setup editor (Level 1)
│   ├── languages/    # deteksi bahasa (Level 1), registry tampilan (Level 3)
│   ├── files/        # buka, unduh (Level 1), tab dan explorer (Level 2)
│   ├── terminal/     # tampilan xterm.js (Level 5)
│   ├── plugins/      # pemuat plugin (Level 3)
│   ├── platform/     # jembatan desktop (Level 2)
│   ├── ui/           # dialog (Level 2)
│   ├── themes/       # tema (Level 1)
│   └── lsp/          # klien LSP (Level 4)
├── desktop/          # Electron: proses utama dan preload (Level 2)
├── extensions/       # plugin buatan pengguna (Level 3)
└── server/
    ├── languages/    # registry perintah per bahasa (Level 4)
    ├── lsp.js        # jembatan WebSocket ke language server (Level 4)
    └── terminal.js   # node-pty (Level 5)
```

Folder dibuat saat isinya mulai ditulis, bukan sebelumnya.

---

## 5. Kode Level 1 dan Level 2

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
| Tanpa test otomatis | Vitest 20 unit test + Playwright 15 uji browser | Perubahan tidak merusak alur yang sudah jalan |

Pola Level 2, sebelum masuk ke kode:

- **Satu `EditorView`, satu `EditorState` per tab.** View adalah wadah yang tampil di halaman; state menyimpan dokumen, riwayat undo, dan pilihan. Saat pindah tab, `view.setState()` menukar state. Karena itu `extensions` harus dibuat di dalam `buatEditor`, bukan di tingkat modul.
- **Sesi adalah data biasa.** Setiap tab disimpan sebagai `{ nama, teks, teksTersimpan, bahasaNama, jalur, handle }`. IndexedDB menampungnya, dengan debounce 400 ms saat mengetik dan simpan langsung setelah aksi penting.
- **Simpan memakai handle.** Handle berkas (atau folder) adalah pegangan ke lokasi asli. Browser bisa mencabut izinnya kapan saja, jadi setiap simpan memeriksa `queryPermission` dan meminta ulang bila perlu.
- **Pencarian menggabungkan dua sumber.** Tab yang terbuka dibaca dari memori; sisanya dibaca dari folder di disk. Hasil dideduplikasi lewat `jalur`.
- **Desktop memakai jembatan IPC.** Electron tidak menyediakan File System Access API. Di sana, `src/platform/desktop.js` membaca `window.aksaraDesktop` (dipasang preload) dan memakai handle berupa data biasa `{ __aksara, jalur }` yang bisa disimpan di IndexedDB.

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
      <button id="theme" type="button">Tema</button>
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
```

### 5.3 `src/themes/aksara.js`

```js
import { EditorView } from "@codemirror/view";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags as t } from "@lezer/highlight";

// Warna diambil dari variabel CSS di styles.css.
const kerangka = {
  "&": {
    height: "100%",
    backgroundColor: "var(--editor-bg)",
    color: "var(--editor-fg)",
  },
  "&.cm-focused": { outline: "none" },
  ".cm-content": {
    fontFamily: "var(--font-editor)",
    fontSize: "var(--ukuran-font)",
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

const tampilanGelap = EditorView.theme(kerangka, { dark: true });
const tampilanTerang = EditorView.theme(kerangka, { dark: false });

const warnaGelap = HighlightStyle.define([
  { tag: t.keyword, color: "#c084fc" },
  { tag: t.string, color: "#86efac" },
  { tag: t.number, color: "#fdba74" },
  { tag: t.bool, color: "#fdba74" },
  { tag: t.comment, color: "#64748b", fontStyle: "italic" },
  { tag: t.function(t.variableName), color: "#7dd3fc" },
  { tag: t.definition(t.variableName), color: "#e2e8f0" },
  { tag: t.typeName, color: "#5eead4" },
  { tag: t.className, color: "#5eead4" },
  { tag: t.propertyName, color: "#93c5fd" },
  { tag: t.tagName, color: "#fca5a5" },
  { tag: t.attributeName, color: "#fdba74" },
  { tag: t.operator, color: "#94a3b8" },
  { tag: t.invalid, color: "#f87171" },
]);

const warnaTerang = HighlightStyle.define([
  { tag: t.keyword, color: "#7c3aed" },
  { tag: t.string, color: "#15803d" },
  { tag: t.number, color: "#c2410c" },
  { tag: t.bool, color: "#c2410c" },
  { tag: t.comment, color: "#94a3b8", fontStyle: "italic" },
  { tag: t.function(t.variableName), color: "#0369a1" },
  { tag: t.definition(t.variableName), color: "#1e293b" },
  { tag: t.typeName, color: "#0f766e" },
  { tag: t.className, color: "#0f766e" },
  { tag: t.propertyName, color: "#1d4ed8" },
  { tag: t.tagName, color: "#b91c1c" },
  { tag: t.attributeName, color: "#c2410c" },
  { tag: t.operator, color: "#475569" },
  { tag: t.invalid, color: "#dc2626" },
]);

export const temaAksara = {
  gelap: [tampilanGelap, syntaxHighlighting(warnaGelap)],
  terang: [tampilanTerang, syntaxHighlighting(warnaTerang)],
};
```

Catatan: nama tema (`gelap`, `terang`) dipakai sebagai kunci objek dan juga menjadi nilai atribut `data-theme` di `<html>`. Jaga keduanya tetap sama.

### 5.4 `src/editor/setup.js`

```js
import { basicSetup } from "codemirror";
import { Compartment, EditorState } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { indentWithTab } from "@codemirror/commands";
import { temaAksara } from "../themes/aksara.js";

// Satu EditorView dipakai untuk semua tab. Setiap tab menyimpan EditorState
// sendiri, sehingga riwayat undo terpisah. Compartment dipakai agar bahasa dan
// tema bisa diganti tanpa membuat ulang state.
export function buatEditor({ parent, tema, onSave, onUpdate }) {
  const compartBahasa = new Compartment();
  const compartTema = new Compartment();

  const extensions = [
    basicSetup,
    compartTema.of(temaAksara[tema]),
    compartBahasa.of([]),
    keymap.of([
      indentWithTab,
      {
        key: "Mod-s",
        preventDefault: true,
        run: () => (onSave ? onSave() : false),
      },
    ]),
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
      view.dispatch({ effects: compartTema.reconfigure(temaAksara[namaTema]) });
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

const el = {
  status: document.querySelector("#status"),
  buka: document.querySelector("#open"),
  baru: document.querySelector("#baru"),
  simpan: document.querySelector("#save"),
  tema: document.querySelector("#theme"),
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
let temaAktif = bacaTemaAwal();
let nomorPermintaan = 0;
let timerSimpan = null;

document.documentElement.dataset.theme = temaAktif;
isiDaftarBahasa(el.bahasa);

const editor = buatEditor({
  parent: el.editor,
  tema: temaAktif,
  onSave: () => {
    void simpanTabAktif();
    return true;
  },
  onUpdate: saatBerubah,
});
const view = editor.view;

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
      // Tujuan simpan bebas (Save As), jadi jalur proyek tidak lagi berlaku.
      tab.jalur = null;
      if (handle.name && handle.name !== tab.nama) {
        tab.nama = handle.name;
        status.setBerkas(tab.nama);
        void terapkanBahasa(tab);
      }
    } else {
      unduhBerkas(teks, tab.nama);
    }

    tab.docTersimpan = view.state.doc;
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

function bacaTemaAwal() {
  const tersimpan = localStorage.getItem("aksara-tema");
  if (tersimpan === "gelap" || tersimpan === "terang") return tersimpan;
  return matchMedia("(prefers-color-scheme: light)").matches ? "terang" : "gelap";
}

el.tema.addEventListener("click", () => {
  temaAktif = temaAktif === "gelap" ? "terang" : "gelap";
  document.documentElement.dataset.theme = temaAktif;
  localStorage.setItem("aksara-tema", temaAktif);
  editor.pasangTema(temaAktif);
  const tab = tabAktif();
  if (tab) tab.state = view.state;
});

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

// ---------- mulai ----------

async function mulai() {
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

### 5.16 `desktop/main.js`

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

### 5.17 `desktop/preload.cjs`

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

### 5.18 `src/platform/desktop.js`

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

### 5.19 `src/ui/dialog.js`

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

### 5.20 Jebakan yang sudah ditangani

| Jebakan | Penanganan |
|---|---|
| Editor tidak bisa digulir, seluruh halaman ikut bergerak | `body` flex, `#editor` dengan `flex: 1` dan `min-height: 0`, `.cm-editor { height: 100% }` |
| Ctrl+S memunculkan dialog simpan browser | Binding `Mod-s` dengan `preventDefault: true` |
| Dua berkas dibuka cepat, status bahasa salah | Penghitung `nomorPermintaan` |
| Deteksi otomatis dan pilihan manual saling menimpa | Keduanya memakai penghitung `nomorPermintaan` yang sama |
| Memilih *Otomatis* tidak memicu event | Mengatur `select.value` lewat kode tidak memicu `change`; pemanggilan bahasa dilakukan eksplisit setelah membuka berkas |
| Paket bahasa gagal dimuat | `try/catch` → jatuh ke teks biasa tanpa mematikan editor |
| Unduhan gagal | `revokeObjectURL` ditunda 1 detik |
| Perubahan hilang tanpa peringatan | Penanda "belum disimpan", `confirm()` saat menutup tab kotor, `beforeunload` |
| Tema pucat saat mode terang | Dua `HighlightStyle` terpisah, bukan satu dengan `dark: false` |
| Tab tidak bisa keluar dari editor | `indentWithTab`; keluar dengan **Escape** lalu **Tab** |
| Berkas 5 MB terasa berat | Diketahui dan diterima di Level 1; optimasi di Level 3 |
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

---

## 6. Plugin

Dipakai mulai Level 3. Bentuk paling sederhana: satu file `.js` yang dipasang lewat tombol.

### 6.1 Kontrak plugin

```js
// extensions/huruf-besar.js
export default {
  nama: "Huruf Besar",
  activate(api) {
    api.addCommand("Huruf Besar", () => {
      const teks = api.getSelection();
      api.replaceSelection(teks.toUpperCase());
    });
  },
};
```

API yang disediakan: `getSelection()`, `replaceSelection(teks)`, `addCommand(label, jalankan)`, `getDoc()`, `insert(teks)`.

### 6.2 Pemuat

```js
// src/plugins/loader.js
export async function pasangPlugin(berkas, view, toolbar) {
  const teks = await berkas.text();
  const url = URL.createObjectURL(new Blob([teks], { type: "text/javascript" }));
  try {
    const plugin = (await import(/* @vite-ignore */ url)).default;
    if (!plugin || typeof plugin.activate !== "function") {
      throw new Error("Plugin harus mengekspor default { activate(api) }");
    }
    plugin.activate({
      getDoc: () => view.state.doc.toString(),
      getSelection() {
        const { from, to } = view.state.selection.main;
        return view.state.sliceDoc(from, to);
      },
      replaceSelection(teks) {
        view.dispatch(view.state.replaceSelection(teks));
      },
      insert(teks) {
        view.dispatch(view.state.replaceSelection(teks));
      },
      addCommand(label, jalankan) {
        const tombol = document.createElement("button");
        tombol.type = "button";
        tombol.textContent = label;
        tombol.addEventListener("click", jalankan);
        toolbar.append(tombol);
      },
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}
```

### 6.3 Batasan yang harus ditulis di UI

- Plugin **hilang** saat halaman dimuat ulang.
- Plugin **tidak bisa** memakai `import` paket npm (tidak ada resolusi modul di dalam blob).
- Plugin **punya akses penuh** ke halaman: DOM, `localStorage`, isi editor, dan jaringan.
- Beberapa konfigurasi CSP memblokir impor dari `blob:`. Jika terjadi, plugin tidak akan jalan, dan pesan galatnya harus ditampilkan ke pengguna.

**Peringatan yang wajib tampil di UI:** *"Pasang hanya plugin yang kamu tulis atau sudah kamu baca seluruhnya."*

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

- [ ] Command palette (Ctrl+Shift+P)
- [ ] Halaman pengaturan: font, ukuran tab, word wrap
- [ ] Plugin dengan pemuat di bagian 6
- [ ] Shortcut yang bisa diubah
- [ ] Split view
- [ ] Format kode: Prettier (JS/CSS/HTML), Ruff (Python), clang-format (C/C++)
- [ ] Pratinjau HTML dan Markdown di iframe ber-`sandbox`

**Selesai jika:** plugin contoh bisa dipasang dan berjalan, dan format bekerja untuk satu bahasa.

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

## 10. Verifikasi Level 1 dan Level 2

Diuji pada 13 Desember 2026. Lingkungan: Node v22.23.4, npm 10.9.9, Vite 8.4.2, Chromium headless 160 lewat Playwright, Firefox 162 (headless) untuk pemeriksaan awal Level 1.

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

Total: 20 unit test dan 15 uji browser.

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

### 10.5 Verifikasi paket desktop

| Yang diuji | Cara | Hasil |
|---|---|---|
| Build AppImage | `npm run dist` | `rilis/Aksara-0.2.0-x86_64.AppImage` (121 MB) |
| Jendela memuat | AppImage + `--smoke` headless | Judul Aksara, 1 tab, status `untitled.txt · Teks biasa · 1:1` |
| Preload | `--smoke` | `window.aksaraDesktop` ada, versi 0.2.0 |
| IPC berkas | Tulis, baca, ubah nama, daftar, hapus di folder sementara | Isi dan hasil sesuai |
| Aset `app://` | Halaman dimuat dari AppImage | CSS dan JS termuat |

Belum diuji: membuka jendela pada sesi grafis sungguhan, dialog folder dan simpan native, serta paket Windows dan macOS.

### 10.6 Catatan

- `Makefile` dan `.gitignore` tampil sebagai teks biasa karena tidak punya mode di `@codemirror/language-data`.
- Test otomatis dijalankan dengan `npm test` (Vitest) dan `npm run test:e2e` (Playwright). Playwright memakai port 5199 agar tidak bentrok dengan dev server.
- Matriks uji browser baru Chromium headless. Firefox dan Safari belum masuk uji otomatis.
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
| **Tema** | Kumpulan warna untuk editor | "custom style", "skin" |
| **Status bar** | Bilah informasi di bawah atau atas editor | — |

---

## 12. Referensi

Alat dan protokol:

- CodeMirror 6 — <https://codemirror.net>
- `@codemirror/language-data` — <https://github.com/codemirror/language-data>
- `@codemirror/lsp-client` — <https://github.com/codemirror/lsp-client>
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
