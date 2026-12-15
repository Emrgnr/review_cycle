import { debounce, ItemView, setIcon, type ViewStateResult, type WorkspaceLeaf } from "obsidian";
import type { Outcome } from "../core/rules";
import type { ReviewNode, Verdict } from "../core/types";
import type { ReviewHost } from "./host";
import { examStageText, outcomeButtonText, outcomeResultText } from "./labels";
import { ICON, VIEW_EXAM } from "./Navigator";

type Phase = "write" | "judge" | "done";

interface ExamState {
  nodeId?: string;
}

/**
 * 시험 화면 (가운데 탭).
 * 1. 적기: 제목과 통과 기준만 보고 설명을 적는다. 지난 설명은 보이지 않는다. 자동 저장.
 * 2. 판정: 적은 설명 전체를 읽고 스스로 통과/불합격. 원문 열기 가능.
 * 3. 결과: 다음 시험 날짜 안내, [다음 시험] [목록으로]
 */
export class ExamView extends ItemView {
  private nodeId: string | null = null;
  private phase: Phase = "write";
  private answer = "";
  private result: { outcome: Outcome; title: string } | null = null;
  /** 판정한 날 (결과 문구의 날짜 계산용) */
  private resultDay = "";
  private readonly saveDraft = debounce(() => this.flushDraft(), 600, true);

  constructor(
    leaf: WorkspaceLeaf,
    private readonly host: ReviewHost,
  ) {
    super(leaf);
  }

  getViewType(): string {
    return VIEW_EXAM;
  }
  getIcon(): string {
    return ICON;
  }
  getDisplayText(): string {
    const node = this.node();
    return node ? `시험 · ${node.title}` : "복습 시험";
  }

  getState(): Record<string, unknown> {
    return { nodeId: this.nodeId ?? undefined };
  }

  async setState(state: unknown, result: ViewStateResult): Promise<void> {
    const s = (state ?? {}) as ExamState;
    if (s.nodeId && (s.nodeId !== this.nodeId || this.phase === "done")) {
      await this.flushDraft();
      this.nodeId = s.nodeId;
      this.phase = "write";
      this.result = null;
      this.answer = this.node()?.draft ?? "";
    }
    await super.setState(state, result);
    this.render();
  }

  async onOpen(): Promise<void> {
    this.render();
  }

  async onClose(): Promise<void> {
    await this.flushDraft();
  }

  private node(): ReviewNode | undefined {
    return this.nodeId ? this.host.service.getNode(this.nodeId) : undefined;
  }

  private async flushDraft(): Promise<void> {
    if (this.nodeId && this.phase !== "done" && this.node()?.status === "active") {
      await this.host.service.saveDraft(this.nodeId, this.answer);
    }
  }

  // ---------- 그리기 ----------
  private render(): void {
    const root = this.contentEl;
    root.empty();
    root.addClass("rv-exam-wrap");
    const page = root.createDiv({ cls: "rv-exam" });

    const node = this.node();
    const bar = page.createDiv({ cls: "rv-exam-bar" });
    const back = bar.createEl("button", { cls: "rv-btn rv-btn-ghost" });
    setIcon(back.createSpan({ cls: "rv-btn-icon" }), "arrow-left");
    back.createSpan({ text: "목록" });
    back.onclick = () => void this.backToList();

    if (this.phase === "done" && this.result) {
      this.renderDone(page, this.result);
      return;
    }
    if (!node) {
      this.renderBlocked(page, "이 노드는 복습 목록에 없어요.");
      return;
    }
    bar.createSpan({ text: examStageText(node), cls: "rv-muted" });

    const block = this.host.service.examBlock(node.id);
    if (block !== "ok") {
      const why = {
        unknown: "이 노드는 복습 목록에 없어요.",
        "not-active": "지금은 시험 단계가 아니에요. 목록에서 재시험을 눌러주세요.",
        "not-due": "아직 시험 날이 아니에요.",
        limit: `오늘 볼 수 있는 시험(${this.host.service.config.dailyLimit}개)을 다 봤어요. 내일 다시 열려요.`,
      }[block];
      page.createDiv({ text: node.title, cls: "rv-exam-title" });
      this.renderBlocked(page, why);
      return;
    }

    page.createDiv({ text: node.title, cls: "rv-exam-title" });
    this.renderRules(page);
    if (this.phase === "write") this.renderWrite(page);
    else this.renderJudge(page, node);
  }

  private renderRules(page: HTMLElement): void {
    const rules = this.host.service.rules;
    if (rules.length === 0) return;
    const box = page.createDiv({ cls: "rv-exam-rules" });
    box.createSpan({ text: "통과 기준", cls: "rv-exam-rules-label" });
    const ol = box.createEl("ol");
    for (const r of rules) ol.createEl("li", { text: r.text });
  }

  private renderWrite(page: HTMLElement): void {
    const ta = page.createEl("textarea", {
      cls: "rv-answer",
      attr: {
        placeholder: "제목만 보고 아는 대로 설명해 보세요",
        "aria-label": "설명",
        spellcheck: "false",
        autocorrect: "off",
        autocapitalize: "off",
      },
    });
    ta.spellcheck = false;
    ta.value = this.answer;
    const err = page.createDiv({ cls: "rv-error" });
    const foot = page.createDiv({ cls: "rv-exam-foot" });
    const status = foot.createSpan({ text: this.answer ? "자동 저장됨" : "", cls: "rv-muted" });
    const right = foot.createDiv({ cls: "rv-exam-foot-right" });
    right.createSpan({ text: "Ctrl + Enter", cls: "rv-hint" });
    const submit = right.createEl("button", { text: "제출", cls: "rv-btn mod-cta" });

    const grow = () => {
      ta.style.height = "auto";
      ta.style.height = `${Math.max(ta.scrollHeight + 2, 240)}px`;
    };
    ta.oninput = () => {
      this.answer = ta.value;
      err.setText("");
      status.setText("저장 중…");
      this.saveDraft();
      window.setTimeout(() => status.setText("자동 저장됨"), 700);
      grow();
    };
    const doSubmit = async () => {
      if (!ta.value.trim()) {
        err.setText("설명을 먼저 적어주세요.");
        ta.focus();
        return;
      }
      this.answer = ta.value;
      await this.flushDraft();
      this.phase = "judge";
      this.render();
    };
    submit.onclick = () => void doSubmit();
    ta.onkeydown = (e) => {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        void doSubmit();
      }
    };
    window.requestAnimationFrame(() => {
      grow();
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    });
  }

  private renderJudge(page: HTMLElement, node: ReviewNode): void {
    page.createDiv({ text: this.answer, cls: "rv-answer-view" });
    page.createDiv({ text: "이 설명을 읽고 전체 내용이 떠오르나요?", cls: "rv-exam-question" });

    const foot = page.createDiv({ cls: "rv-exam-foot" });
    const left = foot.createDiv({ cls: "rv-exam-foot-left" });
    const open = left.createEl("button", { cls: "rv-btn" });
    setIcon(open.createSpan({ cls: "rv-btn-icon" }), "external-link");
    open.createSpan({ text: "원문 열기" });
    open.onclick = () => void this.host.nav.openNote(node.path, true);
    left.createEl("button", { text: "설명 고치기", cls: "rv-btn rv-btn-ghost" }).onclick = () => {
      this.phase = "write";
      this.render();
    };

    const right = foot.createDiv({ cls: "rv-exam-foot-right" });
    const svc = this.host.service;
    const fail = right.createEl("button", { text: outcomeButtonText(svc.preview(node.id, "fail"), "불합격"), cls: "rv-btn rv-verdict-fail" });
    const pass = right.createEl("button", { text: outcomeButtonText(svc.preview(node.id, "pass"), "통과"), cls: "rv-btn rv-verdict-pass" });
    fail.onclick = () => void this.decide("fail");
    pass.onclick = () => void this.decide("pass");
  }

  private async decide(verdict: Verdict): Promise<void> {
    const node = this.node();
    if (!node) return;
    const today = this.host.service.today();
    const { outcome } = await this.host.service.judge(node.id, verdict, this.answer);
    this.result = { outcome, title: node.title };
    this.phase = "done";
    this.answer = "";
    this.resultDay = today;
    this.render();
  }

  private renderDone(page: HTMLElement, r: { outcome: Outcome; title: string }): void {
    page.createDiv({ text: r.title, cls: "rv-exam-title" });
    const card = page.createDiv({ cls: `rv-result is-${r.outcome.kind}` });
    card.setText(outcomeResultText(r.outcome, this.resultDay || this.host.service.today()));

    const plan = this.host.service.plan();
    const foot = page.createDiv({ cls: "rv-exam-foot" });
    foot.createSpan({ text: `오늘 ${plan.doneToday} / ${plan.limit}`, cls: "rv-muted" });
    const right = foot.createDiv({ cls: "rv-exam-foot-right" });
    right.createEl("button", { text: "목록으로", cls: "rv-btn" }).onclick = () => void this.backToList();
    const next = plan.available[0];
    if (next) {
      right.createEl("button", { text: `다음 시험 (${plan.available.length}개 남음)`, cls: "rv-btn mod-cta" }).onclick = () =>
        void this.host.nav.openExam(next.id);
    }
  }

  private renderBlocked(page: HTMLElement, message: string): void {
    page.createDiv({ text: message, cls: "rv-blocked" });
  }

  private async backToList(): Promise<void> {
    await this.flushDraft();
    await this.host.nav.closeExam(this.leaf);
  }
}
