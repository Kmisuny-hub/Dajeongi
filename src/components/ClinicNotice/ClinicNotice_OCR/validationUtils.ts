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

  // A와 B 검증
  let hasMismatch = false;
  let reason = '';

  for (const w of words) {
    const lower = w.toLowerCase();
    const transA = mapA.get(lower);
    const transB = mapB.get(lower);

    if (!transA) {
      hasMismatch = true;
      reason = `영문 단어 '${w}'의 번역 정보가 누락되었습니다.`;
      break;
    }

    // B에도 단어가 존재하는데 A와 번역이 다를 경우
    if (transB && transA !== transB) {
      hasMismatch = true;
      reason = `영문 단어 '${w}'에 대해 1차(${transA})와 2차(${transB}) 번역이 일치하지 않습니다.`;
      break;
    }
  }

  if (hasMismatch) {
    return {
      title: raw,
      check: true,
      flagReason: reason || '번역이 확실하지 않아서 종이에 적힌 그대로 두었어요.',
    };
  }

  // 정규식 치환을 통해 괄호, 기호, 띄어쓰기는 그대로 유지하고 단어만 치환
  const translated = raw.replace(/[A-Za-z]+/g, (match) => {
    const ko = mapA.get(match.toLowerCase());
    return ko || match;
  });

  return { title: translated, check: false };
}

/**
 * 2. 24시간제 시각 문자열 정규화 (HH:MM)
 * - 숫자로 된 명확한 시/분이 없을 경우(예: '오후', '오전', '미정' 등) null 반환
 */
export function normalizeTime(rawTime: string | null | undefined): string | null {
  if (!rawTime) return null;
  const trimmed = rawTime.trim();
  if (!trimmed) return null;

  // 1) 10:30 또는 10:30:00 형태
  const matchColon = trimmed.match(/(\d{1,2})\s*:\s*(\d{2})/);
  if (matchColon) {
    const h = parseInt(matchColon[1], 10);
    const m = matchColon[2];
    const isPm = /오후|pm|PM/.test(trimmed);
    const isAm = /오전|am|AM/.test(trimmed);
    let hour = h;
    if (isPm && h < 12) hour += 12;
    if (isAm && h === 12) hour = 0;
    if (hour >= 0 && hour <= 23 && parseInt(m, 10) >= 0 && parseInt(m, 10) <= 59) {
      return `${String(hour).padStart(2, '0')}:${m}`;
    }
  }

  // 2) 10시 30분 또는 10시 형태
  const matchKorean = trimmed.match(/(오전|오후|am|pm)?\s*(\d{1,2})\s*시\s*(\d{1,2})?\s*분?/i);
  if (matchKorean) {
    let hour = parseInt(matchKorean[2], 10);
    const min = matchKorean[3] ? parseInt(matchKorean[3], 10) : 0;
    const isPm = /오후|pm/i.test(matchKorean[1] || '');
    const isAm = /오전|am/i.test(matchKorean[1] || '');
    if (isPm && hour < 12) hour += 12;
    if (isAm && hour === 12) hour = 0;
    if (hour >= 0 && hour <= 23 && min >= 0 && min <= 59) {
      return `${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
    }
  }

  // 명확한 숫자 시각이 없으면 빈칸(null) 처리
  return null;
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

  // 1) YYYY.MM.DD 또는 YYYY-MM-DD
  const ymdMatch = clean.match(/(\d{4})[.\-/년\s]+(\d{1,2})[.\-/월\s]+(\d{1,2})/);
  if (ymdMatch) {
    let y = parseInt(ymdMatch[1], 10);
    const mNum = parseInt(ymdMatch[2], 10);
    const dNum = parseInt(ymdMatch[3], 10);
    const m = String(mNum).padStart(2, '0');
    const d = String(dNum).padStart(2, '0');

    // 만약 파싱된 날짜의 연도가 현재 기준 연도보다 과거인 경우 (샘플 사진 등), 현재 연도 또는 다가오는 연도로 보정
    const parsedDate = new Date(y, mNum - 1, dNum);
    if (parsedDate < baseDate) {
      if (y < baseYear) {
        y = baseYear;
        const candidateDate = new Date(y, mNum - 1, dNum);
        if (candidateDate < baseDate) {
          y += 1;
        }
      }
    }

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
    let memoText = '';

    if (rawAppt.relative_raw && (!rawAppt.date_raw || rawAppt.date_raw.trim() === '')) {
      const calc = calculateRelativeDate(rawAppt.relative_raw, visitDateValue);
      dateStr = calc.date;
      isEstimated = true;
      memoText = calc.memo;
    } else if (rawAppt.date_raw) {
      const resolved = resolveDate(rawAppt.date_raw, visitDateValue);
      dateStr = resolved || rawAppt.date_raw;
    }

    if (!dateStr) {
      dateStr = visitDateValue; // fallback
    }

    // 2) 시간 정규화
    const arrivalTime = normalizeTime(rawAppt.arrival_time_raw);
    const examTime = normalizeTime(rawAppt.exam_time_raw);

    // 도착 시간과 검사 시간이 둘 다 있는 경우 memo에 표시
    if (arrivalTime && examTime && arrivalTime !== examTime && !memoText) {
      memoText = `${examTime} 검사`;
    }

    // 3) 번역 검증
    const translatedResult = buildTitle(
      rawAppt.title_original,
      rawAppt.word_pairs || [],
      pairB?.word_pairs || []
    );

    // 4) 두 번 읽기 비교
    const dualReadResult = compareDualRead(rawAppt, pairB);

    const checkStatus = {
      time: dualReadResult.timeCheck,
      title: translatedResult.check,
    };

    let flagReason = translatedResult.flagReason || dualReadResult.flagReason || null;

    const viewItem: ViewAppointmentItem = {
      id: `appt_${Date.now()}_${itemCounter++}`,
      time: arrivalTime || examTime || null,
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
