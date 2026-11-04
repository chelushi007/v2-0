import { TODAY, daysBetween, type OrderRole } from "@/lib/orders-data";
import { billsFor, isOverdue, OPEN_STATES, type Bill } from "@/lib/settle-data";
import { contractsFor, type Contract } from "@/lib/contract-data";
import type { Meta } from "@/lib/ops-data";

const red = "bg-red-50 text-red-700 ring-red-200";
const amber = "bg-amber-50 text-amber-700 ring-amber-200";
const rose = "bg-rose-50 text-rose-700 ring-rose-200";
const blue = "bg-sky-50 text-sky-700 ring-sky-200";
const violet = "bg-violet-50 text-violet-700 ring-violet-200";

const ROLES: OrderRole[] = ["seller", "provider", "buyer"];

/** 停留天数：以最近更新日期计 */
const idleOf = (updatedAt: string) => Math.max(0, daysBetween(updatedAt.slice(0, 10), TODAY));

/* ======================== 结算监控 ======================== */

export type BillFlag = "overdue" | "disputed" | "confirmLag" | "invoiceLag" | "depositHold";

export const billFlagMeta: Record<BillFlag, Meta> = {
  overdue: { label: "逾期未付", cls: red },
  disputed: { label: "对账争议", cls: rose },
  confirmLag: { label: "确认超时", cls: amber },
  invoiceLag: { label: "结清未开票", cls: blue },
  depositHold: { label: "押金滞留", cls: violet },
};

export const billFlagOrder: BillFlag[] = ["overdue", "disputed", "confirmLag", "invoiceLag", "depositHold"];

/** 平台视角需要谁动作 */
export type BillPending = "付款方" | "收款方" | "—";

export type BillMonitorRow = {
  id: string;
  bill: Bill;
  /** 收款方类型：商家自营 / 服务商代理 */
  collectorType: "商家" | "服务商";
  orderKind: "rent" | "sale";
  remaining: number;
  pending: BillPending;
  flags: BillFlag[];
  idleDays: number;
  /** 逾期天数（仅逾期未付） */
  overdueDays: number;
};

/**
 * 全平台结算单：合并三个角色视角，按结算单号去重。
 * 优先保留收款方视角（direction = receivable），付款方 / 收款方名称以 payer / payee 为准，与角色无关。
 */
export function platformBills(): Bill[] {
  const byId = new Map<string, Bill>();
  for (const role of ROLES) {
    for (const b of billsFor(role)) {
      const cur = byId.get(b.id);
      if (!cur || (cur.direction === "payable" && b.direction === "receivable")) byId.set(b.id, b);
    }
  }
  return Array.from(byId.values());
}

function pendingOf(b: Bill): BillPending {
  switch (b.state) {
    case "toConfirm":
      return "付款方";
    case "toPay":
    case "partial":
      return "付款方";
    case "disputed":
    case "paying":
      return "收款方";
    case "holding":
      return b.order.kind === "rent" && ["checking", "done"].includes(b.order.status) ? "收款方" : "—";
    default:
      return "—";
  }
}

export function billMonitorRows(): BillMonitorRow[] {
  return platformBills()
    .map((b) => {
      const idleDays = idleOf(b.updatedAt);
      const remaining = Math.max(0, b.amount - b.paid);
      const flags: BillFlag[] = [];
      const overdueDays = isOverdue(b) && b.due ? -daysBetween(TODAY, b.due) : 0;
      if (isOverdue(b)) flags.push("overdue");
      if (b.state === "disputed") flags.push("disputed");
      if ((b.state === "toConfirm" || b.state === "paying") && idleDays > 3) flags.push("confirmLag");
      if (b.state === "settled" && b.type !== "押金" && (b.invoice.stage === "pending" || b.invoice.stage === "requested") && idleDays > 7)
        flags.push("invoiceLag");
      if (b.type === "押金" && b.state === "holding" && b.order.kind === "rent") {
        const o = b.order;
        const returned = o.returnDate ?? (o.status === "done" || o.status === "checking" ? o.updatedAt.slice(0, 10) : undefined);
        if (returned && daysBetween(returned, TODAY) > 7) flags.push("depositHold");
      }
      return {
        id: b.id,
        bill: b,
        collectorType: b.order.provider ? "服务商" : "商家",
        orderKind: b.order.kind,
        remaining,
        pending: pendingOf(b),
        flags,
        idleDays,
        overdueDays,
      } as BillMonitorRow;
    })
    .sort((a, b) => b.flags.length - a.flags.length || b.bill.updatedAt.localeCompare(a.bill.updatedAt));
}

export function billMonitorSummary(rows: BillMonitorRow[]) {
  const open = rows.filter((r) => OPEN_STATES.includes(r.bill.state));
  const overdue = rows.filter((r) => r.flags.includes("overdue"));
  const disputed = rows.filter((r) => r.flags.includes("disputed"));
  const holding = rows.filter((r) => r.bill.type === "押金" && r.bill.state === "holding");
  const month = TODAY.slice(0, 7);
  const settledMonth = rows.filter((r) => r.bill.state === "settled" && r.bill.updatedAt.startsWith(month));
  const sum = (list: BillMonitorRow[], pick: (r: BillMonitorRow) => number) => list.reduce((n, r) => n + pick(r), 0);
  return {
    total: rows.length,
    openCount: open.length,
    openAmount: sum(open, (r) => r.remaining),
    overdueCount: overdue.length,
    overdueAmount: sum(overdue, (r) => r.remaining),
    disputedCount: disputed.length,
    disputedAmount: sum(disputed, (r) => r.bill.amount),
    holdingAmount: sum(holding, (r) => r.bill.amount),
    holdingStuck: rows.filter((r) => r.flags.includes("depositHold")).length,
    settledMonthAmount: sum(settledMonth, (r) => r.bill.amount),
    abnormal: rows.filter((r) => r.flags.length > 0).length,
  };
}

/* ======================== 合同监控 ======================== */

export type ContractFlag = "uninitiated" | "signLag" | "expiring" | "overdue" | "noFile" | "renewalLag";

export const contractFlagMeta: Record<ContractFlag, Meta> = {
  uninitiated: { label: "成交未发起", cls: violet },
  signLag: { label: "签署超时", cls: amber },
  expiring: { label: "即将到期", cls: amber },
  overdue: { label: "租期逾期", cls: red },
  noFile: { label: "缺少合同文件", cls: rose },
  renewalLag: { label: "续期待处理", cls: blue },
};

export const contractFlagOrder: ContractFlag[] = ["uninitiated", "signLag", "expiring", "overdue", "noFile", "renewalLag"];

export type ContractPending = "甲方（买/租方）" | "乙方（出租/出卖方）" | "代理（服务商）" | "—";

export type ContractMonitorRow = {
  id: string;
  contract: Contract;
  /** 发起方类型 */
  issuerType: "商家" | "服务商";
  orderKind: "rent" | "sale";
  pending: ContractPending;
  flags: ContractFlag[];
  idleDays: number;
};

/** 全平台合同：合并三个角色视角，按合同编号去重，优先保留发起方视角 */
export function platformContracts(): Contract[] {
  const byId = new Map<string, Contract>();
  for (const role of ROLES) {
    for (const c of contractsFor(role)) {
      const cur = byId.get(c.id);
      if (!cur || role !== "buyer") byId.set(c.id, c);
    }
  }
  return Array.from(byId.values());
}

function contractPendingOf(c: Contract): ContractPending {
  const issuer: ContractPending = c.order.provider ? "代理（服务商）" : "乙方（出租/出卖方）";
  if (c.state === "draft") return issuer;
  if (c.state === "toSign") return "甲方（买/租方）";
  if (c.renewal?.state === "requested") return issuer;
  if (c.signMode === "线下" && !c.file && c.state !== "terminated") return issuer;
  return "—";
}

export function contractMonitorRows(): ContractMonitorRow[] {
  return platformContracts()
    .map((c) => {
      const idleDays = idleOf(c.updatedAt);
      const flags: ContractFlag[] = [];
      if (c.state === "draft" && idleDays > 2) flags.push("uninitiated");
      if (c.state === "toSign" && idleDays >= 2) flags.push("signLag");
      if (c.state === "expiring") flags.push("expiring");
      if (c.state === "overdue") flags.push("overdue");
      if (c.signMode === "线下" && !c.file && ["active", "expiring", "overdue", "done"].includes(c.state)) flags.push("noFile");
      if (c.renewal?.state === "requested" && daysBetween(c.renewal.requestedAt.slice(0, 10), TODAY) > 2) flags.push("renewalLag");
      return {
        id: c.id,
        contract: c,
        issuerType: c.order.provider ? "服务商" : "商家",
        orderKind: c.order.kind,
        pending: contractPendingOf(c),
        flags,
        idleDays,
      } as ContractMonitorRow;
    })
    .sort((a, b) => b.flags.length - a.flags.length || b.contract.updatedAt.localeCompare(a.contract.updatedAt));
}

export function contractMonitorSummary(rows: ContractMonitorRow[]) {
  const month = TODAY.slice(0, 7);
  const live = rows.filter((r) => ["active", "expiring", "overdue"].includes(r.contract.state));
  return {
    total: rows.length,
    liveCount: live.length,
    liveAmount: live.reduce((n, r) => n + r.contract.amount, 0),
    toSign: rows.filter((r) => r.contract.state === "toSign").length,
    signLag: rows.filter((r) => r.flags.includes("signLag")).length,
    uninitiated: rows.filter((r) => r.contract.state === "draft").length,
    expiring: rows.filter((r) => r.contract.state === "expiring").length,
    overdue: rows.filter((r) => r.contract.state === "overdue").length,
    noFile: rows.filter((r) => r.flags.includes("noFile")).length,
    renewals: rows.filter((r) => r.contract.renewal?.state === "requested").length,
    signedMonth: rows.filter((r) => r.contract.signedAt?.startsWith(month)).length,
    online: rows.filter((r) => r.contract.signMode === "线上").length,
    abnormal: rows.filter((r) => r.flags.length > 0).length,
  };
}
