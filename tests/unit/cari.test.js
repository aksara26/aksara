import { describe, expect, it } from "vitest";
import { cariDiTeks, layakCari } from "../../src/search/cari.js";

describe("cariDiTeks", () => {
  const teks = ["baris satu", "ada Kata di sini", "baris tiga", "kata lagi"].join("\n");

  it("mencari tanpa membedakan huruf besar kecil", () => {
    const hasil = cariDiTeks(teks, "kata");
    expect(hasil).toHaveLength(2);
    expect(hasil[0]).toMatchObject({ baris: 2, kolom: 5 });
    expect(hasil[1]).toMatchObject({ baris: 4, kolom: 1 });
  });

  it("menemukan beberapa kecocokan dalam satu baris", () => {
    const hasil = cariDiTeks("aa aa aa", "aa");
    expect(hasil.map((m) => m.kolom)).toEqual([1, 4, 7]);
  });

  it("mendukung regex", () => {
    const hasil = cariDiTeks(teks, "k\\w+", { regex: true });
    expect(hasil.length).toBeGreaterThanOrEqual(2);
    expect(hasil[0].baris).toBe(2);
  });

  it("mengembalikan kosong untuk regex tidak sah", () => {
    expect(cariDiTeks(teks, "([", { regex: true })).toEqual([]);
  });

  it("menghormati batas hasil", () => {
    const hasil = cariDiTeks("a\na\na\na\na", "a", { batas: 2 });
    expect(hasil).toHaveLength(2);
  });

  it("mengembalikan kosong untuk pola kosong", () => {
    expect(cariDiTeks(teks, "")).toEqual([]);
  });

  it("memotong cuplikan yang panjang", () => {
    const panjang = "x".repeat(300);
    const [m] = cariDiTeks(panjang, "x");
    expect(m.cuplikan.length).toBeLessThanOrEqual(161);
    expect(m.cuplikan.endsWith("…")).toBe(true);
  });
});

describe("layakCari", () => {
  it("menerima ekstensi teks yang dikenal", () => {
    expect(layakCari("app.js")).toBe(true);
    expect(layakCari("main.py")).toBe(true);
    expect(layakCari("Dockerfile")).toBe(true);
    expect(layakCari(".gitignore")).toBe(true);
  });

  it("menolak berkas biner dan tanpa ekstensi", () => {
    expect(layakCari("gambar.png")).toBe(false);
    expect(layakCari("program")).toBe(false);
    expect(layakCari("data.bin")).toBe(false);
  });
});
