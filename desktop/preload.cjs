const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("aksaraDesktop", {
  versi: () => ipcRenderer.invoke("desktop:versi"),
  pilihFolder: () => ipcRenderer.invoke("desktop:pilih-folder"),
  pilihSimpan: (nama) => ipcRenderer.invoke("desktop:pilih-simpan", nama),
  daftar: (jalur) => ipcRenderer.invoke("desktop:daftar", jalur),
  baca: (jalur) => ipcRenderer.invoke("desktop:baca", jalur),
  tulis: (jalur, teks) => ipcRenderer.invoke("desktop:tulis", jalur, teks),
  buatFile: (folder, nama) => ipcRenderer.invoke("desktop:buat-file", folder, nama),
  hapus: (jalur, rekursif) => ipcRenderer.invoke("desktop:hapus", jalur, rekursif),
  ubahNama: (jalur, namaBaru) => ipcRenderer.invoke("desktop:ubah-nama", jalur, namaBaru),
});
