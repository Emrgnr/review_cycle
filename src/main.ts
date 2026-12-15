import { Plugin } from "obsidian";
import { ReviewStore } from "./data/ReviewStore";
import type { PersistedData } from "./data/schema";
import { NoteGuard } from "./services/NoteGuard";
import { NoteSync } from "./services/NoteSync";
import { MultiNotifier, NoticeNotifier, type Notifier } from "./services/Notifier";
import { ReviewService } from "./services/ReviewService";
import { ReviewSettingTab } from "./settings/SettingsTab";
import { ExamView } from "./ui/ExamView";
import type { ReviewHost } from "./ui/host";
import { ListView } from "./ui/ListView";
import { registerEntryPoints } from "./ui/menus";
import { ICON, Navigator, VIEW_EXAM, VIEW_LIST } from "./ui/Navigator";

/**
 * 조립만 하는 곳. 규칙·저장·화면은 각자 폴더에 있다.
 *
 *   core/      복습 규칙 (옵시디언 모름, 테스트 있음)
 *   data/      저장 모양과 버전 변환, 저장소
 *   services/  화면이 부르는 창구, 노트 동기화, 알림
 *   ui/        목록·시험 화면, 메뉴
 *   settings/  설정 탭
 */
export default class ReviewCyclePlugin extends Plugin implements ReviewHost {
  store!: ReviewStore;
  service!: ReviewService;
  nav!: Navigator;
  private notifier!: Notifier;
  private statusEl: HTMLElement | null = null;
  private lastDay = "";

  async onload(): Promise<void> {
    this.store = new ReviewStore({
      load: () => this.loadData(),
      save: (data: PersistedData) => this.saveData(data),
    });
    await this.store.load();
    this.service = new ReviewService(this.store);
    this.nav = new Navigator(this.app);
    this.notifier = new MultiNotifier([new NoticeNotifier()]);

    this.registerView(VIEW_LIST, (leaf) => new ListView(leaf, this));
    this.registerView(VIEW_EXAM, (leaf) => new ExamView(leaf, this));
    this.addSettingTab(new ReviewSettingTab(this.app, this, this.service));
    this.addRibbonIcon(ICON, "복습 목록 열기", () => void this.nav.revealList());
    registerEntryPoints(this, this);

    this.statusEl = this.addStatusBarItem();
    this.statusEl.addClass("rv-status", "mod-clickable");
    this.statusEl.onclick = () => void this.nav.revealList();
    this.registerEvent(this.store.onChanged(() => this.updateStatus()));

    this.app.workspace.onLayoutReady(async () => {
      const sync = new NoteSync(this.app, this.service);
      await sync.reconcile();
      sync.register(this);
      new NoteGuard(this.app, this.service, this.nav).register(this);

      this.lastDay = this.service.today();
      this.updateStatus();
      if (this.service.config.notifyOnStart) this.notifyToday();
      // 날짜가 바뀌었는지 1분마다 확인 → 목록 다시 그리기 + 알림
      this.registerInterval(window.setInterval(() => this.checkDayChange(), 60_000));
    });
  }

  onunload(): void {
    // 뷰는 옵시디언이 정리한다. 탭 위치를 유지하려고 detach 하지 않는다.
  }

  private checkDayChange(): void {
    const today = this.service.today();
    if (today === this.lastDay) return;
    this.lastDay = today;
    this.store.trigger("changed");
    if (this.service.config.notifyOnStart) this.notifyToday();
  }

  private notifyToday(): void {
    const plan = this.service.plan();
    this.notifier.dueToday(plan.available.length, plan.today);
  }

  private updateStatus(): void {
    if (!this.statusEl) return;
    const n = this.service.plan().available.length;
    this.statusEl.setText(n > 0 ? `복습 ${n}` : "복습 0");
    this.statusEl.setAttr("aria-label", `오늘 볼 복습 시험 ${n}개`);
  }
}
