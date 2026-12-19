"""Python AI service for the Smart Pharmacy Management System.

The Next.js app sends images here and receives results as JSON:
  POST /detect       shelf photo  -> medicine packs found and counted (YOLOv8, ONNX)
  POST /ocr/expiry   close-up     -> manufacturing and expiry dates (RapidOCR)

Models load on first use, so /health works without them.
"""

from __future__ import annotations

import os
from collections import Counter
from functools import lru_cache

import cv2
import numpy as np
import hmac

from fastapi import Depends, FastAPI, File, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from app.dates import parse_pack_dates
from app.detector import PackDetector
from app.ocr import PackReader

# Found next to the code, whatever folder the server is started from.
MODEL_PATH = os.getenv(
    "MODEL_PATH", os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "models", "best.onnx")
)
ALLOWED_ORIGINS = os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",")
# When set, /detect and /ocr/expiry need the same value in the X-API-Key header.
# Set it on a public deployment so only the web app can use the service.
API_KEY = os.getenv("AI_SERVICE_KEY", "")
MAX_UPLOAD_BYTES = 8 * 1024 * 1024

app = FastAPI(title="SPMS AI Service", version="0.2.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)


@lru_cache(maxsize=1)
def get_detector() -> PackDetector:
    if not os.path.exists(MODEL_PATH):
        raise HTTPException(
            status_code=503,
            detail=f"No model at {MODEL_PATH}. Train YOLOv8 in Colab, export to ONNX and copy best.onnx there.",
        )
    return PackDetector(MODEL_PATH)


@lru_cache(maxsize=1)
def get_reader() -> PackReader:
    return PackReader()


def check_key(x_api_key: str | None = Header(default=None)) -> None:
    if API_KEY and not hmac.compare_digest(x_api_key or "", API_KEY):
        raise HTTPException(status_code=401, detail="Wrong or missing AI service key.")


async def read_image(file: UploadFile) -> np.ndarray:
    data = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="The photo is too large (max 8 MB).")
    image = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        raise HTTPException(status_code=400, detail="The file is not a readable image.")
    return image


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "model_found": os.path.exists(MODEL_PATH), "key_required": bool(API_KEY)}


@app.post("/detect", dependencies=[Depends(check_key)])
async def detect(file: UploadFile = File(...), min_confidence: float = 0.4) -> dict:
    image = await read_image(file)
    detections = get_detector().detect(image, min_confidence)
    counts = Counter(d.label for d in detections)
    return {
        "counts": dict(counts),
        "total": len(detections),
        "detections": [d.__dict__ for d in detections],
    }


@app.post("/ocr/expiry", dependencies=[Depends(check_key)])
async def ocr_expiry(file: UploadFile = File(...)) -> dict:
    image = await read_image(file)
    text = get_reader().read(image)
    dates = parse_pack_dates(text)
    return {
        "text": text,
        "mfg_date": dates.mfg_date.isoformat() if dates.mfg_date else None,
        "expiry_date": dates.expiry_date.isoformat() if dates.expiry_date else None,
    }
