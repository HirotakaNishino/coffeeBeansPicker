"use client";

import { useEffect, useRef } from "react";

import type { Detection } from "@/lib/types";

type Props = {
  sourceUrl: string | null;
  detections: Detection[];
  emptyLabel?: string;
  className?: string;
};

export function DetectionCanvas({ sourceUrl, detections, emptyLabel = "画像を選択してください", className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }

    context.clearRect(0, 0, canvas.width, canvas.height);

    if (!sourceUrl) {
      canvas.width = 960;
      canvas.height = 540;
      context.fillStyle = "#f7efe5";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = "#6d5138";
      context.font = "600 24px Space Grotesk, sans-serif";
      context.textAlign = "center";
      context.fillText(emptyLabel, canvas.width / 2, canvas.height / 2);
      return;
    }

    const image = new Image();
    image.onload = () => {
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;

      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      detections.forEach((detection) => {
        const { bbox } = detection;
        const strokeColor = detection.label === "defective" ? "#d14424" : "#317659";
        const fillColor = detection.label === "defective" ? "rgba(209, 68, 36, 0.16)" : "rgba(49, 118, 89, 0.16)";

        context.save();
        context.lineWidth = Math.max(3, Math.round(canvas.width * 0.003));
        context.strokeStyle = strokeColor;
        context.fillStyle = fillColor;
        context.fillRect(bbox.x, bbox.y, bbox.width, bbox.height);
        context.strokeRect(bbox.x, bbox.y, bbox.width, bbox.height);

        const label = `${detection.id} · ${detection.label}${detection.label === "defective" ? ` / ${detection.defectType}` : ""}`;
        context.font = "600 18px Space Grotesk, sans-serif";
        const textWidth = context.measureText(label).width;
        const pillWidth = textWidth + 20;
        const pillHeight = 30;
        const pillX = bbox.x;
        const pillY = Math.max(8, bbox.y - pillHeight - 6);

        context.fillStyle = strokeColor;
        context.fillRect(pillX, pillY, pillWidth, pillHeight);
        context.fillStyle = "#fff7ef";
        context.fillText(label, pillX + 10, pillY + 21);
        context.restore();
      });
    };
    image.src = sourceUrl;
  }, [detections, emptyLabel, sourceUrl]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ width: "100%", height: "auto", display: "block", borderRadius: "24px" }}
    />
  );
}

