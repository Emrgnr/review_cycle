import { ItemView, setIcon, type WorkspaceLeaf } from "obsidian";
import type { DayPlan } from "../core/queue";
import type { ReviewNode } from "../core/types";
import { closeRetestPopover } from "./components/RetestPopover";
import { renderNodeRow } from "./components/NodeRow";
import { RulesPanel } from "./components/RulesPanel";
import type { ReviewHost } from "./host";
import { sectionKeys, sectionOf, sectionTitle, type SectionKey } from "./labels";
import { ICON, VIEW_LIST } from "./Navigator";

/** 오른쪽 사이드바의 복습 목록. 데이터가 바뀌거나 날짜가 바뀌면 통째로 다시 그린다. */
export class ListView extends ItemView {
  constructor(
    leaf: WorkspaceLeaf,
    private readonly host: ReviewHost,
  ) {
    super(leaf);
  }

  getViewType(): string {
    return VIEW_LIST;
  }
  getDisplayText(): string {
    return "복습";
  }
  getIcon(): string {
    return ICON;
  }

  async onOpen(): Promise<void> {
    this.registerEvent(this.host.service.store.onChanged(() => this.render()));
    this.render();
  }

  async onClose(): Promise<void> {
    closeRetestPopover();
  }

  render(): void {
    closeRetestPopover();
    const { service } = this.host;
    const plan = service.plan();
    const root = this.contentEl;
    root.empty();
    root.addClass("rv-list");

    // 머리
    const head = root.createDiv({ cls: "rv-list-head" });
    head.createSpan({ text: "복습", cls: "rv-list-title" });
    const right = head.createDiv({ cls: "rv-list-head-right" });
    right.createSpan({ text: `오늘 ${plan.doneToday} / ${plan.limit}`, cls: "rv-today-count" });
    const gear = right.createEl("button", { cls: "rv-icon-btn", attr: { "aria-label": "설정" } });
    setIcon(gear, "settings");
    gear.onclick = () => this.host.nav.openSettings();

    new RulesPanel(root, service).render();

    const nodes = service.nodes();
    if (nodes.length === 0) {
      const empty = root.createDiv({ cls: "rv-empty" });
      empty.createDiv({ text: "첫 노드를 등록해 보세요", cls: "rv-empty-title" });
      empty.createDiv({
        text: "노트를 우클릭해서 '복습 등록 · 바로 시험' 또는 '복습 등록 · 며칠 뒤'를 누르면 여기에 나타나요.",
        cls: "rv-muted",
      });
      return;
    }

    const grouped = new Map<SectionKey, ReviewNode[]>();
    for (const key of sectionKeys(service.config)) grouped.set(key, []);
    for (const n of nodes) grouped.get(sectionOf(n, service.config))?.push(n);

    for (const [key, list] of grouped) this.renderSection(root, key, sortSection(key, list, plan), plan);
  }

  private renderSection(root: HTMLElement, key: SectionKey, list: ReviewNode[], plan: DayPlan): void {
    const store = this.host.service.store;
    const collapsed = store.ui.collapsed[key] ?? false;
    const section = root.createDiv({ cls: `rv-section${collapsed ? " is-collapsed" : ""}` });

    const head = section.createDiv({ cls: "rv-section-head", attr: { role: "button", tabindex: "0" } });
    setIcon(head.createSpan({ cls: "rv-section-chevron" }), "chevron-down");
    head.createSpan({ text: sectionTitle(key), cls: "rv-section-title" });
    head.createSpan({ text: String(list.length), cls: "rv-section-count" });
    const toggle = () => {
      const next = !section.hasClass("is-collapsed");
      section.toggleClass("is-collapsed", next);
      void store.setCollapsed(key, next);
    };
    head.onclick = toggle;
    head.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggle();
      }
    };

    const body = section.createDiv({ cls: "rv-section-body" });
    if (list.length === 0) body.createDiv({ text: "비어 있어요", cls: "rv-muted rv-section-empty" });
    for (const node of list) renderNodeRow(body, node, plan, this.host);
  }
}

/** 진행 중인 섹션: 오늘 볼 것(우선순위 순) → 대기 → 날짜 순. 검증·졸업: 최근에 바뀐 순 */
function sortSection(key: SectionKey, list: ReviewNode[], plan: DayPlan): ReviewNode[] {
  if (key === "verify" || key === "graduated") return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
  const order = new Map<string, number>();
  [...plan.available, ...plan.waiting].forEach((n, i) => order.set(n.id, i));
  return [...list].sort((a, b) => {
    const oa = order.get(a.id) ?? Infinity;
    const ob = order.get(b.id) ?? Infinity;
    if (oa !== ob) return oa - ob;
    return (a.dueDay ?? "").localeCompare(b.dueDay ?? "") || a.createdAt - b.createdAt;
  });
}
