const NAMA_DB = "aksara";
const NAMA_TABEL = "sesi";
const KUNCI = "terakhir";
const VERSI = 1;

let janjiDb = null;

function bukaDb() {
  if (!janjiDb) {
    janjiDb = new Promise((selesai, gagal) => {
      const permintaan = indexedDB.open(NAMA_DB, VERSI);
      permintaan.onupgradeneeded = () => {
        const db = permintaan.result;
        if (!db.objectStoreNames.contains(NAMA_TABEL)) {
          db.createObjectStore(NAMA_TABEL);
        }
      };
      permintaan.onsuccess = () => selesai(permintaan.result);
      permintaan.onerror = () => gagal(permintaan.error);
    });
  }
  return janjiDb;
}

async function jalankan(mode, fn) {
  const db = await bukaDb();
  return new Promise((selesai, gagal) => {
    const tx = db.transaction(NAMA_TABEL, mode);
    const permintaan = fn(tx.objectStore(NAMA_TABEL));
    tx.oncomplete = () => selesai(permintaan ? permintaan.result : undefined);
    tx.onerror = () => gagal(tx.error);
    tx.onabort = () => gagal(tx.error);
  });
}

export async function simpanSesi(data) {
  try {
    await jalankan("readwrite", (tabel) => tabel.put(data, KUNCI));
  } catch (galat) {
    // File handle tidak selalu bisa disimpan. Simpan sisanya saja.
    if (galat?.name !== "DataCloneError") throw galat;
    const tanpaHandle = {
      ...data,
      tabs: data.tabs.map(({ handle, ...sisa }) => sisa),
    };
    await jalankan("readwrite", (tabel) => tabel.put(tanpaHandle, KUNCI));
  }
}

export async function muatSesi() {
  try {
    return await jalankan("readonly", (tabel) => tabel.get(KUNCI));
  } catch {
    return null;
  }
}
