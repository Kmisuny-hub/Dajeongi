/**
 * =================================================================
 * [ClinicNotice] imageProcessor.ts
 * HTML5 Canvas 기반 모바일 촬영 이미지 정규화 및 압축 유틸리티
 * (최대 변 2048px 이하 리사이징 및 Base64 JPEG 변환)
 * =================================================================
 */

export interface NormalizedImageResult {
  dataUrl: string;
  base64: string;
  mimeType: string;
  width: number;
  height: number;
}

/**
 * 이미지 Blob/File을 Canvas를 통해 최대 변 maxSide(기본 2048px) 이하로 리사이징하고 압축합니다.
 */
export async function normalizeNoticeImage(
  file: Blob | File,
  maxSide = 2048,
  quality = 0.85
): Promise<NormalizedImageResult> {
  let bmp: ImageBitmap | null = null;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch (err) {
    console.warn('[ClinicNotice] createImageBitmap 실패, Fallback 이미지 로더 사용:', err);
    bmp = null;
  }

  if (bmp) {
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const targetWidth = Math.max(1, Math.round(bmp.width * scale));
    const targetHeight = Math.max(1, Math.round(bmp.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas context를 생성할 수 없습니다.');
    }

    ctx.drawImage(bmp, 0, 0, targetWidth, targetHeight);
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    const base64 = dataUrl.replace(/^data:image\/jpeg;base64,/, '');

    return {
      dataUrl,
      base64,
      mimeType: 'image/jpeg',
      width: targetWidth,
      height: targetHeight,
    };
  }

  // Fallback (FileReader + Image 객체)
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const targetWidth = Math.max(1, Math.round(img.width * scale));
        const targetHeight = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context를 생성할 수 없습니다.'));
          return;
        }

        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const base64 = dataUrl.replace(/^data:image\/jpeg;base64,/, '');

        resolve({
          dataUrl,
          base64,
          mimeType: 'image/jpeg',
          width: targetWidth,
          height: targetHeight,
        });
      };
      img.onerror = () => reject(new Error('이미지를 불러오는데 실패했습니다.'));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error('파일을 읽는데 실패했습니다.'));
    reader.readAsDataURL(file);
  });
}
