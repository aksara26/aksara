export function buatStatus(elemen) {
  const data = {
    berkas: "untitled.txt",
    bahasa: "Teks biasa",
    kotor: false,
    baris: 1,
    kolom: 1,
  };

  function gambar() {
    const tanda = data.kotor ? "● " : "";
    elemen.textContent = `${tanda}${data.berkas} · ${data.bahasa} · ${data.baris}:${data.kolom}`;
    elemen.title = data.kotor ? "Ada perubahan yang belum diunduh" : "";
  }

  gambar();

  return {
    setBerkas(nama) {
      data.berkas = nama;
      gambar();
    },
    setBahasa(nama) {
      data.bahasa = nama;
      gambar();
    },
    setKotor(kotor) {
      data.kotor = kotor;
      gambar();
    },
    setKursor(baris, kolom) {
      data.baris = baris;
      data.kolom = kolom;
      gambar();
    },
  };
}
