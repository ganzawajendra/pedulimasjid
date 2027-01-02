# PeduliMasjid

[![CI](https://github.com/ganzawajendra/pedulimasjid/actions/workflows/ci.yml/badge.svg)](https://github.com/ganzawajendra/pedulimasjid/actions/workflows/ci.yml)

A donation platform for mosque repairs where donors can check the evidence themselves.

Two CNN models screen every campaign photo before a campaign goes public, and every donation and withdrawal is stored in a SHA-256 hash chain that anyone can verify from a public audit page.

Undergraduate thesis project, Informatics Engineering, Universitas Muhammadiyah Surakarta.

## The problem

Donors to a repair campaign usually cannot tell whether the damage is real, or whether the reported cash flow was edited later. PeduliMasjid addresses both:

| Question from a donor | How the app answers it |
|---|---|
| Does the photo show a mosque with surface damage? | Model A checks the building photo and Model B checks 3 to 5 close-ups. Campaigns that fail are rejected automatically. |
| Were the records changed afterwards? | Each block is re-hashed and its links are checked. A mismatch puts a red flag on the campaign. |
| Where did the money go? | Every withdrawal needs a receipt photo, and the photo's hash is part of the block. |

## Features

**Donors (no account needed)**
- Browse campaigns with their photos and model scores
- Donate by name or anonymously
- Inspect each ledger block and recompute its hash in the browser

**Mosque administrators (*takmir*)**
- Register a mosque and submit a campaign, with an automatic decision
- Record withdrawals with a receipt photo, limited to the campaign balance
- Manage campaigns from a dashboard, with one active campaign per mosque

> Donations are recorded in the ledger only. No payment gateway is connected, so no real money moves.

## Architecture

```mermaid
flowchart LR
    U[Browser] --> N[Next.js<br/>Server Components and Actions]
    N -->|REST /api/v1| F[FastAPI]
    F --> C[Campaign module]
    F --> T[Transaction module]
    F --> M[Auth and mosque modules]
    C --> P{{PhotoClassifier interface}}
    P --> A[Model A<br/>mosque or not]
    P --> B[Model B<br/>damage]
    T --> H[SHA-256 hash chain]
    C & T & M --> D[(SQLite)]
    C & T --> S[Photo storage]
```

| Layer | Technology |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4 |
| Backend | FastAPI, SQLAlchemy 2, Pydantic 2, JWT authentication |
| Machine learning | TensorFlow / Keras, MobileNetV2 |
| Database | SQLite |
| Testing | pytest |

Each backend module is split into router, service, repository and schema. The campaign module depends on a `PhotoClassifier` interface rather than on TensorFlow, so tests can use a fake classifier and the models could move to a separate service.

## How it works

### Campaign screening

1. The app checks that there is one building photo and 3 to 5 damage close-ups.
2. **Model A** decides whether the building is a mosque or *musala* (prayer house), with a threshold of 0.632. If not, the campaign is rejected and Model B is skipped.
3. **Model B** scores each close-up as *intact*, *damaged* or *invalid*. The campaign is published if the mean damage probability across all close-ups is at least 0.5.

The threshold for Model A favours precision: letting a non-mosque raise money harms donors more than asking an administrator to upload a better photo.

Scores, thresholds and the SHA-256 of each model file are saved with the campaign, so every decision can be traced to an exact model version.

### Models

Both models use MobileNetV2 pre-trained on ImageNet with the same custom head, and were developed with the SEMMA method.

| | Model A | Model B |
|---|---|---|
| Task | Mosque / not a mosque | Intact / damaged / invalid |
| Images used | 2,507 | 3,600 |
| Train / validation / test | 1,891 / 294 / 322 | 2,880 / 360 / 360 |
| Training | Head first, then fine-tuned from block 11 | Head only, base frozen |

Data sources: arch-building-dataset, Wikimedia Commons and Google Images for Model A; BD3, Concrete Crack Images and a ground-level damage assessment dataset for Model B.

### Hash chain

Each campaign has its own chain. A block's hash covers:

```text
SHA-256("v3|index|timestamp|campaign_id|type|amount|donor_name|payment_method|message|receipt_hash|previous_hash")
```

Free-text fields are escaped so that field boundaries cannot be shifted. If two transactions try to extend the chain at the same time, the second one receives `409 LEDGER_CONFLICT` and the chain does not fork.

## Results

### Models

| Measure | Model A | Model B |
|---|---|---|
| Test accuracy | 0.795 | 0.986 |
| Test precision / recall, target class | 0.888 / 0.718 (mosque) | 0.992 / 0.983 (damaged) |
| Field photos, target class recognised | 83.3% of 30 mosque photos | 76.9% of 39 damage photos |
| Field photos, other class not accepted | 93.3% of 30 non-mosque photos | 93.5% of 31 intact photos |

Averaging 3 to 5 photos offsets part of Model B's field error: 92.8% of simulated damage submissions were accepted, and 99.6% of simulated intact-wall submissions were rejected. The simulation draws from the same small set of field photos, so treat it as a scenario, not as proof of generalisation.

### System

| Test | Result |
|---|---|
| Tamper detection, 14 scenarios × 30 randomised runs | 420 / 420 detected |
| Other campaigns wrongly flagged | 0 / 510 runs |
| Black-box scenarios | 37 / 37 pass, 5 of them after fixes |
| Photo processing per submission, CPU only | 0.34 s mean, 0.48 s p95 |

Full reports, in Indonesian: [tamper tests](backend/docs/hasil-uji-manipulasi.md), [black-box tests](backend/docs/hasil-uji-blackbox.md), [inference timing](backend/docs/hasil-uji-waktu-inferensi.md).

## Limitations

**Models**
- Model A recognises only 44.4% of damaged mosques and 48.5% of *musala* and village mosques in the test set. Submissions near the threshold still need manual review.
- Model B drops from 98.3% recall on test data to 76.9% on field photos. The field sets are small, so the results do not represent broad real-world use.
- The models judge what a photo shows. They do not prove its authenticity, location, date or ownership, or that the building photo and close-ups come from the same place.

**Hash chain**

The chain is tamper-evident, not tamper-proof. Someone with direct database access can still do the following without being detected:
- edit the last block of a campaign and recompute its hash
- delete the last block of a campaign
- edit a block and recompute every block after it

All three were tested as negative controls and behaved as expected (0 / 90 detected). Closing this gap requires storing hashes outside the database.

**Scope**

This is a research prototype. It has not been load-tested or evaluated with real users, and a production version would need identity checks for mosque administrators.

## Future work

- Add field photos to the training data of both models
- Check image quality separately from wall condition, and compare Grad-CAM and a fine-tuned Model B
- Store chain hashes outside the database
- Run usability tests with administrators and donors

## Getting started

You can run PeduliMasjid with Docker, or set up the backend and frontend by hand.

### With Docker

Requirements: Docker Desktop, or Docker Engine with the Compose plugin.

```bash
git clone https://github.com/ganzawajendra/pedulimasjid.git
cd pedulimasjid
cp .env.example .env
python -c "import secrets; print(secrets.token_hex(32))"
```

Paste the printed value into `.env` as `SECRET_KEY`, then start both services:

```bash
docker compose up --build
```

The first build downloads TensorFlow and takes several minutes. The frontend starts once the backend has loaded both models. Then open `http://localhost:3000` and register a *takmir* account. Use `localhost`, not `127.0.0.1`, because the production login cookie is marked secure and browsers accept it over plain HTTP only on `localhost`.

The database and uploaded photos are kept in the `backend-data` volume, so they survive `docker compose down`. Run `docker compose down -v` to start again with an empty database.

### By hand

Requirements: Python 3.12, Node.js 20.9 or later, and two terminals.

### 1. Backend

```bash
git clone https://github.com/ganzawajendra/pedulimasjid.git
cd pedulimasjid/backend
python -m venv .venv
source .venv/bin/activate        # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
cp .env.example .env
python -c "import secrets; print(secrets.token_hex(32))"
```

Paste the printed value into `.env` as `SECRET_KEY`, then start the server:

```bash
uvicorn app.main:app --reload
```

The API runs at `http://localhost:8000`, with interactive docs at `/docs`. Both models load at startup, which takes several seconds. Set `ML_PRELOAD=0` to load them on first use instead.

On Windows, if cloning fails with `Filename too long`, run `git config --global core.longpaths true` or clone into a shorter path.

### 2. Frontend

In the second terminal, from the repository root:

```bash
cd frontend
npm ci
echo "API_URL=http://localhost:8000" > .env.local
npm run dev
```

Open `http://localhost:3000` and register a *takmir* account to create a campaign.

On Windows PowerShell 5.1, create `.env.local` in an editor instead, because `>` may write an encoding that Next.js cannot read.

## Running the tests

From `backend/`, with the virtual environment active:

```bash
pytest                                                  # API and business-rule tests
python -m scripts.uji_manipulasi --trials 30 --seed 2026   # tamper-detection experiment
```

The tests use a temporary database and a fake classifier, so they do not touch development data. The tests marked `ml` compare the adapter with the real models. They are skipped because their sample photos are not in the repository.

### Other scripts

Also run from `backend/`. Both load the real models, so the first run takes several seconds.

```bash
python -m scripts.coba_model building.jpg damage1.jpg damage2.jpg damage3.jpg   # one decision, no server
python -m scripts.ukur_waktu_inferensi --runs 30                                # photo processing time
```

- `coba_model` prints the Model A and Model B results for one building photo and 3 to 5 damage close-ups as JSON. Model B runs only if Model A accepts the building.
- `ukur_waktu_inferensi` replays the campaigns stored in the development database, so it needs at least one campaign whose photos are still in `uploads/`. It writes the report to `docs/hasil-uji-waktu-inferensi.md`.

## Documentation

All reports are in `backend/docs/`, written in Indonesian.

| File | Contents |
|---|---|
| [hasil-uji-manipulasi.md](backend/docs/hasil-uji-manipulasi.md) | Tamper-detection scenarios and results, with raw data in the `.csv` next to it |
| [hasil-uji-blackbox.md](backend/docs/hasil-uji-blackbox.md) | Black-box test cases and outcomes |
| [hasil-uji-waktu-inferensi.md](backend/docs/hasil-uji-waktu-inferensi.md) | Photo processing time per submission |
| [perubahan-api.md](backend/docs/perubahan-api.md) | API changes for frontend integration, including the error format |

## Project structure

```text
backend/
  app/core/       configuration, database, security, error handling
  app/ml/         classifier interface and TensorFlow adapter
  app/modules/    auth, mosque, campaign, transaction
  ml_models/      trained models and inference code
  scripts/        tamper and timing experiments
  tests/          pytest suite
  docs/           test reports
  Dockerfile
frontend/
  app/            public pages, authentication, dashboard
  components/     shared UI
  lib/            API client, types, session
  Dockerfile
docker-compose.yml  runs the backend and frontend together
```

## Authors

This project accompanies the manuscript *Penerapan dan Pengujian Convolutional Neural Network serta Cryptographic Hash Chain pada Platform Web Donasi Masjid* by Ganza Wajendra Ekasakti and Fatah Yasin Al Irsyadi.

The code described in the manuscript is tagged [`v1.0-skripsi`](https://github.com/ganzawajendra/pedulimasjid/releases/tag/v1.0-skripsi). Later commits on `main` are further development outside the thesis.

Developed by **Ganza Wajendra Ekasakti**: [Portfolio](https://ganzawajendra.vercel.app) · [LinkedIn](https://www.linkedin.com/in/ganzawajendra/) · [GitHub](https://github.com/ganzawajendra)
