# Hasil Pengujian Keandalan Deteksi Manipulasi Hash Chain

Dibuat oleh `python -m scripts.uji_manipulasi --trials 30 --seed 2026`. Setiap skenario memakai database dan folder nota sementara yang baru; manipulasi dilakukan langsung pada database/berkas, lalu verifikasi rantai dijalankan untuk semua kampanye.

Rumus blok: `H_N = SHA-256("v2|i_N|t_N|p_N|k_N|a_N|r_N|H_N-1")`. Verifikasi menghitung ulang H_N, mencocokkan previous_hash dengan blok sebelumnya dan sesudahnya, serta menghitung ulang SHA-256 file nota (r_N).

## A. Skenario manipulasi (blok target di tengah rantai)

| Kode | Skenario | Objek dimanipulasi | Blok | Diharapkan | Hasil | Status yang dilaporkan |
|---|---|---|---|---|---|---|
| S01 | Ubah nominal transaksi | kolom amount | #6 (DONATION) | Terdeteksi | Terdeteksi | #6 HASH_MISMATCH |
| S02 | Ubah waktu transaksi | kolom timestamp | #6 (EXPENSE) | Terdeteksi | Terdeteksi | #6 HASH_MISMATCH |
| S03 | Ubah jenis transaksi | kolom transaction_type | #6 (DONATION) | Terdeteksi | Terdeteksi | #6 HASH_MISMATCH |
| S04 | Pindahkan transaksi ke kampanye lain | kolom proposal_id | #6 (EXPENSE) | Terdeteksi | Terdeteksi | #6 HASH_MISMATCH |
| S05 | Ubah hash nota di database | kolom receipt_hash | #6 (EXPENSE) | Terdeteksi | Terdeteksi | #6 HASH_MISMATCH |
| S06 | Ganti file foto nota | file nota di server | #9 (EXPENSE) | Terdeteksi | Terdeteksi | #9 RECEIPT_MISMATCH |
| S07 | Hapus file foto nota | file nota di server | #8 (EXPENSE) | Terdeteksi | Terdeteksi | #8 RECEIPT_MISSING |
| S08 | Ubah nominal lalu hitung ulang hash blok | amount + current_hash | #6 (DONATION) | Terdeteksi | Terdeteksi | #6 NEXT_LINK_BROKEN, #7 PREV_LINK_BROKEN |
| S09 | Ubah previous_hash | kolom previous_hash | #6 (EXPENSE) | Terdeteksi | Terdeteksi | #5 NEXT_LINK_BROKEN, #6 PREV_LINK_BROKEN |
| S10 | Ubah current_hash | kolom current_hash | #6 (EXPENSE) | Terdeteksi | Terdeteksi | #6 HASH_MISMATCH, #7 PREV_LINK_BROKEN |
| S11 | Hapus blok di tengah rantai | baris transaksi | #6 (DONATION) | Terdeteksi | Terdeteksi | #7 PREV_LINK_BROKEN |
| L01 | Ubah nama donatur | kolom donor_name | #6 (EXPENSE) | Tidak terdeteksi | Tidak terdeteksi | semua VALID |
| L02 | Ubah pesan / uraian transaksi | kolom donor_message | #6 (EXPENSE) | Tidak terdeteksi | Tidak terdeteksi | semua VALID |
| L03 | Ubah nominal blok terakhir lalu hitung ulang hash-nya | amount + current_hash | #11 (EXPENSE) | Tidak terdeteksi | Tidak terdeteksi | semua VALID |
| L04 | Hapus blok terakhir | baris transaksi | #11 (EXPENSE) | Tidak terdeteksi | Tidak terdeteksi | semua VALID |
| L05 | Ubah nominal lalu hitung ulang hash seluruh blok sesudahnya | seluruh rantai sesudahnya | #6 (EXPENSE) | Tidak terdeteksi | Tidak terdeteksi | semua VALID |

## B. Tingkat deteksi (30 ulangan acak per skenario)

Blok target, nilai pengganti, dan susunan rantai diacak tiap ulangan.

| Kode | Skenario | Terdeteksi | Tingkat deteksi | Rata-rata waktu verifikasi |
|---|---|---|---|---|
| S01 | Ubah nominal transaksi | 30/30 | 100% | 17.0 ms |
| S02 | Ubah waktu transaksi | 30/30 | 100% | 15.6 ms |
| S03 | Ubah jenis transaksi | 30/30 | 100% | 17.1 ms |
| S04 | Pindahkan transaksi ke kampanye lain | 30/30 | 100% | 17.9 ms |
| S05 | Ubah hash nota di database | 30/30 | 100% | 14.4 ms |
| S06 | Ganti file foto nota | 30/30 | 100% | 56.3 ms |
| S07 | Hapus file foto nota | 30/30 | 100% | 16.4 ms |
| S08 | Ubah nominal lalu hitung ulang hash blok | 30/30 | 100% | 19.6 ms |
| S09 | Ubah previous_hash | 30/30 | 100% | 14.3 ms |
| S10 | Ubah current_hash | 30/30 | 100% | 15.5 ms |
| S11 | Hapus blok di tengah rantai | 30/30 | 100% | 15.7 ms |
| L01 | Ubah nama donatur | 0/30 | 0% | 21.8 ms |
| L02 | Ubah pesan / uraian transaksi | 0/30 | 0% | 23.1 ms |
| L03 | Ubah nominal blok terakhir lalu hitung ulang hash-nya | 0/30 | 0% | 23.6 ms |
| L04 | Hapus blok terakhir | 0/30 | 0% | 22.7 ms |
| L05 | Ubah nominal lalu hitung ulang hash seluruh blok sesudahnya | 0/30 | 0% | 23.5 ms |

Skenario S01–S11 terdeteksi **330/330 (100.0%)**.

## C. Batasan (skenario yang memang tidak terdeteksi)

| Kode | Skenario | Penjelasan |
|---|---|---|
| L01 | Ubah nama donatur | Kolom ini tidak termasuk komponen rumus hash (5). |
| L02 | Ubah pesan / uraian transaksi | Kolom ini tidak termasuk komponen rumus hash (5). |
| L03 | Ubah nominal blok terakhir lalu hitung ulang hash-nya | Belum ada blok sesudahnya yang menyimpan hash lama. |
| L04 | Hapus blok terakhir | Tidak ada blok sesudahnya yang kehilangan pendahulu. |
| L05 | Ubah nominal lalu hitung ulang hash seluruh blok sesudahnya | Rantai disusun ulang secara konsisten; butuh salinan hash di luar database (anchoring). |
