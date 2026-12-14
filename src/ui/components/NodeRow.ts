import { Menu, setIcon } from "obsidian";
import type { DayPlan } from "../../core/queue";
import { timingOf } from "../../core/queue";
import type { ReviewNode } from "../../core/types";
import { confirmAndRemove, type ReviewHost } from "../host";
import { timingText } from "../labels";
import { HistoryModal } from "../modals/HistoryModal";
import { toggleRetestPopover } from "./RetestPopover";

/**
 * 목록의 노드 한 줄.
 * - 진행 중: 남은 시간 (+ 실패 횟수) · [시험 보기](오늘 볼 수 있을 때) · 삭제
 * - 검증: [기록 n개] [재시험] [삭제]
 * - 졸업: [재시험] [삭제]
 * 우클릭하면 노트 열기 / 기록 보기 / 삭제 메뉴.
 */
export function renderNodeRow(parent: HTMLElement, node: ReviewNode, plan: DayPlan, host: ReviewHost): void {
  const row = parent.createDiv({ cls: "rv-row", attr: { "data-id": node.id } });

  const title = row.createDiv({ cls: "rv-row-title" });
  title.createSpan({ text: node.title, cls: "rv-row-name", attr: { title: node.path } });
  if (node.missing) title.createSpan({ text: "노트 없음", cls: "rv-tag rv-tag-warn" });

  const actions = row.createDiv({ cls: "rv-row-actions" });
  const button = (text: string, cls = "") => actions.createEl("button", { text, cls: `rv-btn rv-btn-small ${cls}` });
  const remove = () => void confirmAndRemove(host, node);
  const history = () => new HistoryModal(host.app, node, host.nav).open();

  if (node.status === "active") {
    const t = timingOf(node, plan);
    const label = actions.createSpan({ cls: `rv-timing is-${t.kind}` });
    label.setText(timingText(t) + (node.failStreak > 0 ? ` · 실패 ${node.failStreak}` : ""));
    if (t.kind === "today") {
      button("시험 보기").onclick = () => void host.nav.openExam(node.id);
    }
    const del = actions.createEl("button", { cls: "rv-icon-btn", attr: { "aria-label": "삭제" } });
    setIcon(del, "trash-2");
    del.onclick = remove;
  } else {
    if (node.status === "verify") button(`기록 ${node.attempts.length}개`).onclick = history;
    const retest = button("재시험");
    retest.onclick = () =>
      toggleRetestPopover(row, retest, host.service.config.delayedStartDays, (timing) => {
        void host.service.restart(node.id, timing);
      });
    button("삭제", "rv-danger").onclick = remove;
  }

  row.addEventListener("contextmenu", (e) => {
    const menu = new Menu();
    menu.addItem((i) => i.setTitle("노트 열기").setIcon("file-text").onClick(() => void host.nav.openNote(node.path)));
    menu.addItem((i) => i.setTitle(`기록 보기 (${node.attempts.length})`).setIcon("history").onClick(history));
    menu.addSeparator();
    menu.addItem((i) => i.setTitle("복습에서 빼기").setIcon("trash-2").onClick(remove));
    menu.showAtMouseEvent(e);
  });
}
