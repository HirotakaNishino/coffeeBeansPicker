from __future__ import annotations

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from .mock_analyzer import analyze_bytes
from .schemas import AnalysisResponse


app = FastAPI(title="Coffee Beans Picker API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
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

    payload = await image.read()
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

    payload = await frame.read()
    if not payload:
        raise HTTPException(status_code=400, detail="empty frame")

    try:
        return analyze_bytes(payload, timestamp=timestamp)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
