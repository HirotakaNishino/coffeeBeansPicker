from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field


BeanLabel = Literal["normal", "defective", "unknown"]
DefectType = Literal[
    "none",
    "black",
    "mold",
    "insect_damage",
    "broken",
    "chipped",
    "immature",
    "fermented",
    "discolored",
    "other",
]


class BoundingBox(BaseModel):
    x: int = Field(ge=0)
    y: int = Field(ge=0)
    width: int = Field(gt=0)
    height: int = Field(gt=0)


class Detection(BaseModel):
    id: str
    bbox: BoundingBox
    label: BeanLabel
    defect_type: DefectType
    confidence: float = Field(ge=0, le=1)
    features: list[str]


class Summary(BaseModel):
    normal_count: int = Field(ge=0)
    defective_count: int = Field(ge=0)
    total_count: int = Field(ge=0)


class AnalysisResponse(BaseModel):
    detections: list[Detection]
    summary: Summary
    timestamp: Optional[float] = None
