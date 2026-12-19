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

daftarkanPerintah({
  id: "bantuan.cek-update",
  label: "Cek pembaruan…",
  jalan: async () => {
    if (!window.aksaraDesktop?.cekUpdate) {
      alert("Fitur pembaruan hanya tersedia di aplikasi desktop.");
      return;
    }
    const info = await window.aksaraDesktop.cekUpdate();
    if (!info) {
      alert("Tidak ada pembaruan tersedia.");
      return;
    }
    const unduh = confirm(
      `Versi ${info.version} tersedia (saat ini: ${await window.aksaraDesktop.versi()}).\nUnduh sekarang?`
    );
    if (unduh) {
      alert("Mengunduh pembaruan...");
      await window.aksaraDesktop.downloadUpdate();
      alert("Pembaruan sudah diunduh. Akan dipasang saat aplikasi ditutup, atau klik 'Pasang sekarang' di dialog berikutnya.");
    }
  },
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
