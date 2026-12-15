import { setIcon } from "obsidian";
import type { ReviewService } from "../../services/ReviewService";

/**
 * 목록 맨 위의 "통과 기준" 상자.
 * 규칙 추가 / 고치기 / 빼기를 여기서 바로 한다. 판정할 때 보는 글일 뿐, 시험 간격 같은 동작은 설정 탭에서 바꾼다.
 */
export class RulesPanel {
  private editing: string | "new" | null = null;

  constructor(
    private readonly parent: HTMLElement,
    private readonly service: ReviewService,
  ) {}

  render(): void {
    const box = this.parent.createDiv({ cls: "rv-rules" });
    const head = box.createDiv({ cls: "rv-rules-head" });
    head.createSpan({ text: "통과 기준", cls: "rv-rules-title" });
    const add = head.createEl("button", { cls: "rv-btn rv-btn-small" });
    setIcon(add.createSpan({ cls: "rv-btn-icon" }), "plus");
    add.createSpan({ text: "규칙 추가" });
    add.onclick = () => this.startEdit("new", box);

    const list = box.createEl("ol", { cls: "rv-rules-list" });
    for (const rule of this.service.rules) {
      const li = list.createEl("li", { cls: "rv-rule" });
      li.createSpan({ text: rule.text, cls: "rv-rule-text" });
      const tools = li.createSpan({ cls: "rv-rule-tools" });
      const edit = tools.createEl("button", { cls: "rv-icon-btn", attr: { "aria-label": "규칙 고치기" } });
      setIcon(edit, "pencil");
      edit.onclick = () => this.startEdit(rule.id, box);
      const del = tools.createEl("button", { cls: "rv-icon-btn", attr: { "aria-label": "규칙 빼기" } });
      setIcon(del, "x");
      del.onclick = () => void this.service.removeRule(rule.id);
    }
    if (this.service.rules.length === 0) {
      box.createDiv({ text: "아직 규칙이 없어요. 판정할 때 볼 기준을 적어두세요.", cls: "rv-muted" });
    }
  }

  private startEdit(target: string | "new", box: HTMLElement): void {
    if (this.editing) return;
    this.editing = target;
    const current = target === "new" ? "" : (this.service.rules.find((r) => r.id === target)?.text ?? "");
    const form = box.createDiv({ cls: "rv-rule-form" });
    // 긴 규칙도 적는 칸 안에서 줄바꿈돼 보이도록 textarea (Enter는 저장, 줄을 직접 나누지는 않음)
    const input = form.createEl("textarea", {
      attr: {
        placeholder: "예: 예시 코드까지 떠올라야 통과",
        rows: "1",
        spellcheck: "false",
        autocorrect: "off",
        autocapitalize: "off",
      },
    });
    input.value = current;
    input.spellcheck = false;
    const grow = () => {
      input.style.height = "auto";
      input.style.height = `${input.scrollHeight + 2}px`;
    };
    const save = form.createEl("button", { text: "저장", cls: "rv-btn rv-btn-small mod-cta" });
    const cancel = form.createEl("button", { text: "취소", cls: "rv-btn rv-btn-small" });
    const err = box.createDiv({ cls: "rv-error" });

    const done = () => {
      this.editing = null;
      form.remove();
      err.remove();
    };
    const commit = async () => {
      const text = input.value.replace(/\s*\n\s*/g, " ").trim();
      if (!text) {
        err.setText("규칙 내용을 적어주세요.");
        return;
      }
      this.editing = null;
      if (target === "new") await this.service.addRule(text);
      else await this.service.updateRule(target, text);
    };
    save.onclick = () => void commit();
    cancel.onclick = done;
    input.oninput = () => {
      err.setText("");
      grow();
    };
    input.onkeydown = (e) => {
      if (e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        void commit();
      }
      if (e.key === "Escape") done();
    };
    window.requestAnimationFrame(() => {
      grow();
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    });
  }
}
