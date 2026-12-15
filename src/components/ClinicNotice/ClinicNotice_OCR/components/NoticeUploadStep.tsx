import React, { useRef } from 'react';

interface NoticeUploadStepProps {
  onImageSelected: (file: File) => void;
  onCancel?: () => void;
}

export const NoticeUploadStep: React.FC<NoticeUploadStepProps> = ({
  onImageSelected,
  onCancel,
}) => {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImageSelected(file);
    }
  };

  return (
    <div className="flex flex-col w-full max-w-xl mx-auto p-4 space-y-6">
      {/* 상단 헤더 */}
      <div className="flex items-center justify-between">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="text-gray-600 hover:text-gray-900 text-lg font-medium px-2 py-1 rounded-lg"
          >
            ← 뒤로
          </button>
        )}
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 text-center flex-1">
          병원 안내문 등록
        </h1>
        {onCancel && <div className="w-12" />}
      </div>

      {/* 안내 카드 */}
      <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm space-y-4">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-50 text-[#137333] text-3xl font-bold mb-1">
            📋
          </div>
          <h2 className="text-2xl font-bold text-slate-900">
            병원에서 받아오신 안내문을 찍어주세요
          </h2>
          <p className="text-lg text-gray-600 leading-relaxed">
            진료일과 다음 진료 예약 날짜, 주의사항을<br />
            글씨를 읽어서 자동으로 꼼꼼히 정리해 드릴게요.
          </p>
        </div>

        {/* 촬영 팁 박스 */}
        <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 space-y-2">
          <p className="text-base font-semibold text-slate-800">
            💡 사진 찍을 때 알아두세요
          </p>
          <ul className="text-base text-gray-600 space-y-1 list-disc list-inside">
            <li>안내문 종이가 화면에 가득 차게 찍어주세요.</li>
            <li>빛이 반사되거나 손가락이 글씨를 가리지 않게 해주세요.</li>
            <li>흔들리지 않고 밝은 곳에서 촬영하면 더 정확해요.</li>
          </ul>
        </div>
      </div>

      {/* 액션 버튼 영역 */}
      <div className="space-y-3">
        {/* 카메라로 촬영하기 */}
        <button
          type="button"
          onClick={() => cameraInputRef.current?.click()}
          className="w-full h-16 bg-[#e6f4ea] hover:bg-green-100 active:bg-green-200 text-[#137333] font-bold text-xl rounded-xl transition-all flex items-center justify-center space-x-2 shadow-sm"
        >
          <span className="text-2xl">📷</span>
          <span>안내문 사진 촬영하기</span>
        </button>

        {/* 앨범에서 사진 선택하기 */}
        <button
          type="button"
          onClick={() => galleryInputRef.current?.click()}
          className="w-full h-16 bg-white hover:bg-gray-50 active:bg-gray-100 text-slate-800 font-bold text-xl rounded-xl border border-gray-200 transition-all flex items-center justify-center space-x-2 shadow-sm"
        >
          <span className="text-2xl">🖼️</span>
          <span>앨범에서 사진 가져오기</span>
        </button>

        {/* 히든 파일 인풋 (카메라 촬영용) */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* 히든 파일 인풋 (앨범 선택용) */}
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>
    </div>
  );
};
