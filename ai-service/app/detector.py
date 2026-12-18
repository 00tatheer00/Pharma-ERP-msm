"""Medicine pack detection with a YOLOv8 model exported to ONNX.

Train in Google Colab with Ultralytics, then export:
    model.export(format="onnx")   # gives best.onnx
This file only needs numpy, OpenCV and ONNX Runtime (no PyTorch).
"""

from __future__ import annotations

import ast
from dataclasses import dataclass

import cv2
import numpy as np


@dataclass
class Detection:
    label: str
    confidence: float
    box: list[float]  # x1, y1, x2, y2 in original image pixels


def letterbox(image: np.ndarray, size: int) -> tuple[np.ndarray, float, tuple[int, int]]:
    """Resize keeping the aspect ratio and pad to size x size (as YOLOv8 expects)."""
    h, w = image.shape[:2]
    scale = min(size / h, size / w)
    nh, nw = round(h * scale), round(w * scale)
    resized = cv2.resize(image, (nw, nh), interpolation=cv2.INTER_LINEAR)
    pad_x, pad_y = (size - nw) // 2, (size - nh) // 2
    canvas = np.full((size, size, 3), 114, dtype=np.uint8)
    canvas[pad_y : pad_y + nh, pad_x : pad_x + nw] = resized
    return canvas, scale, (pad_x, pad_y)


def decode(
    output: np.ndarray,
    names: dict[int, str],
    scale: float,
    pad: tuple[int, int],
    min_confidence: float = 0.4,
    iou_threshold: float = 0.5,
) -> list[Detection]:
    """Turn raw YOLOv8 output of shape (1, 4 + classes, N) into detections."""
    preds = output[0].T  # (N, 4 + classes)
    scores = preds[:, 4:]
    class_ids = scores.argmax(axis=1)
    confidences = scores.max(axis=1)
    keep = confidences >= min_confidence
    if not keep.any():
        return []

    preds, class_ids, confidences = preds[keep], class_ids[keep], confidences[keep]
    cx, cy, bw, bh = preds[:, 0], preds[:, 1], preds[:, 2], preds[:, 3]
    pad_x, pad_y = pad
    x1 = (cx - bw / 2 - pad_x) / scale
    y1 = (cy - bh / 2 - pad_y) / scale
    x2 = (cx + bw / 2 - pad_x) / scale
    y2 = (cy + bh / 2 - pad_y) / scale

    boxes_xywh = np.stack([x1, y1, x2 - x1, y2 - y1], axis=1).tolist()
    kept = cv2.dnn.NMSBoxesBatched(
        boxes_xywh, confidences.tolist(), class_ids.tolist(), min_confidence, iou_threshold
    )
    return [
        Detection(
            label=names.get(int(class_ids[i]), str(int(class_ids[i]))),
            confidence=round(float(confidences[i]), 3),
            box=[round(float(v), 1) for v in (x1[i], y1[i], x2[i], y2[i])],
        )
        for i in np.array(kept).flatten()
    ]


class PackDetector:
    def __init__(self, model_path: str):
        import onnxruntime as ort

        self.session = ort.InferenceSession(model_path, providers=["CPUExecutionProvider"])
        model_input = self.session.get_inputs()[0]
        self.input_name = model_input.name
        # A model exported with dynamic=True has a symbolic size ("height"); use 640 then.
        size = model_input.shape[2] if len(model_input.shape) == 4 else None
        self.size = size if isinstance(size, int) and size > 0 else 640
        meta = self.session.get_modelmeta().custom_metadata_map
        try:
            self.names: dict[int, str] = ast.literal_eval(meta["names"]) if "names" in meta else {}
        except (ValueError, SyntaxError):
            self.names = {}

    def detect(self, image_bgr: np.ndarray, min_confidence: float = 0.4) -> list[Detection]:
        canvas, scale, pad = letterbox(image_bgr, self.size)
        blob = cv2.cvtColor(canvas, cv2.COLOR_BGR2RGB).transpose(2, 0, 1)[None]
        blob = blob.astype(np.float32) / 255.0
        output = self.session.run(None, {self.input_name: blob})[0]
        return decode(output, self.names, scale, pad, min_confidence)
