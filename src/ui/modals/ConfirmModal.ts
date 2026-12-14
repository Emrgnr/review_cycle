import { Modal, type App } from "obsidian";

/** 되돌릴 수 없는 동작 전에 한 번 묻는다. */
export function confirmAction(
  app: App,
  opts: { title: string; message: string; confirmText: string; danger?: boolean },
): Promise<boolean> {
  return new Promise((resolve) => {
    let decided = false;
    const modal = new (class extends Modal {
      onOpen() {
        this.titleEl.setText(opts.title);
        this.contentEl.createEl("p", { text: opts.message, cls: "rv-confirm-text" });
        const row = this.contentEl.createDiv({ cls: "rv-confirm-actions" });
        row.createEl("button", { text: "취소", cls: "rv-btn" }).onclick = () => this.close();
        const ok = row.createEl("button", { text: opts.confirmText, cls: "rv-btn" });
        if (opts.danger) ok.addClass("mod-warning");
        else ok.addClass("mod-cta");
        ok.onclick = () => {
          decided = true;
          resolve(true);
          this.close();
        };
      }
      onClose() {
        this.contentEl.empty();
        if (!decided) resolve(false);
      }
    })(app);
    modal.open();
  });
}
