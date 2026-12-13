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

const el = {
  status: document.querySelector("#status"),
  buka: document.querySelector("#open"),
  baru: document.querySelector("#baru"),
  simpan: document.querySelector("#save"),
  tema: document.querySelector("#theme"),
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
let temaAktif = bacaTemaAwal();
let nomorPermintaan = 0;
let timerSimpan = null;

document.documentElement.dataset.theme = temaAktif;
isiDaftarBahasa(el.bahasa);

const editor = buatEditor({
  parent: el.editor,
  tema: temaAktif,
  onSave: () => {
    void simpanTabAktif();
    return true;
  },
  onUpdate: saatBerubah,
});
const view = editor.view;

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
      // Tujuan simpan bebas (Save As), jadi jalur proyek tidak lagi berlaku.
      tab.jalur = null;
      if (handle.name && handle.name !== tab.nama) {
        tab.nama = handle.name;
        status.setBerkas(tab.nama);
        void terapkanBahasa(tab);
      }
    } else {
      unduhBerkas(teks, tab.nama);
    }

    tab.docTersimpan = view.state.doc;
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

function bacaTemaAwal() {
  const tersimpan = localStorage.getItem("aksara-tema");
  if (tersimpan === "gelap" || tersimpan === "terang") return tersimpan;
  return matchMedia("(prefers-color-scheme: light)").matches ? "terang" : "gelap";
}

el.tema.addEventListener("click", () => {
  temaAktif = temaAktif === "gelap" ? "terang" : "gelap";
  document.documentElement.dataset.theme = temaAktif;
  localStorage.setItem("aksara-tema", temaAktif);
  editor.pasangTema(temaAktif);
  const tab = tabAktif();
  if (tab) tab.state = view.state;
});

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

// ---------- mulai ----------

async function mulai() {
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
