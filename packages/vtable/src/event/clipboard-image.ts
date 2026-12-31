/** Rasterize the image in image-only mode; never interpret the source as HTML. */
export async function encodeClipboardImage(source: string, maxDimension = 4096): Promise<Blob> {
  const url = new URL(source, document.baseURI);
  if (
    !['http:', 'https:', 'data:', 'blob:'].includes(url.protocol) ||
    (url.protocol === 'data:' && !/^data:image\//i.test(source))
  ) {
    throw new Error('Unsupported image source');
  }
  const image = new Image();
  if (url.protocol === 'http:' || url.protocol === 'https:') {
    image.crossOrigin = 'anonymous';
  }
  await new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      window.clearTimeout(timer);
      image.onload = image.onerror = null;
    };
    const timer = window.setTimeout(() => {
      cleanup();
      image.removeAttribute('src');
      reject(new Error('Image load timed out'));
    }, 10000);
    image.onload = () => {
      cleanup();
      resolve();
    };
    image.onerror = () => {
      cleanup();
      reject(new Error('Image could not be loaded'));
    };
    image.src = url.href;
  });
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  if (!width || !height) throw new Error('Invalid image size');
  // Keep source resolution for normal images, but avoid allocating an unbounded canvas.
  const scale = Math.min(1, maxDimension / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  try {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas unavailable');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('PNG encoding failed'))), 'image/png');
    });
  } finally {
    canvas.width = canvas.height = 0;
  }
}

export const IMAGE_COPY_PLACEHOLDER = '[图片]';

/** Produce a safe, self-contained HTML image (no remote source, SVG or active markup). */
export async function encodeClipboardImageHTML(source: string): Promise<string> {
  const png = await encodeClipboardImage(source, 1024);
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(png);
  });
  return '<img src="' + data + '" alt="' + IMAGE_COPY_PLACEHOLDER + '" style="max-width:120px;max-height:120px" />';
}
