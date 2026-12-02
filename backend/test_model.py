import sys
from ml_models.inference_utils import keputusan

files = [open(p, "rb") for p in sys.argv[1:]]
print(keputusan(files))