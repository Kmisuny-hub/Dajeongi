# 다정이 (Dajeongi) 모바일 웹서비스 - 3인 협업 개발 가이드 (v2.0)

부모님(시니어)과 자녀(보호자)를 위한 안심 복약 & 병원 일정 케어 모바일 웹서비스 **'다정이'** 프로젝트입니다.  
본 프로젝트는 **3명의 개발자가 각자의 기능 브랜치에서 독립적으로 작업한 뒤 `main` 브랜치로 병합(Merge)할 때 파일 충돌(Conflict)이 전혀 발생하지 않도록 도메인별 폴더 구조가 완벽히 격리**되어 있습니다.

---

## 1. 3인 개발 역할 분담 및 디렉토리/브랜치 구조

각 개발자는 **본인이 담당하는 전용 폴더(`src/features/*`) 내부의 파일만 작업**하므로, 다른 개발자의 코드를 덮어쓰거나 충돌이 발생하지 않습니다.

```
src/
├── features/
│   ├── dashboard/             # [개발자 A 전담: feat/dev-a-dashboard]
│   │   ├── SeniorDashboard.tsx       # 시니어 홈 대시보드 (오늘 약 시간표, 원터치 완료, SOS)
│   │   ├── GuardianDashboard.tsx     # 보호자 홈 대시보드 (부모님 복약 타임라인, 배터리 잔량)
│   │   ├── MedicineDetail.tsx        # 약 상세 페이지 (처방 병원, 알약 구성, 복용 이력 로그)
│   │   └── HospitalDetail.tsx        # 병원 일정 상세 페이지 (진료과, D-day, 사전 금식 안내)
│   │
│   ├── auth/                  # [개발자 B 전담: feat/dev-b-auth]
│   │   ├── Login.tsx                 # 카카오 간편 로그인 및 역할별 빠른 로그인
│   │   ├── Signup.tsx                # 회원가입 및 프로필(이름, 연령, 비상연락처) 등록
│   │   ├── Pairing.tsx               # 6자리 초대코드 생성 및 시니어-보호자 1:N 계정 연동
│   │   └── AccountManagement.tsx     # 내 프로필 관리, 연결된 가족 목록, 로그아웃
│   │
│   ├── register/              # [개발자 C 전담: feat/dev-c-register]
│   │   ├── MedicineRegister.tsx      # 약 등록 (사진 OCR 입력 + 직접 입력 탭)
│   │   ├── HospitalRegister.tsx      # 병원 일정 등록 (사진 OCR + 음성 STT + 직접 입력)
│   │   ├── OcrScanner.tsx            # 약봉투/진료안내문 카메라 촬영 및 OCR 판독 컴포넌트
│   │   └── VoiceInputStt.tsx         # 마이크 음성인식(STT) 병원 일정 등록 컴포넌트
│   │
│   └── settings/              # [설정/공통 전담 브랜치: feat/common-settings]
│       ├── Settings.tsx              # 글자 크기(보통/크게/아주크게), 알림 소리/진동 설정
│       ├── UserGuide.tsx             # 어르신 및 자녀를 위한 이용 가이드 (사진 잘 찍는 법)
│       ├── Faq.tsx                   # 자주 묻는 질문 FAQ (아코디언 토글)
│       └── PrivacyPolicy.tsx         # 개인정보 및 민감 건강정보 처리방침
│
├── components/                # 공통 모바일 UI (MobileContainer, NavigationBar, AudioGuide)
├── store/                     # 전역 LocalStorage 상태 관리 (dajeongStore.ts)
└── types/                     # 공통 TypeScript 모델 인터페이스 (index.ts)
```

---

## 2. 브랜치 생성 및 Git 작업 워크플로우

### 1단계: 본인의 담당 브랜치로 전환

로컬 및 원격 저장소(`origin`)에 총 4개의 기능 브랜치가 구성되어 있습니다. 담당 영역에 맞춰 이동하여 작업을 시작할 수 있습니다.

```bash
# [개발자 A - 대시보드 및 상세 페이지 전담]
git checkout feat/dev-a-dashboard

# [개발자 B - 회원가입, 로그인, 가족 연동 전담]
git checkout feat/dev-b-auth

# [개발자 C - 약/병원 등록 (OCR & STT) 전담]
git checkout feat/dev-c-register

# [설정 및 보조 페이지 작업 시 - feat/common-settings]
git checkout feat/common-settings
```

> 💡 **3인 팀에서 `feat/common-settings` 작업 방식 안내:**
> 1. **방안 1 (도메인 연계 - 추천)**: 계정 프로필(`auth`)과 시스템 환경설정(`settings`)의 성격이 유사하므로, **개발자 B**가 본인 인증 작업을 마친 후 `feat/common-settings` 브랜치를 이어받아 작업합니다.
> 2. **방안 2 (자율 분담)**: A, B, C 세 명 중 **본인의 핵심 작업을 가장 먼저 마친 개발자**가 `feat/common-settings` 브랜치를 체크아웃하여 추가 보조 기능(FAQ, 가이드 등)을 고도화합니다.
> 3. **독립 격리 머지**: `src/features/settings/` 폴더 역시 A/B/C 폴더와 철저히 분리되어 있으므로, 누가 언제 작업하여 `main`으로 Merge/PR을 올려도 **코드 충돌(Conflict)이 전혀 발생하지 않습니다.**

---

### 2단계: 로컬 실행 및 화면 개발

```bash
# 개발 서버 실행 (기본 포트: 3000)
npm run dev

# 모바일 스마트폰에서 Wi-Fi로 접속하여 실기기 테스트 시
npm run dev -- --host
```

> **개발/테스트 팁**:  
> 화면 상단에 탑재된 **[A.대시보드] [B.인증·연동] [C.등록(OCR/STT)]** 버튼을 누르면 단 1초 만에 각 개발자의 작업 화면으로 즉시 전환하여 테스트할 수 있습니다.

---

### 3단계: 커밋 및 main 브랜치 병합(Merge)

```bash
# 1. 작업 파일 스테이징 및 커밋 (본인 담당 폴더 위주)
git add src/features/dashboard/   # (예: 개발자 A의 경우)
git commit -m "feat(dashboard): 약 상세 페이지 복약 이력 로그 및 음성 안내 연동"

# 2. 원격 저장소 푸시
git push -u origin feat/dev-a-dashboard

# 3. main 병합 전 빌드 검증 필수
npm run build
```

---

## 3. Merge Conflict(충돌) 제로화를 위한 3대 수칙

1. **폴더 경계 엄수**: 다른 개발자의 `src/features/*` 폴더 내부 코드는 직접 수정하지 않고, 협의를 거칩니다.
2. **전역 스토어(`useDajeongStore`) 활용**: 약 추가(`addMedicine`), 병원 일정 추가(`addHospitalSchedule`), 복약 완료 토글(`toggleMedicineTaken`) 등 이미 모든 비즈니스 로직이 스토어에 바인딩되어 있으므로 훅만 호출하면 즉시 상호 연동됩니다.
3. **공통 모델 변경 시 사전 소통**: `src/types/index.ts`에 필드 추가가 필요한 경우 단톡방이나 회의에서 필드명을 사전 합의합니다.
