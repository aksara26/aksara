# Ctrl+S menyimpan kembali file yang dibuka

## Tujuan

Di aplikasi desktop Electron, membuka file lalu menekan `Ctrl+S` harus memperbarui file yang sama, bukan meminta lokasi baru atau menghasilkan salinan. Tab baru yang belum pernah disimpan tetap membuka dialog Simpan Sebagai.

## Cakupan dan batasan

- Jalur buka file Electron menggunakan dialog native, mempertahankan path sebagai handle tab, dan mendukung pemilihan beberapa file.
- Izin akses proses utama hanya diberikan untuk file yang secara eksplisit dipilih pengguna.
- `Ctrl+S` menulis ke handle yang tersimpan; Simpan Sebagai tetap meminta path baru.
- Browser tetap memakai alur buka file yang ada. Batasan browser yang tidak dapat menulis ulang file asal tidak berubah.
- Penyimpanan sesi otomatis tetap hanya menyimpan sesi, bukan menulis isi editor ke disk.

## Pendekatan

1. Mempertahankan `<input type="file">` lalu menyimpan ulang pilihan terakhir tidak menyediakan path asal yang dapat ditulis; pendekatan ini tetap membuat Simpan Sebagai untuk file yang dibuka.
2. Memakai dialog buka native Electron dan mengembalikan handle file ke renderer. Ini mempertahankan path dan menggunakan jalur baca/tulis desktop yang sudah memiliki validasi izin; dipilih karena langsung menyelesaikan kasus Electron tanpa mengubah fallback browser.

## Pemeriksaan penerimaan

- Membuka file yang ada lalu menekan `Ctrl+S` berulang kali menulis ke path yang sama tanpa membuka dialog Simpan Sebagai.
- Membuka beberapa file memberi setiap tab handle yang tepat.
- Tab baru tetap membuka dialog Simpan Sebagai pada simpan pertama; Simpan Sebagai tetap meminta lokasi baru.
- Jalur yang tidak dipilih pengguna tetap ditolak oleh pemeriksaan izin desktop.
