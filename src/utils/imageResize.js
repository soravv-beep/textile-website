/**
 * Client-side image helper for admin uploads.
 * Resizes to a maximum long side and returns a JPEG data URL.
 */
const MAX_INPUT_BYTES = 12 * 1024 * 1024;

export function isAcceptedImage(file) {
  return !!file && /^image\/(jpeg|png|webp|gif|avif)$/i.test(file.type);
}

export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.readAsDataURL(file);
  });
}

export async function resizeImageFile(file, maxSide = 1200, quality = 0.82) {
  if (!isAcceptedImage(file)) {
    throw new Error("Choose a JPG, PNG, WebP, GIF or AVIF image.");
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error("That image is larger than 12 MB. Choose a smaller file.");
  }
  const dataUrl = await readFileAsDataUrl(file);
  const img = await new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("That image could not be opened."));
    image.src = dataUrl;
  });
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const width = Math.max(1, Math.round((img.naturalWidth || maxSide) * scale));
  const height = Math.max(1, Math.round((img.naturalHeight || maxSide) * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Image processing is not supported in this browser.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  const out = canvas.toDataURL("image/jpeg", quality);
  return {
    url: out,
    width,
    height,
    bytes: Math.round(((out.length - out.indexOf(",") - 1) * 3) / 4)
  };
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
