"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => ReviewCyclePlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian15 = require("obsidian");

// src/data/ReviewStore.ts
var import_obsidian = require("obsidian");

// src/core/config.ts
var DEFAULT_CONFIG = {
  dailyLimit: 5,
  delayedStartDays: 3,
  passIntervalsDays: [7],
  failIntervalDays: 2,
  failLimit: 3,
  dayStartHour: 6,
  notifyOnStart: true,
  lockOriginalDays: 2
};
function passesToGraduate(config) {
  return config.passIntervalsDays.length + 1;
}
function normalizeConfig(raw) {
  const c = { ...DEFAULT_CONFIG, ...raw ?? {} };
  const int = (v, min, max, fallback) => {
    const n = Math.floor(Number(v));
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  };
  const intervals = Array.isArray(c.passIntervalsDays) ? c.passIntervalsDays.map((v) => int(v, 1, 3650, 7)) : DEFAULT_CONFIG.passIntervalsDays;
  return {
    dailyLimit: int(c.dailyLimit, 1, 999, DEFAULT_CONFIG.dailyLimit),
    delayedStartDays: int(c.delayedStartDays, 1, 3650, DEFAULT_CONFIG.delayedStartDays),
    passIntervalsDays: intervals.length > 0 ? intervals : [...DEFAULT_CONFIG.passIntervalsDays],
    failIntervalDays: int(c.failIntervalDays, 1, 3650, DEFAULT_CONFIG.failIntervalDays),
    failLimit: int(c.failLimit, 1, 99, DEFAULT_CONFIG.failLimit),
    dayStartHour: int(c.dayStartHour, 0, 23, DEFAULT_CONFIG.dayStartHour),
    notifyOnStart: typeof c.notifyOnStart === "boolean" ? c.notifyOnStart : DEFAULT_CONFIG.notifyOnStart,
    lockOriginalDays: int(c.lockOriginalDays, 0, 3650, DEFAULT_CONFIG.lockOriginalDays)
  };
}

// src/data/schema.ts
var SCHEMA_VERSION = 1;
var DEFAULT_RULES = [
  { id: "rule-default-1", text: "\uB0B4 \uC124\uBA85\uB9CC \uC77D\uC5B4\uB3C4 \uC804\uCCB4 \uB0B4\uC6A9\uC774 \uB5A0\uC62C\uB77C\uC57C \uD1B5\uACFC" },
  { id: "rule-default-2", text: '"\uC54C \uAC83 \uAC19\uC740\uB370"\uB294 \uC2E4\uD328' }
];
function defaultData() {
  return {
    version: SCHEMA_VERSION,
    config: { ...DEFAULT_CONFIG },
    rules: DEFAULT_RULES.map((r) => ({ ...r })),
    nodes: {},
    ui: { collapsed: { graduated: true } }
  };
}
function normalizeAttempt(raw) {
  return {
    id: String(raw.id ?? ""),
    day: String(raw.day ?? ""),
    at: Number(raw.at ?? 0),
    passCount: Number(raw.passCount ?? 0),
    cycle: Number(raw.cycle ?? 1),
    answer: String(raw.answer ?? ""),
    verdict: raw.verdict === "pass" ? "pass" : "fail"
  };
}
function normalizeNode(raw) {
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
    attempts: Array.isArray(raw.attempts) ? raw.attempts.map(normalizeAttempt) : [],
    draft: String(raw.draft ?? ""),
    missing: Boolean(raw.missing)
  };
}
function migrate(raw) {
  if (!raw || typeof raw !== "object") return defaultData();
  const data = raw;
  const version = Number(data.version ?? 0);
  if (version > SCHEMA_VERSION) {
    console.warn(`[review-cycle] \uB354 \uC0C8\uB85C\uC6B4 \uBC84\uC804(${version})\uC758 \uB370\uC774\uD130\uC608\uC694. \uC544\uB294 \uD544\uB4DC\uB9CC \uC77D\uC5B4\uC694.`);
  }
  const nodes = {};
  const rawNodes = data.nodes ?? {};
  for (const [id, n] of Object.entries(rawNodes)) {
    if (n && typeof n === "object") nodes[id] = normalizeNode({ ...n, id });
  }
  const rules = Array.isArray(data.rules) ? data.rules.filter((r) => r && typeof r.text === "string").map((r) => ({ id: String(r.id), text: String(r.text) })) : DEFAULT_RULES.map((r) => ({ ...r }));
  const ui = data.ui ?? {};
  return {
    version: SCHEMA_VERSION,
    config: normalizeConfig(data.config),
    rules,
    nodes,
    ui: { collapsed: { ...ui.collapsed ?? {} } }
  };
}

// src/data/ReviewStore.ts
var ReviewStore = class extends import_obsidian.Events {
  constructor(backend) {
    super();
    this.backend = backend;
    this.saving = Promise.resolve();
  }
  async load() {
    this.data = migrate(await this.backend.load());
  }
  /** 저장 순서가 뒤엉키지 않게 차례로 저장 */
  persist() {
    const snapshot = this.data;
    this.saving = this.saving.then(() => this.backend.save(snapshot)).catch((e) => {
      console.error("[review-cycle] \uC800\uC7A5 \uC2E4\uD328", e);
    });
    return this.saving;
  }
  async commit(notify = true) {
    await this.persist();
    if (notify) this.trigger("changed");
  }
  onChanged(cb) {
    return this.on("changed", cb);
  }
  // ---------- 읽기 ----------
  get config() {
    return this.data.config;
  }
  get rules() {
    return this.data.rules;
  }
  get ui() {
    return this.data.ui;
  }
  allNodes() {
    return Object.values(this.data.nodes);
  }
  getNode(id) {
    return this.data.nodes[id];
  }
  findByPath(path) {
    return this.allNodes().find((n) => n.path === path);
  }
  // ---------- 쓰기 ----------
  async putNodes(nodes, notify = true) {
    if (nodes.length === 0) return;
    const next = { ...this.data.nodes };
    for (const n of nodes) next[n.id] = n;
    this.data = { ...this.data, nodes: next };
    await this.commit(notify);
  }
  async removeNode(id) {
    const next = { ...this.data.nodes };
    delete next[id];
    this.data = { ...this.data, nodes: next };
    await this.commit();
  }
  async setConfig(config) {
    this.data = { ...this.data, config };
    await this.commit();
  }
  async setRules(rules) {
    this.data = { ...this.data, rules };
    await this.commit();
  }
  async setCollapsed(key, collapsed) {
    this.data = { ...this.data, ui: { ...this.data.ui, collapsed: { ...this.data.ui.collapsed, [key]: collapsed } } };
    await this.commit(false);
  }
};

// src/services/NoteGuard.ts
var import_obsidian2 = require("obsidian");
var NoteGuard = class {
  constructor(app, service, nav) {
    this.app = app;
    this.service = service;
    this.nav = nav;
  }
  register(plugin) {
    const guard = this;
    const proto = import_obsidian2.WorkspaceLeaf.prototype;
    const original = proto.openFile;
    proto.openFile = function(file, ...rest) {
      if (guard.blocks(this, file.path)) {
        guard.tell(file.basename);
        return Promise.resolve();
      }
      return original.call(this, file, ...rest);
    };
    plugin.register(() => {
      proto.openFile = original;
    });
    plugin.registerEvent(this.app.workspace.on("file-open", () => this.sweep()));
    plugin.registerEvent(this.service.store.onChanged(() => this.sweep()));
    this.sweep();
  }
  blocks(leaf, path) {
    return this.service.isNoteLocked(path) && !this.nav.canRead(leaf, path);
  }
  tell(title) {
    new import_obsidian2.Notice(`'${title}'\uC740(\uB294) \uC2DC\uD5D8\uC774 \uAC00\uAE4C\uC6CC\uC11C \uC7A0\uACA8 \uC788\uC5B4\uC694. \uD30C\uC77C \uD0D0\uC0C9\uAE30\uC5D0\uC11C \uC6B0\uD074\uB9AD \u2192 '\uC6D0\uBB38 \uC77D\uAE30'\uB85C \uC5F4 \uC218 \uC788\uC5B4\uC694.`);
  }
  /** 잠긴 노트를 보여주고 있는 허락 없는 탭을 빈 탭으로 바꾼다 */
  sweep() {
    const hits = [];
    this.app.workspace.iterateAllLeaves((leaf) => {
      const view = leaf.view;
      if (view instanceof import_obsidian2.FileView && view.file && this.blocks(leaf, view.file.path)) {
        hits.push({ leaf, title: view.file.basename });
      }
    });
    for (const { leaf } of hits) void leaf.setViewState({ type: "empty" });
    if (hits.length > 0) this.tell(hits[0].title);
  }
};

// src/services/NoteSync.ts
var import_obsidian3 = require("obsidian");
var NoteSync = class {
  constructor(app, service) {
    this.app = app;
    this.service = service;
  }
  register(plugin) {
    const vault = this.app.vault;
    plugin.registerEvent(
      vault.on("rename", (file, oldPath) => {
        if (file instanceof import_obsidian3.TFile) void this.service.onFileRenamed(oldPath, file.path, file.basename);
        else if (file instanceof import_obsidian3.TFolder) void this.service.onFolderRenamed(oldPath, file.path);
      })
    );
    const later = (0, import_obsidian3.debounce)(() => void this.reconcile(), 400, true);
    plugin.registerEvent(vault.on("delete", later));
    plugin.registerEvent(vault.on("create", later));
  }
  reconcile() {
    return this.service.reconcile((path) => {
      const f = this.app.vault.getAbstractFileByPath(path);
      return f instanceof import_obsidian3.TFile ? { title: f.basename } : null;
    });
  }
};

// src/services/Notifier.ts
var import_obsidian4 = require("obsidian");
var NoticeNotifier = class {
  dueToday(count) {
    if (count <= 0) return;
    new import_obsidian4.Notice(`\uC624\uB298 \uBCF5\uC2B5 \uC2DC\uD5D8 ${count}\uAC1C\uAC00 \uC5F4\uB838\uC5B4\uC694.`, 8e3);
  }
};
var MultiNotifier = class {
  constructor(targets) {
    this.targets = targets;
  }
  dueToday(count, day) {
    for (const t of this.targets) t.dueToday(count, day);
  }
};

// src/core/day.ts
var MS_PER_HOUR = 36e5;
var MS_PER_DAY = 864e5;
var pad = (n) => String(n).padStart(2, "0");
function toDayKey(ms, dayStartHour) {
  const d = new Date(ms - dayStartHour * MS_PER_HOUR);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function toUtcMs(day) {
  const [y, m, d] = day.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}
function fromUtcMs(ms) {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
function addDays(day, n) {
  return fromUtcMs(toUtcMs(day) + n * MS_PER_DAY);
}
function diffDays(from, to) {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / MS_PER_DAY);
}
function shortDay(day) {
  const [, m, d] = day.split("-").map(Number);
  return `${m}/${d}`;
}

// src/core/rules.ts
function firstDueDay(timing, ctx) {
  return timing === "now" ? ctx.today : addDays(ctx.today, ctx.config.delayedStartDays);
}
function createNode(params, ctx) {
  return {
    id: params.id,
    path: params.path,
    title: params.title,
    status: "active",
    passCount: 0,
    failStreak: 0,
    dueDay: firstDueDay(params.timing, ctx),
    cycle: 1,
    createdAt: ctx.now,
    updatedAt: ctx.now,
    attempts: [],
    draft: "",
    missing: false
  };
}
function previewOutcome(node, verdict, config) {
  if (verdict === "pass") {
    const nextPass = node.passCount + 1;
    if (nextPass >= passesToGraduate(config)) return { kind: "graduate" };
    const interval = config.passIntervalsDays[node.passCount] ?? config.passIntervalsDays[config.passIntervalsDays.length - 1];
    return { kind: "next", passCount: nextPass, inDays: interval };
  }
  const streak = node.failStreak + 1;
  if (streak >= config.failLimit) return { kind: "verify" };
  return { kind: "retry", inDays: config.failIntervalDays, failStreak: streak };
}
function isDue(node, today) {
  return node.status === "active" && node.dueDay !== null && node.dueDay <= today;
}
function isOriginalLocked(node, today, config) {
  if (node.status !== "active" || node.dueDay === null) return false;
  return diffDays(today, node.dueDay) <= config.lockOriginalDays;
}
function applyVerdict(node, verdict, answer, attemptId, ctx) {
  if (node.status !== "active") {
    throw new Error(`\uC2DC\uD5D8 \uC911\uC774 \uC544\uB2CC \uB178\uB4DC\uC5D0\uB294 \uD310\uC815\uC744 \uB0B4\uB9B4 \uC218 \uC5C6\uC5B4\uC694: ${node.status}`);
  }
  const attempt = {
    id: attemptId,
    day: ctx.today,
    at: ctx.now,
    passCount: node.passCount,
    cycle: node.cycle,
    answer,
    verdict
  };
  const base = {
    ...node,
    attempts: [...node.attempts, attempt],
    draft: "",
    updatedAt: ctx.now
  };
  const outcome = previewOutcome(node, verdict, ctx.config);
  switch (outcome.kind) {
    case "next":
      return { ...base, passCount: outcome.passCount, failStreak: 0, dueDay: addDays(ctx.today, outcome.inDays) };
    case "graduate":
      return { ...base, status: "graduated", passCount: node.passCount + 1, failStreak: 0, dueDay: null };
    case "retry":
      return { ...base, failStreak: outcome.failStreak, dueDay: addDays(ctx.today, outcome.inDays) };
    case "verify":
      return { ...base, status: "verify", failStreak: node.failStreak + 1, dueDay: null };
  }
}
function restartNode(node, timing, ctx) {
  return {
    ...node,
    status: "active",
    passCount: 0,
    failStreak: 0,
    dueDay: firstDueDay(timing, ctx),
    cycle: node.cycle + 1,
    draft: "",
    updatedAt: ctx.now
  };
}

// src/core/queue.ts
function comparePriority(a, b) {
  const tier = (n) => n.passCount > 0 || n.failStreak > 0 ? 0 : 1;
  return tier(a) - tier(b) || (a.dueDay ?? "").localeCompare(b.dueDay ?? "") || a.createdAt - b.createdAt;
}
function countDoneOn(nodes, day) {
  let n = 0;
  for (const node of nodes) for (const a of node.attempts) if (a.day === day) n++;
  return n;
}
function planDay(nodes, today, config) {
  const doneToday = countDoneOn(nodes, today);
  const slots = Math.max(0, config.dailyLimit - doneToday);
  const due = nodes.filter((n) => isDue(n, today)).sort(comparePriority);
  return {
    today,
    limit: config.dailyLimit,
    doneToday,
    available: due.slice(0, slots),
    waiting: due.slice(slots)
  };
}
function timingOf(node, plan) {
  if (node.status !== "active" || !node.dueDay) return { kind: "none" };
  const days = diffDays(plan.today, node.dueDay);
  if (days > 0) return { kind: "in", days };
  const overdueDays = -days;
  if (plan.available.some((n) => n.id === node.id)) return { kind: "today", overdueDays };
  return { kind: "waiting", overdueDays };
}

// src/services/ReviewService.ts
var newId = () => typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
var ReviewService = class {
  constructor(store, clock = Date.now) {
    this.store = store;
    this.clock = clock;
  }
  // ---------- 시간 ----------
  now() {
    return this.clock();
  }
  today() {
    return toDayKey(this.now(), this.store.config.dayStartHour);
  }
  ctx() {
    return { config: this.store.config, today: this.today(), now: this.now() };
  }
  // ---------- 조회 ----------
  get config() {
    return this.store.config;
  }
  nodes() {
    return this.store.allNodes();
  }
  getNode(id) {
    return this.store.getNode(id);
  }
  isRegistered(path) {
    return !!this.store.findByPath(path);
  }
  plan() {
    return planDay(this.nodes(), this.today(), this.config);
  }
  preview(id, verdict) {
    const node = this.getNode(id);
    return node && node.status === "active" ? previewOutcome(node, verdict, this.config) : null;
  }
  /** 이 노트의 원문이 잠겨 있는지 (시험이 가까운 노드) */
  isNoteLocked(path) {
    const node = this.store.findByPath(path);
    return !!node && isOriginalLocked(node, this.today(), this.config);
  }
  /** 지금 이 노드 시험을 볼 수 있는지 */
  examBlock(id) {
    const node = this.getNode(id);
    if (!node) return "unknown";
    if (node.status !== "active") return "not-active";
    if (!isDue(node, this.today())) return "not-due";
    return this.plan().available.some((n) => n.id === id) ? "ok" : "limit";
  }
  // ---------- 등록 / 삭제 ----------
  async register(path, title, timing) {
    const r = await this.registerMany([{ path, title }], timing);
    return r.added > 0 ? "added" : "exists";
  }
  async registerMany(files, timing) {
    const ctx = this.ctx();
    const fresh = files.filter((f) => !this.isRegistered(f.path)).map((f) => createNode({ id: newId(), path: f.path, title: f.title, timing }, ctx));
    await this.store.putNodes(fresh);
    return { added: fresh.length, skipped: files.length - fresh.length };
  }
  async remove(id) {
    await this.store.removeNode(id);
  }
  // ---------- 시험 ----------
  async judge(id, verdict, answer) {
    const node = this.getNode(id);
    if (!node) throw new Error("\uB178\uB4DC\uB97C \uCC3E\uC744 \uC218 \uC5C6\uC5B4\uC694");
    const outcome = previewOutcome(node, verdict, this.config);
    const next = applyVerdict(node, verdict, answer, newId(), this.ctx());
    await this.store.putNodes([next]);
    return { node: next, outcome };
  }
  async restart(id, timing) {
    const node = this.getNode(id);
    if (!node) return;
    await this.store.putNodes([restartNode(node, timing, this.ctx())]);
  }
  /** 적는 중인 설명 자동 저장. 목록은 다시 그리지 않는다. */
  async saveDraft(id, draft) {
    const node = this.getNode(id);
    if (!node || node.draft === draft) return;
    await this.store.putNodes([{ ...node, draft }], false);
  }
  // ---------- 노트 동기화 ----------
  async onFileRenamed(oldPath, newPath, newTitle) {
    const node = this.store.findByPath(oldPath);
    if (node) await this.store.putNodes([{ ...node, path: newPath, title: newTitle, missing: false }]);
  }
  async onFolderRenamed(oldPrefix, newPrefix) {
    const changed = this.nodes().filter((n) => n.path.startsWith(oldPrefix + "/")).map((n) => ({ ...n, path: newPrefix + n.path.slice(oldPrefix.length) }));
    await this.store.putNodes(changed);
  }
  /** exists(path)로 실제 노트가 있는지 확인해 missing 표시를 맞춘다 */
  async reconcile(exists) {
    const changed = [];
    for (const n of this.nodes()) {
      const file = exists(n.path);
      const missing = !file;
      const title = file?.title ?? n.title;
      if (missing !== n.missing || title !== n.title) changed.push({ ...n, missing, title });
    }
    await this.store.putNodes(changed);
  }
  // ---------- 규칙 문장 ----------
  get rules() {
    return this.store.rules;
  }
  async addRule(text) {
    const t = text.trim();
    if (t) await this.store.setRules([...this.store.rules, { id: newId(), text: t }]);
  }
  async updateRule(id, text) {
    const t = text.trim();
    if (!t) return;
    await this.store.setRules(this.store.rules.map((r) => r.id === id ? { ...r, text: t } : r));
  }
  async removeRule(id) {
    await this.store.setRules(this.store.rules.filter((r) => r.id !== id));
  }
  // ---------- 설정 ----------
  async updateConfig(patch) {
    await this.store.setConfig(normalizeConfig({ ...this.config, ...patch }));
  }
};

// src/settings/SettingsTab.ts
var import_obsidian5 = require("obsidian");
var ReviewSettingTab = class extends import_obsidian5.PluginSettingTab {
  constructor(app, plugin, service) {
    super(app, plugin);
    this.service = service;
  }
  display() {
    const el = this.containerEl;
    el.empty();
    const c = this.service.config;
    this.number("\uD558\uB8E8 \uCD5C\uB300 \uC2DC\uD5D8 \uC218", "\uCCAB \uC2DC\uD5D8\uACFC \uC7AC\uC2DC\uD5D8\uC744 \uD569\uCE5C \uC218\uC608\uC694. \uB118\uCE58\uB294 \uB178\uB4DC\uB294 \uB2E4\uC74C \uB0A0\uB85C \uBC00\uB824\uC694.", "dailyLimit", 1);
    this.number("\uC0C8\uB85C \uBC30\uC6B4 \uB178\uD2B8\uC758 \uCCAB \uC2DC\uD5D8", "'\uBA70\uCE60 \uB4A4'\uB85C \uB4F1\uB85D\uD558\uAC70\uB098 \uC7AC\uC2DC\uD5D8\uD560 \uB54C \uBA70\uCE60 \uB4A4\uC5D0 \uBCFC\uC9C0.", "delayedStartDays", 1);
    new import_obsidian5.Setting(el).setName("\uD1B5\uACFC \uD6C4 \uB2E4\uC74C \uC2DC\uD5D8\uAE4C\uC9C0 (\uC77C)").setDesc("\uC27C\uD45C\uB85C \uC5EC\uB7EC \uAC1C\uB97C \uC801\uC73C\uBA74 \uB2E8\uACC4\uAC00 \uB298\uC5B4\uB098\uC694. 7 \u2192 2\uBC88 \uD1B5\uACFC\uB85C \uC878\uC5C5, 7, 14 \u2192 3\uBC88 \uD1B5\uACFC\uB85C \uC878\uC5C5.").addText(
      (t) => t.setValue(c.passIntervalsDays.join(", ")).onChange(async (v) => {
        const days = v.split(/[,\s]+/).map((x) => Number(x)).filter((x) => Number.isInteger(x) && x >= 1);
        if (days.length > 0) await this.service.updateConfig({ passIntervalsDays: days });
      })
    );
    this.number("\uBD88\uD569\uACA9 \uD6C4 \uC7AC\uC2DC\uD5D8 (\uC77C \uB4A4)", "", "failIntervalDays", 1);
    this.number("\uAC80\uC99D\uC73C\uB85C \uB118\uC5B4\uAC00\uB294 \uC5F0\uC18D \uC2E4\uD328 \uD69F\uC218", "\uD55C \uB2E8\uACC4 \uC548\uC5D0\uC11C \uC5F0\uC18D\uC73C\uB85C \uC774\uB9CC\uD07C \uC2E4\uD328\uD558\uBA74 \uAC80\uC99D\uC73C\uB85C \uAC00\uC694. \uD1B5\uACFC\uD558\uBA74 0\uC73C\uB85C \uB3CC\uC544\uAC00\uC694.", "failLimit", 1);
    this.number(
      "\uC6D0\uBB38 \uC7A0\uAE08 (\uC2DC\uD5D8 \uBA70\uCE60 \uC804\uBD80\uD130)",
      "\uC2DC\uD5D8\uAE4C\uC9C0 \uB0A8\uC740 \uC77C\uC218\uAC00 \uC774 \uAC12 \uC774\uD558\uC774\uBA74 \uC6D0\uBB38 \uB178\uD2B8\uB97C \uADF8\uB0E5 \uC5F4 \uC218 \uC5C6\uC5B4\uC694. \uD30C\uC77C \uD0D0\uC0C9\uAE30\uC5D0\uC11C \uC6B0\uD074\uB9AD \u2192 '\uC6D0\uBB38 \uC77D\uAE30'\uB85C\uB9CC \uC5F4\uB824\uC694. 0\uC774\uBA74 \uC2DC\uD5D8 \uB2F9\uC77C\uBD80\uD130.",
      "lockOriginalDays",
      0
    );
    new import_obsidian5.Setting(el).setName("\uD558\uB8E8\uAC00 \uBC14\uB00C\uB294 \uC2DC\uAC01").setDesc("\uC774 \uC2DC\uAC01 \uC804\uAE4C\uC9C0\uB294 \uC804\uB0A0\uB85C \uCCD0\uC694. \uC0C8\uBCBD\uC5D0 \uACF5\uBD80\uD574\uB3C4 \uAC19\uC740 \uB0A0\uB85C \uC7A1\uD788\uAC8C.").addDropdown((d) => {
      for (let h = 0; h < 24; h++) d.addOption(String(h), `${h}\uC2DC`);
      d.setValue(String(c.dayStartHour)).onChange(async (v) => this.service.updateConfig({ dayStartHour: Number(v) }));
    });
    new import_obsidian5.Setting(el).setName("\uC624\uB298 \uC2DC\uD5D8 \uC54C\uB9BC").setDesc("\uC635\uC2DC\uB514\uC5B8\uC744 \uCF24 \uB54C\uC640 \uB0A0\uC9DC\uAC00 \uBC14\uB014 \uB54C \uC624\uB298 \uBCFC \uC2DC\uD5D8 \uC218\uB97C \uC54C\uB824\uC918\uC694.").addToggle((t) => t.setValue(c.notifyOnStart).onChange(async (v) => this.service.updateConfig({ notifyOnStart: v })));
    el.createEl("p", {
      text: "\uBCF5\uC2B5 \uAE30\uB85D\uC740 \uC774 \uBCFC\uD2B8\uC758 .obsidian/plugins/review-cycle/data.json \uC5D0 \uC800\uC7A5\uB3FC\uC694. \uD50C\uB7EC\uADF8\uC778\uC744 \uC5C5\uB370\uC774\uD2B8\uD560 \uB54C \uC774 \uD30C\uC77C\uC740 \uC9C0\uC6B0\uC9C0 \uB9C8\uC138\uC694.",
      cls: "setting-item-description"
    });
  }
  number(name, desc, key, min) {
    new import_obsidian5.Setting(this.containerEl).setName(name).setDesc(desc).addText((t) => {
      t.inputEl.type = "number";
      t.inputEl.min = String(min);
      t.inputEl.addClass("rv-setting-number");
      t.setValue(String(this.service.config[key])).onChange(async (v) => {
        const n = Number(v);
        if (Number.isInteger(n) && n >= min) await this.service.updateConfig({ [key]: n });
      });
    });
  }
};

// src/ui/ExamView.ts
var import_obsidian7 = require("obsidian");

// src/ui/labels.ts
function sectionKeys(config) {
  const keys = [];
  for (let i = 0; i < passesToGraduate(config); i++) keys.push(`pass${i}`);
  keys.push("verify", "graduated");
  return keys;
}
function sectionOf(node, config) {
  if (node.status !== "active") return node.status;
  return `pass${Math.min(node.passCount, passesToGraduate(config) - 1)}`;
}
function sectionTitle(key) {
  if (key === "verify") return "\uAC80\uC99D";
  if (key === "graduated") return "\uC878\uC5C5";
  return `${key.slice(4)}\uBC88 \uD1B5\uACFC`;
}
function timingText(t) {
  switch (t.kind) {
    case "today":
      return t.overdueDays > 0 ? `\uC624\uB298 \xB7 ${t.overdueDays}\uC77C \uBC00\uB9BC` : "\uC624\uB298";
    case "waiting":
      return "\uB300\uAE30 \xB7 \uC624\uB298 \uD55C\uB3C4 \uCD08\uACFC";
    case "in":
      return `${t.days}\uC77C \uB0A8\uC74C`;
    case "none":
      return "";
  }
}
function outcomeButtonText(o, fallback) {
  if (!o) return fallback;
  switch (o.kind) {
    case "next":
      return `\uD1B5\uACFC \xB7 ${o.inDays}\uC77C \uB4A4`;
    case "graduate":
      return "\uD1B5\uACFC \xB7 \uC878\uC5C5";
    case "retry":
      return `\uBD88\uD569\uACA9 \xB7 ${o.inDays}\uC77C \uB4A4`;
    case "verify":
      return "\uBD88\uD569\uACA9 \xB7 \uAC80\uC99D\uC73C\uB85C";
  }
}
function outcomeResultText(o, today) {
  switch (o.kind) {
    case "next":
      return `\uD1B5\uACFC\uD588\uC5B4\uC694. ${shortDay(addDays(today, o.inDays))}\uC5D0 \uB2E4\uC2DC \uBD10\uC694.`;
    case "graduate":
      return "\uD1B5\uACFC\uD574\uC11C \uC878\uC5C5\uD588\uC5B4\uC694.";
    case "retry":
      return `\uBD88\uD569\uACA9\uC774\uC5D0\uC694. ${shortDay(addDays(today, o.inDays))}\uC5D0 \uB2E4\uC2DC \uBD10\uC694.`;
    case "verify":
      return "\uC5F0\uC18D\uC73C\uB85C \uC2E4\uD328\uD574\uC11C \uAC80\uC99D\uC73C\uB85C \uC62E\uACBC\uC5B4\uC694. \uC9C0\uB09C \uC124\uBA85\uC744 \uBCF4\uACE0 \uACE0\uCE5C \uB4A4 \uC7AC\uC2DC\uD5D8\uC744 \uB20C\uB7EC\uC8FC\uC138\uC694.";
  }
}
function examStageText(node) {
  const parts = [`${node.passCount}\uBC88 \uD1B5\uACFC`];
  parts.push(node.failStreak > 0 ? `\uC7AC\uC2DC\uD5D8 \xB7 \uC2E4\uD328 ${node.failStreak}` : node.attempts.length === 0 ? "\uCCAB \uC2DC\uD5D8" : "\uC2DC\uD5D8");
  if (node.cycle > 1) parts.push(`${node.cycle}\uD68C\uCC28`);
  return parts.join(" \xB7 ");
}
function firstDueText(dueDay, today) {
  if (!dueDay) return "";
  return dueDay <= today ? "\uC624\uB298 \uC2DC\uD5D8" : `${shortDay(dueDay)} \uCCAB \uC2DC\uD5D8`;
}
function attemptHeader(a) {
  return `${shortDay(a.day)} \xB7 ${a.passCount}\uBC88 \uD1B5\uACFC \uB2E8\uACC4 \xB7 ${a.verdict === "pass" ? "\uD1B5\uACFC" : "\uBD88\uD569\uACA9"}`;
}

// src/ui/Navigator.ts
var import_obsidian6 = require("obsidian");
var VIEW_LIST = "review-cycle-list";
var VIEW_EXAM = "review-cycle-exam";
var PLUGIN_ID = "review-cycle";
var ICON = "repeat";
var Navigator = class {
  constructor(app) {
    this.app = app;
    /** 잠긴 원문이라도 이 탭에서는 읽어도 된다고 허락한 것 (탭 → 노트 경로) */
    this.readable = /* @__PURE__ */ new WeakMap();
  }
  /** 이 탭에서 이 노트를 읽도록 허락했는지 */
  canRead(leaf, path) {
    return this.readable.get(leaf) === path;
  }
  /** 복습 목록은 오른쪽 사이드바의 자기 탭에 연다 */
  async revealList() {
    const ws = this.app.workspace;
    let leaf = ws.getLeavesOfType(VIEW_LIST)[0] ?? null;
    if (!leaf) {
      leaf = ws.getRightLeaf(false);
      if (!leaf) return;
      await leaf.setViewState({ type: VIEW_LIST, active: true });
    }
    await ws.revealLeaf(leaf);
  }
  /** 시험은 넓게 쓰도록 가운데 영역의 탭으로 연다 (열려 있으면 재사용) */
  async openExam(nodeId) {
    const ws = this.app.workspace;
    const leaf = ws.getLeavesOfType(VIEW_EXAM)[0] ?? ws.getLeaf("tab");
    await leaf.setViewState({ type: VIEW_EXAM, active: true, state: { nodeId } });
    await ws.revealLeaf(leaf);
  }
  async closeExam(leaf) {
    leaf.detach();
    await this.revealList();
  }
  /**
   * 원문 노트 열기. split=true 면 옆에 나눠서 연다 (시험 화면을 유지한 채 비교)
   * 사용자가 직접 고른 동작이므로 잠긴 원문이라도 연다.
   */
  async openNote(path, split = false) {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof import_obsidian6.TFile)) {
      new import_obsidian6.Notice("\uC6D0\uBCF8 \uB178\uD2B8\uB97C \uCC3E\uC744 \uC218 \uC5C6\uC5B4\uC694.");
      return;
    }
    const leaf = split ? this.app.workspace.getLeaf("split", "vertical") : this.app.workspace.getLeaf(false);
    this.readable.set(leaf, file.path);
    await leaf.openFile(file);
  }
  openSettings() {
    const setting = this.app.setting;
    setting?.open();
    setting?.openTabById(PLUGIN_ID);
  }
};

// src/ui/ExamView.ts
var ExamView = class extends import_obsidian7.ItemView {
  constructor(leaf, host) {
    super(leaf);
    this.host = host;
    this.nodeId = null;
    this.phase = "write";
    this.answer = "";
    this.result = null;
    /** 판정한 날 (결과 문구의 날짜 계산용) */
    this.resultDay = "";
    this.saveDraft = (0, import_obsidian7.debounce)(() => this.flushDraft(), 600, true);
  }
  getViewType() {
    return VIEW_EXAM;
  }
  getIcon() {
    return ICON;
  }
  getDisplayText() {
    const node = this.node();
    return node ? `\uC2DC\uD5D8 \xB7 ${node.title}` : "\uBCF5\uC2B5 \uC2DC\uD5D8";
  }
  getState() {
    return { nodeId: this.nodeId ?? void 0 };
  }
  async setState(state, result) {
    const s = state ?? {};
    if (s.nodeId && (s.nodeId !== this.nodeId || this.phase === "done")) {
      await this.flushDraft();
      this.nodeId = s.nodeId;
      this.phase = "write";
      this.result = null;
      this.answer = this.node()?.draft ?? "";
    }
    await super.setState(state, result);
    this.render();
  }
  async onOpen() {
    this.render();
  }
  async onClose() {
    await this.flushDraft();
  }
  node() {
    return this.nodeId ? this.host.service.getNode(this.nodeId) : void 0;
  }
  async flushDraft() {
    if (this.nodeId && this.phase !== "done" && this.node()?.status === "active") {
      await this.host.service.saveDraft(this.nodeId, this.answer);
    }
  }
  // ---------- 그리기 ----------
  render() {
    const root = this.contentEl;
    root.empty();
    root.addClass("rv-exam-wrap");
    const page = root.createDiv({ cls: "rv-exam" });
    const node = this.node();
    const bar = page.createDiv({ cls: "rv-exam-bar" });
    const back = bar.createEl("button", { cls: "rv-btn rv-btn-ghost" });
    (0, import_obsidian7.setIcon)(back.createSpan({ cls: "rv-btn-icon" }), "arrow-left");
    back.createSpan({ text: "\uBAA9\uB85D" });
    back.onclick = () => void this.backToList();
    if (this.phase === "done" && this.result) {
      this.renderDone(page, this.result);
      return;
    }
    if (!node) {
      this.renderBlocked(page, "\uC774 \uB178\uB4DC\uB294 \uBCF5\uC2B5 \uBAA9\uB85D\uC5D0 \uC5C6\uC5B4\uC694.");
      return;
    }
    bar.createSpan({ text: examStageText(node), cls: "rv-muted" });
    const block = this.host.service.examBlock(node.id);
    if (block !== "ok") {
      const why = {
        unknown: "\uC774 \uB178\uB4DC\uB294 \uBCF5\uC2B5 \uBAA9\uB85D\uC5D0 \uC5C6\uC5B4\uC694.",
        "not-active": "\uC9C0\uAE08\uC740 \uC2DC\uD5D8 \uB2E8\uACC4\uAC00 \uC544\uB2C8\uC5D0\uC694. \uBAA9\uB85D\uC5D0\uC11C \uC7AC\uC2DC\uD5D8\uC744 \uB20C\uB7EC\uC8FC\uC138\uC694.",
        "not-due": "\uC544\uC9C1 \uC2DC\uD5D8 \uB0A0\uC774 \uC544\uB2C8\uC5D0\uC694.",
        limit: `\uC624\uB298 \uBCFC \uC218 \uC788\uB294 \uC2DC\uD5D8(${this.host.service.config.dailyLimit}\uAC1C)\uC744 \uB2E4 \uBD24\uC5B4\uC694. \uB0B4\uC77C \uB2E4\uC2DC \uC5F4\uB824\uC694.`
      }[block];
      page.createDiv({ text: node.title, cls: "rv-exam-title" });
      this.renderBlocked(page, why);
      return;
    }
    page.createDiv({ text: node.title, cls: "rv-exam-title" });
    this.renderRules(page);
    if (this.phase === "write") this.renderWrite(page);
    else this.renderJudge(page, node);
  }
  renderRules(page) {
    const rules = this.host.service.rules;
    if (rules.length === 0) return;
    const box = page.createDiv({ cls: "rv-exam-rules" });
    box.createSpan({ text: "\uD1B5\uACFC \uAE30\uC900", cls: "rv-exam-rules-label" });
    const ol = box.createEl("ol");
    for (const r of rules) ol.createEl("li", { text: r.text });
  }
  renderWrite(page) {
    const ta = page.createEl("textarea", {
      cls: "rv-answer",
      attr: {
        placeholder: "\uC81C\uBAA9\uB9CC \uBCF4\uACE0 \uC544\uB294 \uB300\uB85C \uC124\uBA85\uD574 \uBCF4\uC138\uC694",
        "aria-label": "\uC124\uBA85",
        spellcheck: "false",
        autocorrect: "off",
        autocapitalize: "off"
      }
    });
    ta.spellcheck = false;
    ta.value = this.answer;
    const err = page.createDiv({ cls: "rv-error" });
    const foot = page.createDiv({ cls: "rv-exam-foot" });
    const status = foot.createSpan({ text: this.answer ? "\uC790\uB3D9 \uC800\uC7A5\uB428" : "", cls: "rv-muted" });
    const right = foot.createDiv({ cls: "rv-exam-foot-right" });
    right.createSpan({ text: "Ctrl + Enter", cls: "rv-hint" });
    const submit = right.createEl("button", { text: "\uC81C\uCD9C", cls: "rv-btn mod-cta" });
    const grow = () => {
      ta.style.height = "auto";
      ta.style.height = `${Math.max(ta.scrollHeight + 2, 240)}px`;
    };
    ta.oninput = () => {
      this.answer = ta.value;
      err.setText("");
      status.setText("\uC800\uC7A5 \uC911\u2026");
      this.saveDraft();
      window.setTimeout(() => status.setText("\uC790\uB3D9 \uC800\uC7A5\uB428"), 700);
      grow();
    };
    const doSubmit = async () => {
      if (!ta.value.trim()) {
        err.setText("\uC124\uBA85\uC744 \uBA3C\uC800 \uC801\uC5B4\uC8FC\uC138\uC694.");
        ta.focus();
        return;
      }
      this.answer = ta.value;
      await this.flushDraft();
      this.phase = "judge";
      this.render();
    };
    submit.onclick = () => void doSubmit();
    ta.onkeydown = (e) => {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        void doSubmit();
      }
    };
    window.requestAnimationFrame(() => {
      grow();
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    });
  }
  renderJudge(page, node) {
    page.createDiv({ text: this.answer, cls: "rv-answer-view" });
    page.createDiv({ text: "\uC774 \uC124\uBA85\uC744 \uC77D\uACE0 \uC804\uCCB4 \uB0B4\uC6A9\uC774 \uB5A0\uC624\uB974\uB098\uC694?", cls: "rv-exam-question" });
    const foot = page.createDiv({ cls: "rv-exam-foot" });
    const left = foot.createDiv({ cls: "rv-exam-foot-left" });
    const open = left.createEl("button", { cls: "rv-btn" });
    (0, import_obsidian7.setIcon)(open.createSpan({ cls: "rv-btn-icon" }), "external-link");
    open.createSpan({ text: "\uC6D0\uBB38 \uC5F4\uAE30" });
    open.onclick = () => void this.host.nav.openNote(node.path, true);
    left.createEl("button", { text: "\uC124\uBA85 \uACE0\uCE58\uAE30", cls: "rv-btn rv-btn-ghost" }).onclick = () => {
      this.phase = "write";
      this.render();
    };
    const right = foot.createDiv({ cls: "rv-exam-foot-right" });
    const svc = this.host.service;
    const fail = right.createEl("button", { text: outcomeButtonText(svc.preview(node.id, "fail"), "\uBD88\uD569\uACA9"), cls: "rv-btn rv-verdict-fail" });
    const pass = right.createEl("button", { text: outcomeButtonText(svc.preview(node.id, "pass"), "\uD1B5\uACFC"), cls: "rv-btn rv-verdict-pass" });
    fail.onclick = () => void this.decide("fail");
    pass.onclick = () => void this.decide("pass");
  }
  async decide(verdict) {
    const node = this.node();
    if (!node) return;
    const today = this.host.service.today();
    const { outcome } = await this.host.service.judge(node.id, verdict, this.answer);
    this.result = { outcome, title: node.title };
    this.phase = "done";
    this.answer = "";
    this.resultDay = today;
    this.render();
  }
  renderDone(page, r) {
    page.createDiv({ text: r.title, cls: "rv-exam-title" });
    const card = page.createDiv({ cls: `rv-result is-${r.outcome.kind}` });
    card.setText(outcomeResultText(r.outcome, this.resultDay || this.host.service.today()));
    const plan = this.host.service.plan();
    const foot = page.createDiv({ cls: "rv-exam-foot" });
    foot.createSpan({ text: `\uC624\uB298 ${plan.doneToday} / ${plan.limit}`, cls: "rv-muted" });
    const right = foot.createDiv({ cls: "rv-exam-foot-right" });
    right.createEl("button", { text: "\uBAA9\uB85D\uC73C\uB85C", cls: "rv-btn" }).onclick = () => void this.backToList();
    const next = plan.available[0];
    if (next) {
      right.createEl("button", { text: `\uB2E4\uC74C \uC2DC\uD5D8 (${plan.available.length}\uAC1C \uB0A8\uC74C)`, cls: "rv-btn mod-cta" }).onclick = () => void this.host.nav.openExam(next.id);
    }
  }
  renderBlocked(page, message) {
    page.createDiv({ text: message, cls: "rv-blocked" });
  }
  async backToList() {
    await this.flushDraft();
    await this.host.nav.closeExam(this.leaf);
  }
};

// src/ui/ListView.ts
var import_obsidian13 = require("obsidian");

// src/ui/components/RetestPopover.ts
var import_obsidian8 = require("obsidian");
var current = null;
function closeRetestPopover() {
  current?.close();
  current = null;
}
function toggleRetestPopover(owner, trigger, delayedDays, onPick) {
  if (current?.owner === owner) {
    closeRetestPopover();
    return;
  }
  closeRetestPopover();
  const el = owner.createDiv({ cls: "rv-pop", attr: { role: "dialog", "aria-label": "\uC7AC\uC2DC\uD5D8 \uC2DC\uC810" } });
  const pick = (timing) => {
    closeRetestPopover();
    onPick(timing);
  };
  el.createEl("button", { text: "\uBC14\uB85C", cls: "rv-pop-btn" }).onclick = () => pick("now");
  el.createEl("button", { text: `${delayedDays}\uC77C \uB4A4`, cls: "rv-pop-btn" }).onclick = () => pick("delayed");
  const x = el.createEl("button", { cls: "rv-pop-btn rv-pop-x", attr: { "aria-label": "\uB2EB\uAE30" } });
  (0, import_obsidian8.setIcon)(x, "x");
  x.onclick = () => closeRetestPopover();
  const doc = owner.doc;
  const onDown = (e) => {
    const t = e.target;
    if (!el.contains(t) && !trigger.contains(t)) closeRetestPopover();
  };
  const onKey = (e) => {
    if (e.key === "Escape") closeRetestPopover();
  };
  doc.addEventListener("mousedown", onDown, true);
  doc.addEventListener("keydown", onKey, true);
  current = {
    owner,
    close: () => {
      doc.removeEventListener("mousedown", onDown, true);
      doc.removeEventListener("keydown", onKey, true);
      el.remove();
    }
  };
}

// src/ui/components/NodeRow.ts
var import_obsidian11 = require("obsidian");

// src/ui/modals/ConfirmModal.ts
var import_obsidian9 = require("obsidian");
function confirmAction(app, opts) {
  return new Promise((resolve) => {
    let decided = false;
    const modal = new class extends import_obsidian9.Modal {
      onOpen() {
        this.titleEl.setText(opts.title);
        this.contentEl.createEl("p", { text: opts.message, cls: "rv-confirm-text" });
        const row = this.contentEl.createDiv({ cls: "rv-confirm-actions" });
        row.createEl("button", { text: "\uCDE8\uC18C", cls: "rv-btn" }).onclick = () => this.close();
        const ok = row.createEl("button", { text: opts.confirmText, cls: "rv-btn" });
        if (opts.danger) ok.addClass("mod-warning");
        else ok.addClass("mod-cta");
        ok.onclick = () => {
          decided = true;
          resolve(true);
          this.close();
        };
      }
      onClose() {
        this.contentEl.empty();
        if (!decided) resolve(false);
      }
    }(app);
    modal.open();
  });
}

// src/ui/host.ts
async function confirmAndRemove(host, node) {
  const n = node.attempts.length;
  const ok = await confirmAction(host.app, {
    title: "\uBCF5\uC2B5\uC5D0\uC11C \uBE84\uAE4C\uC694?",
    message: `'${node.title}'\uC744(\uB97C) \uBCF5\uC2B5 \uBAA9\uB85D\uC5D0\uC11C \uBE8D\uB2C8\uB2E4.${n > 0 ? ` \uC801\uC5B4\uB454 \uC124\uBA85 \uAE30\uB85D ${n}\uAC1C\uB3C4 \uD568\uAED8 \uC9C0\uC6CC\uC838\uC694.` : ""} \uB178\uD2B8\uB294 \uADF8\uB300\uB85C \uB0A8\uC544\uC694.`,
    confirmText: "\uC0AD\uC81C",
    danger: true
  });
  if (ok) await host.service.remove(node.id);
  return ok;
}

// src/ui/modals/HistoryModal.ts
var import_obsidian10 = require("obsidian");
var HistoryModal = class extends import_obsidian10.Modal {
  constructor(app, node, nav) {
    super(app);
    this.node = node;
    this.nav = nav;
  }
  onOpen() {
    this.modalEl.addClass("rv-history-modal");
    this.titleEl.setText(`${this.node.title} \xB7 \uAE30\uB85D ${this.node.attempts.length}\uAC1C`);
    const c = this.contentEl;
    const top = c.createDiv({ cls: "rv-history-top" });
    top.createSpan({ text: "\uC9C0\uB09C \uC124\uBA85\uC744 \uC6D0\uBB38\uACFC \uBE44\uAD50\uD574\uC11C \uACE0\uCCD0\uBCF4\uC138\uC694.", cls: "rv-muted" });
    const open = top.createEl("button", { text: "\uC6D0\uBB38 \uC5F4\uAE30", cls: "rv-btn" });
    open.onclick = () => {
      this.close();
      void this.nav.openNote(this.node.path, true);
    };
    if (this.node.attempts.length === 0) {
      c.createDiv({ text: "\uC544\uC9C1 \uC801\uC740 \uC124\uBA85\uC774 \uC5C6\uC5B4\uC694.", cls: "rv-muted rv-history-empty" });
      return;
    }
    const cycles = [...new Set(this.node.attempts.map((a) => a.cycle))].sort((a, b) => b - a);
    for (const cycle of cycles) {
      if (cycles.length > 1) c.createDiv({ text: `${cycle}\uD68C\uCC28`, cls: "rv-history-cycle" });
      for (const a of this.node.attempts.filter((x) => x.cycle === cycle)) {
        const card = c.createDiv({ cls: "rv-history-card" });
        card.createDiv({ text: attemptHeader(a), cls: `rv-history-head is-${a.verdict}` });
        card.createDiv({ text: a.answer || "(\uBE48 \uC124\uBA85)", cls: "rv-answer-view rv-history-answer" });
      }
    }
  }
  onClose() {
    this.contentEl.empty();
  }
};

// src/ui/components/NodeRow.ts
function renderNodeRow(parent, node, plan, host) {
  const row = parent.createDiv({ cls: "rv-row", attr: { "data-id": node.id } });
  const title = row.createDiv({ cls: "rv-row-title" });
  title.createSpan({ text: node.title, cls: "rv-row-name", attr: { title: node.path } });
  if (node.missing) title.createSpan({ text: "\uB178\uD2B8 \uC5C6\uC74C", cls: "rv-tag rv-tag-warn" });
  const actions = row.createDiv({ cls: "rv-row-actions" });
  const button = (text, cls = "") => actions.createEl("button", { text, cls: `rv-btn rv-btn-small ${cls}` });
  const remove = () => void confirmAndRemove(host, node);
  const history = () => new HistoryModal(host.app, node, host.nav).open();
  if (node.status === "active") {
    const t = timingOf(node, plan);
    const label = actions.createSpan({ cls: `rv-timing is-${t.kind}` });
    label.setText(timingText(t) + (node.failStreak > 0 ? ` \xB7 \uC2E4\uD328 ${node.failStreak}` : ""));
    if (t.kind === "today") {
      button("\uC2DC\uD5D8 \uBCF4\uAE30").onclick = () => void host.nav.openExam(node.id);
    }
    const del = actions.createEl("button", { cls: "rv-icon-btn", attr: { "aria-label": "\uC0AD\uC81C" } });
    (0, import_obsidian11.setIcon)(del, "trash-2");
    del.onclick = remove;
  } else {
    if (node.status === "verify") button(`\uAE30\uB85D ${node.attempts.length}\uAC1C`).onclick = history;
    const retest = button("\uC7AC\uC2DC\uD5D8");
    retest.onclick = () => toggleRetestPopover(row, retest, host.service.config.delayedStartDays, (timing) => {
      void host.service.restart(node.id, timing);
    });
    button("\uC0AD\uC81C", "rv-danger").onclick = remove;
  }
  row.addEventListener("contextmenu", (e) => {
    const menu = new import_obsidian11.Menu();
    menu.addItem((i) => i.setTitle("\uB178\uD2B8 \uC5F4\uAE30").setIcon("file-text").onClick(() => void host.nav.openNote(node.path)));
    menu.addItem((i) => i.setTitle(`\uAE30\uB85D \uBCF4\uAE30 (${node.attempts.length})`).setIcon("history").onClick(history));
    menu.addSeparator();
    menu.addItem((i) => i.setTitle("\uBCF5\uC2B5\uC5D0\uC11C \uBE7C\uAE30").setIcon("trash-2").onClick(remove));
    menu.showAtMouseEvent(e);
  });
}

// src/ui/components/RulesPanel.ts
var import_obsidian12 = require("obsidian");
var RulesPanel = class {
  constructor(parent, service) {
    this.parent = parent;
    this.service = service;
    this.editing = null;
  }
  render() {
    const box = this.parent.createDiv({ cls: "rv-rules" });
    const head = box.createDiv({ cls: "rv-rules-head" });
    head.createSpan({ text: "\uD1B5\uACFC \uAE30\uC900", cls: "rv-rules-title" });
    const add = head.createEl("button", { cls: "rv-btn rv-btn-small" });
    (0, import_obsidian12.setIcon)(add.createSpan({ cls: "rv-btn-icon" }), "plus");
    add.createSpan({ text: "\uADDC\uCE59 \uCD94\uAC00" });
    add.onclick = () => this.startEdit("new", box);
    const list = box.createEl("ol", { cls: "rv-rules-list" });
    for (const rule of this.service.rules) {
      const li = list.createEl("li", { cls: "rv-rule" });
      li.createSpan({ text: rule.text, cls: "rv-rule-text" });
      const tools = li.createSpan({ cls: "rv-rule-tools" });
      const edit = tools.createEl("button", { cls: "rv-icon-btn", attr: { "aria-label": "\uADDC\uCE59 \uACE0\uCE58\uAE30" } });
      (0, import_obsidian12.setIcon)(edit, "pencil");
      edit.onclick = () => this.startEdit(rule.id, box);
      const del = tools.createEl("button", { cls: "rv-icon-btn", attr: { "aria-label": "\uADDC\uCE59 \uBE7C\uAE30" } });
      (0, import_obsidian12.setIcon)(del, "x");
      del.onclick = () => void this.service.removeRule(rule.id);
    }
    if (this.service.rules.length === 0) {
      box.createDiv({ text: "\uC544\uC9C1 \uADDC\uCE59\uC774 \uC5C6\uC5B4\uC694. \uD310\uC815\uD560 \uB54C \uBCFC \uAE30\uC900\uC744 \uC801\uC5B4\uB450\uC138\uC694.", cls: "rv-muted" });
    }
  }
  startEdit(target, box) {
    if (this.editing) return;
    this.editing = target;
    const current2 = target === "new" ? "" : this.service.rules.find((r) => r.id === target)?.text ?? "";
    const form = box.createDiv({ cls: "rv-rule-form" });
    const input = form.createEl("textarea", {
      attr: {
        placeholder: "\uC608: \uC608\uC2DC \uCF54\uB4DC\uAE4C\uC9C0 \uB5A0\uC62C\uB77C\uC57C \uD1B5\uACFC",
        rows: "1",
        spellcheck: "false",
        autocorrect: "off",
        autocapitalize: "off"
      }
    });
    input.value = current2;
    input.spellcheck = false;
    const grow = () => {
      input.style.height = "auto";
      input.style.height = `${input.scrollHeight + 2}px`;
    };
    const save = form.createEl("button", { text: "\uC800\uC7A5", cls: "rv-btn rv-btn-small mod-cta" });
    const cancel = form.createEl("button", { text: "\uCDE8\uC18C", cls: "rv-btn rv-btn-small" });
    const err = box.createDiv({ cls: "rv-error" });
    const done = () => {
      this.editing = null;
      form.remove();
      err.remove();
    };
    const commit = async () => {
      const text = input.value.replace(/\s*\n\s*/g, " ").trim();
      if (!text) {
        err.setText("\uADDC\uCE59 \uB0B4\uC6A9\uC744 \uC801\uC5B4\uC8FC\uC138\uC694.");
        return;
      }
      this.editing = null;
      if (target === "new") await this.service.addRule(text);
      else await this.service.updateRule(target, text);
    };
    save.onclick = () => void commit();
    cancel.onclick = done;
    input.oninput = () => {
      err.setText("");
      grow();
    };
    input.onkeydown = (e) => {
      if (e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        void commit();
      }
      if (e.key === "Escape") done();
    };
    window.requestAnimationFrame(() => {
      grow();
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    });
  }
};

// src/ui/ListView.ts
var ListView = class extends import_obsidian13.ItemView {
  constructor(leaf, host) {
    super(leaf);
    this.host = host;
  }
  getViewType() {
    return VIEW_LIST;
  }
  getDisplayText() {
    return "\uBCF5\uC2B5";
  }
  getIcon() {
    return ICON;
  }
  async onOpen() {
    this.registerEvent(this.host.service.store.onChanged(() => this.render()));
    this.render();
  }
  async onClose() {
    closeRetestPopover();
  }
  render() {
    closeRetestPopover();
    const { service } = this.host;
    const plan = service.plan();
    const root = this.contentEl;
    root.empty();
    root.addClass("rv-list");
    const head = root.createDiv({ cls: "rv-list-head" });
    head.createSpan({ text: "\uBCF5\uC2B5", cls: "rv-list-title" });
    const right = head.createDiv({ cls: "rv-list-head-right" });
    right.createSpan({ text: `\uC624\uB298 ${plan.doneToday} / ${plan.limit}`, cls: "rv-today-count" });
    const gear = right.createEl("button", { cls: "rv-icon-btn", attr: { "aria-label": "\uC124\uC815" } });
    (0, import_obsidian13.setIcon)(gear, "settings");
    gear.onclick = () => this.host.nav.openSettings();
    new RulesPanel(root, service).render();
    const nodes = service.nodes();
    if (nodes.length === 0) {
      const empty = root.createDiv({ cls: "rv-empty" });
      empty.createDiv({ text: "\uCCAB \uB178\uB4DC\uB97C \uB4F1\uB85D\uD574 \uBCF4\uC138\uC694", cls: "rv-empty-title" });
      empty.createDiv({
        text: "\uB178\uD2B8\uB97C \uC6B0\uD074\uB9AD\uD574\uC11C '\uBCF5\uC2B5 \uB4F1\uB85D \xB7 \uBC14\uB85C \uC2DC\uD5D8' \uB610\uB294 '\uBCF5\uC2B5 \uB4F1\uB85D \xB7 \uBA70\uCE60 \uB4A4'\uB97C \uB204\uB974\uBA74 \uC5EC\uAE30\uC5D0 \uB098\uD0C0\uB098\uC694.",
        cls: "rv-muted"
      });
      return;
    }
    const grouped = /* @__PURE__ */ new Map();
    for (const key of sectionKeys(service.config)) grouped.set(key, []);
    for (const n of nodes) grouped.get(sectionOf(n, service.config))?.push(n);
    for (const [key, list] of grouped) this.renderSection(root, key, sortSection(key, list, plan), plan);
  }
  renderSection(root, key, list, plan) {
    const store = this.host.service.store;
    const collapsed = store.ui.collapsed[key] ?? false;
    const section = root.createDiv({ cls: `rv-section${collapsed ? " is-collapsed" : ""}` });
    const head = section.createDiv({ cls: "rv-section-head", attr: { role: "button", tabindex: "0" } });
    (0, import_obsidian13.setIcon)(head.createSpan({ cls: "rv-section-chevron" }), "chevron-down");
    head.createSpan({ text: sectionTitle(key), cls: "rv-section-title" });
    head.createSpan({ text: String(list.length), cls: "rv-section-count" });
    const toggle = () => {
      const next = !section.hasClass("is-collapsed");
      section.toggleClass("is-collapsed", next);
      void store.setCollapsed(key, next);
    };
    head.onclick = toggle;
    head.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggle();
      }
    };
    const body = section.createDiv({ cls: "rv-section-body" });
    if (list.length === 0) body.createDiv({ text: "\uBE44\uC5B4 \uC788\uC5B4\uC694", cls: "rv-muted rv-section-empty" });
    for (const node of list) renderNodeRow(body, node, plan, this.host);
  }
};
function sortSection(key, list, plan) {
  if (key === "verify" || key === "graduated") return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
  const order = /* @__PURE__ */ new Map();
  [...plan.available, ...plan.waiting].forEach((n, i) => order.set(n.id, i));
  return [...list].sort((a, b) => {
    const oa = order.get(a.id) ?? Infinity;
    const ob = order.get(b.id) ?? Infinity;
    if (oa !== ob) return oa - ob;
    return (a.dueDay ?? "").localeCompare(b.dueDay ?? "") || a.createdAt - b.createdAt;
  });
}

// src/ui/menus.ts
var import_obsidian14 = require("obsidian");
var isNote = (f) => f instanceof import_obsidian14.TFile && f.extension === "md";
function registerEntryPoints(plugin, host) {
  const { service } = host;
  const delayedLabel = () => `${service.config.delayedStartDays}\uC77C \uB4A4`;
  const registerOne = async (file, timing) => {
    const r = await service.register(file.path, file.basename, timing);
    if (r === "exists") {
      new import_obsidian14.Notice(`'${file.basename}'\uC740(\uB294) \uC774\uBBF8 \uBCF5\uC2B5\uC5D0 \uC788\uC5B4\uC694.`);
      return;
    }
    const node = service.nodes().find((n) => n.path === file.path);
    new import_obsidian14.Notice(`'${file.basename}' \uBCF5\uC2B5 \uB4F1\uB85D \xB7 ${firstDueText(node?.dueDay ?? null, service.today())}`);
  };
  const addSingle = (menu, file, fromExplorer) => {
    const node = service.nodes().find((n) => n.path === file.path);
    if (node) {
      if (fromExplorer && service.isNoteLocked(file.path)) {
        menu.addItem(
          (i) => i.setTitle("\uC6D0\uBB38 \uC77D\uAE30").setIcon("book-open").setSection("open").onClick(() => void host.nav.openNote(file.path))
        );
      }
      menu.addItem(
        (i) => i.setTitle("\uBCF5\uC2B5\uC5D0\uC11C \uBE7C\uAE30").setIcon("trash-2").setSection("action").onClick(() => void confirmAndRemove(host, node))
      );
      return;
    }
    menu.addItem(
      (i) => i.setTitle("\uBCF5\uC2B5 \uB4F1\uB85D \xB7 \uBC14\uB85C \uC2DC\uD5D8").setIcon("repeat").setSection("action").onClick(() => void registerOne(file, "now"))
    );
    menu.addItem(
      (i) => i.setTitle(`\uBCF5\uC2B5 \uB4F1\uB85D \xB7 ${delayedLabel()}`).setIcon("calendar-clock").setSection("action").onClick(() => void registerOne(file, "delayed"))
    );
  };
  plugin.registerEvent(
    plugin.app.workspace.on("file-menu", (menu, file) => {
      if (isNote(file)) addSingle(menu, file, true);
    })
  );
  plugin.registerEvent(
    plugin.app.workspace.on("editor-menu", (menu, _editor, info) => {
      if (isNote(info.file)) addSingle(menu, info.file, false);
    })
  );
  plugin.registerEvent(
    plugin.app.workspace.on("files-menu", (menu, files) => {
      const notes = files.filter(isNote);
      if (notes.length === 0) return;
      const run = async (timing) => {
        const r = await service.registerMany(notes.map((f) => ({ path: f.path, title: f.basename })), timing);
        new import_obsidian14.Notice(`${r.added}\uAC1C \uBCF5\uC2B5 \uB4F1\uB85D${r.skipped > 0 ? ` \xB7 ${r.skipped}\uAC1C\uB294 \uC774\uBBF8 \uC788\uC5B4\uC694` : ""}`);
      };
      menu.addItem(
        (i) => i.setTitle(`\uB178\uD2B8 ${notes.length}\uAC1C \uBCF5\uC2B5 \uB4F1\uB85D \xB7 \uBC14\uB85C \uC2DC\uD5D8`).setIcon("repeat").setSection("action").onClick(() => void run("now"))
      );
      menu.addItem(
        (i) => i.setTitle(`\uB178\uD2B8 ${notes.length}\uAC1C \uBCF5\uC2B5 \uB4F1\uB85D \xB7 ${delayedLabel()}`).setIcon("calendar-clock").setSection("action").onClick(() => void run("delayed"))
      );
    })
  );
  const activeNote = () => {
    const f = plugin.app.workspace.getActiveFile();
    return isNote(f) && !service.isRegistered(f.path) ? f : null;
  };
  plugin.addCommand({
    id: "register-now",
    name: "\uD604\uC7AC \uB178\uD2B8 \uBCF5\uC2B5 \uB4F1\uB85D \xB7 \uBC14\uB85C \uC2DC\uD5D8",
    checkCallback: (checking) => {
      const f = activeNote();
      if (f && !checking) void registerOne(f, "now");
      return !!f;
    }
  });
  plugin.addCommand({
    id: "register-delayed",
    name: "\uD604\uC7AC \uB178\uD2B8 \uBCF5\uC2B5 \uB4F1\uB85D \xB7 \uBA70\uCE60 \uB4A4",
    checkCallback: (checking) => {
      const f = activeNote();
      if (f && !checking) void registerOne(f, "delayed");
      return !!f;
    }
  });
  plugin.addCommand({ id: "open-list", name: "\uBCF5\uC2B5 \uBAA9\uB85D \uC5F4\uAE30", callback: () => void host.nav.revealList() });
  plugin.addCommand({
    id: "start-today",
    name: "\uC624\uB298 \uBCF5\uC2B5 \uC2DC\uD5D8 \uC2DC\uC791",
    callback: () => {
      const next = service.plan().available[0];
      if (next) void host.nav.openExam(next.id);
      else new import_obsidian14.Notice("\uC624\uB298 \uBCFC \uC2DC\uD5D8\uC774 \uC5C6\uC5B4\uC694.");
    }
  });
}

// src/main.ts
var ReviewCyclePlugin = class extends import_obsidian15.Plugin {
  constructor() {
    super(...arguments);
    this.statusEl = null;
    this.lastDay = "";
  }
  async onload() {
    this.store = new ReviewStore({
      load: () => this.loadData(),
      save: (data) => this.saveData(data)
    });
    await this.store.load();
    this.service = new ReviewService(this.store);
    this.nav = new Navigator(this.app);
    this.notifier = new MultiNotifier([new NoticeNotifier()]);
    this.registerView(VIEW_LIST, (leaf) => new ListView(leaf, this));
    this.registerView(VIEW_EXAM, (leaf) => new ExamView(leaf, this));
    this.addSettingTab(new ReviewSettingTab(this.app, this, this.service));
    this.addRibbonIcon(ICON, "\uBCF5\uC2B5 \uBAA9\uB85D \uC5F4\uAE30", () => void this.nav.revealList());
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
      this.registerInterval(window.setInterval(() => this.checkDayChange(), 6e4));
    });
  }
  onunload() {
  }
  checkDayChange() {
    const today = this.service.today();
    if (today === this.lastDay) return;
    this.lastDay = today;
    this.store.trigger("changed");
    if (this.service.config.notifyOnStart) this.notifyToday();
  }
  notifyToday() {
    const plan = this.service.plan();
    this.notifier.dueToday(plan.available.length, plan.today);
  }
  updateStatus() {
    if (!this.statusEl) return;
    const n = this.service.plan().available.length;
    this.statusEl.setText(n > 0 ? `\uBCF5\uC2B5 ${n}` : "\uBCF5\uC2B5 0");
    this.statusEl.setAttr("aria-label", `\uC624\uB298 \uBCFC \uBCF5\uC2B5 \uC2DC\uD5D8 ${n}\uAC1C`);
  }
};
