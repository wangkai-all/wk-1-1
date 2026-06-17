import html2canvas from 'html2canvas';

export interface ImageExportOptions {
  format?: 'png' | 'jpeg' | 'webp';
  quality?: number;
  scale?: number;
  backgroundColor?: string;
  includeName?: boolean;
}

export async function exportElementToImage(
  element: HTMLElement,
  options: ImageExportOptions = {}
): Promise<string> {
  const {
    format = 'png',
    quality = 0.92,
    scale = 2,
    backgroundColor = '#ffffff',
    includeName = true,
  } = options;

  const canvas = await html2canvas(element, {
    scale,
    backgroundColor,
    useCORS: true,
    logging: false,
  });

  if (includeName) {
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const originalHeight = canvas.height;
      canvas.height = originalHeight + 40;

      const newCanvas = document.createElement('canvas');
      newCanvas.width = canvas.width;
      newCanvas.height = canvas.height;
      const newCtx = newCanvas.getContext('2d')!;

      newCtx.fillStyle = backgroundColor;
      newCtx.fillRect(0, 0, newCanvas.width, newCanvas.height);

      newCtx.drawImage(canvas, 0, 0);

      newCtx.font = '14px Inter, sans-serif';
      newCtx.fillStyle = '#666666';
      newCtx.textAlign = 'left';
      newCtx.fillText(`Exported on ${new Date().toLocaleString()}`, 16, originalHeight + 26);

      return newCanvas.toDataURL(`image/${format}`, quality);
    }
  }

  return canvas.toDataURL(`image/${format}`, quality);
}

export async function downloadImage(
  element: HTMLElement,
  filename: string,
  options: ImageExportOptions = {}
): Promise<void> {
  const dataUrl = await exportElementToImage(element, options);

  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `${filename}_${Date.now()}.${options.format || 'png'}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export interface ImageExportProgress {
  phase: 'capturing' | 'processing' | 'complete';
  progress: number;
}

export async function exportGanttImage(
  containerElement: HTMLElement,
  filename: string,
  onProgress?: (progress: ImageExportProgress) => void
): Promise<void> {
  if (onProgress) {
    onProgress({ phase: 'capturing', progress: 0 });
  }

  await new Promise((resolve) => setTimeout(resolve, 100));

  if (onProgress) {
    onProgress({ phase: 'capturing', progress: 50 });
  }

  await downloadImage(containerElement, filename, {
    format: 'png',
    scale: 2,
  });

  if (onProgress) {
    onProgress({ phase: 'complete', progress: 100 });
  }
}

export async function copyImageToClipboard(element: HTMLElement): Promise<boolean> {
  try {
    const dataUrl = await exportElementToImage(element, { format: 'png' });

    const blob = await fetch(dataUrl).then((res) => res.blob());
    const clipboardItem = new ClipboardItem({ 'image/png': blob });

    await navigator.clipboard.write([clipboardItem]);
    return true;
  } catch (e) {
    console.error('Failed to copy image to clipboard:', e);
    return false;
  }
}
