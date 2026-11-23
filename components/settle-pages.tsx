"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Download } from "lucide-react";
import { cn } from "@/lib/utils";
import { Select } from "@/components/shop-form-fields";
import { ActionLink, Tag } from "@/components/goods-list";
import {
  FilterPanel,
  FilterRow,
  IdCell,
  KpiStrip,
  MoneyCell,
  OrderTable,
  PartyCell,
  Stamp,
  StatusTabs,
  Toast,
  emptyBaseFilters,
  type BaseFilters,
  type Column,
  type Kpi,
} from "@/components/orders-shared";
import {
  BillConfirmPage,
  BillDetailPage,
  BillPayPage,
  BillStateTag,
  InvoiceStageTag,
  IssueInvoicePage,
  RequestInvoicePage,
} from "@/components/settle-forms";
import { InvoicePage } from "@/components/settle-invoice-page";
import { TODAY, actorOf, fmtMoney, type OrderRole } from "@/lib/orders-data";
import {
  billActions,
  billStateMeta,
  billStateOrder,
  billSummary,
  billTypes,
  billsFor,
  confirmBillPayment,
  issueInvoice,
  ledgerFor,
  ledgerSummary,
  payBill,
  requestInvoice,
  useSettleVersion,
  type AnyOrder,
  type Bill,
  type BillState,
  type BillType,
  type LedgerEntry,
  type LedgerKind,
} from "@/lib/settle-data";

export type SettleView = "overview" | "bill" | "detail" | "invoice";

type Props = {
  role: OrderRole;
  view: SettleView;
  /** 跳转到订单列表并定位到该订单 */
  onOpenOrder: (order: AnyOrder) => void;
  /** 切换结算子页面 */
  onGo: (view: Exclude<SettleView, "overview">) => void;
};

const ROLE_PARTY_LABEL: Record<OrderRole, string> = {
  seller: "结算对象",
  buyer: "收款方",
  provider: "结算对象",
};

function matchesBase(f: BaseFilters, text: string, party: string, date: string) {
  if (f.keyword && !text.toLowerCase().includes(f.keyword.trim().toLowerCase())) return false;
  if (f.party && party !== f.party) return false;
  const d = date.slice(0, 10);
  if (f.from && d < f.from) return false;
  if (f.to && d > f.to) return false;
  return true;
}

function orderKindLabel(o: AnyOrder) {
  return o.kind === "rent" ? "租赁订单" : "销售订单";
}

const ORDER_KINDS = ["销售订单", "租赁订单"] as const;
type OrderKindLabel = (typeof ORDER_KINDS)[number];

function OrderKindTag({ order }: { order: AnyOrder }) {
  return (
    <Tag
      className={
        order.kind === "rent" ? "bg-violet-50 text-violet-700 ring-violet-200" : "bg-sky-50 text-sky-700 ring-sky-200"
      }
    >
      {orderKindLabel(order)}
    </Tag>
  );
}

function DirectionTag({ d }: { d: Bill["direction"] }) {
  return d === "receivable" ? (
    <Tag className="bg-emerald-50 text-emerald-700 ring-emerald-200">应收</Tag>
  ) : (
    <Tag className="bg-sky-50 text-sky-700 ring-sky-200">应付</Tag>
  );
}

function useToast() {
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(t);
  }, [toast]);
  return [toast, setToast] as const;
}

/* ---------- 结算单 ---------- */

type BillPage = { kind: "detail" | "pay" | "confirm" | "issue" | "request"; id: string };

function BillsPage({ role, onOpenOrder, onGo }: Pick<Props, "role" | "onOpenOrder" | "onGo">) {
  const version = useSettleVersion();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- version 变化时重新叠加本地操作
  const all = useMemo(() => billsFor(role), [role, version]);
  const [draft, setDraft] = useState<BaseFilters>(emptyBaseFilters);
  const [applied, setApplied] = useState<BaseFilters>(emptyBaseFilters);
  const [orderKind, setOrderKind] = useState<OrderKindLabel | "">("");
  const [type, setType] = useState<BillType | "">("");
  const [direction, setDirection] = useState<"" | "应收" | "应付">("");
  const [state, setState] = useState<BillState | "">("");
  const [page, setPage] = useState<BillPage | null>(null);
  const [toast, setToast] = useToast();
  const by = actorOf[role];
  const pageBill = page ? all.find((b) => b.id === page.id) : undefined;
  const close = () => setPage(null);
  const backToDetail = (id: string) => setPage({ kind: "detail", id });

  if (page && pageBill) {
    const open = () => onOpenOrder(pageBill.order);
    if (page.kind === "pay")
      return (
        <BillPayPage
          key={pageBill.id}
          bill={pageBill}
          role={role}
          onBack={() => backToDetail(pageBill.id)}
          onSubmit={(v) => {
            payBill(pageBill, v, by);
            setToast(v.method === "在线支付" ? `支付成功 ${fmtMoney(v.amount)}` : `已登记转账 ${fmtMoney(v.amount)}，等待${pageBill.payee}确认`);
            backToDetail(pageBill.id);
          }}
        />
      );
    if (page.kind === "confirm")
      return (
        <BillConfirmPage
          key={pageBill.id}
          bill={pageBill}
          onBack={() => backToDetail(pageBill.id)}
          onSubmit={(no, v) => {
            confirmBillPayment(pageBill, no, v, by);
            setToast("已确认到账");
            backToDetail(pageBill.id);
          }}
        />
      );
    if (page.kind === "issue")
      return (
        <IssueInvoicePage
          key={pageBill.id}
          bill={pageBill}
          onBack={() => backToDetail(pageBill.id)}
          onSubmit={(v) => {
            issueInvoice(pageBill, v, by);
            setToast(`已开具${v.type}`);
            backToDetail(pageBill.id);
          }}
        />
      );
    if (page.kind === "request")
      return (
        <RequestInvoicePage
          key={pageBill.id}
          bill={pageBill}
          role={role}
          onBack={() => backToDetail(pageBill.id)}
          onSubmit={(v) => {
            requestInvoice(pageBill, v, by);
            setToast("开票申请已提交");
            backToDetail(pageBill.id);
          }}
        />
      );
    return (
      <>
        <BillDetailPage
          key={pageBill.id}
          bill={pageBill}
          role={role}
          onBack={close}
          onOpenOrder={open}
          onPay={() => setPage({ kind: "pay", id: pageBill.id })}
          onConfirm={() => setPage({ kind: "confirm", id: pageBill.id })}
          onIssue={() => setPage({ kind: "issue", id: pageBill.id })}
          onRequest={() => setPage({ kind: "request", id: pageBill.id })}
        />
        <Toast message={toast} />
      </>
    );
  }

  const parties = [...new Set(all.map((b) => b.party))];
  const base = all.filter(
    (b) =>
      matchesBase(applied, `${b.id} ${b.order.id} ${b.order.goods.name}`, b.party, b.createdAt) &&
      (!orderKind || orderKindLabel(b.order) === orderKind) &&
      (!type || b.type === type) &&
      (!direction || (direction === "应收" ? b.direction === "receivable" : b.direction === "payable")),
  );
  const rows = base.filter((b) => !state || b.state === state);
  const sum = billSummary(all);

  const kpis: Kpi[] =
    role === "buyer"
      ? [
          { label: "待付合计", value: fmtMoney(sum.payable), tone: sum.payable > 0 ? "warn" : "default" },
          { label: "押金占用中", value: fmtMoney(sum.holding) },
          { label: "待我方处理", value: `${sum.mine} 单`, tone: sum.mine > 0 ? "warn" : "default" },
          { label: "可申请开票", value: `${sum.toRequest} 单` },
          { label: "本月已完成", value: fmtMoney(sum.settledThisMonth), tone: "good" },
        ]
      : role === "seller"
        ? [
            { label: "待收合计", value: fmtMoney(sum.receivable), tone: sum.receivable > 0 ? "warn" : "default" },
            { label: "逾期未收", value: `${sum.overdue} 单`, tone: sum.overdue > 0 ? "warn" : "default" },
            { label: "待我方处理", value: `${sum.mine} 单`, tone: sum.mine > 0 ? "warn" : "default" },
            { label: "待开票", value: `${sum.toInvoice} 单`, tone: sum.toInvoice > 0 ? "warn" : "default" },
            { label: "本月已完成", value: fmtMoney(sum.settledThisMonth), tone: "good" },
          ]
        : [
            { label: "待收（买/租方）", value: fmtMoney(sum.receivable), tone: sum.receivable > 0 ? "warn" : "default" },
            { label: "待付（委托商家）", value: fmtMoney(sum.payable), tone: sum.payable > 0 ? "warn" : "default" },
            { label: "待我方处理", value: `${sum.mine} 单`, tone: sum.mine > 0 ? "warn" : "default" },
            { label: "待开票", value: `${sum.toInvoice} 单`, tone: sum.toInvoice > 0 ? "warn" : "default" },
            { label: "本月已完成", value: fmtMoney(sum.settledThisMonth), tone: "good" },
          ];

  const columns: Column<Bill>[] = [
    {
      key: "id",
      label: "结算单号",
      width: "minmax(170px,1.3fr)",
      render: (b) => <IdCell id={b.id} />,
    },
    {
      key: "type",
      label: "结算类型",
      width: "100px",
      render: (b) => <span className="text-xs">{b.type}</span>,
    },
    {
      key: "orderKind",
      label: "订单类型",
      width: "92px",
      render: (b) => <OrderKindTag order={b.order} />,
    },
    {
      key: "order",
      label: "关联订单",
      width: "minmax(160px,1.3fr)",
      render: (b) => <span className="font-mono text-xs">{b.order.id}</span>,
    },
    {
      key: "statement",
      label: "对账单",
      width: "minmax(150px,1.2fr)",
      render: (b) =>
        b.statementNo ? (
          <span className="font-mono text-xs">{b.statementNo}</span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      key: "party",
      label: ROLE_PARTY_LABEL[role],
      width: "minmax(150px,1.2fr)",
      render: (b) => <PartyCell name={b.party} />,
    },
    {
      key: "partyRole",
      label: "对方角色",
      width: "84px",
      render: (b) => <span className="text-xs text-muted-foreground">{b.partyRole}</span>,
    },
    {
      key: "dir",
      label: "方向",
      width: "64px",
      render: (b) => <DirectionTag d={b.direction} />,
    },
    {
      key: "amount",
      label: "结算金额",
      width: "minmax(120px,1fr)",
      align: "right",
      render: (b) => (
        <MoneyCell main={fmtMoney(b.amount)} tone={b.direction === "receivable" ? "good" : undefined} />
      ),
    },
    {
      key: "paid",
      label: "已到账",
      width: "100px",
      align: "right",
      render: (b) => <MoneyCell main={fmtMoney(b.paid)} />,
    },
    {
      key: "unsettled",
      label: "未结",
      width: "100px",
      align: "right",
      render: (b) => (
        <MoneyCell main={b.amount - b.paid > 0 ? fmtMoney(b.amount - b.paid) : "—"} />
      ),
    },
    {
      key: "state",
      label: "状态",
      width: "120px",
      render: (b) => <BillStateTag bill={b} />,
    },
    {
      key: "invoice",
      label: "发票",
      width: "96px",
      render: (b) => <InvoiceStageTag bill={b} />,
    },
    {
      key: "updated",
      label: "更新时间",
      width: "110px",
      render: (b) => <Stamp value={b.updatedAt} />,
    },
    {
      key: "actions",
      label: "操作",
      width: "170px",
      render: (b) => {
        const a = billActions(b, role);
        return (
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <ActionLink onClick={() => setPage({ kind: "detail", id: b.id })}>查看</ActionLink>
            {a.canPay && <ActionLink onClick={() => setPage({ kind: "pay", id: b.id })}>支付</ActionLink>}
            {a.canConfirm && <ActionLink onClick={() => setPage({ kind: "confirm", id: b.id })}>确认到账</ActionLink>}
            {a.canIssue && <ActionLink onClick={() => setPage({ kind: "issue", id: b.id })}>开票</ActionLink>}
            {a.canRequest && <ActionLink onClick={() => setPage({ kind: "request", id: b.id })}>申请开票</ActionLink>}
            {!a.canPay && !a.canConfirm && !a.canIssue && !a.canRequest && (
              <ActionLink onClick={() => onOpenOrder(b.order)}>{b.actor === "me" ? "去处理" : "订单"}</ActionLink>
            )}
          </span>
        );
      },
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <KpiStrip items={kpis} />
      <FilterPanel
        draft={draft}
        onChange={setDraft}
        onSearch={() => setApplied(draft)}
        onReset={() => {
          setDraft(emptyBaseFilters);
          setApplied(emptyBaseFilters);
          setOrderKind("");
          setType("");
          setDirection("");
        }}
        keywordLabel="单号"
        keywordPlaceholder="结算单号 / 订单号 / 商品"
        partyLabel={ROLE_PARTY_LABEL[role]}
        partyOptions={parties}
        dateLabel="发起时间"
        extra={
          <>
            <FilterRow label="订单类型">
              <Select
                label="订单类型"
                placeholder="全部"
                value={orderKind}
                options={[...ORDER_KINDS]}
                onChange={(v) => setOrderKind(v as OrderKindLabel | "")}
              />
            </FilterRow>
            <FilterRow label="结算类型">
              <Select label="结算单类型" placeholder="全部" value={type} options={billTypes} onChange={(v) => setType(v as BillType | "")} />
            </FilterRow>
            {role !== "buyer" && (
              <FilterRow label="方向">
                <Select label="收付方向" placeholder="全部" value={direction} options={["应收", "应付"]} onChange={(v) => setDirection(v as typeof direction)} />
              </FilterRow>
            )}
          </>
        }
      />
      <section className="rounded-md border border-border bg-card">
        <StatusTabs
          order={billStateOrder}
          meta={billStateMeta}
          active={state}
          countOf={(s) => (s ? base.filter((b) => b.state === s).length : base.length)}
          onSelect={setState}
          ariaLabel="结算单状态"
          right={
            <span className="flex items-center gap-3">
              <ActionLink onClick={() => onGo("invoice")}>发票管理</ActionLink>
              <button type="button" className="inline-flex items-center gap-1 hover:text-foreground">
                <Download className="size-3.5" aria-hidden />
                导出
              </button>
            </span>
          }
        />
        <OrderTable
          columns={columns}
          rows={rows}
          minWidth="1260px"
          emptyText="暂无结算单"
          footer={
            <>
              <span>共 {rows.length} 条</span>
              <span className="tabular-nums">
                合计 {fmtMoney(rows.reduce((n, b) => n + b.amount, 0))}
                {rows.some((b) => b.amount > b.paid && b.state !== "holding" && b.state !== "refunded") &&
                  ` · 未结 ${fmtMoney(rows.filter((b) => b.state !== "holding" && b.state !== "refunded").reduce((n, b) => n + b.amount - b.paid, 0))}`}
              </span>
            </>
          }
        />
      </section>
      <Toast message={toast} />
    </div>
  );
}

/* ---------- 账单明细 ---------- */

const LEDGER_KINDS: LedgerKind[] = ["货款", "租金", "押金", "退押金", "押金扣除", "代理货款"];

function LedgerPage({ role, onOpenOrder }: Pick<Props, "role" | "onOpenOrder">) {
  const version = useSettleVersion();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- version 变化时重新叠加本地操作
  const all = useMemo(() => ledgerFor(role), [role, version]);
  const [draft, setDraft] = useState<BaseFilters>(emptyBaseFilters);
  const [applied, setApplied] = useState<BaseFilters>(emptyBaseFilters);
  const [kind, setKind] = useState<LedgerKind | "">("");
  const [flow, setFlow] = useState<"" | "收入" | "支出">("");

  const parties = [...new Set(all.map((e) => e.party))];
  const rows = all.filter(
    (e) =>
      matchesBase(applied, `${e.id} ${e.order.id} ${e.ref ?? ""} ${e.billNo ?? ""}`, e.party, e.at) &&
      (!kind || e.kind === kind) &&
      (!flow || (flow === "收入" ? e.flow === "in" : e.flow === "out")),
  );
  const sum = ledgerSummary(all);
  const inRows = rows.filter((e) => e.flow === "in" && e.state === "已到账").reduce((n, e) => n + e.amount, 0);
  const outRows = rows.filter((e) => e.flow === "out" && e.state === "已到账").reduce((n, e) => n + e.amount, 0);

  const kpis: Kpi[] =
    role === "buyer"
      ? [
          { label: "本月支出", value: fmtMoney(sum.outMonth) },
          { label: "累计支出", value: fmtMoney(sum.outTotal) },
          { label: "本月收回（退押金）", value: fmtMoney(sum.inMonth), tone: "good" },
          { label: "待对方确认", value: `${sum.pending} 笔`, tone: sum.pending > 0 ? "warn" : "default" },
        ]
      : role === "seller"
        ? [
            { label: "本月收入", value: fmtMoney(sum.inMonth), tone: "good" },
            { label: "累计收入", value: fmtMoney(sum.inTotal) },
            { label: "本月支出（退押金）", value: fmtMoney(sum.outMonth) },
            { label: "待确认到账", value: `${sum.pending} 笔`, tone: sum.pending > 0 ? "warn" : "default" },
          ]
        : [
            { label: "本月收入（买/租方）", value: fmtMoney(sum.inMonth), tone: "good" },
            { label: "本月支出（商家 / 退押金）", value: fmtMoney(sum.outMonth) },
            { label: "累计净流入", value: fmtMoney(sum.inTotal - sum.outTotal) },
            { label: "待确认到账", value: `${sum.pending} 笔`, tone: sum.pending > 0 ? "warn" : "default" },
          ];

  const columns: Column<LedgerEntry>[] = [
    { key: "at", label: "时间", width: "110px", render: (e) => <Stamp value={e.at} /> },
    {
      key: "id",
      label: "流水号",
      width: "minmax(150px,1.2fr)",
      render: (e) => <IdCell id={e.id} />,
    },
    {
      key: "ref",
      label: "凭证号",
      width: "minmax(130px,1fr)",
      render: (e) => <span className="font-mono text-xs">{e.ref ?? "—"}</span>,
    },
    {
      key: "kind",
      label: "科目",
      width: "90px",
      render: (e) => <span className="text-xs">{e.kind}</span>,
    },
    {
      key: "flow",
      label: "收 / 支",
      width: "72px",
      render: (e) =>
        e.flow === "in" ? (
          <span className="inline-flex items-center gap-1 text-xs text-emerald-700">
            <ArrowDownLeft className="size-3.5" aria-hidden />
            收入
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs text-sky-700">
            <ArrowUpRight className="size-3.5" aria-hidden />
            支出
          </span>
        ),
    },
    {
      key: "amount",
      label: "金额",
      width: "minmax(120px,1fr)",
      align: "right",
      render: (e) => (
        <span className={cn("font-medium tabular-nums", e.flow === "in" ? "text-emerald-700" : "text-foreground")}>
          {e.flow === "in" ? "+" : "−"}
          {fmtMoney(e.amount)}
        </span>
      ),
    },
    {
      key: "party",
      label: "对方",
      width: "minmax(150px,1.2fr)",
      render: (e) => <PartyCell name={e.party} />,
    },
    {
      key: "method",
      label: "支付方式",
      width: "90px",
      render: (e) => <span className="text-xs">{e.method ?? "—"}</span>,
    },
    {
      key: "order",
      label: "关联订单",
      width: "minmax(150px,1.2fr)",
      render: (e) => <span className="font-mono text-xs">{e.order.id}</span>,
    },
    {
      key: "bill",
      label: "关联结算单",
      width: "minmax(150px,1.2fr)",
      render: (e) => <span className="font-mono text-xs">{e.billNo ?? "—"}</span>,
    },
    {
      key: "state",
      label: "状态",
      width: "90px",
      render: (e) =>
        e.state === "已到账" ? (
          <Tag className="bg-emerald-50 text-emerald-700 ring-emerald-200">已到账</Tag>
        ) : (
          <Tag className="bg-amber-50 text-amber-700 ring-amber-200">待确认</Tag>
        ),
    },
    {
      key: "actions",
      label: "操作",
      width: "72px",
      render: (e) => <ActionLink onClick={() => onOpenOrder(e.order)}>订单</ActionLink>,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <KpiStrip items={kpis} />
      <FilterPanel
        draft={draft}
        onChange={setDraft}
        onSearch={() => setApplied(draft)}
        onReset={() => {
          setDraft(emptyBaseFilters);
          setApplied(emptyBaseFilters);
          setKind("");
          setFlow("");
        }}
        keywordLabel="单号"
        keywordPlaceholder="流水号 / 订单号 / 结算单号"
        partyLabel="对方"
        partyOptions={parties}
        dateLabel="发生时间"
        extra={
          <>
            <FilterRow label="科目">
              <Select label="科目" placeholder="全部" value={kind} options={LEDGER_KINDS} onChange={(v) => setKind(v as LedgerKind | "")} />
            </FilterRow>
            <FilterRow label="收 / 支">
              <Select label="收支方向" placeholder="全部" value={flow} options={["收入", "支出"]} onChange={(v) => setFlow(v as typeof flow)} />
            </FilterRow>
          </>
        }
      />
      <section className="rounded-md border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-4 py-2.5 text-xs text-muted-foreground">
          <span>
            资金流水按订单上的支付 / 押金 / 退款记录自动生成，截至 {TODAY}
          </span>
          <button type="button" className="inline-flex items-center gap-1 hover:text-foreground">
            <Download className="size-3.5" aria-hidden />
            导出明细
          </button>
        </div>
        <OrderTable
          columns={columns}
          rows={rows}
          minWidth="1100px"
          emptyText="暂无账单明细"
          footer={
            <>
              <span>共 {rows.length} 笔</span>
              <span className="tabular-nums">
                收入 <span className="text-emerald-700">+{fmtMoney(inRows)}</span> · 支出 −{fmtMoney(outRows)} · 净额 {fmtMoney(inRows - outRows)}
              </span>
            </>
          }
        />
      </section>
    </div>
  );
}

/* ---------- 结算总览 ---------- */

function OverviewPage({ role, onGo, onOpenOrder }: Props) {
  const version = useSettleVersion();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- version 变化时重新叠加本地操作
  const bills = useMemo(() => billsFor(role), [role, version]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 同上
  const ledger = useMemo(() => ledgerFor(role), [role, version]);
  const bs = billSummary(bills);
  const ls = ledgerSummary(ledger);
  const todo = bills.filter((b) => b.actor === "me").slice(0, 6);
  const recent = ledger.slice(0, 6);

  const cards: { label: string; value: string; sub: string; tone?: "warn" | "good" }[] =
    role === "buyer"
      ? [
          { label: "待付合计", value: fmtMoney(bs.payable), sub: "含待确认对账单", tone: bs.payable > 0 ? "warn" : undefined },
          { label: "押金占用中", value: fmtMoney(bs.holding), sub: "归还验收后退还" },
          { label: "本月支出", value: fmtMoney(ls.outMonth), sub: "租金 / 货款 / 押金" },
          { label: "待我方处理", value: `${bs.mine} 单`, sub: "确认对账单、付款", tone: bs.mine > 0 ? "warn" : undefined },
        ]
      : role === "seller"
        ? [
            { label: "待收合计", value: fmtMoney(bs.receivable), sub: "自营订单对账单 + 代理结算单", tone: bs.receivable > 0 ? "warn" : undefined },
            { label: "逾期未收", value: `${bs.overdue} 单`, sub: "超过结算期限仍未到账", tone: bs.overdue > 0 ? "warn" : undefined },
            { label: "本月收入", value: fmtMoney(ls.inMonth), sub: "已到账金额", tone: "good" },
            { label: "待我方处理", value: `${bs.mine} 单`, sub: "确认到账、处理异议", tone: bs.mine > 0 ? "warn" : undefined },
          ]
        : [
            { label: "待收（买/租方）", value: fmtMoney(bs.receivable), sub: "代理订单对账单", tone: bs.receivable > 0 ? "warn" : undefined },
            { label: "待付（委托商家）", value: fmtMoney(bs.payable), sub: "商家底价货款 + 转付运费", tone: bs.payable > 0 ? "warn" : undefined },
            { label: "本月净流入", value: fmtMoney(ls.inMonth - ls.outMonth), sub: "收入 − 支付商家", tone: "good" },
            { label: "待我方处理", value: `${bs.mine} 单`, sub: "确认结算单、支付商家、确认到账", tone: bs.mine > 0 ? "warn" : undefined },
          ];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="flex flex-col gap-1 rounded-md border border-border bg-card px-4 py-3">
            <span className="text-xs text-muted-foreground">{c.label}</span>
            <span className={cn("text-xl font-semibold tabular-nums", c.tone === "warn" && "text-red-600", c.tone === "good" && "text-emerald-600")}>
              {c.value}
            </span>
            <span className="text-[11px] text-muted-foreground">{c.sub}</span>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="flex flex-col rounded-md border border-border bg-card">
          <header className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 className="text-sm font-medium">待我方处理的结算单</h2>
            <ActionLink onClick={() => onGo("bill")}>全部结算单</ActionLink>
          </header>
          {todo.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">暂无待处理结算单</p>
          ) : (
            <ul className="flex flex-col">
              {todo.map((b) => (
                <li key={b.id} className="flex items-center gap-3 border-b border-border px-4 py-2.5 text-sm last:border-0">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex items-center gap-2">
                      <span className="font-mono text-xs">{b.id}</span>
                      <span className="text-xs text-muted-foreground">{b.type}</span>
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {b.party} · {b.order.id}
                    </span>
                  </span>
                  <BillStateTag bill={b} />
                  <span className="w-24 text-right font-medium tabular-nums">{fmtMoney(b.amount - b.paid)}</span>
                  <ActionLink onClick={() => onOpenOrder(b.order)}>去处理</ActionLink>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="flex flex-col rounded-md border border-border bg-card">
          <header className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 className="text-sm font-medium">最近资金流水</h2>
            <ActionLink onClick={() => onGo("detail")}>账单明细</ActionLink>
          </header>
          {recent.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">暂无流水</p>
          ) : (
            <ul className="flex flex-col">
              {recent.map((e) => (
                <li key={e.id} className="flex items-center gap-3 border-b border-border px-4 py-2.5 text-sm last:border-0">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex items-center gap-2">
                      <span className="text-xs">{e.kind}</span>
                      <span className="truncate text-xs text-muted-foreground">{e.party}</span>
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {e.at} · {e.order.id}
                    </span>
                  </span>
                  <span className={cn("font-medium tabular-nums", e.flow === "in" ? "text-emerald-700" : "text-foreground")}>
                    {e.flow === "in" ? "+" : "−"}
                    {fmtMoney(e.amount)}
                  </span>
                  {e.state === "待确认" && <Tag className="bg-amber-50 text-amber-700 ring-amber-200">待确认</Tag>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="rounded-md border border-dashed border-border bg-muted/30 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        结算说明：租售店铺是平台的业务模块，不设独立账户与提现。所有款项按订单上的对账单、押金与代理结算单在双方之间直接收付（在线支付或线下转账后登记凭证），
        本模块仅提供结算单跟踪与资金流水查询；发起对账、确认到账、支付、退押金等操作在对应订单内完成。
      </section>
    </div>
  );
}

export function SettlePage(props: Props) {
  if (props.view === "bill") return <BillsPage role={props.role} onOpenOrder={props.onOpenOrder} onGo={props.onGo} />;
  if (props.view === "detail") return <LedgerPage role={props.role} onOpenOrder={props.onOpenOrder} />;
  if (props.view === "invoice") return <InvoicePage role={props.role} onOpenOrder={props.onOpenOrder} onGoBills={() => props.onGo("bill")} />;
  return <OverviewPage {...props} />;
}
