// 미리보기 전용: 옵시디언 API 중 화면 코드가 쓰는 부분만 흉내 낸다. 플러그인 빌드에는 들어가지 않는다.
import * as Icons from "lucide-static";

type Opts = { cls?: string | string[]; text?: string; attr?: Record<string, string>; type?: string; value?: string };
const P = HTMLElement.prototype as any;
P.createEl = function (tag: string, o: Opts = {}) {
  const el = document.createElement(tag) as any;
  if (o.cls) el.className = Array.isArray(o.cls) ? o.cls.join(" ") : o.cls;
  if (o.text !== undefined) el.textContent = o.text;
  if (o.attr) for (const [k, v] of Object.entries(o.attr)) el.setAttribute(k, v);
  if (o.type) el.type = o.type;
  if (o.value !== undefined) el.value = o.value;
  this.appendChild(el);
  return el;
};
P.createDiv = function (o: Opts | string = {}) { return this.createEl("div", typeof o === "string" ? { cls: o } : o); };
P.createSpan = function (o: Opts | string = {}) { return this.createEl("span", typeof o === "string" ? { cls: o } : o); };
P.empty = function () { this.innerHTML = ""; };
P.addClass = function (...c: string[]) { this.classList.add(...c.flatMap((x) => x.split(" "))); };
P.removeClass = function (...c: string[]) { this.classList.remove(...c); };
P.toggleClass = function (c: string, v: boolean) { this.classList.toggle(c, v); };
P.hasClass = function (c: string) { return this.classList.contains(c); };
P.setText = function (t: string) { this.textContent = t; };
P.setAttr = function (k: string, v: string) { this.setAttribute(k, v); };
Object.defineProperty(Node.prototype, "doc", { get() { return this.ownerDocument; } });

const pascal = (s: string) => s.split("-").map((p) => p[0].toUpperCase() + p.slice(1)).join("");
const alias: Record<string, string> = { "trash-2": "trash" };
export function setIcon(el: HTMLElement, name: string) {
  const svg = (Icons as any)[pascal(alias[name] ?? name)] as string | undefined;
  el.innerHTML = svg ?? "";
  el.classList.add("svg-icon-host");
}

export function debounce(fn: (...a: any[]) => any, ms: number) {
  let t: any;
  return (...a: any[]) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

export class Events {
  private h: Record<string, ((...a: any[]) => void)[]> = {};
  on(name: string, cb: (...a: any[]) => void) { (this.h[name] ??= []).push(cb); return { name, cb }; }
  trigger(name: string, ...a: any[]) { for (const cb of this.h[name] ?? []) cb(...a); }
}
export class Component { registerEvent(_r: unknown) {} register(_f: unknown) {} registerInterval(n: number) { return n; } }
export class ItemView extends Component {
  containerEl: HTMLElement; contentEl: HTMLElement; leaf: any;
  constructor(leaf: any) { super(); this.leaf = leaf; this.containerEl = document.createElement("div"); this.containerEl.className = "view-content-host"; this.contentEl = (this.containerEl as any).createDiv({ cls: "view-content" }); }
  async setState(_s: unknown, _r: unknown) {}
}
export class Modal {
  app: any; modalEl: HTMLElement; titleEl: HTMLElement; contentEl: HTMLElement; private bg: HTMLElement;
  constructor(app: any) {
    this.app = app;
    this.bg = document.createElement("div"); this.bg.className = "modal-container";
    this.modalEl = (this.bg as any).createDiv({ cls: "modal" });
    this.titleEl = (this.modalEl as any).createDiv({ cls: "modal-title" });
    this.contentEl = (this.modalEl as any).createDiv({ cls: "modal-content" });
  }
  open() { document.body.appendChild(this.bg); (this as any).onOpen?.(); }
  close() { this.bg.remove(); (this as any).onClose?.(); }
}
export class Menu {
  addItem(cb: (i: any) => void) { const i: any = { setTitle: () => i, setIcon: () => i, setSection: () => i, onClick: () => i }; cb(i); return this; }
  addSeparator() { return this; }
  showAtMouseEvent() {}
}
export class Notice { constructor(msg: string) { console.log("[Notice]", msg); } }
export class TFile {}
export class TFolder {}
