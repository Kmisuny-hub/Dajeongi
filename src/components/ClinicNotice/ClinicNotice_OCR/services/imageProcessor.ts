/**
 * =================================================================
 * [ClinicNotice_OCR] imageProcessor.ts
 * HTML5 Canvas 기반 모바일 촬영 이미지 정규화 및 품질 검사
 * - 긴 변 최대 2000px 리사이징
 * - EXIF 회전 보정 및 색상(형광펜) 보존
 * - 선명도(흐림) 및 밝기(어두움) 검사
 * =================================================================
 */

export interface NormalizedImageResult {
  dataUrl: string;
  base64: string;
  mimeType: string;
  width: number;
  height: number;
  quality: {
    isBlurry: boolean;
    isDark: boolean;
    brightness: number; // 0 ~ 255
    sharpnessScore: number;
  };
}

/**
 * 캔버스의 밝기 및 선명도(대비/에지) 분석 유틸리티
 */
function analyzeCanvasQuality(canvas: HTMLCanvasElement): {
  isBlurry: boolean;
  isDark: boolean;
  brightness: number;
  sharpnessScore: number;
} {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { isBlurry: false, isDark: false, brightness: 128, sharpnessScore: 100 };
  }

  const width = canvas.width;
  const height = canvas.height;
  const sampleStep = Math.max(1, Math.floor(Math.min(width, height) / 200)); // 샘플링 가속화
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  let totalBrightness = 0;
  let sampleCount = 0;
  let laplacianSum = 0;

  // 간단한 라플라시안 에지 검출로 선명도(Blur) 측정
  for (let y = sampleStep; y < height - sampleStep; y += sampleStep) {
    for (let x = sampleStep; x < width - sampleStep; x += sampleStep) {
      const idx = (y * width + x) * 4;
      // 그레이스케일 변환 (Luminance)
      const gray = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      totalBrightness += gray;
      sampleCount++;

      // 주변 픽셀과의 밝기 차이(에지) 계산
      const upIdx = ((y - sampleStep) * width + x) * 4;
      const downIdx = ((y + sampleStep) * width + x) * 4;
      const leftIdx = (y * width + (x - sampleStep)) * 4;
      const rightIdx = (y * width + (x + sampleStep)) * 4;

      const upGray = 0.299 * data[upIdx] + 0.587 * data[upIdx + 1] + 0.114 * data[upIdx + 2];
      const downGray = 0.299 * data[downIdx] + 0.587 * data[downIdx + 1] + 0.114 * data[downIdx + 2];
      const leftGray = 0.299 * data[leftIdx] + 0.587 * data[leftIdx + 1] + 0.114 * data[leftIdx + 2];
      const rightGray = 0.299 * data[rightIdx] + 0.587 * data[rightIdx + 1] + 0.114 * data[rightIdx + 2];

      const laplacian = Math.abs(4 * gray - upGray - downGray - leftGray - rightGray);
      laplacianSum += laplacian;
    }
  }

  const avgBrightness = sampleCount > 0 ? totalBrightness / sampleCount : 128;
  const avgSharpness = sampleCount > 0 ? laplacianSum / sampleCount : 100;

  // 기준값: 평균 밝기 < 50 이면 어두움, 에지 강도 < 8 이면 과도하게 흐림
  const isDark = avgBrightness < 50;
  const isBlurry = avgSharpness < 6.5;

  return {
    isBlurry,
    isDark,
    brightness: Math.round(avgBrightness),
    sharpnessScore: Math.round(avgSharpness * 10) / 10,
  };
}

/**
 * 이미지 Blob/File을 Canvas를 통해 최대 변 2000px 이하로 리사이징하고 압축 및 품질 분석
 */
export async function normalizeNoticeImage(
  file: Blob | File,
  maxSide = 2000,
  quality = 0.9
): Promise<NormalizedImageResult> {
  let bmp: ImageBitmap | null = null;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch (err) {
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
    const qualityResult = analyzeCanvasQuality(canvas);
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    const base64 = dataUrl.replace(/^data:image\/jpeg;base64,/, '');

    return {
      dataUrl,
      base64,
      mimeType: 'image/jpeg',
      width: targetWidth,
      height: targetHeight,
      quality: qualityResult,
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
        const qualityResult = analyzeCanvasQuality(canvas);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const base64 = dataUrl.replace(/^data:image\/jpeg;base64,/, '');

        resolve({
          dataUrl,
          base64,
          mimeType: 'image/jpeg',
          width: targetWidth,
          height: targetHeight,
          quality: qualityResult,
        });
      };
      img.onerror = () => reject(new Error('이미지를 불러오는데 실패했습니다.'));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error('파일을 읽는데 실패했습니다.'));
    reader.readAsDataURL(file);
  });
}
