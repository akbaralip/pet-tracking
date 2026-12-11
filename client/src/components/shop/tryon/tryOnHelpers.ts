import type { TryOnTransformState } from '../../../types/shop';

export const DEFAULT_TRY_ON_TRANSFORM: TryOnTransformState = {
  photoZoom: 1,
  chain: {
    x: 0.5,
    y: 0.62,
    scale: 0.54,
    rotation: 0,
    visible: true,
  },
  locket: {
    x: 0.5,
    y: 0.72,
    scale: 0.24,
    rotation: 0,
    visible: true,
  },
  sourcePetId: null,
  sourcePhotoUrl: null,
};

export const getFinishFilterCss = (colorSlug?: string | null): string => {
  switch (colorSlug) {
    case 'gold':
      return 'sepia(0.85) saturate(2.1) brightness(1.04) hue-rotate(6deg)';
    case 'rose-gold':
      return 'sepia(0.65) saturate(1.75) brightness(1.02) hue-rotate(322deg)';
    case 'black':
      return 'brightness(0.32) contrast(1.25)';
    default:
      return 'none';
  }
};

const loadImageWithCleanup = async (
  src: string
): Promise<{ img: HTMLImageElement; cleanup: () => void }> => {
  const isLocalOrData = src.startsWith('blob:') || src.startsWith('data:');
  let objectUrl: string | null = null;
  let resolvedSrc = src;

  if (!isLocalOrData) {
    try {
      const response = await fetch(src, { mode: 'cors' });
      if (response.ok) {
        const blob = await response.blob();
        objectUrl = URL.createObjectURL(blob);
        resolvedSrc = objectUrl;
      }
    } catch {
      // Fallback to direct crossOrigin img element
    }
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    if (!isLocalOrData && !objectUrl) {
      el.crossOrigin = 'anonymous';
    }
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to load image into preview canvas.'));
    el.src = resolvedSrc;
  });

  return {
    img,
    cleanup: () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    },
  };
};

interface CompositeExportOptions {
  dogPhotoSrc: string;
  chainOverlaySrc: string | null;
  locketOverlaySrc: string | null;
  colorSlug?: string | null;
  transform: TryOnTransformState;
}

/**
 * Render the layered dog photo + chain overlay + locket overlay onto an offscreen canvas
 * without altering the original dog photograph.
 */
export const renderTryOnCompositeToFile = async ({
  dogPhotoSrc,
  chainOverlaySrc,
  locketOverlaySrc,
  colorSlug,
  transform,
}: CompositeExportOptions): Promise<File> => {
  const width = 960;
  const height = 720;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable in this browser.');
  }

  const cleanups: Array<() => void> = [];
  try {
    const bgAsset = await loadImageWithCleanup(dogPhotoSrc);
    cleanups.push(bgAsset.cleanup);

    // Draw background dog photo cover-fitted with photoZoom
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, width, height);

    const imgRatio = bgAsset.img.width / Math.max(bgAsset.img.height, 1);
    const stageRatio = width / height;
    let drawW = width;
    let drawH = height;
    if (imgRatio > stageRatio) {
      drawH = height;
      drawW = height * imgRatio;
    } else {
      drawW = width;
      drawH = width / Math.max(imgRatio, 0.01);
    }

    const zoom = Math.max(1, Math.min(2.5, transform.photoZoom || 1));
    drawW *= zoom;
    drawH *= zoom;
    const drawX = (width - drawW) / 2;
    const drawY = (height - drawH) / 2;
    ctx.drawImage(bgAsset.img, drawX, drawY, drawW, drawH);

    const filterCss = getFinishFilterCss(colorSlug);

    // Draw Chain Overlay
    if (transform.chain.visible && chainOverlaySrc) {
      const chainAsset = await loadImageWithCleanup(chainOverlaySrc);
      cleanups.push(chainAsset.cleanup);

      const targetW = width * transform.chain.scale;
      const aspect = chainAsset.img.height / Math.max(chainAsset.img.width, 1);
      const targetH = targetW * (aspect || 0.5);

      ctx.save();
      ctx.translate(transform.chain.x * width, transform.chain.y * height);
      ctx.rotate((transform.chain.rotation * Math.PI) / 180);
      if ('filter' in ctx) {
        ctx.filter = filterCss;
      }
      ctx.drawImage(chainAsset.img, -targetW / 2, -targetH / 2, targetW, targetH);
      ctx.restore();
    }

    // Draw Locket Overlay
    if (transform.locket.visible && locketOverlaySrc) {
      const locketAsset = await loadImageWithCleanup(locketOverlaySrc);
      cleanups.push(locketAsset.cleanup);

      const targetW = width * transform.locket.scale;
      const aspect = locketAsset.img.height / Math.max(locketAsset.img.width, 1);
      const targetH = targetW * (aspect || 1);

      ctx.save();
      ctx.translate(transform.locket.x * width, transform.locket.y * height);
      ctx.rotate((transform.locket.rotation * Math.PI) / 180);
      if ('filter' in ctx) {
        ctx.filter = filterCss;
      }
      ctx.drawImage(locketAsset.img, -targetW / 2, -targetH / 2, targetW, targetH);
      ctx.restore();
    }

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => {
        if (result) resolve(result);
        else reject(new Error('Failed to export try-on preview image.'));
      }, 'image/png');
    });

    return new File([blob], 'virtual-try-on-preview.png', { type: 'image/png' });
  } finally {
    cleanups.forEach((fn) => fn());
  }
};
