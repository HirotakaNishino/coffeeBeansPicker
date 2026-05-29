from __future__ import annotations

import os

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from .mock_analyzer import analyze_bytes
from .schemas import AnalysisResponse


DEFAULT_ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:3100",
    "http://127.0.0.1:3100",
]
UPLOAD_CHUNK_SIZE = 1024 * 1024
MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_BYTES", str(10 * 1024 * 1024)))


def _parse_allowed_origins(raw: str | None) -> list[str]:
    if not raw:
        return DEFAULT_ALLOWED_ORIGINS
    origins = [origin.strip() for origin in raw.split(",") if origin.strip()]
    return origins or DEFAULT_ALLOWED_ORIGINS


def _read_limited_upload(upload: UploadFile) -> bytes:
    payload = bytearray()
    while True:
        chunk = upload.file.read(UPLOAD_CHUNK_SIZE)
        if not chunk:
            break
        payload.extend(chunk)
        if len(payload) > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=413, detail="file too large")
    return bytes(payload)


app = FastAPI(title="Coffee Beans Picker API", version="0.1.0")

allowed_origins = _parse_allowed_origins(os.getenv("CORS_ALLOW_ORIGINS"))
allow_credentials = "*" not in allowed_origins

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=allow_credentials,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/analyze/image", response_model=AnalysisResponse)
async def analyze_image(image: UploadFile = File(...)) -> AnalysisResponse:
    if not image.content_type or not image.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="image file is required")

    payload = _read_limited_upload(image)
    if not payload:
        raise HTTPException(status_code=400, detail="empty file")

    try:
        return analyze_bytes(payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/analyze/frame", response_model=AnalysisResponse)
async def analyze_frame(
    frame: UploadFile = File(...),
    timestamp: float = Form(...),
) -> AnalysisResponse:
    if not frame.content_type or not frame.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="frame image is required")

    payload = _read_limited_upload(frame)
    if not payload:
        raise HTTPException(status_code=400, detail="empty frame")

    try:
        return analyze_bytes(payload, timestamp=timestamp)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
