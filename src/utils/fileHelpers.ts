import { AllowedMimeType, UploadedChart } from '../types';

const ALLOWED_EXTENSIONS = /\.(png|jpe?g)$/i;
const ALLOWED_MIME_TYPES: AllowedMimeType[] = ['image/png', 'image/jpeg'];
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export function validateChartFile(file: File): { valid: true; mimeType: AllowedMimeType } | { valid: false; error: string } {
  const normalizedMime = file.type.toLowerCase();
  const hasValidExt = ALLOWED_EXTENSIONS.test(file.name);

  let resolvedMime: AllowedMimeType | null = null;
  if (ALLOWED_MIME_TYPES.includes(normalizedMime as AllowedMimeType)) {
    resolvedMime = normalizedMime as AllowedMimeType;
  } else if (!normalizedMime && hasValidExt) {
    resolvedMime = file.name.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
  }

  if (!resolvedMime || (file.name && !hasValidExt && !normalizedMime.startsWith('image/'))) {
    return {
      valid: false,
      error: 'Unsupported format. Please upload a PNG, JPEG, or JPG chart screenshot.',
    };
  }

  if (file.name && !hasValidExt) {
    return {
      valid: false,
      error: 'Unsupported file extension. Only .png, .jpeg, and .jpg screenshots are accepted.',
    };
  }

  if (file.size > MAX_FILE_BYTES) {
    return {
      valid: false,
      error: 'Screenshot exceeds the 10 MB limit. Please upload a smaller PNG or JPEG image.',
    };
  }

  return { valid: true, mimeType: resolvedMime };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the uploaded image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read the uploaded file.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('The uploaded file could not be decoded as a valid image.'));
    img.src = src;
  });
}

export async function processChartFile(file: File): Promise<UploadedChart> {
  const validation = validateChartFile(file);
  if (validation.valid === false) {
    throw new Error(validation.error);
  }

  const dataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(dataUrl);

  return {
    fileName: file.name || `chart-screenshot.${validation.mimeType === 'image/png' ? 'png' : 'jpg'}`,
    mimeType: validation.mimeType,
    sizeBytes: file.size,
    dataUrl,
    width: img.naturalWidth,
    height: img.naturalHeight,
  };
}

export async function createChartThumbnail(dataUrl: string, maxWidth = 640): Promise<string> {
  try {
    const img = await loadImageElement(dataUrl);
    const scale = Math.min(1, maxWidth / img.naturalWidth);
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return dataUrl;

    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', 0.82);
  } catch {
    return dataUrl;
  }
}

export async function prepareImageForAnalysis(
  dataUrl: string,
  mimeType: AllowedMimeType,
  maxDimension = 1280
): Promise<{ dataUrl: string; mimeType: AllowedMimeType }> {
  try {
    const img = await loadImageElement(dataUrl);
    const largestSide = Math.max(img.naturalWidth, img.naturalHeight);
    const isAlreadyCompact = largestSide <= maxDimension && dataUrl.length < 320_000;
    if (isAlreadyCompact) {
      return { dataUrl, mimeType };
    }

    const scale = Math.min(1, maxDimension / largestSide);
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { dataUrl, mimeType };

    ctx.fillStyle = '#0B0F17';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const compressedUrl = canvas.toDataURL('image/jpeg', 0.86);
    if (compressedUrl.length < dataUrl.length) {
      return { dataUrl: compressedUrl, mimeType: 'image/jpeg' };
    }
    return { dataUrl, mimeType };
  } catch {
    return { dataUrl, mimeType };
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatFormatLabel(mimeType: AllowedMimeType, fileName: string): string {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.jpg')) return 'JPG';
  if (lower.endsWith('.jpeg')) return 'JPEG';
  return mimeType === 'image/png' ? 'PNG' : 'JPEG';
}
