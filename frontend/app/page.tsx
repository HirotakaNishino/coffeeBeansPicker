"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { DetectionCanvas } from "@/components/detection-canvas";
import { analyzeFrame, analyzeImage } from "@/lib/api";
import type { AnalysisResponse, Detection } from "@/lib/types";
import { captureVideoFrame, prepareVideoElement } from "@/lib/video";

type TabKey = "image" | "video" | "results";

type FrameResult = {
  timestamp: number;
  previewUrl: string;
  response: AnalysisResponse;
};

type VideoProgress = {
  processed: number;
  total: number;
};

const emptySummary: AnalysisResponse["summary"] = {
  normalCount: 0,
  defectiveCount: 0,
  totalCount: 0,
};

const defectLabels: Record<string, string> = {
  none: "欠点なし",
  black: "黒豆",
  mold: "カビ豆",
  insect_damage: "虫食い豆",
  broken: "割れ豆",
  chipped: "欠け豆",
  immature: "未熟豆",
  fermented: "発酵豆",
  discolored: "変色豆",
  other: "その他異常豆",
};

function formatConfidence(value: number): string {
  return `${Math.round(value * 1000) / 10}%`;
}

function getDetectionTitle(detection: Detection): string {
  return detection.label === "defective" ? defectLabels[detection.defectType] : "正常豆";
}

function SummaryStat({ label, value, tone }: { label: string; value: number | string; tone?: "danger" | "ok" }) {
  return (
    <div className={tone ? `work-stat work-stat-${tone}` : "work-stat"}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function DetectionList({ detections }: { detections: Detection[] }) {
  if (!detections.length) {
    return <p className="empty-state">判定結果はまだありません。</p>;
  }

  return (
    <div className="inspection-list">
      {detections.map((detection) => (
        <article className={detection.label === "defective" ? "inspection-item defect" : "inspection-item"} key={detection.id}>
          <header>
            <span>{detection.id}</span>
            <strong>{getDetectionTitle(detection)}</strong>
            <em>{formatConfidence(detection.confidence)}</em>
          </header>
          <p>
            BBox {detection.bbox.x}, {detection.bbox.y}, {detection.bbox.width}x{detection.bbox.height}
          </p>
        </article>
      ))}
    </div>
  );
}

function DefectFocus({ defects }: { defects: Detection[] }) {
  return (
    <section className="defect-focus">
      <div className="defect-focus-header">
        <span>欠点豆</span>
        <strong>{defects.length}</strong>
      </div>
      {defects.length ? (
        <div className="defect-list">
          {defects.map((detection) => (
            <article className="defect-item" key={detection.id}>
              <span>{detection.id}</span>
              <strong>{defectLabels[detection.defectType]}</strong>
              <small>
                信頼度 {formatConfidence(detection.confidence)} / BBox {detection.bbox.x}, {detection.bbox.y}, {detection.bbox.width}x{detection.bbox.height}
              </small>
            </article>
          ))}
        </div>
      ) : (
        <p className="empty-state">欠点豆は検出されていません。</p>
      )}
    </section>
  );
}

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<TabKey>("image");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageSourceUrl, setImageSourceUrl] = useState<string | null>(null);
  const [imageResult, setImageResult] = useState<AnalysisResponse | null>(null);
  const [imageBusy, setImageBusy] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoSourceUrl, setVideoSourceUrl] = useState<string | null>(null);
  const [videoResult, setVideoResult] = useState<FrameResult[]>([]);
  const [videoBusy, setVideoBusy] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [videoProgress, setVideoProgress] = useState<VideoProgress | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraFrame, setCameraFrame] = useState<FrameResult | null>(null);

  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);

  const latestSummary = imageResult?.summary ?? emptySummary;
  const latestDetections = imageResult?.detections ?? [];
  const imageDefects = latestDetections.filter((detection) => detection.label === "defective");
  const lastVideoFrame = useMemo(() => videoResult.at(-1) ?? cameraFrame ?? null, [cameraFrame, videoResult]);
  const videoDefectFrames = videoResult.filter((frame) => frame.response.summary.defectiveCount > 0);
  const videoTotals = videoResult.reduce(
    (total, frame) => ({
      normalCount: total.normalCount + frame.response.summary.normalCount,
      defectiveCount: total.defectiveCount + frame.response.summary.defectiveCount,
      totalCount: total.totalCount + frame.response.summary.totalCount,
    }),
    emptySummary,
  );
  const sessionSummary = {
    normalCount: latestSummary.normalCount + videoTotals.normalCount,
    defectiveCount: latestSummary.defectiveCount + videoTotals.defectiveCount,
    totalCount: latestSummary.totalCount + videoTotals.totalCount,
  };
  const activeSummary = activeTab === "video" ? videoTotals : activeTab === "results" ? sessionSummary : latestSummary;

  useEffect(() => {
    if (!imageFile) {
      setImageSourceUrl(null);
      return;
    }

    const url = URL.createObjectURL(imageFile);
    setImageSourceUrl(url);

    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  useEffect(() => {
    if (!videoFile) {
      setVideoSourceUrl(null);
      return;
    }

    const url = URL.createObjectURL(videoFile);
    setVideoSourceUrl(url);

    return () => URL.revokeObjectURL(url);
  }, [videoFile]);

  useEffect(() => {
    const video = videoPreviewRef.current;
    if (!video) {
      return;
    }

    if (cameraStream) {
      video.srcObject = cameraStream;
      void video.play().catch(() => undefined);
      return;
    }

    if (videoSourceUrl) {
      video.srcObject = null;
      video.src = videoSourceUrl;
      video.load();
    }
  }, [cameraStream, videoSourceUrl]);

  useEffect(() => {
    return () => {
      cameraStream?.getTracks().forEach((track) => track.stop());
    };
  }, [cameraStream]);

  async function handleImageAnalyze() {
    if (!imageFile) {
      setImageError("画像ファイルを選択してください。");
      return;
    }

    setImageBusy(true);
    setImageError(null);

    try {
      const response = await analyzeImage(imageFile);
      setImageResult(response);
    } catch (error) {
      setImageError(error instanceof Error ? error.message : "画像判定に失敗しました。");
    } finally {
      setImageBusy(false);
    }
  }

  async function handleVideoAnalyze() {
    if (!videoFile && !cameraStream) {
      setVideoError("動画またはカメラ映像を準備してください。");
      return;
    }

    setVideoBusy(true);
    setVideoError(null);
    setVideoResult([]);
    setVideoProgress(null);

    try {
      const source = videoFile ?? cameraStream;
      if (!source) {
        setVideoError("動画またはカメラ映像を準備してください。");
        return;
      }

      const preparedVideo = await prepareVideoElement(source);
      const duration = Number.isFinite(preparedVideo.video.duration) ? preparedVideo.video.duration : 0;
      const interval = duration > 10 ? 1 : 0.5;
      const frameTimes: number[] = [];

      try {
        if (source instanceof MediaStream) {
          frameTimes.push(0, 0.5, 1, 1.5, 2);
        } else {
          for (let time = 0; time < Math.max(0.5, duration); time += interval) {
            frameTimes.push(time);
            if (frameTimes.length >= 12) {
              break;
            }
          }
        }

        setVideoProgress({ processed: 0, total: frameTimes.length });

        for (const [index, timestamp] of frameTimes.entries()) {
          const captured = await captureVideoFrame(preparedVideo.video, timestamp);
          const response = await analyzeFrame(captured.file, timestamp);
          const frameResult: FrameResult = {
            timestamp,
            previewUrl: captured.previewUrl,
            response,
          };

          setVideoResult((current) => [...current, frameResult]);
          setCameraFrame(frameResult);
          setVideoProgress({ processed: index + 1, total: frameTimes.length });
        }
      } finally {
        preparedVideo.cleanup();
      }
    } catch (error) {
      setVideoError(error instanceof Error ? error.message : "動画判定に失敗しました。");
    } finally {
      setVideoBusy(false);
    }
  }

  async function handleStartCamera() {
    try {
      setCameraError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      setVideoFile(null);
      setVideoResult([]);
      setVideoProgress(null);
      setCameraStream(stream);
      setCameraOn(true);
      if (videoPreviewRef.current) {
        videoPreviewRef.current.srcObject = stream;
        await videoPreviewRef.current.play();
      }
      setActiveTab("video");
    } catch (error) {
      setCameraError(error instanceof Error ? error.message : "カメラを開始できませんでした。");
    }
  }

  function handleStopCamera() {
    cameraStream?.getTracks().forEach((track) => track.stop());
    setCameraStream(null);
    setCameraOn(false);
    setCameraFrame(null);
    if (videoPreviewRef.current) {
      videoPreviewRef.current.srcObject = null;
      videoPreviewRef.current.pause();
    }
  }

  return (
    <main className="workbench">
      <header className="work-header">
        <div>
          <p className="work-kicker">Coffee Beans Picker</p>
          <h1>生豆検査</h1>
        </div>
        <div className="header-summary" aria-label="current summary">
          <SummaryStat label="正常豆" value={activeSummary.normalCount} tone="ok" />
          <SummaryStat label="欠点豆" value={activeSummary.defectiveCount} tone="danger" />
          <SummaryStat label="総数" value={activeSummary.totalCount} />
        </div>
      </header>

      <nav className="mode-tabs" aria-label="screen selector">
        <button className="mode-tab" data-active={activeTab === "image"} onClick={() => setActiveTab("image")}>
          画像
        </button>
        <button className="mode-tab" data-active={activeTab === "video"} onClick={() => setActiveTab("video")}>
          動画
        </button>
        <button className="mode-tab" data-active={activeTab === "results"} onClick={() => setActiveTab("results")}>
          結果
        </button>
      </nav>

      {activeTab === "image" ? (
        <section className="inspection-layout">
          <div className="inspection-main">
            <div className="tool-bar">
              <label className="file-control">
                <span>画像ファイル</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(event) => {
                    const file = event.target.files?.[0] ?? null;
                    setImageFile(file);
                    setImageResult(null);
                    setImageError(null);
                  }}
                />
              </label>
              <button className="button" onClick={handleImageAnalyze} disabled={!imageFile || imageBusy}>
                {imageBusy ? "判定中" : "画像を判定"}
              </button>
              {imageError ? <span className="inline-error">{imageError}</span> : null}
            </div>
            <div className="canvas-stage">
              <DetectionCanvas sourceUrl={imageSourceUrl} detections={latestDetections} emptyLabel="画像アップロード待ち" />
            </div>
          </div>

          <aside className="inspection-side">
            <section className="compact-panel">
              <h2>画像結果</h2>
              <div className="summary-row">
                <SummaryStat label="正常豆" value={latestSummary.normalCount} tone="ok" />
                <SummaryStat label="欠点豆" value={latestSummary.defectiveCount} tone="danger" />
                <SummaryStat label="総数" value={latestSummary.totalCount} />
              </div>
            </section>
            <DefectFocus defects={imageDefects} />
            <section className="compact-panel fill-panel">
              <h2>検出一覧</h2>
              <DetectionList detections={latestDetections} />
            </section>
          </aside>
        </section>
      ) : null}

      {activeTab === "video" ? (
        <section className="inspection-layout">
          <div className="inspection-main">
            <div className="tool-bar">
              <label className="file-control">
                <span>動画ファイル</span>
                <input
                  type="file"
                  accept="video/*"
                  onChange={(event) => {
                    const file = event.target.files?.[0] ?? null;
                    if (file) {
                      handleStopCamera();
                    }
                    setVideoFile(file);
                    setVideoResult([]);
                    setCameraFrame(null);
                    setVideoProgress(null);
                    setVideoError(null);
                  }}
                />
              </label>
              <button className="button secondary" onClick={handleStartCamera} disabled={cameraOn}>
                {cameraOn ? "カメラ起動中" : "カメラ開始"}
              </button>
              <button className="button secondary" onClick={handleStopCamera} disabled={!cameraOn}>
                停止
              </button>
              <button className="button" onClick={handleVideoAnalyze} disabled={videoBusy || (!videoFile && !cameraOn)}>
                {videoBusy ? "判定中" : "フレーム判定"}
              </button>
              {videoError ? <span className="inline-error">{videoError}</span> : null}
              {cameraError ? <span className="inline-error">{cameraError}</span> : null}
            </div>

            <div className="video-grid">
              <video ref={videoPreviewRef} className="video-preview" controls playsInline muted />
              <div className="canvas-stage">
                <DetectionCanvas sourceUrl={lastVideoFrame?.previewUrl ?? null} detections={lastVideoFrame?.response.detections ?? []} emptyLabel="フレーム判定待ち" />
              </div>
            </div>
          </div>

          <aside className="inspection-side">
            <section className="compact-panel">
              <h2>フレーム進捗</h2>
              <div className="progress-meter">
                <span style={{ width: `${videoProgress ? (videoProgress.processed / videoProgress.total) * 100 : 0}%` }} />
              </div>
              <p className="meter-label">
                {videoProgress ? `${videoProgress.processed} / ${videoProgress.total} フレーム` : "未判定"}
              </p>
            </section>
            <section className="compact-panel">
              <h2>動画集計</h2>
              <div className="summary-row">
                <SummaryStat label="正常豆" value={videoTotals.normalCount} tone="ok" />
                <SummaryStat label="欠点豆" value={videoTotals.defectiveCount} tone="danger" />
                <SummaryStat label="総数" value={videoTotals.totalCount} />
              </div>
            </section>
            <section className="compact-panel fill-panel">
              <h2>欠点ありフレーム</h2>
              {videoDefectFrames.length ? (
                <div className="inspection-list">
                  {videoDefectFrames.map((frame) => (
                    <article className="inspection-item defect" key={frame.timestamp}>
                      <header>
                        <span>{frame.timestamp.toFixed(2)}s</span>
                        <strong>{frame.response.summary.defectiveCount}件</strong>
                        <em>{frame.response.summary.totalCount}豆</em>
                      </header>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="empty-state">欠点ありフレームはまだありません。</p>
              )}
            </section>
          </aside>
        </section>
      ) : null}

      {activeTab === "results" ? (
        <section className="review-layout">
          <section className="compact-panel">
            <h2>直近画像レビュー</h2>
            <div className="summary-row">
              <SummaryStat label="正常豆" value={latestSummary.normalCount} tone="ok" />
              <SummaryStat label="欠点豆" value={latestSummary.defectiveCount} tone="danger" />
              <SummaryStat label="総数" value={latestSummary.totalCount} />
            </div>
            <DefectFocus defects={imageDefects} />
          </section>

          <section className="compact-panel">
            <h2>直近動画レビュー</h2>
            <div className="summary-row">
              <SummaryStat label="処理フレーム" value={videoResult.length} />
              <SummaryStat label="欠点フレーム" value={videoDefectFrames.length} tone="danger" />
              <SummaryStat label="総検出" value={videoTotals.totalCount} />
            </div>
            <div className="inspection-list">
              {videoResult.map((frame) => (
                <article className={frame.response.summary.defectiveCount > 0 ? "inspection-item defect" : "inspection-item"} key={frame.timestamp}>
                  <header>
                    <span>{frame.timestamp.toFixed(2)}s</span>
                    <strong>{frame.response.summary.defectiveCount > 0 ? "要確認" : "良好"}</strong>
                    <em>{frame.response.summary.defectiveCount} / {frame.response.summary.totalCount}</em>
                  </header>
                </article>
              ))}
              {!videoResult.length ? <p className="empty-state">動画判定結果はまだありません。</p> : null}
            </div>
          </section>

          <section className="compact-panel">
            <h2>全検出一覧</h2>
            <DetectionList detections={latestDetections} />
          </section>
        </section>
      ) : null}
    </main>
  );
}
