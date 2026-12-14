import type { ReviewConfig } from "./config";
import { diffDays } from "./day";
import { isDue } from "./rules";
import type { DayKey, ReviewNode } from "./types";

/**
 * 하루 한도 계산.
 * 오늘 이미 본 시험 수를 빼고 남은 자리만큼, 우선순위 순서로 "오늘 시험"을 고른다.
 * 자리가 없는 노드는 날짜를 바꾸지 않고 "대기"로 두었다가 다음 날 다시 계산된다.
 */

export interface DayPlan {
  today: DayKey;
  limit: number;
  /** 오늘 이미 판정까지 끝낸 시험 수 */
  doneToday: number;
  /** 오늘 볼 수 있는 노드 (우선순위 순) */
  available: ReviewNode[];
  /** 날짜는 됐지만 한도 때문에 밀린 노드 */
  waiting: ReviewNode[];
}

/**
 * 우선순위. 앞쪽일수록 먼저.
 * 1) 이미 진행 중인 것 (통과했거나 실패한 적 있는 것) → 예정된 시험·재시험
 * 2) 그다음 새로 등록한 것 (예전 글 "바로 시험" 포함)
 * 같은 묶음 안에서는 더 오래 밀린 것, 먼저 등록한 것 순서.
 */
export function comparePriority(a: ReviewNode, b: ReviewNode): number {
  const tier = (n: ReviewNode) => (n.passCount > 0 || n.failStreak > 0 ? 0 : 1);
  return (
    tier(a) - tier(b) ||
    (a.dueDay ?? "").localeCompare(b.dueDay ?? "") ||
    a.createdAt - b.createdAt
  );
}

export function countDoneOn(nodes: ReviewNode[], day: DayKey): number {
  let n = 0;
  for (const node of nodes) for (const a of node.attempts) if (a.day === day) n++;
  return n;
}

export function planDay(nodes: ReviewNode[], today: DayKey, config: ReviewConfig): DayPlan {
  const doneToday = countDoneOn(nodes, today);
  const slots = Math.max(0, config.dailyLimit - doneToday);
  const due = nodes.filter((n) => isDue(n, today)).sort(comparePriority);
  return {
    today,
    limit: config.dailyLimit,
    doneToday,
    available: due.slice(0, slots),
    waiting: due.slice(slots),
  };
}

/** 노드 옆에 붙는 남은 시간 표시용 */
export type Timing =
  | { kind: "today"; overdueDays: number }
  | { kind: "waiting"; overdueDays: number }
  | { kind: "in"; days: number }
  | { kind: "none" };

export function timingOf(node: ReviewNode, plan: DayPlan): Timing {
  if (node.status !== "active" || !node.dueDay) return { kind: "none" };
  const days = diffDays(plan.today, node.dueDay);
  if (days > 0) return { kind: "in", days };
  const overdueDays = -days;
  if (plan.available.some((n) => n.id === node.id)) return { kind: "today", overdueDays };
  return { kind: "waiting", overdueDays };
}
