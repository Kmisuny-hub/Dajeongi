# 다정이 (Dajeongi) 모바일 웹서비스 - 3인 협업 개발 가이드

부모님(시니어)과 자녀(보호자)를 위한 안심 복약 & 병원 일정 케어 모바일 웹서비스 **'다정이'** 프로젝트에 오신 것을 환영합니다!  
본 프로젝트는 **3명의 개발자가 각자의 브랜치에서 독립적으로 작업한 뒤 충돌(Merge Conflict) 없이 손쉽게 병합(Merge)** 할 수 있도록 도메인 기반 디렉토리 구조(Feature-Sliced/Domain Architecture)로 설계되었습니다.

---

## 1. 3인 역할 분담 및 담당 영역

공통 타입(`src/types/index.ts`)과 전역 스토어(`src/store/dajeongStore.ts`)가 이미 구현되어 있으므로, 각 개발자는 **자신이 담당하는 `src/features/*` 폴더 내부의 파일만 자유롭게 수정**하면 충돌 없이 개발할 수 있습니다.

| 개발자 | 역할 및 담당 파트 | 담당 디렉토리 | 추천 Git 브랜치명 |
| :--- | :--- | :--- | :--- |
| **개발자 A** | **시니어(어르신) 모드 & 알림 전담**<br>• SS-00 시니어 홈 (오늘 먹을 약 카드, 큰글씨 UI, SOS)<br>• SS-03 전체화면 복약 알람 모달 ("약 드세요", TTS, 폭죽)<br>• SS-01/02 약봉투 및 병원 안내서 촬영/OCR 스캔 등록 | `src/features/senior/` | `feat/senior-care` |
| **개발자 B** | **보호자(자녀) 모드 & 안심 리포트 전담**<br>• SB-00 보호자 케어 대시보드 (부모님 복약 타임라인)<br>• SB-02 부모님 기기 배터리 모니터링 및 방전 예방<br>• SB-01/02 부모님 약/병원 일정 대리 등록 및 수정<br>• SB-03 주간 안심 복약 리포트 (성공률 그래프, 통계) | `src/features/guardian/` | `feat/guardian-dashboard` |
| **개발자 C** | **공통 코어 / 인증 & 기기 연동 전담**<br>• SA-01 역할 선택 화면 (시니어 vs 자녀) 및 카카오 간편 로그인<br>• 6자리 가족 초대코드(Pair Code) 기기 연동 (1:N 매칭)<br>• 공통 네비게이션/레이아웃 및 설정(큰글씨/고대비 모드)<br>• 스토리지/백엔드 API 연동 및 상태 저장소 관리 | `src/features/common/`<br>`src/components/`<br>`src/store/` | `feat/common-pairing` |

---

## 2. Git 브랜치 생성 및 작업 워크플로우

### 1단계: 최신 `main` 브랜치에서 각자 브랜치 생성하기

```bash
# 1. 저장소 최신 상태 확인
git checkout main
git pull origin main

# 2. 본인의 담당 역할에 맞는 브랜치 생성 후 이동
# [개발자 A인 경우]
git checkout -b feat/senior-care

# [개발자 B인 경우]
git checkout -b feat/guardian-dashboard

# [개발자 C인 경우]
git checkout -b feat/common-pairing
```

---

### 2단계: 로컬 실행 및 개발 시작

```bash
# 의존성 설치 (최초 1회)
npm install

# 로컬 개발 서버 실행
npm run dev
```

> **모바일 실기기 테스트 팁**:  
> `npm run dev -- --host`로 실행하면 생성되는 `http://192.168.x.x:3000` 주소를 스마트폰 브라우저에 입력하여 실제 모바일 기기 터치감과 폰트 크기를 바로 테스트할 수 있습니다.  
> 화면 상단의 **[시니어 모드 / 보호자 모드]** 버튼을 누르면 단일 기기에서도 양쪽 화면을 번갈아 가며 즉시 테스트할 수 있습니다.

---

### 3단계: 커밋 및 원격 브랜치 푸시

작업 단위별로 명확하게 커밋 메시지를 작성합니다:

```bash
# 변경 사항 확인 및 스테이징
git status
git add src/features/senior/   # 본인 담당 디렉토리 위주로 add

# 직관적인 커밋 메시지 작성 (예시)
git commit -m "feat(senior): 복약 알람 음성 가이드 및 원터치 완료 버튼 반응속도 개선"

# 본인의 원격 브랜치로 푸시
git push -u origin feat/senior-care
```

---

### 4단계: `main` 브랜치로 병합(Merge)하기

각자의 기능 구현이 완료되면 GitHub/GitLab에서 **Pull Request (PR)** 를 생성하여 코드 리뷰 후 `main`에 병합합니다.

```bash
# 충돌 예방을 위해 PR 전 최신 main 브랜치 변경사항을 내 브랜치로 rebase 또는 merge
git checkout feat/senior-care
git fetch origin
git merge origin/main

# 문제없이 빌드되는지 사전 검증
npm run build

# 검증 완료 후 푸시
git push origin feat/senior-care
```

---

## 3. 충돌(Conflict) 방지를 위한 3대 원칙

1. **내 담당 폴더(`features/*`) 바깥 파일은 함부로 수정하지 않기**:
   - `src/features/senior/` (A 담당)
   - `src/features/guardian/` (B 담당)
   - `src/features/common/` (C 담당)
2. **공통 데이터 모델(`src/types/index.ts`) 수정이 필요한 경우**:
   - 단독으로 수정하지 말고, 팀원 단톡방이나 회의를 통해 필드명을 먼저 합의한 후 C 개발자가 반영하거나 PR로 논의합니다.
3. **상태 관리(`src/store/dajeongStore.ts`) 활용**:
   - 이미 `useDajeongStore()` 훅을 통해 `medicines`, `hospitals`, `senior`, `toggleMedicineTaken()`, `addMedicine()`, `triggerAlarm()` 등 모든 메서드가 바인딩되어 있으므로, 복잡한 전역 스토어 코드를 건드릴 필요 없이 훅을 가져다 쓰기만 하면 됩니다.
