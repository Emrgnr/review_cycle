import { passesToGraduate, type ReviewConfig } from "./config";
import { addDays, diffDays } from "./day";
import type { Attempt, DayKey, ReviewNode, StartTiming, Verdict } from "./types";

/**
 * 복습 규칙(상태 전이)은 전부 이 파일에 있다.
 * 모든 함수는 순수 함수: 노드를 받아 새 노드를 돌려주고, 저장이나 화면은 신경 쓰지 않는다.
 *
 *   등록 ─(바로/3일 뒤)→ [0번 통과]
 *   통과 → 실패 횟수 0, 다음 단계, passIntervalsDays 만큼 뒤 (마지막 단계 통과면 졸업)
 *   실패 → 실패 횟수 +1, failIntervalDays 뒤 재시험 (연속 failLimit 번이면 검증)
 *   검증/졸업 ─재시험(바로/3일 뒤)→ [0번 통과], 사이클 +1, 기록은 유지
 */

export interface RuleContext {
  config: ReviewConfig;
  today: DayKey;
  now: number;
}

/** 판정 결과를 미리 계산한 것. 버튼 문구("통과 · 7일 뒤")와 실제 전이가 항상 같도록 둘 다 이걸 쓴다. */
export type Outcome =
  | { kind: "next"; passCount: number; inDays: number }
  | { kind: "graduate" }
  | { kind: "retry"; inDays: number; failStreak: number }
  | { kind: "verify" };

export function firstDueDay(timing: StartTiming, ctx: RuleContext): DayKey {
  return timing === "now" ? ctx.today : addDays(ctx.today, ctx.config.delayedStartDays);
}

export function createNode(
  params: { id: string; path: string; title: string; timing: StartTiming },
  ctx: RuleContext,
): ReviewNode {
  return {
    id: params.id,
    path: params.path,
    title: params.title,
    status: "active",
    passCount: 0,
    failStreak: 0,
    dueDay: firstDueDay(params.timing, ctx),
    cycle: 1,
    createdAt: ctx.now,
    updatedAt: ctx.now,
    attempts: [],
    draft: "",
    missing: false,
  };
}

export function previewOutcome(node: ReviewNode, verdict: Verdict, config: ReviewConfig): Outcome {
  if (verdict === "pass") {
    const nextPass = node.passCount + 1;
    if (nextPass >= passesToGraduate(config)) return { kind: "graduate" };
    const interval = config.passIntervalsDays[node.passCount] ?? config.passIntervalsDays[config.passIntervalsDays.length - 1];
    return { kind: "next", passCount: nextPass, inDays: interval };
  }
  const streak = node.failStreak + 1;
  if (streak >= config.failLimit) return { kind: "verify" };
  return { kind: "retry", inDays: config.failIntervalDays, failStreak: streak };
}

/** 시험을 볼 수 있는 상태인지 (하루 한도는 queue.ts에서 따로 본다) */
export function isDue(node: ReviewNode, today: DayKey): boolean {
  return node.status === "active" && node.dueDay !== null && node.dueDay <= today;
}

/**
 * 원문 노트를 잠글지. 시험까지 lockOriginalDays 일 이하로 남았으면(지난 것 포함) 잠근다.
 * 제목만 보고 떠올리는 연습이 되도록, 시험 직전에 원문을 미리 보지 못하게 하려는 것.
 */
export function isOriginalLocked(node: ReviewNode, today: DayKey, config: ReviewConfig): boolean {
  if (node.status !== "active" || node.dueDay === null) return false;
  return diffDays(today, node.dueDay) <= config.lockOriginalDays;
}

export function applyVerdict(
  node: ReviewNode,
  verdict: Verdict,
  answer: string,
  attemptId: string,
  ctx: RuleContext,
): ReviewNode {
  if (node.status !== "active") {
    throw new Error(`시험 중이 아닌 노드에는 판정을 내릴 수 없어요: ${node.status}`);
  }
  const attempt: Attempt = {
    id: attemptId,
    day: ctx.today,
    at: ctx.now,
    passCount: node.passCount,
    cycle: node.cycle,
    answer,
    verdict,
  };
  const base: ReviewNode = {
    ...node,
    attempts: [...node.attempts, attempt],
    draft: "",
    updatedAt: ctx.now,
  };

  const outcome = previewOutcome(node, verdict, ctx.config);
  switch (outcome.kind) {
    case "next":
      return { ...base, passCount: outcome.passCount, failStreak: 0, dueDay: addDays(ctx.today, outcome.inDays) };
    case "graduate":
      return { ...base, status: "graduated", passCount: node.passCount + 1, failStreak: 0, dueDay: null };
    case "retry":
      return { ...base, failStreak: outcome.failStreak, dueDay: addDays(ctx.today, outcome.inDays) };
    case "verify":
      return { ...base, status: "verify", failStreak: node.failStreak + 1, dueDay: null };
  }
}

/** 검증·졸업(또는 진행 중) 노드를 처음 사이클로 되돌린다. 적어둔 기록은 그대로 둔다. */
export function restartNode(node: ReviewNode, timing: StartTiming, ctx: RuleContext): ReviewNode {
  return {
    ...node,
    status: "active",
    passCount: 0,
    failStreak: 0,
    dueDay: firstDueDay(timing, ctx),
    cycle: node.cycle + 1,
    draft: "",
    updatedAt: ctx.now,
  };
}
