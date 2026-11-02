"use client";

import { useEffect, useState } from "react";
import { ActionLink, bizMeta } from "@/components/goods-list";
import { Select } from "@/components/shop-form-fields";
import { SaleDetailPage } from "@/components/sale-order-detail";
import { RentDetailPage } from "@/components/rent-order-detail";
import { SaleContractPage } from "@/components/sale-contract-page";
import { SaleReconcilePage } from "@/components/sale-reconcile-page";
import { SaleShipPage } from "@/components/sale-ship-page";
import { VoucherPreview } from "@/components/payment-voucher";
import {
  ProviderSettlePage,
  type ProviderSettleMode,
} from "@/components/provider-settle-page";
import { cn } from "@/lib/utils";
import {
  RentConfirmPayPage,
  RentContractConfirmPage,
  RentContractPage,
  RentPayPage,
  RentCollectPage,
  RentDepositSettlePage,
  RentReconcilePage,
  RentReturnPage,
  RentSellerSettlePage,
  RentShipPage,
  RentStatementConfirmPage,
  RentStatementTag,
} from "@/components/rent-pages";
import {
  SaleContractConfirmPage,
  SalePayPage,
  SaleReceivePage,
  SaleStatementConfirmPage,
} from "@/components/sale-buyer-pages";
import {
  ActionCell,
  ActionDialog,
  DetailModal,
  FilterPanel,
  FilterRow,
  GoodsCell,
  IdCell,
  KpiStrip,
  MoneyCell,
  OrderTable,
  PartyCell,
  Stamp,
  StatusTabs,
  Tag,
  Toast,
  emptyBaseFilters,
  visibleColumns,
  withEvent,
  type ActionDef,
  type BaseFilters,
  type Column,
  type DetailSection,
  type Kpi,
  nowStamp,
} from "@/components/orders-shared";
import {
  DEMO,
  TODAY,
  actorOf,
  afterDelivered,
  afterDeposit,
  afterOrdersData,
  afterPaid,
  afterStatusMeta,
  afterStatusOrder,
  afterTypeMeta,
  collectorRole,
  depositStateOf,
  depositTotal,
  fmtMoney,
  fullyShipped,
  goodsTax,
  overdueDays,
  ownsOrder,
  payTermOptions,
  rentShippedQty,
  pendingPayment,
  providerGain,
  providerSettleView,
  rentAmount,
  rentDays,
  rentOrdersData,
  rentStatusMeta,
  rentStatusOrder,
  saleAmount,
  saleOrdersData,
  saleStatusMeta,
  saleStatusOrder,
  sellerGoodsAmount,
  sellerPayable,
  taxLabel,
  taxRatesOf,
  settleAmount,
  type AfterOrder,
  type SellerSettlement,
  type AfterStatus,
  type Bargain,
  type OrderRole,
  type Payment,
  type RentOrder,
  type RentStatus,
  type SaleOrder,
  type SaleStatus,
  type Shipment,
  type Statement,
  type StatementState,
} from "@/lib/orders-data";

export type OrdersKind = "rent" | "sale" | "after";

/** 租赁订单中以本地页面承载的动作 */
const RENT_PAGE_KINDS = [
  "contract",
  "sign",
  "statement",
  "reconcile",
  "pay",
  "payDirect",
  "confirmPaid",
  "ship",
  "collect",
  "return",
  "depositPay",
  "depositConfirm",
  "depositRefund",
  "depositDeduct",
  "sellerConfirm",
] as const;
type RentPageKind = (typeof RENT_PAGE_KINDS)[number];

/* ---------- 通用列表状态 ---------- */

type Listed = {
  id: string;
  updatedAt: string;
  timeline: { at: string; label: string; by: string }[];
};

function useOrderList<T extends Listed>(initial: T[]) {
  const [rows, setRows] = useState<T[]>(initial);
  // 数据源新增订单（如热更新后）时合并进列表，已存在的行保留本地操作后的状态
  const initialKey = initial.map((r) => r.id).join(",");
  useEffect(() => {
    setRows((list) => {
      const have = new Set(list.map((r) => r.id));
      const missing = initial.filter((r) => !have.has(r.id));
      return missing.length ? [...list, ...missing] : list;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialKey]);
  const [dialog, setDialog] = useState<{
    id: string;
    action: ActionDef<T>;
  } | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const run = (
    row: T,
    action: ActionDef<T>,
    values: Record<string, string> = {},
  ) => {
    const next = action.apply(row, values);
    setRows((list) => list.map((r) => (r.id === row.id ? next : r)));
    setDialog(null);
    setToast(action.toast(next, values));
    window.setTimeout(() => setToast(null), 2600);
  };
  const trigger = (row: T, action: ActionDef<T>) => {
    if (action.instant) run(row, action);
    else setDialog({ id: row.id, action });
  };
  const commit = (next: T, message: string) => {
    setRows((list) => list.map((r) => (r.id === next.id ? next : r)));
    setToast(message);
    window.setTimeout(() => setToast(null), 2600);
  };
  const dialogRow = dialog ? rows.find((r) => r.id === dialog.id) : undefined;
  const detailRow = detailId ? rows.find((r) => r.id === detailId) : undefined;
  return {
    rows,
    dialog,
    dialogRow,
    detailRow,
    toast,
    run,
    trigger,
    commit,
    setDialog,
    setDetailId,
  };
}

function inRange(date: string, from: string, to: string) {
  const d = date.slice(0, 10);
  if (from && d < from) return false;
  if (to && d > to) return false;
  return true;
}

function sourceOf(o: { provider?: string }) {
  return o.provider ? "服务商代理" : "自营";
}

/** 对手方：商家 / 服务商看承租(购买)方，买/租方看出租(出售)方 */
function counterpart(
  o: { seller: string; buyer: string; provider?: string },
  role: OrderRole,
) {
  return role === "buyer" ? (o.provider ?? o.seller) : o.buyer;
}

function SettleCell({ o }: { o: RentOrder | SaleOrder }) {
  const statements = o.kind === "sale" ? (o.statements ?? []) : [];
  const confirmed = statements.filter((s) => s.state === "已确认").length;
  const pending = statements.some((s) => s.state === "待确认");
  const reconcileText =
    statements.length > 0
      ? `${o.reconcile ?? "对账中"} · ${confirmed}/${statements.length} 期${pending ? " 待确认" : ""}`
      : (o.reconcile ?? "—");
  return (
    <span className="flex flex-col text-xs">
      <span>{o.payTerm}</span>
      <span
        className={
          o.reconcile === "待对账" || pending
            ? "text-teal-700"
            : "text-muted-foreground"
        }
        title={reconcileText}
      >
        {reconcileText}
      </span>
    </span>
  );
}

const SIDE_TONE_CLS = {
  default: "text-muted-foreground",
  warn: "text-amber-700",
  good: "text-emerald-700",
  info: "text-sky-700",
} as const;

/** 服务商视角：买方侧对账收款 + 商家侧结算，两行展示 */
function DualSettleCell({ o }: { o: SaleOrder }) {
  const v = providerSettleView(o);
  const Row = ({
    who,
    side,
  }: {
    who: string;
    side: { label: string; tone: keyof typeof SIDE_TONE_CLS; sub?: string };
  }) => (
    <span
      className="flex items-baseline gap-1.5 whitespace-nowrap"
      title={[who, side.label, side.sub].filter(Boolean).join(" · ")}
    >
      <span className="w-7 shrink-0 text-muted-foreground">{who}</span>
      <span className={cn("font-medium", SIDE_TONE_CLS[side.tone])}>
        {side.label}
      </span>
      {side.sub && (
        <span className="truncate text-muted-foreground">{side.sub}</span>
      )}
    </span>
  );
  return (
    <span className="flex flex-col gap-0.5 text-xs">
      <Row who="买方" side={v.buyer} />
      <Row who="商家" side={v.seller} />
    </span>
  );
}

/** 销售订单追加一条支付记录；租赁订单不记录 */
function addPayment(
  x: RentOrder | SaleOrder,
  p: Omit<Payment, "at" | "no" | "method" | "statementNo">,
): { payments?: Payment[] } {
  const seq = (x.payments?.length ?? 0) + 1;
  const latest = x.statements?.[x.statements.length - 1];
  return {
    payments: [
      ...(x.payments ?? []),
      {
        ...p,
        no: `PAY${x.id.slice(2)}-${String(seq).padStart(2, "0")}`,
        method: x.payMethod,
        statementNo: latest?.no,
        at: nowStamp(),
      },
    ],
  };
}

/** 销售 / 租赁订单追加一条议价记录 */
function addBargain(
  x: { bargains?: Bargain[] },
  b: Omit<Bargain, "at">,
): { bargains: Bargain[] } {
  return { bargains: [...(x.bargains ?? []), { ...b, at: nowStamp() }] };
}

/** 对账与付款环节：先款后货在下单后、货到付款在交付后进入；买/租方可对账后付款，也可跳过对账直接付款 */
function replyStatement(
  x: RentOrder | SaleOrder,
  state: StatementState,
  reply?: string,
): { statements?: Statement[] } {
  if (!x.statements?.length) return {};
  const list = x.statements;
  const last = list[list.length - 1];
  return {
    statements: [
      ...list.slice(0, -1),
      { ...last, state, repliedAt: nowStamp(), reply: reply || last.reply },
    ],
  };
}

function settleActions<T extends RentOrder | SaleOrder>(
  o: T,
  role: OrderRole,
): ActionDef<T>[] {
  const by = actorOf[role];
  const list: ActionDef<T>[] = [];
  const amount = settleAmount(o);
  const payLabel =
    o.kind === "rent"
      ? o.payTerm === "先款后货"
        ? "支付租金与押金"
        : "支付租金"
      : "支付货款";

  if (o.status === "toReconcile") {
    if (role === "buyer") {
      list.push({
        id: "reconcile",
        group: "对账",
        label: "确认对账",
        title: "确认对账",
        fields: [{ key: "note", label: "对账说明" }],
        apply: (x, v) =>
          withEvent(
            {
              ...x,
              status: "unpaid",
              reconcile: "已对账",
              ...replyStatement(x, "已确认", v.note),
            },
            `买/租方确认对账 ${fmtMoney(x.statementAmount ?? amount)}`,
            by,
            v.note,
          ),
        toast: () => "对账已确认",
      });
      list.push({
        id: "payDirect",
        group: "支付",
        label: "直接付款",
        title: "直接付款",
        confirmLabel: `确认支付 ${fmtMoney(amount)}`,
        apply: (x) =>
          withEvent(
            { ...x, status: afterPaid(x), reconcile: "免对账" },
            `${payLabel} ${fmtMoney(amount)}（未对账）`,
            by,
          ),
        toast: () => "付款成功",
      });
      list.push({
        id: "dispute",
        group: "对账",
        label: "对账有异议",
        tone: "danger",
        fields: [{ key: "reason", label: "异议内容", required: true }],
        apply: (x, v) =>
          withEvent(
            { ...x, ...replyStatement(x, "有异议", v.reason) },
            "买/租方提出对账异议",
            by,
            v.reason,
          ),
        toast: () => "异议已提交",
      });
    } else {
      const latest =
        o.kind === "sale" ? o.statements?.[o.statements.length - 1] : undefined;
      if (o.kind === "sale")
        list.push({
          id: "statement",
          group: "对账",
          label: latest ? "重新对账" : "发起对账",
          instant: true,
          apply: (x) => x,
          toast: () => "",
        });
      else
        list.push({
          id: "statement",
          group: "对账",
          label: o.statementAmount ? "重发对账单" : "发送对账单",
          title: "发送对账单",
          fields: [
            {
              key: "amount",
              label: "对账金额",
              type: "number",
              prefix: "¥",
              required: true,
              initial: String(o.statementAmount ?? amount),
            },
            { key: "note", label: "对账说明" },
          ],
          apply: (x, v) =>
            withEvent(
              { ...x, statementAmount: Number(v.amount) || amount },
              `${by}发送对账单 ${fmtMoney(Number(v.amount) || amount)}`,
              by,
              v.note,
            ),
          toast: () => "对账单已发送",
        });
    }
  }

  if (o.status === "unpaid") {
    if (role === "buyer")
      list.push({
        id: "pay",
        group: "支付",
        label: "去支付",
        title: payLabel,
        confirmLabel: `确认支付 ${fmtMoney(o.statementAmount ?? amount)}`,
        apply: (x) =>
          withEvent(
            {
              ...x,
              status: afterPaid(x),
              ...addPayment(x, {
                amount: x.statementAmount ?? amount,
                state:
                  x.kind === "sale" && x.payMethod === "在线支付"
                    ? "已到账"
                    : "待确认",
              }),
            },
            `${payLabel} ${fmtMoney(x.statementAmount ?? amount)}`,
            by,
          ),
        toast: () => "付款成功",
      });
    else if (o.kind === "sale" && role === "seller") {
      const pendingPay = pendingPayment(o);
      list.push({
        id: "confirmPaid",
        group: "支付",
        label: "确认收款",
        title: "确认收款",
        intro: pendingPay ? (
          <div className="flex flex-col gap-2 rounded-md border border-border bg-muted/30 p-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">买方已登记付款</span>
              <span className="font-mono text-xs text-muted-foreground">{pendingPay.no}</span>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
              <span className="text-muted-foreground">付款方式</span>
              <span>{pendingPay.method}</span>
              <span className="text-muted-foreground">付款时间</span>
              <span>{pendingPay.at}</span>
              <span className="text-muted-foreground">付款金额</span>
              <span className="tabular-nums">{fmtMoney(pendingPay.amount)}</span>
              <span className="text-muted-foreground">转账流水号</span>
              <span className="font-mono">{pendingPay.ref ?? "—"}</span>
            </div>
            {pendingPay.method === "线下支付" && (
              <div className="border-t border-border pt-2">
                <div className="mb-1.5 text-xs text-muted-foreground">支付凭证</div>
                <VoucherPreview voucher={pendingPay.voucher} />
              </div>
            )}
          </div>
        ) : (
          <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            买方尚未登记付款。若已通过线下渠道收到款项，请登记实收金额与凭证号后确认。
          </p>
        ),
        fields: [
          {
            key: "amount",
            label: "实收金额",
            type: "number",
            prefix: "¥",
            required: true,
            initial: String(pendingPay?.amount ?? o.statementAmount ?? amount),
          },
          { key: "ref", label: "收款凭证 / 流水号", initial: pendingPay?.ref ?? "" },
        ],
        apply: (x, v) => {
          const received = Number(v.amount) || amount;
          const pend = pendingPayment(x);
          const payments = pend
            ? {
                payments: (x.payments ?? []).map((p) =>
                  p.no === pend.no
                    ? { ...p, state: "已到账" as const, amount: received, ref: v.ref || p.ref }
                    : p,
                ),
              }
            : addPayment(x, { amount: received, ref: v.ref || undefined, state: "已到账" });
          return withEvent(
            { ...x, status: afterPaid(x), ...payments },
            `商家核对${pend?.voucher ? "支付凭证并" : ""}确认收款 ${fmtMoney(received)}`,
            by,
            v.ref,
          );
        },
        toast: () => "已确认收款",
      });
    }
    else
      list.push({
        id: "urgePay",
        group: "支付",
        label: "催付款",
        instant: true,
        apply: (x) => withEvent(x, `${by}催促付款`, by),
        toast: () => "已发送付款提醒",
      });
  }
  return list;
}

function Summary({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded bg-muted/40 px-3 py-2 text-sm">{children}</div>
  );
}

/* =====================================================================
 * 租赁订单
 * ===================================================================== */

/** 最后一期对账单已确认但尚未付款（租赁中按期结算 / 待付款） */
function rentPeriodDue(o: RentOrder) {
  const latest = o.statements?.[o.statements.length - 1];
  if (!latest || latest.state !== "已确认") return undefined;
  return o.payments?.some((p) => p.statementNo === latest.no) ? undefined : latest;
}

/**
 * 租赁订单的合同 / 对账 / 支付动作。这些动作均在本地页面中完成，
 * 此处只声明入口（instant），由 RentOrders 根据 id 打开对应页面。
 */
function rentSettleActions(o: RentOrder, role: OrderRole): ActionDef<RentOrder>[] {
  const by = actorOf[role];
  const s = o.status;
  const list: ActionDef<RentOrder>[] = [];
  const lessor = role === "seller" || role === "provider";
  /** 押金 / 租金收款方：委托租赁为服务商，自营租赁为商家 */
  const collector = collectorRole(o) === role;
  const latest = o.statements?.[o.statements.length - 1];
  const pending = pendingPayment(o);
  const page = (
    id: string,
    label: string,
    group: string,
    tone?: ActionDef<RentOrder>["tone"],
  ): ActionDef<RentOrder> => ({
    id,
    label,
    group,
    tone,
    instant: true,
    apply: (x) => x,
    toast: () => "",
  });

  // 议价：承租方出价 → 出租方接受 / 还价 / 拒绝 → 承租方可接受还价或继续出价
  if (s === "negotiating") {
    const unit = `¥/${o.goods.unit}/天`;
    const fmtP = (n: number) =>
      n.toLocaleString("zh-CN", { maximumFractionDigits: 3 });
    const latestBargain = o.bargains?.[o.bargains.length - 1];
    // 议价成交后先签合同、缴押金，押金收讫后再进入对账 / 发货
    const afterNegotiated = (): RentStatus => "toDeposit";
    const settle = (x: RentOrder, price: number, label: string) =>
      withEvent(
        {
          ...x,
          status: afterNegotiated(),
          unitPrice: price,
          bidPrice: undefined,
          depositState: "待缴纳" as const,
          ...addBargain(x, { by, action: "接受", price }),
        },
        label,
        by,
      );

    if (role === "buyer") {
      if (latestBargain?.action === "还价")
        list.push({
          id: "acceptCounter",
          group: "议价",
          label: "接受还价",
          tone: "primary",
          confirmLabel: "确认按还价成交",
          apply: (x) =>
            settle(
              x,
              x.unitPrice,
              `承租方接受还价，按 ${fmtP(x.unitPrice)} ${unit} 成交`,
            ),
          toast: () => "已成交",
        });
      list.push({
        id: "bid",
        group: "议价",
        label: latestBargain?.action === "还价" ? "继续出价" : "修改出价",
        fields: [
          {
            key: "price",
            label: `出价（${unit}）`,
            type: "number",
            prefix: "¥",
            required: true,
            initial: String(o.bidPrice ?? o.unitPrice),
          },
          { key: "note", label: "说明", placeholder: "将同步给出租方" },
        ],
        apply: (x, v) => {
          const price = Number(v.price) || x.bidPrice || x.unitPrice;
          return withEvent(
            {
              ...x,
              bidPrice: price,
              ...addBargain(x, { by, action: "出价", price, note: v.note || undefined }),
            },
            `承租方出价 ${fmtP(price)} ${unit}`,
            by,
            v.note,
          );
        },
        toast: () => "出价已发送",
      });
    } else {
      const bid = o.bidPrice ?? o.unitPrice;
      list.push({
        id: "negotiate",
        group: "议价",
        label: "处理议价",
        title: "处理承租方议价",
        tone: "primary",
        fields: [
          {
            key: "decision",
            label: "处理方式",
            type: "choice",
            required: true,
            initial: "accept",
            options: [
              {
                value: "accept",
                label: "接受出价",
                description: `按 ¥${fmtP(bid)}/${o.goods.unit}/天 成交`,
              },
              { value: "counter", label: "还价", description: "向承租方提出新日租金" },
              {
                value: "reject",
                label: "拒绝议价",
                description: "关闭订单并告知原因",
                tone: "danger",
              },
            ],
          },
          {
            key: "price",
            label: `还价（${unit}）`,
            type: "number",
            prefix: "¥",
            required: true,
            initial: String(o.unitPrice),
            visibleWhen: (v) => v.decision === "counter",
          },
          {
            key: "note",
            label: "说明",
            placeholder: "将同步给承租方",
            visibleWhen: (v) => v.decision === "counter",
          },
          {
            key: "reason",
            label: "拒绝原因",
            required: true,
            placeholder: "将同步给承租方",
            visibleWhen: (v) => v.decision === "reject",
          },
        ],
        confirmLabel: (v) =>
          v.decision === "accept"
            ? "确认成交"
            : v.decision === "counter"
              ? "发送还价"
              : "确认拒绝",
        confirmTone: (v) => (v.decision === "reject" ? "danger" : "primary"),
        apply: (x, v) => {
          const price = x.bidPrice ?? x.unitPrice;
          if (v.decision === "counter") {
            const counter = Number(v.price) || x.unitPrice;
            return withEvent(
              {
                ...x,
                unitPrice: counter,
                ...addBargain(x, {
                  by,
                  action: "还价",
                  price: counter,
                  note: v.note || undefined,
                }),
              },
              `${by}还价 ${fmtP(counter)} ${unit}`,
              by,
              v.note,
            );
          }
          if (v.decision === "reject")
            return withEvent(
              {
                ...x,
                status: "cancelled",
                ...addBargain(x, { by, action: "拒绝", price, note: v.reason }),
              },
              `${by}拒绝议价`,
              by,
              v.reason,
            );
          return settle(x, price, `${by}接受出价，按 ${fmtP(price)} ${unit} 成交`);
        },
        toast: (_x, v) =>
          v.decision === "accept"
            ? "已成交"
            : v.decision === "counter"
              ? "还价已发送"
              : "已拒绝议价",
      });
    }
    return list;
  }

  if (s !== "cancelled" && s !== "done") {
    if (lessor && !o.contractNo) list.push(page("contract", "发起合同", "合同"));
    if (o.contractState === "待签署" && role === "buyer")
      list.push(page("sign", "确认合同", "合同"));
  }

  // 押金：双方签署合同后，承租方缴纳 → 收款方（委托：服务商；自营：商家）确认收讫
  if (s === "toDeposit" && o.contractState === "已签署") {
    const ds = depositStateOf(o);
    if (role === "buyer" && ds === "待缴纳") list.push(page("depositPay", "缴纳押金", "押金"));
    if (collector) {
      if (ds === "待确认") list.push(page("depositConfirm", "确认押金", "押金"));
      if (ds === "待缴纳") {
        list.push(page("depositConfirm", "登记押金到账", "押金"));
        list.push({
          id: "urgeDeposit",
          group: "押金",
          label: "催缴押金",
          instant: true,
          apply: (x) => withEvent(x, `${by}催促缴纳押金`, by),
          toast: () => "已发送押金缴纳提醒",
        });
      }
    }
  }

  // 预付：下单后对账首期；租赁中按月 / 按季度对账后续期；后付在验收后再做尾款对账
  const periodic = s === "renting";
  if (s === "toReconcile" || periodic) {
    if (lessor)
      list.push(
        page(
          "statement",
          latest?.state === "有异议"
            ? "重新对账"
            : periodic
              ? "发起本期对账"
              : "发起对账",
          "对账",
        ),
      );
    if (role === "buyer") {
      if (latest?.state === "待确认") list.push(page("reconcile", "确认对账", "对账"));
      if (s === "toReconcile" && !latest)
        list.push(page("payDirect", "直接付款", "支付"));
    }
  }

  // 委托租赁：商家按底价发起租金结算单 → 服务商确认（或提出异议）
  if (role === "provider" && o.sellerSettle?.state === "待服务商确认")
    list.push(page("sellerConfirm", "确认商家对账", "对账", "primary"));

  const due = rentPeriodDue(o);
  if (s === "unpaid" || (periodic && due)) {
    if (role === "buyer") {
      if (!pending) list.push(page("pay", s === "unpaid" ? "去支付" : "支付本期租金", "支付"));
    } else if (collector) {
      list.push(page("confirmPaid", "确认收款", "支付"));
      if (!pending)
        list.push({
          id: "urgePay",
          group: "支付",
          label: "催付款",
          instant: true,
          apply: (x) => withEvent(x, `${by}催促付款`, by),
          toast: () => "已发送付款提醒",
        });
    }
  }
  return list;
}

function rentActions(o: RentOrder, role: OrderRole): ActionDef<RentOrder>[] {
  const by = actorOf[role];
  const s = o.status;
  const list: ActionDef<RentOrder>[] = [...rentSettleActions(o, role)];
  const cancel: ActionDef<RentOrder> = {
    id: "cancel",
    label: "取消订单",
    tone: "danger",
    fields: [{ key: "reason", label: "取消原因", required: true }],
    apply: (x, v) =>
      withEvent({ ...x, status: "cancelled" }, `${by}取消订单`, by, v.reason),
    toast: () => "订单已取消",
  };
  const beforeDelivery =
    s === "negotiating" ||
    s === "toDeposit" ||
    ((s === "toReconcile" || s === "unpaid") && o.payTerm === "先款后货");
  if (beforeDelivery) list.push(cancel);

  if (role === "buyer") {
    if (s === "toShip")
      list.push({
        id: "urge",
        label: "催发货",
        instant: true,
        apply: (x) => withEvent(x, "催促发货", by),
        toast: () => "已发送发货提醒",
      });
    if (s === "shipped")
      list.push({
        id: "receive",
        label: "确认收货",
        confirmLabel: "确认收货",
        apply: (x) =>
          withEvent(
            { ...x, status: "renting" },
            "买/租方确认收货，开始计租",
            by,
          ),
        toast: () => "已确认收货",
      });
    // 申请归还在本地页面（RentReturnPage）中完成，此处仅声明入口
    if (s === "renting")
      list.push({
        id: "return",
        label: "申请归还",
        instant: true,
        apply: (x) => x,
        toast: () => "",
      });
  }

  if (role === "seller" || role === "provider") {
    if (s === "toShip") {
      if (role === "seller")
        // 发货在本地页面（RentShipPage）中完成，支持分批出场，此处仅声明入口
        list.push({
          id: "ship",
          label: (o.shipments?.length ?? 0) > 0 ? "继续发货" : "发货",
          instant: true,
          apply: (x) => x,
          toast: () => "",
        });
      else
        list.push({
          id: "notify",
          label: "通知商家发货",
          instant: true,
          apply: (x) => withEvent(x, "服务商通知商家发货", by),
          toast: () => "已通知商家发货",
        });
    }
    if (s === "renting" && overdueDays(o) > 0)
      list.push({
        id: "remind",
        label: "提醒归还",
        instant: true,
        apply: (x) => withEvent(x, `${by}提醒承租方归还`, by),
        toast: () => "已发送归还提醒",
      });
    // 确认收回在本地页面（RentCollectPage）中完成，此处仅声明入口
    if (s === "returning" || s === "checking")
      list.push({
        id: "collect",
        label: "确认收回",
        instant: true,
        apply: (x) => x,
        toast: () => "",
      });
    // 订单完成后，押金由收款方退还或扣除（本地页面 RentDepositSettlePage）
    if (s === "done" && depositStateOf(o) === "已收讫" && role === collectorRole(o)) {
      list.push({
        id: "depositRefund",
        label: "退还押金",
        instant: true,
        apply: (x) => x,
        toast: () => "",
      });
      list.push({
        id: "depositDeduct",
        label: "扣除押金",
        instant: true,
        apply: (x) => x,
        toast: () => "",
      });
    }
  }
  return list;
}

function RentOrders({ role }: { role: OrderRole }) {
  const own = rentOrdersData.filter((o) => ownsOrder(o, role));
  const {
    rows,
    dialog,
    dialogRow,
    detailRow,
    toast,
    run,
    trigger,
    commit,
    setDialog,
    setDetailId,
  } = useOrderList(own);
  const [draft, setDraft] = useState<BaseFilters>(emptyBaseFilters);
  const [applied, setApplied] = useState<BaseFilters>(emptyBaseFilters);
  const [termDraft, setTermDraft] = useState("");
  const [termApplied, setTermApplied] = useState("");
  const [status, setStatus] = useState<RentStatus | "">("");
  /** 合同 / 对账 / 支付等在本地页面中完成 */
  const [page, setPage] = useState<{ id: string; kind: RentPageKind } | null>(
    null,
  );
  const pageRow = page ? rows.find((r) => r.id === page.id) : undefined;

  const match = (o: RentOrder, f: BaseFilters, term: string) => {
    const kw = f.keyword.trim().toLowerCase();
    if (
      kw &&
      !o.id.toLowerCase().includes(kw) &&
      !o.goods.name.toLowerCase().includes(kw) &&
      !(o.contractNo ?? "").toLowerCase().includes(kw)
    )
      return false;
    if (f.party && counterpart(o, role) !== f.party) return false;
    if (f.source && sourceOf(o) !== f.source) return false;
    if (term && o.payTerm !== term) return false;
    if (!inRange(o.createdAt, f.from, f.to)) return false;
    return true;
  };
  const base = rows.filter((o) => match(o, applied, termApplied));
  const visible = status ? base.filter((o) => o.status === status) : base;
  const countOf = (s: RentStatus | "") =>
    s ? base.filter((o) => o.status === s).length : base.length;
  const parties = [...new Set(rows.map((o) => counterpart(o, role)))];

  const n = (...s: RentStatus[]) =>
    rows.filter((o) => s.includes(o.status)).length;
  const active = rows.filter(
    (o) =>
      ["shipped", "renting", "returning", "checking"].includes(o.status) &&
      o.payTerm === "先款后货",
  );
  const overdue = rows.filter((o) => overdueDays(o) > 0).length;
  const receivable = rows
    .filter((o) => o.status === "toReconcile" || o.status === "unpaid")
    .reduce((s, o) => s + (o.statementAmount ?? settleAmount(o)), 0);
  const kpis: Record<OrderRole, Kpi[]> = {
    seller: [
      {
        label: "待对账 / 待收款",
        value: String(n("toReconcile", "unpaid")),
        tone: n("toReconcile", "unpaid") ? "warn" : "default",
      },
      { label: "待发货", value: String(n("toShip")) },
      { label: "租赁中", value: String(n("renting", "shipped")) },
      {
        label: "逾期订单",
        value: String(overdue),
        tone: overdue ? "warn" : "default",
      },
    ],
    buyer: [
      {
        label: "议价中",
        value: String(n("negotiating")),
        tone: n("negotiating") ? "warn" : "default",
      },
      {
        label: "待对账 / 待付款",
        value: String(n("toReconcile", "unpaid")),
        tone: n("unpaid") ? "warn" : "default",
      },
      {
        label: "待付金额",
        value: fmtMoney(receivable),
        tone: receivable ? "warn" : "default",
      },
      {
        label: "在押押金",
        value: fmtMoney(active.reduce((s, o) => s + depositTotal(o), 0)),
      },
    ],
    provider: [
      { label: "待对账 / 待收款", value: String(n("toReconcile", "unpaid")) },
      { label: "待协调发货", value: String(n("toShip")) },
      { label: "代理在租", value: String(n("renting", "shipped")) },
      {
        label: "预计服务收益",
        value: fmtMoney(
          rows
            .filter((o) => o.status !== "cancelled")
            .reduce((s, o) => s + providerGain(o), 0),
        ),
        tone: "good",
      },
    ],
  };

  const cols: Column<RentOrder>[] = [
    {
      key: "id",
      label: "订单号",
      width: "132px",
      render: (o) => <IdCell id={o.id} sub={o.contractNo} />,
    },
    {
      key: "goods",
      label: "租赁商品",
      width: "minmax(180px,1.3fr)",
      render: (o) => (
        <GoodsCell
          name={o.goods.name}
          spec={o.goods.spec}
          qty={o.quantity}
          unit={o.goods.unit}
        />
      ),
    },
    {
      key: "party",
      label: "承租方",
      width: "minmax(150px,1fr)",
      roles: ["seller"],
      render: (o) => (
        <PartyCell
          name={o.buyer}
          sub={o.provider ? `代理：${o.provider}` : "自营"}
          subTone={o.provider ? "primary" : "muted"}
        />
      ),
    },
    {
      key: "lessor",
      label: "出租方",
      width: "minmax(150px,1fr)",
      roles: ["buyer"],
      render: (o) => (
        <PartyCell
          name={o.provider ?? o.seller}
          sub={o.provider ? `商家：${o.seller}` : undefined}
        />
      ),
    },
    {
      key: "owner",
      label: "委托商家",
      width: "minmax(130px,1fr)",
      roles: ["provider"],
      render: (o) => <PartyCell name={o.seller} />,
    },
    {
      key: "lessee",
      label: "承租方",
      width: "minmax(130px,1fr)",
      roles: ["provider"],
      render: (o) => <PartyCell name={o.buyer} />,
    },
    {
      key: "price",
      label: "租金 / 押金",
      width: "128px",
      roles: ["seller", "buyer"],
      render: (o) => (
        <MoneyCell
          main={`¥ ${o.unitPrice.toLocaleString("zh-CN", { maximumFractionDigits: 3 })}/${o.goods.unit}/天`}
          sub={`押金 ¥ ${o.deposit.toLocaleString()}/${o.goods.unit}`}
        />
      ),
    },
    {
      key: "spread",
      label: "底价 / 对外",
      width: "128px",
      roles: ["provider"],
      render: (o) => (
        <MoneyCell
          main={`¥ ${o.unitPrice.toLocaleString("zh-CN", { maximumFractionDigits: 3 })}/${o.goods.unit}/天`}
          sub={`底价 ¥ ${(o.basePrice ?? 0).toLocaleString("zh-CN", { maximumFractionDigits: 3 })}`}
        />
      ),
    },
    {
      key: "term",
      label: "租期",
      width: "150px",
      render: (o) => {
        const od = overdueDays(o);
        return (
          <span className="flex flex-col text-xs">
            <span className="font-mono">
              {o.startDate} ~ {o.returnDate ?? o.dueDate}
            </span>
            <span className="text-muted-foreground">
              {rentDays(o)} 天{o.returnDate ? " · 已归还" : ""}
              {od > 0 && (
                <span className="ml-1 text-red-600">逾期 {od} 天</span>
              )}
            </span>
          </span>
        );
      },
    },
    {
      key: "amount",
      label:
        role === "seller"
          ? "应收租金"
          : role === "buyer"
            ? "应付租金"
            : "服务收益",
      width: "112px",
      align: "right",
      render: (o) =>
        role === "provider" ? (
          <MoneyCell
            main={fmtMoney(providerGain(o))}
            sub={`订单 ${fmtMoney(rentAmount(o))}`}
            tone="good"
          />
        ) : (
          <MoneyCell
            main={fmtMoney(rentAmount(o))}
            sub={
              o.deduction
                ? `扣损耗 ${fmtMoney(o.deduction)}`
                : `押金 ${fmtMoney(depositTotal(o))}`
            }
          />
        ),
    },
    {
      key: "settle",
      label: "履约方式",
      width: "84px",
      render: (o) => <SettleCell o={o} />,
    },
    {
      key: "progress",
      label: "合同 / 对账 / 付款",
      width: "150px",
      render: (o) => {
        const latest = o.statements?.[o.statements.length - 1];
        const pending = pendingPayment(o);
        const paid = (o.payments ?? []).filter((p) => p.state === "已到账").length;
        return (
          <span className="flex flex-col gap-0.5 text-xs">
            <span
              className={cn(
                o.contractState === "已签署"
                  ? "text-muted-foreground"
                  : o.contractState === "待签署"
                    ? "text-amber-700"
                    : "text-red-600",
              )}
            >
              {o.contractState
                ? `合同${o.contractState}`
                : o.status === "cancelled"
                  ? "合同 —"
                  : "待发起合同"}
            </span>
            <span className="flex items-center gap-1 text-muted-foreground">
              {latest ? (
                <>
                  第 {latest.seq} 期 <RentStatementTag state={latest.state} />
                </>
              ) : (
                (o.reconcile ?? "未对账")
              )}
            </span>
            <span className={cn(pending ? "text-amber-700" : "text-muted-foreground")}>
              {pending
                ? `付款待确认 ${fmtMoney(pending.amount)}`
                : paid
                  ? `已收款 ${paid} 笔`
                  : "未付款"}
            </span>
          </span>
        );
      },
    },
    {
      key: "status",
      label: "状态",
      width: "76px",
      render: (o) => (
        <Tag className={rentStatusMeta[o.status].className}>
          {rentStatusMeta[o.status].label}
        </Tag>
      ),
    },
    {
      key: "created",
      label: "下单时间",
      width: "92px",
      render: (o) => <Stamp value={o.createdAt} />,
    },
    {
      key: "actions",
      label: "操作",
      width: "minmax(150px,1fr)",
      render: (o) => (
        <ActionCell
          actions={rentActions(o, role)}
          onAction={(a) => {
            if (RENT_PAGE_KINDS.includes(a.id as RentPageKind))
              return setPage({ id: o.id, kind: a.id as RentPageKind });
            trigger(o, a);
          }}
          extra={<ActionLink onClick={() => setDetailId(o.id)}>详情</ActionLink>}
        />
      ),
    },
  ];

  if (detailRow)
    return (
      <>
        <RentDetailPage
          key={detailRow.id}
          order={detailRow}
          role={role}
          onBack={() => setDetailId(null)}
        />
        <Toast message={toast} />
      </>
    );

  if (page && pageRow) {
    const by = actorOf[role];
    const close = () => setPage(null);
    const latest = pageRow.statements?.[pageRow.statements.length - 1];
    const view =
      page.kind === "depositPay" ? (
        <RentPayPage
          key={pageRow.id}
          order={pageRow}
          deposit
          onBack={close}
          onSubmit={(v) => {
            const online = v.method === "在线支付";
            const payment: Payment = {
              no: `YJ${pageRow.id.slice(2)}-01`,
              amount: v.amount,
              method: v.method,
              at: nowStamp(),
              ref: v.ref || undefined,
              voucher: v.voucher,
              state: online ? "已到账" : "待确认",
            };
            const collectorLabel = actorOf[collectorRole(pageRow)];
            commit(
              withEvent(
                {
                  ...pageRow,
                  status: online ? afterDeposit(pageRow) : pageRow.status,
                  depositState: online ? ("已收讫" as const) : ("待确认" as const),
                  depositPayment: payment,
                  reconcile:
                    online && pageRow.payTerm === "先款后货"
                      ? ("待对账" as const)
                      : pageRow.reconcile,
                },
                online
                  ? `承租方在线缴纳押金（${v.channel}）${fmtMoney(v.amount)}，押金收讫，订单转${
                      pageRow.payTerm === "先款后货" ? "待对账" : "待发货"
                    }`
                  : `承租方线下支付缴纳押金 ${fmtMoney(v.amount)}，等待${collectorLabel}确认收讫`,
                by,
                [v.payer, v.ref, v.note].filter(Boolean).join(" · ") || undefined,
              ),
              online ? "押金缴纳成功" : `押金转账已登记，等待${collectorLabel}确认`,
            );
            close();
          }}
        />
      ) : page.kind === "depositConfirm" ? (
        <RentConfirmPayPage
          key={pageRow.id}
          order={pageRow}
          deposit
          onBack={close}
          onSubmit={(v) => {
            const prior = pageRow.depositPayment;
            const payment: Payment = prior
              ? { ...prior, state: "已到账", amount: v.amount, ref: v.ref || prior.ref }
              : {
                  no: `YJ${pageRow.id.slice(2)}-01`,
                  amount: v.amount,
                  method: pageRow.payMethod,
                  at: `${v.receivedAt} ${nowStamp().slice(11)}`,
                  ref: v.ref || undefined,
                  state: "已到账",
                };
            commit(
              withEvent(
                {
                  ...pageRow,
                  status: afterDeposit(pageRow),
                  depositState: "已收讫" as const,
                  depositPayment: payment,
                  reconcile:
                    pageRow.payTerm === "先款后货" ? ("待对账" as const) : pageRow.reconcile,
                },
                `${by}确认押金收讫 ${fmtMoney(v.amount)}，订单转${
                  pageRow.payTerm === "先款后货" ? "待对账" : "待发货"
                }`,
                by,
                [v.ref, v.note].filter(Boolean).join(" · ") || undefined,
              ),
              `已确认押金 ${fmtMoney(v.amount)}`,
            );
            close();
          }}
        />
      ) : page.kind === "return" ? (
        <RentReturnPage
          key={pageRow.id}
          order={pageRow}
          onBack={close}
          onSubmit={(v) => {
            const pickup = v.mode === "出租方上门回收";
            commit(
              withEvent(
                { ...pageRow, status: "returning" as const },
                pickup ? "承租方申请归还，待出租方上门回收" : "承租方申请归还，自行送回",
                by,
                [
                  `${pickup ? "预计可装车" : "预计送达"} ${v.date}`,
                  `${pageRow.quantity.toLocaleString()} ${pageRow.goods.unit}`,
                  `联系人 ${v.contact} ${v.phone}`,
                  v.note,
                ]
                  .filter(Boolean)
                  .join(" · "),
              ),
              "归还申请已提交",
            );
            close();
          }}
        />
      ) : page.kind === "collect" ? (
        <RentCollectPage
          key={pageRow.id}
          order={pageRow}
          onBack={close}
          onSubmit={(v) => {
            const prepay = pageRow.payTerm === "先款后货";
            const next = {
              ...pageRow,
              status: afterDelivered(pageRow),
              returnDate: v.returnDate,
              reconcile: prepay ? pageRow.reconcile : ("待对账" as const),
              ...(prepay
                ? { depositState: "已退还" as const, depositRefundedAt: nowStamp() }
                : {}),
            };
            const shortage = pageRow.quantity - v.receivedQty;
            const detail = [
              `${v.mode} · ${v.warehouse} · 清点人 ${v.checker}`,
              `实收 ${v.receivedQty.toLocaleString()} ${pageRow.goods.unit}${
                shortage > 0 ? `（缺 ${shortage.toLocaleString()}）` : ""
              }`,
              v.note,
            ]
              .filter(Boolean)
              .join(" · ");
            commit(
              withEvent(
                next,
                prepay
                  ? `${by}确认收回，退还押金 ${fmtMoney(depositTotal(pageRow))}`
                  : `${by}确认收回，应收租金 ${fmtMoney(settleAmount(next))}，待对账`,
                by,
                detail,
              ),
              prepay
                ? `已收回，退还押金 ${fmtMoney(depositTotal(pageRow))}`
                : "已收回，待对账",
            );
            close();
          }}
        />
      ) : page.kind === "ship" ? (
        <RentShipPage
          key={pageRow.id}
          order={pageRow}
          onBack={close}
          onSubmit={(v) => {
            const pickup = v.mode === "买方自提";
            const unit = pageRow.goods.unit;
            const shipment = {
              no: v.no,
              seq: v.seq,
              mode: v.mode,
              company: v.company,
              logisticsNo: v.logisticsNo,
              shippedAt: v.shippedAt,
              arriveAt: v.arriveAt,
              contact: v.contact || undefined,
              phone: v.phone || undefined,
              quantity: v.quantity,
              note: v.note || undefined,
              state: "运输中" as const,
              createdAt: nowStamp(),
            };
            const shipments = [...(pageRow.shipments ?? []), shipment];
            const cumulative = rentShippedQty({ ...pageRow, shipments });
            const complete = cumulative >= pageRow.quantity;
            const multi = shipments.length > 1 || !complete;
            commit(
              withEvent(
                {
                  ...pageRow,
                  status: complete ? ("shipped" as const) : pageRow.status,
                  shipments,
                  shipCompany: v.company,
                  logistics: [v.logisticsNo, v.contact, v.phone].filter(Boolean).join(" / "),
                },
                `${pickup ? "商家出库，待承租方自提" : "商家发货"}${
                  multi
                    ? `（第 ${v.seq} 批 ${v.quantity.toLocaleString()} ${unit}，累计 ${cumulative.toLocaleString()} / ${pageRow.quantity.toLocaleString()} ${unit}）`
                    : ""
                }`,
                by,
                `${v.no} · ${v.company} ${v.logisticsNo} · 预计 ${v.arriveAt} 到场${v.note ? ` · ${v.note}` : ""}`,
              ),
              complete
                ? pickup
                  ? "已登记提货信息，租赁物全部出场"
                  : "已发货，租赁物全部出场"
                : `第 ${v.seq} 批已发出，剩余 ${(pageRow.quantity - cumulative).toLocaleString()} ${unit} 待发`,
            );
            close();
          }}
        />
      ) : page.kind === "depositRefund" || page.kind === "depositDeduct" ? (
        <RentDepositSettlePage
          key={`${pageRow.id}-${page.kind}`}
          order={pageRow}
          initialMode={page.kind === "depositDeduct" ? "扣除后退还" : "全额退还"}
          onBack={close}
          onSubmit={(v) => {
            const deducting = v.kind === "扣除后退还";
            const stamp = nowStamp();
            commit(
              withEvent(
                {
                  ...pageRow,
                  depositState: deducting ? ("已扣除" as const) : ("已退还" as const),
                  depositRefundedAt: stamp,
                  deduction: deducting ? v.deductAmount : pageRow.deduction,
                  depositSettlement: { ...v, at: stamp, by },
                },
                deducting
                  ? `${by}扣除押金 ${fmtMoney(v.deductAmount)}，退还余额 ${fmtMoney(v.refundAmount)}`
                  : `${by}全额退还押金 ${fmtMoney(v.refundAmount)}`,
                by,
                [v.reason, v.attachments?.length ? `附图 ${v.attachments.length} 张` : "", v.refundVia]
                  .filter(Boolean)
                  .join(" · "),
              ),
              deducting
                ? `已扣除 ${fmtMoney(v.deductAmount)}，退还 ${fmtMoney(v.refundAmount)}`
                : `已全额退还押金 ${fmtMoney(v.refundAmount)}`,
            );
            close();
          }}
        />
      ) : page.kind === "contract" ? (
        <RentContractPage
          key={pageRow.id}
          order={pageRow}
          onBack={close}
          onSubmit={(v) => {
            const online = v.mode === "线上";
            commit(
              withEvent(
                {
                  ...pageRow,
                  contractNo: v.no,
                  contractSign: v.mode,
                  contractState: "待签署" as const,
                },
                online
                  ? `${by}发起线上租赁合同，待 ${v.signer} 电子签署`
                  : `${by}登记线下签署的租赁合同，待承租方确认`,
                by,
                `${v.no} · ${v.template}${online ? "" : ` · 签署日期 ${v.signedAt} · ${v.file}`}${v.note ? ` · ${v.note}` : ""}`,
              ),
              online ? "线上合同已发起，等待承租方签署" : "线下合同已登记，等待承租方确认",
            );
            close();
          }}
        />
      ) : page.kind === "sign" ? (
        <RentContractConfirmPage
          key={pageRow.id}
          order={pageRow}
          onBack={close}
          onSubmit={(v) => {
            const offline = pageRow.contractSign === "线下";
            commit(
              withEvent(
                { ...pageRow, contractState: "已签署" as const },
                offline
                  ? "承租方确认线下租赁合同，合同归档生效"
                  : `承租方 ${v.signer} 完成电子签署，租赁合同生效`,
                by,
                [pageRow.contractNo, v.note].filter(Boolean).join(" · "),
              ),
              offline ? "已确认线下合同" : "合同已签署",
            );
            close();
          }}
        />
      ) : page.kind === "sellerConfirm" ? (
        <RentSellerSettlePage
          key={pageRow.id}
          order={pageRow}
          onBack={close}
          onSubmit={(v) => {
            const ss = pageRow.sellerSettle;
            if (!ss) return close();
            const ok = v.result === "confirm";
            const stamp = nowStamp();
            commit(
              withEvent(
                {
                  ...pageRow,
                  sellerSettle: {
                    ...ss,
                    state: ok ? "待付款" : "有异议",
                    confirmedAt: ok ? stamp : ss.confirmedAt,
                    reply: (ok ? v.note : v.reason) || undefined,
                  },
                },
                ok
                  ? `服务商确认商家租金结算单 ${fmtMoney(ss.payable)}，待支付商家租金`
                  : "服务商对商家租金结算单提出异议",
                by,
                [ss.no, ok ? v.note : v.reason].filter(Boolean).join(" · "),
              ),
              ok ? "已确认商家对账，待支付商家租金" : "异议已反馈给商家",
            );
            close();
          }}
        />
      ) : page.kind === "statement" ? (
        <RentReconcilePage
          key={pageRow.id}
          order={pageRow}
          onBack={close}
          onCreate={(d) => {
            const redo = latest?.state === "有异议";
            const seq = redo ? latest.seq : (pageRow.statements?.length ?? 0) + 1;
            const statement: Statement = {
              ...d,
              seq,
              state: "待确认",
              createdAt: nowStamp(),
            };
            const history = pageRow.statements ?? [];
            const next = withEvent(
              {
                ...pageRow,
                statementAmount: d.amount,
                reconcile: pageRow.reconcile ?? "待对账",
                statements: redo
                  ? [...history.slice(0, -1), statement]
                  : [...history, statement],
              },
              `${by}${redo ? "重新" : ""}发送第 ${seq} 期对账单 ${fmtMoney(d.amount)}（${d.cycle}）`,
              by,
              d.breakdown,
            );
            commit(next, `第 ${seq} 期对账单已发送给承租方`);
            close();
          }}
        />
      ) : page.kind === "reconcile" ? (
        <RentStatementConfirmPage
          key={pageRow.id}
          order={pageRow}
          onBack={close}
          onSubmit={(v) => {
            const amount = latest?.amount ?? pageRow.statementAmount ?? settleAmount(pageRow);
            if (v.result === "dispute") {
              commit(
                withEvent(
                  { ...pageRow, ...replyStatement(pageRow, "有异议", v.reason) },
                  "承租方提出对账异议",
                  by,
                  v.reason,
                ),
                "异议已提交，等待出租方重新对账",
              );
            } else {
              const periodic = pageRow.status === "renting";
              commit(
                withEvent(
                  {
                    ...pageRow,
                    status: periodic ? pageRow.status : "unpaid",
                    reconcile: "已对账",
                    ...replyStatement(pageRow, "已确认", v.note),
                  },
                  `承租方确认第 ${latest?.seq ?? 1} 期对账 ${fmtMoney(amount)}${periodic ? "" : "，订单转待付款"}`,
                  by,
                  v.note,
                ),
                "对账已确认，可前往付款",
              );
            }
            close();
          }}
        />
      ) : page.kind === "pay" || page.kind === "payDirect" ? (
        <RentPayPage
          key={pageRow.id}
          order={pageRow}
          skipReconcile={page.kind === "payDirect"}
          onBack={close}
          onSubmit={(v) => {
            const direct = page.kind === "payDirect";
            const online = v.method === "在线支付";
            const periodic = pageRow.status === "renting";
            const seq = (pageRow.payments?.length ?? 0) + 1;
            const payment: Payment = {
              no: `PAY${pageRow.id.slice(2)}-${String(seq).padStart(2, "0")}`,
              amount: v.amount,
              method: v.method,
              at: nowStamp(),
              ref: v.ref || undefined,
              voucher: v.voucher,
              statementNo: direct ? undefined : latest?.no,
              state: online ? "已到账" : "待确认",
            };
            const advance = online && !periodic;
            const next = withEvent(
              {
                ...pageRow,
                status: advance ? afterPaid(pageRow) : pageRow.status,
                reconcile: direct ? "免对账" : pageRow.reconcile,
                payments: [...(pageRow.payments ?? []), payment],
              },
              `承租方${online ? `在线支付（${v.channel}）` : "线下支付"} ${fmtMoney(v.amount)}${direct ? "（未对账）" : ""}${online ? "" : "，等待出租方确认到账"}`,
              by,
              [v.payer, v.ref, v.note].filter(Boolean).join(" · ") || undefined,
            );
            commit(next, online ? "支付成功" : "转账信息已登记，等待出租方确认到账");
            close();
          }}
        />
      ) : (
        <RentConfirmPayPage
          key={pageRow.id}
          order={pageRow}
          onBack={close}
          onSubmit={(v) => {
            const pending = pendingPayment(pageRow);
            const periodic = pageRow.status === "renting";
            const payments = pending
              ? (pageRow.payments ?? []).map((p) =>
                  p.no === pending.no
                    ? { ...p, state: "已到账" as const, amount: v.amount, ref: v.ref || p.ref }
                    : p,
                )
              : [
                  ...(pageRow.payments ?? []),
                  {
                    no: `PAY${pageRow.id.slice(2)}-${String((pageRow.payments?.length ?? 0) + 1).padStart(2, "0")}`,
                    amount: v.amount,
                    method: pageRow.payMethod,
                    at: `${v.receivedAt} ${nowStamp().slice(11)}`,
                    ref: v.ref || undefined,
                    statementNo: latest?.no,
                    state: "已到账" as const,
                  },
                ];
            const nextStatus = periodic ? pageRow.status : afterPaid(pageRow);
            const next = withEvent(
              {
                ...pageRow,
                status: nextStatus,
                payments,
                // 后付订单尾款结清即完成，押金同步退还
                ...(nextStatus === "done"
                  ? { depositState: "已退还" as const, depositRefundedAt: nowStamp() }
                  : {}),
              },
              `${by}确认收款 ${fmtMoney(v.amount)}${pageRow.payTerm === "先款后货" && !periodic ? "，订单转待发货" : nextStatus === "done" ? "，租金结清并退还押金" : ""}`,
              by,
              [v.ref, v.note].filter(Boolean).join(" · ") || undefined,
            );
            commit(next, `已确认收款 ${fmtMoney(v.amount)}`);
            close();
          }}
        />
      );
    return (
      <>
        {view}
        <Toast message={toast} />
      </>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <KpiStrip items={kpis[role]} />
      <FilterPanel
        draft={draft}
        onChange={setDraft}
        onSearch={() => {
          setApplied(draft);
          setTermApplied(termDraft);
        }}
        onReset={() => {
          setDraft(emptyBaseFilters);
          setApplied(emptyBaseFilters);
          setTermDraft("");
          setTermApplied("");
          setStatus("");
        }}
        keywordLabel="订单"
        keywordPlaceholder="订单号 / 商品名称 / 合同号"
        partyLabel={role === "buyer" ? "出租方" : "承租方"}
        partyOptions={parties}
        showSource={role === "seller"}
        dateLabel="下单时间"
        extra={
          <FilterRow label="履约方式">
            <Select
              label="履约方式"
              placeholder="全部"
              value={termDraft}
              options={payTermOptions}
              onChange={setTermDraft}
            />
          </FilterRow>
        }
      />
      <div className="overflow-hidden rounded-md border border-border bg-card">
        <StatusTabs
          order={rentStatusOrder}
          meta={rentStatusMeta}
          active={status}
          countOf={countOf}
          onSelect={setStatus}
          ariaLabel="租赁订单状态"
          right={`共 ${visible.length} 条`}
        />
        <OrderTable
          columns={visibleColumns(cols, role)}
          rows={visible}
          minWidth="1480px"
          emptyText="没有符合条件的租赁订单"
        />
      </div>

      {dialog && dialogRow && (
        <ActionDialog
          key={dialog.action.id + dialogRow.id}
          action={dialog.action}
          summary={
            <Summary>
              <span className="font-mono text-xs text-muted-foreground">
                {dialogRow.id}
              </span>{" "}
              · {dialogRow.goods.name} · {dialogRow.quantity.toLocaleString()}{" "}
              {dialogRow.goods.unit}
            </Summary>
          }
          onClose={() => setDialog(null)}
          onConfirm={(v) => run(dialogRow, dialog.action, v)}
        />
      )}
      <Toast message={toast} />
    </div>
  );
}

/* =====================================================================
 * 销售订单
 * ===================================================================== */

function saleActions(o: SaleOrder, role: OrderRole): ActionDef<SaleOrder>[] {
  const by = actorOf[role];
  const s = o.status;
  const list: ActionDef<SaleOrder>[] = [];
  const cancel: ActionDef<SaleOrder> = {
    id: "cancel",
    group: "合同",
    label: "取消订单",
    tone: "danger",
    fields: [{ key: "reason", label: "取消原因", required: true }],
    apply: (x, v) =>
      withEvent({ ...x, status: "cancelled" }, `${by}取消订单`, by, v.reason),
    toast: () => "订单已取消",
  };
  const afterNegotiated = (x: SaleOrder): SaleStatus =>
    x.payTerm === "先款后货" ? "toReconcile" : "toShip";
  const beforeDelivery =
    s === "negotiating" ||
    s === "toShip" ||
    ((s === "toReconcile" || s === "unpaid") && o.payTerm === "先款后货");

  if (s === "negotiating") {
    if (role === "buyer")
      list.push({
        id: "bid",
        group: "合同",
        label: "修改出价",
        fields: [
          {
            key: "price",
            label: `出价（¥/${o.goods.unit}）`,
            type: "number",
            prefix: "¥",
            required: true,
            initial: String(o.bidPrice ?? o.unitPrice),
          },
        ],
        apply: (x, v) =>
          withEvent(
            { ...x, bidPrice: Number(v.price) || x.bidPrice },
            `买方出价 ¥${v.price}/${x.goods.unit}`,
            by,
          ),
        toast: () => "出价已更新",
      });
    else {
      const bid = o.bidPrice ?? o.unitPrice;
      const unit = o.goods.unit;
      list.push({
        id: "negotiate",
        group: "合同",
        label: "处理议价",
        title: "处理买方议价",
        tone: "primary",
        fields: [
          {
            key: "decision",
            label: "处理方式",
            type: "choice",
            required: true,
            initial: "accept",
            options: [
              {
                value: "accept",
                label: "接受出价",
                description: `按 ¥${bid.toLocaleString("zh-CN", { maximumFractionDigits: 2 })}/${unit} 成交`,
              },
              {
                value: "counter",
                label: "还价",
                description: "向买方提出新单价",
              },
              {
                value: "reject",
                label: "拒绝议价",
                description: "关闭订单并告知原因",
                tone: "danger",
              },
            ],
          },
          {
            key: "price",
            label: `还价单价（¥/${unit}）`,
            type: "number",
            prefix: "¥",
            required: true,
            initial: String(o.unitPrice),
            visibleWhen: (v) => v.decision === "counter",
          },
          {
            key: "reason",
            label: "拒绝原因",
            required: true,
            placeholder: "将同步给买方",
            visibleWhen: (v) => v.decision === "reject",
          },
        ],
        confirmLabel: (v) =>
          v.decision === "accept"
            ? "确认成交"
            : v.decision === "counter"
              ? "发送还价"
              : "确认拒绝",
        confirmTone: (v) => (v.decision === "reject" ? "danger" : "primary"),
        apply: (x, v) => {
          const price = x.bidPrice ?? x.unitPrice;
          if (v.decision === "counter") {
            const counter = Number(v.price) || x.unitPrice;
            return withEvent(
              {
                ...x,
                unitPrice: counter,
                ...addBargain(x, { by, action: "还价", price: counter }),
              },
              `${by}还价 ¥${v.price}/${x.goods.unit}`,
              by,
            );
          }
          if (v.decision === "reject")
            return withEvent(
              {
                ...x,
                status: "cancelled",
                ...addBargain(x, {
                  by,
                  action: "拒绝",
                  price,
                  note: v.reason,
                }),
              },
              `${by}拒绝议价`,
              by,
              v.reason,
            );
          return withEvent(
            {
              ...x,
              status: afterNegotiated(x),
              unitPrice: price,
              reconcile: x.payTerm === "先款后货" ? "待对账" : x.reconcile,
              ...addBargain(x, { by, action: "接受", price }),
            },
            `${by}接受出价，按 ¥${price}/${x.goods.unit} 成交`,
            by,
          );
        },
        toast: (_x, v) =>
          v.decision === "accept"
            ? "已成交"
            : v.decision === "counter"
              ? "还价已发送"
              : "已拒绝议价",
      });
    }
  }

  if (s !== "negotiating" && s !== "cancelled") {
    if (!o.contractNo && role !== "buyer")
      list.push({
        id: "contract",
        group: "合同",
        label: "发起合同",
        instant: true,
        apply: (x) => x,
        toast: () => "",
      });
    if (o.contractNo && o.contractState === "待签署" && role === "buyer")
      list.push({
        id: "sign",
        group: "合同",
        label: "确认合同",
        tone: "primary",
        instant: true,
        apply: (x) => x,
        toast: () => "",
      });
  }
  // 买方的对账异议在「确认对账」页面内处理，不单独列出
  list.push(
    ...settleActions(o, role).filter(
      (a) => !(role === "buyer" && a.id === "dispute"),
    ),
  );

  if (role === "buyer") {
    if (s === "toShip")
      list.push({
        id: "urge",
        group: "发货",
        label: "催发货",
        instant: true,
        apply: (x) => withEvent(x, "催促发货", by),
        toast: () => "已发送发货提醒",
      });
    if (s === "shipped")
      list.push({
        id: "receive",
        group: "发货",
        label: "确认收货",
        tone: "primary",
        instant: true,
        apply: (x) => x,
        toast: () => "",
      });
    if (s === "done") {
      list.push({
        id: "after",
        group: "退货",
        label: "申请退货 / 售后",
        fields: [{ key: "reason", label: "售后原因", required: true }],
        apply: (x, v) =>
          withEvent(
            { ...x, status: "afterSale" },
            "买方申请售后",
            by,
            v.reason,
          ),
        toast: () => "售后申请已提交",
      });
      if (o.invoice === "已开票")
        list.push({
          id: "invoice",
          group: "支付",
          label: "查看发票",
          instant: true,
          apply: (x) => x,
          toast: () => "已打开电子发票",
        });
    }
  }
  if (role === "seller") {
    if (s === "toShip")
      list.push({
        id: "ship",
        group: "发货",
        label: (o.shipments?.length ?? 0) > 0 ? "继续发货" : "发货",
        instant: true,
        apply: (x) => x,
        toast: () => "",
      });
    if (s === "afterSale")
      list.push({
        id: "returnDone",
        group: "退货",
        label: "确认退货",
        title: "确认退货",
        fields: [
          {
            key: "qty",
            label: `退货数量（${o.goods.unit}）`,
            type: "number",
            required: true,
            initial: String(o.quantity),
          },
          {
            key: "refund",
            label: "退款金额",
            type: "number",
            prefix: "¥",
            required: true,
            initial: String(saleAmount(o)),
          },
          { key: "note", label: "验收说明" },
        ],
        apply: (x, v) =>
          withEvent(
            { ...x, status: "done" },
            `商家确认退货 ${v.qty}${x.goods.unit}，退款 ${fmtMoney(Number(v.refund) || 0)}`,
            by,
            v.note,
          ),
        toast: () => "已确认退货",
      });
    if (s === "done" && o.invoice === "待开票")
      list.push({
        id: "invoice",
        group: "支付",
        label: "开票",
        title: "开具发票",
        fields: [
          { key: "title", label: "发票抬头", required: true, initial: o.buyer },
          { key: "taxNo", label: "纳税人识别号", required: true },
          {
            key: "amount",
            label: "开票金额",
            type: "number",
            prefix: "¥",
            required: true,
            initial: String(o.statementAmount ?? saleAmount(o)),
          },
        ],
        apply: (x, v) =>
          withEvent(
            { ...x, invoice: "已开票", invoiceNo: `FP${x.id.slice(2)}` },
            `商家开具发票 ${fmtMoney(Number(v.amount) || saleAmount(x))}`,
            by,
            v.title,
          ),
        toast: () => "发票已开具",
      });
    if (s === "done" && !o.closed)
      list.push({
        id: "close",
        group: "合同",
        label: "结束订单",
        title: "结束订单",
        confirmLabel: "确认结束",
        apply: (x) =>
          withEvent(
            { ...x, closed: true },
            "商家结束订单",
            by,
            x.invoice === "待开票" ? "发票尚未开具" : undefined,
          ),
        toast: () => "订单已结束",
      });
  }
  if (role === "provider") {
    if (s === "toShip")
      list.push({
        id: "notify",
        group: "发货",
        label: "通知商家发货",
        instant: true,
        apply: (x) => withEvent(x, "服务商通知商家发货", by),
        toast: () => "已通知商家发货",
      });
    if (s === "shipped")
      list.push({
        id: "track",
        group: "发货",
        label: "跟进物流",
        instant: true,
        apply: (x) => withEvent(x, "服务商跟进物流", by),
        toast: () => "已同步物流",
      });
    // 与委托方（商家）的结算：商家发起结算单 → 服务商确认 → 服务商支付货款
    if (s !== "cancelled") {
      const { buyerPaid } = providerSettleView(o);
      const ss = o.sellerSettle;
      if (buyerPaid && !ss)
        list.push({
          id: "remindSeller",
          group: "结算",
          label: "提醒商家对账",
          instant: true,
          apply: (x) => withEvent(x, "服务商提醒商家发起结算单", by),
          toast: () => "已提醒商家发起结算单",
        });
      if (ss?.state === "待服务商确认")
        list.push({
          id: "sellerConfirm",
          group: "结算",
          label: "确认商家对账",
          tone: "primary",
          instant: true,
          apply: (x) => x,
          toast: () => "",
        });
      if (ss?.state === "待付款")
        list.push({
          id: "sellerPay",
          group: "结算",
          label: "支付商家货款",
          tone: "primary",
          instant: true,
          apply: (x) => x,
          toast: () => "",
        });
    }
  }
  if (beforeDelivery) list.push(cancel);
  return list;
}

function SaleOrders({ role }: { role: OrderRole }) {
  const own = saleOrdersData.filter((o) => ownsOrder(o, role));
  const {
    rows,
    dialog,
    dialogRow,
    detailRow,
    toast,
    run,
    trigger,
    commit,
    setDialog,
    setDetailId,
  } = useOrderList(own);
  const [contractId, setContractId] = useState<string | null>(null);
  const contractRow = contractId
    ? rows.find((o) => o.id === contractId)
    : undefined;
  const [reconcileId, setReconcileId] = useState<string | null>(null);
  const reconcileRow = reconcileId
    ? rows.find((o) => o.id === reconcileId)
    : undefined;
  const [shipId, setShipId] = useState<string | null>(null);
  const shipRow = shipId ? rows.find((o) => o.id === shipId) : undefined;
  /** 服务商本地操作页：确认商家发起的结算单 / 支付商家货款 */
  const [providerPage, setProviderPage] = useState<{
    id: string;
    mode: ProviderSettleMode;
  } | null>(null);
  const providerRow = providerPage
    ? rows.find((o) => o.id === providerPage.id)
    : undefined;
  /** 买方本地操作页：确认合同 / 确认收货 / 确认对账 / 付款（含免对账直接付款） */
  const [buyerPage, setBuyerPage] = useState<{
    id: string;
    kind: "sign" | "receive" | "reconcile" | "pay" | "payDirect";
  } | null>(null);
  const buyerRow = buyerPage
    ? rows.find((o) => o.id === buyerPage.id)
    : undefined;
  const [draft, setDraft] = useState<BaseFilters>(emptyBaseFilters);
  const [applied, setApplied] = useState<BaseFilters>(emptyBaseFilters);
  const [termDraft, setTermDraft] = useState("");
  const [termApplied, setTermApplied] = useState("");
  const [status, setStatus] = useState<SaleStatus | "">("");

  const match = (o: SaleOrder, f: BaseFilters, term: string) => {
    const kw = f.keyword.trim().toLowerCase();
    if (
      kw &&
      ![
        o.id,
        o.goods.name,
        o.goods.code,
        o.goods.listingNo ?? "",
        o.contractNo ?? "",
        o.logistics ?? "",
        o.pickupNo ?? "",
        o.shop,
        ...(o.lines ?? []).flatMap((l) => [l.name, l.code, l.listingNo ?? ""]),
      ].some((v) => v.toLowerCase().includes(kw))
    )
      return false;
    if (f.party && counterpart(o, role) !== f.party) return false;
    if (f.source && sourceOf(o) !== f.source) return false;
    if (term && o.payTerm !== term) return false;
    if (!inRange(o.createdAt, f.from, f.to)) return false;
    return true;
  };
  const base = rows.filter((o) => match(o, applied, termApplied));
  const visible = status ? base.filter((o) => o.status === status) : base;
  const countOf = (s: SaleStatus | "") =>
    s ? base.filter((o) => o.status === s).length : base.length;
  const parties = [...new Set(rows.map((o) => counterpart(o, role)))];

  const n = (...s: SaleStatus[]) =>
    rows.filter((o) => s.includes(o.status)).length;
  const month = rows.filter(
    (o) => o.createdAt.startsWith("2024-10") && o.status !== "cancelled",
  );
  const owed = rows
    .filter((o) => o.status === "toReconcile" || o.status === "unpaid")
    .reduce((s, o) => s + (o.statementAmount ?? saleAmount(o)), 0);
  const kpis: Record<OrderRole, Kpi[]> = {
    seller: [
      {
        label: "议价中",
        value: String(n("negotiating")),
        tone: n("negotiating") ? "warn" : "default",
      },
      {
        label: "待对账 / 待收款",
        value: String(n("toReconcile", "unpaid")),
        tone: n("toReconcile", "unpaid") ? "warn" : "default",
      },
      { label: "待发货", value: String(n("toShip")) },
      {
        label: "本月成交额",
        value: fmtMoney(
          month
            .filter((o) => o.status !== "negotiating")
            .reduce((s, o) => s + saleAmount(o), 0),
        ),
      },
    ],
    buyer: [
      { label: "待对账", value: String(n("toReconcile")) },
      {
        label: "待付款",
        value: String(n("unpaid")),
        tone: n("unpaid") ? "warn" : "default",
      },
      { label: "待收货", value: String(n("toShip", "shipped")) },
      {
        label: "待付金额",
        value: fmtMoney(owed),
        tone: owed ? "warn" : "default",
      },
    ],
    provider: [
      {
        label: "买方待对账 / 待收款",
        value: String(n("toReconcile", "unpaid")),
        tone: n("toReconcile", "unpaid") ? "warn" : "default",
      },
      {
        label: "待付商家货款",
        value: fmtMoney(
          rows
            .filter((o) => {
              const v = providerSettleView(o);
              return (
                o.status !== "cancelled" &&
                v.buyerPaid &&
                o.sellerSettle?.state !== "已结算"
              );
            })
            .reduce((s, o) => s + sellerPayable(o), 0),
        ),
        tone: rows.some(
          (o) =>
            o.status !== "cancelled" &&
            providerSettleView(o).buyerPaid &&
            o.sellerSettle?.state !== "已结算",
        )
          ? "warn"
          : "default",
      },
      { label: "待协调发货", value: String(n("toShip")) },
      {
        label: "累计服务收益",
        value: fmtMoney(
          rows
            .filter((o) => o.status !== "cancelled")
            .reduce((s, o) => s + providerGain(o), 0),
        ),
        tone: "good",
      },
    ],
  };

  const cols: Column<SaleOrder>[] = [
    {
      key: "id",
      label: "订单号",
      width: "132px",
      render: (o) => <IdCell id={o.id} sub={o.contractNo} />,
    },
    {
      key: "goods",
      label: "商品 / 上架单",
      width: "minmax(200px,1.4fr)",
      render: (o) => (
        <GoodsCell
          name={o.goods.name}
          spec={o.goods.spec}
          qty={o.quantity}
          unit={o.goods.unit}
          code={o.goods.code}
          listingNo={o.goods.listingNo}
          extraCount={o.lines && o.lines.length > 1 ? o.lines.length - 1 : 0}
        />
      ),
    },
    {
      key: "buyer",
      label: "买方",
      width: "minmax(150px,1fr)",
      roles: ["seller"],
      render: (o) => (
        <PartyCell
          name={o.buyer}
          sub={o.provider ? `代理：${o.provider}` : "自营"}
          subTone={o.provider ? "primary" : "muted"}
        />
      ),
    },
    {
      key: "shop",
      label: "所属店铺",
      width: "minmax(130px,1fr)",
      roles: ["seller"],
      render: (o) => <PartyCell name={o.shop} />,
    },
    {
      key: "sellerParty",
      label: "卖方",
      width: "minmax(150px,1fr)",
      roles: ["buyer"],
      render: (o) => (
        <PartyCell
          name={o.provider ?? o.seller}
          sub={o.provider ? `商家：${o.seller}` : undefined}
        />
      ),
    },
    {
      key: "owner",
      label: "委托商家",
      width: "minmax(130px,1fr)",
      roles: ["provider"],
      render: (o) => <PartyCell name={o.seller} />,
    },
    {
      key: "purchaser",
      label: "买方",
      width: "minmax(130px,1fr)",
      roles: ["provider"],
      render: (o) => <PartyCell name={o.buyer} />,
    },
    {
      key: "price",
      label: "底价 / 成交价",
      width: "120px",
      roles: ["provider"],
      render: (o) => (
        <MoneyCell
          main={`¥ ${o.unitPrice.toLocaleString("zh-CN", { maximumFractionDigits: 2 })}/${o.goods.unit}`}
          sub={`底价 ¥ ${(o.basePrice ?? 0).toLocaleString("zh-CN", { maximumFractionDigits: 2 })}`}
        />
      ),
    },
    {
      key: "amount",
      label: role === "provider" ? "服务收益" : "订单金额",
      width: "150px",
      align: "right",
      render: (o) =>
        role === "provider" ? (
          <MoneyCell
            main={fmtMoney(providerGain(o))}
            sub={`订单 ${fmtMoney(saleAmount(o))}`}
            tone="good"
          />
        ) : (
          <MoneyCell
            main={fmtMoney(saleAmount(o))}
            sub={[
              taxRatesOf(o).map(taxLabel).join(" / "),
              o.freight ? `运费 ${fmtMoney(o.freight)}` : "免运费",
            ].join(" · ")}
          />
        ),
    },
    {
      key: "settle",
      label: role === "provider" ? "买方对账 / 商家结算" : "履约 / 对账",
      width: role === "provider" ? "150px" : "96px",
      render: (o) =>
        role === "provider" ? (
          <DualSettleCell o={o} />
        ) : (
          <SettleCell o={o} />
        ),
    },
    {
      key: "status",
      label: "状态",
      width: "72px",
      render: (o) => (
        <Tag className={saleStatusMeta[o.status].className}>
          {saleStatusMeta[o.status].label}
        </Tag>
      ),
    },
    {
      key: "created",
      label: "下单时间",
      width: "92px",
      render: (o) => <Stamp value={o.createdAt} />,
    },
    {
      key: "actions",
      label: "操作",
      width: "minmax(220px,1.4fr)",
      render: (o) => (
        <ActionCell
          actions={saleActions(o, role)}
          onAction={(a) => {
            if (a.id === "contract") return setContractId(o.id);
            if (a.id === "statement" && role !== "buyer")
              return setReconcileId(o.id);
            if (a.id === "ship" && role === "seller") return setShipId(o.id);
                if (role === "provider" && a.id === "sellerConfirm")
                  return setProviderPage({ id: o.id, mode: "confirm" });
            if (role === "provider" && a.id === "sellerPay")
              return setProviderPage({ id: o.id, mode: "pay" });
            if (
              role === "buyer" &&
              (a.id === "sign" ||
                a.id === "receive" ||
                a.id === "reconcile" ||
                a.id === "pay" ||
                a.id === "payDirect")
            )
              return setBuyerPage({ id: o.id, kind: a.id });
            trigger(o, a);
          }}
          extra={
            <ActionLink onClick={() => setDetailId(o.id)}>详情</ActionLink>
          }
        />
      ),
    },
  ];

  if (detailRow)
    return (
      <>
        <SaleDetailPage
          key={detailRow.id}
          order={detailRow}
          role={role}
          onBack={() => setDetailId(null)}
        />
        <Toast message={toast} />
      </>
    );

  if (providerPage && providerRow) {
    const by = actorOf[role];
    const close = () => setProviderPage(null);
    return (
      <>
        <ProviderSettlePage
          key={`${providerRow.id}-${providerPage.mode}`}
          order={providerRow}
          mode={providerPage.mode}
          onBack={close}
          onSubmit={(v) => {
            const stamp = nowStamp();
            const ss = providerRow.sellerSettle;
            if (!ss) return close();
            if (v.mode === "confirm") {
              const ok = v.result === "confirm";
              commit(
                withEvent(
                  {
                    ...providerRow,
                    sellerSettle: {
                      ...ss,
                      state: ok ? "待付款" : "有异议",
                      confirmedAt: ok ? stamp : ss.confirmedAt,
                      reply: v.note || undefined,
                    },
                  },
                  ok
                    ? `服务商确认商家结算单 ${fmtMoney(ss.payable)}，待支付货款`
                    : "服务商对商家结算单提出异议",
                  by,
                  [ss.no, v.note].filter(Boolean).join(" · "),
                ),
                ok ? "已确认商家对账，可支付货款" : "异议已反馈给商家",
              );
            } else {
              commit(
                withEvent(
                  {
                    ...providerRow,
                    sellerSettle: {
                      ...ss,
                      state: "已结算",
                      settledAt: stamp,
                      method: v.method === "对公转账" ? "线下支付" : "在线支付",
                      ref: v.ref || undefined,
                    },
                  },
                  `服务商支付商家货款 ${fmtMoney(ss.payable)}（${v.method}）`,
                  by,
                  [v.ref, v.note].filter(Boolean).join(" · "),
                ),
                `已支付商家货款 ${fmtMoney(ss.payable)}`,
              );
            }
            close();
          }}
        />
        <Toast message={toast} />
      </>
    );
  }

  if (buyerPage && buyerRow) {
    const by = actorOf[role];
    const close = () => setBuyerPage(null);
    const page =
      buyerPage.kind === "sign" ? (
        <SaleContractConfirmPage
          key={buyerRow.id}
          order={buyerRow}
          onBack={close}
          onSubmit={(v) => {
            const offline = buyerRow.contractSign === "线下";
            commit(
              withEvent(
                { ...buyerRow, contractState: "已签署" },
                offline
                  ? "买方确认商家登记的线下合同，合同归档生效"
                  : `买方 ${v.signer} 完成电子签署，合同生效`,
                by,
                [buyerRow.contractNo, v.note].filter(Boolean).join(" · "),
              ),
              offline ? "已确认线下合同" : "合同已签署",
            );
            close();
          }}
        />
      ) : buyerPage.kind === "receive" ? (
        <SaleReceivePage
          key={buyerRow.id}
          order={buyerRow}
          onBack={close}
          onSubmit={(v) => {
            const total = v.lines.reduce((s, l) => s + l.quantity, 0);
            const next = withEvent(
              {
                ...buyerRow,
                status: afterDelivered(buyerRow),
                reconcile:
                  buyerRow.payTerm === "货到付款"
                    ? "待对账"
                    : buyerRow.reconcile,
                shipments: buyerRow.shipments?.map((s) => ({
                  ...s,
                  state: "已签收" as const,
                })),
              },
              v.intact
                ? `买方确认收货，实收 ${total.toLocaleString()}，货物完好`
                : `买方确认收货，实收 ${total.toLocaleString()}，存在差异 / 破损`,
              by,
              [`${v.receiver} · ${v.receivedAt}`, v.note]
                .filter(Boolean)
                .join(" · "),
            );
            commit(
              next,
              next.status === "toReconcile"
                ? "已确认收货，等待卖方对账"
                : "已确认收货，订单完成",
            );
            close();
          }}
        />
      ) : buyerPage.kind === "reconcile" ? (
        <SaleStatementConfirmPage
          key={buyerRow.id}
          order={buyerRow}
          onBack={close}
          onSubmit={(v) => {
            const amount =
              buyerRow.statementAmount ?? settleAmount(buyerRow);
            if (v.result === "dispute") {
              commit(
                withEvent(
                  { ...buyerRow, ...replyStatement(buyerRow, "有异议", v.reason) },
                  "买方提出对账异议",
                  by,
                  v.reason,
                ),
                "异议已提交，等待卖方修改对账单",
              );
            } else {
              commit(
                withEvent(
                  {
                    ...buyerRow,
                    status: "unpaid",
                    reconcile: "已对账",
                    ...replyStatement(buyerRow, "已确认", v.note),
                  },
                  `买方确认对账 ${fmtMoney(amount)}，订单转待付款`,
                  by,
                  v.note,
                ),
                "对账已确认，可前往付款",
              );
            }
            close();
          }}
        />
      ) : (
        <SalePayPage
          key={buyerRow.id}
          order={buyerRow}
          skipReconcile={buyerPage.kind === "payDirect"}
          onBack={close}
          onSubmit={(v) => {
            const direct = buyerPage.kind === "payDirect";
            const seq = (buyerRow.payments?.length ?? 0) + 1;
            const latest = buyerRow.statements?.[buyerRow.statements.length - 1];
            const online = v.method === "在线支付";
            const payment: Payment = {
              no: `PAY${buyerRow.id.slice(2)}-${String(seq).padStart(2, "0")}`,
              amount: v.amount,
              method: v.method,
              at: nowStamp(),
              ref: v.ref || undefined,
              voucher: v.voucher,
              statementNo: direct ? undefined : latest?.no,
              state: online ? "已到账" : "待确认",
            };
            const next = withEvent(
              {
                ...buyerRow,
                status: afterPaid(buyerRow),
                reconcile: direct ? "免对账" : buyerRow.reconcile,
                payments: [...(buyerRow.payments ?? []), payment],
              },
              `买方${online ? `在线支付（${v.channel}）` : "线下支付"} ${fmtMoney(v.amount)}${direct ? "（未对账）" : ""}`,
              by,
              [v.ref, v.note].filter(Boolean).join(" · ") || undefined,
            );
            commit(
              next,
              online
                ? "支付成功"
                : "转账信息已登记，等待卖方确认到账",
            );
            close();
          }}
        />
      );
    return (
      <>
        {page}
        <Toast message={toast} />
      </>
    );
  }

  if (reconcileRow)
    return (
      <>
        <SaleReconcilePage
          key={reconcileRow.id}
          order={reconcileRow}
          onBack={() => setReconcileId(null)}
          onCreate={(d) => {
            const seq = (reconcileRow.statements?.length ?? 0) + 1;
            const statement: Statement = {
              no: d.no,
              seq,
              amount: d.amount,
              cycle: d.cycle,
              period: d.period,
              periodStart: d.periodStart,
              periodEnd: d.periodEnd,
              lines: d.lines,
              contact: d.contact || undefined,
              phone: d.phone || undefined,
              settleDue: d.settleDue || undefined,
              note: d.note || undefined,
              attachment: d.attachment || undefined,
              state: "待确认",
              createdAt: nowStamp(),
            };
            const next = withEvent(
              {
                ...reconcileRow,
                statementAmount: d.amount,
                statements: [...(reconcileRow.statements ?? []), statement],
              },
              `${actorOf[role]}发送对账单 ${fmtMoney(d.amount)}（第 ${seq} 期）`,
              actorOf[role],
              d.note || undefined,
            );
            commit(next, `第 ${seq} 期对账单已发送给买方`);
          }}
        />
        <Toast message={toast} />
      </>
    );

  if (shipRow)
    return (
      <>
        <SaleShipPage
          key={shipRow.id}
          order={shipRow}
          onBack={() => setShipId(null)}
          onSubmit={(v) => {
            const seq = (shipRow.shipments?.length ?? 0) + 1;
            const shipment: Shipment = {
              no: v.no,
              seq,
              mode: v.mode,
              company: v.company,
              logisticsNo: v.logisticsNo,
              shippedAt: v.shippedAt,
              contact: v.contact || undefined,
              phone: v.phone || undefined,
              lines: v.lines,
              note: v.note || undefined,
              state: "运输中",
              createdAt: nowStamp(),
            };
            const withShipment: SaleOrder = {
              ...shipRow,
              shipments: [...(shipRow.shipments ?? []), shipment],
              shipCompany: v.company,
              logistics: v.mode === "物流配送" ? v.logisticsNo : shipRow.logistics,
              pickupNo: v.mode === "买方自提" ? v.logisticsNo : shipRow.pickupNo,
            };
            const allDone = fullyShipped(withShipment);
            const totalQty = v.lines.reduce((s, l) => s + l.quantity, 0);
            const next = withEvent(
              { ...withShipment, status: allDone ? "shipped" : withShipment.status },
              allDone
                ? seq > 1
                  ? `商家完成第 ${seq} 批发货，订单全部发出`
                  : "商家发货"
                : `商家第 ${seq} 批发货（部分发货，共 ${totalQty.toLocaleString()}）`,
              actorOf[role],
              `${v.company} · ${v.logisticsNo}`,
            );
            commit(
              next,
              allDone ? "已发货" : `第 ${seq} 批已发货，剩余数量可继续发货`,
            );
            setShipId(null);
          }}
        />
        <Toast message={toast} />
      </>
    );

  if (contractRow)
    return (
      <>
        <SaleContractPage
          key={contractRow.id}
          order={contractRow}
          onBack={() => setContractId(null)}
          onSubmit={(v) => {
            const by = actorOf[role];
            const online = v.mode === "线上";
            const next = withEvent(
              {
                ...contractRow,
                contractNo: v.no,
                contractSign: v.mode,
                contractState: "待签署" as const,
              },
              online
                ? `商家发起线上合同，待 ${v.signer} 电子签署`
                : "商家登记线下签署合同，上传盖章扫描件，待买方确认",
              by,
              `${v.no} · ${v.template}${online ? "" : ` · 签署日期 ${v.signedAt} · ${v.file}`}`,
            );
            commit(
              next,
              online
                ? "线上合同已发起，等待买方签署"
                : "线下合同已登记，等待买方确认",
            );
            setContractId(null);
          }}
        />
        <Toast message={toast} />
      </>
    );

  return (
    <div className="flex flex-col gap-4">
      <KpiStrip items={kpis[role]} />
      <FilterPanel
        draft={draft}
        onChange={setDraft}
        onSearch={() => {
          setApplied(draft);
          setTermApplied(termDraft);
        }}
        onReset={() => {
          setDraft(emptyBaseFilters);
          setApplied(emptyBaseFilters);
          setTermDraft("");
          setTermApplied("");
          setStatus("");
        }}
        keywordLabel="订单"
        keywordPlaceholder="订单号 / 商品名称或编码 / 上架单号 / 合同编号 / 物流单号"
        partyLabel={role === "buyer" ? "卖方" : "买方"}
        partyOptions={parties}
        showSource={role === "seller"}
        dateLabel="下单时间"
        extra={
          <FilterRow label="履约方式">
            <Select
              label="履约方式"
              placeholder="全部"
              value={termDraft}
              options={payTermOptions}
              onChange={setTermDraft}
            />
          </FilterRow>
        }
      />
      <div className="overflow-hidden rounded-md border border-border bg-card">
        <StatusTabs
          order={saleStatusOrder}
          meta={saleStatusMeta}
          active={status}
          countOf={countOf}
          onSelect={setStatus}
          ariaLabel="销售订单状态"
          right={`共 ${visible.length} 条`}
        />
        <OrderTable
          columns={visibleColumns(cols, role)}
          rows={visible}
          minWidth="1360px"
          emptyText="没有符合条件的销售订单"
        />
      </div>

      {dialog && dialogRow && (
        <ActionDialog
          key={dialog.action.id + dialogRow.id}
          action={dialog.action}
          summary={
            <Summary>
              <span className="font-mono text-xs text-muted-foreground">
                {dialogRow.id}
              </span>{" "}
              · {dialogRow.goods.name} · {dialogRow.quantity.toLocaleString()}{" "}
              {dialogRow.goods.unit} · {fmtMoney(saleAmount(dialogRow))}
            </Summary>
          }
          onClose={() => setDialog(null)}
          onConfirm={(v) => run(dialogRow, dialog.action, v)}
        />
      )}
      <Toast message={toast} />
    </div>
  );
}

/* =====================================================================
 * 售后处理
 * ===================================================================== */

/** 当前角色是否为该售后单的责任处理方 */
function isRespondent(o: AfterOrder, role: OrderRole) {
  return (
    (role === "seller" && o.respondent === "商家") ||
    (role === "provider" && o.respondent === "服务商")
  );
}

function afterActions(o: AfterOrder, role: OrderRole): ActionDef<AfterOrder>[] {
  const by = actorOf[role];
  const s = o.status;
  const list: ActionDef<AfterOrder>[] = [];
  const money =
    o.type === "refund" || o.type === "return" || o.type === "deposit";

  if (role === "buyer") {
    if (s === "pending")
      list.push({
        id: "withdraw",
        label: "撤销申请",
        tone: "danger",
        confirmLabel: "确认撤销",
        apply: (x) =>
          withEvent({ ...x, status: "withdrawn" }, "买/租方撤销申请", by),
        toast: () => "售后申请已撤销",
      });
    if (s === "awaitReturn")
      list.push({
        id: "returnShip",
        label: "填写退货物流",
        fields: [
          { key: "company", label: "物流公司", required: true },
          { key: "no", label: "运单号", required: true },
        ],
        apply: (x, v) =>
          withEvent(
            { ...x, returnLogistics: `${v.company} ${v.no}` },
            "买/租方寄回商品",
            by,
            `${v.company} ${v.no}`,
          ),
        toast: () => "退货物流已提交",
      });
    if (s === "processing" || s === "awaitRefund")
      list.push({
        id: "urge",
        label: "催处理",
        instant: true,
        apply: (x) => withEvent(x, "买/租方催促处理", by),
        toast: () => "已发送处理提醒",
      });
    if (s === "rejected")
      list.push({
        id: "platform",
        label: "申请平台介入",
        fields: [{ key: "reason", label: "申诉说明", required: true }],
        apply: (x, v) =>
          withEvent(
            { ...x, status: "platform", handler: "平台 · 客服专员" },
            "买/租方申请平台介入",
            by,
            v.reason,
          ),
        toast: () => "已提交平台介入",
      });
    return list;
  }

  if (!isRespondent(o, role)) return list;

  if (s === "pending") {
    list.push({
      id: "accept",
      label: "同意",
      title: `同意${afterTypeMeta[o.type].label}`,
      fields: [
        ...(money
          ? [
              {
                key: "amount",
                label: "退款金额",
                type: "number" as const,
                prefix: "¥",
                required: true,
                initial: String(o.amount),
              },
            ]
          : []),
        { key: "note", label: "处理说明" },
      ],
      apply: (x, v) => {
        const next: AfterStatus =
          x.type === "return"
            ? "awaitReturn"
            : money
              ? "awaitRefund"
              : "processing";
        const amount = money ? Number(v.amount) || x.amount : x.amount;
        return withEvent(
          {
            ...x,
            status: next,
            amount,
            handler: `${by} · ${role === "seller" ? "售后专员" : "李工"}`,
          },
          `${by}同意${afterTypeMeta[x.type].label}${money ? ` ${fmtMoney(amount)}` : ""}`,
          by,
          v.note,
        );
      },
      toast: () => "已同意",
    });
    list.push({
      id: "reject",
      label: "拒绝",
      tone: "danger",
      fields: [{ key: "reason", label: "拒绝原因", required: true }],
      apply: (x, v) =>
        withEvent(
          {
            ...x,
            status: "rejected",
            note: v.reason,
            handler: `${by} · 售后专员`,
          },
          `${by}拒绝申请`,
          by,
          v.reason,
        ),
      toast: () => "已拒绝该售后申请",
    });
    if (role === "provider")
      list.push({
        id: "forward",
        label: "转交商家",
        confirmLabel: "确认转交",
        apply: (x) =>
          withEvent(
            { ...x, respondent: "商家", handler: "商家 · 待分配" },
            "服务商转交委托商家处理",
            by,
          ),
        toast: () => "已转交商家",
      });
  }
  if (s === "awaitReturn")
    list.push({
      id: "received",
      label: "确认收到退货",
      confirmLabel: "确认签收",
      apply: (x) =>
        withEvent(
          { ...x, status: x.type === "return" ? "awaitRefund" : "processing" },
          `${by}确认收到退货`,
          by,
        ),
      toast: () => "已签收",
    });
  if (s === "awaitRefund")
    list.push({
      id: "refund",
      label: "确认退款",
      confirmLabel: `确认退款 ${fmtMoney(o.amount)}`,
      apply: (x) =>
        withEvent(
          { ...x, status: "done" },
          `${by}完成退款 ${fmtMoney(x.amount)}`,
          by,
        ),
      toast: () => "退款已完成",
    });
  if (s === "processing")
    list.push({
      id: "finish",
      label: "处理完成",
      fields: [{ key: "note", label: "处理结果", required: true }],
      apply: (x, v) =>
        withEvent(
          { ...x, status: "done", note: v.note },
          `${by}处理完成`,
          by,
          v.note,
        ),
      toast: () => "售后已处理完成",
    });
  return list;
}

function AfterOrders({ role }: { role: OrderRole }) {
  const own = afterOrdersData.filter((o) => ownsOrder(o, role));
  const {
    rows,
    dialog,
    dialogRow,
    detailRow,
    toast,
    run,
    trigger,
    setDialog,
    setDetailId,
  } = useOrderList(own);
  const [draft, setDraft] = useState<BaseFilters>(emptyBaseFilters);
  const [applied, setApplied] = useState<BaseFilters>(emptyBaseFilters);
  const [typeDraft, setTypeDraft] = useState("");
  const [typeApplied, setTypeApplied] = useState("");
  const [status, setStatus] = useState<AfterStatus | "">("");

  const other = (o: AfterOrder) =>
    role === "buyer"
      ? o.respondent === "服务商"
        ? (o.provider ?? o.seller)
        : o.seller
      : o.applicant;
  const match = (o: AfterOrder, f: BaseFilters, t: string) => {
    const kw = f.keyword.trim().toLowerCase();
    if (
      kw &&
      !o.id.toLowerCase().includes(kw) &&
      !o.orderId.toLowerCase().includes(kw) &&
      !o.goods.name.toLowerCase().includes(kw)
    )
      return false;
    if (f.party && other(o) !== f.party) return false;
    if (f.source && sourceOf(o) !== f.source) return false;
    if (t && afterTypeMeta[o.type].label !== t) return false;
    if (!inRange(o.createdAt, f.from, f.to)) return false;
    return true;
  };
  const base = rows.filter((o) => match(o, applied, typeApplied));
  const visible = status ? base.filter((o) => o.status === status) : base;
  const countOf = (s: AfterStatus | "") =>
    s ? base.filter((o) => o.status === s).length : base.length;
  const parties = [...new Set(rows.map(other))];

  const n = (...s: AfterStatus[]) =>
    rows.filter((o) => s.includes(o.status)).length;
  const mine = rows.filter((o) => isRespondent(o, role));
  const kpis: Record<OrderRole, Kpi[]> = {
    seller: [
      {
        label: "待我处理",
        value: String(mine.filter((o) => o.status === "pending").length),
        tone: mine.some((o) => o.status === "pending") ? "warn" : "default",
      },
      { label: "处理中", value: String(n("processing", "awaitReturn")) },
      {
        label: "待退款金额",
        value: fmtMoney(
          rows
            .filter((o) => o.status === "awaitRefund")
            .reduce((s, o) => s + o.amount, 0),
        ),
      },
      {
        label: "平台介入",
        value: String(n("platform")),
        tone: n("platform") ? "warn" : "default",
      },
    ],
    buyer: [
      {
        label: "申请中",
        value: String(n("pending", "processing", "awaitReturn", "awaitRefund")),
      },
      { label: "待我退货", value: String(n("awaitReturn")) },
      { label: "已完成", value: String(n("done")), tone: "good" },
      {
        label: "已拒绝 / 介入",
        value: String(n("rejected", "platform")),
        tone: n("rejected") ? "warn" : "default",
      },
    ],
    provider: [
      {
        label: "待我受理",
        value: String(mine.filter((o) => o.status === "pending").length),
        tone: mine.some((o) => o.status === "pending") ? "warn" : "default",
      },
      { label: "处理中", value: String(n("processing", "awaitReturn")) },
      {
        label: "已转交商家",
        value: String(rows.filter((o) => o.respondent === "商家").length),
      },
      {
        label: "本月售后金额",
        value: fmtMoney(
          rows
            .filter((o) => o.createdAt.startsWith("2024-10"))
            .reduce((s, o) => s + o.amount, 0),
        ),
      },
    ],
  };

  const cols: Column<AfterOrder>[] = [
    {
      key: "id",
      label: "售后单号",
      width: "128px",
      render: (o) => <IdCell id={o.id} />,
    },
    {
      key: "order",
      label: "关联订单",
      width: "150px",
      render: (o) => (
        <span className="flex items-center gap-1.5">
          <Tag
            className={
              bizMeta[o.orderKind === "rent" ? "rent" : "sale"].className
            }
          >
            {o.orderKind === "rent" ? "租赁" : "销售"}
          </Tag>
          <span className="font-mono text-xs">{o.orderId}</span>
        </span>
      ),
    },
    {
      key: "goods",
      label: "商品",
      width: "minmax(170px,1.2fr)",
      render: (o) => (
        <GoodsCell
          name={o.goods.name}
          spec={o.goods.spec}
          qty={o.quantity}
          unit={o.goods.unit}
        />
      ),
    },
    {
      key: "type",
      label: "售后类型",
      width: "84px",
      render: (o) => (
        <Tag className={afterTypeMeta[o.type].className}>
          {afterTypeMeta[o.type].label}
        </Tag>
      ),
    },
    {
      key: "applicant",
      label: "申请方",
      width: "minmax(140px,1fr)",
      roles: ["seller", "provider"],
      render: (o) => (
        <PartyCell
          name={o.applicant}
          sub={
            o.provider
              ? `${role === "seller" ? "代理" : "商家"}：${role === "seller" ? o.provider : o.seller}`
              : "自营"
          }
          subTone={o.provider ? "primary" : "muted"}
        />
      ),
    },
    {
      key: "respondentParty",
      label: "处理方",
      width: "minmax(140px,1fr)",
      roles: ["buyer"],
      render: (o) => <PartyCell name={other(o)} sub={o.respondent} />,
    },
    {
      key: "reason",
      label: "申请原因",
      width: "minmax(180px,1.4fr)",
      render: (o) => (
        <span
          className="line-clamp-2 text-xs leading-4 text-muted-foreground"
          title={o.reason}
        >
          {o.reason}
        </span>
      ),
    },
    {
      key: "amount",
      label: "申请金额",
      width: "92px",
      align: "right",
      render: (o) => <MoneyCell main={o.amount ? fmtMoney(o.amount) : "—"} />,
    },
    {
      key: "status",
      label: "状态",
      width: "88px",
      render: (o) => (
        <span className="flex flex-col items-start gap-1">
          <Tag className={afterStatusMeta[o.status].className}>
            {afterStatusMeta[o.status].label}
          </Tag>
          {role !== "buyer" &&
            !isRespondent(o, role) &&
            o.status !== "done" &&
            o.status !== "withdrawn" && (
              <span className="text-[11px] text-muted-foreground">
                {o.respondent}处理中
              </span>
            )}
        </span>
      ),
    },
    {
      key: "handler",
      label: "处理人",
      width: "104px",
      roles: ["seller", "provider"],
      render: (o) => (
        <span className="text-xs text-muted-foreground">
          {o.handler ?? "待分配"}
        </span>
      ),
    },
    {
      key: "created",
      label: "申请时间",
      width: "92px",
      render: (o) => <Stamp value={o.createdAt} />,
    },
    {
      key: "actions",
      label: "操作",
      width: "minmax(140px,1fr)",
      render: (o) => (
        <ActionCell
          actions={afterActions(o, role)}
          onAction={(a) => trigger(o, a)}
          extra={
            <ActionLink onClick={() => setDetailId(o.id)}>详情</ActionLink>
          }
        />
      ),
    },
  ];

  const detailSections = (o: AfterOrder): DetailSection[] => [
    {
      title: "售后申请",
      rows: [
        [
          "关联订单",
          `${o.orderKind === "rent" ? "租赁订单" : "销售订单"} ${o.orderId}`,
        ],
        ["售后类型", afterTypeMeta[o.type].label],
        [
          "商品",
          `${o.goods.name} · ${o.quantity.toLocaleString()} ${o.goods.unit}`,
        ],
        ["申请金额", o.amount ? fmtMoney(o.amount) : "—"],
        ["申请原因", o.reason],
        ["退货物流", o.returnLogistics ?? "—"],
      ],
    },
    {
      title: "处理",
      rows: [
        ["申请方", o.applicant],
        [
          "责任处理方",
          `${o.respondent}${o.respondent === "服务商" ? ` · ${o.provider ?? ""}` : ` · ${o.seller}`}`,
        ],
        ["处理人", o.handler ?? "待分配"],
        ["处理结果", o.note ?? "—"],
      ],
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <KpiStrip items={kpis[role]} />
      <FilterPanel
        draft={draft}
        onChange={setDraft}
        onSearch={() => {
          setApplied(draft);
          setTypeApplied(typeDraft);
        }}
        onReset={() => {
          setDraft(emptyBaseFilters);
          setApplied(emptyBaseFilters);
          setTypeDraft("");
          setTypeApplied("");
          setStatus("");
        }}
        keywordLabel="单号"
        keywordPlaceholder="售后单号 / 订单号 / 商品"
        partyLabel={role === "buyer" ? "处理方" : "申请方"}
        partyOptions={parties}
        showSource={role === "seller"}
        dateLabel="申请时间"
        extra={
          <FilterRow label="售后类型">
            <Select
              label="售后类型"
              placeholder="全部"
              value={typeDraft}
              options={Object.values(afterTypeMeta).map((m) => m.label)}
              onChange={setTypeDraft}
            />
          </FilterRow>
        }
      />
      <div className="overflow-hidden rounded-md border border-border bg-card">
        <StatusTabs
          order={afterStatusOrder}
          meta={afterStatusMeta}
          active={status}
          countOf={countOf}
          onSelect={setStatus}
          ariaLabel="售后状态"
          right={`共 ${visible.length} 条`}
        />
        <OrderTable
          columns={visibleColumns(cols, role)}
          rows={visible}
          minWidth="1240px"
          emptyText="没有符合条件的售后单"
        />
      </div>

      {dialog && dialogRow && (
        <ActionDialog
          key={dialog.action.id + dialogRow.id}
          action={dialog.action}
          summary={
            <Summary>
              <span className="font-mono text-xs text-muted-foreground">
                {dialogRow.id}
              </span>{" "}
              · {afterTypeMeta[dialogRow.type].label} · {dialogRow.goods.name}
              {dialogRow.amount ? ` · ${fmtMoney(dialogRow.amount)}` : ""}
            </Summary>
          }
          onClose={() => setDialog(null)}
          onConfirm={(v) => run(dialogRow, dialog.action, v)}
        />
      )}
      {detailRow && (
        <DetailModal
          title={`售后单 ${detailRow.id}`}
          status={
            <Tag className={afterStatusMeta[detailRow.status].className}>
              {afterStatusMeta[detailRow.status].label}
            </Tag>
          }
          sections={detailSections(detailRow)}
          timeline={detailRow.timeline}
          onClose={() => setDetailId(null)}
        />
      )}
      <Toast message={toast} />
    </div>
  );
}

/* ---------- 入口 ---------- */

export function OrdersPage({
  role,
  kind,
}: {
  role: OrderRole;
  kind: OrdersKind;
}) {
  if (kind === "rent") return <RentOrders key={role} role={role} />;
  if (kind === "sale") return <SaleOrders key={role} role={role} />;
  return <AfterOrders key={role} role={role} />;
}

export const demoAccounts = DEMO;
