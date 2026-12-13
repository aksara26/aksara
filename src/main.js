import { buatEditor } from "./editor/setup.js";
import { buatStatus } from "./editor/status.js";
import { muatBahasa } from "./languages/detect.js";
import { isiDaftarBahasa, muatPilihan } from "./languages/picker.js";
import {
  bacaBerkas,
  dukungSimpanLangsung,
  izinTulis,
  pilihTujuanSimpan,
  tulisHandle,
  unduhBerkas,
} from "./files/io.js";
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

function tambahTab({ nama, teks = "", handle = null }) {
  const tab = buatTab({ nama, teks, handle });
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
      await tulisHandle(handle, teks);
      tab.handle = handle;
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

// ---------- interaksi ----------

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
