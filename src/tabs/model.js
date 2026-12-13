import { Text } from "@codemirror/state";

let nomor = 0;

export function buatTab({ nama, teks = "", handle = null, bahasaNama = "" }) {
  const doc = Text.of(teks.split("\n"));
  return {
    id: `tab-${++nomor}`,
    nama,
    doc,
    docTersimpan: doc,
    handle,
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
