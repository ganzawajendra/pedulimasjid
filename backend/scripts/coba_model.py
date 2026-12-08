"""Coba keputusan Model A + B dari terminal tanpa menjalankan server.

Pemakaian (dari folder backend/):
    python -m scripts.coba_model FOTO_KONTEKS FOTO_RUSAK1 FOTO_RUSAK2 FOTO_RUSAK3 [..5]
"""
import json
import sys
from pathlib import Path

from app.ml.local_classifier import LocalPhotoClassifier


def main(argv):
    if len(argv) < 2:
        print(__doc__)
        return 1
    clf = LocalPhotoClassifier()
    a = clf.check_mosque(Path(argv[0]).read_bytes())
    out = {"model_a": a.__dict__}
    if a.is_mosque and argv[1:]:
        out["model_b"] = clf.assess_damage([Path(p).read_bytes() for p in argv[1:]]).__dict__
    print(json.dumps(out, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
