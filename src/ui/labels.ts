import { passesToGraduate, type ReviewConfig } from "../core/config";
import { addDays, shortDay } from "../core/day";
import type { Timing } from "../core/queue";
import type { Outcome } from "../core/rules";
import type { DayKey, ReviewNode } from "../core/types";

/** 화면에 나오는 문구는 여기 모은다. 말투를 바꾸고 싶으면 이 파일만 고치면 된다. */

/** 목록 섹션(폴더) 키: "pass0", "pass1", ..., "verify", "graduated" */
export type SectionKey = string;

export function sectionKeys(config: ReviewConfig): SectionKey[] {
  const keys: SectionKey[] = [];
  for (let i = 0; i < passesToGraduate(config); i++) keys.push(`pass${i}`);
  keys.push("verify", "graduated");
  return keys;
}

export function sectionOf(node: ReviewNode, config: ReviewConfig): SectionKey {
  if (node.status !== "active") return node.status;
  // 설정을 바꿔 단계 수가 줄어든 경우 마지막 단계에 넣는다
  return `pass${Math.min(node.passCount, passesToGraduate(config) - 1)}`;
}

export function sectionTitle(key: SectionKey): string {
  if (key === "verify") return "검증";
  if (key === "graduated") return "졸업";
  return `${key.slice(4)}번 통과`;
}

export function timingText(t: Timing): string {
  switch (t.kind) {
    case "today":
      return t.overdueDays > 0 ? `오늘 · ${t.overdueDays}일 밀림` : "오늘";
    case "waiting":
      return "대기 · 오늘 한도 초과";
    case "in":
      return `${t.days}일 남음`;
    case "none":
      return "";
  }
}

export function outcomeButtonText(o: Outcome | null, fallback: string): string {
  if (!o) return fallback;
  switch (o.kind) {
    case "next":
      return `통과 · ${o.inDays}일 뒤`;
    case "graduate":
      return "통과 · 졸업";
    case "retry":
      return `불합격 · ${o.inDays}일 뒤`;
    case "verify":
      return "불합격 · 검증으로";
  }
}

export function outcomeResultText(o: Outcome, today: DayKey): string {
  switch (o.kind) {
    case "next":
      return `통과했어요. ${shortDay(addDays(today, o.inDays))}에 다시 봐요.`;
    case "graduate":
      return "통과해서 졸업했어요.";
    case "retry":
      return `불합격이에요. ${shortDay(addDays(today, o.inDays))}에 다시 봐요.`;
    case "verify":
      return "연속으로 실패해서 검증으로 옮겼어요. 지난 설명을 보고 고친 뒤 재시험을 눌러주세요.";
  }
}

export function examStageText(node: ReviewNode): string {
  const parts = [`${node.passCount}번 통과`];
  parts.push(node.failStreak > 0 ? `재시험 · 실패 ${node.failStreak}` : node.attempts.length === 0 ? "첫 시험" : "시험");
  if (node.cycle > 1) parts.push(`${node.cycle}회차`);
  return parts.join(" · ");
}

export function firstDueText(dueDay: DayKey | null, today: DayKey): string {
  if (!dueDay) return "";
  return dueDay <= today ? "오늘 시험" : `${shortDay(dueDay)} 첫 시험`;
}

export function attemptHeader(a: { day: DayKey; passCount: number; verdict: "pass" | "fail" }): string {
  return `${shortDay(a.day)} · ${a.passCount}번 통과 단계 · ${a.verdict === "pass" ? "통과" : "불합격"}`;
}
