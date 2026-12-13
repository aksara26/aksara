# Aksara: kerangka teknis

Dokumen ini adalah **dasar pembangunan** Aksara: keputusan teknis, sistem bahasa, struktur folder, dan kode yang diperlukan.

Untuk penjelasan aplikasi dan cara memakainya, buka [README.md](./README.md). Dokumen ini untuk saat menulis kode.

> **Status:** Level 1 **sudah ditulis dan dijalankan**. Bagian 5 berisi salinan berkas asli di proyek. Kode plugin (bagian 6) dan terminal (bagian 7) masih rancangan dan belum diuji.

Isi: [1. Ringkasan](#1-ringkasan) · [2. Keputusan arsitektur](#2-keputusan-arsitektur) · [3. Sistem bahasa](#3-sistem-bahasa) · [4. Struktur folder](#4-struktur-folder) · [5. Kode Level 1](#5-kode-level-1) · [6. Plugin](#6-plugin) · [7. Terminal](#7-terminal) · [8. Keamanan](#8-keamanan) · [9. Roadmap](#9-roadmap) · [10. Verifikasi Level 1](#10-verifikasi-level-1) · [11. Glosarium](#11-glosarium) · [12. Referensi](#12-referensi)

---

## 1. Ringkasan

Aksara adalah editor kode berbasis web. Bagian intinya:

| Bagian | Teknologi | Mulai dipakai |
|---|---|---|
| Editor | CodeMirror 6 | Level 1 |
| Build dan dev server | Vite | Level 1 |
| Penyorotan sintaks | `@codemirror/language-data` | Level 1 |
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
| 2 | File System Access API (`showSaveFilePicker`), hanya Chromium, butuh secure context |
| 6 | Tauri: akses file langsung |

Karena Level 1 hanya mengunduh salinan, aplikasi **wajib** memberi tanda "belum disimpan" supaya pengguna tidak mengira file aslinya sudah berubah.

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
└── KERANGKA_AKSARA.md
```

### 4.2 Target Level 1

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
│   ├── themes/       # tema (Level 1)
│   └── lsp/          # klien LSP (Level 4)
├── extensions/       # plugin buatan pengguna (Level 3)
└── server/
    ├── languages/    # registry perintah per bahasa (Level 4)
    ├── lsp.js        # jembatan WebSocket ke language server (Level 4)
    └── terminal.js   # node-pty (Level 5)
```

Folder dibuat saat isinya mulai ditulis, bukan sebelumnya.

---

## 5. Kode Level 1

Bagian ini adalah salinan berkas asli yang **sudah dijalankan** di proyek. Anggap sebagai dokumentasi kode sekaligus rujukan saat mengubahnya.

Perbedaan dari rancangan awal, beserta alasannya:

| Rancangan awal | Yang dipakai sekarang | Alasan |
|---|---|---|
| `if (name !== fileName) return;` | Penghitung `nomorPermintaan` | Penjaga balapan yang andal |
| `desc.load()` tanpa penanganan | `try/catch` | Paket bahasa gagal dimuat tidak mematikan editor |
| Tema hanya gelap | Dua tema + `localStorage` | Level 1 meminta gelap dan terang |
| Warna di-hardcode | Variabel CSS | Satu sumber warna, mudah diubah |
| `revokeObjectURL` langsung | Ditunda 1 detik | Unduhan bisa gagal di sebagian browser |
| Tanpa petunjuk penyimpanan | Penanda "belum disimpan" | Level 1 hanya mengunduh salinan |
| Hanya deteksi otomatis | Deteksi otomatis + dropdown 143 bahasa | Nama berkas tidak selalu cukup |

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
        <input type="file" id="open" hidden />
      </label>
      <button id="save" type="button">Unduh</button>
      <button id="theme" type="button">Tema</button>
      <label class="pilihan">
        Bahasa
        <select id="bahasa" title="Pilih bahasa secara manual"></select>
      </label>
      <span id="status"></span>
    </header>
    <main id="editor"></main>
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

#editor {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.cm-editor {
  height: 100%;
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

const compartmentBahasa = new Compartment();
const compartmentTema = new Compartment();

// Diasumsikan satu editor per halaman. Jika nanti ada tab, array ini harus
// disimpan per EditorView, bukan di tingkat modul.
let extensions = [];

export function createEditor({ parent, tema, onSave, onUpdate }) {
  extensions = [
    basicSetup,
    compartmentTema.of(temaAksara[tema]),
    compartmentBahasa.of([]),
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

  return new EditorView({
    state: EditorState.create({ doc: "", extensions }),
    parent,
  });
}

// Mengganti dokumen sekaligus mengosongkan riwayat undo. Ini disengaja:
// membuka berkas baru bukan kelanjutan dari berkas sebelumnya.
export function gantiDokumen(view, teks) {
  view.setState(EditorState.create({ doc: teks, extensions }));
}

export function pasangBahasa(view, support) {
  view.dispatch({ effects: compartmentBahasa.reconfigure(support) });
}

export function pasangTema(view, namaTema) {
  view.dispatch({ effects: compartmentTema.reconfigure(temaAksara[namaTema]) });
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
import {
  createEditor,
  gantiDokumen,
  pasangBahasa,
  pasangTema,
} from "./editor/setup.js";
import { buatStatus } from "./editor/status.js";
import { muatBahasa } from "./languages/detect.js";
import { isiDaftarBahasa, muatPilihan } from "./languages/picker.js";
import { bacaBerkas, unduhBerkas } from "./files/io.js";

const status = buatStatus(document.querySelector("#status"));
const inputBuka = document.querySelector("#open");
const tombolSimpan = document.querySelector("#save");
const tombolTema = document.querySelector("#theme");
const pilihanBahasa = document.querySelector("#bahasa");

let namaBerkas = "untitled.txt";
let isiTersimpan = "";
let temaAktif = bacaTemaAwal();
let nomorPermintaan = 0;

document.documentElement.dataset.theme = temaAktif;
isiDaftarBahasa(pilihanBahasa);

let view = null;
view = createEditor({
  parent: document.querySelector("#editor"),
  tema: temaAktif,
  onSave: simpan,
  onUpdate(update) {
    if (update.docChanged) {
      status.setKotor(view.state.doc.toString() !== isiTersimpan);
    }
    if (update.docChanged || update.selectionSet) {
      const posisi = update.state.selection.main.head;
      const baris = update.state.doc.lineAt(posisi);
      status.setKursor(baris.number, posisi - baris.from + 1);
    }
  },
});

status.setBerkas(namaBerkas);
status.setKursor(1, 1);

function bacaTemaAwal() {
  const tersimpan = localStorage.getItem("aksara-tema");
  if (tersimpan === "gelap" || tersimpan === "terang") return tersimpan;
  return matchMedia("(prefers-color-scheme: light)").matches ? "terang" : "gelap";
}

function adaPerubahan() {
  return view.state.doc.toString() !== isiTersimpan;
}

function simpan() {
  const isi = view.state.doc.toString();
  unduhBerkas(isi, namaBerkas);
  isiTersimpan = isi;
  status.setKotor(false);
  return true;
}

tombolSimpan.addEventListener("click", simpan);

tombolTema.addEventListener("click", () => {
  temaAktif = temaAktif === "gelap" ? "terang" : "gelap";
  document.documentElement.dataset.theme = temaAktif;
  localStorage.setItem("aksara-tema", temaAktif);
  pasangTema(view, temaAktif);
});

inputBuka.addEventListener("change", async (e) => {
  const berkas = e.target.files?.[0];
  e.target.value = "";
  if (!berkas) return;

  if (adaPerubahan() && !confirm("Ada perubahan yang belum diunduh. Lanjut?")) {
    return;
  }

  const { nama, teks } = await bacaBerkas(berkas);
  namaBerkas = nama;
  isiTersimpan = teks;
  gantiDokumen(view, teks);
  status.setBerkas(nama);
  status.setKotor(false);
  pilihanBahasa.value = "";
  await terapkanBahasa(nama);
});

pilihanBahasa.addEventListener("change", async () => {
  const nama = pilihanBahasa.value;
  if (!nama) {
    await terapkanBahasa(namaBerkas);
    return;
  }

  const nomor = ++nomorPermintaan;
  const hasil = await muatPilihan(nama);
  if (nomor !== nomorPermintaan || !hasil) return;
  pasangBahasa(view, hasil.support);
  status.setBahasa(hasil.label);
});

window.addEventListener("beforeunload", (e) => {
  if (adaPerubahan()) {
    e.preventDefault();
    e.returnValue = ""; // masih dibutuhkan sebagian browser
  }
});

async function terapkanBahasa(nama) {
  const nomor = ++nomorPermintaan;
  const { support, label } = await muatBahasa(nama);
  if (nomor !== nomorPermintaan) return; // sudah ada permintaan yang lebih baru
  pasangBahasa(view, support);
  status.setBahasa(label);
}
```

### 5.10 Jebakan yang sudah ditangani

| Jebakan | Penanganan |
|---|---|
| Editor tidak bisa digulir, seluruh halaman ikut bergerak | `body` flex, `#editor` dengan `flex: 1` dan `min-height: 0`, `.cm-editor { height: 100% }` |
| Ctrl+S memunculkan dialog simpan browser | Binding `Mod-s` dengan `preventDefault: true` |
| Dua berkas dibuka cepat, status bahasa salah | Penghitung `nomorPermintaan` |
| Deteksi otomatis dan pilihan manual saling menimpa | Keduanya memakai penghitung `nomorPermintaan` yang sama |
| Memilih *Otomatis* tidak memicu event | Mengatur `select.value` lewat kode tidak memicu `change`; pemanggilan bahasa dilakukan eksplisit setelah membuka berkas |
| Paket bahasa gagal dimuat | `try/catch` → jatuh ke teks biasa tanpa mematikan editor |
| Unduhan gagal | `revokeObjectURL` ditunda 1 detik |
| Perubahan hilang tanpa peringatan | Penanda "belum disimpan", `confirm()` saat membuka berkas, `beforeunload` |
| Tema pucat saat mode terang | Dua `HighlightStyle` terpisah, bukan satu dengan `dark: false` |
| Tab tidak bisa keluar dari editor | `indentWithTab`; keluar dengan **Escape** lalu **Tab** |
| Berkas 5 MB terasa berat | Diketahui dan diterima di Level 1; optimasi di Level 3 |
| `extensions` di tingkat modul | Aman selama satu editor per halaman; harus dipindah per-`EditorView` saat tab ditambahkan di Level 2 |
| Dropdown terlalu lebar | `max-width` pada `select`, teks pilihan dipendekkan |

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
- [ ] Undo/redo dan cari-ganti — disediakan `basicSetup`, belum dicoba manual
- [ ] Buka berkas dan unduh salinan — belum dicoba manual
- [ ] Tanda "belum disimpan" dan peringatan perubahan — belum dicoba manual
- [ ] Pilihan tema tersimpan setelah muat ulang — belum dicoba manual

**Selesai jika:** berkas `.js`, `.py`, `.cpp`, dan `.html` terbuka dengan warna yang benar di kedua tema. Checklist lengkap di bagian 10.

### Level 2: Kelola proyek

- [ ] Banyak tab, satu `EditorState` per berkas
- [ ] Tanda berkas belum disimpan per tab
- [ ] File explorer: buka folder, buat, ubah nama, hapus
- [ ] Simpan langsung ke berkas asli (File System Access API; Chromium saja)
- [ ] Pemulihan setelah tab tertutup
- [ ] Cari di seluruh proyek

**Selesai jika:** satu folder proyek bisa diedit tanpa kehilangan perubahan.

Catatan: sebelum menambah tab, `extensions` di `setup.js` harus dipindah dari tingkat modul ke per-`EditorView`. Lihat komentar di 5.4.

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
- [ ] Aplikasi desktop (Tauri atau Electron)

**Selesai jika:** satu bahasa bisa di-debug dengan breakpoint, atau plugin berjalan tanpa akses penuh ke halaman.

### Kualitas, berjalan di semua level

- [ ] Commit kecil dan teratur
- [ ] Unit test (Vitest) untuk fungsi murni
- [ ] Uji browser (Playwright) untuk alur utama
- [ ] Uji berkas besar
- [ ] Bisa dipakai penuh lewat keyboard
- [ ] README dan CHANGELOG diperbarui
- [ ] Lisensi ditetapkan sebelum publikasi

---

## 10. Verifikasi Level 1

Diuji pada 13 Desember 2026 dengan Firefox 162 (headless), Node v22.23.4, Vite 8.4.2.

### Sudah terverifikasi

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

### Belum terverifikasi — perlu dicoba di browser

Centang ini tidak boleh dianggap lulus sebelum dicoba:

- [ ] Ctrl+F membuka panel cari, Ctrl+H mengganti teks
- [ ] Ctrl+Z dan Ctrl+Y bekerja setelah mengetik
- [ ] Ctrl+S tidak memunculkan dialog browser dan berkas terunduh dengan nama yang sama
- [ ] Tanda "belum disimpan" muncul saat mengetik dan hilang setelah unduh
- [ ] Membuka berkas lain dengan perubahan tertunda memunculkan konfirmasi
- [ ] Menutup tab dengan perubahan tertunda memunculkan peringatan
- [ ] Tombol tema langsung berubah dan pilihan bertahan setelah muat ulang
- [ ] Tema mengikuti preferensi sistem saat pertama dibuka
- [ ] Escape lalu Tab memindahkan fokus keluar editor
- [ ] Berkas 1 MB terbuka tanpa terasa macet
- [ ] `npm run preview` menampilkan hasil yang sama dengan `npm run dev`

### Catatan

- `Makefile` dan `.gitignore` tampil sebagai teks biasa karena tidak punya mode di `@codemirror/language-data`.
- Belum ada test otomatis. Vitest dan Playwright direncanakan di roadmap bagian 9.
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
