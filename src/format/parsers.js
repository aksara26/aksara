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
