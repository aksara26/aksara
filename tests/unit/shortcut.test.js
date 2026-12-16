import { describe, expect, it } from "vitest";
import { cocokPintasan, normalisasiPintasan } from "../../src/ui/shortcut.js";
import { normalisasiShortcut } from "../../src/settings/settings.js";

function kunci(key, { ctrl = false, shift = false, alt = false, meta = false } = {}) {
  return { key, ctrlKey: ctrl, shiftKey: shift, altKey: alt, metaKey: meta };
}

describe("normalisasi pintasan", () => {
  it("menyeragamkan huruf dan urutan modifier", () => {
    expect(normalisasiPintasan("ctrl+shift+p")).toBe("Ctrl+Shift+P");
    expect(normalisasiPintasan("Shift+Alt+F")).toBe("Shift+Alt+F");
    expect(normalisasiPintasan("Alt+Ctrl+s")).toBe("Ctrl+Alt+S");
  });

  it("mengenali nama tombol khusus", () => {
    expect(normalisasiPintasan("Ctrl+,")).toBe("Ctrl+,");
    expect(normalisasiPintasan("alt+arrowup")).toBe("Alt+ArrowUp");
    expect(normalisasiPintasan("Ctrl+esc")).toBe("Ctrl+Escape");
    expect(normalisasiPintasan("F5")).toBe("F5");
  });

  it("menolak pintasan kosong atau tidak dikenal", () => {
    expect(normalisasiPintasan("")).toBe("");
    expect(normalisasiPintasan("Ctrl+Shift")).toBe("");
    expect(normalisasiPintasan("Ctrl+Foo")).toBe("");
  });

  it("menolak satu huruf tanpa modifier agar tidak menangkap ketikan", () => {
    expect(normalisasiPintasan("P")).toBe("");
  });
});

describe("pencocokan pintasan", () => {
  it("mencocokkan huruf tanpa peduli kapitalisasi", () => {
    expect(cocokPintasan(kunci("s", { ctrl: true }), "Ctrl+S")).toBe(true);
    expect(cocokPintasan(kunci("S", { ctrl: true }), "Ctrl+S")).toBe(true);
  });

  it("menolak modifier tambahan", () => {
    expect(cocokPintasan(kunci("s", { ctrl: true, shift: true }), "Ctrl+S")).toBe(false);
    expect(cocokPintasan(kunci("p", { ctrl: true }), "Ctrl+Shift+P")).toBe(false);
  });

  it("mencocokkan kombinasi shift dan alt", () => {
    expect(cocokPintasan(kunci("F", { shift: true, alt: true }), "Shift+Alt+F")).toBe(true);
    expect(cocokPintasan(kunci("f", { alt: true }), "Shift+Alt+F")).toBe(false);
  });

  it("mencocokkan tanda baca, tombol khusus, dan spasi", () => {
    expect(cocokPintasan(kunci(",", { ctrl: true }), "Ctrl+,")).toBe(true);
    expect(cocokPintasan(kunci("ArrowUp", { ctrl: true }), "Ctrl+ArrowUp")).toBe(true);
    expect(cocokPintasan(kunci(" ", { ctrl: true }), "Ctrl+Space")).toBe(true);
  });
});

describe("normalisasi daftar shortcut", () => {
  it("menyimpan bentuk baku dan mempertahankan nilai awal", () => {
    const hasil = normalisasiShortcut({ "tampilan.pengaturan": "ctrl+shift+9" });
    expect(hasil["tampilan.pengaturan"]).toBe("Ctrl+Shift+9");
    expect(hasil["tab.simpan"]).toBe("Ctrl+S");
  });

  it("membuang entri tidak valid dan kosong", () => {
    const hasil = normalisasiShortcut({
      "tab.simpan": "",
      "berkas.format": "Ctrl+Nope",
    });
    expect(hasil["tab.simpan"]).toBe("Ctrl+S");
    expect(hasil["berkas.format"]).toBe("Shift+Alt+F");
  });
});
