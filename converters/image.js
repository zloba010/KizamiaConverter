// Конвертация изображений через @jsquash (WASM) + Canvas + heic-to + utif (TIFF)
export async function convertImage(file, targetMime, onProgress) {
  onProgress?.(10);
  const srcType = file.type || '';
  const srcExt = file.name.split('.').pop().toLowerCase();

  // ── HEIC/HEIF ──
  if (srcExt === 'heic' || srcExt === 'heif') {
    const mod = await import('https://esm.sh/heic-to@1.6.6');
    const heicTo = mod.heicTo || mod.default;
    const blob = await heicTo({ blob: file, type: 'image/png' });
    onProgress?.(40);
    return canvasConvert(blob, targetMime, onProgress);
  }

  // ── TIFF ──
  if (srcExt === 'tiff' || srcExt === 'tif' || srcType === 'image/tiff') {
    const UTIF = await import('https://esm.sh/utif@3.1.0');
    const buffer = await file.arrayBuffer();
    const ifds = UTIF.decode(buffer);
    UTIF.decodeImage(buffer, ifds[0]);
    const rgba = UTIF.toRGBA8(ifds[0]);
    const imageData = new ImageData(new Uint8ClampedArray(rgba), ifds[0].width, ifds[0].height);
    onProgress?.(40);
    return encodeToTarget(imageData, targetMime, onProgress);
  }

  // ── JXL ──
  if (srcExt === 'jxl' || srcType === 'image/jxl') {
    const { decode } = await import('https://esm.sh/@jsquash/jxl@1.0.0');
    const buffer = await file.arrayBuffer();
    const imageData = await decode(buffer);
    onProgress?.(40);
    return encodeToTarget(imageData, targetMime, onProgress);
  }

  // ── AVIF ──
  if (srcExt === 'avif' || srcType === 'image/avif') {
    const { decode } = await import('https://esm.sh/@jsquash/avif@2.0.0');
    const buffer = await file.arrayBuffer();
    const imageData = await decode(buffer);
    onProgress?.(40);
    return encodeToTarget(imageData, targetMime, onProgress);
  }

  // ── Остальное (PNG, JPEG, WebP, BMP, GIF, SVG, ICO) через Canvas ──
  return canvasConvert(file, targetMime, onProgress);
}

async function canvasConvert(fileOrBlob, targetMime, onProgress) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(fileOrBlob);
  } catch (e) {
    // Fallback: загружаем через <img> (работает для SVG, ICO в некоторых браузерах)
    bitmap = await loadViaImageElement(fileOrBlob);
  }
  onProgress?.(30);

  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, 0, 0);
  onProgress?.(50);

  if (targetMime === 'image/png' || targetMime === 'image/jpeg' || targetMime === 'image/webp') {
    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => {
        if (blob) {
          onProgress?.(100);
          resolve(blob);
        } else {
          reject(new Error('Canvas не поддерживает формат ' + targetMime));
        }
      }, targetMime, targetMime === 'image/png' ? undefined : 0.92);
    });
  }

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  onProgress?.(70);
  return encodeToTarget(imageData, targetMime, onProgress);
}

function loadViaImageElement(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Не удалось декодировать изображение'));
    };
    img.src = url;
  });
}

async function encodeToTarget(imageData, targetMime, onProgress) {
  let encoded;
  if (targetMime === 'image/png') {
    const { encode } = await import('https://esm.sh/@jsquash/png@3.1.1');
    encoded = await encode(imageData);
  } else if (targetMime === 'image/jpeg') {
    const { encode } = await import('https://esm.sh/@jsquash/jpeg@1.5.0');
    encoded = await encode(imageData, { quality: 92 });
  } else if (targetMime === 'image/webp') {
    const { encode } = await import('https://esm.sh/@jsquash/webp@1.4.0');
    encoded = await encode(imageData);
  } else if (targetMime === 'image/avif') {
    const { encode } = await import('https://esm.sh/@jsquash/avif@2.0.0');
    encoded = await encode(imageData, { lossless: true });
  } else if (targetMime === 'image/jxl') {
    const { encode } = await import('https://esm.sh/@jsquash/jxl@1.0.0');
    encoded = await encode(imageData, { lossless: true });
  } else {
    throw new Error('Формат ' + targetMime + ' пока не поддерживается.');
  }
  onProgress?.(100);
  return new Blob([encoded], { type: targetMime });
}