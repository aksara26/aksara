import { describe, expect, it } from "vitest";
import { ekstensiDari, pilihParser } from "../../src/format/parsers.js";
import { normalisasiPengaturan } from "../../src/settings/settings.js";

describe("pemilihan parser Prettier", () => {
  it("memetakan ekstensi JavaScript, TypeScript, dan data", () => {
    expect(pilihParser("app.js")).toBe("babel");
    expect(pilihParser("app.jsx")).toBe("babel");
    expect(pilihParser("app.mjs")).toBe("babel");
    expect(pilihParser("tipe.ts")).toBe("typescript");
    expect(pilihParser("komponen.tsx")).toBe("typescript");
    expect(pilihParser("data.json")).toBe("json");
    expect(pilihParser("data.yaml")).toBe("yaml");
  });

  it("memetakan ekstensi web dan dokumen", () => {
    expect(pilihParser("gaya.css")).toBe("css");
    expect(pilihParser("gaya.scss")).toBe("scss");
    expect(pilihParser("halaman.html")).toBe("html");
    expect(pilihParser("komponen.vue")).toBe("vue");
    expect(pilihParser("README.md")).toBe("markdown");
    expect(pilihParser("catatan.markdown")).toBe("markdown");
  });

  it("tidak peduli huruf besar dan folder", () => {
    expect(pilihParser("src/APP.JS")).toBe("babel");
    expect(pilihParser("folder/sub/Data.JSON")).toBe("json");
    expect(ekstensiDari("a/b/c.TSX")).toBe("tsx");
  });

  it("memakai label bahasa bila ekstensi tidak dikenal", () => {
    expect(pilihParser("tanpa-ekstensi", "JavaScript")).toBe("babel");
    expect(pilihParser("tanpa-ekstensi", "Markdown")).toBe("markdown");
    expect(pilihParser("tanpa-ekstensi", "HTML")).toBe("html");
  });

  it("mengembalikan null untuk bahasa yang belum didukung", () => {
    expect(pilihParser("skrip.py")).toBeNull();
    expect(pilihParser("main.cpp")).toBeNull();
    expect(pilihParser("tanpa-ekstensi", "Python")).toBeNull();
  });
});

describe("normalisasi pengaturan", () => {
  it("memakai nilai awal untuk data kosong", () => {
    expect(normalisasiPengaturan({})).toEqual({
      ukuranFont: 14,
      ukuranTab: 2,
      bungkusBaris: false,
    });
  });

  it("membatasi angka agar editor tetap masuk akal", () => {
    expect(normalisasiPengaturan({ ukuranFont: 99, ukuranTab: 0 })).toMatchObject({
      ukuranFont: 24,
      ukuranTab: 1,
    });
    expect(normalisasiPengaturan({ ukuranFont: 2, ukuranTab: 99 })).toMatchObject({
      ukuranFont: 10,
      ukuranTab: 8,
    });
  });

  it("mengubah nilai bukan angka menjadi cadangan", () => {
    expect(normalisasiPengaturan({ ukuranFont: "besar", ukuranTab: null })).toMatchObject({
      ukuranFont: 14,
      ukuranTab: 2,
    });
  });
});
