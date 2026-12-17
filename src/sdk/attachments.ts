import { AttachmentPayload } from '../shared/contracts';

export const MAX_ATTACHMENT_SIZE_BYTES = 5 * 1024 * 1024;
export const MAX_ATTACHMENTS_PER_MESSAGE = 5;
const MAX_IMAGE_DIMENSION = 1600;

const SUPPORTED_DOC_EXTENSIONS = new Set(['pdf', 'txt', 'md', 'csv', 'json', 'html', 'htm']);

function stripDataUrlPrefix(dataUrl: string): string {
  const idx = dataUrl.indexOf(',');
  return idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

async function maybeResizeImage(file: File, dataUrl: string): Promise<{ dataUrl: string; mimeType: string; size: number }> {
  if (typeof Image === 'undefined') {
    return { dataUrl, mimeType: file.type || 'image/png', size: file.size };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      if (!width || !height || (width <= MAX_IMAGE_DIMENSION && height <= MAX_IMAGE_DIMENSION)) {
        resolve({ dataUrl, mimeType: file.type || 'image/png', size: file.size });
        return;
      }

      const scale = MAX_IMAGE_DIMENSION / Math.max(width, height);
      const targetW = Math.max(1, Math.round(width * scale));
      const targetH = Math.max(1, Math.round(height * scale));
      try {
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ dataUrl, mimeType: file.type || 'image/png', size: file.size });
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const outMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const resizedUrl = canvas.toDataURL(outMime, 0.85);
        const b64 = stripDataUrlPrefix(resizedUrl);
        resolve({
          dataUrl: resizedUrl,
          mimeType: outMime,
          size: Math.round((b64.length * 3) / 4),
        });
      } catch {
        resolve({ dataUrl, mimeType: file.type || 'image/png', size: file.size });
      }
    };
    img.onerror = () => resolve({ dataUrl, mimeType: file.type || 'image/png', size: file.size });
    img.src = dataUrl;
  });
}

function inferMimeType(file: File): string {
  if (file.type) return file.type;
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  switch (ext) {
    case 'pdf':
      return 'application/pdf';
    case 'md':
      return 'text/markdown';
    case 'csv':
      return 'text/csv';
    case 'json':
      return 'application/json';
    case 'html':
    case 'htm':
      return 'text/html';
    case 'txt':
      return 'text/plain';
    default:
      return 'application/octet-stream';
  }
}

function isSupportedDocument(file: File, mimeType: string): boolean {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  if (SUPPORTED_DOC_EXTENSIONS.has(ext)) return true;
  if (mimeType === 'application/pdf' || mimeType === 'application/json' || mimeType.startsWith('text/')) {
    return true;
  }
  return false;
}

export async function processFiles(files: FileList | File[]): Promise<AttachmentPayload[]> {
  const list = Array.from(files || []);
  if (list.length > MAX_ATTACHMENTS_PER_MESSAGE) {
    throw new Error(`Maximum ${MAX_ATTACHMENTS_PER_MESSAGE} files allowed per message.`);
  }

  const results: AttachmentPayload[] = [];

  for (const file of list) {
    if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
      throw new Error(`File "${file.name}" exceeds the 5MB size limit.`);
    }

    const mimeType = inferMimeType(file);
    const isImage = mimeType.startsWith('image/');
    const isAudio = mimeType.startsWith('audio/');
    const isDoc = isSupportedDocument(file, mimeType);

    if (!isImage && !isAudio && !isDoc) {
      throw new Error(`Unsupported file type for "${file.name}".`);
    }

    const rawDataUrl = await readFileAsDataUrl(file);
    if (isImage) {
      const resized = await maybeResizeImage(file, rawDataUrl);
      results.push({
        id: crypto.randomUUID(),
        name: file.name,
        mimeType: resized.mimeType,
        size: resized.size,
        data: stripDataUrlPrefix(resized.dataUrl),
        kind: 'image',
      });
    } else {
      results.push({
        id: crypto.randomUUID(),
        name: file.name,
        mimeType,
        size: file.size,
        data: stripDataUrlPrefix(rawDataUrl),
        kind: isAudio ? 'audio' : 'document',
      });
    }
  }

  return results;
}

export function extractClipboardFiles(e: ClipboardEvent): File[] {
  const files: File[] = [];
  const clipboardData = e.clipboardData;
  if (!clipboardData) return files;

  if (clipboardData.items && clipboardData.items.length > 0) {
    for (const item of Array.from(clipboardData.items)) {
      if (item.kind === 'file') {
        const f = item.getAsFile();
        if (f) files.push(f);
      }
    }
  }

  if (files.length === 0 && clipboardData.files && clipboardData.files.length > 0) {
    for (const f of Array.from(clipboardData.files)) {
      files.push(f);
    }
  }

  return files;
}
