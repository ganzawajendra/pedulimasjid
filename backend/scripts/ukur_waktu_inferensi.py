"""Pengukuran waktu pemrosesan foto oleh Model A + Model B (kebutuhan non-fungsional 2.3.1).

Mengulang keputusan kampanye seperti pada aplikasi: Model A memeriksa 1 foto bangunan,
lalu Model B menilai foto close-up kerusakan. Foto diambil dari kampanye yang tersimpan
di database pengembangan (uploads/campaign_photos). Waktu muat model dicatat terpisah;
pengukuran per pengajuan dimulai setelah satu kali pemanasan (warm-up).

Pemakaian (dari folder backend/):
    python -m scripts.ukur_waktu_inferensi [--runs 30] [--out docs/hasil-uji-waktu-inferensi.md]
"""
import argparse
import os
import platform
import statistics
import sys
import time
from pathlib import Path

os.environ["ML_PRELOAD"] = "0"

from app.core.config import settings  # noqa: E402
from app.core.database import SessionLocal  # noqa: E402
from app.ml.local_classifier import LocalPhotoClassifier  # noqa: E402
from app.modules.auth.models import User  # noqa: E402,F401
from app.modules.campaign.models import PhotoKind, ProposalPhoto  # noqa: E402
from app.modules.mosque.models import Mosque  # noqa: E402,F401
from app.modules.transaction.models import TransactionLedger  # noqa: E402,F401


def load_submissions():
    """[(foto_bangunan, [foto_kerusakan...])] per kampanye yang fotonya masih ada di disk."""
    db = SessionLocal()
    try:
        photos = db.query(ProposalPhoto).order_by(ProposalPhoto.photo_id).all()
    finally:
        db.close()
    by_campaign = {}
    for p in photos:
        path = settings.upload_dir / p.url.split("/uploads/", 1)[-1]
        if path.exists():
            by_campaign.setdefault(p.proposal_id, {"context": [], "damage": []})
            by_campaign[p.proposal_id]["context" if p.kind == PhotoKind.CONTEXT else "damage"].append(path.read_bytes())
    return [(v["context"][0], v["damage"]) for v in by_campaign.values() if v["context"] and v["damage"]]


def ms(seconds: float) -> str:
    return f"{seconds * 1000:,.0f}".replace(",", ".")


def summary(label: str, values):
    values = sorted(values)
    p95 = values[max(0, round(0.95 * len(values)) - 1)]
    return (f"| {label} | {ms(statistics.mean(values))} | {ms(statistics.median(values))} | "
            f"{ms(values[0])} | {ms(values[-1])} | {ms(p95)} |")


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--runs", type=int, default=30)
    ap.add_argument("--out", default="docs/hasil-uji-waktu-inferensi.md")
    args = ap.parse_args(argv)

    submissions = load_submissions()
    if not submissions:
        print("Tidak ada kampanye dengan foto bangunan dan foto kerusakan di database.", file=sys.stderr)
        return 1

    t0 = time.perf_counter()
    clf = LocalPhotoClassifier()
    clf.warmup()
    load_time = time.perf_counter() - t0

    a_times, b_times, total_times, damage_counts = [], [], [], []
    for i in range(args.runs):
        context, damage = submissions[i % len(submissions)]
        start = time.perf_counter()
        clf.check_mosque(context)
        mid = time.perf_counter()
        clf.assess_damage(damage)
        end = time.perf_counter()
        a_times.append(mid - start)
        b_times.append(end - mid)
        total_times.append(end - start)
        damage_counts.append(len(damage))

    lines = [
        "# Hasil Pengukuran Waktu Pemrosesan Foto (Model A + Model B)",
        "",
        f"Dibuat oleh `python -m scripts.ukur_waktu_inferensi --runs {args.runs}`. "
        f"Perangkat: {platform.processor() or platform.machine()} ({platform.system()} {platform.release()}), "
        "tanpa GPU, Python " + platform.python_version() + ".",
        "",
        f"Foto diambil dari {len(submissions)} kampanye di database pengembangan dan dipakai bergiliran untuk "
        f"{args.runs} pengajuan (rata-rata {statistics.mean(damage_counts):.1f} foto kerusakan per pengajuan). "
        "Waktu dihitung untuk pemrosesan model saja: Model A pada 1 foto bangunan, lalu Model B pada seluruh "
        "foto kerusakan. Model B tetap diukur pada setiap pengajuan agar waktunya selalu tercatat.",
        "",
        f"Waktu muat kedua model saat server mulai (sekali saja): **{load_time:.1f} detik**.",
        "",
        "| Tahap | Rata-rata (ms) | Median (ms) | Minimum (ms) | Maksimum (ms) | Persentil 95 (ms) |",
        "|---|---|---|---|---|---|",
        summary("Model A (1 foto bangunan)", a_times),
        summary("Model B (foto kerusakan)", b_times),
        summary("Total per pengajuan", total_times),
        "",
    ]
    out = Path(args.out)
    out.write_text("\n".join(lines), encoding="utf-8")
    print("\n".join(lines))
    print(f"Tersimpan: {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
