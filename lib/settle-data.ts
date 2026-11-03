import {
  DEMO,
  TODAY,
  depositStateOf,
  ownsOrder,
  rentOrdersData,
  saleOrdersData,
  type OrderRole,
  type PayMethod,
  type RentOrder,
  type SaleOrder,
} from "@/lib/orders-data";

/**
 * 结算管理不维护独立账户与提现：租售店铺是平台的业务模块，
 * 资金往来全部由订单上的对账单 / 押金 / 代理结算单驱动，这里只做汇总与查询视图。
 */

export type AnyOrder = RentOrder | SaleOrder;

/** 结算单类型 */
export type BillType = "货款对账" | "租金对账" | "押金" | "代理结算";
export const billTypes: BillType[] = ["货款对账", "租金对账", "押金", "代理结算"];

/** 结算单状态（已按当前角色视角归一） */
export type BillState =
  | "toConfirm"
  | "disputed"
  | "toPay"
  | "partial"
  | "settled"
  | "holding"
  | "refunded";

export const billStateOrder: BillState[] = [
  "toConfirm",
  "disputed",
  "toPay",
  "partial",
  "holding",
  "settled",
  "refunded",
];

export const billStateMeta: Record<BillState, { label: string; cls: string }> = {
  toConfirm: { label: "待确认", cls: "bg-amber-50 text-amber-700 ring-amber-200" },
  disputed: { label: "有异议", cls: "bg-rose-50 text-rose-700 ring-rose-200" },
  toPay: { label: "待付款", cls: "bg-sky-50 text-sky-700 ring-sky-200" },
  partial: { label: "部分到账", cls: "bg-sky-50 text-sky-700 ring-sky-200" },
  holding: { label: "押金占用中", cls: "bg-violet-50 text-violet-700 ring-violet-200" },
  settled: { label: "已结清", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  refunded: { label: "已退还", cls: "bg-muted text-muted-foreground ring-border" },
};

/** 应收 / 应付方向（相对当前角色） */
export type Direction = "receivable" | "payable";

export type Bill = {
  id: string;
  type: BillType;
  direction: Direction;
  state: BillState;
  /** 谁需要在当前状态下动作：me = 当前角色 */
  actor: "me" | "them" | "none";
  amount: number;
  /** 已到账 / 已付金额 */
  paid: number;
  /** 对方名称与角色 */
  party: string;
  partyRole: string;
  period?: string;
  due?: string;
  createdAt: string;
  updatedAt: string;
  note?: string;
  order: AnyOrder;
};

/** 账单明细（资金流水） */
export type LedgerKind = "货款" | "租金" | "押金" | "退押金" | "押金扣除" | "代理货款";

export type LedgerEntry = {
  id: string;
  at: string;
  kind: LedgerKind;
  /** 相对当前角色：in 收入 / out 支出 */
  flow: "in" | "out";
  amount: number;
  party: string;
  method?: PayMethod | string;
  ref?: string;
  billNo?: string;
  state: "已到账" | "待确认";
  order: AnyOrder;
};

function collectorOf(o: AnyOrder) {
  return o.provider ?? o.seller;
}

function roleLabelOf(name: string) {
  if (name === DEMO.seller) return "商家";
  if (name === DEMO.buyer) return "买/租方";
  if (name === DEMO.provider) return "服务商";
  return "";
}

function partyFor(o: AnyOrder, role: OrderRole, other: "buyer" | "collector" | "seller" | "provider") {
  const name =
    other === "buyer"
      ? o.buyer
      : other === "collector"
        ? collectorOf(o)
        : other === "seller"
          ? o.seller
          : (o.provider ?? "");
  return { party: name, partyRole: roleLabelOf(name) || (other === "buyer" ? "买/租方" : other === "provider" ? "服务商" : "商家") };
}

function ownedOrders(role: OrderRole): AnyOrder[] {
  return [...rentOrdersData, ...saleOrdersData].filter((o) => ownsOrder(o, role));
}

/** 当前角色是否为买方付款的收款方（自营商家 / 代理服务商） */
function isCollector(o: AnyOrder, role: OrderRole) {
  return role === "provider" ? Boolean(o.provider) : role === "seller" && !o.provider;
}

export function billsFor(role: OrderRole): Bill[] {
  const list: Bill[] = [];

  for (const o of ownedOrders(role)) {
    if (o.status === "cancelled") continue;
    const collector = isCollector(o, role);

    // 1. 对账单：买方 ↔ 收款方
    if (role === "buyer" || collector) {
      const direction: Direction = role === "buyer" ? "payable" : "receivable";
      const p = role === "buyer" ? partyFor(o, role, "collector") : partyFor(o, role, "buyer");
      for (const s of o.statements ?? []) {
        const paid = (o.payments ?? [])
          .filter((x) => x.statementNo === s.no && x.state === "已到账")
          .reduce((n, x) => n + x.amount, 0);
        const pending = (o.payments ?? []).some((x) => x.statementNo === s.no && x.state === "待确认");
        let state: BillState;
        let actor: Bill["actor"];
        if (s.state === "待确认") {
          state = "toConfirm";
          actor = role === "buyer" ? "me" : "them";
        } else if (s.state === "有异议") {
          state = "disputed";
          actor = role === "buyer" ? "them" : "me";
        } else if (paid >= s.amount) {
          state = "settled";
          actor = "none";
        } else if (paid > 0 || pending) {
          state = "partial";
          actor = pending ? (role === "buyer" ? "them" : "me") : role === "buyer" ? "me" : "them";
        } else {
          state = "toPay";
          actor = role === "buyer" ? "me" : "them";
        }
        list.push({
          id: s.no,
          type: o.kind === "rent" ? "租金对账" : "货款对账",
          direction,
          state,
          actor,
          amount: s.amount,
          paid,
          ...p,
          period: s.period ?? (o.kind === "rent" ? `第 ${s.seq} 期` : undefined),
          due: s.settleDue,
          createdAt: s.createdAt,
          updatedAt: s.repliedAt ?? s.createdAt,
          note: s.note,
          order: o,
        });
      }
    }

    // 2. 押金：买方 ↔ 收款方（仅租赁）
    if (o.kind === "rent" && (role === "buyer" || collector)) {
      const ds = depositStateOf(o);
      if (ds) {
        const total = o.deposit * o.quantity;
        const p = role === "buyer" ? partyFor(o, role, "collector") : partyFor(o, role, "buyer");
        const map: Record<string, [BillState, Bill["actor"], number]> = {
          待缴纳: ["toPay", role === "buyer" ? "me" : "them", 0],
          待确认: ["toConfirm", role === "buyer" ? "them" : "me", 0],
          已收讫: ["holding", "none", total],
          已退还: ["refunded", "none", total],
          已扣除: ["settled", "none", total],
        };
        const [state, actor, paid] = map[ds];
        list.push({
          id: o.depositPayment?.no ?? `YJ-${o.id}`,
          type: "押金",
          direction: role === "buyer" ? "payable" : "receivable",
          state,
          actor,
          amount: total,
          paid,
          ...p,
          period: `${o.startDate} ~ ${o.returnDate ?? o.dueDate}`,
          createdAt: o.depositPayment?.at ?? o.createdAt,
          updatedAt: o.depositRefundedAt ?? o.depositSettlement?.at ?? o.depositPayment?.at ?? o.updatedAt,
          note:
            o.depositSettlement?.kind === "扣除后退还"
              ? `扣除 ¥${o.depositSettlement.deductAmount.toLocaleString()}，退还 ¥${o.depositSettlement.refundAmount.toLocaleString()}`
              : o.depositSettlement?.kind,
          order: o,
        });
      }
    }

    // 3. 代理结算单：委托商家 ↔ 服务商
    if (o.sellerSettle && o.provider && (role === "seller" || role === "provider")) {
      const ss = o.sellerSettle;
      const direction: Direction = role === "seller" ? "receivable" : "payable";
      const p = role === "seller" ? partyFor(o, role, "provider") : partyFor(o, role, "seller");
      const stateMap: Record<typeof ss.state, [BillState, Bill["actor"]]> = {
        待服务商确认: ["toConfirm", role === "provider" ? "me" : "them"],
        有异议: ["disputed", role === "seller" ? "me" : "them"],
        待付款: ["toPay", role === "provider" ? "me" : "them"],
        已结算: ["settled", "none"],
      };
      const [state, actor] = stateMap[ss.state];
      list.push({
        id: ss.no,
        type: "代理结算",
        direction,
        state,
        actor,
        amount: ss.payable,
        paid: ss.state === "已结算" ? ss.payable : 0,
        ...p,
        due: ss.settleDue,
        createdAt: ss.createdAt,
        updatedAt: ss.settledAt ?? ss.confirmedAt ?? ss.createdAt,
        note: `底价货款 ¥${ss.goodsAmount.toLocaleString()} + 转付运费 ¥${ss.freight.toLocaleString()}；服务商留存服务费 ¥${ss.serviceFee.toLocaleString()}`,
        order: o,
      });
    }
  }

  return list.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
}

export function ledgerFor(role: OrderRole): LedgerEntry[] {
  const list: LedgerEntry[] = [];

  for (const o of ownedOrders(role)) {
    const collector = isCollector(o, role);
    const buyerSide = role === "buyer";

    if (buyerSide || collector) {
      const party = buyerSide ? collectorOf(o) : o.buyer;
      const flow: LedgerEntry["flow"] = buyerSide ? "out" : "in";
      for (const p of o.payments ?? []) {
        list.push({
          id: p.no,
          at: p.at,
          kind: o.kind === "rent" ? "租金" : "货款",
          flow,
          amount: p.amount,
          party,
          method: p.method,
          ref: p.ref,
          billNo: p.statementNo,
          state: p.state,
          order: o,
        });
      }
      if (o.kind === "rent") {
        if (o.depositPayment) {
          list.push({
            id: o.depositPayment.no,
            at: o.depositPayment.at,
            kind: "押金",
            flow,
            amount: o.depositPayment.amount,
            party,
            method: o.depositPayment.method,
            ref: o.depositPayment.ref,
            state: o.depositPayment.state,
            order: o,
          });
        }
        const ds = o.depositSettlement;
        if (ds) {
          if (ds.refundAmount > 0)
            list.push({
              id: `TY-${o.id}`,
              at: ds.at,
              kind: "退押金",
              flow: buyerSide ? "in" : "out",
              amount: ds.refundAmount,
              party,
              method: ds.refundVia ?? "原路退回",
              state: "已到账",
              order: o,
            });
          if (ds.deductAmount > 0)
            list.push({
              id: `KC-${o.id}`,
              at: ds.at,
              kind: "押金扣除",
              flow,
              amount: ds.deductAmount,
              party,
              method: "押金抵扣",
              ref: ds.reason,
              state: "已到账",
              order: o,
            });
        }
      }
    }

    if (o.sellerSettle?.state === "已结算" && o.provider && (role === "seller" || role === "provider")) {
      const ss = o.sellerSettle;
      list.push({
        id: `${ss.no}-PAY`,
        at: ss.settledAt ?? ss.createdAt,
        kind: "代理货款",
        flow: role === "seller" ? "in" : "out",
        amount: ss.payable,
        party: role === "seller" ? o.provider : o.seller,
        method: ss.method,
        ref: ss.ref,
        billNo: ss.no,
        state: "已到账",
        order: o,
      });
    }
  }

  return list.sort((a, b) => (a.at < b.at ? 1 : -1));
}

/* ---------- 汇总 ---------- */

export const CURRENT_MONTH = TODAY.slice(0, 7);

export function sumBy<T>(list: T[], pick: (x: T) => number) {
  return list.reduce((n, x) => n + pick(x), 0);
}

export function isOverdue(b: Bill) {
  return Boolean(b.due && b.due < TODAY && (b.state === "toPay" || b.state === "partial"));
}

export function billSummary(bills: Bill[]) {
  const open = (d: Direction) =>
    bills.filter((b) => b.direction === d && (b.state === "toPay" || b.state === "partial" || b.state === "toConfirm" || b.state === "disputed"));
  const receivable = sumBy(open("receivable"), (b) => b.amount - b.paid);
  const payable = sumBy(open("payable"), (b) => b.amount - b.paid);
  const mine = bills.filter((b) => b.actor === "me").length;
  const overdue = bills.filter(isOverdue).length;
  const holding = sumBy(
    bills.filter((b) => b.type === "押金" && b.state === "holding"),
    (b) => b.amount,
  );
  const settledThisMonth = sumBy(
    bills.filter((b) => b.state === "settled" && b.updatedAt.startsWith(CURRENT_MONTH)),
    (b) => b.amount,
  );
  return { receivable, payable, mine, overdue, holding, settledThisMonth };
}

export function ledgerSummary(entries: LedgerEntry[]) {
  const done = entries.filter((e) => e.state === "已到账");
  const month = done.filter((e) => e.at.startsWith(CURRENT_MONTH));
  return {
    inTotal: sumBy(done.filter((e) => e.flow === "in"), (e) => e.amount),
    outTotal: sumBy(done.filter((e) => e.flow === "out"), (e) => e.amount),
    inMonth: sumBy(month.filter((e) => e.flow === "in"), (e) => e.amount),
    outMonth: sumBy(month.filter((e) => e.flow === "out"), (e) => e.amount),
    pending: entries.filter((e) => e.state === "待确认").length,
  };
}
