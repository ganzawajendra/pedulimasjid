from functools import lru_cache

from app.ml.classifier import DamageAssessment, MosqueCheck, PhotoClassifier


@lru_cache(maxsize=1)
def get_classifier() -> PhotoClassifier:
    """Dependency FastAPI: satu instance classifier untuk seluruh aplikasi."""
    from app.ml.local_classifier import LocalPhotoClassifier

    return LocalPhotoClassifier()


__all__ = ["DamageAssessment", "MosqueCheck", "PhotoClassifier", "get_classifier"]
