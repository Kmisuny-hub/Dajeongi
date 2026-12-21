import React from 'react';
import { User, FileText, Stethoscope } from 'lucide-react';
import { HospitalFormData } from '../types';

interface Step3Props {
  formData: HospitalFormData;
  updateFormData: (fields: Partial<HospitalFormData>) => void;
  onSubmit: () => void;
  onPrev: () => void;
}

export const Step3_DoctorAndMemo: React.FC<Step3Props> = ({
  formData,
  updateFormData,
  onSubmit,
  onPrev,
}) => {
  return (
    <div className="space-y-6 pb-24">
      {/* 타이틀 안내 */}
      <div>
        <h2 className="text-xl font-bold text-gray-900">추가 정보 입력 (선택)</h2>
        <p className="text-sm text-gray-500 mt-1">
          담당 의사 선생님이나 진료 시 확인할 내용을 적어주세요.
        </p>
      </div>

      {/* 요약 박스 (시니어가 쉽게 재확인할 수 있도록) */}
      <div className="p-4 bg-blue-50/70 border border-blue-100 rounded-2xl space-y-1.5">
        <div className="text-xs text-blue-600 font-bold">선택된 일정 요약</div>
        <div className="text-base font-bold text-gray-900">
          {formData.hospitalName} ({formData.department || '진료과 미지정'})
        </div>
        <div className="text-sm text-gray-600 font-medium">
          {formData.visitDate} {formData.visitTime}
        </div>
      </div>

      {/* 담당 의사 */}
      <div className="space-y-2">
        <label className="flex items-center gap-2 text-sm font-semibold text-gray-700">
          <User className="w-4 h-4 text-blue-600" />
          <span>담당 의사 성함</span>
        </label>
        <input
          type="text"
          value={formData.doctorName || ''}
          onChange={(e) => updateFormData({ doctorName: e.target.value })}
          placeholder="예: 김다정 교수님"
          className="w-full p-3.5 border border-gray-300 rounded-xl bg-white text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {/* 진료 목적 / 증상 */}
      <div className="space-y-2">
        <label className="flex items-center gap-2 text-sm font-semibold text-gray-700">
          <Stethoscope className="w-4 h-4 text-blue-600" />
          <span>진료 목적 또는 증상</span>
        </label>
        <input
          type="text"
          value={formData.purpose || ''}
          onChange={(e) => updateFormData({ purpose: e.target.value })}
          placeholder="예: 혈압약 처방, 무릎 물리치료"
          className="w-full p-3.5 border border-gray-300 rounded-xl bg-white text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {/* 메모 */}
      <div className="space-y-2">
        <label className="flex items-center gap-2 text-sm font-semibold text-gray-700">
          <FileText className="w-4 h-4 text-blue-600" />
          <span>기타 메모 / 주의사항</span>
        </label>
        <textarea
          rows={3}
          value={formData.memo || ''}
          onChange={(e) => updateFormData({ memo: e.target.value })}
          placeholder="예: 공복 상태로 방문하기, 신분증 지참"
          className="w-full p-3.5 border border-gray-300 rounded-xl bg-white text-base focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
        />
      </div>

      {/* 하단 버튼 바 */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white/90 backdrop-blur border-t border-gray-100 max-w-md mx-auto flex gap-3">
        <button
          type="button"
          onClick={onPrev}
          className="w-1/3 py-4 rounded-2xl text-base font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors"
        >
          이전
        </button>
        <button
          type="button"
          onClick={onSubmit}
          className="w-2/3 py-4 rounded-2xl text-base font-bold bg-blue-600 text-white shadow-md active:scale-[0.98] transition-all"
        >
          병원 일정 등록 완료
        </button>
      </div>
    </div>
  );
};
