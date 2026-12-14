import type { DayKey } from "./types";

/**
 * 날짜는 시각이 아니라 "날" 단위로 센다.
 * dayStartHour 이전 시각은 전날로 친다 (새벽 공부가 같은 날로 잡히도록).
 */

const MS_PER_HOUR = 3_600_000;
const MS_PER_DAY = 86_400_000;

const pad = (n: number) => String(n).padStart(2, "0");

/** 시각(epoch ms, 로컬 시간대 기준) → 그 시각이 속한 날 */
export function toDayKey(ms: number, dayStartHour: number): DayKey {
  const d = new Date(ms - dayStartHour * MS_PER_HOUR);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toUtcMs(day: DayKey): number {
  const [y, m, d] = day.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUtcMs(ms: number): DayKey {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function addDays(day: DayKey, n: number): DayKey {
  return fromUtcMs(toUtcMs(day) + n * MS_PER_DAY);
}

/** to - from (일). to가 더 뒤면 양수 */
export function diffDays(from: DayKey, to: DayKey): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / MS_PER_DAY);
}

/** "12/22" 같은 짧은 표시 */
export function shortDay(day: DayKey): string {
  const [, m, d] = day.split("-").map(Number);
  return `${m}/${d}`;
}
