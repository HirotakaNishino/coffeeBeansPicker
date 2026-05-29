export type CapturedFrame = {
  file: File;
  timestamp: number;
  previewUrl: string;
};

export type PreparedVideoElement = {
  video: HTMLVideoElement;
  cleanup: () => void;
};

function waitForEvent(target: EventTarget, eventName: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const onLoad = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error(`Failed to load ${eventName}`));
    };
    const cleanup = () => {
      target.removeEventListener(eventName, onLoad);
      target.removeEventListener("error", onError);
    };
    target.addEventListener(eventName, onLoad, { once: true });
    target.addEventListener("error", onError, { once: true });
  });
}

async function seekTo(video: HTMLVideoElement, timestamp: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const onSeeked = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("Failed to seek video"));
    };
    const cleanup = () => {
      video.removeEventListener("seeked", onSeeked);
      video.removeEventListener("error", onError);
    };
    video.addEventListener("seeked", onSeeked, { once: true });
    video.addEventListener("error", onError, { once: true });
    video.currentTime = timestamp;
  });
}

export async function captureVideoFrame(video: HTMLVideoElement, timestamp: number): Promise<CapturedFrame> {
  if (!Number.isFinite(video.videoWidth) || !Number.isFinite(video.videoHeight)) {
    throw new Error("Video metadata is not ready");
  }

  const isSeekable = Number.isFinite(video.duration) && video.duration > 0;
  const clampedTimestamp = isSeekable ? Math.min(Math.max(timestamp, 0), Math.max(0, video.duration - 0.05)) : timestamp;

  if (isSeekable) {
    await seekTo(video, clampedTimestamp);
  } else {
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  }

  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Canvas context is unavailable");
  }

  context.drawImage(video, 0, 0, canvas.width, canvas.height);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) {
    throw new Error("Failed to capture frame");
  }

  const previewUrl = canvas.toDataURL("image/png");
  const file = new File([blob], `frame-${clampedTimestamp.toFixed(2)}.png`, { type: "image/png" });

  return {
    file,
    timestamp: clampedTimestamp,
    previewUrl,
  };
}

export async function prepareVideoElement(source: File | MediaStream): Promise<PreparedVideoElement> {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";

  if (source instanceof MediaStream) {
    video.srcObject = source;
    await waitForEvent(video, "loadedmetadata");
    void video.play().catch(() => undefined);
    return {
      video,
      cleanup: () => {
        video.pause();
        video.srcObject = null;
      },
    };
  }

  const objectUrl = URL.createObjectURL(source);
  video.src = objectUrl;
  await waitForEvent(video, "loadedmetadata");
  return {
    video,
    cleanup: () => {
      video.pause();
      video.removeAttribute("src");
      video.load();
      URL.revokeObjectURL(objectUrl);
    },
  };
}
