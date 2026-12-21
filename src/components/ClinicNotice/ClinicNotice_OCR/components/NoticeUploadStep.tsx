/**
 * =================================================================
 * [ClinicNotice_OCR] NoticeUploadStep.tsx
 * 1. 찍기 전 안내 및 사진 촬영/선택 + 흐림/어두움 화질 검사 모달
 * =================================================================
 */

import React, { useRef, useState } from 'react';
import { Camera, Images, X } from 'lucide-react';
import { normalizeNoticeImage, NormalizedImageResult } from '../services/imageProcessor';

interface NoticeUploadStepProps {
  onImageSelected: (file: File, normalized: NormalizedImageResult) => void;
  onManualInput?: () => void;
  onBack?: () => void;
  isLoading?: boolean;
}

export const NoticeUploadStep: React.FC<NoticeUploadStepProps> = ({
  onImageSelected,
  onManualInput,
  onBack,
  isLoading = false,
}) => {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  // 가이드 팝업 상태
  const [showGuideModal, setShowGuideModal] = useState<boolean>(false);

  // 화질 경고 모달 상태
  const [qualityWarning, setQualityWarning] = useState<{
    show: boolean;
    type: 'blur' | 'dark';
    file: File | null;
    normalized: NormalizedImageResult | null;
  }>({
    show: false,
    type: 'blur',
    file: null,
    normalized: null,
  });

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const normalized = await normalizeNoticeImage(file, 2000, 0.9);
      setPreviewUrl(normalized.dataUrl);

      // 화질 검사 (흐림 또는 어두움)
      if (normalized.quality.isBlurry || normalized.quality.isDark) {
        setQualityWarning({
          show: true,
          type: normalized.quality.isBlurry ? 'blur' : 'dark',
          file,
          normalized,
        });
        return;
      }

      // 정상적인 경우 바로 상위로 전달
      onImageSelected(file, normalized);
    } catch (err) {
      console.error('[NoticeUploadStep] 이미지 처리 실패:', err);
      alert('이미지를 불러오는 중 문제가 발생했습니다. 다시 시도해 주세요.');
    }
  };

  const handleRetake = () => {
    setQualityWarning({ show: false, type: 'blur', file: null, normalized: null });
    setPreviewUrl(null);
    if (cameraInputRef.current) cameraInputRef.current.value = '';
    cameraInputRef.current?.click();
  };

  const handleProceedAnyway = () => {
    if (qualityWarning.file && qualityWarning.normalized) {
      const { file, normalized } = qualityWarning;
      setQualityWarning({ show: false, type: 'blur', file: null, normalized: null });
      onImageSelected(file, normalized);
    }
  };

  return (
    <div className="flex flex-col min-h-full bg-[#F5F7FA] text-[#1F2638] font-sans pb-10">
      {/* 히든 파일 인풋 (1: 카메라 즉시 촬영, 2: 사진첩 앨범 즉시 열기) */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFileChange}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/png,image/jpeg,image/jpg,image/webp,image/heic,image/heif,image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* 상단 네비게이션 헤더: ← 이전으로 | 사진 등록 ⓘ */}
      <div className="h-16 border-b border-[#E3E8EF] bg-white flex items-center px-4 sticky top-0 z-10 justify-between">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 min-h-[44px] text-[18px] font-bold text-[#475569] active:opacity-70 cursor-pointer"
          >
            ← 이전으로
          </button>
        )}

        <div className="flex items-center justify-center gap-1.5 flex-1 pr-14">
          <span className="text-[20px] font-extrabold text-[#1F2638]">사진 등록</span>
          <button
            type="button"
            onClick={() => setShowGuideModal(true)}
            className="w-5 h-5 rounded-full border-2 border-emerald-500 text-emerald-600 flex items-center justify-center text-xs font-black hover:bg-emerald-50 active:scale-90 transition cursor-pointer"
            title="사진 등록 가이드"
            aria-label="사진 등록 가이드 보기"
          >
            i
          </button>
        </div>
      </div>

      <div className="p-4 flex flex-col gap-4 flex-1 max-w-[480px] mx-auto w-full">
        {/* 사진 업로드 카드 */}
        <div className="bg-white border-[1.5px] border-[#E3E8EF] rounded-[24px] p-5 flex flex-col gap-4 shadow-sm">
          {/* 예시 사진 제목 (숫자 없이 '진료 후 안내문') */}
          <h3 className="text-[19px] sm:text-[20px] font-black text-slate-900 tracking-tight">
            진료 후 안내문
          </h3>

          {/* 사진 미리보기 or 예시 영역 (검정 베젤 + 중앙 흰색 볼드 '예 시') */}
          {previewUrl ? (
            <div className="aspect-[4/3] rounded-[18px] overflow-hidden bg-black flex items-center justify-center border-2 border-slate-800">
              <img
                src={previewUrl}
                alt="안내문 미리보기"
                className="w-full h-full object-contain"
              />
            </div>
          ) : (
            <div className="relative aspect-[4/3] rounded-[18px] bg-slate-950 overflow-hidden flex items-center justify-center border-2 border-slate-900 shadow-md select-none">
              <img
                src="/images/guide/hospital_guide.jpg"
                alt="안내문 예시"
                className="w-full h-full object-contain opacity-70"
              />
              <div className="absolute inset-2 border border-white/20 rounded-xl pointer-events-none" />
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <span
                  className="text-[63px] sm:text-[78px] font-extrabold text-white tracking-normal select-none"
                  style={{
                    fontFamily: "'NanumSquare', 'Pretendard', sans-serif",
                    fontWeight: 800,
                    textShadow: '0 2px 10px rgba(0, 0, 0, 0.8)',
                  }}
                >
                  예 시
                </span>
              </div>
            </div>
          )}

          {/* 2가지 등록 버튼: 촬영하기 & 사진 가져오기 (단 1회 클릭 직통 실행) */}
          <div className="grid grid-cols-2 gap-3 mt-1">
            {/* 1. 📷 촬영하기 버튼 */}
            <button
              type="button"
              disabled={isLoading}
              onClick={() => cameraInputRef.current?.click()}
              className="min-h-[58px] rounded-2xl border-2 border-[#86EFAC] bg-[#F0FDF4] hover:bg-[#DCFCE7] text-[#14532D] font-black text-[17px] sm:text-[18px] flex items-center justify-center gap-2 active:scale-[0.98] transition shadow-xs cursor-pointer"
            >
              <Camera className="w-5 h-5 text-[#16A34A] stroke-[2.4]" />
              <span>촬영하기</span>
            </button>

            {/* 2. 🖼️ 사진 가져오기 버튼 */}
            <button
              type="button"
              disabled={isLoading}
              onClick={() => {
                if (galleryInputRef.current) {
                  galleryInputRef.current.value = '';
                  galleryInputRef.current.click();
                }
              }}
              className="min-h-[58px] rounded-2xl border-2 border-[#93C5FD] bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E40AF] font-black text-[17px] sm:text-[18px] flex items-center justify-center gap-2 active:scale-[0.98] transition shadow-xs cursor-pointer"
            >
              <Images className="w-5 h-5 text-[#2563EB] stroke-[2.4]" />
              <span>사진 가져오기</span>
            </button>
          </div>
        </div>
      </div>

      {/* 사진 등록 가이드 팝업 모달 */}
      {showGuideModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="w-full max-w-[360px] bg-white rounded-[28px] p-6 space-y-5 shadow-2xl animate-scale-up border border-slate-100">
            {/* 상단 헤더 */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-slate-900 font-black text-[19px]">
                <span className="w-6 h-6 rounded-full border-2 border-emerald-500 text-emerald-600 flex items-center justify-center text-xs font-black">
                  i
                </span>
                <span>사진 등록 가이드</span>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 transition cursor-pointer"
              >
                <X className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>

            {/* 본문 가이드 */}
            <div className="space-y-4 text-left">
              <h3 className="text-[20px] font-black text-slate-900">
                이렇게 등록해주세요!
              </h3>

              <div className="space-y-3.5">
                <div className="space-y-0.5">
                  <h4 className="text-[17px] font-black text-slate-900">
                    ① 밝은 곳에서
                  </h4>
                  <p className="text-[15px] font-semibold text-slate-600 pl-4">
                    어두우면 글씨가 잘 안보여요
                  </p>
                </div>

                <div className="space-y-0.5">
                  <h4 className="text-[17px] font-black text-slate-900">
                    ② 전체가 보이도록
                  </h4>
                  <p className="text-[15px] font-semibold text-slate-600 pl-4">
                    잘린 부분 없이 화면에 쏙 담아주세요
                  </p>
                </div>

                <div className="space-y-0.5">
                  <h4 className="text-[17px] font-black text-slate-900">
                    ③ 바르게 펴놓고
                  </h4>
                  <p className="text-[15px] font-semibold text-slate-600 pl-4">
                    접힌 곳 없이 펼쳐서 위에서 찍어주세요
                  </p>
                </div>
              </div>
            </div>

            {/* 확인했어요 버튼 */}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="w-full py-4 rounded-2xl bg-[#00B86B] hover:bg-[#009E5B] text-white font-black text-[18px] shadow-md active:scale-[0.98] transition cursor-pointer flex items-center justify-center"
              >
                확인했어요
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 화질 경고 모달 (사진이 흐리거나 어두울 때) */}
      {qualityWarning.show && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-[28px] max-w-[390px] w-full overflow-hidden shadow-2xl flex flex-col animate-in fade-in duration-200">
            <div className="h-14 border-b border-[#E3E8EF] flex items-center justify-center text-[19px] font-extrabold text-[#1F2638]">
              사진 확인
            </div>

            <div className="p-5 flex flex-col gap-4">
              {previewUrl && (
                <div className="aspect-[4/3] rounded-[20px] overflow-hidden bg-[#D9DEE5] flex items-center justify-center">
                  <img src={previewUrl} alt="방금 찍은 사진" className="w-full h-full object-cover" />
                </div>
              )}

              <div className="bg-[#FFF8F5] border-[1.5px] border-[#FBD5C5] rounded-[20px] p-5 text-center flex flex-col gap-2">
                <div className="text-[23px] font-extrabold text-[#9A3412]">
                  {qualityWarning.type === 'blur' ? '사진이 조금 흐려요' : '사진이 조금 어두워요'}
                </div>
                <div className="text-[17px] text-[#334155] font-medium leading-relaxed">
                  휴대폰을 두 손으로 가만히 들고<br />
                  다시 한 번 찍어 주세요
                </div>
              </div>

              <div className="flex flex-col gap-2.5 mt-2">
                <button
                  type="button"
                  onClick={handleRetake}
                  className="min-h-[64px] rounded-[18px] bg-[#BF5512] text-white text-[20px] font-extrabold shadow-md active:bg-[#9C430B]"
                >
                  다시 찍기
                </button>
                <button
                  type="button"
                  onClick={handleProceedAnyway}
                  className="min-h-[54px] rounded-[18px] bg-white border-2 border-[#CBD5E1] text-[#475569] text-[17px] font-bold"
                >
                  이 사진 그대로 계속하기
                </button>
                {onManualInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setQualityWarning({ show: false, type: 'blur', file: null, normalized: null });
                      onManualInput();
                    }}
                    className="min-h-[50px] text-[#64748B] text-[16px] font-bold underline"
                  >
                    글자로 직접 입력하기
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
