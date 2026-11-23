"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Download, FileText, Receipt } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/shop-form-fields";
import { ActionLink, PRIMARY_BTN, Tag } from "@/components/goods-list";
import { Card, InfoGrid } from "@/components/sale-page-shared";
import {
  FilterPanel,
  FilterRow,
  IdCell,
  KpiStrip,
  MoneyCell,
  OrderTable,
  PartyCell,
  StatusTabs,
  Timeline,
  Toast,
  emptyBaseFilters,
  type BaseFilters,
  type Column,
  type Kpi,
} from "@/components/orders-shared";
import {
  BillGoodsCard,
  BillStateTag,
  InvoiceCard,
  InvoiceStageTag,
  IssueInvoicePage,
  RequestInvoicePage,
} from "@/components/settle-forms";
import { invoiceProfileOf } from "@/lib/invoice-profiles";
import { actorOf, fmtMoney, type OrderRole } from "@/lib/orders-data";
import {
  CURRENT_MONTH,
  billActions,
  billsFor,
  invoiceStageMeta,
  invoiceTypes,
  issueInvoice,
  requestInvoice,
  useSettleVersion,
  type AnyOrder,
  type Bill,
  type InvoiceStage,
  type InvoiceType,
} from "@/lib/settle-data";

/** 发票管理只跟踪会产生发票的结算单：押金（不涉及）不进入列表 */
const INVOICE_STAGES: InvoiceStage[] = ["pending", "requested", "issued", "locked", "none"];

const ORDER_KINDS = ["销售订单", "租赁订单"] as const;
type OrderKindLabel = (typeof ORDER_KINDS)[number];

function orderKindLabel(o: AnyOrder) {
  return o.kind === "rent" ? "租赁订单" : "销售订单";
}

function OrderKindTag({ order }: { order: AnyOrder }) {
  return (
    <Tag className={order.kind === "rent" ? "bg-violet-50 text-violet-700 ring-violet-200" : "bg-sky-50 text-sky-700 ring-sky-200"}>
      {orderKindLabel(order)}
    </Tag>
  );
}

/** 发票单号：已开票为发票号码；已申请为申请单号；其余尚未形成单据 */
export function invoiceDocNo(b: Bill) {
  if (b.invoice.stage === "issued") return b.invoice.no ?? `FP-${b.id}`;
  if (b.invoice.stage === "requested") return `SQ-${b.id}`;
  return undefined;
}

/** 发票单最近一次动作时间：开票日期 / 申请时间 / 结算单最近更新 */
function invoiceStamp(b: Bill) {
  return b.invoice.issuedAt ?? b.invoice.requestedAt ?? b.updatedAt;
}

function matchesBase(f: BaseFilters, text: string, party: string, date: string) {
  if (f.keyword && !text.toLowerCase().includes(f.keyword.trim().toLowerCase())) return false;
  if (f.party && party !== f.party) return false;
  const d = date.slice(0, 10);
  if (f.from && d < f.from) return false;
  if (f.to && d > f.to) return false;
  return true;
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

type InvoicePageState = { kind: "detail" | "issue" | "request"; id: string };

type Props = {
  role: OrderRole;
  onOpenOrder: (order: AnyOrder) => void;
  /** 返回结算单列表 */
  onGoBills: () => void;
};

/** 结算管理 · 结算单 · 发票管理：按结算单跟踪开票申请、开具与查看，订单内不再重复开票 */
export function InvoicePage({ role, onOpenOrder, onGoBills }: Props) {
  const version = useSettleVersion();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- version 变化时重新叠加本地操作
  const all = useMemo(() => billsFor(role).filter((b) => b.invoice.stage !== "na"), [role, version]);
  const [draft, setDraft] = useState<BaseFilters>(emptyBaseFilters);
  const [applied, setApplied] = useState<BaseFilters>(emptyBaseFilters);
  const [orderKind, setOrderKind] = useState<OrderKindLabel | "">("");
  const [type, setType] = useState<InvoiceType | "">("");
  const [stage, setStage] = useState<InvoiceStage | "">("");
  const [page, setPage] = useState<InvoicePageState | null>(null);
  const [toast, setToast] = useToast();
  const by = actorOf[role];
  const pageBill = page ? all.find((b) => b.id === page.id) : undefined;
  const backToDetail = (id: string) => setPage({ kind: "detail", id });

  if (page && pageBill) {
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
        <InvoiceDetailPage
          key={pageBill.id}
          bill={pageBill}
          role={role}
          onBack={() => setPage(null)}
          onOpenOrder={() => onOpenOrder(pageBill.order)}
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
      matchesBase(applied, `${invoiceDocNo(b) ?? ""} ${b.id} ${b.order.id} ${b.invoice.title ?? ""} ${b.order.goods.name}`, b.party, invoiceStamp(b)) &&
      (!orderKind || orderKindLabel(b.order) === orderKind) &&
      (!type || b.invoice.type === type),
  );
  const rows = base.filter((b) => !stage || b.invoice.stage === stage);

  const payerSide = role === "buyer";
  const pending = all.filter((b) => b.invoice.stage === "pending");
  const requested = all.filter((b) => b.invoice.stage === "requested");
  const issued = all.filter((b) => b.invoice.stage === "issued");
  const issuedThisMonth = issued.filter((b) => (b.invoice.issuedAt ?? "").startsWith(CURRENT_MONTH));
  const sumAmount = (list: Bill[]) => list.reduce((n, b) => n + (b.invoice.amount ?? b.amount), 0);

  const kpis: Kpi[] = payerSide
    ? [
        { label: "可申请开票", value: `${pending.length} 单`, tone: pending.length > 0 ? "warn" : "default" },
        { label: "已申请待开具", value: `${requested.length} 单` },
        { label: "已收票", value: `${issued.length} 单` },
        { label: "已收票金额", value: fmtMoney(sumAmount(issued)), tone: "good" },
      ]
    : [
        {
          label: "待开票",
          value: `${pending.filter((b) => b.direction === "receivable").length + requested.filter((b) => b.direction === "receivable").length} 单`,
          tone: pending.length + requested.length > 0 ? "warn" : "default",
        },
        { label: "对方已申请", value: `${requested.filter((b) => b.direction === "receivable").length} 单`, tone: requested.length > 0 ? "warn" : "default" },
        { label: "本月已开票", value: fmtMoney(sumAmount(issuedThisMonth.filter((b) => b.direction === "receivable"))), tone: "good" },
        { label: "累计已开票", value: `${issued.length} 单 · ${fmtMoney(sumAmount(issued))}` },
      ];

  const columns: Column<Bill>[] = [
    {
      key: "doc",
      label: "发票单号",
      width: "minmax(190px,1.3fr)",
      render: (b) => {
        const no = invoiceDocNo(b);
        return no ? (
          <IdCell id={no} sub={b.invoice.stage === "requested" ? "开票申请单" : "增值税发票"} />
        ) : (
          <span className="text-xs text-muted-foreground">{b.invoice.stage === "pending" ? "待申请 / 开具" : "—"}</span>
        );
      },
    },
    {
      key: "bill",
      label: "结算单 / 订单",
      width: "minmax(190px,1.2fr)",
      render: (b) => <IdCell id={b.id} sub={`${b.type} · ${b.order.id}`} />,
    },
    {
      key: "orderKind",
      label: "订单类型",
      width: "92px",
      render: (b) => <OrderKindTag order={b.order} />,
    },
    {
      key: "type",
      label: "发票类型",
      width: "120px",
      render: (b) => <span className="text-xs">{b.invoice.type ?? (b.invoice.stage === "none" ? "—" : "增值税专用发票")}</span>,
    },
    {
      key: "title",
      label: "购买方抬头",
      width: "minmax(160px,1.2fr)",
      render: (b) => (
        <PartyCell
          name={b.invoice.title ?? b.payer}
          sub={b.invoice.taxId ?? invoiceProfileOf(b.payer).taxId}
          subTone="muted"
        />
      ),
    },
    {
      key: "party",
      label: payerSide ? "开票方" : "对方",
      width: "minmax(140px,1fr)",
      render: (b) => <PartyCell name={payerSide ? b.payee : b.party} sub={payerSide ? (b.order.provider ? "服务商" : "商家") : b.partyRole} subTone="muted" />,
    },
    {
      key: "amount",
      label: "开票金额",
      width: "120px",
      align: "right",
      render: (b) => <MoneyCell main={fmtMoney(b.invoice.amount ?? b.amount)} sub={b.state === "settled" ? "结算单已结清" : undefined} />,
    },
    {
      key: "stage",
      label: "开票状态",
      width: "110px",
      render: (b) => <InvoiceStageTag bill={b} />,
    },
    {
      key: "at",
      label: "最近动作",
      width: "150px",
      render: (b) => (
        <span className="flex flex-col text-xs">
          <span className="text-muted-foreground">
            {b.invoice.stage === "issued" ? "开票日期" : b.invoice.stage === "requested" ? "申请时间" : "更新时间"}
          </span>
          <span className="font-mono">{invoiceStamp(b)}</span>
        </span>
      ),
    },
    {
      key: "actions",
      label: "操作",
      width: "180px",
      render: (b) => {
        const acts = billActions(b, role);
        return (
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <ActionLink onClick={() => setPage({ kind: "detail", id: b.id })}>查看详情</ActionLink>
            {acts.canIssue && <ActionLink onClick={() => setPage({ kind: "issue", id: b.id })}>开具发票</ActionLink>}
            {acts.canRequest && <ActionLink onClick={() => setPage({ kind: "request", id: b.id })}>申请开票</ActionLink>}
            {acts.canViewInvoice && <ActionLink onClick={() => setToast(`已开始下载 ${invoiceDocNo(b)} 电子发票`)}>下载</ActionLink>}
          </span>
        );
      },
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={onGoBills} className="inline-flex items-center gap-1 text-sm text-[#1890ff] hover:underline">
          <ArrowLeft className="size-4" aria-hidden />
          返回结算单
        </button>
        <span className="text-xs text-muted-foreground">
          发票按结算单生成：{payerSide ? "对账单确认（销售亦可在付款后）即可申请开票，开票方开具后在此查看、下载电子发票" : "对方确认对账单后即可开具发票，对方提交申请后请及时开具"}
        </span>
      </div>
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
          setStage("");
        }}
        keywordLabel="关键字"
        keywordPlaceholder="发票号码 / 申请单号 / 结算单号 / 订单号 / 抬头"
        partyLabel={payerSide ? "开票方" : "对方"}
        partyOptions={parties}
        dateLabel="动作日期"
        extra={
          <>
            <FilterRow label="订单类型">
              <Select label="订单类型" placeholder="全部" value={orderKind} options={[...ORDER_KINDS]} onChange={(v) => setOrderKind(v as OrderKindLabel | "")} />
            </FilterRow>
            <FilterRow label="发票类型">
              <Select label="发票类型" placeholder="全部" value={type} options={invoiceTypes} onChange={(v) => setType(v as InvoiceType | "")} />
            </FilterRow>
          </>
        }
      />
      <section className="rounded-md border border-border bg-card">
        <StatusTabs
          order={INVOICE_STAGES}
          meta={invoiceStageMeta}
          active={stage}
          countOf={(s) => (s ? base.filter((b) => b.invoice.stage === s).length : base.length)}
          onSelect={setStage}
          ariaLabel="开票状态"
          right={
            <button type="button" className="inline-flex items-center gap-1 hover:text-foreground">
              <Download className="size-3.5" aria-hidden />
              导出
            </button>
          }
        />
        <OrderTable
          columns={columns}
          rows={rows}
          minWidth="1400px"
          emptyText="暂无发票单"
          footer={
            <>
              <span>共 {rows.length} 条</span>
              <span className="tabular-nums">
                开票金额合计 {fmtMoney(sumAmount(rows))}
                {rows.some((b) => b.invoice.stage === "issued") && ` · 已开票 ${fmtMoney(sumAmount(rows.filter((b) => b.invoice.stage === "issued")))}`}
              </span>
            </>
          }
        />
      </section>
      <section className="rounded-md border border-dashed border-border bg-muted/30 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        发票说明：发票以结算单（货款对账 / 租金对账 / 代理结算）为单位申请与开具，押金不属于收入、不开票。销售订单在买方付款或确认对账单后、租赁订单在承租方确认对账单后解锁开票；
        订单详情内不再提供开票入口，开票进度在此统一跟踪。
      </section>
      <Toast message={toast} />
    </div>
  );
}

/* =====================================================================
 * 发票单详情
 * ===================================================================== */

function InvoiceDetailPage({
  bill: b,
  role,
  onBack,
  onOpenOrder,
  onIssue,
  onRequest,
}: {
  bill: Bill;
  role: OrderRole;
  onBack: () => void;
  onOpenOrder: () => void;
  onIssue: () => void;
  onRequest: () => void;
}) {
  const inv = b.invoice;
  const acts = billActions(b, role);
  const docNo = invoiceDocNo(b);
  const o = b.order;
  const profile = invoiceProfileOf(inv.title ?? b.payer);
  const issuedEvents = b.events.filter((e) => /开票|发票/.test(e.label));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="ghost" size="sm" onClick={onBack}>
            <ArrowLeft data-icon="inline-start" />
            返回发票管理
          </Button>
          <span className="h-4 w-px bg-border" aria-hidden />
          <h1 className="text-base font-semibold">发票单详情</h1>
          {docNo && <span className="font-mono text-xs text-muted-foreground">{docNo}</span>}
          <InvoiceStageTag bill={b} />
        </div>
        <span className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={onOpenOrder}>
            查看订单
          </Button>
          {acts.canViewInvoice && (
            <Button variant="outline" size="sm">
              <Download data-icon="inline-start" />
              下载电子发票
            </Button>
          )}
          {acts.canIssue && (
            <Button size="sm" className={PRIMARY_BTN} onClick={onIssue}>
              开具发票
            </Button>
          )}
          {acts.canRequest && (
            <Button size="sm" className={PRIMARY_BTN} onClick={onRequest}>
              申请开票
            </Button>
          )}
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-4">
          {inv.stage === "issued" ? (
            <Card
              title="发票票面"
              extra={
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <Receipt className="size-3.5" aria-hidden />
                  {inv.type ?? "增值税专用发票"}
                </span>
              }
            >
              <div className="overflow-hidden rounded-md border border-border">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-4 py-3">
                  <span className="text-sm font-medium">{inv.type ?? "增值税专用发票"}</span>
                  <span className="flex flex-wrap gap-4 font-mono text-xs text-muted-foreground">
                    <span>发票号码 {inv.no ?? "—"}</span>
                    <span>开票日期 {inv.issuedAt ?? "—"}</span>
                  </span>
                </div>
                <div className="grid gap-4 px-4 py-4 sm:grid-cols-2">
                  <PartyBlock
                    title="购买方"
                    name={inv.title ?? b.payer}
                    taxId={inv.taxId ?? profile.taxId}
                    address={inv.address ?? profile.address}
                    bank={inv.bankInfo ?? profile.bank}
                  />
                  <PartyBlock title="销售方" name={b.payee} taxId={invoiceProfileOf(b.payee).taxId} address={invoiceProfileOf(b.payee).address} bank={invoiceProfileOf(b.payee).bank} />
                </div>
                <div className="flex items-center justify-between border-t border-border bg-muted/30 px-4 py-3">
                  <span className="text-sm">价税合计</span>
                  <span className="text-lg font-semibold tabular-nums">{fmtMoney(inv.amount ?? b.amount)}</span>
                </div>
              </div>
              <InfoGrid
                cols={2}
                rows={[
                  ["接收邮箱", inv.email ?? profile.email ?? "—"],
                  [
                    "发票文件",
                    inv.file ? (
                      <span key="f" className="inline-flex items-center gap-1 text-[#1890ff]">
                        <FileText className="size-3.5" aria-hidden />
                        {inv.file.name}
                      </span>
                    ) : (
                      "电子发票已推送至接收邮箱"
                    ),
                  ],
                  ["备注", inv.note ?? "—"],
                ]}
              />
            </Card>
          ) : (
            <InvoiceCard bill={b} role={role} onIssue={onIssue} onRequest={onRequest} />
          )}

          <Card
            title="关联结算单"
            extra={
              <span className="flex items-center gap-2">
                <BillStateTag bill={b} />
              </span>
            }
          >
            <InfoGrid
              rows={[
                ["结算单号", <span key="id" className="font-mono text-xs">{b.id}</span>],
                ["结算单类型", b.type],
                ["对账单号", b.statementNo ? <span key="s" className="font-mono text-xs">{b.statementNo}</span> : "—"],
                ["付款方", b.payer],
                ["收款方", b.payee],
                ["结算金额", <span key="a" className="font-medium tabular-nums">{fmtMoney(b.amount)}</span>],
                ["已到账", <span key="p" className="tabular-nums">{fmtMoney(b.paid)}</span>],
                ["周期 / 范围", b.period ?? "—"],
                ["关联订单", <span key="o" className="font-mono text-xs">{o.id}</span>],
                ["订单类型", orderKindLabel(o)],
                ["业务模式", o.provider ? "服务商代理" : "商家自营"],
                ["服务商", o.provider ?? "—"],
              ]}
            />
          </Card>

          <BillGoodsCard bill={b} />
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card title="开票摘要">
            <InfoGrid
              cols={2}
              rows={[
                ["开票状态", <InvoiceStageTag key="st" bill={b} />],
                ["发票类型", inv.type ?? "增值税专用发票"],
                ["购买方", inv.title ?? b.payer],
                ["开票方", b.payee],
                ...(inv.requestedAt ? ([["申请时间", inv.requestedAt]] as [string, React.ReactNode][]) : []),
                ...(inv.issuedAt ? ([["开票日期", inv.issuedAt]] as [string, React.ReactNode][]) : []),
              ]}
            />
            <div className="flex items-baseline justify-between border-t border-border pt-3">
              <span className="text-xs text-muted-foreground">开票金额</span>
              <span className="text-lg font-semibold tabular-nums">{fmtMoney(inv.amount ?? b.amount)}</span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {inv.stage === "issued"
                ? "发票已开具，电子发票可在此下载或在接收邮箱查收。"
                : inv.stage === "requested"
                  ? `付款方已提交开票申请，等待 ${b.payee} 开具。`
                  : inv.stage === "pending"
                    ? role === "buyer"
                      ? "结算单已满足开票条件，可提交开票申请；开票方也可直接开具。"
                      : "结算单已满足开票条件，可直接开具发票。"
                    : (inv.lockReason ?? (inv.stage === "none" ? "订单下单时约定不开票。" : "—"))}
            </p>
          </Card>
          <Card title="开票记录">
            {issuedEvents.length === 0 ? (
              <p className="py-2 text-xs text-muted-foreground">
                {inv.stage === "issued" ? `发票于 ${inv.issuedAt ?? "—"} 开具。` : "暂无开票相关操作记录。"}
              </p>
            ) : (
              <Timeline items={issuedEvents} />
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}

function PartyBlock({ title, name, taxId, address, bank }: { title: string; name: string; taxId?: string; address?: string; bank?: string }) {
  return (
    <div className="flex flex-col gap-1.5 text-sm">
      <span className="text-xs font-medium text-muted-foreground">{title}</span>
      <span className="font-medium">{name}</span>
      <dl className={cn("grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs text-muted-foreground")}>
        <dt>纳税人识别号</dt>
        <dd className="font-mono text-foreground">{taxId ?? "—"}</dd>
        <dt>地址、电话</dt>
        <dd className="text-foreground">{address ?? "—"}</dd>
        <dt>开户行及账号</dt>
        <dd className="text-foreground">{bank ?? "—"}</dd>
      </dl>
    </div>
  );
}
