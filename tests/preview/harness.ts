import { ReviewStore } from "../../src/data/ReviewStore";
import { defaultData } from "../../src/data/schema";
import { ReviewService } from "../../src/services/ReviewService";
import { createNode, applyVerdict } from "../../src/core/rules";
import { addDays, toDayKey } from "../../src/core/day";
import { ListView } from "../../src/ui/ListView";
import { ExamView } from "../../src/ui/ExamView";
import type { ReviewNode, Verdict } from "../../src/core/types";

const NOW = new Date(2026, 11, 15, 14, 0).getTime();
const cfg = defaultData().config;
const today = toDayKey(NOW, cfg.dayStartHour);
let k = 0;
const mk = (title: string, timing: "now" | "delayed", daysAgo = 0): ReviewNode =>
  createNode({ id: `n${k++}`, path: `코딩/${title}.md`, title, timing }, { config: cfg, today: addDays(today, -daysAgo), now: NOW - daysAgo * 864e5 + k });
const run = (n: ReviewNode, seq: [Verdict, number][]) =>
  seq.reduce((acc, [v, ago]) => applyVerdict(acc, v, `${acc.title}에 대한 예전 설명. 핵심만 대충 적었다.`, `a${k++}`, { config: cfg, today: addDays(today, -ago), now: NOW - ago * 864e5 }), n);

const data = defaultData();
const nodes: ReviewNode[] = [
  mk("가상 함수 테이블", "now"),
  run(mk("TCP 3-way handshake", "now", 4), [["fail", 2]]),
  { ...mk("이진 트리 순회", "now", 1) },
  mk("메모리 정렬과 패딩", "now"),
  mk("RAII", "now"),
  mk("락과 뮤텍스 차이", "now"),
  mk("소켓 select와 epoll", "delayed"),
  run(mk("다익스트라", "now", 2), [["pass", 1]]),
  run(mk("스마트 포인터", "now", 10), [["fail", 10], ["fail", 8], ["fail", 6]]),
  run(mk("이진 탐색", "now", 14), [["pass", 14], ["pass", 7]]),
  run(mk("스택과 큐", "now", 20), [["pass", 20], ["fail", 13], ["pass", 11]]),
];
for (const n of nodes) data.nodes[n.id] = n;

let saved: unknown = data;
const store = new ReviewStore({ load: async () => saved, save: async (d) => { saved = d; } });

(async () => {
  await store.load();
  const service = new ReviewService(store, () => NOW);
  let exam: ExamView;
  const nav = {
    revealList: async () => {}, openExam: async (id: string) => { await exam.setState({ nodeId: id }, {} as any); },
    closeExam: async () => {}, openNote: async (p: string) => console.log("[openNote]", p), openSettings: () => {},
  } as any;
  const host = { app: {}, service, nav };
  const list = new ListView({} as any, host);
  exam = new ExamView({} as any, host);
  document.getElementById("side")!.appendChild(list.containerEl);
  document.getElementById("main")!.appendChild(exam.containerEl);
  await list.onOpen();
  await exam.onOpen();
  (window as any).h = { service, list, exam, nav };
  (window as any).ready = true;
})().catch((e) => { (window as any).err = String(e?.stack ?? e); });
