/**
 * =================================================================
 * [ClinicNotice_OCR] NoticeUploadStep.tsx
 * 1. 찍기 전 안내 및 사진 촬영/선택 + 흐림/어두움 화질 검사 모달
 * =================================================================
 */

import React, { useRef, useState } from 'react';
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
  const fileInputRef = useRef<HTMLInputElement>(null);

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
    if (fileInputRef.current) fileInputRef.current.value = '';
    fileInputRef.current?.click();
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
      {/* 상단 네비게이션 헤더 */}
      <div className="h-16 border-b border-[#E3E8EF] bg-white flex items-center px-4 sticky top-0 z-10">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 min-h-[44px] text-[18px] font-bold text-[#475569] active:opacity-70"
          >
            ← 이전으로
          </button>
        )}
        <div className="flex-1 text-center text-[20px] font-extrabold pr-12">
          사진 등록 안내
        </div>
      </div>

      <div className="p-4 flex flex-col gap-4 flex-1 max-w-[480px] mx-auto w-full">
        {/* 안내 카드 */}
        <div className="bg-white border-[1.5px] border-[#E3E8EF] rounded-[24px] p-5 flex flex-col gap-4 shadow-sm">
          <div>
            <div className="text-[23px] font-extrabold leading-tight">
              아래 예시처럼 찍어주세요!
            </div>
            <div className="text-[18px] font-bold text-[#334155] mt-1.5">
              진료 후 <span className="text-[#2E8B57]">안내문 1장</span>이면 돼요!
            </div>
          </div>

          <div className="flex flex-col gap-3.5 pt-1 border-t border-[#F1F5F9]">
            <div>
              <div className="text-[20px] font-extrabold text-[#1F2638]">① 밝은 곳에서</div>
              <div className="text-[16px] font-medium text-[#475569] pl-6 mt-0.5">
                어두우면 글씨가 잘 안 보여요
              </div>
            </div>
            <div>
              <div className="text-[20px] font-extrabold text-[#1F2638]">② 종이 전체가 보이도록</div>
              <div className="text-[16px] font-medium text-[#475569] pl-6 mt-0.5">
                병원 이름, 예약 날짜, 시간이 모두 보여야 해요
              </div>
            </div>
            <div>
              <div className="text-[20px] font-extrabold text-[#1F2638]">③ 바르게 펴놓고 촬영해주세요</div>
              <div className="text-[16px] font-medium text-[#475569] pl-6 mt-0.5">
                빛 반사나 구김이 심하면 잘 안 보여요
              </div>
            </div>
          </div>
        </div>

        {/* 사진 업로드 카드 */}
        <div className="bg-white border-[1.5px] border-[#E3E8EF] rounded-[24px] p-5 flex flex-col gap-3.5 shadow-sm">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-full bg-[#FBF3B4] text-[#6B5300] text-[18px] font-extrabold flex items-center justify-center">
              1
            </span>
            <span className="text-[20px] font-extrabold">안내문 사진</span>
          </div>

          {/* 사진 미리보기 or 예시 영역 */}
          {previewUrl ? (
            <div className="aspect-[4/3] rounded-[18px] overflow-hidden bg-black flex items-center justify-center border border-[#CBD5E1]">
              <img
                src={previewUrl}
                alt="안내문 미리보기"
                className="w-full h-full object-contain"
              />
            </div>
          ) : (
            <div className="aspect-[4/3] rounded-[18px] bg-[#E9EDF3] flex flex-col items-center justify-center text-[#475569] font-bold text-[17px] border border-[#CBD5E1]">
              <span>📄 안내문 예시 사진</span>
              <span className="text-[14px] text-[#64748B] font-medium mt-1">(개인정보는 자동으로 가려져요)</span>
            </div>
          )}

          {/* 숨겨진 input 엘리먼트 (사진 촬영/앨범 선택 통합) */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />

          {/* 2가지 등록 방법 버튼: 사진으로 선택하기 & 직접 선택하기 */}
          <div className="grid grid-cols-2 gap-3 mt-1">
            {/* 1. 사진으로 선택하기 (이모티콘 2개: 카메라 + 앨범) */}
            <button
              type="button"
              disabled={isLoading}
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[100px] rounded-[20px] bg-[#FFFBEF] border-[2.5px] border-[#F2C94C] text-[#5A2A0C] font-extrabold text-[19px] flex flex-col items-center justify-center gap-1.5 active:scale-[0.98] transition-transform shadow-xs"
            >
              <div className="flex items-center gap-1 text-2xl">
                <span>📷</span>
                <span>🖼️</span>
              </div>
              <span>사진으로 선택하기</span>
            </button>

            {/* 2. 직접 선택하기 (이모티콘 1개) */}
            <button
              type="button"
              disabled={isLoading}
              onClick={onManualInput}
              className="min-h-[100px] rounded-[20px] bg-[#F0FDF4] border-[2.5px] border-[#86EFAC] text-[#14532D] font-extrabold text-[19px] flex flex-col items-center justify-center gap-1.5 active:scale-[0.98] transition-transform shadow-xs"
            >
              <div className="text-2xl">
                <span>✍️</span>
              </div>
              <span>직접 선택하기</span>
            </button>
          </div>
        </div>
      </div>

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
