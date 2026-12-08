import json
from pathlib import Path
import numpy as np
import tensorflow as tf
from PIL import Image, ImageOps
from tensorflow import keras

DIR = Path(__file__).parent
CFG = json.load(open(DIR / "konfigurasi_a1.json"))
MODEL = keras.models.load_model(DIR / CFG["model"])
THRESHOLD = CFG["threshold"]


def siapkan(file_obj):
    im = ImageOps.exif_transpose(Image.open(file_obj)).convert("RGB")
    w, h = im.size
    s = min(w, h)
    im = im.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s))
    im.thumbnail((CFG["max_side"], CFG["max_side"]))
    x = tf.image.resize(np.asarray(im, dtype=np.uint8), tuple(CFG["img_size"]))
    return tf.cast(tf.round(x), tf.uint8).numpy()


def cek_masjid(file_obj):
    p = float(MODEL.predict(siapkan(file_obj)[None], verbose=0)[0][1])
    ok = p >= THRESHOLD
    return {"masjid": ok, "p_masjid": p, "alasan": None if ok else CFG["pesan"]["bukan_masjid"]}
