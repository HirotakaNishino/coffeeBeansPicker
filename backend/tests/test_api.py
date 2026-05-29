from __future__ import annotations

import io

from fastapi.testclient import TestClient
from PIL import Image

from app.main import app


client = TestClient(app)


def build_png() -> bytes:
    image = Image.new("RGB", (640, 480), (245, 230, 210))
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    return buffer.getvalue()


def test_health_endpoint() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_image_analysis_returns_summary_and_detections() -> None:
    response = client.post(
        "/api/analyze/image",
        files={"image": ("bean.png", build_png(), "image/png")},
    )
    assert response.status_code == 200
    data = response.json()
    assert "detections" in data
    assert "summary" in data
    assert data["summary"]["total_count"] == len(data["detections"])
    assert data["summary"]["normal_count"] + data["summary"]["defective_count"] == len(data["detections"])
    assert data["summary"]["defective_count"] >= 1
    assert any(detection["label"] == "defective" for detection in data["detections"])


def test_frame_analysis_echoes_timestamp() -> None:
    response = client.post(
        "/api/analyze/frame",
        data={"timestamp": "12.5"},
        files={"frame": ("frame.png", build_png(), "image/png")},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["timestamp"] == 12.5


def test_invalid_image_returns_400() -> None:
    response = client.post(
        "/api/analyze/image",
        files={"image": ("broken.png", b"not-an-image", "image/png")},
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "invalid image data"
