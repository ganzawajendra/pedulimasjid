# Perubahan API backend (untuk integrasi frontend)

Base URL tetap `/api/v1`. Server dijalankan dari folder `backend/`:

```
uvicorn app.main:app --reload      # atau tetap: uvicorn main:app --reload
```

## 1. Format error baru (semua endpoint)

```json
{ "error": { "code": "KODE_ERROR", "message": "Pesan untuk pengguna" } }
```

Error validasi field (422 `VALIDATION_ERROR`) punya tambahan `fields`:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Data yang dikirim tidak valid.",
             "fields": [ { "field": "end_date", "message": "Field required" } ] } }
```

`frontend/lib/api.ts` saat ini membaca `data.detail`, jadi perlu diganti membaca `data.error.message` (dan `data.error.code`).

| Status | Kode | Kapan |
|---|---|---|
| 400 | `CAMPAIGN_NOT_ACTIVE` | mengakhiri kampanye yang tidak aktif |
| 400 | `DONATION_BELOW_MINIMUM` | donasi < Rp 10.000 |
| 401 | `NOT_AUTHENTICATED` | tanpa token |
| 401 | `INVALID_TOKEN` | token tidak valid / kedaluwarsa |
| 401 | `INVALID_CREDENTIALS` | email atau password salah saat login |
| 403 | `TAKMIR_ONLY` | bukan takmir mengakses endpoint takmir |
| 404 | `MOSQUE_NOT_FOUND` | masjid tidak ada / milik takmir lain |
| 404 | `CAMPAIGN_NOT_FOUND` | kampanye tidak ada / milik takmir lain / tidak publik |
| 404 | `NOT_FOUND` | endpoint tidak ada |
| 409 | `EMAIL_ALREADY_REGISTERED` | registrasi dengan email terdaftar |
| 409 | `CAMPAIGN_NOT_ACTIVE` | donasi ke kampanye yang sudah selesai |
| 413 | `PHOTO_TOO_LARGE` | foto > 10 MB |
| 415 | `PHOTO_UNSUPPORTED_TYPE` | foto bukan JPG/PNG (mis. HEIC, GIF) |
| 422 | `VALIDATION_ERROR` | field wajib kosong / format salah |
| 422 | `END_DATE_INVALID` | `end_date` sebelum hari ini (WIB) |
| 422 | `CONTEXT_PHOTO_REQUIRED` | `context_photo` tidak dikirim |
| 422 | `DAMAGE_PHOTO_COUNT_INVALID` | jumlah `damage_photos` di luar 3–5 |
| 422 | `PHOTO_INVALID` | file bukan gambar / rusak |
| 422 | `PHOTO_RESOLUTION_TOO_LARGE` | resolusi > 50 MP |
| 500 | `ML_INFERENCE_FAILED` | model gagal memproses (foto tidak disimpan) |
| 500 | `INTERNAL_ERROR` | error lain di server |

## 2. `POST /campaigns` (multipart/form-data, takmir)

| Field | Tipe | Aturan |
|---|---|---|
| `title` | text | wajib, 1–200 karakter |
| `description` | text | wajib, 10–5000 karakter |
| `target_amount` | int | wajib, > 0 |
| `end_date` | `YYYY-MM-DD` | wajib, ≥ hari ini (WIB) |
| `mosque_id` | int | wajib, masjid milik takmir yang login |
| `context_photo` | file | wajib, 1 foto bangunan masjid dari luar |
| `damage_photos` | file (berulang) | wajib, 3–5 foto close-up kerusakan; `append` berkali-kali dengan nama yang sama |

Field lama `photos`, `damage_photo_url`, `cnn_label`, `cnn_confidence` sudah tidak ada.

Kampanye yang ditolak model **tetap 201** dengan `status: "rejected"`. Tampilkan `rejection_reason` ke takmir.

## 3. Bentuk respons kampanye (semua endpoint kampanye)

```json
{
  "proposal_id": 1, "mosque_id": 1, "title": "...", "description": "...",
  "target_amount": 1000000, "collected_amount": 0, "end_date": "2027-01-31",
  "status": "active | rejected | funded | pending", "created_at": "...",
  "mosque": { "mosque_id": 1, "mosque_name": "...", "takmir": { ... }, ... },
  "p_masjid": 0.996,
  "p_rusak_mean": 0.994,
  "rejected_by": null,          // "model_a" | "model_b" | null
  "rejection_reason": null,
  "photos": [
    { "photo_id": 1, "kind": "context", "url": "/uploads/campaign_photos/xxx.jpg", "p_rusak": null },
    { "photo_id": 2, "kind": "damage",  "url": "/uploads/campaign_photos/yyy.jpg", "p_rusak": 0.99 }
  ]
}
```

- `url` foto relatif ke host backend: tampilkan sebagai `${API_URL}${url}`.
- Bila `rejected_by = "model_a"`, `p_rusak_mean` dan semua `p_rusak` bernilai `null` (Model B tidak dijalankan).
- `mosque` sekarang selalu disertakan.

## 4. Perubahan perilaku endpoint lain

| Endpoint | Perubahan |
|---|---|
| `GET /campaigns/{id}` | hanya kampanye `active` / `funded`; lainnya 404 |
| `GET /campaigns/mine` | diperbaiki: kampanye aktif dari **semua** masjid takmir; khusus takmir (403 untuk donatur) |
| `GET /campaigns/mine/all` | semua masjid takmir, semua status |
| `GET /campaigns/mine/{id}` | diperbaiki (sebelumnya selalu 422) |
| `PATCH /campaigns/{id}/end` | diperbaiki: id dibaca dari path |
| `GET /transactions/ledger` | khusus takmir, transaksi dari semua masjidnya |
| `GET /campaigns/{id}/ledger` | **baru**, publik tanpa login: mutasi kas (DONATION/EXPENSE) satu kampanye `active` / `funded`, urut blok terlama → terbaru; tanpa `donor_contact` dan `user_id`; kampanye lain 404 `CAMPAIGN_NOT_FOUND` |
| `POST /campaigns/{id}/expenses` | **baru**, khusus takmir pemilik kampanye `active` / `funded`: pencairan kas, multipart `description` (3–300 karakter), `amount` (min. Rp 10.000, maks. saldo kampanye), `receipt` (foto nota JPG/PNG, maks. 10 MB). SHA-256 file nota disimpan sebagai `receipt_hash` (r_N) dan blok `EXPENSE` masuk rantai. Error: 400 `WITHDRAWAL_BELOW_MINIMUM` / `INSUFFICIENT_BALANCE`, 404 `CAMPAIGN_NOT_FOUND`, 409 `CAMPAIGN_NOT_ELIGIBLE`, 422 `RECEIPT_REQUIRED` / `PHOTO_INVALID` |
| `GET /campaigns/{id}/ledger/verify` | **baru**, publik: menghitung ulang hash tiap blok kampanye dan memeriksa tautannya ke blok sebelum & sesudahnya **di kampanye yang sama**; respons blok menambah `previous_block_id` dan `next_block_id`. Status per blok: `VALID`, `LEGACY` (blok lama, hash tidak dapat dihitung ulang), `HASH_MISMATCH`, `PREV_LINK_BROKEN`, `NEXT_LINK_BROKEN`, `RECEIPT_MISMATCH` (file nota diganti), `RECEIPT_MISSING` (file nota hilang). Kampanye tidak publik 404 `CAMPAIGN_NOT_FOUND` |

Hash blok baru (`hash_version = 2`) dihitung dari kolom yang tersimpan, sehingga dapat dihitung ulang oleh siapa pun:

```
current_hash = SHA-256("v2|ledger_id|YYYY-MM-DDTHH:MM:SS.ffffffZ|proposal_id|transaction_type|amount|receipt_hash|previous_hash")
```

Waktu adalah kolom `timestamp` (UTC) yang kini diisi backend dengan waktu yang persis ikut di-hash. Respons ledger publik menambah field `hash_version` (`null` untuk blok lama). Kolom `hash_version` ditambahkan otomatis ke DB yang sudah ada saat startup.

**Rantai per kampanye.** `previous_hash` sebuah blok = `current_hash` blok sebelumnya pada kampanye yang sama; blok pertama kampanye menunjuk genesis (`000…0`). `ledger_id` tetap nomor urut global yang ikut di-hash. Manipulasi satu kampanye hanya memutus rantai kampanye itu, sehingga kampanye lain tidak ikut tertuduh.

**Red flag.** Respons kampanye (`GET /campaigns`, `GET /campaigns/{id}`, `GET /campaigns/mine`, `/mine/all`, `/mine/{id}`, `PATCH /campaigns/{id}/end`) menambah `ledger_integrity` untuk kampanye `active` / `funded` (lainnya `null`): `is_valid`, `total_blocks`, `broken_blocks`, `first_broken_block`, `checked_at`. `is_valid: false` = red flag. Donasi ke kampanye red flag **tetap diterima**; frontend memperingatkan donatur dan meminta konfirmasi.
| `POST /transaction/donate` | `amount` integer; kampanye tidak publik 404, sudah selesai 409, < 10.000 400 |
| `GET /uploads/...` | baru: menyajikan foto kampanye |

## 5. Pengujian

```
pip install -r requirements-dev.txt
pytest              # semua tes, termasuk model asli (~1 menit)
pytest -m "not ml"  # tanpa memuat TensorFlow
```
