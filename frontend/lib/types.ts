export type BeanLabel = "normal" | "defective" | "unknown";

export type DefectType =
  | "none"
  | "black"
  | "mold"
  | "insect_damage"
  | "broken"
  | "chipped"
  | "immature"
  | "fermented"
  | "discolored"
  | "other";

export type BoundingBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type Detection = {
  id: string;
  bbox: BoundingBox;
  label: BeanLabel;
  defectType: DefectType;
  confidence: number;
  features: string[];
};

export type Summary = {
  normalCount: number;
  defectiveCount: number;
  totalCount: number;
};

export type AnalysisResponse = {
  detections: Detection[];
  summary: Summary;
  timestamp?: number | null;
};

