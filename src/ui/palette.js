// Command palette (Ctrl+Shift+P). Daftar perintah diambil dari registry, jadi
// perintah bawaan dan perintah dari plugin muncul di tempat yang sama.

import { jalankanPerintah, semuaPerintah, saringPerintah } from "../commands/registry.js";

export function buatPalette({ onPesan = () => {} } = {}) {
  const dialog = document.createElement("dialog");
  dialog.className = "palet";
  dialog.setAttribute("aria-label", "Command palette");

  const kotak = document.createElement("div");
  kotak.className = "palet-kotak";

  const input = document.createElement("input");
  input.className = "palet-input";
  input.type = "text";
  input.autocomplete = "off";
  input.spellcheck = false;
  input.placeholder = "Ketik nama perintah…";

  const daftarEl = document.createElement("ul");
  daftarEl.className = "palet-daftar";
  daftarEl.setAttribute("role", "listbox");

  const petunjuk = document.createElement("p");
  petunjuk.className = "palet-petunjuk";
  petunjuk.textContent = "↑↓ pilih · Enter jalankan · Esc tutup";

  kotak.append(input, daftarEl, petunjuk);
  dialog.append(kotak);
  document.body.append(dialog);

  let hasil = [];
  let aktif = 0;

  function tandai() {
    const tombol = [...daftarEl.querySelectorAll(".palet-item")];
    tombol.forEach((el, i) => {
      const terpilih = i === aktif;
      el.classList.toggle("terpilih", terpilih);
      el.setAttribute("aria-selected", terpilih ? "true" : "false");
    });
    tombol[aktif]?.scrollIntoView({ block: "nearest" });
  }

  function gambar() {
    hasil = saringPerintah(semuaPerintah(), input.value);
    if (aktif >= hasil.length) aktif = Math.max(0, hasil.length - 1);
    daftarEl.replaceChildren();

    if (!hasil.length) {
      const kosong = document.createElement("li");
      kosong.className = "palet-kosong";
      kosong.textContent = "Tidak ada perintah yang cocok.";
      daftarEl.append(kosong);
      return;
    }

    hasil.forEach((perintah, i) => {
      const li = document.createElement("li");
      const tombol = document.createElement("button");
      tombol.type = "button";
      tombol.className = "palet-item";
      tombol.dataset.id = perintah.id;
      tombol.setAttribute("role", "option");

      const label = document.createElement("span");
      label.className = "palet-label";
      label.textContent = perintah.label;

      const pintasan = document.createElement("span");
      pintasan.className = "palet-pintasan";
      pintasan.textContent = perintah.pintasan;

      tombol.append(label, pintasan);
      tombol.addEventListener("mousemove", () => {
        if (aktif === i) return;
        aktif = i;
        tandai();
      });
      tombol.addEventListener("click", () => jalankan(i));
      li.append(tombol);
      daftarEl.append(li);
    });

    tandai();
  }

  function jalankan(i) {
    const perintah = hasil[i];
    if (!perintah) return;

    dialog.close();

    // Jalankan setelah dialog benar-benar tertutup, supaya dialog lain yang
    // dibuka perintah tidak bertabrakan dengan modal palette.
    setTimeout(async () => {
      try {
        await jalankanPerintah(perintah.id);
      } catch (galat) {
        onPesan(`Perintah gagal: ${galat?.message ?? galat}`);
      }
    }, 0);
  }

  input.addEventListener("input", () => {
    aktif = 0;
    gambar();
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!hasil.length) return;
      aktif = (aktif + 1) % hasil.length;
      tandai();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!hasil.length) return;
      aktif = (aktif - 1 + hasil.length) % hasil.length;
      tandai();
    } else if (e.key === "Enter") {
      e.preventDefault();
      jalankan(aktif);
    }
  });

  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });

  dialog.addEventListener("close", () => {
    input.value = "";
    daftarEl.replaceChildren();
    hasil = [];
    aktif = 0;
  });

  return {
    buka() {
      if (dialog.open) return;
      input.value = "";
      aktif = 0;
      gambar();
      dialog.showModal();
      input.focus();
    },
    tutup() {
      if (dialog.open) dialog.close();
    },
    get terbuka() {
      return dialog.open;
    },
  };
}
