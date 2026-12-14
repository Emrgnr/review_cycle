import { setIcon } from "obsidian";
import type { StartTiming } from "../../core/types";

/**
 * [재시험]을 누른 노드 바로 아래에만 뜨는 작은 가로 팝업.
 * 한 번에 하나만 열린다. 바깥을 누르거나 Esc 를 누르면 닫힌다.
 */
interface Open {
  owner: HTMLElement;
  close: () => void;
}
let current: Open | null = null;

export function closeRetestPopover(): void {
  current?.close();
  current = null;
}

export function toggleRetestPopover(
  owner: HTMLElement,
  trigger: HTMLElement,
  delayedDays: number,
  onPick: (timing: StartTiming) => void,
): void {
  if (current?.owner === owner) {
    closeRetestPopover();
    return;
  }
  closeRetestPopover();

  const el = owner.createDiv({ cls: "rv-pop", attr: { role: "dialog", "aria-label": "재시험 시점" } });
  const pick = (timing: StartTiming) => {
    closeRetestPopover();
    onPick(timing);
  };
  el.createEl("button", { text: "바로", cls: "rv-pop-btn" }).onclick = () => pick("now");
  el.createEl("button", { text: `${delayedDays}일 뒤`, cls: "rv-pop-btn" }).onclick = () => pick("delayed");
  const x = el.createEl("button", { cls: "rv-pop-btn rv-pop-x", attr: { "aria-label": "닫기" } });
  setIcon(x, "x");
  x.onclick = () => closeRetestPopover();

  const doc = owner.doc;
  const onDown = (e: MouseEvent) => {
    const t = e.target as Node;
    if (!el.contains(t) && !trigger.contains(t)) closeRetestPopover();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") closeRetestPopover();
  };
  doc.addEventListener("mousedown", onDown, true);
  doc.addEventListener("keydown", onKey, true);

  current = {
    owner,
    close: () => {
      doc.removeEventListener("mousedown", onDown, true);
      doc.removeEventListener("keydown", onKey, true);
      el.remove();
    },
  };
}
