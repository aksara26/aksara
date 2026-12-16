import { describe, expect, it } from "vitest";
import { saringPerintah } from "../../src/commands/registry.js";
import { jenisPratinjau } from "../../src/preview/preview.js";

const contoh = [
  { label: "Format dokumen", keterangan: "" },
  { label: "Ganti tema", keterangan: "" },
  { label: "Huruf Besar", keterangan: "Plugin: Contoh" },
  { label: "Pratinjau Markdown/HTML", keterangan: "" },
];

describe("saring perintah", () => {
  it("mengembalikan semua perintah bila kata kosong", () => {
    expect(saringPerintah(contoh, "")).toHaveLength(4);
    expect(saringPerintah(contoh, "   ")).toHaveLength(4);
  });

  it("mencocokkan label tanpa peduli huruf besar", () => {
    const hasil = saringPerintah(contoh, "FORMAT");
    expect(hasil.map((p) => p.label)).toEqual(["Format dokumen"]);
  });

  it("mewajibkan semua kata cocok, urutan bebas", () => {
    const hasil = saringPerintah(contoh, "markdown pratinjau");
    expect(hasil.map((p) => p.label)).toEqual(["Pratinjau Markdown/HTML"]);
  });

  it("mencari juga di keterangan plugin", () => {
    const hasil = saringPerintah(contoh, "plugin");
    expect(hasil.map((p) => p.label)).toEqual(["Huruf Besar"]);
  });
});

describe("jenis pratinjau", () => {
  it("mengenali Markdown dan HTML dari ekstensi", () => {
    expect(jenisPratinjau("README.md")).toBe("markdown");
    expect(jenisPratinjau("catatan.markdown")).toBe("markdown");
    expect(jenisPratinjau("halaman.HTML")).toBe("html");
    expect(jenisPratinjau("src/index.htm")).toBe("html");
  });

  it("memakai label bahasa sebagai cadangan", () => {
    expect(jenisPratinjau("tanpa-ekstensi", "Markdown")).toBe("markdown");
    expect(jenisPratinjau("tanpa-ekstensi", "HTML")).toBe("html");
  });

  it("menolak bahasa lain", () => {
    expect(jenisPratinjau("app.js", "JavaScript")).toBeNull();
    expect(jenisPratinjau("skrip.py", "Python")).toBeNull();
  });
});
