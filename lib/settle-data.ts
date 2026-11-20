import { useSyncExternalStore } from "react";
import {
  DEMO,
  TODAY,
  depositStateOf,
  ownsOrder,
  rentOrdersData,
  saleOrdersData,
  type Attachment,
  type OrderRole,
  type PayMethod,
  type Payment,
  type RentOrder,
  type SaleOrder,
  type TimelineItem,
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
  | "paying"
  | "partial"
  | "settled"
  | "holding"
  | "refunded";

/** 结算单对外展示的状态：有异议并入待确认、部分到账并入待付款、押金退还并入已完成 */
export const billStateOrder: BillState[] = [
  "toConfirm",
  "toPay",
  "paying",
  "holding",
  "settled",
];

export const billStateMeta: Record<BillState, { label: string; cls: string }> = {
  toConfirm: { label: "待确认", cls: "bg-amber-50 text-amber-700 ring-amber-200" },
  disputed: { label: "待确认", cls: "bg-amber-50 text-amber-700 ring-amber-200" },
  toPay: { label: "待付款", cls: "bg-sky-50 text-sky-700 ring-sky-200" },
  paying: { label: "待确认到账", cls: "bg-amber-50 text-amber-700 ring-amber-200" },
  partial: { label: "待付款", cls: "bg-sky-50 text-sky-700 ring-sky-200" },
  holding: { label: "押金占用中", cls: "bg-violet-50 text-violet-700 ring-violet-200" },
  settled: { label: "已完成", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  refunded: { label: "已完成", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
};

/** 未结清的状态（计入应收 / 应付） */
export const OPEN_STATES: BillState[] = ["toConfirm", "disputed", "toPay", "paying", "partial"];

/** 应收 / 应付方向（相对当前角色） */
export type Direction = "receivable" | "payable";

/** 发票类型 */
export type InvoiceType = "增值税专用发票" | "增值税普通发票" | "电子普通发票";
export const invoiceTypes: InvoiceType[] = ["增值税专用发票", "增值税普通发票", "电子普通发票"];

/**
 * 结算单的开票阶段：
 * - na：押金不属于收入，不开票
 * - locked：对账尚未确认（或先款后货尚未付款），暂不可开票
 * - pending：可开票，等待开票方开具
 * - requested：付款方已提交开票申请
 * - issued：已开票
 * - none：订单约定不开票
 */
export type InvoiceStage = "na" | "locked" | "pending" | "requested" | "issued" | "none";

export const invoiceStageMeta: Record<InvoiceStage, { label: string; cls: string }> = {
  na: { label: "不涉及", cls: "bg-muted text-muted-foreground ring-border" },
  locked: { label: "暂不可开票", cls: "bg-muted text-muted-foreground ring-border" },
  pending: { label: "待开票", cls: "bg-amber-50 text-amber-700 ring-amber-200" },
  requested: { label: "已申请", cls: "bg-sky-50 text-sky-700 ring-sky-200" },
  issued: { label: "已开票", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  none: { label: "不开票", cls: "bg-muted text-muted-foreground ring-border" },
};

export type InvoiceInfo = {
  stage: InvoiceStage;
  /** 为什么暂不可开票 */
  lockReason?: string;
  type?: InvoiceType;
  /** 购买方抬头 / 税号 */
  title?: string;
  taxId?: string;
  bankInfo?: string;
  address?: string;
  email?: string;
  amount?: number;
  no?: string;
  issuedAt?: string;
  requestedAt?: string;
  file?: Attachment;
  note?: string;
};

export type Bill = {
  /** 付款方 / 收款方名称 */
  payer: string;
  payee: string;
  /** 与本结算单相关的支付记录 */
  payments: Payment[];
  invoice: InvoiceInfo;
  /** 结算单自身的流转记录（本地操作追加） */
  events: TimelineItem[];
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
  /** 结算所依据的对账单号（货款 / 租金对账为对账单本身；代理结算为对应的买方对账单；押金无） */
  statementNo?: string;
  /** 对账单中本期各规格数量（用于结算单商品信息） */
  statementLines?: { code: string; quantity: number }[];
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

/**
 * 对账单的开票阶段（货款并行）。
 * 销售：买方付款后或确认对账单后即可申请 / 开具发票；
 * 租赁：承租方确认对账单后即可申请 / 开具发票；
 * 买/租方已在订单上提交开票申请时显示「已申请」。
 */
function statementInvoice(o: AnyOrder, amount: number, confirmed: boolean, settled: boolean): InvoiceInfo {
  if (o.invoice === "不开票") return { stage: "none" };
  if (o.invoice === "已开票" && o.invoiceNo && settled) {
    return {
      stage: "issued",
      type: "增值税专用发票",
      title: o.buyer,
      amount,
      no: o.invoiceNo,
      issuedAt: o.updatedAt.slice(0, 10),
    };
  }
  const unlocked = o.kind === "rent" ? confirmed : confirmed || settled;
  if (unlocked && o.invoiceRequest) {
    return {
      stage: "requested",
      type: o.invoiceRequest.type,
      title: o.invoiceRequest.title,
      taxId: o.invoiceRequest.taxId,
      email: o.invoiceRequest.email,
      amount: o.invoiceRequest.amount || amount,
      requestedAt: o.invoiceRequest.at,
      note: o.invoiceRequest.note,
    };
  }
  return unlocked
    ? { stage: "pending", amount }
    : {
        stage: "locked",
        lockReason: o.kind === "rent" ? "承租方确认对账单后方可开具发票" : "买方付款或确认对账单后方可开具发票",
        amount,
      };
}

function rawBillsFor(role: OrderRole): Bill[] {
  const list: Bill[] = [];

  for (const o of ownedOrders(role)) {
    if (o.status === "cancelled") continue;
    const collector = isCollector(o, role);

    // 1. 对账单：买方 ↔ 收款方
    if (role === "buyer" || collector) {
      const direction: Direction = role === "buyer" ? "payable" : "receivable";
      const p = role === "buyer" ? partyFor(o, role, "collector") : partyFor(o, role, "buyer");
      for (const s of o.statements ?? []) {
        const payments = (o.payments ?? []).filter((x) => x.statementNo === s.no);
        const paid = payments.filter((x) => x.state === "已到账").reduce((n, x) => n + x.amount, 0);
        const pending = payments.some((x) => x.state === "待确认");
        let state: BillState;
        let actor: Bill["actor"];
        if (s.state === "待确认") {
          state = "toConfirm";
          actor = role === "buyer" ? "me" : "them";
        } else if (s.state === "有异议") {
          // 有异议的对账单回到待确认，由出账方重新出单
          state = "toConfirm";
          actor = role === "buyer" ? "them" : "me";
        } else if (paid >= s.amount) {
          state = "settled";
          actor = "none";
        } else if (pending) {
          state = "paying";
          actor = role === "buyer" ? "them" : "me";
        } else if (paid > 0) {
          state = "toPay";
          actor = role === "buyer" ? "me" : "them";
        } else {
          state = "toPay";
          actor = role === "buyer" ? "me" : "them";
        }
        const confirmed = s.state !== "待确认" && s.state !== "有异议";
        list.push({
          id: s.no,
          type: o.kind === "rent" ? "租金对账" : "货款对账",
          direction,
          state,
          actor,
          amount: s.amount,
          paid,
          payer: o.buyer,
          payee: collectorOf(o),
          payments,
          invoice: statementInvoice(o, s.amount, confirmed, state === "settled"),
          events: [],
          ...p,
          period: s.period ?? (o.kind === "rent" ? `第 ${s.seq} 期` : undefined),
          due: s.settleDue,
          createdAt: s.createdAt,
          updatedAt: s.repliedAt ?? s.createdAt,
          note: s.note,
          statementNo: s.no,
          statementLines: s.lines,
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
          已退还: ["settled", "none", total],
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
          payer: o.buyer,
          payee: collectorOf(o),
          payments: o.depositPayment ? [o.depositPayment] : [],
          invoice: { stage: "na", lockReason: "押金为保证金，归还后退还，不属于收入，不开具发票" },
          events: [],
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
      const settled = ss.state === "已结算";
      const confirmed = settled || ss.state === "待付款";
      list.push({
        id: ss.no,
        type: "代理结算",
        direction,
        state,
        actor,
        amount: ss.payable,
        paid: settled ? ss.payable : 0,
        payer: o.provider,
        payee: o.seller,
        // 代理结算依据买方已确认的最新对账单
        statementNo: [...(o.statements ?? [])].reverse().find((x) => x.state === "已确认")?.no,
        payments: settled
          ? [
              {
                no: `${ss.no}-PAY`,
                amount: ss.payable,
                method: ss.method ?? "线下支付",
                at: ss.settledAt ?? ss.createdAt,
                ref: ss.ref,
                state: "已到账",
              },
            ]
          : [],
        invoice: confirmed
          ? { stage: "pending", amount: ss.payable }
          : { stage: "locked", lockReason: "服务商确认代理结算单后，委托商家方可向服务商开具发票" },
        events: [],
        ...p,
        due: ss.settleDue,
        createdAt: ss.createdAt,
        updatedAt: ss.settledAt ?? ss.confirmedAt ?? ss.createdAt,
        note:
          o.feeMode === "serviceFee"
            ? `成交货款扣除 ${o.serviceFeeRate ?? 0}% 服务费后 ¥${ss.goodsAmount.toLocaleString()} + 转付运费 ¥${ss.freight.toLocaleString()}；服务商收取服务费 ¥${ss.serviceFee.toLocaleString()}`
            : `底价货款 ¥${ss.goodsAmount.toLocaleString()} + 转付运费 ¥${ss.freight.toLocaleString()}；服务商留存服务费 ¥${ss.serviceFee.toLocaleString()}`,
        order: o,
      });
    }
  }

  return list.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
}

/* ---------- 结算模块内的本地操作（支付 / 确认到账 / 开票） ----------
 * 原型中订单数据是静态的，这里用一个轻量的外部存储记录在结算单上发生的操作，
 * 并在派生结算单与账单明细时叠加，使结算单与订单履约过程的支付互不冲突。 */

type BillPatch = {
  extraPayments: Payment[];
  /** 已确认到账的本地支付单号 */
  confirmedNos: string[];
  invoice?: InvoiceInfo;
  events: TimelineItem[];
};

const patches = new Map<string, BillPatch>();
const listeners = new Set<() => void>();
let version = 0;

function emit() {
  version += 1;
  listeners.forEach((l) => l());
}

function patchOf(id: string): BillPatch {
  let p = patches.get(id);
  if (!p) {
    p = { extraPayments: [], confirmedNos: [], events: [] };
    patches.set(id, p);
  }
  return p;
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** 订阅结算操作存储，任何操作后触发重新渲染 */
export function useSettleVersion() {
  return useSyncExternalStore(
    subscribe,
    () => version,
    () => 0,
  );
}

export function stampNow() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** 在结算单上发起支付（在线：直接到账；线下：登记后待收款方确认） */
export function payBill(
  bill: Bill,
  v: { amount: number; method: PayMethod; channel?: string; payer: string; ref: string; voucher?: Attachment; note?: string },
  by: TimelineItem["by"],
) {
  const p = patchOf(bill.id);
  const seq = bill.payments.length + 1;
  const online = v.method === "在线支付";
  const payment: Payment = {
    no: `${bill.id}-P${String(seq).padStart(2, "0")}`,
    amount: v.amount,
    method: v.method,
    at: stampNow(),
    ref: online ? `${v.channel ?? "在线支付"}-${Date.now().toString().slice(-8)}` : v.ref || undefined,
    voucher: v.voucher,
    statementNo: bill.id,
    state: online ? "已到账" : "待确认",
  };
  p.extraPayments.push(payment);
  p.events.push({
    at: payment.at,
    label: online
      ? `${by}通过${v.channel ?? "在线支付"}支付 ¥${v.amount.toLocaleString()}，已到账`
      : `${by}登记线下转账 ¥${v.amount.toLocaleString()}，等待${bill.payee}确认到账`,
    by,
    note: [v.payer, v.ref, v.note].filter(Boolean).join(" · ") || undefined,
  });
  emit();
  return payment;
}

/** 收款方确认线下款项到账 */
export function confirmBillPayment(bill: Bill, paymentNo: string, v: { ref?: string; note?: string }, by: TimelineItem["by"]) {
  const p = patchOf(bill.id);
  p.confirmedNos.push(paymentNo);
  const pay = bill.payments.find((x) => x.no === paymentNo);
  p.events.push({
    at: stampNow(),
    label: `${by}确认到账 ¥${(pay?.amount ?? 0).toLocaleString()}`,
    by,
    note: [v.ref, v.note].filter(Boolean).join(" · ") || undefined,
  });
  emit();
}

/** 付款方提交开票申请 */
export function requestInvoice(bill: Bill, v: Omit<InvoiceInfo, "stage" | "requestedAt" | "no" | "issuedAt" | "file">, by: TimelineItem["by"]) {
  const p = patchOf(bill.id);
  p.invoice = { ...bill.invoice, ...v, stage: "requested", requestedAt: stampNow() };
  p.events.push({ at: p.invoice.requestedAt!, label: `${by}提交开票申请（${v.type}）`, by, note: v.title });
  emit();
}

/** 开票方开具发票 */
export function issueInvoice(bill: Bill, v: Omit<InvoiceInfo, "stage" | "requestedAt">, by: TimelineItem["by"]) {
  const p = patchOf(bill.id);
  p.invoice = { ...bill.invoice, ...v, stage: "issued" };
  p.events.push({
    at: stampNow(),
    label: `${by}开具${v.type} ¥${(v.amount ?? bill.amount).toLocaleString()}`,
    by,
    note: v.no ? `发票号码 ${v.no}` : undefined,
  });
  emit();
}

function applyPatch(b: Bill): Bill {
  const p = patches.get(b.id);
  if (!p) return b;
  const payments = [...b.payments, ...p.extraPayments].map((x) =>
    p.confirmedNos.includes(x.no) ? { ...x, state: "已到账" as const } : x,
  );
  const paid = payments.filter((x) => x.state === "已到账").reduce((n, x) => n + x.amount, 0);
  const pending = payments.some((x) => x.state === "待确认");
  const payerSide = b.direction === "payable";

  let state = b.state;
  let actor = b.actor;
  if (b.type === "押金") {
    if (paid >= b.amount) {
      state = "holding";
      actor = "none";
    } else if (pending) {
      state = "toConfirm";
      actor = payerSide ? "them" : "me";
    }
  } else if (p.extraPayments.length || p.confirmedNos.length) {
    if (paid >= b.amount) {
      state = "settled";
      actor = "none";
    } else if (pending) {
      state = "paying";
      actor = payerSide ? "them" : "me";
    } else if (paid > 0) {
      state = "toPay";
      actor = payerSide ? "me" : "them";
    }
  }

  let invoice = p.invoice ?? b.invoice;
  // 货款并行：对账单结清后解除开票锁定
  if (invoice.stage === "locked" && state === "settled" && b.type !== "押金") invoice = { ...invoice, stage: "pending", lockReason: undefined };

  const last = p.events[p.events.length - 1];
  return {
    ...b,
    payments,
    paid,
    state,
    actor,
    invoice,
    events: p.events,
    updatedAt: last?.at ?? b.updatedAt,
  };
}

export function billsFor(role: OrderRole): Bill[] {
  return rawBillsFor(role)
    .map(applyPatch)
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
}

/** 当前角色在结算单上可执行的动作 */
export function billActions(b: Bill, role: OrderRole) {
  const payerSide = b.direction === "payable";
  const remaining = b.amount - b.paid;
  const canPay = payerSide && remaining > 0 && (b.state === "toPay" || b.state === "partial");
  const pendingPayment = b.payments.find((x) => x.state === "待确认");
  const canConfirm = !payerSide && Boolean(pendingPayment);
  const invoiceable = b.invoice.stage === "pending" || b.invoice.stage === "requested";
  const canIssue = !payerSide && invoiceable;
  const canRequest = payerSide && b.invoice.stage === "pending";
  const canViewInvoice = b.invoice.stage === "issued";
  return { canPay, canConfirm, pendingPayment, canIssue, canRequest, canViewInvoice, remaining, role };
}

export function ledgerFor(role: OrderRole): LedgerEntry[] {
  const list: LedgerEntry[] = [];

  // 结算模块内新发起的支付，叠加进资金流水
  for (const b of billsFor(role)) {
    const p = patches.get(b.id);
    if (!p?.extraPayments.length) continue;
    for (const x of b.payments.filter((y) => p.extraPayments.some((z) => z.no === y.no))) {
      list.push({
        id: x.no,
        at: x.at,
        kind: b.type === "押金" ? "押金" : b.type === "代理结算" ? "代理货款" : b.type === "租金对账" ? "租金" : "货款",
        flow: b.direction === "payable" ? "out" : "in",
        amount: x.amount,
        party: b.party,
        method: x.method,
        ref: x.ref,
        billNo: b.id,
        state: x.state,
        order: b.order,
      });
    }
  }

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
  const open = (d: Direction) => bills.filter((b) => b.direction === d && OPEN_STATES.includes(b.state));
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
  const toInvoice = bills.filter(
    (b) => b.direction === "receivable" && (b.invoice.stage === "pending" || b.invoice.stage === "requested"),
  ).length;
  const toRequest = bills.filter((b) => b.direction === "payable" && b.invoice.stage === "pending").length;
  return { receivable, payable, mine, overdue, holding, settledThisMonth, toInvoice, toRequest };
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
