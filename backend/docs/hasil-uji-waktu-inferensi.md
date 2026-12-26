# Hasil Pengukuran Waktu Pemrosesan Foto (Model A + Model B)

Dibuat oleh `python -m scripts.ukur_waktu_inferensi --runs 30`. Perangkat: Intel64 Family 6 Model 186 Stepping 3, GenuineIntel (Windows 11), tanpa GPU, Python 3.12.10.

Foto diambil dari 16 kampanye di database pengembangan dan dipakai bergiliran untuk 30 pengajuan (rata-rata 3.9 foto kerusakan per pengajuan). Waktu dihitung untuk pemrosesan model saja: Model A pada 1 foto bangunan, lalu Model B pada seluruh foto kerusakan. Model B tetap diukur pada setiap pengajuan agar waktunya selalu tercatat.

Waktu muat kedua model saat server mulai (sekali saja): **7.4 detik**.

| Tahap | Rata-rata (ms) | Median (ms) | Minimum (ms) | Maksimum (ms) | Persentil 95 (ms) |
|---|---|---|---|---|---|
| Model A (1 foto bangunan) | 115 | 99 | 82 | 264 | 173 |
| Model B (foto kerusakan) | 220 | 171 | 132 | 1.120 | 302 |
| Total per pengajuan | 335 | 273 | 214 | 1.246 | 475 |
