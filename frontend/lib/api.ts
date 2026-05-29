import type { AnalysisResponse, Detection, Summary } from "@/lib/types";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

type ApiDetection = Omit<Detection, "defectType"> & {
  defect_type: Detection["defectType"];
};

type ApiSummary = {
  normal_count: number;
  defective_count: number;
  total_count: number;
};

type ApiAnalysisResponse = {
  detections: ApiDetection[];
  summary: ApiSummary;
  timestamp?: number | null;
};

function normalizeSummary(summary: ApiSummary): Summary {
  return {
    normalCount: summary.normal_count,
    defectiveCount: summary.defective_count,
    totalCount: summary.total_count,
  };
}

function normalizeResponse(response: ApiAnalysisResponse): AnalysisResponse {
  return {
    detections: response.detections.map(({ defect_type, ...detection }) => ({
      ...detection,
      defectType: defect_type,
    })),
    summary: normalizeSummary(response.summary),
    timestamp: response.timestamp,
  };
}

async function parseError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { detail?: string };
    return data.detail ?? response.statusText;
  } catch {
    return response.statusText;
  }
}

export async function analyzeImage(file: File): Promise<AnalysisResponse> {
  const formData = new FormData();
  formData.append("image", file);

  const response = await fetch(`${API_BASE_URL}/api/analyze/image`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  return normalizeResponse((await response.json()) as ApiAnalysisResponse);
}

export async function analyzeFrame(file: File, timestamp: number): Promise<AnalysisResponse> {
  const formData = new FormData();
  formData.append("frame", file);
  formData.append("timestamp", String(timestamp));

  const response = await fetch(`${API_BASE_URL}/api/analyze/frame`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  return normalizeResponse((await response.json()) as ApiAnalysisResponse);
}
