# Hasil Pengujian Black-Box PeduliMasjid

Tanggal uji: 9 Desember 2026. Lingkungan: server lokal (FastAPI + Next.js dev server), browser berbasis Chromium.
Pengujian dilakukan melalui antarmuka web dengan dua akun takmir uji dan akses donatur tanpa login.
Kode kebutuhan mengikuti Tabel 2.4 (F-01 sampai F-08).

## A. Hasil pengujian fungsional

| Kode | Kebutuhan | Skenario uji | Hasil yang diharapkan | Hasil pengujian | Status |
|---|---|---|---|---|---|
| BB-01 | F-01 | Membuka dashboard tanpa login | Diarahkan ke halaman login | Diarahkan ke `/login` | Valid |
| BB-02 | F-01 | Login dengan email dan kata sandi kosong | Login ditolak, kolom wajib diisi | Browser menolak dengan pesan wajib isi pada kedua kolom | Valid |
| BB-03 | F-01 | Login dengan kata sandi salah | Login ditolak dengan pesan kesalahan | Muncul pesan "Email atau password salah." | Valid |
| BB-04 | F-01 | Login dengan email dan kata sandi benar | Masuk ke dashboard takmir | Masuk ke dashboard dengan nama takmir dan masjid | Valid |
| BB-05 | F-01 | Logout lalu membuka dashboard | Sesi berakhir, dashboard tidak dapat diakses | Kembali ke login; dashboard mengarah ke login | Valid |
| BB-06 | F-02 | Takmir tanpa masjid membuka form pengajuan | Pengajuan dicegah dan diarahkan mendaftarkan masjid | Muncul "Belum Ada Masjid Terdaftar" beserta tombol Daftarkan Masjid | Valid* |
| BB-07 | F-02 | Mendaftarkan masjid | Data masjid tersimpan dan tampil di profil | Tersimpan; profil dan header dashboard menampilkan masjid baru | Valid* |
| BB-08 | F-02 | Mengirim form pengajuan kosong | Pengajuan ditolak dengan pesan per kolom | Muncul 6 pesan: judul, target dana, tanggal, deskripsi, foto konteks, foto kerusakan | Valid |
| BB-09 | F-02 | Mengunggah hanya 2 foto kerusakan | Pengajuan ditolak | Muncul "Unggah 3 sampai 5 foto close-up kerusakan." | Valid |
| BB-10 | F-02 | Mengajukan kampanye saat masjid masih memiliki kampanye aktif | Pengajuan ditolak | Form diganti pesan "Masjid Anda Masih Memiliki Kampanye Aktif"; backend menolak dengan 409 | Valid* |
| BB-11 | F-03 | Foto konteks bukan masjid + 3 foto kerusakan | Ditolak Model A, Model B tidak dijalankan | Ditolak Model A (skor masjid 2,8%), Model B tidak dijalankan, tercatat sebagai kampanye ditolak | Valid |
| BB-12 | F-03 | Foto masjid + 3 foto close-up dinding utuh | Lolos Model A, ditolak Model B | Skor masjid 99,6%; rata-rata P(Rusak) 0,2%; ditolak Model B dengan alasan "Kerusakan tidak terdeteksi pada foto." | Valid |
| BB-13 | F-03 | Foto masjid + 4 foto close-up kerusakan | Kampanye aktif dan tampil di halaman publik | Skor masjid 99,6%; rata-rata P(Rusak) 99,5%; kampanye aktif dan tampil di `/campaigns` | Valid |
| BB-14 | F-04 | Membandingkan skor model di panel hasil, kartu, detail, dan halaman donasi | Semua halaman menampilkan skor hasil model | Panel, kartu, detail, dan halaman donasi menampilkan skor yang sama (99,5%) | Valid* |
| BB-15 | F-04 | Membuka daftar kampanye publik setelah BB-11 dan BB-12 | Kampanye ditolak tidak tampil | Hanya kampanye aktif yang tampil | Valid |
| BB-16 | F-05 | Donasi Rp 5.000 | Donasi ditolak (minimal Rp 10.000) | Tombol nonaktif; muncul "Minimal donasi adalah Rp 10.000" | Valid |
| BB-17 | F-05 | Donasi Rp 75.000 tanpa nama dan tanpa opsi anonim | Donasi ditolak dengan pesan | Muncul "Nama donatur wajib diisi atau pilih 'Sembunyikan nama saya'" | Valid |
| BB-18 | F-05 | Donasi Rp 75.000 atas nama donatur | Donasi tercatat dan dana terkumpul bertambah | Tercatat dengan hash transaksi; dana terkumpul Rp 75.000; muncul di buku kas | Valid |
| BB-19 | F-05 | Donasi Rp 50.000 dengan opsi sembunyikan nama | Tercatat sebagai "Hamba Allah" | Tercatat "Donasi dari Hamba Allah" | Valid |
| BB-20 | F-06 | Pencairan tanpa foto nota | Pencairan tidak dapat disimpan | Tombol simpan nonaktif sampai nota diunggah | Valid |
| BB-21 | F-06 | Pencairan Rp 200.000 dengan saldo Rp 125.000 | Pencairan ditolak | Muncul "Melebihi saldo", tombol nonaktif | Valid |
| BB-22 | F-06 | Pencairan Rp 5.000 | Pencairan ditolak (minimal Rp 10.000) | Tombol simpan nonaktif | Valid |
| BB-23 | F-06 | Pencairan Rp 40.000 dengan foto nota | Tercatat sebagai blok baru dengan hash nota | Terkunci di Blok #011; hash nota yang dihitung browser sama dengan yang disimpan server | Valid |
| BB-24 | F-07 | Memeriksa rantai blok kampanye uji | Tiap blok memiliki hash; Prev menunjuk blok sebelumnya pada kampanye yang sama | Rantai #009 → #010 → #011, blok pertama menunjuk nilai awal (genesis) | Valid |
| BB-25 | F-07 | Inspeksi Blok #011 di halaman audit | Hash dihitung ulang di browser dan cocok | Payload ditampilkan; hasil "Cocok dengan hash tersimpan" | Valid |
| BB-26 | F-07 | Membuka foto nota dari halaman audit | Foto nota tampil | Foto nota tampil | Valid |
| BB-27 | F-07 | Melacak hash di portal audit: hash asli, hash acak, input pendek, nomor blok | Hanya blok asli yang ditemukan | Hash asli dan nomor blok ditemukan; hash acak dan input < 8 karakter "Transaksi Tidak Ditemukan" | Valid* |
| BB-28 | F-08 | Membuka audit kampanye dengan data utuh | Seluruh blok cocok, tanpa red flag | "Seluruh 3 blok cocok setelah dihitung ulang dan rantainya utuh." | Valid |
| BB-29 | F-08 | Mengubah nominal Blok #010 langsung di database (Rp 50.000 → Rp 500.000) | Kampanye diberi red flag | Red flag muncul di kartu, detail, halaman donasi, dan audit; Blok #010 berstatus "Isi berubah" | Valid |
| BB-30 | F-08 | Berdonasi ke kampanye yang diberi red flag | Donasi tetap bisa setelah konfirmasi peringatan | Tombol donasi aktif setelah kotak konfirmasi dicentang | Valid |
| BB-31 | F-08 | Mengembalikan nominal Blok #010 ke nilai asli | Red flag hilang | Status integritas kembali utuh | Valid |

*Valid setelah perbaikan; lihat bagian C.

Ringkasan: 31 skenario diuji, seluruhnya valid. 5 skenario (BB-06, BB-07, BB-10, BB-14, BB-27) baru valid setelah cacat yang ditemukan diperbaiki.

## B. Pengujian non-fungsional

| Parameter | Cara pengukuran | Hasil |
|---|---|---|
| Waktu prediksi model | `python -m scripts.ukur_waktu_inferensi --runs 30` (19 Des 2026): 30 pengajuan dari foto 16 kampanye, 1 foto konteks + rata-rata 3,9 foto kerusakan | Model A rata-rata 235 ms; Model B rata-rata 426 ms (median 333 ms); total rata-rata 661 ms (median 560 ms, persentil 95 648 ms). Pemuatan model saat server dinyalakan 16,3 detik (sekali). Rincian di `hasil-uji-waktu-inferensi.md`. |
| Waktu pengajuan kampanye | Dari klik "Ajukan" sampai hasil tampil di web | 1,2–2,2 detik (termasuk unggah foto) |
| Waktu verifikasi rantai | Permintaan `GET /campaigns/{id}/ledger/verify`, 5 kali | Rata-rata 217 ms (3 blok, termasuk hash file nota) |
| Integritas data | Uji manipulasi (lihat `hasil-uji-manipulasi.md`), rumus hash versi 3 | S01–S14 terdeteksi 420/420, salah tuduh 0/510 |
| Responsivitas | Viewport 375×812 (ponsel) | Halaman kampanye, detail, donasi, audit, dashboard, dan form pencairan tampil tanpa geser ke samping (setelah perbaikan) Diulang 19 Des 2026: beranda, daftar kampanye, detail, donasi, audit, login, dan dashboard takmir tanpa geser ke samping (lebar dokumen 375 px). |
| Kompatibilitas browser | Chromium | Berjalan. Mozilla Firefox dan Microsoft Edge belum diuji. |

## C. Uji tambahan setelah revisi pembimbing (19 Desember 2026)

Otorisasi diuji langsung ke API lokal dengan akun takmir kedua yang tidak memiliki kampanye #3. Transaksi bersamaan diuji dengan uji otomatis `test_concurrent_transactions_cannot_fork_chain`.

| Kode | Kebutuhan | Skenario uji | Hasil yang diharapkan | Hasil pengujian | Status |
|---|---|---|---|---|---|
| BB-32 | F-01 | Mencatat pencairan tanpa login | Ditolak | 401 `NOT_AUTHENTICATED` "Silakan login terlebih dahulu." | Valid |
| BB-33 | F-06 | Takmir lain mencatat pencairan pada kampanye yang bukan miliknya | Ditolak, kampanye tidak terlihat | 404 `CAMPAIGN_NOT_FOUND` | Valid |
| BB-34 | F-02 | Takmir lain membuka detail kampanye takmir lain di dashboard | Ditolak | 404 `CAMPAIGN_NOT_FOUND` | Valid |
| BB-35 | F-01 | Memakai token palsu | Ditolak | 401 `INVALID_TOKEN` "Token tidak valid atau kedaluwarsa." | Valid |
| BB-36 | F-07 | Dua transaksi membaca blok terakhir yang sama secara bersamaan | Transaksi kedua ditolak, rantai tidak bercabang | 409 `LEDGER_CONFLICT`; rantai tetap valid; dana terkumpul tidak bertambah; transaksi ulang berhasil | Valid |
| BB-37 | F-07 | Donasi ke kampanye #11 dengan pesan berisi karakter `\|` dan `\\`, lalu inspeksi blok di halaman audit | Hash versi 3 dihitung ulang di browser dan cocok | Blok #013: payload v3 memuat nama, metode pembayaran, dan pesan yang di-escape; "Cocok dengan hash tersimpan" | Valid |

## D. Cacat yang ditemukan dan diperbaiki

| No | Temuan | Dampak | Perbaikan |
|---|---|---|---|
| 1 | Aturan satu kampanye aktif per masjid hanya diperiksa di frontend | Saat daftar kampanye gagal dimuat (database terkunci), masjid dapat memiliki dua kampanye aktif | Backend menolak pengajuan dengan 409 `ACTIVE_CAMPAIGN_EXISTS` sebelum model dijalankan |
| 2 | Tombol "Daftarkan Masjid" mengarah ke halaman yang tidak ada (404) | Takmir tanpa masjid tidak dapat mendaftarkan masjid dari dashboard | Halaman `/dashboard/mosques/create` dibuat |
| 3 | Halaman donasi menampilkan teks tetap "Rusak Berat / AI 94%" | Skor AI yang tampil tidak berasal dari model | Diganti rata-rata P(Rusak) kampanye |
| 4 | Portal `/audit` memakai data contoh, selalu "100% Rantai Valid", dan pencarian hash mengarang hasil "VALID" untuk input apa pun | Donatur dapat tertipu oleh status integritas palsu | Portal memakai data kampanye dan buku kas asli; pencarian hanya menemukan blok yang benar-benar ada |
| 5 | Navbar publik dan dashboard takmir melebar di ponsel | Logo tersembunyi dan halaman bisa digeser ke samping | Tata letak responsif diperbaiki |
| 6 | Nama donatur, metode pembayaran, dan uraian transaksi tidak termasuk rumus hash | Ketiganya dapat diubah di database tanpa terdeteksi | Rumus hash versi 3 memasukkan nama donatur, metode pembayaran, dan uraian; blok versi 2 tetap diverifikasi dengan rumus lamanya |
| 7 | Dua transaksi bersamaan yang bentrok nomor blok menghasilkan error 500 | Pengguna melihat galat server tanpa penjelasan | Bentrok dikembalikan sebagai 409 `LEDGER_CONFLICT` dengan pesan untuk mengulang |
