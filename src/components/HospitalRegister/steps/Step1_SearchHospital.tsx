import React, { useState } from 'react';
import { Search, MapPin, Building2, ChevronRight } from 'lucide-react';
import { HospitalFormData } from '../types';
import { DepartmentBadge } from '../ui/DepartmentBadge';

interface Step1Props {
  formData: HospitalFormData;
  updateFormData: (fields: Partial<HospitalFormData>) => void;
  onNext: () => void;
}

const COMMON_DEPARTMENTS = [
  { name: '내과', icon: '🩺' },
  { name: '정형외과', icon: '🦴' },
  { name: '안과', icon: '👁️' },
  { name: '이비인후과', icon: '👂' },
  { name: '치과', icon: '🦷' },
  { name: '피부과', icon: '🧴' },
  { name: '가정의학과', icon: '👨‍👩‍👧' },
  { name: '한의원', icon: '🌿' },
];

const RECENT_HOSPITALS = [
  { name: '서울아산병원', dept: '내과', address: '서울 송파구 올림픽로43길 88' },
  { name: '행복한정형외과의원', dept: '정형외과', address: '서울 강남구 테헤란로 123' },
  { name: '밝은안과의원', dept: '안과', address: '서울 서초구 서초대로 456' },
];

export const Step1_SearchHospital: React.FC<Step1Props> = ({
  formData,
  updateFormData,
  onNext,
}) => {
  const [searchTerm, setSearchTerm] = useState(formData.hospitalName);

  const handleSelectHospital = (name: string, dept?: string, address?: string) => {
    updateFormData({
      hospitalName: name,
      ...(dept ? { department: dept } : {}),
      ...(address ? { address } : {}),
    });
    setSearchTerm(name);
  };

  const handleDepartmentSelect = (dept: string) => {
    updateFormData({ department: dept });
  };

  const isNextEnabled = formData.hospitalName.trim().length > 0;

  return (
    <div className="space-y-6 pb-24">
      {/* 타이틀 안내 */}
      <div>
        <h2 className="text-xl font-bold text-gray-900">어느 병원에 방문하시나요?</h2>
        <p className="text-sm text-gray-500 mt-1">
          병원 이름이나 진료과를 선택해 주세요.
        </p>
      </div>

      {/* 검색 인풋 */}
      <div className="relative">
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            updateFormData({ hospitalName: e.target.value });
          }}
          placeholder="예: 서울병원, 튼튼내과의원"
          className="w-full pl-11 pr-4 py-3.5 bg-gray-50 border border-gray-300 rounded-2xl text-base focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
        />
        <Search className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
      </div>

      {/* 진료과 선택 뱃지들 */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-2.5">
          주요 진료과 선택
        </label>
        <div className="flex flex-wrap gap-2">
          {COMMON_DEPARTMENTS.map((dept) => (
            <DepartmentBadge
              key={dept.name}
              label={dept.name}
              icon={dept.icon}
              isSelected={formData.department === dept.name}
              onClick={() => handleDepartmentSelect(dept.name)}
            />
          ))}
        </div>
      </div>

      {/* 최근 방문 / 추천 병원 리스트 */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-2">
          최근 방문한 병원
        </label>
        <div className="space-y-2">
          {RECENT_HOSPITALS.map((h) => (
            <button
              key={h.name}
              type="button"
              onClick={() => handleSelectHospital(h.name, h.dept, h.address)}
              className={`w-full p-3.5 rounded-xl border text-left flex items-center justify-between transition-colors ${
                formData.hospitalName === h.name
                  ? 'border-blue-600 bg-blue-50/50'
                  : 'border-gray-200 bg-white hover:bg-gray-50'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600 flex-shrink-0 mt-0.5">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-gray-900">{h.name}</span>
                    <span className="text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">
                      {h.dept}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-gray-500 mt-1">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{h.address}</span>
                  </div>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-gray-400" />
            </button>
          ))}
        </div>
      </div>

      {/* 하단 고정 다음 버튼 */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white/90 backdrop-blur border-t border-gray-100 max-w-md mx-auto">
        <button
          type="button"
          disabled={!isNextEnabled}
          onClick={onNext}
          className={`w-full py-4 rounded-2xl text-lg font-bold transition-all shadow-md ${
            isNextEnabled
              ? 'bg-blue-600 text-white active:scale-[0.98]'
              : 'bg-gray-200 text-gray-400 cursor-not-allowed'
          }`}
        >
          다음 단계로 (1/3)
        </button>
      </div>
    </div>
  );
};
