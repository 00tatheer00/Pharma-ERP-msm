import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def _png(image: np.ndarray) -> bytes:
    ok, data = cv2.imencode(".png", image)
    assert ok
    return data.tobytes()


def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_detect_without_model_says_so():
    image = np.full((100, 100, 3), 255, dtype=np.uint8)
    response = client.post("/detect", files={"file": ("shelf.png", _png(image), "image/png")})
    assert response.status_code == 503


def test_rejects_a_file_that_is_not_an_image():
    response = client.post("/ocr/expiry", files={"file": ("x.png", b"not an image", "image/png")})
    assert response.status_code == 400


def test_ocr_reads_expiry_date_from_pack_photo():
    pytest.importorskip("rapidocr_onnxruntime")
    image = np.full((200, 640, 3), 240, dtype=np.uint8)
    font = cv2.FONT_HERSHEY_SIMPLEX
    cv2.putText(image, "MFG 03/2025", (20, 80), font, 1.4, (30, 30, 30), 3)
    cv2.putText(image, "EXP 08/2027", (20, 160), font, 1.4, (30, 30, 30), 3)

    response = client.post("/ocr/expiry", files={"file": ("pack.png", _png(image), "image/png")})
    assert response.status_code == 200
    body = response.json()
    assert body["expiry_date"] == "2027-08-31"
    assert body["mfg_date"] == "2025-03-31"


def test_key_is_required_when_set(monkeypatch):
    import app.main as main

    monkeypatch.setattr(main, "API_KEY", "secret-123")
    image = np.full((100, 100, 3), 255, dtype=np.uint8)
    files = {"file": ("x.png", _png(image), "image/png")}
    assert client.post("/ocr/expiry", files=files).status_code == 401
    assert client.post("/ocr/expiry", files=files, headers={"X-API-Key": "wrong"}).status_code == 401
    ok = client.post("/ocr/expiry", files={"file": ("x.png", _png(image), "image/png")}, headers={"X-API-Key": "secret-123"})
    assert ok.status_code == 200
