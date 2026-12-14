import { debounce, TFile, TFolder, type App, type Plugin } from "obsidian";
import type { ReviewService } from "./ReviewService";

/**
 * 옵시디언 노트와 노드를 맞춰 둔다.
 * - 노트 이름/위치를 바꾸면 노드 이름과 경로도 바뀐다
 * - 노트를 지우면 노드는 남겨 두고 "노트 없음"으로 표시 (기록을 잃지 않게)
 * - 지운 노트를 되살리면 다시 연결된다
 */
export class NoteSync {
  constructor(
    private readonly app: App,
    private readonly service: ReviewService,
  ) {}

  register(plugin: Plugin): void {
    const vault = this.app.vault;
    plugin.registerEvent(
      vault.on("rename", (file, oldPath) => {
        if (file instanceof TFile) void this.service.onFileRenamed(oldPath, file.path, file.basename);
        else if (file instanceof TFolder) void this.service.onFolderRenamed(oldPath, file.path);
      }),
    );
    // 옵시디언이 켜질 때 모든 노트에 대해 create가 한 번씩 오므로, 묶어서 한 번만 맞춘다.
    // (main.ts 에서 레이아웃 준비가 끝난 뒤 register 를 부른다)
    const later = debounce(() => void this.reconcile(), 400, true);
    plugin.registerEvent(vault.on("delete", later));
    plugin.registerEvent(vault.on("create", later));
  }

  reconcile(): Promise<void> {
    return this.service.reconcile((path) => {
      const f = this.app.vault.getAbstractFileByPath(path);
      return f instanceof TFile ? { title: f.basename } : null;
    });
  }
}
