import { Events } from "obsidian";
import type { ReviewConfig } from "../core/config";
import type { ReviewNode, Rule } from "../core/types";
import { migrate, type PersistedData, type UiState } from "./schema";

/** 저장 방법만 추상화. 나중에 웹/서버로 옮길 때 이것만 바꾸면 된다. */
export interface StorageBackend {
  load(): Promise<unknown>;
  save(data: PersistedData): Promise<void>;
}

/**
 * 데이터를 들고 있고, 바뀌면 저장한 뒤 "changed" 이벤트를 보낸다.
 * 규칙 판단은 하지 않는다 (그건 core/rules.ts 와 ReviewService 몫).
 */
export class ReviewStore extends Events {
  private data!: PersistedData;
  private saving: Promise<void> = Promise.resolve();

  constructor(private readonly backend: StorageBackend) {
    super();
  }

  async load(): Promise<void> {
    this.data = migrate(await this.backend.load());
  }

  /** 저장 순서가 뒤엉키지 않게 차례로 저장 */
  private persist(): Promise<void> {
    const snapshot = this.data;
    this.saving = this.saving.then(() => this.backend.save(snapshot)).catch((e) => {
      console.error("[review-cycle] 저장 실패", e);
    });
    return this.saving;
  }

  private async commit(notify = true): Promise<void> {
    await this.persist();
    if (notify) this.trigger("changed");
  }

  onChanged(cb: () => void) {
    return this.on("changed", cb);
  }

  // ---------- 읽기 ----------
  get config(): ReviewConfig {
    return this.data.config;
  }
  get rules(): readonly Rule[] {
    return this.data.rules;
  }
  get ui(): UiState {
    return this.data.ui;
  }
  allNodes(): ReviewNode[] {
    return Object.values(this.data.nodes);
  }
  getNode(id: string): ReviewNode | undefined {
    return this.data.nodes[id];
  }
  findByPath(path: string): ReviewNode | undefined {
    return this.allNodes().find((n) => n.path === path);
  }

  // ---------- 쓰기 ----------
  async putNodes(nodes: ReviewNode[], notify = true): Promise<void> {
    if (nodes.length === 0) return;
    const next = { ...this.data.nodes };
    for (const n of nodes) next[n.id] = n;
    this.data = { ...this.data, nodes: next };
    await this.commit(notify);
  }

  async removeNode(id: string): Promise<void> {
    const next = { ...this.data.nodes };
    delete next[id];
    this.data = { ...this.data, nodes: next };
    await this.commit();
  }

  async setConfig(config: ReviewConfig): Promise<void> {
    this.data = { ...this.data, config };
    await this.commit();
  }

  async setRules(rules: Rule[]): Promise<void> {
    this.data = { ...this.data, rules };
    await this.commit();
  }

  async setCollapsed(key: string, collapsed: boolean): Promise<void> {
    this.data = { ...this.data, ui: { ...this.data.ui, collapsed: { ...this.data.ui.collapsed, [key]: collapsed } } };
    await this.commit(false);
  }
}
