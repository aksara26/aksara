import { kotor } from "./model.js";

export function buatTabBar(elemen, { onPilih, onTutup }) {
  return {
    gambar(tabs, idAktif) {
      elemen.replaceChildren(
        ...tabs.map((tab) => {
          const tombol = document.createElement("button");
          tombol.type = "button";
          tombol.className = "tab";
          tombol.setAttribute("role", "tab");
          tombol.setAttribute("aria-selected", String(tab.id === idAktif));
          tombol.title = tab.nama;
          if (tab.id === idAktif) tombol.classList.add("aktif");
          if (kotor(tab)) tombol.classList.add("kotor");

          const nama = document.createElement("span");
          nama.className = "tab-nama";
          nama.textContent = tab.nama;

          const silang = document.createElement("span");
          silang.className = "tab-tutup";
          silang.textContent = "×";
          silang.setAttribute("role", "button");
          silang.setAttribute("aria-label", `Tutup ${tab.nama}`);
          silang.tabIndex = -1;
          silang.addEventListener("click", (e) => {
            e.stopPropagation();
            onTutup(tab.id);
          });

          tombol.append(nama, silang);
          tombol.addEventListener("click", () => onPilih(tab.id));
          return tombol;
        }),
      );
    },
  };
}
