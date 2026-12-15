import { normalizeConfig, type ReviewConfig } from "../core/config";
import { toDayKey } from "../core/day";
import { planDay, type DayPlan } from "../core/queue";
import { applyVerdict, createNode, isDue, isOriginalLocked, previewOutcome, restartNode, type Outcome, type RuleContext } from "../core/rules";
import type { DayKey, ReviewNode, StartTiming, Verdict } from "../core/types";
import type { ReviewStore } from "../data/ReviewStore";

export const newId = (): string =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export type ExamBlock = "ok" | "unknown" | "not-active" | "not-due" | "limit";

/**
 * 화면이 부르는 유일한 창구.
 * 화면 → ReviewService → (core 규칙 계산 + ReviewStore 저장)
 * 새 기능을 붙일 때도 화면에서 store를 직접 고치지 말고 여기에 메서드를 추가할 것.
 */
export class ReviewService {
  constructor(
    readonly store: ReviewStore,
    private readonly clock: () => number = Date.now,
  ) {}

  // ---------- 시간 ----------
  now(): number {
    return this.clock();
  }
  today(): DayKey {
    return toDayKey(this.now(), this.store.config.dayStartHour);
  }
  private ctx(): RuleContext {
    return { config: this.store.config, today: this.today(), now: this.now() };
  }

  // ---------- 조회 ----------
  get config(): ReviewConfig {
    return this.store.config;
  }
  nodes(): ReviewNode[] {
    return this.store.allNodes();
  }
  getNode(id: string): ReviewNode | undefined {
    return this.store.getNode(id);
  }
  isRegistered(path: string): boolean {
    return !!this.store.findByPath(path);
  }
  plan(): DayPlan {
    return planDay(this.nodes(), this.today(), this.config);
  }
  preview(id: string, verdict: Verdict): Outcome | null {
    const node = this.getNode(id);
    return node && node.status === "active" ? previewOutcome(node, verdict, this.config) : null;
  }

  /** 이 노트의 원문이 잠겨 있는지 (시험이 가까운 노드) */
  isNoteLocked(path: string): boolean {
    const node = this.store.findByPath(path);
    return !!node && isOriginalLocked(node, this.today(), this.config);
  }

  /** 지금 이 노드 시험을 볼 수 있는지 */
  examBlock(id: string): ExamBlock {
    const node = this.getNode(id);
    if (!node) return "unknown";
    if (node.status !== "active") return "not-active";
    if (!isDue(node, this.today())) return "not-due";
    return this.plan().available.some((n) => n.id === id) ? "ok" : "limit";
  }

  // ---------- 등록 / 삭제 ----------
  async register(path: string, title: string, timing: StartTiming): Promise<"added" | "exists"> {
    const r = await this.registerMany([{ path, title }], timing);
    return r.added > 0 ? "added" : "exists";
  }

  async registerMany(files: { path: string; title: string }[], timing: StartTiming) {
    const ctx = this.ctx();
    const fresh = files
      .filter((f) => !this.isRegistered(f.path))
      .map((f) => createNode({ id: newId(), path: f.path, title: f.title, timing }, ctx));
    await this.store.putNodes(fresh);
    return { added: fresh.length, skipped: files.length - fresh.length };
  }

  async remove(id: string): Promise<void> {
    await this.store.removeNode(id);
  }

  // ---------- 시험 ----------
  async judge(id: string, verdict: Verdict, answer: string): Promise<{ node: ReviewNode; outcome: Outcome }> {
    const node = this.getNode(id);
    if (!node) throw new Error("노드를 찾을 수 없어요");
    const outcome = previewOutcome(node, verdict, this.config);
    const next = applyVerdict(node, verdict, answer, newId(), this.ctx());
    await this.store.putNodes([next]);
    return { node: next, outcome };
  }

  async restart(id: string, timing: StartTiming): Promise<void> {
    const node = this.getNode(id);
    if (!node) return;
    await this.store.putNodes([restartNode(node, timing, this.ctx())]);
  }

  /** 적는 중인 설명 자동 저장. 목록은 다시 그리지 않는다. */
  async saveDraft(id: string, draft: string): Promise<void> {
    const node = this.getNode(id);
    if (!node || node.draft === draft) return;
    await this.store.putNodes([{ ...node, draft }], false);
  }

  // ---------- 노트 동기화 ----------
  async onFileRenamed(oldPath: string, newPath: string, newTitle: string): Promise<void> {
    const node = this.store.findByPath(oldPath);
    if (node) await this.store.putNodes([{ ...node, path: newPath, title: newTitle, missing: false }]);
  }

  async onFolderRenamed(oldPrefix: string, newPrefix: string): Promise<void> {
    const changed = this.nodes()
      .filter((n) => n.path.startsWith(oldPrefix + "/"))
      .map((n) => ({ ...n, path: newPrefix + n.path.slice(oldPrefix.length) }));
    await this.store.putNodes(changed);
  }

  /** exists(path)로 실제 노트가 있는지 확인해 missing 표시를 맞춘다 */
  async reconcile(exists: (path: string) => { title: string } | null): Promise<void> {
    const changed: ReviewNode[] = [];
    for (const n of this.nodes()) {
      const file = exists(n.path);
      const missing = !file;
      const title = file?.title ?? n.title;
      if (missing !== n.missing || title !== n.title) changed.push({ ...n, missing, title });
    }
    await this.store.putNodes(changed);
  }

  // ---------- 규칙 문장 ----------
  get rules() {
    return this.store.rules;
  }
  async addRule(text: string): Promise<void> {
    const t = text.trim();
    if (t) await this.store.setRules([...this.store.rules, { id: newId(), text: t }]);
  }
  async updateRule(id: string, text: string): Promise<void> {
    const t = text.trim();
    if (!t) return;
    await this.store.setRules(this.store.rules.map((r) => (r.id === id ? { ...r, text: t } : r)));
  }
  async removeRule(id: string): Promise<void> {
    await this.store.setRules(this.store.rules.filter((r) => r.id !== id));
  }

  // ---------- 설정 ----------
  async updateConfig(patch: Partial<ReviewConfig>): Promise<void> {
    await this.store.setConfig(normalizeConfig({ ...this.config, ...patch }));
  }
}
