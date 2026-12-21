import React from 'react';
import { Building2, Calendar } from 'lucide-react';

interface MedRegisteredScreenProps {
  onConfirm: () => void;
  hospitalName?: string;
  durationText?: string;
  summaryContent?: React.ReactNode;
}

export const MedRegisteredScreen: React.FC<MedRegisteredScreenProps> = ({
  onConfirm,
  hospitalName,
  durationText,
  summaryContent,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 md:absolute flex flex-col justify-between items-center overflow-hidden font-['Pretendard','Noto_Sans_KR',sans-serif]"
      style={{ backgroundColor: '#F5F6FA' }}
    >
      <div className="w-full h-full max-w-[430px] mx-auto flex flex-col items-center px-6 pt-[120px] sm:pt-[140px] pb-7 box-border">
        {/* 다정이 행복 아바타 + 체크 뱃지 */}
        <div className="relative w-[140px] h-[140px] shrink-0">
          <div
            className="absolute inset-0 rounded-full overflow-hidden"
            style={{ backgroundColor: '#DCEFE0' }}
          >
            <img
              src="/images/characters/dajeong_happy.png"
              alt="웃고 있는 다정이"
              className="absolute left-[22px] top-[18px] w-[100px] h-auto select-none"
            />
          </div>
          <div
            className="absolute -right-1 -bottom-0.5 w-12 h-12 box-border rounded-full flex items-center justify-center border-4"
            style={{ backgroundColor: '#2F8A4E', borderColor: '#F5F6FA' }}
            aria-hidden="true"
          >
            <svg width="24" height="24" viewBox="0 0 24 24">
              <path
                d="M5 12.5l4.5 4.5L19 7.5"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="3.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>

        {/* 완료 문구 */}
        <h1 className="mt-7 text-center text-[30px] sm:text-[32px] leading-[44px] font-black text-[#1B2333]">
          약 등록이
          <br />
          완료되었습니다!
        </h1>

        {/* 약 요약 카드 영역 (다녀온 병원 & 복용 기간 표시) */}
        <section
          className="mt-8 sm:mt-9 w-full box-border bg-white rounded-[26px] p-6 flex flex-col justify-center gap-4 min-h-[180px] sm:min-h-[200px] shadow-2xs"
          style={{ border: '1px solid #E3E7EF' }}
        >
          {summaryContent ? (
            summaryContent
          ) : (
            <div className="flex flex-col justify-center gap-4 py-2">
              {hospitalName && (
                <div className="flex items-center gap-4">
                  <div
                    className="w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center text-[#CF6529]"
                    style={{ backgroundColor: '#FDEBDD' }}
                  >
                    <Building2 className="w-6 h-6 stroke-[2.2]" />
                  </div>
                  <span className="text-[21px] sm:text-[23px] font-bold text-[#1B2333] leading-snug truncate">
                    {hospitalName}
                  </span>
                </div>
              )}

              {durationText && (
                <div className="flex items-center gap-4">
                  <div
                    className="w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center text-[#A8720A]"
                    style={{ backgroundColor: '#FFF1C9' }}
                  >
                    <Calendar className="w-6 h-6 stroke-[2.2]" />
                  </div>
                  <span className="text-[17px] sm:text-[19px] font-bold text-[#1B2333] leading-snug break-keep">
                    {durationText}
                  </span>
                </div>
              )}
            </div>
          )}
        </section>

        {/* 하단 확인 버튼 */}
        <button
          type="button"
          onClick={onConfirm}
          className="mt-auto w-full h-[68px] rounded-[22px] text-white text-[24px] font-extrabold cursor-pointer transition active:scale-98 shadow-md"
          style={{ backgroundColor: '#CF6529' }}
        >
          확인
        </button>
      </div>
    </div>
  );
};
