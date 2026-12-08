# 다정이 (Dajeongi) 🧡

> **어르신의 복약·병원 일정과 자녀의 안심을 이어주는 모바일 웹서비스**  
> 70대 이상 고령 사용자와 4060 자녀 보호자를 위한 원터치 건강 케어 플랫폼

---

## 📱 프로젝트 핵심 가치 및 특징

1. **시니어(고령 사용자) 중심 UX**:
   - 노안을 고려한 **초대형 글꼴 및 고대비 색상** 체계
   - 정시 PUSH 알림과 친절한 **어린이/다정이 음성 안내(TTS)**
   - 복잡한 조작 없는 **원터치 [약 먹었어요] 완료 버튼** (60px 이상 터치 영역)
   - 약봉투 및 병원 안내문 **사진 촬영 OCR 자동 일정 추출 및 등록**
   - 위급 시 자녀에게 바로 전화하는 **긴급 SOS 버튼**

2. **보호자(자녀) 안심 모니터링**:
   - 부모님 오늘 **복약 완료 타임라인 실시간 원격 확인**
   - 부모님 스마트폰 **배터리 잔량 및 방전 예방 모니터링**
   - 부모님 진료일(D-Day) 및 **채혈 검사 전 금식 지침 리마인드**
   - 타지에서도 대신 등록해 드리는 **약/병원 일정 대리 등록**
   - 주간 복약 성공률 통계 및 **주간 안심 리포트**

3. **1:N 가족 연동 시스템**:
   - 시니어 기기에서 발급된 **6자리 초대코드(Pair Code)** 로 손쉬운 가족 매칭

---

## 🛠️ 기술 스택

- **Frontend**: React 19, TypeScript, Vite
- **Styling**: Tailwind CSS, Pretendard Font
- **Icons & Effects**: Lucide React, Canvas Confetti
- **Audio**: Web Speech API (한국어 음성 TTS 안내)
- **Architecture**: Domain-Driven Feature-Sliced Architecture (3인 병렬 협업 최적화)

---

## 👥 3인 협업 개발 가이드

자세한 Git 브랜치 전략 및 역할 분담은 [COLLABORATION.md](file:///c:/Users/MISUN/OneDrive/Desktop/Dajeongi/COLLABORATION.md) 문서를 참고해 주세요.

- `feat/senior-care` (개발자 A): `src/features/senior/` (시니어 홈, 전체화면 알람, 촬영 등록)
- `feat/guardian-dashboard` (개발자 B): `src/features/guardian/` (보호자 홈, 대리 등록, 주간 리포트)
- `feat/common-pairing` (개발자 C): `src/features/common/`, `src/store/` (역할 선택, 기기 연동, 코어 스토어)

---

## 🚀 빠른 시작

```bash
# 1. 패키지 설치
npm install

# 2. 로컬 개발 서버 실행 (기본 포트: 3000)
npm run dev

# 3. 모바일 기기에서 Wi-Fi로 접속 테스트 시
npm run dev -- --host

# 4. 프로덕션 빌드 검증
npm run build
```
