// Pesan singkat di pojok bawah. Dipakai untuk hasil format, plugin, dan
// kesalahan ringan yang tidak perlu memblokir pekerjaan pengguna.

let wadah = null;

function pastikanWadah() {
  if (wadah?.isConnected) return wadah;
  wadah = document.createElement("div");
  wadah.className = "toast-wadah";
  wadah.setAttribute("aria-live", "polite");
  document.body.append(wadah);
  return wadah;
}

export function tampilkanPesan(teks, { galat = false, lama = 2800 } = {}) {
  const kotak = pastikanWadah();

  const pesan = document.createElement("div");
  pesan.className = galat ? "toast galat" : "toast";
  pesan.setAttribute("role", "status");
  pesan.textContent = teks;
  kotak.append(pesan);

  // Batasi tumpukan agar pesan lama tidak menutupi editor.
  while (kotak.children.length > 3) kotak.firstElementChild.remove();

  setTimeout(() => pesan.remove(), Math.max(1200, lama));
}
