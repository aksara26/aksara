// Dialog pengaturan. Menerima nilai awal dan mengembalikan hasil lewat
// onSimpan. Validasi angka dilakukan lagi oleh normalisasiPengaturan.

export function bukaPengaturan({ nilai, onSimpan }) {
  const dialog = document.createElement("dialog");
  dialog.className = "dialog-aksara pengaturan-aksara";
  dialog.setAttribute("aria-label", "Pengaturan editor");

  const form = document.createElement("form");
  form.method = "dialog";

  const judul = document.createElement("h2");
  judul.textContent = "Pengaturan editor";

  const barisFont = document.createElement("label");
  barisFont.className = "baris-pengaturan";
  const labelFont = document.createElement("span");
  labelFont.textContent = "Ukuran font (px)";
  const inputFont = document.createElement("input");
  inputFont.type = "number";
  inputFont.name = "ukuranFont";
  inputFont.min = "10";
  inputFont.max = "24";
  inputFont.step = "1";
  inputFont.value = String(nilai.ukuranFont);
  barisFont.append(labelFont, inputFont);

  const barisTab = document.createElement("label");
  barisTab.className = "baris-pengaturan";
  const labelTab = document.createElement("span");
  labelTab.textContent = "Lebar tab (spasi)";
  const inputTab = document.createElement("input");
  inputTab.type = "number";
  inputTab.name = "ukuranTab";
  inputTab.min = "1";
  inputTab.max = "8";
  inputTab.step = "1";
  inputTab.value = String(nilai.ukuranTab);
  barisTab.append(labelTab, inputTab);

  const barisBungkus = document.createElement("label");
  barisBungkus.className = "baris-pengaturan baris-centang";
  const inputBungkus = document.createElement("input");
  inputBungkus.type = "checkbox";
  inputBungkus.name = "bungkusBaris";
  inputBungkus.checked = Boolean(nilai.bungkusBaris);
  const labelBungkus = document.createElement("span");
  labelBungkus.textContent = "Bungkus baris panjang (word wrap)";
  barisBungkus.append(inputBungkus, labelBungkus);

  const catatan = document.createElement("p");
  catatan.className = "catatan-pengaturan";
  catatan.textContent = "Pengaturan disimpan di perangkat ini dan langsung berlaku.";

  const aksi = document.createElement("div");
  aksi.className = "dialog-aksi";

  const batal = document.createElement("button");
  batal.type = "button";
  batal.textContent = "Batal";
  batal.addEventListener("click", () => dialog.close());

  const simpan = document.createElement("button");
  simpan.type = "submit";
  simpan.className = "utama";
  simpan.textContent = "Simpan";

  aksi.append(batal, simpan);
  form.append(judul, barisFont, barisTab, barisBungkus, catatan, aksi);
  dialog.append(form);
  document.body.append(dialog);

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    onSimpan({
      ukuranFont: inputFont.value,
      ukuranTab: inputTab.value,
      bungkusBaris: inputBungkus.checked,
    });
    dialog.close();
  });

  dialog.addEventListener("close", () => dialog.remove());
  dialog.showModal();
  inputFont.focus();
  inputFont.select();
  return dialog;
}
