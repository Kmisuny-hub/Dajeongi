/**
 * =================================================================
 * [ClinicNotice_OCR] validationUtils.ts
 * 두 번 읽기 비교, 영한 번역 검증, 상대 날짜 계산, 주의사항 대조
 * =================================================================
 */

import {
  GeminiResponseA,
  GeminiResponseB,
  NoticeViewData,
  RawAppointment,
  RawCaution,
  ViewAppointmentItem,
  ViewDay,
  WordPair,
} from './types';

const DAYS_OF_WEEK = ['일', '월', '화', '수', '목', '금', '토'];

/**
 * 1. 번역 검사 (진료/검사 내용 원문 단어 치환 및 검증)
 * - 원문의 영어 단어를 추출하여 A와 B의 word_pairs와 대조
 * - 영단어 누락/추가 또는 A와 B의 번역이 다를 경우 원문 유지 및 flag(check: true) 반환
 */
export function buildTitle(
  titleOriginal: string | null | undefined,
  pairsA: WordPair[] = [],
  pairsB: WordPair[] = []
): { title: string; check: boolean; flagReason?: string } {
  if (!titleOriginal || !titleOriginal.trim()) {
    return { title: '', check: false };
  }

  const raw = titleOriginal.trim();
  // 알파벳 단어 목록 추출
  const words = raw.match(/[A-Za-z]+/g) || [];

  if (words.length === 0) {
    // 영어가 없는 순수 한글/기호 문장은 그대로 사용
    return { title: raw, check: false };
  }

  const mapA = new Map<string, string>();
  for (const p of pairsA) {
    if (p && p.en) mapA.set(p.en.toLowerCase(), p.ko);
  }

  const mapB = new Map<string, string>();
  for (const p of pairsB) {
    if (p && p.en) mapB.set(p.en.toLowerCase(), p.ko);
  }

  const untranslatedWords: string[] = [];

  // 단어별로 번역 확인 및 치환: 번역이 확실한 단어는 한글로, 미번역/불일치 단어는 원문 영문 유지
  const translated = raw.replace(/[A-Za-z]+/g, (match) => {
    const lower = match.toLowerCase();
    const transA = mapA.get(lower);
    const transB = mapB.get(lower);

    // 1차 번역이 존재하고, 2차 번역과 일치하거나 2차 번역이 없는 경우 치환
    if (transA && (!transB || transA === transB)) {
      return transA;
    }

    // 번역되지 않았거나 1/2차 불일치인 단어는 원문 유지하고 체크 목록에 추가
    untranslatedWords.push(match);
    return match;
  });

  if (untranslatedWords.length > 0) {
    return {
      title: translated,
      check: true,
      flagReason: `일부 영문(${untranslatedWords.join(', ')})은 종이에 적힌 그대로 두었어요.`,
    };
  }

  return { title: translated, check: false };
}

/**
 * 2. 시각 유틸리티 및 오전/오후 판별 엔진
 */

function isNonTimePhrase(str: string): boolean {
  if (!str) return true;
  const trimmed = str.trim();
  if (
    /(\d+\s*시간\s*(전|금식)|\d+\s*층|\d+\s*호기)/.test(trimmed) &&
    !/(\d{1,2}\s*:\s*\d{2}|\d{1,2}\s*시(?!간))/.test(trimmed)
  ) {
    return true;
  }
  return false;
}

export function parseRawHourMin(rawTime: string | null | undefined): {
  hour: number;
  min: number;
  meridiemInText?: 'AM' | 'PM' | null;
} | null {
  if (!rawTime) return null;
  const trimmed = rawTime.trim();
  if (!trimmed || isNonTimePhrase(trimmed)) return null;

  let meridiemInText: 'AM' | 'PM' | null = null;
  if (/오후|pm/i.test(trimmed)) meridiemInText = 'PM';
  else if (/오전|am/i.test(trimmed)) meridiemInText = 'AM';

  // 1) 시간 범위 형태 우선 검사 (예: "3-4시", "3~4시", "오후 3-4시", "5~6시", "3시-4시", "3시~4시", "15:00~16:00")
  // -> 앞쪽의 더 빠른 시작 시각을 추출
  const matchRange = trimmed.match(
    /(오전|오후|am|pm)?\s*(\d{1,2})(?:\s*시(?:\s*(\d{1,2})분|\s*반)?|\s*:\s*(\d{2}))?\s*[-~～]\s*(\d{1,2})/i
  );
  if (matchRange) {
    const h = parseInt(matchRange[2], 10);
    let m = 0;
    if (matchRange[3]) {
      m = parseInt(matchRange[3], 10);
    } else if (matchRange[4]) {
      m = parseInt(matchRange[4], 10);
    } else if (trimmed.includes('반')) {
      m = 30;
    }
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return { hour: h, min: m, meridiemInText };
    }
  }

  // 2) 10:30, 16:00, 4:00 형태
  const matchColon = trimmed.match(/(\d{1,2})\s*:\s*(\d{2})/);
  if (matchColon) {
    const h = parseInt(matchColon[1], 10);
    const m = parseInt(matchColon[2], 10);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return { hour: h, min: m, meridiemInText };
    }
  }

  // 3) 10시 30분, 1시 30분, 3시 반 형태
  const matchKorean = trimmed.match(/(오전|오후|am|pm)?\s*(\d{1,2})\s*시(?!간)\s*(?:(\d{1,2})\s*분|반)?/i);
  if (matchKorean) {
    const h = parseInt(matchKorean[2], 10);
    let m = 0;
    if (matchKorean[3]) {
      m = parseInt(matchKorean[3], 10);
    } else if (matchKorean[0].includes('반')) {
      m = 30;
    }
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return { hour: h, min: m, meridiemInText };
    }
  }

  return null;
}

function getMeridiem(
  mer?: string | null,
  rawTime?: string | null,
  sourceText?: string | null
): 'AM' | 'PM' | null {
  if (mer) {
    if (/오후|pm/i.test(mer)) return 'PM';
    if (/오전|am/i.test(mer)) return 'AM';
  }
  if (rawTime) {
    if (/오후|pm/i.test(rawTime)) return 'PM';
    if (/오전|am/i.test(rawTime)) return 'AM';
  }
  if (sourceText) {
    if (/오후|pm/i.test(sourceText)) return 'PM';
    if (/오전|am/i.test(sourceText)) return 'AM';
  }
  return null;
}

/**
 * [오전/오후 판별 순서 (설계 규칙)]
 * 1. 시가 13~23이거나 0시대면 24시간제로 보고 그대로 쓴다. 확인 표시 없음.
 * 2. A와 B 둘 다 같은 오전/오후 표시를 읽었으면 그대로 따른다. 확인 표시 없음.
 * 3. 한쪽만 오전/오후를 읽었으면 읽은 쪽을 따르고 확인 표시를 붙인다.
 * 4. 한쪽은 오전, 한쪽은 오후면 숫자대로 두고 확인 표시를 붙인다.
 * 5. 둘 다 표시가 없으면(또는 B 결과가 없으면 A가 표시 없음일 때) 휴리스틱 보정을 한다.
 *    - 시가 1~6이면 오후로 바꾸고(1:30 → 13:30) 확인 표시를 붙인다.
 *    - 시가 7~12면 그대로 둔다.
 */
export function resolveAppointmentTime(
  rawA: RawAppointment,
  rawB?: RawAppointment | GeminiResponseB['appointments'][0]
): { time: string | null; timeCheck: boolean; flagReason?: string } {
  const parsedA = parseRawHourMin(rawA.arrival_time_raw || rawA.exam_time_raw);
  const parsedB = parseRawHourMin(rawB?.arrival_time_raw || rawB?.exam_time_raw);

  if (!parsedA && !parsedB) {
    return { time: null, timeCheck: false };
  }

  const primary = parsedA || parsedB!;
  const hour = primary.hour;
  const min = primary.min;

  const merA = getMeridiem(rawA.meridiem_on_paper, rawA.arrival_time_raw || rawA.exam_time_raw, rawA.source_text);
  const merB = rawB
    ? getMeridiem(rawB.meridiem_on_paper, rawB.arrival_time_raw || rawB.exam_time_raw, rawB.source_text)
    : null;

  let finalHour = hour;
  let timeCheck = false;
  let flagReason: string | undefined = undefined;

  // 1. 시가 13~23이거나 0시대면 24시간제로 보고 그대로 쓴다.
  if ((hour >= 13 && hour <= 23) || hour === 0) {
    finalHour = hour;
    timeCheck = false;
  }
  // 2. A와 B 둘 다 같은 오전/오후 표시를 읽었으면 그대로 따른다.
  else if (merA !== null && merB !== null && merA === merB) {
    if (merA === 'PM') {
      finalHour = hour < 12 ? hour + 12 : hour;
    } else if (merA === 'AM') {
      finalHour = hour === 12 ? 0 : hour;
    }
    timeCheck = false;
  }
  // 4. 한쪽은 오전, 한쪽은 오후면 숫자대로 두고 확인 표시를 붙인다.
  else if (merA !== null && merB !== null && merA !== merB) {
    finalHour = hour;
    timeCheck = true;
    flagReason = '오전인지 오후인지 종이와 같은지 확인해 주세요.';
  }
  // 3. 한쪽만 오전/오후를 읽었으면 읽은 쪽을 따르고 확인 표시를 붙인다.
  else if ((merA !== null && merB === null) || (merA === null && merB !== null)) {
    const effectiveMer = merA || merB;
    if (effectiveMer === 'PM') {
      finalHour = hour < 12 ? hour + 12 : hour;
    } else if (effectiveMer === 'AM') {
      finalHour = hour === 12 ? 0 : hour;
    }
    timeCheck = true;
    flagReason = '오전인지 오후인지 종이와 같은지 확인해 주세요.';
  }
  // 5. 둘 다 표시가 없으면 (휴리스틱 보정)
  else {
    if (hour >= 1 && hour <= 6) {
      finalHour = hour + 12; // 1~6시는 오후로 보정
      timeCheck = true;
      flagReason = '오전인지 오후인지 종이와 같은지 확인해 주세요.';
    } else {
      finalHour = hour === 12 ? 12 : hour; // 7~12시는 그대로
      timeCheck = false;
    }
  }

  const finalTime = `${String(finalHour).padStart(2, '0')}:${String(min).padStart(2, '0')}`;

  // [서버/클라이언트 로그] 개인정보 제외하고 시간 원문, meridiem, 최종 결과 기록
  console.log(
    `[ClinicNotice OCR] Time Resolution - A: { raw: "${rawA.arrival_time_raw || rawA.exam_time_raw || ''}", meridiem: "${rawA.meridiem_on_paper || ''}" }, B: { raw: "${rawB?.arrival_time_raw || rawB?.exam_time_raw || ''}", meridiem: "${rawB?.meridiem_on_paper || ''}" } -> Resolved: "${finalTime}", timeCheck: ${timeCheck}`
  );

  return { time: finalTime, timeCheck, flagReason };
}

/**
 * 24시간제 시각 문자열 정규화 (단일 문자열 처리용 fallback)
 */
export function normalizeTime(rawTime: string | null | undefined): string | null {
  const parsed = parseRawHourMin(rawTime);
  if (!parsed) return null;
  let hour = parsed.hour;
  if (parsed.meridiemInText === 'PM' && hour < 12) hour += 12;
  if (parsed.meridiemInText === 'AM' && hour === 12) hour = 0;
  return `${String(hour).padStart(2, '0')}:${String(parsed.min).padStart(2, '0')}`;
}

/**
 * 24시간제 시각 문자열(HH:mm)을 한국어 12시간제 형식("오전 9:30", "오후 3:00")으로 변환
 */
export function formatTimeKorean(time?: string | null): string {
  if (!time) return '';
  const trimmed = time.trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return trimmed;
  const hour = parseInt(match[1], 10);
  const min = match[2];
  const period = hour < 12 ? '오전' : '오후';
  const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
  return `${period} ${displayHour}:${min}`;
}

/**
 * 3. 상대 날짜 파싱 및 계산 ("3개월 후", "2주 뒤", "1년 후" 등)
 */
export function calculateRelativeDate(
  relativeRaw: string,
  baseDateStr: string
): { date: string; memo: string } {
  const base = parseDateToObj(baseDateStr) || new Date();
  const trimmed = relativeRaw.trim();

  let target = new Date(base.getTime());
  let memo = `${trimmed} 내원이라고 종이에 적혀 있었어요`;

  const monthMatch = trimmed.match(/(\d+)\s*개?월\s*(후|뒤)?/);
  const weekMatch = trimmed.match(/(\d+)\s*주\s*(후|뒤)?/);
  const yearMatch = trimmed.match(/(\d+)\s*년\s*(후|뒤)?/);
  const dayMatch = trimmed.match(/(\d+)\s*일\s*(후|뒤)?/);

  if (monthMatch) {
    const months = parseInt(monthMatch[1], 10);
    target.setMonth(target.getMonth() + months);
  } else if (weekMatch) {
    const weeks = parseInt(weekMatch[1], 10);
    target.setDate(target.getDate() + weeks * 7);
  } else if (yearMatch) {
    const years = parseInt(yearMatch[1], 10);
    target.setFullYear(target.getFullYear() + years);
  } else if (dayMatch) {
    const days = parseInt(dayMatch[1], 10);
    target.setDate(target.getDate() + days);
  } else {
    // 기본 3개월 후 fallback
    target.setMonth(target.getMonth() + 3);
  }

  const yyyy = target.getFullYear();
  const mm = String(target.getMonth() + 1).padStart(2, '0');
  const dd = String(target.getDate()).padStart(2, '0');

  return {
    date: `${yyyy}-${mm}-${dd}`,
    memo,
  };
}

/**
 * 날짜 문자열 -> Date 객체 변환 유틸리티
 */
function parseDateToObj(dateStr: string): Date | null {
  if (!dateStr) return null;
  const clean = dateStr.replace(/[^\d]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  const parts = clean.split('-');
  if (parts.length === 3) {
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const d = parseInt(parts[2], 10);
    const date = new Date(y, m, d);
    if (!isNaN(date.getTime())) return date;
  }
  return null;
}

/**
 * 4. 절대 날짜 문자열 정규화 (YYYY-MM-DD)
 * - 연도가 없을 경우 진료일(visitDate) 연도 적용
 * - 진료일보다 앞선 날짜일 경우 다음 해(year + 1)로 자동 보정
 */
export function resolveDate(
  rawDate: string | null | undefined,
  baseVisitDate: string | null | undefined
): string | null {
  if (!rawDate) return null;
  const clean = rawDate.trim();
  if (!clean) return null;

  const baseDate = parseDateToObj(baseVisitDate || '') || new Date();
  const baseYear = baseDate.getFullYear();

  // 1) YYYY.MM.DD 또는 YYYY-MM-DD (연도가 종이에 명시된 경우 그대로 사용)
  const ymdMatch = clean.match(/(\d{4})[.\-/년\s]+(\d{1,2})[.\-/월\s]+(\d{1,2})/);
  if (ymdMatch) {
    const y = parseInt(ymdMatch[1], 10);
    const mNum = parseInt(ymdMatch[2], 10);
    const dNum = parseInt(ymdMatch[3], 10);
    const m = String(mNum).padStart(2, '0');
    const d = String(dNum).padStart(2, '0');

    return `${y}-${m}-${d}`;
  }

  // 2) MM/DD 또는 M월 D일 (연도 누락)
  const mdMatch = clean.match(/(\d{1,2})[.\-/월\s]+(\d{1,2})/);
  if (mdMatch) {
    const mNum = parseInt(mdMatch[1], 10);
    const dNum = parseInt(mdMatch[2], 10);
    const m = String(mNum).padStart(2, '0');
    const d = String(dNum).padStart(2, '0');

    let calculatedYear = baseYear;
    const candidateDate = new Date(calculatedYear, mNum - 1, dNum);

    // 진료일보다 앞선 날짜인 경우 다음 해로 넘김
    if (candidateDate < baseDate) {
      calculatedYear += 1;
    }

    return `${calculatedYear}-${m}-${d}`;
  }

  return null;
}

/**
 * 5. 날짜 레이블 생성 유틸리티
 */
export function formatDateLabels(dateStr: string): { full: string; short: string; label: string } {
  const dateObj = parseDateToObj(dateStr);
  if (!dateObj) {
    return { full: dateStr, short: dateStr, label: dateStr };
  }

  const y = dateObj.getFullYear();
  const m = dateObj.getMonth() + 1;
  const d = dateObj.getDate();
  const dayName = DAYS_OF_WEEK[dateObj.getDay()];

  return {
    full: `${y}년 ${m}월 ${d}일 (${dayName})`,
    short: `${m}월 ${d}일`,
    label: `${m}/${d} (${dayName})`,
  };
}

/**
 * 6. 주의사항 원문 대조
 * - text가 source_text 내에 포함되어 있는지 검사 (공백 무시)
 */
export function verifyCautions(cautions: RawCaution[] = []): RawCaution[] {
  return cautions.map((c) => {
    if (!c.text) return c;
    const cleanText = c.text.replace(/\s+/g, '');
    const cleanSource = (c.source_text || '').replace(/\s+/g, '');

    if (cleanSource && !cleanSource.includes(cleanText)) {
      // 불일치 시 원문 source_text를 사용
      return {
        ...c,
        text: c.source_text,
      };
    }
    return c;
  });
}

/**
 * 7. 두 번 읽기 비교 (A vs B)
 */
export function compareDualRead(
  itemA: RawAppointment,
  itemB?: RawAppointment | GeminiResponseB['appointments'][0]
): { timeCheck: boolean; flagReason?: string } {
  if (!itemB) {
    return {
      timeCheck: true,
      flagReason: '2차 확인 읽기에서 해당 일정을 찾지 못해 확인이 필요해요.',
    };
  }

  // 날짜/시간 불일치 비교
  const dateMismatch =
    itemA.date_raw && itemB.date_raw && itemA.date_raw.trim() !== itemB.date_raw.trim();
  const relMismatch =
    itemA.relative_raw && itemB.relative_raw && itemA.relative_raw.trim() !== itemB.relative_raw.trim();
  const timeMismatch =
    itemA.arrival_time_raw &&
    itemB.arrival_time_raw &&
    itemA.arrival_time_raw.trim() !== itemB.arrival_time_raw.trim();

  if (dateMismatch || relMismatch || timeMismatch) {
    const reasons: string[] = [];
    if (dateMismatch) reasons.push(`날짜(1차: ${itemA.date_raw}, 2차: ${itemB.date_raw})`);
    if (timeMismatch) reasons.push(`시간(1차: ${itemA.arrival_time_raw}, 2차: ${itemB.arrival_time_raw})`);
    return {
      timeCheck: true,
      flagReason: `두 번 읽기 결과가 달라요: ${reasons.join(', ')}`,
    };
  }

  return { timeCheck: false };
}

/**
 * 8. 전체 파이프라인 검증 및 묶기 (ResponseA + ResponseB -> NoticeViewData)
 * - 같은 날짜에 여러 일정이 있을 경우, 가장 이른 시각의 일정 1개만 추출하여 렌더링
 */
export function processPipeline(
  respA: GeminiResponseA,
  respB?: GeminiResponseB
): NoticeViewData {
  const isHospitalNotice = respA.is_hospital_notice !== false;

  // 진료일 처리
  const rawVisitDate = respA.visit_date?.raw || '';
  const resolvedVisitDate = resolveDate(rawVisitDate, null);
  const visitDateValue = resolvedVisitDate || rawVisitDate || new Date().toISOString().slice(0, 10);
  const visitDateCheck = !resolvedVisitDate; // 파싱 실패 시 확인 필요

  const hospitalNameValue = respA.hospital_name?.value || '';
  const departmentValue = respA.department?.value || '';

  const rawAppointments = respA.appointments || [];
  const rawAppointmentsB = respB?.appointments || [];

  // 일정별 검증 및 생성
  const dayMap = new Map<
    string,
    {
      date: string;
      estimated: boolean;
      items: ViewAppointmentItem[];
    }
  >();

  let itemCounter = 1;

  rawAppointments.forEach((rawAppt, index) => {
    const pairB = rawAppointmentsB[index];

    // 1) 날짜 계산
    let dateStr = '';
    let isEstimated = false;

    if (rawAppt.relative_raw && (!rawAppt.date_raw || rawAppt.date_raw.trim() === '')) {
      const calc = calculateRelativeDate(rawAppt.relative_raw, visitDateValue);
      dateStr = calc.date;
      isEstimated = true;
    } else if (rawAppt.date_raw) {
      const resolved = resolveDate(rawAppt.date_raw, visitDateValue);
      dateStr = resolved || rawAppt.date_raw;
    }

    if (!dateStr) {
      dateStr = visitDateValue; // fallback
    }

    // 2) 시간 계산 및 오전/오후 검증 엔진 적용
    const timeResolution = resolveAppointmentTime(rawAppt, pairB);
    const resolvedTime = timeResolution.time;

    // 3) 번역 검증
    const translatedResult = buildTitle(
      rawAppt.title_original,
      rawAppt.word_pairs || [],
      pairB?.word_pairs || []
    );

    // 4) 두 번 읽기 비교 (날짜 등)
    const dualReadResult = compareDualRead(rawAppt, pairB);

    const checkStatus = {
      time: timeResolution.timeCheck,
      title: translatedResult.check,
    };

    let flagReason =
      timeResolution.flagReason ||
      translatedResult.flagReason ||
      dualReadResult.flagReason ||
      null;

    const viewItem: ViewAppointmentItem = {
      id: `appt_${Date.now()}_${itemCounter++}`,
      time: resolvedTime,
      title: translatedResult.title || (isEstimated ? '' : null),
      memo: null, // 메모는 AI가 읽지 않고 빈칸으로 유지
      flagReason,
      check: checkStatus,
      cautions: [],
      rawSource: rawAppt,
      isManual: false,
    };

    if (!dayMap.has(dateStr)) {
      dayMap.set(dateStr, {
        date: dateStr,
        estimated: isEstimated,
        items: [],
      });
    }

    const dayEntry = dayMap.get(dateStr)!;
    if (isEstimated) dayEntry.estimated = true;

    // 중복 일정 병합 검사 (같은 날짜, 시간, 내용)
    const isDuplicate = dayEntry.items.some(
      (item) => item.time === viewItem.time && item.title === viewItem.title && item.title !== null
    );

    if (!isDuplicate) {
      dayEntry.items.push(viewItem);
    }
  });

  // 날짜 그룹 정렬 및 ViewDay 배열 구성
  const sortedDateKeys = Array.from(dayMap.keys()).sort();
  const days: ViewDay[] = sortedDateKeys.map((dateKey) => {
    const entry = dayMap.get(dateKey)!;
    const labels = formatDateLabels(dateKey);

    // 일정 정렬: 시간 있는 일정 오름차순(가장 이른 시간 우선) -> 시간 없는 일정 맨 뒤
    const sortedItems = entry.items.sort((a, b) => {
      if (a.time && b.time) return a.time.localeCompare(b.time);
      if (a.time && !b.time) return -1;
      if (!a.time && b.time) return 1;
      return 0;
    });

    // [요구사항 반영] 같은 날짜에 여러 일정이 있더라도, 가장 이른 시각의 1개 일정만 채택
    const selectedEarliestItem = sortedItems.slice(0, 1);

    return {
      id: `day_${dateKey}`,
      date: dateKey,
      label: labels.label,
      full: labels.full,
      short: labels.short,
      date_estimated: entry.estimated,
      appointments: selectedEarliestItem,
    };
  });

  // 주의사항은 추출 및 표시하지 않음 (빈 배열 처리)
  const commonCautions: RawCaution[] = [];
  const totalAppointmentsCount = days.reduce((acc, d) => acc + d.appointments.length, 0);

  return {
    is_hospital_notice: isHospitalNotice,
    hospital_name: {
      value: hospitalNameValue,
      check: !hospitalNameValue,
    },
    department: {
      value: departmentValue,
      check: !departmentValue,
    },
    visit_date: {
      value: visitDateValue,
      check: visitDateCheck,
    },
    days,
    common_cautions: commonCautions,
    no_appointments: totalAppointmentsCount === 0,
  };
}
