import numpy as np

from app.detector import decode, letterbox


def test_letterbox_keeps_aspect_ratio():
    image = np.zeros((480, 640, 3), dtype=np.uint8)
    canvas, scale, pad = letterbox(image, 640)
    assert canvas.shape == (640, 640, 3)
    assert scale == 1.0
    assert pad == (0, 80)


def _output(rows, classes=2, n=10):
    """Fake YOLOv8 output (1, 4 + classes, n); rows = (cx, cy, w, h, class_id, score)."""
    out = np.zeros((1, 4 + classes, n), dtype=np.float32)
    for i, (cx, cy, w, h, cls, score) in enumerate(rows):
        out[0, :4, i] = [cx, cy, w, h]
        out[0, 4 + cls, i] = score
    return out


def test_decode_counts_packs_and_removes_duplicates():
    names = {0: "panadol", 1: "brufen"}
    out = _output(
        [
            (100, 100, 50, 80, 0, 0.9),
            (102, 101, 50, 80, 0, 0.8),  # same pack again: removed by NMS
            (300, 100, 50, 80, 0, 0.85),
            (500, 100, 50, 80, 1, 0.7),
            (200, 300, 50, 80, 1, 0.2),  # too unsure: dropped
        ]
    )
    found = decode(out, names, scale=1.0, pad=(0, 0), min_confidence=0.4)
    labels = sorted(d.label for d in found)
    assert labels == ["brufen", "panadol", "panadol"]


def test_decode_maps_boxes_back_to_original_image():
    out = _output([(320, 320, 100, 100, 0, 0.9)])
    (d,) = decode(out, {0: "panadol"}, scale=0.5, pad=(0, 80))
    assert d.box == [540.0, 380.0, 740.0, 580.0]


def test_decode_with_nothing_found():
    assert decode(_output([]), {}, scale=1.0, pad=(0, 0)) == []
