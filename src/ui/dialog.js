// Dialog teks sederhana. window.prompt tidak didukung di Electron, jadi
// aplikasi memakai <dialog> sendiri agar berjalan sama di browser dan desktop.
export function mintaTeks({ judul, label, nilaiAwal = "", tombol = "Simpan" }) {
  return new Promise((selesai) => {
    const dialog = document.createElement("dialog");
    dialog.className = "dialog-aksara";

    const form = document.createElement("form");
    form.method = "dialog";

    const kepala = document.createElement("h2");
    kepala.textContent = judul;

    const labelEl = document.createElement("label");
    labelEl.className = "dialog-label";
    labelEl.textContent = label;

    const input = document.createElement("input");
    input.type = "text";
    input.value = nilaiAwal;
    input.autocomplete = "off";
    labelEl.append(input);

    const aksi = document.createElement("div");
    aksi.className = "dialog-aksi";

    const batal = document.createElement("button");
    batal.type = "submit";
    batal.value = "batal";
    batal.textContent = "Batal";

    const ok = document.createElement("button");
    ok.type = "submit";
    ok.value = "ok";
    ok.textContent = tombol;
    ok.className = "utama";

    aksi.append(batal, ok);
    form.append(kepala, labelEl, aksi);
    dialog.append(form);
    document.body.append(dialog);

    form.addEventListener("submit", (e) => {
      if (e.submitter?.value === "ok" && !input.value.trim()) {
        e.preventDefault();
        input.focus();
      }
    });

    dialog.addEventListener("close", () => {
      const hasil = dialog.returnValue === "ok" ? input.value.trim() : null;
      dialog.remove();
      selesai(hasil || null);
    });

    dialog.addEventListener("cancel", (e) => {
      e.preventDefault();
      dialog.close("batal");
    });

    dialog.showModal();
    input.focus();
    input.select();
  });
}
