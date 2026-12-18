"""Read text from a close-up photo of a medicine pack with RapidOCR (ONNX)."""

from __future__ import annotations

import cv2
import numpy as np


def preprocess(image_bgr: np.ndarray) -> np.ndarray:
    """Grey scale and local contrast boost, which helps faint printed dates."""
    gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY)
    gray = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8)).apply(gray)
    return cv2.cvtColor(gray, cv2.COLOR_GRAY2BGR)


class PackReader:
    def __init__(self):
        from rapidocr_onnxruntime import RapidOCR

        self.engine = RapidOCR()

    def read(self, image_bgr: np.ndarray) -> str:
        result, _ = self.engine(preprocess(image_bgr))
        return " ".join(line[1] for line in (result or []))
