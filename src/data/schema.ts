import { DEFAULT_CONFIG, normalizeConfig, type ReviewConfig } from "../core/config";
import type { Attempt, ReviewNode, Rule } from "../core/types";

/**
 * 플러그인 폴더의 data.json 에 저장되는 모양.
 * 모양을 바꿀 때는 SCHEMA_VERSION 을 올리고 migrate() 에 변환 단계를 추가한다.
 * 그러면 예전에 적은 설명 기록이 그대로 새 모양으로 옮겨진다.
 */
export const SCHEMA_VERSION = 1;

export interface UiState {
  /** 접힌 섹션 키 */
  collapsed: Record<string, boolean>;
}

export interface PersistedData {
  version: number;
  config: ReviewConfig;
  rules: Rule[];
  nodes: Record<string, ReviewNode>;
  ui: UiState;
}

export const DEFAULT_RULES: Rule[] = [
  { id: "rule-default-1", text: "내 설명만 읽어도 전체 내용이 떠올라야 통과" },
  { id: "rule-default-2", text: "\"알 것 같은데\"는 실패" },
];

export function defaultData(): PersistedData {
  return {
    version: SCHEMA_VERSION,
    config: { ...DEFAULT_CONFIG },
    rules: DEFAULT_RULES.map((r) => ({ ...r })),
    nodes: {},
    ui: { collapsed: { graduated: true } },
  };
}

type Raw = Record<string, unknown>;

function normalizeAttempt(raw: Raw): Attempt {
  return {
    id: String(raw.id ?? ""),
    day: String(raw.day ?? ""),
    at: Number(raw.at ?? 0),
    passCount: Number(raw.passCount ?? 0),
    cycle: Number(raw.cycle ?? 1),
    answer: String(raw.answer ?? ""),
    verdict: raw.verdict === "pass" ? "pass" : "fail",
  };
}

/** 빠진 필드를 채워 넣는다. 새 필드를 추가하면 여기에도 기본값을 넣을 것. */
function normalizeNode(raw: Raw): ReviewNode {
  const status = raw.status === "verify" || raw.status === "graduated" ? raw.status : "active";
  return {
    id: String(raw.id),
    path: String(raw.path ?? ""),
    title: String(raw.title ?? ""),
    status,
    passCount: Number(raw.passCount ?? 0),
    failStreak: Number(raw.failStreak ?? 0),
    dueDay: typeof raw.dueDay === "string" ? raw.dueDay : null,
    cycle: Number(raw.cycle ?? 1),
    createdAt: Number(raw.createdAt ?? Date.now()),
    updatedAt: Number(raw.updatedAt ?? Date.now()),
    attempts: Array.isArray(raw.attempts) ? (raw.attempts as Raw[]).map(normalizeAttempt) : [],
    draft: String(raw.draft ?? ""),
    missing: Boolean(raw.missing),
  };
}

export function migrate(raw: unknown): PersistedData {
  if (!raw || typeof raw !== "object") return defaultData();
  const data = raw as Raw;
  const version = Number(data.version ?? 0);

  // 이후 버전이 생기면: if (version < 2) { ...v1 → v2 변환... }
  if (version > SCHEMA_VERSION) {
    console.warn(`[review-cycle] 더 새로운 버전(${version})의 데이터예요. 아는 필드만 읽어요.`);
  }

  const nodes: Record<string, ReviewNode> = {};
  const rawNodes = (data.nodes ?? {}) as Record<string, Raw>;
  for (const [id, n] of Object.entries(rawNodes)) {
    if (n && typeof n === "object") nodes[id] = normalizeNode({ ...n, id });
  }

  const rules = Array.isArray(data.rules)
    ? (data.rules as Raw[])
        .filter((r) => r && typeof r.text === "string")
        .map((r) => ({ id: String(r.id), text: String(r.text) }))
    : DEFAULT_RULES.map((r) => ({ ...r }));

  const ui = (data.ui ?? {}) as Partial<UiState>;

  return {
    version: SCHEMA_VERSION,
    config: normalizeConfig(data.config as Partial<ReviewConfig>),
    rules,
    nodes,
    ui: { collapsed: { ...(ui.collapsed ?? {}) } },
  };
}
