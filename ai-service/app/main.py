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
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from app.dates import parse_pack_dates
from app.detector import PackDetector
from app.ocr import PackReader

MODEL_PATH = os.getenv("MODEL_PATH", "models/best.onnx")
ALLOWED_ORIGINS = os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",")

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


async def read_image(file: UploadFile) -> np.ndarray:
    data = await file.read()
    image = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        raise HTTPException(status_code=400, detail="The file is not a readable image.")
    return image


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "model_found": os.path.exists(MODEL_PATH)}


@app.post("/detect")
async def detect(file: UploadFile = File(...), min_confidence: float = 0.4) -> dict:
    image = await read_image(file)
    detections = get_detector().detect(image, min_confidence)
    counts = Counter(d.label for d in detections)
    return {
        "counts": dict(counts),
        "total": len(detections),
        "detections": [d.__dict__ for d in detections],
    }


@app.post("/ocr/expiry")
async def ocr_expiry(file: UploadFile = File(...)) -> dict:
    image = await read_image(file)
    text = get_reader().read(image)
    dates = parse_pack_dates(text)
    return {
        "text": text,
        "mfg_date": dates.mfg_date.isoformat() if dates.mfg_date else None,
        "expiry_date": dates.expiry_date.isoformat() if dates.expiry_date else None,
    }
