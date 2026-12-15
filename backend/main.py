"""
EcoSort AI - FastAPI backend
Loads the trained Sequential CNN model (model.h5) and predicts garbage type.

Run:
    pip install -r requirements.txt
    uvicorn main:app --reload --host 127.0.0.1 --port 8000
"""

from __future__ import annotations

import io
import os
from pathlib import Path
from typing import Dict, List

import numpy as np
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image

# Load environment variables from backend/.env (if present)
try:
    from dotenv import load_dotenv  # type: ignore

    load_dotenv(Path(__file__).resolve().parent / ".env")
except Exception:
    # python-dotenv is optional; defaults below will be used if not installed.
    pass

# TensorFlow / Keras import (supports TF 2.x)
try:
    from tensorflow.keras.models import load_model  # type: ignore
except Exception:  # pragma: no cover
    from keras.models import load_model  # type: ignore


# ---------------------------------------------------------------------------
# CONFIG (can be overridden via backend/.env)
# ---------------------------------------------------------------------------
BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = Path(os.getenv("MODEL_PATH", "model.h5"))
if not MODEL_PATH.is_absolute():
    MODEL_PATH = BASE_DIR / MODEL_PATH

# The model was trained with 32x32 RGB images (see model.h5 input shape).
IMG_SIZE = (32, 32)

# IMPORTANT: Class order must match the order used during training.
# Set CLASS_NAMES in backend/.env as comma-separated values if your order differs.
_default_class_names = ["cardboard", "glass", "metal", "paper", "plastic", "trash"]
_env_class_names = os.getenv("CLASS_NAMES", "")
if _env_class_names.strip():
    CLASS_NAMES: List[str] = [c.strip() for c in _env_class_names.split(",") if c.strip()]
else:
    CLASS_NAMES = _default_class_names

ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/webp"}

# CORS origins (comma-separated). Use * for local development.
_cors_origins_raw = os.getenv("CORS_ORIGINS", "*").strip()
if _cors_origins_raw == "*" or not _cors_origins_raw:
    CORS_ORIGINS = ["*"]
else:
    CORS_ORIGINS = [o.strip() for o in _cors_origins_raw.split(",") if o.strip()]


# ---------------------------------------------------------------------------
# APP
# ---------------------------------------------------------------------------
app = FastAPI(title="EcoSort AI API", version="1.0.0")

# Allow the frontend (including file:// / localhost dev servers) to call the API.
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

model = None


def get_recommendation(label: str) -> Dict[str, object]:
    """Return a recycling recommendation for the predicted label."""
    key = label.strip().lower()
    recommendations: Dict[str, Dict[str, object]] = {
        "cardboard": {
            "summary": "Cardboard is widely recyclable when it is clean and dry.",
            "tips": [
                "Flatten boxes to save space in the recycling bin.",
                "Remove tape, labels, and plastic packaging when possible.",
                "Keep it dry and clean. Food-soiled cardboard should go to trash or compost if accepted locally.",
                "Place flattened cardboard in the paper/cardboard recycling bin.",
            ],
        },
        "glass": {
            "summary": "Glass can be recycled many times without losing quality.",
            "tips": [
                "Rinse bottles or jars to remove food or liquid residue.",
                "Remove caps or lids if your local recycling rules require it.",
                "Do not mix broken glass with regular recycling unless your local center allows it.",
                "Place clean glass containers in the glass recycling bin, or reuse jars at home.",
            ],
        },
        "metal": {
            "summary": "Metal items like aluminum and steel cans are highly recyclable.",
            "tips": [
                "Rinse cans to remove food residue and let them dry.",
                "Crush cans if needed to save space (only if your local rules allow).",
                "Keep metal items clean and separate from general trash.",
                "Place aluminum/steel cans in the metal recycling bin.",
            ],
        },
        "paper": {
            "summary": "Clean paper can be recycled into new paper products.",
            "tips": [
                "Keep paper clean and dry before recycling.",
                "Recycle newspapers, office paper, and magazines.",
                "Avoid recycling paper contaminated with oil, food, or chemicals.",
                "Shred sensitive documents if needed, then recycle according to local rules.",
            ],
        },
        "plastic": {
            "summary": "Some plastics are recyclable, but it depends on the type and local rules.",
            "tips": [
                "Check the recycling symbol/number on the item (e.g., #1 PET, #2 HDPE).",
                "Rinse the container and remove food or liquid residue.",
                "Remove caps or labels if required by your local recycling center.",
                "Recycle only plastic types accepted in your area; otherwise dispose responsibly.",
            ],
        },
        "trash": {
            "summary": "This item may not be recyclable through regular curbside recycling.",
            "tips": [
                "Place it in the general waste bin if it cannot be recycled locally.",
                "Do not put non-recyclable items in recycling bins (it can contaminate other recyclables).",
                "If it contains hazardous material (batteries, chemicals, e-waste), use a special disposal center.",
                "Consider reducing similar waste in the future by choosing reusable alternatives.",
            ],
        },
    }
    return recommendations.get(
        key,
        {
            "summary": "No specific recommendation found for this class.",
            "tips": ["Check your local recycling guidelines for proper disposal."],
        },
    )


def preprocess_image(image_bytes: bytes) -> np.ndarray:
    """Read image bytes and preprocess to the model's expected input."""
    try:
        image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid image file.") from exc

    # Resize to match the model input (32x32).
    image = image.resize(IMG_SIZE)
    arr = np.asarray(image, dtype=np.float32) / 255.0
    arr = np.expand_dims(arr, axis=0)  # shape: (1, 32, 32, 3)
    return arr


@app.on_event("startup")
def load_cnn_model() -> None:
    """Load the trained Sequential CNN model once at startup."""
    global model
    if not MODEL_PATH.exists():
        raise RuntimeError(
            f"Model file not found at: {MODEL_PATH}. "
            "Place your trained model.h5 in the backend folder."
        )
    # compile=False avoids optimizer/loss reconstruction issues across TF versions.
    model = load_model(MODEL_PATH, compile=False)
    # Basic sanity check
    if model.output_shape[-1] != len(CLASS_NAMES):
        # Don't crash; just warn in logs so user can fix CLASS_NAMES.
        print(
            f"[WARN] Model output classes ({model.output_shape[-1]}) != "
            f"CLASS_NAMES ({len(CLASS_NAMES)}). Update CLASS_NAMES in main.py."
        )
    print(f"[OK] Model loaded from {MODEL_PATH}")
    print(f"[OK] Classes: {CLASS_NAMES}")


@app.get("/")
def root() -> Dict[str, object]:
    return {
        "message": "EcoSort AI API is running.",
        "model_loaded": model is not None,
        "classes": CLASS_NAMES,
        "endpoint": "/predict",
    }


@app.get("/health")
def health() -> Dict[str, object]:
    return {"status": "ok", "model_loaded": model is not None}


@app.post("/predict")
async def predict(file: UploadFile = File(...)) -> Dict[str, object]:
    """Predict garbage class from an uploaded image."""
    if model is None:
        raise HTTPException(status_code=503, detail="Model is not loaded.")

    if file.content_type and file.content_type.lower() not in ALLOWED_CONTENT_TYPES:
        # Some browsers/clients may omit content_type; we also validate by trying to open.
        pass

    contents = await file.read()
    if not contents:
        raise HTTPException(status_code=400, detail="Empty file uploaded.")

    x = preprocess_image(contents)

    preds = model.predict(x, verbose=0)
    probs = np.asarray(preds[0], dtype=np.float32)

    # Handle both softmax vectors and unexpected shapes safely.
    if probs.ndim != 1 or probs.size != len(CLASS_NAMES):
        raise HTTPException(
            status_code=500,
            detail=(
                f"Model output shape {probs.shape} does not match CLASS_NAMES "
                f"({len(CLASS_NAMES)}). Update CLASS_NAMES in backend/main.py."
            ),
        )

    top_idx = int(np.argmax(probs))
    label = CLASS_NAMES[top_idx]
    confidence = float(probs[top_idx])

    # Build per-class probabilities (useful for debugging/display)
    probabilities = {CLASS_NAMES[i]: float(probs[i]) for i in range(len(CLASS_NAMES))}
    recommendation = get_recommendation(label)

    return {
        "class": label,
        "confidence": confidence,
        "probabilities": probabilities,
        "recommendation": recommendation,
    }

