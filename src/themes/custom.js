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