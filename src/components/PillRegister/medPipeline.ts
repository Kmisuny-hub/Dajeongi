/**
 * medPipeline.ts
 *
 * 복약 등록 파이프라인의 "판단" 부분 전체.
 * - 이 파일은 AI를 호출하지 않는다. Gemini가 돌려준 "관찰값"(글씨, 좌표, 라벨, 알약 개수·색·모양)만 받아서
 *   소거법, 경우의 수 계산, 검증, 이미지 선택, 타이틀 생성을 결정론적으로 수행한다.
 * - 같은 입력이면 항상 같은 출력이 나온다. 모든 판단 과정은 result.log 에 한국어로 남는다.
 * - 크롭은 원본 픽셀을 잘라내기만 한다(생성·보정 없음). 크롭 함수는 파일 맨 아래 브라우저 전용 섹션에 있다.
 */

// ───────────────────────────── 기본 타입 ─────────────────────────────

export type Slot = 'morning' | 'lunch' | 'dinner' | 'bedtime';
export const SLOT_ORDER: Slot[] = ['morning', 'lunch', 'dinner', 'bedtime'];
export const SLOT_KO: Record<Slot, string> = { morning: '아침', lunch: '점심', dinner: '저녁', bedtime: '자기 전' };

/** 내부 전용. 화면에는 출력하지 않지만 단위(포/정/캡슐)와 이미지 처리 방식을 정하는 데 쓴다. */
export type PackageType = 'pouch' | 'syrup' | 'ptp';

/** Gemini 좌표 형식: [ymin, xmin, ymax, xmax], 각 값 0~1000 */
export type Box = [number, number, number, number];

export type Color =
  | 'white' | 'yellow' | 'orange' | 'pink' | 'red' | 'brown'
  | 'green' | 'blue' | 'purple' | 'gray' | 'black' | 'transparent';
export type Shape = 'round' | 'oblong' | 'oval' | 'other';

// ───────────────────── Gemini 추출 결과(입력) 타입 ─────────────────────

export type TimingOption = '식전 30분' | '식후 30분' | '식후 즉시' | '식사 무관' | null;

export const VALID_TIMINGS: TimingOption[] = ['식전 30분', '식후 30분', '식후 즉시', '식사 무관', null];

export function normalizeTiming(s: string | null | undefined): TimingOption {
  if (!s) return null;
  const clean = s.replace(/\s+/g, '').trim();
  if (/식사무관|무관|식사와상관없이|상관없이/.test(clean)) return '식사 무관';
  if (/식전30|30분전식전|식전/.test(clean)) return '식전 30분';
  if (/식후즉시|식사직후|식후바로|식직후|즉시/.test(clean)) return '식후 즉시';
  if (/식후30|30분후식후|식후/.test(clean)) return '식후 30분';
  return null;
}

/** 복약안내문 표의 한 줄 */
export interface DocDrugRow {
  rawName: string;
  dose: number | null;            // 투약량 칸 숫자 (0.5, 1 ...)
  freq: number | null;            // 횟수 칸 숫자
  days: number | null;            // 일수 칸 숫자
  colorText?: string | null;      // 문서 글씨에서 읽은 색 ("하양" 등)
  shapeFromImage?: Shape | null;  // 같은 색 약이 2개 이상일 때만 문서 그림에서 읽은 모양
  handwrittenSlots?: Slot[] | null;   // 약사가 손으로(또는 인쇄로) 적은 복용 시간대
  handwrittenTiming?: TimingOption | string | null;  // 약사가 손으로 적은 식전/식후 ("식전 30분", "식후 30분", "식후 즉시")
  prnMarked?: boolean;            // 용법·횟수 칸이나 수기 표시에 '필요시/통증시'가 있을 때만 true. 복약안내 문장은 근거로 쓰지 않음
  nameBox?: Box | null;           // 문서 사진 속 약 이름 위치
  thumbnailBox?: Box | null;      // 문서 사진 속 약품 그림 위치
}

export interface DocExtraction {
  hospitalName: string | null;    // 문서에 의료기관명이 있을 때만
  dispenseDate: string | null;    // 조제일 YYYY-MM-DD
  endDate: string | null;         // 복약만료일 YYYY-MM-DD
  docTiming?: TimingOption;       // 문서 전체 공통 복약 시점 ("식전 30분" | "식후 30분" | "식후 즉시" | null)
  mainTable: DocDrugRow[];        // 본문 표 (위에서부터 순서대로)
  receiptTable: DocDrugRow[];     // 영수증 표 (없으면 빈 배열)
  /** 약별이 아니라 문서 전체에 약사가 체크한 시간대 (예: 아침·점심·취침전에 동그라미). 없으면 null */
  docHandwrittenSlots?: Slot[] | null;
}

export interface ObservedPill {
  color: Color | null;
  shape: Shape | null;
  isHalf: boolean | null;
}

/** 실물 사진 속 물체 하나 */
export interface PhysObject {
  id: string;
  type: PackageType;
  box: Box;
  label: Slot | null;             // 약포지 라벨(아침/점심/저녁/취침전). 없으면 null
  nameText: string | null;        // 시럽·PTP 포장에 적힌 제품명
  pills: ObservedPill[] | null;   // 약포지 안에서 관찰한 알약들 (반쪽도 1개)
  pillCountReliable: boolean;     // 반사·겹침 없이 개수를 셀 수 있었는지
}

// ───────────────────────────── 출력 타입 ─────────────────────────────

export type SlotConfidence = 'handwritten' | 'evidence' | 'default' | 'assumed';
/** 봉투 속 알약 개수 확인 결과. 이미지·시간대와는 무관하다. 'differs'면 리스트는 그대로 두고 needsCheck(확인 필수)를 켠다. */
export type PillCountCheck = 'match' | 'notCounted' | 'differs';

export interface ImageRef {
  source: 'photo' | 'document';
  box: Box;
  /** 크롭 후 다시 읽어서 확인할 기대값 */
  expect: { kind: 'label'; slot: Slot } | { kind: 'name'; name: string } | { kind: 'pouch' };
}

export interface PillLine { drugId: string; name: string; doseText: string | null; }

export interface ScheduledCard {
  id?: string;
  kind: 'pouch' | 'single';
  slot: Slot;
  title: string;                  // 약포지는 '약국 조제약', 시럽·PTP는 문서상 약 이름
  image: ImageRef | null;         // null = 이미지 공란
  imageUrl?: string | null;       // 크롭/생성된 실제 이미지 Data URL
  doseText: string | null;        // '1포', '1정', '0.5정' ...
  timing: string | null;          // 약사 수기 식전/식후. 없으면 null(공란)
  pills: PillLine[] | null;       // 약포지만. null = 리스트 공란
  pillCountCheck: PillCountCheck | null; // 약포지만
  hint: { type: 'sameAs'; slot: Slot } | { type: 'similar'; slot: Slot } | { type: 'inferred' } | null;
  /** 이미지가 없는 약포지 카드에는 항상 채워짐. 화면에 그대로 출력하면 되는 문장 */
  hintText: string | null;
  /** true면 화면에 '확인 필수' 표시 */
  needsCheck: boolean;
  needsCheckReason: string | null;
  slotConfidence: SlotConfidence;
  drugIds: string[];
}

export interface PipelineResult {
  title: string | null;
  period: { start: string | null; days: number | null; end: string | null; consistent: boolean };
  slots: Record<Slot, ScheduledCard[]>;
  /** 개발 확인용. 화면에는 쓰지 않는다. 화면은 retake 하나만 본다. */
  unscheduled: { drugId: string; name: string; reason: string }[];
  /**
   * null이 아니면 화면은 카드를 그리지 않고 message만 보여 주며 처방전 재촬영을 유도한다.
   * 복용 횟수를 못 읽었거나(흔들림·빛반사) 약을 한 개도 못 읽은 경우.
   */
  retake: { reason: 'noDrugs' | 'countUnreadable'; message: string; drugNames: string[] } | null;
  log: string[];
}

export const RETAKE_MESSAGE = '사진이 흔들렸거나 빛이 비쳐서 글씨를 읽지 못했어요. 처방전을 다시 한 번 찍어 주세요.';

// ───────────────────────────── 내부 타입 ─────────────────────────────

interface Drug {
  id: string;
  name: string;                   // 화면 표시용 이름 (문서 기준)
  norm: string;                   // 비교용 정리된 이름
  dose: number | null;
  freq: number | null;
  days: number | null;
  numbersConfirmed: boolean;      // 본문 표와 영수증 표 숫자가 일치
  color: Color | null;
  shape: Shape | null;
  handwrittenSlots: Slot[] | null;
  timing: string | null;
  prn: boolean;
  nameBox: Box | null;
  thumbnailBox: Box | null;
  order: number;
}

// ───────────────────────────── 작은 도구들 ─────────────────────────────

/** 비교용 이름 정리: 비), 대체) 등 접두어, 공백·밑줄·말줄임·괄호·영문·기호 제거 */
export function normalizeName(s: string): string {
  return s
    .normalize('NFC')
    .replace(/^(비|대체|본|급여|선별|비급여)\)/g, '')
    .replace(/^\[(비|대체|본|급여|선별|비급여)\]/g, '')
    .replace(/…|\.{2,}/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/[A-Za-z®™★*]/g, '')
    .replace(/[\s_\-·.,/]/g, '')
    .trim();
}

/** 화면 표시용 이름 정리: 접두어 정리 및 끝의 밑줄·말줄임 제거 */
function cleanDisplayName(s: string): string {
  return s
    .replace(/^(비|대체|본|급여|선별|비급여)\)/g, '')
    .replace(/^\[(비|대체|본|급여|선별|비급여)\]/g, '')
    .replace(/…|\.{2,}/g, '')
    .replace(/_+\s*$/g, '')
    .trim();
}

/**
 * 약품 제형 및 분리 여부 분류 (약포지 vs 단독 카드)
 * - 핵심 원리: 약 이름의 "맨 끝 단어(제형 접미사)"만 확인합니다.
 *   (중간에 '말레산염', '염산염' 등의 화학명이 들어가 있어도 오판하지 않음)
 * 
 * 1) 알약/캡슐 (약포지 조제약)
 *    - ~정, ~서방정, ~장용정, ~필름코팅정 등: 단위 '정'
 *    - ~캡슐, ~캅셀, ~연질캡슐, ~장용캡슐 등: 단위 '캡슐'
 * 2) 패치/패취류 (단독 카드)
 *    - ~패치, ~패취, ~플라스타, ~카타플라스마 등: 단위 '장'
 * 3) 외용제 (단독 카드)
 *    - ~크림, ~연고, ~겔, ~겔제, ~로션, ~점안액, ~안연고, ~스프레이, ~외용액, ~가글 등: 단위 '번' (1회 1번)
 * 4) 시럽/물약/가루약 (단독 카드)
 *    - ~시럽, ~현탁액, ~건조시럽, ~액, ~산, ~산제, ~과립, ~드롭 등: 단위 '포'
 */
export function classifyDrugFormulation(drugName: string): { isSeparate: boolean; type: PackageType; unit: string } {
  // 괄호, 용량(50mg, 20mL 등), 특수문자, 공백을 제거한 순수 약 이름의 끝부분을 기준으로 판단
  const clean = drugName
    .replace(/\([^)]*\)/g, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/…|\.{2,}/g, '')
    .replace(/\d+\s*(mg|g|ml|l|mcg|iu|밀리그램|그램|밀리리터|리터|캡슐|정)?/gi, '')
    .replace(/[_\s\-·.,/]/g, '')
    .trim();

  // 1. 패치/파스류 (단독 카드, 단위: 장)
  if (/(패치|패취|플라스타|카타플라스마)$/i.test(clean)) {
    return { isSeparate: true, type: 'ptp', unit: '장' };
  }

  // 2. 외용제 (단독 카드, 단위: 번)
  if (/(크림|연고|겔|겔제|로션|점안액|점안구|점이액|점비액|안연고|스프레이|흡입제|흡입액|에어로솔|외용액|가글|가글액|에멀젼|도포제|포말제)$/i.test(clean)) {
    return { isSeparate: true, type: 'ptp', unit: '번' };
  }

  // 3. 시럽/물약/가루약 (단독 카드, 단위: 포)
  if (/(시럽|시럽제|드라이시럽|건조시럽|현탁액|현탁시럽|액|액제|산|산제|과립|과립제|솔루션|드롭|엘릭서)$/i.test(clean)) {
    return { isSeparate: true, type: 'syrup', unit: '포' };
  }

  // 4. 캡슐류 (약포지 알약, 단위: 캡슐)
  if (/(캡슐|캅셀|연질캡슐|경질캡슐|장용캡슐)$/i.test(clean) || /캡슐|캅셀/.test(clean)) {
    return { isSeparate: false, type: 'pouch', unit: '캡슐' };
  }

  // 5. 기본: 정제/알약 (약포지 알약, 단위: 정)
  return { isSeparate: false, type: 'pouch', unit: '정' };
}

function isTruncated(s: string): boolean {
  return /…|\.{2,}/.test(s);
}

const COLOR_WORDS: [RegExp, Color][] = [
  [/하양|흰|백색|white/i, 'white'], [/노랑|노란|황색|yellow/i, 'yellow'], [/주황|orange/i, 'orange'],
  [/분홍|핑크|pink/i, 'pink'], [/빨강|빨간|적색|red/i, 'red'], [/갈색|brown/i, 'brown'],
  [/초록|녹색|연두|green/i, 'green'], [/파랑|파란|청색|blue/i, 'blue'], [/보라|purple/i, 'purple'],
  [/회색|gray|grey/i, 'gray'], [/검정|검은|흑색|black/i, 'black'], [/투명|transparent/i, 'transparent'],
];
export function normalizeColor(s: string | null | undefined): Color | null {
  if (!s) return null;
  for (const [re, c] of COLOR_WORDS) if (re.test(s)) return c;
  return null;
}

/** 0.5정 → 1개, 1정 → 1개, 1.5정 → 2개 (반쪽도 사진에선 1개로 보임) */
function piecesOf(dose: number | null): { whole: number; half: number; total: number } {
  if (dose == null || !(dose > 0)) return { whole: 1, half: 0, total: 1 };
  const whole = Math.floor(dose + 1e-9);
  const half = dose - whole > 1e-9 ? 1 : 0;
  return { whole, half, total: whole + half };
}

export function unitOf(drug: { name: string }, _type?: PackageType): string {
  const form = classifyDrugFormulation(drug.name);
  return form.unit;
}

function doseText(drug: Drug, _type: PackageType): string | null {
  const form = classifyDrugFormulation(drug.name);
  if (form.unit === '번') {
    return '1번';
  }
  if (drug.dose == null) return null;
  return `${drug.dose}${form.unit}`;
}

function sameSlots(a: Slot[], b: Slot[]): boolean {
  if (a.length !== b.length) return false;
  const sa = [...a].sort(), sb = [...b].sort();
  return sa.every((v, i) => v === sb[i]);
}

function combinations<T>(arr: T[], k: number): T[][] {
  const out: T[][] = [];
  const rec = (start: number, cur: T[]) => {
    if (cur.length === k) { out.push([...cur]); return; }
    for (let i = start; i < arr.length; i++) { cur.push(arr[i]); rec(i + 1, cur); cur.pop(); }
  };
  if (k >= 0 && k <= arr.length) rec(0, []);
  return out;
}

/** 기본값. 문서 전체 손글씨 시간대가 있으면 그 안에서 고른다 (1회=첫 시간대, 2회=첫·마지막 시간대) */
function defaultSlots(freq: number, allowed: Slot[] | null = null): Slot[] | null {
  if (allowed) {
    const a = SLOT_ORDER.filter(s => allowed.includes(s));
    if (freq === a.length) return a;
    if (freq === 1 && a.length) return [a[0]];
    if (freq === 2 && a.length >= 2) return [a[0], a[a.length - 1]];
  }
  if (freq === 1) return ['morning'];
  if (freq === 2) return ['morning', 'dinner'];          // 사용자 합의: 근거 없으면 아침·저녁
  if (freq === 3) return ['morning', 'lunch', 'dinner'];
  if (freq === 4) return ['morning', 'lunch', 'dinner', 'bedtime'];
  return null;
}

function boxArea(b: Box): number { return Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]); }

function iou(a: Box, b: Box): number {
  const y1 = Math.max(a[0], b[0]), x1 = Math.max(a[1], b[1]);
  const y2 = Math.min(a[2], b[2]), x2 = Math.min(a[3], b[3]);
  const inter = Math.max(0, y2 - y1) * Math.max(0, x2 - x1);
  const uni = boxArea(a) + boxArea(b) - inter;
  return uni > 0 ? inter / uni : 0;
}

/** 좌표 상식 검사: 범위 안, 크기 정상, 다른 물체와 크게 겹치지 않음 */
export function isSaneBox(box: Box, others: Box[] = []): boolean {
  const [y0, x0, y1, x1] = box;
  if (![y0, x0, y1, x1].every(v => Number.isFinite(v) && v >= 0 && v <= 1000)) return false;
  if (y1 <= y0 || x1 <= x0) return false;
  const frac = boxArea(box) / 1_000_000;
  if (frac < 0.002 || frac > 0.95) return false;
  return others.every(o => iou(box, o) <= 0.3);
}

/** 문서 썸네일이 그 약 이름과 같은 줄에 있는지 (한 줄 어긋나면 다른 약 그림이 붙음) */
export function isSameRow(thumb: Box, name: Box): boolean {
  const overlap = Math.min(thumb[2], name[2]) - Math.max(thumb[0], name[0]);
  const minH = Math.min(thumb[2] - thumb[0], name[2] - name[0]);
  if (minH <= 0 || overlap < 0.5 * minH) return false;
  return thumb[3] <= name[1] + 20; // 그림이 이름보다 왼쪽(약간의 여유)
}

// ───────────────────── 1단계: 문서 표 병합(중복 제거) ─────────────────────

function namesMatch(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  const na = normalizeName(a);
  const nb = normalizeName(b);
  if (na === nb) return true;
  if (na.includes(nb) || nb.includes(na)) return true;
  const [s, l] = na.length <= nb.length ? [na, nb] : [nb, na];
  return s.length >= 2 && l.startsWith(s);
}

function mergeTables(doc: DocExtraction, log: string[]): Drug[] {
  const used = new Set<number>();
  const drugs: Drug[] = [];
  const pushDrug = (main: DocDrugRow | null, rec: DocDrugRow | null, order: number) => {
    const base = (main ?? rec)!;
    // 이름: 잘리지 않은 쪽을 채택
    let raw = base.rawName;
    if (main && rec) raw = isTruncated(main.rawName) || normalizeName(rec.rawName).length > normalizeName(main.rawName).length ? rec.rawName : main.rawName;
    const name = cleanDisplayName(raw);
    // 숫자: 두 표가 모두 있으면 일치할 때만 확정, 다르면 공란
    const pick = (k: 'dose' | 'freq' | 'days'): [number | null, boolean] => {
      const a = main?.[k] ?? null, b = rec?.[k] ?? null;
      if (a != null && b != null) return a === b ? [a, true] : [null, false];
      return [a ?? b, false];
    };
    const [dose, c1] = pick('dose'), [freq, c2] = pick('freq'), [days, c3] = pick('days');
    if (main && rec && (dose == null || freq == null || days == null))
      log.push(`[표 병합] ${name}: 본문 표와 영수증 표 숫자가 달라 해당 칸을 공란 처리`);
    const src = main ?? rec!;
    // 횟수 칸을 못 읽었는데(두 표가 다르거나 비었는데) 약사 손글씨 시간대가 있으면, 손글씨 개수를 횟수로 쓴다 (손글씨 최우선)
    let freqFinal = freq;
    if (freqFinal == null && src.handwrittenSlots?.length) {
      freqFinal = src.handwrittenSlots.length;
      log.push(`[표 병합] ${name}: 횟수를 못 읽어 약사 손글씨 시간대 ${freqFinal}개를 횟수로 사용`);
    }
    const docTiming = normalizeTiming(doc.docTiming);
    const drugTiming = src.handwrittenTiming ? normalizeTiming(src.handwrittenTiming) : null;
    const finalTiming = drugTiming || docTiming || null;

    drugs.push({
      id: `drug${drugs.length + 1}`,
      name, norm: normalizeName(raw), dose, freq: freqFinal, days,
      numbersConfirmed: !!(main && rec && c1 && c2 && c3),
      color: normalizeColor(src.colorText),
      shape: src.shapeFromImage ?? null,
      handwrittenSlots: src.handwrittenSlots?.length ? src.handwrittenSlots : null,
      timing: finalTiming,
      prn: !!src.prnMarked,
      nameBox: main?.nameBox ?? null,
      thumbnailBox: main?.thumbnailBox ?? null,
      order,
    });
  };
  doc.mainTable.forEach((m, i) => {
    const nm = normalizeName(m.rawName);
    const hits = doc.receiptTable.map((r, j) => ({ r, j })).filter(({ r, j }) => !used.has(j) && namesMatch(nm, normalizeName(r.rawName)));
    if (hits.length === 1) { used.add(hits[0].j); pushDrug(m, hits[0].r, i); }
    else pushDrug(m, null, i);
  });
  doc.receiptTable.forEach((r, j) => {
    if (used.has(j)) return;
    const nr = normalizeName(r.rawName);
    if (drugs.some(d => namesMatch(d.norm, nr))) return; // 이미 있는 약
    pushDrug(null, r, doc.mainTable.length + j);
    log.push(`[표 병합] 영수증 표에만 있는 약 추가: ${cleanDisplayName(r.rawName)}`);
  });
  log.push(`[표 병합] 약 ${drugs.length}종 확정 (두 표 숫자 일치: ${drugs.filter(d => d.numbersConfirmed).length}종)`);

  // 약사 손글씨는 항상 최우선. ① 약별 손글씨 → ② 문서 전체 손글씨 → (없으면 이후 단계의 계산·기본값)
  const docSlots = doc.docHandwrittenSlots?.length ? doc.docHandwrittenSlots : null;
  for (const d of drugs) {
    if (d.handwrittenSlots && d.freq != null && d.handwrittenSlots.length !== d.freq) {
      log.push(`[손글씨] ${d.name}: 손글씨 시간대 ${d.handwrittenSlots.length}개와 횟수 ${d.freq}회가 달라 손글씨를 쓰지 않음`);
      d.handwrittenSlots = null;
    }
    if (!d.handwrittenSlots && docSlots && d.freq === docSlots.length) {
      d.handwrittenSlots = [...docSlots];
      log.push(`[손글씨] ${d.name}: 문서 전체 손글씨 시간대(${docSlots.map(s => SLOT_KO[s]).join('·')}) 적용`);
    }
  }
  return drugs;
}

// ───────────────────── 2단계: 시럽·PTP 매칭 (문서 목록 안에서만) ─────────────────────

function matchNamedObjects(objs: PhysObject[], drugs: Drug[], log: string[]): Map<string, PhysObject[]> {
  const byDrug = new Map<string, PhysObject[]>();
  const nonPouchObjs = objs.filter(o => o.type !== 'pouch');

  // 1차: 이름 텍스트 기반 매칭 (정규화 및 제약사 접두어 제외 비교)
  for (const o of nonPouchObjs) {
    const on = normalizeName(o.nameText ?? '');
    if (on.length < 2) { log.push(`[이름 매칭] 물체 ${o.id}: 이름을 읽지 못해 무시`); continue; }
    
    const cands = drugs.filter(d => {
      if (d.norm.includes(on) || on.includes(d.norm)) return true;
      const cleanOn = on.replace(/^(종근당|한미약품|한미|유한양행|유한|대웅|대원|삼진|보령|동아|녹십자|일동|동국)/, '');
      const cleanDnorm = d.norm.replace(/^(종근당|한미약품|한미|유한양행|유한|대웅|대원|삼진|보령|동아|녹십자|일동|동국)/, '');
      if (cleanOn.length >= 2 && cleanDnorm.length >= 2) {
        if (cleanDnorm.includes(cleanOn) || cleanOn.includes(cleanDnorm)) return true;
      }
      return false;
    });

    if (cands.length === 1) {
      const arr = byDrug.get(cands[0].id) ?? [];
      arr.push(o); byDrug.set(cands[0].id, arr);
      log.push(`[이름 매칭] 물체 ${o.id}("${o.nameText}") → ${cands[0].name}`);
    } else if (cands.length === 0) {
      log.push(`[이름 매칭] 물체 ${o.id}("${o.nameText}"): 문서에 없는 약`);
    } else {
      log.push(`[이름 매칭] 물체 ${o.id}("${o.nameText}"): 후보가 여러 개라 매칭 보류`);
    }
  }

  // 2차 Fallback: 처방전에 시럽/액 약물이 1개 있고 실물 사진에 syrup 물체가 1개 있으면 1:1 확정 매칭
  const syrupDrugs = drugs.filter(d => classifyDrugFormulation(d.name).type === 'syrup');
  const syrupObjs = nonPouchObjs.filter(o => o.type === 'syrup');
  if (syrupDrugs.length === 1 && syrupObjs.length === 1) {
    const d = syrupDrugs[0];
    const o = syrupObjs[0];
    if (!byDrug.has(d.id)) {
      byDrug.set(d.id, [o]);
      log.push(`[시럽 1:1 매칭] 시럽 1종(${d.name})과 실물 시럽 물체(${o.id}) 연결`);
    }
  }

  // 3차 Fallback: 처방전에 PTP/외용제 단일약이 1개 있고 실물 사진에 ptp 물체가 1개 있으면 1:1 확정 매칭
  const ptpDrugs = drugs.filter(d => classifyDrugFormulation(d.name).isSeparate && classifyDrugFormulation(d.name).type === 'ptp' && !byDrug.has(d.id));
  const ptpObjs = nonPouchObjs.filter(o => o.type === 'ptp');
  if (ptpDrugs.length === 1 && ptpObjs.length === 1) {
    const d = ptpDrugs[0];
    const o = ptpObjs[0];
    if (!byDrug.has(d.id)) {
      byDrug.set(d.id, [o]);
      log.push(`[PTP 1:1 매칭] 단독약 1종(${d.name})과 실물 PTP 물체(${o.id}) 연결`);
    }
  }

  return byDrug;
}

// ───────────────────── 3단계: 약포지 약 시간대 (경우의 수) ─────────────────────

type FeatureKey = 'color' | 'shape' | 'half';
interface ExpectedPiece { color: Color | null; shape: Shape | null; half: boolean | null; }

function compatible(e: ExpectedPiece, o: ObservedPill, active: Set<FeatureKey>): boolean {
  if (active.has('color') && e.color && o.color && e.color !== o.color) return false;
  if (active.has('shape') && e.shape && o.shape && e.shape !== o.shape) return false;
  if (active.has('half') && e.half != null && o.isHalf != null && e.half !== o.isHalf) return false;
  return true;
}

/** 관찰된 알약 하나하나를 서로 다른 기대 알약에 짝지을 수 있는지 (이분 매칭) */
function canMatch(observed: ObservedPill[], expected: ExpectedPiece[], active: Set<FeatureKey>): boolean {
  if (observed.length > expected.length) return false;
  const owner = new Array<number>(expected.length).fill(-1);
  const tryAssign = (oi: number, seen: boolean[]): boolean => {
    for (let ei = 0; ei < expected.length; ei++) {
      if (seen[ei] || !compatible(expected[ei], observed[oi], active)) continue;
      seen[ei] = true;
      if (owner[ei] === -1 || tryAssign(owner[ei], seen)) { owner[ei] = oi; return true; }
    }
    return false;
  };
  return observed.every((_, oi) => tryAssign(oi, new Array(expected.length).fill(false)));
}

function expectedPiecesFor(drugs: Drug[], assign: Slot[][], slot: Slot): ExpectedPiece[] {
  const out: ExpectedPiece[] = [];
  drugs.forEach((d, i) => {
    if (!assign[i].includes(slot)) return;
    const p = piecesOf(d.dose);
    const knownDose = d.dose != null;
    for (let k = 0; k < p.whole; k++) out.push({ color: d.color, shape: d.shape, half: knownDose ? false : null });
    for (let k = 0; k < p.half; k++) out.push({ color: d.color, shape: d.shape, half: true });
  });
  return out;
}

interface PouchObs { slot: Slot; pouch: PhysObject; countReliable: boolean; count: number | null; }

/** 라벨별 대표 약포지 고르기: 개수를 셀 수 있는 것 중 가장 크게 찍힌 것 */
function pickLabeledPouches(objs: PhysObject[], log: string[]): Map<Slot, PouchObs> {
  const res = new Map<Slot, PouchObs>();
  for (const slot of SLOT_ORDER) {
    const group = objs.filter(o => o.type === 'pouch' && o.label === slot);
    if (!group.length) continue;
    const reliable = group.filter(o => o.pillCountReliable && o.pills);
    const counts = new Set(reliable.map(o => o.pills!.length));
    const rep = [...(reliable.length ? reliable : group)].sort((a, b) => boxArea(b.box) - boxArea(a.box))[0];
    const countReliable = reliable.length > 0 && counts.size === 1;
    if (reliable.length > 1 && counts.size > 1) log.push(`[약포지] ${SLOT_KO[slot]} 봉투 여러 개의 개수가 서로 달라 개수 정보는 쓰지 않음`);
    res.set(slot, { slot, pouch: rep, countReliable, count: countReliable ? rep.pills!.length : null });
  }
  return res;
}

function assignPouchDrugs(
  pDrugs: Drug[], labeled: Map<Slot, PouchObs>, log: string[], docSlots: Slot[] | null = null,
): { assign: Slot[][]; conf: SlotConfidence[]; zero?: boolean } {
  if (!pDrugs.length) return { assign: [], conf: [] };
  const allowBedtime = labeled.has('bedtime') || pDrugs.some(d => d.handwrittenSlots?.includes('bedtime') || d.freq === 4);
  let base: Slot[] = allowBedtime ? SLOT_ORDER : ['morning', 'lunch', 'dinner'];
  // 문서 전체 손글씨가 있으면 그 시간대 안에서만 후보를 만든다
  if (docSlots) base = SLOT_ORDER.filter(s => docSlots.includes(s));

  // 약마다 가능한 시간대 조합
  const options: Slot[][][] = pDrugs.map(d => {
    if (d.handwrittenSlots && d.freq != null && d.handwrittenSlots.length === d.freq) return [d.handwrittenSlots];
    if (d.freq == null) return [];
    const opts = combinations(base, d.freq);
    return opts;
  });

  // 전체 경우의 수 나열 (너무 많으면 중단)
  let cands: Slot[][][] = [[]];
  for (const opts of options) {
    const next: Slot[][][] = [];
    for (const c of cands) for (const o of opts) next.push([...c, o]);
    cands = next;
    if (cands.length > 20000) { log.push('[시간대] 경우의 수가 너무 많아 기본값으로 처리'); cands = []; break; }
  }
  const total = cands.length;

  // (1) 개수 조건: 라벨 봉투가 있으면 그 시간대엔 약이 1개 이상, 개수를 셀 수 있으면 개수 일치
  cands = cands.filter(a => {
    for (const [slot, obs] of labeled) {
      const n = expectedPiecesFor(pDrugs, a, slot).length;
      if (n === 0) return false;
      if (obs.countReliable && n !== obs.count) return false;
    }
    return true;
  });
  log.push(`[시간대] 경우의 수 ${total}개 중 개수 조건 통과 ${cands.length}개`);

  // (2) 외형 조건: 색 → 모양 → 반쪽 순서로 하나씩 추가. 어떤 기준이 모든 후보와 모순이면 그 기준은 건너뜀
  const appearanceOk = (a: Slot[][], active: Set<FeatureKey>) => {
    for (const [slot, obs] of labeled) {
      if (!obs.countReliable || !obs.pouch.pills) continue;
      if (!canMatch(obs.pouch.pills, expectedPiecesFor(pDrugs, a, slot), active)) return false;
    }
    return true;
  };
  let active = new Set<FeatureKey>();
  for (const f of ['color', 'shape', 'half'] as FeatureKey[]) {
    if (cands.length <= 1) break;
    const trial = new Set([...active, f]);
    const next = cands.filter(a => appearanceOk(a, trial));
    if (next.length === 0) { log.push(`[시간대] '${f}' 기준이 모든 후보와 모순 → 이 기준은 건너뜀`); continue; }
    if (next.length < cands.length) log.push(`[시간대] '${f}' 기준으로 후보 ${cands.length} → ${next.length}개`);
    cands = next; active = trial;
  }

  const fixedByHand = pDrugs.map(d => !!(d.handwrittenSlots && d.freq != null && d.handwrittenSlots.length === d.freq));
  const dflt = (i: number) => (fixedByHand[i] ? pDrugs[i].handwrittenSlots! : defaultSlots(pDrugs[i].freq ?? 0, docSlots));

  // (3) 결정
  if (cands.length === 1) {
    log.push('[시간대] 후보가 하나만 남아 확정');
    return { assign: cands[0], conf: pDrugs.map((_, i) => (fixedByHand[i] ? 'handwritten' : 'evidence')) };
  }
  if (cands.length > 1) {
    const preferred = cands.find(a => a.every((s, i) => { const d = dflt(i); return d != null && sameSlots(s, d); }));
    if (preferred) {
      log.push(`[시간대] 후보 ${cands.length}개 중 기본값(1일2회=첫·마지막 시간대, 기본은 아침·저녁 / 1일1회=첫 시간대)과 같은 후보 채택`);
      return { assign: preferred, conf: pDrugs.map((_, i) => (fixedByHand[i] ? 'handwritten' : 'default')) };
    }
    // 약마다: 모든 후보가 같은 답이면 그것, 아니면 기본값
    const assign: Slot[][] = []; const conf: SlotConfidence[] = [];
    pDrugs.forEach((_, i) => {
      const first = cands[0][i];
      if (cands.every(a => sameSlots(a[i], first))) { assign.push(first); conf.push(fixedByHand[i] ? 'handwritten' : 'evidence'); }
      else { assign.push(dflt(i) ?? []); conf.push('assumed'); }
    });
    log.push('[시간대] 후보가 여러 개 → 약별로 공통된 답은 채택, 나머지는 기본값');
    return { assign, conf };
  }
  log.push('[시간대] 개수 조건을 만족하는 경우가 없음 → 기본값 사용, 해당 봉투는 \'확인 필수\' 표시');
  return { assign: pDrugs.map((_, i) => dflt(i) ?? []), conf: pDrugs.map((_, i) => (fixedByHand[i] ? 'handwritten' : 'assumed')), zero: true };
}

// ───────────────────── 4단계: 시럽·PTP 시간대 ─────────────────────

function slotsForNamed(d: Drug, pDrugs: Drug[], labeled: Map<Slot, PouchObs>, log: string[], docSlots: Slot[] | null = null): { slots: Slot[] | null; conf: SlotConfidence } {
  if (d.handwrittenSlots && (d.freq == null || d.handwrittenSlots.length === d.freq)) return { slots: d.handwrittenSlots, conf: 'handwritten' };
  if (d.freq == null) return { slots: null, conf: 'assumed' };
  if (d.freq === 2) {
    // 2순위: 문서상 약포지 약이 모두 1일 2회 이하이고, 사진의 봉투 라벨이 정확히 두 시간대면 그것을 따름
    const labelSlots = [...labeled.keys()];
    if (pDrugs.length && pDrugs.every(p => (p.freq ?? 9) <= 2) && labelSlots.length === 2) {
      log.push(`[시간대] ${d.name}: 약포지 시간대(${labelSlots.map(s => SLOT_KO[s]).join('·')})를 따름`);
      return { slots: labelSlots, conf: 'evidence' };
    }
    return { slots: defaultSlots(2, docSlots), conf: 'default' };
  }
  const s = defaultSlots(d.freq, docSlots);
  return { slots: s, conf: d.freq === 3 || d.freq === 4 ? 'evidence' : 'default' };
}

// ───────────────────── 5단계: 기간·타이틀 ─────────────────────

function addDays(iso: string, n: number): string {
  const t = Date.parse(iso + 'T00:00:00Z');
  return new Date(t + n * 86400000).toISOString().slice(0, 10);
}

function computePeriod(doc: DocExtraction, drugs: Drug[], log: string[]) {
  const dayVals = drugs.map(d => d.days).filter((v): v is number => v != null && v > 0);
  const days = dayVals.length ? Math.max(...dayVals) : null;
  let start = doc.dispenseDate, end = doc.endDate;
  let consistent = false;
  if (start && end && days) {
    consistent = addDays(start, days - 1) === end;
    if (!consistent) log.push('[기간] 조제일 + 일수와 복약만료일이 맞지 않음 → 일수만 유지, 날짜는 그대로 표시');
  } else if (!start && end && days) { start = addDays(end, -(days - 1)); log.push('[기간] 조제일이 없어 만료일과 일수로 계산'); }
  else if (start && !end && days) { end = addDays(start, days - 1); }
  return { start: start ?? null, days, end: end ?? null, consistent };
}

function makeTitle(doc: DocExtraction, drugs: Drug[]): string | null {
  if (doc.hospitalName?.trim()) return doc.hospitalName.trim();
  if (!drugs.length) return null;
  const top = [...drugs].sort((a, b) => a.order - b.order)[0];
  const others = drugs.length - 1;
  return others > 0 ? `${top.name} 외 ${others}개` : top.name;
}

const SLOT_WHEN: Record<Slot, string> = { morning: '아침에', lunch: '점심에', dinner: '저녁에', bedtime: '자기 전에' };

/**
 * 이미지가 없는 약포지 카드에 힌트 문장을 채운다. 항상 문장이 채워진다.
 * 문장은 어르신이 읽기 쉬운 해요체 질문이다. (화면에는 질문만 보여주고 답하는 버튼은 없다. 틀리면 카드를 고치면 된다.)
 * others = 이미지가 있는 다른 시간대의 약포지 카드들
 *  - 약 구성이 완전히 같은 카드가 있으면 "약 사진이 없어요. ○○ 드시는 약과 같은 약이 맞나요?"
 *  - 같지는 않지만 비슷한 카드가 있으면 "... 비슷한 약이 맞나요?" (사실과 다른 '같다'는 말은 쓰지 않음)
 *  - 비교할 봉투가 하나도 없으면 "약 사진이 없어요. 처방전에 적힌 약이 맞나요?"
 */
export function fillMissingPouchHint(card: ScheduledCard, others: ScheduledCard[]): void {
  const mine = new Set(card.drugIds);
  const twin = others.find(c => c.drugIds.length === mine.size && c.drugIds.every(id => mine.has(id)));
  if (twin) {
    card.hint = { type: 'sameAs', slot: twin.slot };
    card.hintText = `약 사진이 없어요. ${SLOT_WHEN[twin.slot]} 드시는 약과 같은 약이 맞나요?`;
  } else if (others.length) {
    const score = (c: ScheduledCard) => c.drugIds.filter(id => mine.has(id)).length / (new Set([...c.drugIds, ...card.drugIds]).size || 1);
    const best = [...others].sort((x, y) => score(y) - score(x))[0];
    card.hint = { type: 'similar', slot: best.slot };
    card.hintText = `약 사진이 없어요. ${SLOT_WHEN[best.slot]} 드시는 약과 비슷한 약이 맞나요?`;
  } else {
    card.hint = { type: 'inferred' };
    card.hintText = '약 사진이 없어요. 처방전에 적힌 약이 맞나요?';
  }
}

// ───────────────────── 메인 ─────────────────────

export function runPipeline(doc: DocExtraction, objects: PhysObject[]): PipelineResult {
  const log: string[] = [];
  const slots: Record<Slot, ScheduledCard[]> = { morning: [], lunch: [], dinner: [], bedtime: [] };
  const unscheduled: PipelineResult['unscheduled'] = [];

  // 1. 문서 표 병합
  const allDrugs = mergeTables(doc, log);
  const prn = allDrugs.filter(d => d.prn);
  prn.forEach(d => log.push(`[필요시] ${d.name}: 용법·횟수 칸 표시로 필요시 약 → 일정에서 제외`));
  const drugs = allDrugs.filter(d => !d.prn);

  // 2. 실물 물체 좌표 검사
  const allBoxes = objects.map(o => o.box);
  const objs = objects.filter((o, i) => {
    const ok = isSaneBox(o.box, allBoxes.filter((_, j) => j !== i));
    if (!ok) log.push(`[좌표] 물체 ${o.id}: 좌표가 비정상이거나 다른 물체와 겹쳐 제외`);
    return ok;
  });

  // 3. 시럽·PTP 매칭 → 소거법
  const named = matchNamedObjects(objs, drugs, log);
  const hasPouches = objs.some(o => o.type === 'pouch');
  const namedDrugs: { drug: Drug; type: PackageType; objs: PhysObject[] }[] = [];
  const pouchDrugs: Drug[] = [];
  for (const d of drugs) {
    const form = classifyDrugFormulation(d.name);
    const o = named.get(d.id);
    if (o?.length) {
      namedDrugs.push({ drug: d, type: o[0].type, objs: o });
    } else if (form.isSeparate) {
      namedDrugs.push({ drug: d, type: form.type, objs: [] });
      log.push(`[소거법] ${d.name}: 외용제/시럽 제형 (${form.unit}) → 실물 없어도 단독 카드로 분리 생성`);
    } else if (!hasPouches) {
      namedDrugs.push({ drug: d, type: 'ptp', objs: [] });
      log.push(`[소거법] ${d.name}: 사진에 약포지가 없어 단독 카드로 처리`);
    } else {
      pouchDrugs.push(d);
    }
  }
  log.push(`[소거법] 약포지 안의 약: ${pouchDrugs.map(d => d.name).join(', ') || '없음'}`);

  // 4. 약포지 약 시간대
  const labeled = pickLabeledPouches(objs, log);
  const schedulable = pouchDrugs.filter(d => d.freq != null);
  pouchDrugs.filter(d => d.freq == null).forEach(d => unscheduled.push({ drugId: d.id, name: d.name, reason: '횟수를 읽지 못함' }));
  const { assign, conf, zero: zeroCandidates } = assignPouchDrugs(schedulable, labeled, log, doc.docHandwrittenSlots?.length ? doc.docHandwrittenSlots : null);

  // 5. 약포지 카드 (시간대별)
  const unlabeled = objs.filter(o => o.type === 'pouch' && o.label == null);
  const contentKey = (slot: Slot) => schedulable.map((d, i) => (assign[i].includes(slot) ? `${d.id}:${d.dose}` : '')).filter(Boolean).join('|');
  const slotsWithDrugs = SLOT_ORDER.filter(s => contentKey(s) !== '');
  const allSameContent = new Set(slotsWithDrugs.map(contentKey)).size === 1;

  const pouchCards = new Map<Slot, ScheduledCard>();
  for (const slot of slotsWithDrugs) {
    const idx = schedulable.map((_, i) => i).filter(i => assign[i].includes(slot));
    const expectedN = expectedPiecesFor(schedulable, assign, slot).length;
    const confs = idx.map(i => conf[i]);
    const slotConfidence: SlotConfidence = (['assumed', 'default', 'evidence', 'handwritten'] as SlotConfidence[]).find(c => confs.includes(c))!;
    let image: ImageRef | null = null, pillCountCheck: PillCountCheck = 'notCounted';

    const obs = labeled.get(slot);
    if (obs) {
      // 라벨이 일치하는 봉투만 사용 (다른 시간대 라벨 봉투는 절대 빌려 쓰지 않음)
      image = { source: 'photo', box: obs.pouch.box, expect: { kind: 'label', slot } };
      pillCountCheck = !obs.countReliable ? 'notCounted' : obs.count === expectedN ? 'match' : 'differs';
    } else if (unlabeled.length) {
      // 라벨 없는 봉투: 내용이 모든 시간대에서 같을 때만 대표 하나를 재사용
      const reliable = unlabeled.filter(o => o.pillCountReliable && o.pills);
      const countsSame = new Set(reliable.map(o => o.pills!.length)).size <= 1;
      if (allSameContent && countsSame) {
        const rep = [...(reliable.length ? reliable : unlabeled)].sort((a, b) => boxArea(b.box) - boxArea(a.box))[0];
        // 라벨이 없으므로 재확인은 '약포지 한 칸이 맞는지'만 본다
        image = { source: 'photo', box: rep.box, expect: { kind: 'pouch' } };
        pillCountCheck = rep.pillCountReliable && rep.pills ? (rep.pills.length === expectedN ? 'match' : 'differs') : 'notCounted';
      } else {
        // 내용이 다른 경우: 개수가 이 시간대에만 해당하면 그 봉투 사용
        const sameCountSlots = slotsWithDrugs.filter(s => !labeled.has(s) && expectedPiecesFor(schedulable, assign, s).length === expectedN);
        const sameContent = sameCountSlots.every(s => contentKey(s) === contentKey(slot));
        const hits = reliable.filter(o => o.pills!.length === expectedN);
        if (hits.length && sameContent) {
          const rep = hits.sort((a, b) => boxArea(b.box) - boxArea(a.box))[0];
          image = { source: 'photo', box: rep.box, expect: { kind: 'pouch' } };
          pillCountCheck = 'match';
          log.push(`[약포지] ${SLOT_KO[slot]}: 라벨 없는 봉투를 알약 개수(${expectedN}개)로 연결`);
        } else log.push(`[약포지] ${SLOT_KO[slot]}: 라벨 없는 봉투를 특정할 수 없어 이미지 공란`);
      }
    }

    pouchCards.set(slot, {
      kind: 'pouch', slot, title: '약국 조제약', image,
      doseText: '1포',
      timing: (() => {
        const t = new Set(idx.map(i => schedulable[i].timing).filter(Boolean));
        if (t.size === 1) return [...t][0]!;
        return normalizeTiming(doc.docTiming) || null;
      })(),
      pills: idx.map(i => ({ drugId: schedulable[i].id, name: schedulable[i].name, doseText: doseText(schedulable[i], 'pouch') })),
      pillCountCheck, hint: null, hintText: null, needsCheck: false, needsCheckReason: null, slotConfidence,
      drugIds: idx.map(i => schedulable[i].id),
    });
    if (pillCountCheck === 'differs') log.push(`[검증] ${SLOT_KO[slot]} 봉투: 알약 개수가 문서와 다름 → 리스트는 문서 기준으로 두고 '확인 필수' 표시`);
  }
  // 확인 필수 표시: 개수가 다르거나, 시간대를 기본값으로 배정했는데 봉투가 맞지 않는 경우
  for (const [slot, card] of pouchCards) {
    if (card.pillCountCheck === 'differs') {
      card.needsCheck = true; card.needsCheckReason = '약 사진 속 알약 개수가 처방전과 달라요. 약과 처방전을 한 번 확인해 주세요.';
    } else if (zeroCandidates && labeled.has(slot) && card.pillCountCheck !== 'match') {
      card.needsCheck = true; card.needsCheckReason = '언제 드시는 약인지 정확히 알 수 없어서 흔한 시간으로 넣었어요. 맞는지 확인해 주세요.';
    }
  }
  // 봉투 사진이 없는 약포지 카드: 힌트 문장을 무조건 채운다
  for (const [slot, card] of pouchCards) {
    if (card.image) continue;
    fillMissingPouchHint(card, [...pouchCards.values()].filter(c => c.slot !== slot && c.image));
    log.push(`[약포지] ${SLOT_KO[slot]} 봉투가 사진에 없음 → 문서 기준 리스트, 이미지 공란, 힌트: ${card.hintText}`);
  }
  for (const [slot, card] of pouchCards) slots[slot].push(card);
  for (const [slot] of labeled) if (!pouchCards.has(slot)) log.push(`[검증] ${SLOT_KO[slot]} 라벨 봉투가 있지만 문서상 그 시간대 약이 없음`);

  // 6. 시럽·PTP 카드
  for (const { drug, type, objs: os } of namedDrugs) {
    const { slots: ss, conf: c } = slotsForNamed(drug, schedulable, labeled, log, doc.docHandwrittenSlots?.length ? doc.docHandwrittenSlots : null);
    if (!ss) { unscheduled.push({ drugId: drug.id, name: drug.name, reason: '횟수를 읽지 못함' }); continue; }
    let image: ImageRef | null = null;
    if (os.length) {
      const rep = [...os].sort((a, b) => boxArea(b.box) - boxArea(a.box))[0];
      image = { source: 'photo', box: rep.box, expect: { kind: 'name', name: drug.name } };
    } else if (drug.thumbnailBox && drug.nameBox && isSameRow(drug.thumbnailBox, drug.nameBox)) {
      image = { source: 'document', box: drug.thumbnailBox, expect: { kind: 'name', name: drug.name } };
      log.push(`[이미지] ${drug.name}: 실물이 없어 문서 속 그림 사용`);
    } else if (!os.length) log.push(`[이미지] ${drug.name}: 실물도 같은 줄 문서 그림도 없어 이미지 공란`);
    for (const slot of ss) slots[slot].push({
      kind: 'single', slot, title: drug.name, image,
      doseText: doseText(drug, type), timing: drug.timing || normalizeTiming(doc.docTiming) || null,
      pills: null, pillCountCheck: null, hint: null, hintText: null, needsCheck: false, needsCheckReason: null, slotConfidence: c, drugIds: [drug.id],
    });
  }

  // 화면 순서: 시럽·PTP 먼저, 약포지 나중 (기존 UI와 동일)
  for (const s of SLOT_ORDER) slots[s].sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'single' ? -1 : 1));

  // 횟수를 못 읽은 약이 하나라도 있거나 약을 하나도 못 읽었으면 재촬영 요청
  const noCount = drugs.filter(d => d.freq == null);
  let retake: PipelineResult['retake'] = null;
  if (allDrugs.length === 0) retake = { reason: 'noDrugs', message: RETAKE_MESSAGE, drugNames: [] };
  else if (noCount.length > 0) retake = { reason: 'countUnreadable', message: RETAKE_MESSAGE, drugNames: noCount.map(d => d.name) };
  if (retake) log.push(`[재촬영] ${retake.reason === 'noDrugs' ? '약을 하나도 읽지 못함' : `복용 횟수를 못 읽은 약: ${retake.drugNames.join(', ')}`} → 화면에 재촬영 안내`);

  const shown = drugs.length ? drugs : allDrugs;
  return { title: makeTitle(doc, shown), period: computePeriod(doc, shown, log), slots, unscheduled, retake, log };
}

// ═════════════════════ 브라우저 전용: 이미지 정규화 & 물리 크롭 ═════════════════════
// 아래 함수들은 픽셀을 "잘라내기만" 한다. 어떤 픽셀도 새로 만들지 않는다.

/**
 * 사진 회전(EXIF)을 실제 픽셀에 반영한 이미지를 만든다.
 * 이 결과물을 Gemini에 보내고, 같은 결과물에서 크롭해야 좌표가 어긋나지 않는다.
 */
export async function normalizeImage(file: Blob, maxSide = 1280): Promise<{ dataUrl: string; width: number; height: number }> {
  let bmp: ImageBitmap | null = null;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    bmp = null;
  }

  if (bmp) {
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
    return { dataUrl: canvas.toDataURL('image/jpeg', 0.8), width: w, height: h };
  }

  // 브라우저 호환용 Fallback (FileReader + Image)
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d')!.drawImage(img, 0, 0, w, h);
        resolve({ dataUrl: canvas.toDataURL('image/jpeg', 0.8), width: w, height: h });
      };
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
}

/**
 * 물리 크롭: 좌표(0~1000) + 작은 여백(기본 5%)만큼 원본에서 잘라낸다.
 * 비율 맞추기·바탕 채우기는 하지 않는다 → 화면에서 object-fit: contain 으로 표시.
 * 실패하면 null (원본 전체를 반환하지 않음).
 */
export async function cropBox(normalizedDataUrl: string, box: Box, pad = 0.06): Promise<string | null> {
  try {
    if (!isSaneBox(box)) return null;
    const img = await loadImage(normalizedDataUrl);
    const W = img.naturalWidth, H = img.naturalHeight;
    let y0 = (box[0] / 1000) * H, x0 = (box[1] / 1000) * W, y1 = (box[2] / 1000) * H, x1 = (box[3] / 1000) * W;
    
    const objW = Math.max(1, x1 - x0);
    const objH = Math.max(1, y1 - y0);

    const padX = objW * pad;
    const padY = objH * pad;

    const sx = Math.max(0, x0 - padX);
    const sy = Math.max(0, y0 - padY);
    const sRight = Math.min(W, x1 + padX);
    const sBottom = Math.min(H, y1 + padY);

    const sw = sRight - sx;
    const sh = sBottom - sy;
    if (sw < 8 || sh < 8) return null;

    // 16:9 캔버스 생성 및 물체 중앙 배치
    const targetRatio = 16 / 9;
    let canvasW: number;
    let canvasH: number;

    if (sw / sh > targetRatio) {
      canvasW = sw;
      canvasH = sw / targetRatio;
    } else {
      canvasH = sh;
      canvasW = sh * targetRatio;
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(canvasW);
    canvas.height = Math.round(canvasH);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // 깔끔한 배경 채우기
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const dx = (canvasW - sw) / 2;
    const dy = (canvasH - sh) / 2;

    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, sw, sh);
    return canvas.toDataURL('image/jpeg', 0.9);
  } catch {
    return null;
  }
}

/**
 * 크롭 재확인용 함수 형식. 연동 쪽에서 Gemini로 구현해서 넘긴다.
 * 예: 'label' → 크롭 이미지의 시간대 글씨가 expect.slot 과 같은지 / 'name' → 제품명이 expect.name 과 맞는지 /
 *     'pouch' → 약포지 한 칸만 담겼는지(다른 시간대 글씨가 보이면 실패)
 */
export type CropVerifier = (cropDataUrl: string, expect: ImageRef['expect']) => Promise<boolean>;

/** 결과의 모든 ImageRef를 실제 크롭 이미지로 바꾼다. 검증 실패·크롭 실패 → null(공란) */
export async function materializeImages(
  result: PipelineResult,
  images: { photo: string; document: string },  // normalizeImage 결과 dataUrl
  verify?: CropVerifier,
): Promise<Map<ScheduledCard, string | null>> {
  const out = new Map<ScheduledCard, string | null>();
  const cache = new Map<string, string | null>();
  for (const s of SLOT_ORDER) for (const card of result.slots[s]) {
    if (!card.image) { out.set(card, null); continue; }
    const key = `${card.image.source}:${card.image.box.join(',')}:${JSON.stringify(card.image.expect)}`;
    if (!cache.has(key)) {
      const url = await cropBox(images[card.image.source], card.image.box);
      let ok = !!url;
      if (url && verify) ok = await verify(url, card.image.expect).catch(() => false);
      if (!ok) result.log.push(`[크롭] ${SLOT_KO[s]} ${card.title}: 크롭 또는 재확인 실패 → 이미지 공란`);
      cache.set(key, ok ? url : null);
    }
    const finalUrl = cache.get(key) ?? null;
    out.set(card, finalUrl);
    card.imageUrl = finalUrl;
  }
  // 크롭·재확인 실패로 이미지가 빈 약포지 카드도 힌트를 채운다
  const all = SLOT_ORDER.flatMap(sl => result.slots[sl]).filter(c => c.kind === 'pouch');
  for (const card of all) {
    if (out.get(card) != null || card.hintText) continue;
    fillMissingPouchHint(card, all.filter(c => c.slot !== card.slot && out.get(c) != null));
  }
  return out;
}
