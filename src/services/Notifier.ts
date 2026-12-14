import { Notice } from "obsidian";
import type { DayKey } from "../core/types";

/**
 * 알림 방식만 추상화.
 * 지금은 옵시디언 안의 알림(Notice)만 쓴다. 나중에 휴대폰 푸시를 붙이려면
 * 이 인터페이스를 구현한 클래스를 하나 더 만들어 main.ts 에서 함께 넣으면 된다.
 */
export interface Notifier {
  dueToday(count: number, day: DayKey): void;
}

export class NoticeNotifier implements Notifier {
  dueToday(count: number): void {
    if (count <= 0) return;
    new Notice(`오늘 복습 시험 ${count}개가 열렸어요.`, 8000);
  }
}

export class MultiNotifier implements Notifier {
  constructor(private readonly targets: Notifier[]) {}
  dueToday(count: number, day: DayKey): void {
    for (const t of this.targets) t.dueToday(count, day);
  }
}
