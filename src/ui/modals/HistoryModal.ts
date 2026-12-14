import { Modal, type App } from "obsidian";
import type { ReviewNode } from "../../core/types";
import { attemptHeader } from "../labels";
import type { Navigator } from "../Navigator";

/** 지금까지 적은 설명을 사이클별로 전부 보여준다. 검증할 때 쓰는 화면. */
export class HistoryModal extends Modal {
  constructor(
    app: App,
    private readonly node: ReviewNode,
    private readonly nav: Navigator,
  ) {
    super(app);
  }

  onOpen(): void {
    this.modalEl.addClass("rv-history-modal");
    this.titleEl.setText(`${this.node.title} · 기록 ${this.node.attempts.length}개`);
    const c = this.contentEl;

    const top = c.createDiv({ cls: "rv-history-top" });
    top.createSpan({ text: "지난 설명을 원문과 비교해서 고쳐보세요.", cls: "rv-muted" });
    const open = top.createEl("button", { text: "원문 열기", cls: "rv-btn" });
    open.onclick = () => {
      this.close();
      void this.nav.openNote(this.node.path, true);
    };

    if (this.node.attempts.length === 0) {
      c.createDiv({ text: "아직 적은 설명이 없어요.", cls: "rv-muted rv-history-empty" });
      return;
    }

    const cycles = [...new Set(this.node.attempts.map((a) => a.cycle))].sort((a, b) => b - a);
    for (const cycle of cycles) {
      if (cycles.length > 1) c.createDiv({ text: `${cycle}회차`, cls: "rv-history-cycle" });
      for (const a of this.node.attempts.filter((x) => x.cycle === cycle)) {
        const card = c.createDiv({ cls: "rv-history-card" });
        card.createDiv({ text: attemptHeader(a), cls: `rv-history-head is-${a.verdict}` });
        card.createDiv({ text: a.answer || "(빈 설명)", cls: "rv-answer-view rv-history-answer" });
      }
    }
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
