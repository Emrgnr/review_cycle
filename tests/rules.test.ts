import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_CONFIG, normalizeConfig, type ReviewConfig } from "../src/core/config";
import { addDays, diffDays, toDayKey } from "../src/core/day";
import { applyVerdict, createNode, isOriginalLocked, previewOutcome, restartNode, type RuleContext } from "../src/core/rules";
import { planDay, timingOf } from "../src/core/queue";
import type { ReviewNode, Verdict } from "../src/core/types";

const config: ReviewConfig = { ...DEFAULT_CONFIG };
const ctxOn = (today: string, now = 0): RuleContext => ({ config, today, now });

let seq = 0;
const judge = (node: ReviewNode, v: Verdict, today: string) =>
  applyVerdict(node, v, `answer ${seq}`, `a${seq++}`, ctxOn(today));

test("날짜: 오전 6시 전은 전날", () => {
  const at = (h: number) => new Date(2026, 11, 15, h, 30).getTime();
  assert.equal(toDayKey(at(5), 6), "2026-12-14");
  assert.equal(toDayKey(at(6), 6), "2026-12-15");
  assert.equal(addDays("2026-12-30", 3), "2027-01-02");
  assert.equal(diffDays("2026-12-15", "2026-12-22"), 7);
});

test("등록: 바로는 오늘, 3일 뒤는 3일 뒤", () => {
  const a = createNode({ id: "1", path: "a.md", title: "a", timing: "now" }, ctxOn("2026-12-15"));
  const b = createNode({ id: "2", path: "b.md", title: "b", timing: "delayed" }, ctxOn("2026-12-15"));
  assert.equal(a.dueDay, "2026-12-15");
  assert.equal(b.dueDay, "2026-12-18");
});

test("통과 두 번이면 졸업, 간격은 실제로 본 날 기준 7일", () => {
  let n = createNode({ id: "1", path: "a.md", title: "a", timing: "now" }, ctxOn("2026-12-15"));
  n = judge(n, "pass", "2026-12-16"); // 하루 늦게 봄
  assert.equal(n.passCount, 1);
  assert.equal(n.dueDay, "2026-12-23");
  n = judge(n, "pass", "2026-12-23");
  assert.equal(n.status, "graduated");
  assert.equal(n.dueDay, null);
  assert.equal(n.attempts.length, 2);
});

test("실패하면 2일 뒤, 통과하면 실패 횟수 초기화", () => {
  let n = createNode({ id: "1", path: "a.md", title: "a", timing: "now" }, ctxOn("2026-12-15"));
  n = judge(n, "fail", "2026-12-15");
  assert.equal(n.failStreak, 1);
  assert.equal(n.dueDay, "2026-12-17");
  n = judge(n, "fail", "2026-12-17");
  n = judge(n, "pass", "2026-12-19");
  assert.equal(n.failStreak, 0);
  assert.equal(n.passCount, 1);
  assert.equal(n.dueDay, "2026-12-26");
});

test("0번에서 2번 실패 후 통과, 1번에서 2번 실패 후 통과 → 검증 아니고 졸업", () => {
  let n = createNode({ id: "1", path: "a.md", title: "a", timing: "now" }, ctxOn("2026-12-15"));
  n = judge(n, "fail", "2026-12-15");
  n = judge(n, "fail", "2026-12-17");
  n = judge(n, "pass", "2026-12-19");
  n = judge(n, "fail", "2026-12-26");
  n = judge(n, "fail", "2026-12-28");
  assert.equal(n.status, "active");
  n = judge(n, "pass", "2026-12-30");
  assert.equal(n.status, "graduated");
});

test("한 단계에서 3번 연속 실패하면 검증, 재시험하면 0번부터 다시", () => {
  let n = createNode({ id: "1", path: "a.md", title: "a", timing: "now" }, ctxOn("2026-12-15"));
  n = judge(n, "pass", "2026-12-15");
  n = judge(n, "fail", "2026-12-22");
  n = judge(n, "fail", "2026-12-24");
  assert.deepEqual(previewOutcome(n, "fail", config), { kind: "verify" });
  n = judge(n, "fail", "2026-12-26");
  assert.equal(n.status, "verify");
  assert.equal(n.dueDay, null);

  const r = restartNode(n, "delayed", ctxOn("2026-12-27"));
  assert.equal(r.status, "active");
  assert.equal(r.passCount, 0);
  assert.equal(r.failStreak, 0);
  assert.equal(r.cycle, 2);
  assert.equal(r.dueDay, "2026-12-30");
  assert.equal(r.attempts.length, 4, "기록은 남는다");
});

test("통과 간격을 [7, 14]로 바꾸면 3번 통과로 졸업", () => {
  const c = normalizeConfig({ passIntervalsDays: [7, 14] });
  let n = createNode({ id: "1", path: "a.md", title: "a", timing: "now" }, { config: c, today: "2026-12-15", now: 0 });
  const j = (v: Verdict, d: string) => applyVerdict(n, v, "", `x${seq++}`, { config: c, today: d, now: 0 });
  n = j("pass", "2026-12-15");
  n = j("pass", "2026-12-22");
  assert.equal(n.dueDay, "2027-01-05");
  n = j("pass", "2027-01-05");
  assert.equal(n.status, "graduated");
});

test("하루 한도: 오늘 본 것 포함 최대 5개, 진행 중인 것 먼저", () => {
  const today = "2026-12-15";
  const nodes: ReviewNode[] = [];
  for (let i = 0; i < 7; i++) {
    nodes.push(createNode({ id: `n${i}`, path: `${i}.md`, title: `${i}`, timing: "now" }, ctxOn(today, i)));
  }
  // 진행 중인 재시험 하나 (가장 늦게 등록했지만 먼저 나와야 함)
  const retry = { ...createNode({ id: "r", path: "r.md", title: "r", timing: "now" }, ctxOn(today, 99)), failStreak: 1 };
  nodes.push(retry);

  let plan = planDay(nodes, today, config);
  assert.equal(plan.available.length, 5);
  assert.equal(plan.available[0].id, "r");
  assert.equal(plan.waiting.length, 3);
  assert.equal(timingOf(plan.waiting[0], plan).kind, "waiting");

  // 두 개를 보고 나면 남은 자리는 3개
  nodes[0] = judge(nodes[0], "pass", today);
  nodes[1] = judge(nodes[1], "fail", today);
  plan = planDay(nodes, today, config);
  assert.equal(plan.doneToday, 2);
  assert.equal(plan.available.length, 3);
});

test("설정값 정리: 이상한 값은 기본값/범위로", () => {
  const c = normalizeConfig({ dailyLimit: -3, dayStartHour: 40, passIntervalsDays: [] } as Partial<ReviewConfig>);
  assert.equal(c.dailyLimit, 1);
  assert.equal(c.dayStartHour, 23);
  assert.deepEqual(c.passIntervalsDays, [7]);
});

test("원문 잠금: 시험까지 2일 이하(밀린 것 포함)면 잠기고, 3일 이상이면 열림", () => {
  const n = createNode({ id: "1", path: "a.md", title: "a", timing: "delayed" }, ctxOn("2026-12-15")); // 12-18 시험
  assert.equal(isOriginalLocked(n, "2026-12-15", config), false); // 3일 남음
  assert.equal(isOriginalLocked(n, "2026-12-16", config), true); // 2일 남음
  assert.equal(isOriginalLocked(n, "2026-12-18", config), true); // 당일
  assert.equal(isOriginalLocked(n, "2026-12-20", config), true); // 밀림
  assert.equal(isOriginalLocked({ ...n, status: "graduated", dueDay: null }, "2026-12-18", config), false);
  assert.equal(normalizeConfig({}).lockOriginalDays, 2);
});
