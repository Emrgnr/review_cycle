import { FileView, Notice, WorkspaceLeaf, type App, type Plugin, type TFile } from "obsidian";
import type { Navigator } from "../ui/Navigator";
import type { ReviewService } from "./ReviewService";

/**
 * 시험이 가까운 노드의 원문 노트를 잠근다.
 * - 파일 탐색기 클릭, 빠른 전환, 링크 클릭 등 "탭에 노트를 여는" 모든 길을 막는다
 * - 우클릭 → "원문 읽기"(Navigator.openNote)로 연 탭만 예외
 * - 잠기기 전에 열어 둔 탭, 되돌아가기 등으로 보이게 된 탭은 빈 탭으로 바꾼다
 * 잠글지 말지는 core/rules.ts 의 isOriginalLocked 가 정한다.
 */
export class NoteGuard {
  constructor(
    private readonly app: App,
    private readonly service: ReviewService,
    private readonly nav: Navigator,
  ) {}

  register(plugin: Plugin): void {
    const guard = this;
    const proto = WorkspaceLeaf.prototype;
    const original = proto.openFile;
    proto.openFile = function (this: WorkspaceLeaf, file: TFile, ...rest: unknown[]) {
      if (guard.blocks(this, file.path)) {
        guard.tell(file.basename);
        return Promise.resolve();
      }
      return (original as (...a: unknown[]) => Promise<void>).call(this, file, ...rest);
    } as typeof proto.openFile;
    plugin.register(() => {
      proto.openFile = original;
    });

    // openFile 를 거치지 않고 노트가 보이게 되는 경우(레이아웃 복원, 뒤로 가기, 날짜가 바뀌어 새로 잠김)
    plugin.registerEvent(this.app.workspace.on("file-open", () => this.sweep()));
    plugin.registerEvent(this.service.store.onChanged(() => this.sweep()));
    this.sweep();
  }

  private blocks(leaf: WorkspaceLeaf, path: string): boolean {
    return this.service.isNoteLocked(path) && !this.nav.canRead(leaf, path);
  }

  private tell(title: string): void {
    new Notice(`'${title}'은(는) 시험이 가까워서 잠겨 있어요. 파일 탐색기에서 우클릭 → '원문 읽기'로 열 수 있어요.`);
  }

  /** 잠긴 노트를 보여주고 있는 허락 없는 탭을 빈 탭으로 바꾼다 */
  private sweep(): void {
    const hits: { leaf: WorkspaceLeaf; title: string }[] = [];
    this.app.workspace.iterateAllLeaves((leaf) => {
      const view = leaf.view;
      if (view instanceof FileView && view.file && this.blocks(leaf, view.file.path)) {
        hits.push({ leaf, title: view.file.basename });
      }
    });
    for (const { leaf } of hits) void leaf.setViewState({ type: "empty" });
    if (hits.length > 0) this.tell(hits[0].title);
  }
}
