import { Notice, TFile, type Menu, type Plugin, type TAbstractFile } from "obsidian";
import type { StartTiming } from "../core/types";
import { confirmAndRemove, type ReviewHost } from "./host";
import { firstDueText } from "./labels";

const isNote = (f: TAbstractFile | null | undefined): f is TFile => f instanceof TFile && f.extension === "md";

/** 노트 우클릭 메뉴와 명령 팔레트에 복습 등록을 붙인다. */
export function registerEntryPoints(plugin: Plugin, host: ReviewHost): void {
  const { service } = host;
  const delayedLabel = () => `${service.config.delayedStartDays}일 뒤`;

  const registerOne = async (file: TFile, timing: StartTiming) => {
    const r = await service.register(file.path, file.basename, timing);
    if (r === "exists") {
      new Notice(`'${file.basename}'은(는) 이미 복습에 있어요.`);
      return;
    }
    const node = service.nodes().find((n) => n.path === file.path);
    new Notice(`'${file.basename}' 복습 등록 · ${firstDueText(node?.dueDay ?? null, service.today())}`);
  };

  const addSingle = (menu: Menu, file: TFile, fromExplorer: boolean) => {
    const node = service.nodes().find((n) => n.path === file.path);
    if (node) {
      // 시험이 가까워 잠긴 원문은 여기서만 열 수 있다
      if (fromExplorer && service.isNoteLocked(file.path)) {
        menu.addItem((i) =>
          i.setTitle("원문 읽기").setIcon("book-open").setSection("open").onClick(() => void host.nav.openNote(file.path)),
        );
      }
      menu.addItem((i) =>
        i.setTitle("복습에서 빼기").setIcon("trash-2").setSection("action").onClick(() => void confirmAndRemove(host, node)),
      );
      return;
    }
    menu.addItem((i) =>
      i.setTitle("복습 등록 · 바로 시험").setIcon("repeat").setSection("action").onClick(() => void registerOne(file, "now")),
    );
    menu.addItem((i) =>
      i.setTitle(`복습 등록 · ${delayedLabel()}`).setIcon("calendar-clock").setSection("action").onClick(() => void registerOne(file, "delayed")),
    );
  };

  plugin.registerEvent(
    plugin.app.workspace.on("file-menu", (menu, file) => {
      if (isNote(file)) addSingle(menu, file, true);
    }),
  );
  plugin.registerEvent(
    plugin.app.workspace.on("editor-menu", (menu, _editor, info) => {
      if (isNote(info.file)) addSingle(menu, info.file, false);
    }),
  );

  // 여러 노트를 골라서 한 번에 등록 (예전에 정리한 글을 몰아서 넣을 때)
  plugin.registerEvent(
    plugin.app.workspace.on("files-menu", (menu, files) => {
      const notes = files.filter(isNote);
      if (notes.length === 0) return;
      const run = async (timing: StartTiming) => {
        const r = await service.registerMany(notes.map((f) => ({ path: f.path, title: f.basename })), timing);
        new Notice(`${r.added}개 복습 등록${r.skipped > 0 ? ` · ${r.skipped}개는 이미 있어요` : ""}`);
      };
      menu.addItem((i) =>
        i.setTitle(`노트 ${notes.length}개 복습 등록 · 바로 시험`).setIcon("repeat").setSection("action").onClick(() => void run("now")),
      );
      menu.addItem((i) =>
        i.setTitle(`노트 ${notes.length}개 복습 등록 · ${delayedLabel()}`).setIcon("calendar-clock").setSection("action").onClick(() => void run("delayed")),
      );
    }),
  );

  // 명령 팔레트
  const activeNote = () => {
    const f = plugin.app.workspace.getActiveFile();
    return isNote(f) && !service.isRegistered(f.path) ? f : null;
  };
  plugin.addCommand({
    id: "register-now",
    name: "현재 노트 복습 등록 · 바로 시험",
    checkCallback: (checking) => {
      const f = activeNote();
      if (f && !checking) void registerOne(f, "now");
      return !!f;
    },
  });
  plugin.addCommand({
    id: "register-delayed",
    name: "현재 노트 복습 등록 · 며칠 뒤",
    checkCallback: (checking) => {
      const f = activeNote();
      if (f && !checking) void registerOne(f, "delayed");
      return !!f;
    },
  });
  plugin.addCommand({ id: "open-list", name: "복습 목록 열기", callback: () => void host.nav.revealList() });
  plugin.addCommand({
    id: "start-today",
    name: "오늘 복습 시험 시작",
    callback: () => {
      const next = service.plan().available[0];
      if (next) void host.nav.openExam(next.id);
      else new Notice("오늘 볼 시험이 없어요.");
    },
  });
}
