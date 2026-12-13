import { describe, expect, it } from "vitest";
import { Text } from "@codemirror/state";
import {
  adaYangKotor,
  buatTab,
  cariTab,
  kotor,
  namaBelumDipakai,
  tabDariData,
} from "../../src/tabs/model.js";

describe("buatTab", () => {
  it("membuat tab bersih dengan id unik", () => {
    const a = buatTab({ nama: "a.txt", teks: "halo" });
    const b = buatTab({ nama: "b.txt" });
    expect(a.id).not.toBe(b.id);
    expect(kotor(a)).toBe(false);
    expect(a.doc.toString()).toBe("halo");
  });

  it("menyimpan beberapa baris tanpa kehilangan newline", () => {
    const tab = buatTab({ nama: "a.txt", teks: "satu\ndua\n" });
    expect(tab.doc.toString()).toBe("satu\ndua\n");
    expect(tab.doc.lines).toBe(3);
  });
});

describe("kotor", () => {
  const tab = buatTab({ nama: "a.txt", teks: "awal" });

  it("bersih selama dokumen sama", () => {
    tab.doc = Text.of(["awal"]);
    expect(kotor(tab)).toBe(false);
  });

  it("kotor setelah dokumen berubah", () => {
    tab.doc = Text.of(["awal", "tambahan"]);
    expect(kotor(tab)).toBe(true);
  });
});

describe("namaBelumDipakai", () => {
  it("memakai untitled.txt saat belum ada tab", () => {
    expect(namaBelumDipakai([])).toBe("untitled.txt");
  });

  it("menambah nomor saat nama sudah dipakai", () => {
    const tabs = [buatTab({ nama: "untitled.txt" })];
    expect(namaBelumDipakai(tabs)).toBe("untitled-2.txt");
  });

  it("melewati nomor yang sudah dipakai", () => {
    const tabs = [
      buatTab({ nama: "untitled.txt" }),
      buatTab({ nama: "untitled-2.txt" }),
      buatTab({ nama: "untitled-3.txt" }),
    ];
    expect(namaBelumDipakai(tabs)).toBe("untitled-4.txt");
  });
});

describe("tabDariData", () => {
  it("memulihkan isi dan status tersimpan", () => {
    const tab = tabDariData({
      nama: "catatan.md",
      teks: "isi baru",
      teksTersimpan: "isi lama",
      bahasaNama: "Markdown",
    });

    expect(tab.nama).toBe("catatan.md");
    expect(tab.doc.toString()).toBe("isi baru");
    expect(tab.docTersimpan.toString()).toBe("isi lama");
    expect(tab.bahasaNama).toBe("Markdown");
    expect(kotor(tab)).toBe(true);
  });

  it("bertahan saat data tidak lengkap", () => {
    const tab = tabDariData({});
    expect(tab.nama).toBe("untitled.txt");
    expect(tab.doc.toString()).toBe("");
    expect(kotor(tab)).toBe(false);
  });
});

describe("cariTab dan adaYangKotor", () => {
  it("menemukan tab berdasarkan id", () => {
    const tab = buatTab({ nama: "a.txt" });
    expect(cariTab([tab], tab.id)).toBe(tab);
    expect(cariTab([tab], "tidak-ada")).toBeNull();
  });

  it("mendeteksi apakah ada tab kotor", () => {
    const bersih = buatTab({ nama: "a.txt", teks: "x" });
    const kotorTab = buatTab({ nama: "b.txt", teks: "x" });
    kotorTab.doc = Text.of(["y"]);

    expect(adaYangKotor([bersih])).toBe(false);
    expect(adaYangKotor([bersih, kotorTab])).toBe(true);
  });
});
