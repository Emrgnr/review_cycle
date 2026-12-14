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
var import_obsidian14 = require("obsidian");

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
  notifyOnStart: true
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
    notifyOnStart: typeof c.notifyOnStart === "boolean" ? c.notifyOnStart : DEFAULT_CONFIG.notifyOnStart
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

// src/services/NoteSync.ts
var import_obsidian2 = require("obsidian");
var NoteSync = class {
  constructor(app, service) {
    this.app = app;
    this.service = service;
  }
  register(plugin) {
    const vault = this.app.vault;
    plugin.registerEvent(
      vault.on("rename", (file, oldPath) => {
        if (file instanceof import_obsidian2.TFile) void this.service.onFileRenamed(oldPath, file.path, file.basename);
        else if (file instanceof import_obsidian2.TFolder) void this.service.onFolderRenamed(oldPath, file.path);
      })
    );
    const later = (0, import_obsidian2.debounce)(() => void this.reconcile(), 400, true);
    plugin.registerEvent(vault.on("delete", later));
    plugin.registerEvent(vault.on("create", later));
  }
  reconcile() {
    return this.service.reconcile((path) => {
      const f = this.app.vault.getAbstractFileByPath(path);
      return f instanceof import_obsidian2.TFile ? { title: f.basename } : null;
    });
  }
};

// src/services/Notifier.ts
var import_obsidian3 = require("obsidian");
var NoticeNotifier = class {
  dueToday(count) {
    if (count <= 0) return;
    new import_obsidian3.Notice(`\uC624\uB298 \uBCF5\uC2B5 \uC2DC\uD5D8 ${count}\uAC1C\uAC00 \uC5F4\uB838\uC5B4\uC694.`, 8e3);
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
  if (plan.available.some((n) => n.id === node.id