# Hasil Pengujian Keandalan Deteksi Manipulasi Hash Chain

Dibuat oleh `python -m scripts.uji_manipulasi --trials 30 --seed 2026`. Setiap skenario memakai database dan folder nota sementara yang baru berisi 2 kampanye dengan transaksi berselang-seling; manipulasi dilakukan langsung pada database/berkas, lalu verifikasi rantai dijalankan untuk setiap kampanye.

Rumus blok: `H_N = SHA-256("v3|i_N|t_N|p_N|k_N|a_N|n_N|m_N|u_N|r_N|H_N-1")` (n_N = nama donatur, m_N = metode pembayaran, u_N = uraian/pesan; karakter \\ dan | di dalamnya di-escape), dengan H_N-1 = hash blok sebelumnya **pada kampanye yang sama** (rantai per kampanye). Verifikasi menghitung ulang H_N, mencocokkan previous_hash dengan blok sebelum dan sesudahnya di kampanye itu, serta menghitung ulang SHA-256 file nota (r_N). Kampanye dengan blok yang tidak cocok diberi **red flag**.

*Terdeteksi* = kampanye yang dimanipulasi ter-flag. *Salah tuduh* = kampanye lain yang ikut ter-flag padahal datanya tidak diubah (pada S04, kampanye tujuan ikut dihitung sebagai kampanye yang dimanipulasi).

## A. Skenario manipulasi (blok target di tengah rantai kampanye)

| Kode | Skenario | Objek dimanipulasi | Blok | Diharapkan | Hasil | Salah tuduh | Status yang dilaporkan |
|---|---|---|---|---|---|---|---|
| S01 | Ubah nominal transaksi | kolom amount | #7 (EXPENSE) | Terdeteksi | Terdeteksi | 0 | K2: #7 HASH_MISMATCH |
| S02 | Ubah waktu transaksi | kolom timestamp | #6 (EXPENSE) | Terdeteksi | Terdeteksi | 0 | K1: #6 HASH_MISMATCH |
| S03 | Ubah jenis transaksi | kolom transaction_type | #6 (DONATION) | Terdeteksi | Terdeteksi | 0 | K2: #6 HASH_MISMATCH |
| S04 | Pindahkan transaksi ke kampanye lain | kolom proposal_id | #6 (EXPENSE) | Terdeteksi | Terdeteksi | 0 | K1: #5 NEXT_LINK_BROKEN, #7 PREV_LINK_BROKEN; K2: #2 NEXT_LINK_BROKEN, #6 PREV_LINK_BROKEN, #8 PREV_LINK_BROKEN |
| S05 | Ubah hash nota di database | kolom receipt_hash | #6 (EXPENSE) | Terdeteksi | Terdeteksi | 0 | K2: #6 HASH_MISMATCH |
| S06 | Ganti file foto nota | file nota di server | #9 (EXPENSE) | Terdeteksi | Terdeteksi | 0 | K2: #9 RECEIPT_MISMATCH |
| S07 | Hapus file foto nota | file nota di server | #8 (EXPENSE) | Terdeteksi | Terdeteksi | 0 | K1: #8 RECEIPT_MISSING |
| S08 | Ubah nominal lalu hitung ulang hash blok | amount + current_hash | #6 (DONATION) | Terdeteksi | Terdeteksi | 0 | K1: #6 NEXT_LINK_BROKEN, #8 PREV_LINK_BROKEN |
| S09 | Ubah previous_hash | kolom previous_hash | #6 (EXPENSE) | Terdeteksi | Terdeteksi | 0 | K2: #5 NEXT_LINK_BROKEN, #6 PREV_LINK_BROKEN |
| S10 | Ubah current_hash | kolom current_hash | #6 (EXPENSE) | Terdeteksi | Terdeteksi | 0 | K1: #6 HASH_MISMATCH, #9 PREV_LINK_BROKEN |
| S11 | Hapus blok di tengah rantai | baris transaksi | #6 (DONATION) | Terdeteksi | Terdeteksi | 0 | K1: #4 NEXT_LINK_BROKEN, #7 PREV_LINK_BROKEN |
| S12 | Ubah nama donatur | kolom donor_name | #7 (DONATION) | Terdeteksi | Terdeteksi | 0 | K1: #7 HASH_MISMATCH |
| S13 | Ubah uraian / pesan transaksi | kolom donor_message | #6 (DONATION) | Terdeteksi | Terdeteksi | 0 | K2: #6 HASH_MISMATCH |
| S14 | Ubah metode pembayaran | kolom payment_method | #7 (EXPENSE) | Terdeteksi | Terdeteksi | 0 | K2: #7 HASH_MISMATCH |
| L01 | Ubah nominal blok terakhir kampanye lalu hitung ulang hash-nya | amount + current_hash | #11 (EXPENSE) | Tidak terdeteksi | Tidak terdeteksi | 0 | semua VALID |
| L02 | Hapus blok terakhir kampanye | baris transaksi | #10 (DONATION) | Tidak terdeteksi | Tidak terdeteksi | 0 | semua VALID |
| L03 | Ubah nominal lalu hitung ulang hash seluruh blok sesudahnya di kampanye itu | seluruh rantai sesudahnya | #6 (EXPENSE) | Tidak terdeteksi | Tidak terdeteksi | 0 | semua VALID |

## B. Tingkat deteksi (30 ulangan acak per skenario)

Blok target, nilai pengganti, dan susunan rantai diacak tiap ulangan.

| Kode | Skenario | Terdeteksi | Tingkat deteksi | Salah tuduh | Rata-rata waktu verifikasi |
|---|---|---|---|---|---|
| S01 | Ubah nominal transaksi | 30/30 | 100% | 0/30 | 12.4 ms |
| S02 | Ubah waktu transaksi | 30/30 | 100% | 0/30 | 12.3 ms |
| S03 | Ubah jenis transaksi | 30/30 | 100% | 0/30 | 12.1 ms |
| S04 | Pindahkan transaksi ke kampanye lain | 30/30 | 100% | 0/30 | 10.0 ms |
| S05 | Ubah hash nota di database | 30/30 | 100% | 0/30 | 11.4 ms |
| S06 | Ganti file foto nota | 30/30 | 100% | 0/30 | 19.5 ms |
| S07 | Hapus file foto nota | 30/30 | 100% | 0/30 | 16.1 ms |
| S08 | Ubah nominal lalu hitung ulang hash blok | 30/30 | 100% | 0/30 | 10.8 ms |
| S09 | Ubah previous_hash | 30/30 | 100% | 0/30 | 11.4 ms |
| S10 | Ubah current_hash | 30/30 | 100% | 0/30 | 11.0 ms |
| S11 | Hapus blok di tengah rantai | 30/30 | 100% | 0/30 | 10.7 ms |
| S12 | Ubah nama donatur | 30/30 | 100% | 0/30 | 12.9 ms |
| S13 | Ubah uraian / pesan transaksi | 30/30 | 100% | 0/30 | 11.4 ms |
| S14 | Ubah metode pembayaran | 30/30 | 100% | 0/30 | 11.3 ms |
| L01 | Ubah nominal blok terakhir kampanye lalu hitung ulang hash-nya | 0/30 | 0% | 0/30 | 12.0 ms |
| L02 | Hapus blok terakhir kampanye | 0/30 | 0% | 0/30 | 11.0 ms |
| L03 | Ubah nominal lalu hitung ulang hash seluruh blok sesudahnya di kampanye itu | 0/30 | 0% | 0/30 | 12.8 ms |

Skenario S01–S14 terdeteksi **420/420 (100.0%)**. Salah tuduh (kampanye lain ikut ter-flag): **0/510 ulangan**.

## C. Batasan (skenario yang memang tidak terdeteksi)

| Kode | Skenario | Penjelasan |
|---|---|---|
| L01 | Ubah nominal blok terakhir kampanye lalu hitung ulang hash-nya | Belum ada blok sesudahnya di kampanye itu yang menyimpan hash lama. |
| L02 | Hapus blok terakhir kampanye | Tidak ada blok sesudahnya di kampanye itu yang kehilangan pendahulu. |
| L03 | Ubah nominal lalu hitung ulang hash seluruh blok sesudahnya di kampanye itu | Rantai disusun ulang secara konsisten; butuh salinan hash di luar database (anchoring). |
