"""Python AI service for the Smart Pharmacy Management System.

The Next.js app sends images here and receives results as JSON:
  POST /detect       shelf photo  -> medicine packs found and counted (YOLOv8)
  POST /ocr/expiry   close-up     -> manufacturing and expiry dates (EasyOCR)

The models load on first use, so /health works without them.
"""

from __future__ import annotations

import os
from collections import Counter
from functools import lru_cache

import numpy as np
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from app.dates import parse_pack_dates

MODEL_PATH = os.getenv("MODEL_PATH", "models/best.pt")
ALLOWED_ORIGINS = os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",")

app = FastAPI(title="SPMS AI Service", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)


@lru_cache(maxsize=1)
def get_detector():
    if not os.path.exists(MODEL_PATH):
        raise HTTPException(
            status_code=503,
            detail=f"No trained model at {MODEL_PATH}. Train YOLOv8 and copy best.pt there.",
        )
    from ultralytics import YOLO

    return YOLO(MODEL_PATH)


@lru_cache(maxsize=1)
def get_reader():
    import easyocr

    return easyocr.Reader(["en"], gpu=False)


async def read_image(file: UploadFile) -> np.ndarray:
    import cv2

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
    result = get_detector()(image, conf=min_confidence, verbose=False)[0]

    detections = [
        {
            "label": result.names[int(box.cls)],
            "confidence": round(float(box.conf), 3),
            "box": [round(v, 1) for v in box.xyxy[0].tolist()],
        }
        for box in result.boxes
    ]
    counts = Counter(d["label"] for d in detections)
    return {"counts": dict(counts), "total": len(detections), "detections": detections}


@app.post("/ocr/expiry")
async def ocr_expiry(file: UploadFile = File(...)) -> dict:
    import cv2

    image = await read_image(file)
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    gray = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8)).apply(gray)

    lines = get_reader().readtext(gray, detail=0)
    text = " ".join(lines)
    dates = parse_pack_dates(text)
    return {
        "text": text,
        "mfg_date": dates.mfg_date.isoformat() if dates.mfg_date else None,
        "expiry_date": dates.expiry_date.isoformat() if dates.expiry_date else None,
    }
