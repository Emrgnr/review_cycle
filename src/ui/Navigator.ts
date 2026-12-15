import { Notice, TFile, type App, type WorkspaceLeaf } from "obsidian";

export const VIEW_LIST = "review-cycle-list";
export const VIEW_EXAM = "review-cycle-exam";
export const PLUGIN_ID = "review-cycle";
export const ICON = "repeat";

/** 화면 이동은 전부 여기서. 뷰끼리 서로를 직접 열지 않게 한다. */
export class Navigator {
  /** 잠긴 원문이라도 이 탭에서는 읽어도 된다고 허락한 것 (탭 → 노트 경로) */
  private readonly readable = new WeakMap<WorkspaceLeaf, string>();

  constructor(private readonly app: App) {}

  /** 이 탭에서 이 노트를 읽도록 허락했는지 */
  canRead(leaf: WorkspaceLeaf, path: string): boolean {
    return this.readable.get(leaf) === path;
  }

  /** 복습 목록은 오른쪽 사이드바의 자기 탭에 연다 */
  async revealList(): Promise<void> {
    const ws = this.app.workspace;
    let leaf: WorkspaceLeaf | null = ws.getLeavesOfType(VIEW_LIST)[0] ?? null;
    if (!leaf) {
      leaf = ws.getRightLeaf(false);
      if (!leaf) return;
      await leaf.setViewState({ type: VIEW_LIST, active: true });
    }
    await ws.revealLeaf(leaf);
  }

  /** 시험은 넓게 쓰도록 가운데 영역의 탭으로 연다 (열려 있으면 재사용) */
  async openExam(nodeId: string): Promise<void> {
    const ws = this.app.workspace;
    const leaf = ws.getLeavesOfType(VIEW_EXAM)[0] ?? ws.getLeaf("tab");
    await leaf.setViewState({ type: VIEW_EXAM, active: true, state: { nodeId } });
    await ws.revealLeaf(leaf);
  }

  async closeExam(leaf: WorkspaceLeaf): Promise<void> {
    leaf.detach();
    await this.revealList();
  }

  /**
   * 원문 노트 열기. split=true 면 옆에 나눠서 연다 (시험 화면을 유지한 채 비교)
   * 사용자가 직접 고른 동작이므로 잠긴 원문이라도 연다.
   */
  async openNote(path: string, split = false): Promise<void> {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile)) {
      new Notice("원본 노트를 찾을 수 없어요.");
      return;
    }
    const leaf = split ? this.app.workspace.getLeaf("split", "vertical") : this.app.workspace.getLeaf(false);
    this.readable.set(leaf, file.path);
    await leaf.openFile(file);
  }

  openSettings(): void {
    // 공개 API가 아니라서 없으면 조용히 넘어간다
    const setting = (this.app as unknown as { setting?: { open(): void; openTabById(id: string): void } }).setting;
    setting?.open();
    setting?.openTabById(PLUGIN_ID);
  }
}
