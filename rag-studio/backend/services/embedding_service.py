import numpy as np
import config

_model = None


def get_model():
    """Load the Sentence Transformers model once (first call is slow)."""
    global _model
    if _model is None:
        from sentence_transformers import SentenceTransformer
        _model = SentenceTransformer(config.EMBED_MODEL)
    return _model


def embed(texts):
    """Return L2-normalised float32 vectors, so inner product == cosine similarity."""
    vectors = get_model().encode(texts, normalize_embeddings=True,
                                 show_progress_bar=False, batch_size=32)
    return np.asarray(vectors, dtype="float32")


def project_2d(vectors):
    """PCA via SVD. Returns (coords Nx2, explained variance ratio of the 2 axes)."""
    X = vectors - vectors.mean(axis=0)
    _, S, Vt = np.linalg.svd(X, full_matrices=False)
    coords = X @ Vt[:2].T
    if coords.shape[1] < 2:
        coords = np.hstack([coords, np.zeros((coords.shape[0], 1))])
    var = (S ** 2) / max((S ** 2).sum(), 1e-12)
    return coords, [float(v) for v in var[:2]]
