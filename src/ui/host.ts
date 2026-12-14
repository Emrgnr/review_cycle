import type { App } from "obsidian";
import type { ReviewService } from "../services/ReviewService";
import type { Navigator } from "./Navigator";
import { confirmAction } from "./modals/ConfirmModal";
import type { ReviewNode } from "../core/types";

/** 화면들이 필요로 하는 것만 묶은 것. 화면이 플러그인 본체(main.ts)를 직접 알지 않게 한다. */
export interface ReviewHost {
  app: App;
  service: ReviewService;
  nav: Navigator;
}

/** 여러 화면에서 같은 방식으로 쓰는 동작 */
export async function confirmAndRemove(host: ReviewHost, node: ReviewNode): Promise<boolean> {
  const n = node.attempts.length;
  const ok = await confirmAction(host.app, {
    title: "복습에서 뺄까요?",
    message: `'${node.title}'을(를) 복습 목록에서 뺍니다.${n > 0 ? ` 적어둔 설명 기록 ${n}개도 함께 지워져요.` : ""} 노트는 그대로 남아요.`,
    confirmText: "삭제",
    danger: true,
  });
  if (ok) await host.service.remove(node.id);
  return ok;
}
