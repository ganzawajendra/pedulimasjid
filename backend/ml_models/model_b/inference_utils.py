import json
from pathlib import Path

import numpy as np
import tensorflow as tf
from PIL import Image, ImageOps
from tensorflow import keras

DIR = Path(__file__).parent
CFG = json.load(open(DIR / "konfigurasi_inferensi.json"))
MODEL = keras.models.load_model(DIR / CFG["model"])
THRESHOLD = CFG["threshold"]
PESAN = CFG["pesan"]


def siapkan(file_obj):
    im = ImageOps.exif_transpose(Image.open(file_obj)).convert("RGB")
    w, h = im.size
    s = min(w, h)
    im = im.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s))
    im.thumbnail((CFG["max_side"], CFG["max_side"]))
    x = tf.image.resize(np.asarray(im, dtype=np.uint8), tuple(CFG["img_size"]))
    return tf.cast(tf.round(x), tf.uint8).numpy()


def keputusan(list_file):
    X = np.stack([siapkan(f) for f in list_file])
    P = MODEL.predict(X, verbose=0)
    rata = P.mean(axis=0)
    p_rusak = float(rata[1])
    if p_rusak >= THRESHOLD:
        return {"status": "AKTIF", "p_rusak": p_rusak, "alasan": "Kerusakan terdeteksi."}
    return {"status": "DITOLAK", "p_rusak": p_rusak, "alasan": PESAN[str(int(rata.argmax()))]}
