/**
 * 복습 도메인의 기본 타입.
 * 이 폴더(core)는 옵시디언을 전혀 모른다. 화면을 웹으로 옮겨도 그대로 쓸 수 있게 유지할 것.
 */

/** 하루를 나타내는 키. "YYYY-MM-DD". 하루가 바뀌는 시각은 설정(dayStartHour)을 따른다. */
export type DayKey = string;

/**
 * 노드의 큰 상태.
 * - active: 시험을 보는 중 (몇 번 통과했는지는 passCount)
 * - verify: 한 단계에서 연속 실패가 한도에 닿음. 스스로 고친 뒤 재시험/삭제
 * - graduated: 졸업
 */
export type NodeStatus = "active" | "verify" | "graduated";

/** 등록하거나 재시험으로 되돌릴 때 첫 시험 시점 */
export type StartTiming = "now" | "delayed";

export type Verdict = "pass" | "fail";

/** 시험 한 번의 기록. 적은 설명은 지우지 않고 계속 쌓는다. */
export interface Attempt {
  id: string;
  /** 시험 본 날 */
  day: DayKey;
  /** 시험 본 시각 (epoch ms) */
  at: number;
  /** 시험 볼 때 몇 번 통과한 상태였는지 */
  passCount: number;
  /** 몇 번째 사이클이었는지 (재시험으로 되돌릴 때마다 +1) */
  cycle: number;
  answer: string;
  verdict: Verdict;
}

/** 노트 하나 = 노드 하나 */
export interface ReviewNode {
  id: string;
  /** 노트 경로. 노트 이름이 바뀌면 함께 바뀐다. */
  path: string;
  /** 표시용 제목 캐시 (노트가 사라졌을 때도 이름을 보여주기 위함) */
  title: string;
  status: NodeStatus;
  /** 지금 단계에서 통과한 횟수 */
  passCount: number;
  /** 지금 단계에서 연속 실패 횟수. 통과하면 0 */
  failStreak: number;
  /** 다음 시험 날. verify/graduated 이면 null */
  dueDay: DayKey | null;
  /** 1부터 시작. 검증·졸업에서 재시험으로 돌아올 때마다 +1 */
  cycle: number;
  createdAt: number;
  updatedAt: number;
  attempts: Attempt[];
  /** 적다가 만 설명 (자동 저장) */
  draft: string;
  /** 원본 노트가 지워졌는지 */
  missing: boolean;
}

/** 통과 기준 규칙 문장 */
export interface Rule {
  id: string;
  text: string;
}
