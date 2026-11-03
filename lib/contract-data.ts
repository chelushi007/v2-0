import { useSyncExternalStore } from "react";
import {
  DEMO,
  TODAY,
  actorOf,
  daysBetween,
  ownsOrder,
  rentDays,
  rentOrdersData,
  saleOrdersData,
  settleAmount,
  type Attachment,
  type OrderRole,
  type RentOrder,
  type TimelineItem,
} from "@/lib/orders-data";
import type { AnyOrder } from "@/lib/settle-data";

export type ContractKind = "租赁合同" | "买卖合同";
export const contractKinds: ContractKind[] = ["租赁合同", "买卖合同"];

export type SignMode = "线上" | "线下";

/**
 * 合同状态：
 * - toSign：已发起，等待买/租方电子签署或确认线下合同
 * - active：已生效，履行中
 * - expiring：租赁合同 30 天内到期
 * - overdue：租赁合同已到期但商品尚未归还
 * - done：履行完毕
 * - terminated：订单取消 / 合同终止
 */
export type ContractState = "toSign" | "active" | "expiring" | "overdue" | "done" | "terminated";

export const contractStateOrder: ContractState[] = ["toSign", "active", "expiring", "overdue", "done", "terminated"];

export const contractStateMeta: Record<ContractState, { label: string; cls: string }> = {
  toSign: { label: "待签署", cls: "bg-amber-50 text-amber-700 ring-amber-200" },
  active: { label: "履行中", cls: "bg-sky-50 text-sky-700 ring-sky-200" },
  expiring: { label: "即将到期", cls: "bg-amber-50 text-amber-700 ring-amber-200" },
  overdue: { label: "已逾期", cls: "bg-rose-50 text-rose-700 ring-rose-200" },
  done: { label: "已完成", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  terminated: { label: "已终止", cls: "bg-muted text-muted-foreground ring-border" },
};

export type Renewal = {
  /** 原到期日 */
  from: string;
  /** 申请的新到期日 */
  to: string;
  note?: string;
  state: "requested" | "approved" | "rejected";
  requestedAt: string;
  decidedAt?: string;
  decisionNote?: string;
};

export type Contract = {
  id: string;
  kind: ContractKind;
  order: AnyOrder;
  signMode: SignMode;
  state: ContractState;
  /** 当前待谁处理 */
  actor: "me" | "them" | "none";
  /** 甲方（买/租方）、乙方（出卖/出租方）、代理（服务商） */
  partyA: string;
  partyB: string;
  agent?: string;
  /** 相对当前角色的对方 */
  party: string;
  amount: number;
  term?: { start: string; end: string; days: number };
  /** 距到期天数（仅租赁合同） */
  dueDays?: number;
  depositTotal?: number;
  signedAt?: string;
  file?: Attachment;
  createdAt: string;
  updatedAt: string;
  events: TimelineItem[];
  renewal?: Renewal;
  note?: string;
};

const CONTRACT_WORDS = ["合同", "签署", "签订", "盖章"];

function contractEvents(o: AnyOrder): TimelineItem[] {
  return o.timeline.filter((t) => CONTRACT_WORDS.some((w) => t.label.includes(w)));
}

function signedAtOf(o: AnyOrder): string | undefined {
  if (o.kind === "rent" && o.contractSignedAt) return o.contractSignedAt;
  const ev = [...o.timeline].reverse().find((t) => /签署完成|合同生效|合同归档|完成电子签署|确认线下/.test(t.label));
  return ev?.at;
}

function partyOf(o: AnyOrder, role: OrderRole) {
  if (role === "buyer") return o.provider ?? o.seller;
  if (role === "seller") return o.provider ? `${o.buyer}（${o.provider} 代理）` : o.buyer;
  return `${o.buyer} · 委托 ${o.seller}`;
}

function rawContractsFor(role: OrderRole): Contract[] {
  const list: Contract[] = [];
  for (const o of [...rentOrdersData, ...saleOrdersData]) {
    if (!o.contractNo || !ownsOrder(o, role)) continue;
    const signMode: SignMode = o.contractSign ?? "线上";
    const toSign = o.contractState === "待签署";
    const rent = o.kind === "rent" ? (o as RentOrder) : undefined;
    const dueDays = rent ? daysBetween(TODAY, rent.returnDate ?? rent.dueDate) : undefined;

    let state: ContractState;
    if (o.status === "cancelled") state = "terminated";
    else if (toSign) state = "toSign";
    else if (o.status === "done") state = "done";
    else if (rent && rent.status === "renting" && dueDays !== undefined && dueDays < 0) state = "overdue";
    else if (rent && rent.status === "renting" && dueDays !== undefined && dueDays <= 30) state = "expiring";
    else state = "active";

    // 待签署：买/租方签署或确认；发起方等待
    const actor: Contract["actor"] = state === "toSign" ? (role === "buyer" ? "me" : "them") : "none";
    const signedAt = toSign ? undefined : signedAtOf(o);
    const file: Attachment | undefined =
      rent?.contractFile ??
      (toSign
        ? undefined
        : {
            name: signMode === "线上" ? `${o.contractNo}-电子合同.pdf` : `${o.contractNo}-盖章扫描件.pdf`,
            url: "#",
            uploadedAt: signedAt,
          });

    list.push({
      id: o.contractNo,
      kind: o.kind === "rent" ? "租赁合同" : "买卖合同",
      order: o,
      signMode,
      state,
      actor,
      partyA: o.buyer,
      partyB: o.seller,
      agent: o.provider,
      party: partyOf(o, role),
      amount: settleAmount(o),
      term: rent ? { start: rent.startDate, end: rent.dueDate, days: rentDays(rent) } : undefined,
      dueDays,
      depositTotal: rent ? rent.deposit * rent.quantity : undefined,
      signedAt,
      file,
      createdAt: o.createdAt,
      updatedAt: o.updatedAt,
      events: contractEvents(o),
    });
  }
  return list;
}

/* ---------- 本地操作存储（签署 / 上传扫描件 / 续租 / 终止） ---------- */

type ContractPatch = {
  signed?: { at: string; by: string; mode: SignMode };
  file?: Attachment;
  renewal?: Renewal;
  terminated?: { at: string; reason: string };
  events: TimelineItem[];
};

const patches = new Map<string, ContractPatch>();
const listeners = new Set<() => void>();
let version = 0;

function emit() {
  version += 1;
  listeners.forEach((l) => l());
}

function patchOf(id: string): ContractPatch {
  let p = patches.get(id);
  if (!p) {
    p = { events: [] };
    patches.set(id, p);
  }
  return p;
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useContractVersion() {
  return useSyncExternalStore(
    subscribe,
    () => version,
    () => 0,
  );
}

function stampNow() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** 买/租方完成电子签署，或确认线下合同 */
export function signContract(c: Contract, v: { signer: string; phone?: string; signedAt?: string; note?: string }, by: TimelineItem["by"]) {
  const p = patchOf(c.id);
  const at = stampNow();
  p.signed = { at, by: v.signer, mode: c.signMode };
  p.events.push({
    at,
    label: c.signMode === "线上" ? `${by}（${v.signer}）完成电子签署，合同生效` : `${by}（${v.signer}）确认线下合同，合同归档生效`,
    by,
    note: [v.signedAt && `签署日期 ${v.signedAt}`, v.note].filter(Boolean).join(" · ") || undefined,
  });
  emit();
}

/** 出租 / 出卖方上传盖章扫描件或补充附件 */
export function uploadContractFile(c: Contract, file: Attachment, by: TimelineItem["by"]) {
  const p = patchOf(c.id);
  p.file = { ...file, uploadedAt: stampNow() };
  p.events.push({ at: p.file.uploadedAt!, label: `${by}上传合同附件 ${file.name}`, by });
  emit();
}

/** 承租方申请续租 */
export function requestRenewal(c: Contract, v: { to: string; note?: string }, by: TimelineItem["by"]) {
  const p = patchOf(c.id);
  const at = stampNow();
  p.renewal = { from: c.term?.end ?? TODAY, to: v.to, note: v.note, state: "requested", requestedAt: at };
  p.events.push({ at, label: `${by}申请续租至 ${v.to}`, by, note: v.note });
  emit();
}

/** 出租方 / 代理方处理续租申请 */
export function decideRenewal(c: Contract, approve: boolean, note: string | undefined, by: TimelineItem["by"]) {
  const p = patchOf(c.id);
  if (!p.renewal) return;
  const at = stampNow();
  p.renewal = { ...p.renewal, state: approve ? "approved" : "rejected", decidedAt: at, decisionNote: note };
  p.events.push({
    at,
    label: approve ? `${by}同意续租，合同到期日变更为 ${p.renewal.to}` : `${by}未同意续租申请`,
    by,
    note,
  });
  emit();
}

/** 双方协商终止合同（仅待签署 / 履行中且尚未出场的订单） */
export function terminateContract(c: Contract, reason: string, by: TimelineItem["by"]) {
  const p = patchOf(c.id);
  const at = stampNow();
  p.terminated = { at, reason };
  p.events.push({ at, label: `${by}终止合同`, by, note: reason });
  emit();
}

function applyPatch(c: Contract): Contract {
  const p = patches.get(c.id);
  if (!p) return c;
  let next: Contract = { ...c, events: [...c.events, ...p.events] };
  if (p.signed) {
    next = {
      ...next,
      state: next.state === "toSign" ? "active" : next.state,
      actor: "none",
      signedAt: p.signed.at,
      file: next.file ?? {
        name: c.signMode === "线上" ? `${c.id}-电子合同.pdf` : `${c.id}-盖章扫描件.pdf`,
        url: "#",
        uploadedAt: p.signed.at,
      },
    };
  }
  if (p.file) next = { ...next, file: p.file };
  if (p.renewal) {
    next = { ...next, renewal: p.renewal };
    if (p.renewal.state === "approved" && next.term) {
      const end = p.renewal.to;
      const dueDays = daysBetween(TODAY, end);
      next = {
        ...next,
        term: { ...next.term, end, days: daysBetween(next.term.start, end) },
        dueDays,
        state: dueDays < 0 ? "overdue" : dueDays <= 30 ? "expiring" : "active",
      };
    }
  }
  if (p.terminated) next = { ...next, state: "terminated", actor: "none", note: p.terminated.reason };
  const last = p.events[p.events.length - 1];
  return { ...next, updatedAt: last?.at ?? next.updatedAt };
}

export function contractsFor(role: OrderRole): Contract[] {
  return rawContractsFor(role)
    .map(applyPatch)
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
}

/** 当前角色在合同上可执行的动作 */
export function contractActions(c: Contract, role: OrderRole) {
  const isLessee = role === "buyer";
  // 出租 / 出卖方视角：自营由商家处理，代理由服务商处理
  const isIssuer = role === "provider" ? Boolean(c.order.provider) : role === "seller" ? !c.order.provider : false;
  const canSign = isLessee && c.state === "toSign";
  const canUpload = isIssuer && c.state !== "terminated" && c.signMode === "线下";
  const renewable = c.kind === "租赁合同" && (c.state === "active" || c.state === "expiring" || c.state === "overdue");
  const canRenew = isLessee && renewable && (!c.renewal || c.renewal.state === "rejected");
  const canDecideRenewal = isIssuer && c.renewal?.state === "requested";
  const canTerminate =
    (isLessee || isIssuer) && (c.state === "toSign" || (c.state === "active" && ["toDeposit", "toReconcile", "unpaid"].includes(c.order.status)));
  return { canSign, canUpload, canRenew, canDecideRenewal, canTerminate, isIssuer, isLessee };
}

export function contractSummary(contracts: Contract[]) {
  const inMonth = (d: string) => d.slice(0, 7) === TODAY.slice(0, 7);
  return {
    active: contracts.filter((c) => c.state === "active" || c.state === "expiring" || c.state === "overdue").length,
    toSign: contracts.filter((c) => c.state === "toSign").length,
    mine: contracts.filter((c) => c.actor === "me").length,
    expiring: contracts.filter((c) => c.state === "expiring").length,
    overdue: contracts.filter((c) => c.state === "overdue").length,
    renewals: contracts.filter((c) => c.renewal?.state === "requested").length,
    signedThisMonth: contracts.filter((c) => c.signedAt && inMonth(c.signedAt)).length,
    activeAmount: contracts
      .filter((c) => c.state === "active" || c.state === "expiring" || c.state === "overdue")
      .reduce((n, c) => n + c.amount, 0),
  };
}

export function meName(role: OrderRole) {
  return DEMO[role];
}

export const roleActor = actorOf;
