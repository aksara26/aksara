# Aksara — UI/UX dan Arsitektur Tata Letak

## Arah desain

Aksara memakai editor sebagai pusat kerja, bukan toolbar sebagai pusat aplikasi. Perintah yang sering dipakai tetap mudah ditemukan, tetapi panel proyek, pencarian, terminal, dan pratinjau berada di rail atau panel kerja. Kerangka tetap usable tanpa JavaScript: navigasi dan menu native berfungsi, sedangkan aksi editor menampilkan keterangan bahwa aplikasi perlu diaktifkan.

## Struktur komponen

```text
.app-shell
├── header.topbar
│   ├── a.wordmark                         Aksara
│   ├── nav.primary-menus                  Berkas · Tampilan · Tema
│   ├── details.menu-more                 ⋯ Lainnya
│   └── button.command-trigger             Cari / Perintah · Ctrl+K
├── div.workspace[data-layout]
│   ├── nav.activity-rail[aria-label]      Proyek · Cari proyek · Terminal · Pratinjau
│   ├── aside.workspace-panel              tab switcher + panel aktif
│   ├── main.workbench
│   │   ├── nav.tabbar                     berkas terbuka
│   │   ├── section.editor-surface         editor + overlay Cari/Ganti
│   │   └── section.terminal-drawer        terminal saat dibuka
│   └── aside.inspector                    panel kanan opsional
└── footer.statusbar                       berkas · bahasa · posisi · encoding
```

### Menu dan perintah

| Area | Isi |
|---|---|
| **Berkas** | Baru, Buka, Buka Folder, Simpan, Simpan Sebagai |
| **Tampilan** | Pratinjau, Terminal, Mode Tata Letak, Zen Mode |
| **Tema** | Preset Style, Warna UI, Syntax Theme, Pengaturan |
| **⋯ Lainnya** | Edit / Format, Perintah, Plugin, Bahasa |
| **Cari / Perintah** | Satu trigger di top bar, `Ctrl+K`; membuka pencarian tindakan/perintah |
| **Floating overlays** | `Ctrl+F` cari, `Ctrl+H` ganti, `Ctrl+P` buka file cepat, `Ctrl+Shift+P` command palette; `Esc` menutup overlay aktif |

`Cari` bukan menu top-level. Cari/Ganti menempel pada editor aktif dan tidak menggeser layout. Status bar hanya memberi konteks dokumen serta toggle ringan; konfigurasi lengkap tetap berada di menu Tema/Pengaturan.

## Empat preset layout

| Preset | Susunan dan perilaku |
|---|---|
| **Classic Split** | Rail kiri, satu panel kerja kiri, editor tengah, terminal sebagai drawer bawah. Default yang paling familier; Proyek dan Cari Proyek berpindah melalui tab panel, bukan ditumpuk vertikal. |
| **Floating Cards** | Editor mengisi kanvas. Panel Proyek/Pencarian dan Pratinjau menjadi kartu mengambang yang dapat dibuka dari rail; kartu memakai permukaan elevated dan bayangan halus. |
| **Inspector Right** | Rail kiri, editor mengambil ruang utama, inspector kanan memuat Proyek/Cari/Outline melalui tab. Cocok untuk layar lebar dan kerja yang perlu melihat kode luas. |
| **Zen + Rail** | Top bar diringkas, rail tetap tersedia, panel dan tab bar disembunyikan saat Zen aktif, teks editor dibatasi sekitar 88–96 karakter. Status bar menyisakan konteks minimum. |

Rail memiliki lebar tetap 42px dan dapat dipindah kiri/kanan dengan `data-rail-side`. Panel kerja memiliki lebar awal 280px, batas 220–420px, dan dapat diubah ukurannya melalui separator yang mendukung drag serta tombol panah. Tanpa JavaScript, panel menggunakan lebar awal yang aman.

## Pemisahan layout, UI theme, dan syntax theme

- **Layout skeleton** mengatur grid, urutan panel, ukuran rail, posisi inspector, dan Zen. Dipilih lewat `data-layout`; tidak mengubah warna.
- **UI theme** mengatur permukaan, teks, garis, aksen, radius, jarak, dan efek material lewat token `--bg-*`, `--fg-*`, `--accent`, `--border`, dan token bentuk.
- **Syntax theme** hanya mengatur warna token kode di `.editor-surface[data-syntax-theme]`. Mengganti syntax theme tidak mengubah menu, panel, dropdown, gutter, atau status bar.
- Dropdown, floating card, gutter, terminal, dan status bar mengambil warna dari token UI aktif; tidak memakai warna tetap di komponen.

### Token dan preset UI

```css
/* Fallback aman: Slate Classic. Semua komponen punya nilai dasar. */
:root {
  color-scheme: dark;
  --bg-app: #111827;
  --bg-surface: #182235;
  --bg-elevated: #202d43;
  --fg-primary: #e6edf7;
  --fg-muted: #9aa9bd;
  --accent: #55b8d5;
  --border: #34445c;
  --radius-panel: 10px;
  --radius-control: 6px;
  --border-width: 1px;
  --panel-gap: 8px;
  --blur-strength: 0px;
  --topbar-height: 48px;
  --statusbar-height: 26px;
  --rail-width: 42px;
  --panel-width: 280px;
  --editor-bg: #111827;
  --editor-fg: #e6edf7;
}

[data-ui-theme="slate-classic"] {
  color-scheme: dark;
  --bg-app: #111827;
  --bg-surface: #182235;
  --bg-elevated: #202d43;
  --fg-primary: #e6edf7;
  --fg-muted: #9aa9bd;
  --accent: #55b8d5;
  --border: #34445c;
  --radius-panel: 10px;
  --radius-control: 6px;
  --border-width: 1px;
  --panel-gap: 8px;
  --blur-strength: 0px;
  --editor-bg: #111827;
  --editor-fg: #e6edf7;
}

[data-ui-theme="paper-archive"] {
  color-scheme: light;
  --bg-app: #e9e2d3;
  --bg-surface: #f5f0e5;
  --bg-elevated: #fffaf0;
  --fg-primary: #342d24;
  --fg-muted: #766b5c;
  --accent: #8b5e34;
  --border: #c9bda9;
  --radius-panel: 4px;
  --radius-control: 3px;
  --border-width: 1px;
  --panel-gap: 6px;
  --blur-strength: 0px;
  --editor-bg: #fffaf0;
  --editor-fg: #342d24;
}

[data-ui-theme="crimson-brutal"] {
  color-scheme: dark;
  --bg-app: #170d10;
  --bg-surface: #241116;
  --bg-elevated: #36131d;
  --fg-primary: #fff2ed;
  --fg-muted: #d3a6a4;
  --accent: #ff3b4e;
  --border: #ff3b4e;
  --radius-panel: 0px;
  --radius-control: 0px;
  --border-width: 2px;
  --panel-gap: 4px;
  --blur-strength: 0px;
  --editor-bg: #170d10;
  --editor-fg: #fff2ed;
}

[data-ui-theme="glass-night"] {
  color-scheme: dark;
  --bg-app: #0a1019;
  --bg-surface: rgb(24 35 52 / 88%);
  --bg-elevated: rgb(35 49 69 / 92%);
  --fg-primary: #edf5ff;
  --fg-muted: #a7b9cf;
  --accent: #8bbcff;
  --border: rgb(168 197 231 / 28%);
  --radius-panel: 16px;
  --radius-control: 9px;
  --border-width: 1px;
  --panel-gap: 10px;
  --blur-strength: 16px;
  --editor-bg: #0d1521;
  --editor-fg: #edf5ff;
}

/* Syntax palette terpisah dari skin UI. */
.editor-surface[data-syntax-theme="ink"] {
  --syntax-bg: #111827;
  --syntax-fg: #e6edf7;
  --syntax-comment: #8392a8;
  --syntax-keyword: #c792ea;
  --syntax-string: #addb67;
  --syntax-number: #f78c6c;
  --syntax-function: #82aaff;
  --syntax-selection: #28415f;
  --syntax-gutter: #718198;
}
```

`Glass Night` tetap terbaca tanpa blur: material blur hanya enhancement opsional. `color-scheme` mengikuti preset agar kontrol native tidak bertabrakan dengan warna UI.

## Kerangka HTML

```html
<!doctype html>
<html lang="id" data-ui-theme="slate-classic" data-layout="classic-split">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Aksara</title>
    <link rel="stylesheet" href="/styles.css">
  </head>
  <body>
    <noscript>
      <p class="noscript-note">JavaScript nonaktif. Menu tetap dapat dibuka, tetapi perintah editor belum tersedia.</p>
    </noscript>

    <div class="app-shell">
      <header class="topbar" id="top">
        <a class="wordmark" href="#editor" aria-label="Aksara, ke editor">Aksara</a>
        <nav class="primary-menus" aria-label="Menu utama">
          <details class="menu">
            <summary>Berkas</summary>
            <div class="menu-popover">
              <button type="button" data-command="file.new">Baru</button>
              <button type="button" data-command="file.open">Buka</button>
              <button type="button" data-command="project.open">Buka Folder</button>
              <button type="button" data-command="file.save">Simpan</button>
              <button type="button" data-command="file.save-as">Simpan Sebagai</button>
            </div>
          </details>
          <details class="menu">
            <summary>Tampilan</summary>
            <div class="menu-popover">
              <button type="button" data-command="view.preview">Pratinjau</button>
              <button type="button" data-command="view.terminal">Terminal</button>
              <button type="button" data-command="view.layout">Mode Tata Letak</button>
              <button type="button" data-command="view.zen">Zen Mode</button>
            </div>
          </details>
          <details class="menu">
            <summary>Tema</summary>
            <div class="menu-popover">
              <button type="button" data-command="theme.preset">Preset Style</button>
              <button type="button" data-command="theme.ui">Warna UI</button>
              <button type="button" data-command="theme.syntax">Syntax Theme</button>
              <button type="button" data-command="settings.open">Pengaturan</button>
            </div>
          </details>
          <details class="menu">
            <summary aria-label="Lainnya">⋯</summary>
            <div class="menu-popover">
              <button type="button" data-command="edit.format">Edit / Format</button>
              <button type="button" data-command="palette.open">Perintah</button>
              <button type="button" data-command="plugin.manage">Plugin</button>
              <button type="button" data-command="language.select">Bahasa</button>
            </div>
          </details>
        </nav>
        <button class="command-trigger" type="button" aria-keyshortcuts="Control+K"
          aria-controls="command-palette" aria-haspopup="dialog">
          <span>Cari / Perintah</span><kbd>Ctrl K</kbd>
        </button>
      </header>

      <div class="workspace" data-rail-side="left">
        <nav class="activity-rail" aria-label="Panel kerja">
          <button type="button" aria-label="Proyek" aria-pressed="true" data-panel="project">▤</button>
          <button type="button" aria-label="Cari di proyek" aria-pressed="false" data-panel="project-search">⌕</button>
          <span class="rail-spacer"></span>
          <button type="button" aria-label="Terminal" aria-pressed="false" data-panel="terminal">›_</button>
          <button type="button" aria-label="Pratinjau" aria-pressed="false" data-panel="preview">◫</button>
        </nav>

        <aside class="workspace-panel" aria-label="Panel proyek">
          <div class="panel-switcher" role="tablist" aria-label="Panel sisi">
            <button id="tab-project" role="tab" aria-selected="true" aria-controls="panel-project">Proyek</button>
            <button id="tab-project-search" role="tab" aria-selected="false" aria-controls="panel-project-search">Cari</button>
          </div>
          <section id="panel-project" role="tabpanel" aria-labelledby="tab-project">
            <h2>Proyek</h2>
            <button type="button" data-command="project.open">Buka Folder</button>
            <div class="tree-placeholder" aria-label="Pohon berkas">Pohon berkas proyek</div>
          </section>
          <section id="panel-project-search" role="tabpanel" aria-labelledby="tab-project-search" hidden>
            <h2>Cari di proyek</h2>
            <label for="project-query">Kata atau pola</label>
            <input id="project-query" type="search">
            <button type="button" data-command="project.search">Cari</button>
          </section>
        </aside>
        <div class="panel-resize" role="separator" aria-label="Ubah lebar panel" aria-orientation="vertical"
          aria-valuemin="220" aria-valuemax="420" aria-valuenow="280" tabindex="0"></div>

        <main class="workbench" id="editor">
          <nav class="tabbar" role="tablist" aria-label="Berkas terbuka">
            <button role="tab" aria-selected="true">biodata.html</button>
          </nav>
          <section class="editor-surface" data-syntax-theme="ink" aria-label="Editor kode">
            <div class="editor-placeholder" tabindex="0" aria-label="Konten editor">
              Buka berkas untuk mulai mengedit.
            </div>
            <form class="editor-find" role="search" aria-label="Cari dan ganti" hidden>
              <label for="find-query">Cari</label>
              <input id="find-query" type="search">
              <label for="replace-query">Ganti</label>
              <input id="replace-query" type="text">
              <button type="button" aria-label="Tutup cari dan ganti">×</button>
            </form>
          </section>
          <section class="terminal-drawer" aria-label="Terminal" hidden>
            <h2>Terminal</h2>
            <div class="terminal-output" role="log" aria-live="polite"></div>
            <label for="terminal-input">Perintah terminal</label>
            <input id="terminal-input" type="text" autocomplete="off">
          </section>
        </main>

        <aside class="inspector" aria-label="Inspector kanan" hidden>
          <h2>Inspector</h2>
        </aside>
      </div>

      <footer class="statusbar" aria-label="Status editor">
        <span>biodata.html</span><span>HTML</span><span>144:32</span><span>UTF-8</span>
        <span class="status-spacer"></span>
        <button type="button" class="status-toggle" aria-pressed="false">Spasi: 2</button>
      </footer>

      <dialog class="quick-open" id="quick-open" aria-labelledby="quick-open-title">
        <h2 id="quick-open-title">Buka File Cepat</h2>
        <label for="quick-open-query">Nama berkas</label>
        <input id="quick-open-query" type="search">
        <div role="listbox" aria-label="Hasil berkas"></div>
      </dialog>
      <dialog class="command-palette" id="command-palette" aria-labelledby="command-title">
        <h2 id="command-title">Cari perintah</h2>
        <label for="command-query">Perintah</label>
        <input id="command-query" type="search">
        <div role="listbox" aria-label="Hasil perintah"></div>
      </dialog>
    </div>
  </body>
</html>
```

Perintah `data-command` adalah hook untuk dispatcher aplikasi; tanpa handler, tombol tidak menjalankan aksi berbahaya. `<details>` menyediakan dropdown native, `hidden` menjaga overlay/panel tertutup dengan aman, dan `<noscript>` menjelaskan keterbatasan tanpa menghilangkan struktur halaman.

## Kerangka CSS layout

```css
* { box-sizing: border-box; }

html, body { min-width: 320px; min-height: 100%; margin: 0; }
body {
  min-height: 100vh;
  background: var(--bg-app);
  color: var(--fg-primary);
  font: 14px/1.45 system-ui, sans-serif;
}
button, input { font: inherit; color: inherit; }
button, summary { cursor: pointer; }
button:focus-visible, a:focus-visible, summary:focus-visible, input:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
[hidden] { display: none !important; }

.app-shell {
  min-height: 100vh;
  display: grid;
  grid-template-rows: var(--topbar-height) minmax(0, 1fr) var(--statusbar-height);
  background: var(--bg-app);
}
.topbar, .statusbar {
  display: flex;
  align-items: center;
  gap: var(--panel-gap);
  padding-inline: 12px;
  background: var(--bg-surface);
  border-color: var(--border);
  border-style: solid;
  border-width: 0 0 var(--border-width);
}
.wordmark { color: var(--fg-primary); font-weight: 750; text-decoration: none; }
.primary-menus { display: flex; align-items: center; gap: 4px; }
.menu { position: relative; }
.menu > summary { list-style: none; padding: 6px 9px; border-radius: var(--radius-control); }
.menu > summary::-webkit-details-marker { display: none; }
.menu[open] > summary, .menu > summary:hover { background: var(--bg-elevated); }
.menu-popover {
  position: absolute;
  z-index: 20;
  top: calc(100% + 4px);
  left: 0;
  min-width: 190px;
  display: grid;
  padding: 6px;
  background: var(--bg-elevated);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-panel);
  box-shadow: 0 12px 32px rgb(0 0 0 / 22%);
}
.menu-popover button {
  text-align: left;
  border: 0;
  border-radius: var(--radius-control);
  padding: 7px 9px;
  background: transparent;
}
.menu-popover button:hover { background: var(--bg-surface); }
.command-trigger { margin-left: auto; }

.workspace {
  min-height: 0;
  min-width: 0;
  display: grid;
  grid-template-columns: var(--rail-width) var(--panel-width) 6px minmax(0, 1fr);
  gap: var(--panel-gap);
  padding: var(--panel-gap);
}
.activity-rail {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 6px 3px;
  background: var(--bg-surface);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-panel);
}
.activity-rail button, .status-toggle {
  min-width: 34px;
  min-height: 34px;
  background: transparent;
  border: 0;
  border-radius: var(--radius-control);
}
.activity-rail button[aria-pressed="true"] { color: var(--accent); background: var(--bg-elevated); }
.rail-spacer, .status-spacer { flex: 1; }
.workspace-panel, .inspector {
  min-width: 0;
  min-height: 0;
  overflow: auto;
  padding: 10px;
  background: var(--bg-surface);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-panel);
}
.panel-resize { cursor: col-resize; touch-action: none; }
.panel-resize::after {
  content: "";
  display: block;
  width: 2px;
  height: 40px;
  margin: 0 auto;
  background: var(--border);
}
.panel-resize:hover::after, .panel-resize:focus-visible::after { background: var(--accent); }
.panel-switcher, .tabbar { display: flex; gap: 4px; overflow-x: auto; }
.panel-switcher [aria-selected="true"] { color: var(--accent); border-bottom: 2px solid var(--accent); }
.workbench { min-width: 0; min-height: 0; display: grid; grid-template-rows: auto minmax(0, 1fr); }
.workbench[data-terminal-open="true"] { grid-template-rows: auto minmax(0, 1fr) minmax(10rem, 30vh); }
.tabbar { min-height: 36px; align-items: end; }
.editor-surface { position: relative; min-width: 0; min-height: 0; overflow: auto; background: var(--editor-bg); color: var(--editor-fg); }
.editor-placeholder { min-height: 100%; padding: 24px; font-family: ui-monospace, monospace; }
.terminal-drawer {
  min-height: 0;
  overflow: auto;
  padding: 8px 12px;
  background: var(--bg-surface);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-panel);
}
.terminal-drawer input { width: 100%; background: var(--bg-app); border: var(--border-width) solid var(--border); }
.quick-open, .command-palette {
  width: min(620px, calc(100vw - 32px));
  max-height: min(70vh, 640px);
  color: var(--fg-primary);
  background: var(--bg-elevated);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-panel);
  box-shadow: 0 16px 48px rgb(0 0 0 / 35%);
}
.quick-open::backdrop, .command-palette::backdrop { background: rgb(0 0 0 / 48%); }
.editor-find {
  position: absolute;
  z-index: 10;
  top: 10px;
  right: 12px;
  display: grid;
  grid-template-columns: auto minmax(120px, 220px) auto minmax(120px, 220px) auto;
  gap: 6px;
  align-items: center;
  padding: 8px;
  background: var(--bg-elevated);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-panel);
  box-shadow: 0 8px 24px rgb(0 0 0 / 24%);
}
.statusbar { border-width: var(--border-width) 0 0; color: var(--fg-muted); font-size: 12px; }
.statusbar > span:not(.status-spacer) { padding-inline: 5px; }

/* Layout presets only alter the skeleton, never theme tokens. */
.workspace[data-layout="floating-cards"] { position: relative; grid-template-columns: var(--rail-width) minmax(0, 1fr); }
.workspace[data-layout="floating-cards"] .panel-resize { display: none; }
.workspace[data-layout="floating-cards"] .workspace-panel,
.workspace[data-layout="floating-cards"] .inspector {
  position: absolute;
  z-index: 5;
  inset: 12px auto 12px calc(var(--rail-width) + 18px);
  width: min(var(--panel-width), calc(100vw - 90px));
  background: var(--bg-elevated);
}
.workspace[data-layout="inspector-right"] { grid-template-columns: var(--rail-width) minmax(0, 1fr) var(--panel-width); }
.workspace[data-layout="inspector-right"] .workspace-panel,
.workspace[data-layout="inspector-right"] .panel-resize { display: none; }
.workspace[data-layout="inspector-right"] .inspector { display: block; }
.workspace[data-layout="zen-rail"] { grid-template-columns: var(--rail-width) minmax(0, 1fr); }
.workspace[data-layout="zen-rail"] .workspace-panel,
.workspace[data-layout="zen-rail"] .panel-resize,
.workspace[data-layout="zen-rail"] .inspector,
.workspace[data-layout="zen-rail"] .tabbar { display: none; }
.workspace[data-layout="zen-rail"] .editor-surface > * { max-width: 92ch; margin-inline: auto; }
.workspace[data-rail-side="right"] {
  grid-template-columns: var(--panel-width) 6px minmax(0, 1fr) var(--rail-width);
}
.workspace[data-rail-side="right"] .workspace-panel { grid-column: 1; grid-row: 1; }
.workspace[data-rail-side="right"] .panel-resize { grid-column: 2; grid-row: 1; }
.workspace[data-rail-side="right"] .workbench { grid-column: 3; grid-row: 1; }
.workspace[data-rail-side="right"] .activity-rail { grid-column: 4; grid-row: 1; }
.workspace[data-layout="floating-cards"][data-rail-side="right"] {
  grid-template-columns: minmax(0, 1fr) var(--rail-width);
}
.workspace[data-layout="floating-cards"][data-rail-side="right"] .activity-rail {
  grid-column: 2;
  grid-row: 1;
}
.workspace[data-layout="floating-cards"][data-rail-side="right"] .workspace-panel,
.workspace[data-layout="floating-cards"][data-rail-side="right"] .inspector {
  inset: 12px calc(var(--rail-width) + 18px) 12px auto;
}
.workspace[data-layout="inspector-right"][data-rail-side="right"] {
  grid-template-columns: var(--panel-width) minmax(0, 1fr) var(--rail-width);
}
.workspace[data-layout="inspector-right"][data-rail-side="right"] .workbench {
  grid-column: 2;
  grid-row: 1;
}
.workspace[data-layout="inspector-right"][data-rail-side="right"] .inspector {
  grid-column: 1;
  grid-row: 1;
}
.workspace[data-layout="inspector-right"][data-rail-side="right"] .activity-rail {
  grid-column: 3;
  grid-row: 1;
}
.workspace[data-layout="zen-rail"][data-rail-side="right"] {
  grid-template-columns: minmax(0, 1fr) var(--rail-width);
}
.workspace[data-layout="zen-rail"][data-rail-side="right"] .activity-rail {
  grid-column: 2;
  grid-row: 1;
}

.noscript-note { margin: 0; padding: 8px 12px; background: var(--bg-elevated); color: var(--fg-primary); }
[data-ui-theme="glass-night"] .workspace-panel,
[data-ui-theme="glass-night"] .inspector,
[data-ui-theme="glass-night"] .menu-popover {
  background: var(--bg-elevated);
}
@supports (backdrop-filter: blur(1px)) {
  [data-ui-theme="glass-night"] .workspace-panel,
  [data-ui-theme="glass-night"] .inspector,
  [data-ui-theme="glass-night"] .menu-popover {
    backdrop-filter: blur(var(--blur-strength));
  }
}

button, input, summary { scroll-margin-top: calc(var(--topbar-height) + 8px); }
[id] { scroll-margin-top: calc(var(--topbar-height) + 8px); }

@media (max-width: 760px) {
  .primary-menus { gap: 0; }
  .workspace { grid-template-columns: var(--rail-width) minmax(0, 1fr); }
  .workspace-panel, .panel-resize { display: none; }
  .workspace[data-layout="inspector-right"] { grid-template-columns: var(--rail-width) minmax(0, 1fr); }
  .workspace[data-layout="inspector-right"] .inspector { display: none; }
  .command-trigger kbd { display: none; }
}
```

## Interaksi dan aksesibilitas

- Rail memakai ikon dengan `aria-label`, keadaan aktif melalui `aria-pressed`, dan fokus keyboard yang terlihat.
- Panel switcher menggunakan `role="tablist"`, `role="tab"`, `aria-selected`, `aria-controls`, serta `role="tabpanel"`.
- Separator resize diberi `role="separator"`, `aria-orientation="vertical"`, nilai min/maks/saat ini, dan dukungan panah kiri/kanan ketika JavaScript aktif.
- Overlay mengunci fokus saat dibuka, menutup dengan `Esc`, lalu mengembalikan fokus ke pemicunya. Shortcut tidak menggantikan tombol yang bisa dijangkau keyboard.
- Target klik rail minimal 34px; menu memakai `<details>` sehingga dropdown tetap bisa dibuka tanpa JavaScript.
- Anchor/hasil pencarian dan elemen editor menggunakan `scroll-margin-top` agar tidak tertutup top bar.
- Pada lebar kecil, panel sisi digantikan rail; konten utama tetap punya `min-width: 0` dan dapat discroll horizontal bila diperlukan.

## Catatan integrasi

Shell ini diterapkan pada `index.html` dan `styles.css`, dengan interaksi layout dan panel di `src/main.js`. Dispatcher editor yang sudah ada tetap dipakai; menu hanya memindahkan pemicu aksi ke dropdown, sementara shortcut `Ctrl+K`, `Ctrl+P`, `Ctrl+F`, dan `Ctrl+H` membuka pencarian/perintah, file cepat, serta pencarian dan penggantian editor.

Layout dipilih melalui `data-layout`, UI skin melalui `data-ui-theme`, dan tema sintaks lama tetap melalui `data-theme`. Preset UI disimpan terpisah di local storage. Panel Proyek/Cari berganti lewat tab, dapat di-resize, dan rail dapat dipindah sisi. Tanpa JavaScript, struktur tetap terbaca dan menu native masih dapat dibuka; aksi editor tetap memerlukan JavaScript.
