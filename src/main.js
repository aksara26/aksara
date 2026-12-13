import {
  createEditor,
  gantiDokumen,
  pasangBahasa,
  pasangTema,
} from "./editor/setup.js";
import { buatStatus } from "./editor/status.js";
import { muatBahasa } from "./languages/detect.js";
import { isiDaftarBahasa, muatPilihan } from "./languages/picker.js";
import { bacaBerkas, unduhBerkas } from "./files/io.js";

const status = buatStatus(document.querySelector("#status"));
const inputBuka = document.querySelector("#open");
const tombolSimpan = document.querySelector("#save");
const tombolTema = document.querySelector("#theme");
const pilihanBahasa = document.querySelector("#bahasa");

let namaBerkas = "untitled.txt";
let isiTersimpan = "";
let temaAktif = bacaTemaAwal();
let nomorPermintaan = 0;

document.documentElement.dataset.theme = temaAktif;
isiDaftarBahasa(pilihanBahasa);

let view = null;
view = createEditor({
  parent: document.querySelector("#editor"),
  tema: temaAktif,
  onSave: simpan,
  onUpdate(update) {
    if (update.docChanged) {
      status.setKotor(view.state.doc.toString() !== isiTersimpan);
    }
    if (update.docChanged || update.selectionSet) {
      const posisi = update.state.selection.main.head;
      const baris = update.state.doc.lineAt(posisi);
      status.setKursor(baris.number, posisi - baris.from + 1);
    }
  },
});

status.setBerkas(namaBerkas);
status.setKursor(1, 1);

function bacaTemaAwal() {
  const tersimpan = localStorage.getItem("aksara-tema");
  if (tersimpan === "gelap" || tersimpan === "terang") return tersimpan;
  return matchMedia("(prefers-color-scheme: light)").matches ? "terang" : "gelap";
}

function adaPerubahan() {
  return view.state.doc.toString() !== isiTersimpan;
}

function simpan() {
  const isi = view.state.doc.toString();
  unduhBerkas(isi, namaBerkas);
  isiTersimpan = isi;
  status.setKotor(false);
  return true;
}

tombolSimpan.addEventListener("click", simpan);

tombolTema.addEventListener("click", () => {
  temaAktif = temaAktif === "gelap" ? "terang" : "gelap";
  document.documentElement.dataset.theme = temaAktif;
  localStorage.setItem("aksara-tema", temaAktif);
  pasangTema(view, temaAktif);
});

inputBuka.addEventListener("change", async (e) => {
  const berkas = e.target.files?.[0];
  e.target.value = "";
  if (!berkas) return;

  if (adaPerubahan() && !confirm("Ada perubahan yang belum diunduh. Lanjut?")) {
    return;
  }

  const { nama, teks } = await bacaBerkas(berkas);
  namaBerkas = nama;
  isiTersimpan = teks;
  gantiDokumen(view, teks);
  status.setBerkas(nama);
  status.setKotor(false);
  pilihanBahasa.value = "";
  await terapkanBahasa(nama);
});

pilihanBahasa.addEventListener("change", async () => {
  const nama = pilihanBahasa.value;
  if (!nama) {
    await terapkanBahasa(namaBerkas);
    return;
  }

  const nomor = ++nomorPermintaan;
  const hasil = await muatPilihan(nama);
  if (nomor !== nomorPermintaan || !hasil) return;
  pasangBahasa(view, hasil.support);
  status.setBahasa(hasil.label);
});

window.addEventListener("beforeunload", (e) => {
  if (adaPerubahan()) {
    e.preventDefault();
    e.returnValue = ""; // masih dibutuhkan sebagian browser
  }
});

async function terapkanBahasa(nama) {
  const nomor = ++nomorPermintaan;
  const { support, label } = await muatBahasa(nama);
  if (nomor !== nomorPermintaan) return; // sudah ada permintaan yang lebih baru
  pasangBahasa(view, support);
  status.setBahasa(label);
}
