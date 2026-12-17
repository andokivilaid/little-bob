import { domToJpeg } from 'modern-screenshot';

export interface ScreenshotCaptureResult {
  data: string;
  mimeType: 'image/jpeg';
  width: number;
  height: number;
  dataUrl: string;
}

const FALLBACK_1X1_JPEG_BASE64 =
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

const EXCLUDED_IDS = new Set([
  'website-agent-widget',
  'agent-cursor',
  'agent-cursor-highlight',
]);

function stripDataUrlPrefix(dataUrl: string): string {
  const idx = dataUrl.indexOf(',');
  return idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
}

function buildFallbackScreenshot(width: number, height: number): ScreenshotCaptureResult {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#0f172a';
      ctx.font = '16px sans-serif';
      ctx.fillText(document.title || window.location.pathname || 'Page Snapshot', 24, 40);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
      if (dataUrl && dataUrl.startsWith('data:image/jpeg')) {
        return {
          data: stripDataUrlPrefix(dataUrl),
          mimeType: 'image/jpeg',
          width,
          height,
          dataUrl,
        };
      }
    }
  } catch {
    // Canvas may not be implemented in jsdom
  }

  return {
    data: FALLBACK_1X1_JPEG_BASE64,
    mimeType: 'image/jpeg',
    width,
    height,
    dataUrl: `data:image/jpeg;base64,${FALLBACK_1X1_JPEG_BASE64}`,
  };
}

export async function capturePageScreenshot(): Promise<ScreenshotCaptureResult> {
  const rawWidth = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 1280);
  const rawHeight = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 720);
  const scale = rawWidth > 1280 ? 1280 / rawWidth : 1;
  const targetWidth = Math.round(rawWidth * scale);
  const targetHeight = Math.round(rawHeight * scale);

  try {
    const dataUrl = await domToJpeg(document.documentElement, {
      quality: 0.78,
      scale,
      width: rawWidth,
      height: rawHeight,
      filter: (node: Node) => {
        if (node instanceof Element) {
          if (EXCLUDED_IDS.has(node.id) || node.hasAttribute('data-agent-ignore')) {
            return false;
          }
        }
        return true;
      },
    });

    if (dataUrl && dataUrl.startsWith('data:image/')) {
      return {
        data: stripDataUrlPrefix(dataUrl),
        mimeType: 'image/jpeg',
        width: targetWidth,
        height: targetHeight,
        dataUrl,
      };
    }
  } catch {
    // Fall back to canvas/minimal placeholder in restricted environments
  }

  return buildFallbackScreenshot(targetWidth, targetHeight);
}
