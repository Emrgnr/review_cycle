/**
 * 복습 규칙의 숫자들은 전부 여기 모은다.
 * 새 규칙 값이 생기면 여기에 필드와 기본값을 추가하고, 설정 탭에 입력칸을 붙이면 된다.
 * (저장된 데이터에 없는 필드는 불러올 때 기본값으로 채워진다)
 */
export interface ReviewConfig {
  /** 하루에 볼 수 있는 최대 시험 수 (첫 시험 + 재시험 합계) */
  dailyLimit: number;
  /** "3일 뒤"로 등록한 노드의 첫 시험까지 일수 */
  delayedStartDays: number;
  /**
   * 통과한 뒤 다음 시험까지 간격들.
   * [7] 이면: 0번 통과 → (통과) → 7일 뒤 → (통과) → 졸업. 즉 2번 통과로 졸업.
   * [7, 14] 이면 3번 통과로 졸업.
   */
  passIntervalsDays: number[];
  /** 불합격 뒤 재시험까지 일수 */
  failIntervalDays: number;
  /** 한 단계에서 이 횟수만큼 연속 실패하면 검증으로 */
  failLimit: number;
  /** 하루가 바뀌는 시각 (0~23시). 6이면 새벽 5시 59분까지는 전날 */
  dayStartHour: number;
  /** 옵시디언을 켤 때와 날짜가 바뀔 때 오늘 시험 수를 알려줄지 */
  notifyOnStart: boolean;
  /**
   * 시험까지 남은 일수가 이 값 이하이면 원문 노트를 잠근다 (밀린 시험·당일 포함).
   * 잠긴 노트는 파일 탐색기 등에서 그냥 열 수 없고, 우클릭 → "원문 읽기"로만 연다.
   */
  lockOriginalDays: number;
}

export const DEFAULT_CONFIG: ReviewConfig = {
  dailyLimit: 5,
  delayedStartDays: 3,
  passIntervalsDays: [7],
  failIntervalDays: 2,
  failLimit: 3,
  dayStartHour: 6,
  notifyOnStart: true,
  lockOriginalDays: 2,
};

/** 졸업에 필요한 통과 횟수 */
export function passesToGraduate(config: ReviewConfig): number {
  return config.passIntervalsDays.length + 1;
}

/** 잘못된 값이 들어와도 규칙이 깨지지 않게 정리한다. */
export function normalizeConfig(raw: Partial<ReviewConfig> | undefined): ReviewConfig {
  const c = { ...DEFAULT_CONFIG, ...(raw ?? {}) };
  const int = (v: unknown, min: number, max: number, fallback: number) => {
    const n = Math.floor(Number(v));
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  };
  const intervals = Array.isArray(c.passIntervalsDays)
    ? c.passIntervalsDays.map((v) => int(v, 1, 3650, 7))
    : DEFAULT_CONFIG.passIntervalsDays;
  return {
    dailyLimit: int(c.dailyLimit, 1, 999, DEFAULT_CONFIG.dailyLimit),
    delayedStartDays: int(c.delayedStartDays, 1, 3650, DEFAULT_CONFIG.delayedStartDays),
    passIntervalsDays: intervals.length > 0 ? intervals : [...DEFAULT_CONFIG.passIntervalsDays],
    failIntervalDays: int(c.failIntervalDays, 1, 3650, DEFAULT_CONFIG.failIntervalDays),
    failLimit: int(c.failLimit, 1, 99, DEFAULT_CONFIG.failLimit),
    dayStartHour: int(c.dayStartHour, 0, 23, DEFAULT_CONFIG.dayStartHour),
    notifyOnStart: typeof c.notifyOnStart === "boolean" ? c.notifyOnStart : DEFAULT_CONFIG.notifyOnStart,
    lockOriginalDays: int(c.lockOriginalDays, 0, 3650, DEFAULT_CONFIG.lockOriginalDays),
  };
}
