from __future__ import annotations

import hashlib
import io
import random
from dataclasses import dataclass

from PIL import Image, UnidentifiedImageError

from .schemas import AnalysisResponse, BoundingBox, Detection, Summary


DEFECT_TYPES = [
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

FEATURES_BY_DEFECT = {
    "black": ["dark_surface", "low_reflectance", "uniform_black_spot"],
    "mold": ["fuzzy_spot", "green_tone", "surface_growth"],
    "insect_damage": ["hole", "irregular_outline", "surface_pit"],
    "broken": ["split_body", "sharp_edge", "missing_section"],
    "chipped": ["edge_loss", "uneven_contour", "small_fragment_missing"],
    "immature": ["pale_color", "small_size", "thin_structure"],
    "fermented": ["reddish_brown", "wrinkled_texture", "off_color"],
    "discolored": ["uneven_color", "stain", "dull_surface"],
    "other": ["anomaly", "irregular_shape", "unexpected_texture"],
}


@dataclass(frozen=True)
class ImageInfo:
    width: int
    height: int


def _load_image_info(data: bytes) -> ImageInfo:
    try:
        with Image.open(io.BytesIO(data)) as image:
            image.verify()
        with Image.open(io.BytesIO(data)) as image:
            width, height = image.size
    except (UnidentifiedImageError, OSError, SyntaxError) as exc:
        raise ValueError("invalid image data") from exc
    return ImageInfo(width=width, height=height)


def _seed_from_payload(data: bytes, timestamp: float | None) -> int:
    payload = data + (f"|{timestamp:.3f}".encode("utf-8") if timestamp is not None else b"|image")
    digest = hashlib.sha256(payload).digest()
    return int.from_bytes(digest[:8], "big")


def _clamp_bbox(x: int, y: int, width: int, height: int, image_info: ImageInfo) -> BoundingBox:
    max_x = max(1, image_info.width - width)
    max_y = max(1, image_info.height - height)
    return BoundingBox(
        x=min(x, max_x),
        y=min(y, max_y),
        width=max(1, min(width, image_info.width)),
        height=max(1, min(height, image_info.height)),
    )


def analyze_bytes(data: bytes, timestamp: float | None = None) -> AnalysisResponse:
    image_info = _load_image_info(data)
    seed = _seed_from_payload(data, timestamp)
    rng = random.Random(seed)

    detection_count = max(4, min(8, 4 + rng.randint(0, 4)))
    detections: list[Detection] = []
    normal_count = 0
    defective_count = 0

    base_width = max(36, int(image_info.width * 0.18))
    base_height = max(32, int(image_info.height * 0.14))

    for index in range(detection_count):
        label = "normal" if rng.random() < 0.62 else "defective"
        if label == "normal":
            defect_type = "none"
            features = ["clean_surface", "stable_shape"]
            confidence = round(rng.uniform(0.78, 0.98), 3)
            normal_count += 1
        else:
            defect_type = rng.choice(DEFECT_TYPES)
            features = FEATURES_BY_DEFECT[defect_type]
            confidence = round(rng.uniform(0.72, 0.96), 3)
            defective_count += 1

        width_variation = rng.randint(-base_width // 4, base_width // 4)
        height_variation = rng.randint(-base_height // 4, base_height // 4)
        box_width = max(24, base_width + width_variation)
        box_height = max(24, base_height + height_variation)
        x = rng.randint(0, max(0, image_info.width - box_width))
        y = rng.randint(0, max(0, image_info.height - box_height))

        detections.append(
            Detection(
                id=f"bean_{index + 1:03d}",
                bbox=_clamp_bbox(x, y, box_width, box_height, image_info),
                label=label,
                defect_type=defect_type,
                confidence=confidence,
                features=features,
            )
        )

    if defective_count == 0 and detections:
        defect_type = rng.choice(DEFECT_TYPES)
        first_detection = detections[0].model_copy(
            update={
                "label": "defective",
                "defect_type": defect_type,
                "confidence": round(rng.uniform(0.82, 0.96), 3),
                "features": FEATURES_BY_DEFECT[defect_type],
            }
        )
        detections[0] = first_detection
        normal_count -= 1
        defective_count = 1

    summary = Summary(
        normal_count=normal_count,
        defective_count=defective_count,
        total_count=len(detections),
    )

    return AnalysisResponse(
        detections=detections,
        summary=summary,
        timestamp=timestamp,
    )
