// Registry perintah. Command palette dan plugin mendaftar ke sini, sedangkan
// tombol serta pintasan keyboard memanggil perintah lewat id yang sama.

const daftar = [];

export function daftarkanPerintah({ id, label, jalan, pintasan = "", keterangan = "" }) {
  if (typeof id !== "string" || !id.trim()) {
    throw new Error("Perintah butuh id.");
  }
  if (typeof jalan !== "function") {
    throw new Error(`Perintah "${id}" butuh fungsi jalan.`);
  }

  const baru = {
    id,
    label: String(label || id),
    jalan,
    pintasan,
    keterangan,
  };

  const lama = daftar.find((p) => p.id === id);
  if (lama) {
    Object.assign(lama, baru);
  } else {
    daftar.push(baru);
  }
  return baru;
}

export function semuaPerintah() {
  return [...daftar];
}

export function cariPerintah(id) {
  return daftar.find((p) => p.id === id) ?? null;
}

// Dipakai saat plugin dilepas: perintah miliknya harus hilang dari palette
// tanpa perlu memuat ulang halaman.
export function hapusPerintahDenganAwalan(awalan) {
  let jumlah = 0;
  for (let i = daftar.length - 1; i >= 0; i -= 1) {
    if (daftar[i].id.startsWith(awalan)) {
      daftar.splice(i, 1);
      jumlah += 1;
    }
  }
  return jumlah;
}

export async function jalankanPerintah(id) {
  const perintah = cariPerintah(id);
  if (!perintah) throw new Error(`Perintah "${id}" tidak ditemukan.`);
  return perintah.jalan();
}

// Semua kata pada pencarian harus muncul di label atau keterangan. Urutan kata
// tidak penting, jadi "format dokumen" tetap menemukan "Format dokumen".
export function saringPerintah(perintah, kata) {
  const bagian = String(kata || "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  if (!bagian.length) return [...perintah];

  const cocok = perintah.filter((p) => {
    const teks = `${p.label} ${p.keterangan}`.toLowerCase();
    return bagian.every((b) => teks.includes(b));
  });

  // Perintah yang cocok lewat label didahulukan, lalu label terpendek. Tanpa
  // ini, dua perintah dari plugin yang sama bisa sama-sama muncul hanya karena
  // nama plugin ada di keterangan.
  return cocok.sort((a, b) => {
    const labelA = a.label.toLowerCase();
    const labelB = b.label.toLowerCase();
    const cocokLabelA = bagian.every((kata) => labelA.includes(kata)) ? 0 : 1;
    const cocokLabelB = bagian.every((kata) => labelB.includes(kata)) ? 0 : 1;
    if (cocokLabelA !== cocokLabelB) return cocokLabelA - cocokLabelB;
    return labelA.length - labelB.length;
  });
}
