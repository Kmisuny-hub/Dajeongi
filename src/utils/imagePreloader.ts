import dajeongHappyImg from '../components/HospitalRegister/assets/dajeong_happy.png';

/**
 * 캐릭터 이미지 및 중요 그래픽 에셋을 백그라운드에서 즉시 다운로드 & 디코딩하여
 * 완료 화면 진입 시 딜레이 없이 즉시 표출되도록 하는 프리로더
 */
export function preloadCommonAssets(): void {
  if (typeof window === 'undefined') return;

  try {
    const img = new Image();
    img.src = dajeongHappyImg;
    if ('decode' in img && typeof img.decode === 'function') {
      img.decode().catch(() => {});
    }
  } catch {
    // ignore
  }
}

// 모듈 로드 시점에 즉시 프리로드 실행
if (typeof window !== 'undefined') {
  preloadCommonAssets();
}
