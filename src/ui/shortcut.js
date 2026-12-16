// Pencocokan pintasan keyboard. Dipakai satu kali di main.js untuk semua
// perintah yang bisa diubah, sehingga tombol dan keyboard memakai registry
// perintah yang sama.

const NAMA_KUNCI = {
  esc: "Escape",
  escape: "Escape",
  space: "Space",
  " ": "Space",
  up: "ArrowUp",
  arrowup: "ArrowUp",
  down: "ArrowDown",
  arrowdown: "ArrowDown",
  left: "ArrowLeft",
  arrowleft: "ArrowLeft",
  right: "ArrowRight",
  arrowright: "ArrowRight",
  del: "Delete",
  delete: "Delete",
  backspace: "Backspace",
  return: "Enter",
  enter: "Enter",
  tab: "Tab",
  home: "Home",
  end: "End",
  pageup: "PageUp",
  pagedown: "PageDown",
  insert: "Insert",
};

const URUTAN_MODIFIER = ["Ctrl", "Shift", "Alt", "Meta"];

function namaKunci(teks) {
  const kecil = teks.toLowerCase();
  if (NAMA_KUNCI[kecil]) return NAMA_KUNCI[kecil];
  if (/^f([1-9]|1[0-2])$/.test(kecil)) return kecil.toUpperCase();
  if ([...teks].length === 1) return teks.toUpperCase();
  return null;
}

function pecahPintasan(teks) {
  const bagian = String(teks ?? "")
    .split("+")
    .map((bagian) => bagian.trim())
    .filter(Boolean);
  if (!bagian.length) return null;

  const kunci = namaKunci(bagian[bagian.length - 1]);
  if (!kunci) return null;

  const modifier = new Set();
  for (const bagianMod of bagian.slice(0, -1)) {
    const kecil = bagianMod.toLowerCase();
    if (kecil === "ctrl" || kecil === "control") modifier.add("Ctrl");
    else if (kecil === "shift") modifier.add("Shift");
    else if (kecil === "alt") modifier.add("Alt");
    else if (kecil === "meta" || kecil === "cmd" || kecil === "command") modifier.add("Meta");
    else if (kecil === "mod") modifier.add("Mod");
    else return null;
  }

  if (modifier.has("Mod")) {
    modifier.delete("Mod");
    const mac = typeof navigator !== "undefined" && /Mac/i.test(navigator.platform);
    modifier.add(mac ? "Meta" : "Ctrl");
  }

  // Tanpa modifier, satu huruf akan menangkap ketikan biasa di editor.
  if (modifier.size === 0 && [...kunci].length === 1) return null;

  return { modifier, kunci };
}

// Mengembalikan bentuk baku untuk ditampilkan, atau "" bila tidak valid.
export function normalisasiPintasan(teks) {
  const hasil = pecahPintasan(teks);
  if (!hasil) return "";

  const urut = URUTAN_MODIFIER.filter((nama) => hasil.modifier.has(nama));
  return [...urut, hasil.kunci].join("+");
}

// true bila event keyboard persis memenuhi pintasan. Kelebihan modifier
// dianggap tidak cocok, supaya Ctrl+S tidak ikut menangkap Ctrl+Shift+S.
export function cocokPintasan(event, teks) {
  const hasil = pecahPintasan(teks);
  if (!hasil) return false;

  const ditekan = {
    Ctrl: Boolean(event.ctrlKey),
    Shift: Boolean(event.shiftKey),
    Alt: Boolean(event.altKey),
    Meta: Boolean(event.metaKey),
  };

  for (const nama of URUTAN_MODIFIER) {
    if (hasil.modifier.has(nama) !== ditekan[nama]) return false;
  }

  // Shift mengubah angka menjadi simbol (!, @, ...), jadi kembalikan ke
  // angka aslinya agar "Ctrl+Shift+9" tetap bisa dicocokkan.
  const simbolAngka = {
    "!": "1", "@": "2", "#": "3", "$": "4", "%": "5",
    "^": "6", "&": "7", "*": "8", "(": "9", ")": "0",
  };
  let kunciEvent = event.key === " " ? "Space" : event.key;
  if (event.shiftKey && simbolAngka[kunciEvent]) kunciEvent = simbolAngka[kunciEvent];

  return kunciEvent.toLowerCase() === hasil.kunci.toLowerCase();
}
