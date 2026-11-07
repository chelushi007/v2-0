"use client";

import { useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { DocDownloadButton } from "@/components/doc-download";
import { ShipmentLinesTable, ShipmentOrderInfo } from "@/components/shipment-doc";
import { Tag } from "@/components/goods-list";
import { Timeline } from "@/components/orders-shared";
import { Card, InfoGrid } from "@/components/sale-page-shared";
import { AfterSalesTab, type AfterSaleChange } from "@/components/after-sales-tab";
import { BargainPanel, canBargain } from "@/components/order-bargain-panel";
import { AttachmentGallery, VoucherPreview } from "@/components/payment-voucher";
import {
  RentPageBar,
  RentShipmentHistory,
  RentStatementTag,
  rentTermLabel,
} from "@/components/rent-pages";
import {
  baseGoodsAmount,
  collectorName,
  dealGoodsAmount,
  depositStateOf,
  depositTotal,
  fmtMoney,
  isServiceFeeOrder,
  overdueDays,
  providerBaseLabel,
  providerFeeRate,
  providerGain,
  rentAmount,
  rentDays,
  rentOrderLines,
  rentOriginalValue,
  settleAmount,
  taxLabel,
  type DepositState,
  type OrderRole,
  type RentOrder,
} from "@/lib/orders-data";
import { providerShopName } from "@/lib/provider-shop-store";

/** 页签顺序与销售订单详情保持一致：信息 → 议价 → 合同 →（押金）→ 对账 → 发货 → 支付 → 售后 → 日记 */
const TABS = [
  "租赁信息",
  "议价记录",
  "租赁合同",
  "押金",
  "对账单",
  "发货/归还",
  "支付/发票",
  "售后管理",
  "业务日记",
] as const;
type Tab = (typeof TABS)[number];

type Row = [string, React.ReactNode];

const fmtRate = (n: number) =>
  `¥ ${n.toLocaleString("zh-CN", { maximumFractionDigits: 3 })}`;

function DocCard({
  title,
  no,
  state,
  stateTone = "muted",
  children,
}: {
  title: string;
  no?: string;
  state: string;
  stateTone?: "good" | "warn" | "muted";
  children: React.ReactNode;
}) {
  const tone = {
    good: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    warn: "bg-amber-50 text-amber-700 ring-amber-200",
    muted: "bg-muted text-muted-foreground ring-border",
  }[stateTone];
  const ref = useRef<HTMLElement>(null);
  return (
    <section ref={ref} className="flex flex-col gap-3 rounded-md border border-border p-4">
      <header className="flex items-center justify-between gap-3">
        <span className="flex flex-col">
          <span className="text-sm font-medium">{title}</span>
          {no && <span className="font-mono text-xs text-muted-foreground">{no}</span>}
        </span>
        <span className="flex items-center gap-2">
          <DocDownloadButton title={title} no={no} targetRef={ref} />
          <Tag className={tone}>{state}</Tag>
        </span>
      </header>
      {children}
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="flex h-32 items-center justify-center rounded-md border border-dashed border-border text-sm text-muted-foreground">
      {text}
    </div>
  );
}

function Mono({ children }: { children: React.ReactNode }) {
  return <span className="font-mono">{children}</span>;
}

/* ---------- 租赁信息 ---------- */

function GoodsTab({ o, role }: { o: RentOrder; role: OrderRole }) {
  const overdue = overdueDays(o);
  const cols =
    "grid-cols-[minmax(0,2fr)_minmax(72px,0.8fr)_minmax(130px,1.2fr)_56px_minmax(96px,1fr)_minmax(96px,1fr)]";
  const lines = rentOrderLines(o);
  const rows: Row[] = [
    ["履约方式", rentTermLabel(o.payTerm)],
    ["对账周期", o.statementCycle ?? "一次性"],
    ["租期", `${o.startDate} ~ ${o.returnDate ?? o.dueDate}（${rentDays(o)} 天）`],
    ["使用地点", o.address],
    ["商家（出租方）", `${o.seller} · ${o.shop}`],
    ["承租方", o.buyer],
    ["业务类型", o.provider ? `委托租赁 · 服务商 ${o.provider}` : "自营租赁"],
    ...(o.provider
      ? ([["受理店铺", providerShopName(o.providerShopId)]] as Row[])
      : []),
    ["收款方", `${collectorName(o)}（${o.provider ? "服务商" : "商家"}）`],
    ["总租金", fmtMoney(rentAmount(o))],
    ["总押金", fmtMoney(depositTotal(o))],
    ["原值", fmtMoney(rentOriginalValue(o))],
    ...(role === "provider"
      ? ([
          ["成交价", fmtMoney(dealGoodsAmount(o))],
          ["底价", fmtMoney(baseGoodsAmount(o))],
          ["服务费率", `${providerFeeRate(o)}%（${isServiceFeeOrder(o) ? "服务费" : "加价"}）`],
          ["服务收益", fmtMoney(providerGain(o))],
        ] as Row[])
      : []),
    ["订单备注", o.remark ?? "—"],
  ];
  return (
    <div className="flex flex-col gap-5">
      <div className="overflow-hidden rounded border border-border">
        <div className={cn("grid bg-muted/50 px-4 py-2 text-xs text-muted-foreground", cols)}>
          <span>租赁物 / 上架单</span>
          <span className="text-right">数量</span>
          <span className="text-right">租金单价（含税）</span>
          <span className="text-right">税率</span>
          <span className="text-right">押金标准</span>
          <span className="text-right">租金小计</span>
        </div>
        {lines.map((l, i) => (
          <div
            key={l.code}
            className={cn("grid items-center px-4 py-3 text-sm", cols, i > 0 && "border-t border-border")}
          >
            <span className="flex min-w-0 flex-col">
              <span className="truncate">{l.name}</span>
              <span className="truncate text-xs text-muted-foreground">{l.spec}</span>
              <span className="truncate font-mono text-[11px] text-muted-foreground">
                {l.code}
                {l.listingNo && ` · 上架单 ${l.listingNo}`}
              </span>
            </span>
            <span className="text-right tabular-nums">
              {l.quantity.toLocaleString()} {l.unit}
            </span>
            <span className="flex flex-col items-end tabular-nums">
              <span>
                {fmtRate(l.unitPrice)} / {l.unit} / 天
              </span>
              {l.marketRent !== undefined && (
                <span className="text-[11px] text-muted-foreground">
                  市场 {fmtRate(l.marketRent)} / {l.unit} / 天
                </span>
              )}
              {i === 0 && role === "provider" && o.basePrice !== undefined && (
                <span className="text-xs text-muted-foreground">{providerBaseLabel(o, fmtRate)}</span>
              )}
            </span>
            <span className="text-right text-xs text-muted-foreground">{taxLabel(l.taxRate)}</span>
            <span className="text-right tabular-nums">
              {fmtRate(l.deposit ?? o.deposit)} / {l.unit}
            </span>
            <span className="text-right font-medium tabular-nums">
              {fmtMoney(l.quantity * l.unitPrice * rentDays(o))}
            </span>
          </div>
        ))}
        <div className="flex items-center justify-between border-t border-border bg-muted/30 px-4 py-2 text-xs text-muted-foreground">
          <span>
            {lines.length > 1
              ? `${lines.length} 个规格 · 租金合计 ${fmtMoney(rentAmount(o))} · ${rentDays(o)} 天`
              : `${o.quantity.toLocaleString()} ${o.goods.unit} × ${fmtRate(o.unitPrice)} × ${rentDays(o)} 天`}
          </span>
          <span>
            押金合计{" "}
            <span className="text-sm font-semibold text-foreground">
              {fmtMoney(depositTotal(o))}
            </span>
          </span>
        </div>
      </div>
      {overdue > 0 && (
        <div
          role="alert"
          className="rounded-md border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800"
        >
          已超过约定到期日 {o.dueDate}，逾期 {overdue} 天，逾期租金按日租金继续计算
        </div>
      )}
      <InfoGrid cols={2} rows={rows} />
    </div>
  );
}

/* ---------- 议价记录 ---------- */

function BargainTab({
  o,
  role,
  onChange,
}: {
  o: RentOrder;
  role: OrderRole;
  onChange: AfterSaleChange<RentOrder>;
}) {
  return (
    <BargainPanel
      order={o}
      role={role}
      onChange={(next, message) => onChange(next as RentOrder, message)}
    />
  );
}

/* ---------- 合同 ---------- */

function ContractTab({ o }: { o: RentOrder }) {
  if (!o.contractNo) return <Empty text="合同尚未发起" />;
  const signed = o.contractState === "已签署";
  return (
    <DocCard
      title="租赁合同"
      no={o.contractNo}
      state={o.contractState ?? "—"}
      stateTone={signed ? "good" : "warn"}
    >
      <InfoGrid
        cols={2}
        rows={[
          ["签署方式", o.contractSign ?? "—"],
          ["出租方", o.seller],
          ["承租方", o.buyer],
          ["服务商", o.provider ?? "—"],
          ...(o.provider
            ? [["受理店铺", providerShopName(o.providerShopId)] as [string, string]]
            : []),
          ["租期", `${o.startDate} ~ ${o.dueDate}`],
          ["租金合计", fmtMoney(rentAmount(o))],
          ["押金合计", fmtMoney(depositTotal(o))],
          ["履约方式", rentTermLabel(o.payTerm)],
        ]}
      />
    </DocCard>
  );
}

/* ---------- 押金 ---------- */

const depositTone: Record<DepositState, "good" | "warn" | "muted"> = {
  待缴纳: "warn",
  待确认: "warn",
  已收讫: "good",
  已退还: "muted",
  已扣除: "warn",
};

function DepositSettlementCard({ o }: { o: RentOrder }) {
  const s = o.depositSettlement;
  if (!s) return null;
  const deducting = s.kind === "扣除后退还";
  return (
    <section className="flex flex-col gap-3 rounded-md border border-border p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium">押金结算</h3>
        <Tag
          className={cn(
            deducting ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700",
          )}
        >
          {s.kind}
        </Tag>
      </div>
      <InfoGrid
        cols={2}
        rows={[
          ["在押押金", fmtMoney(depositTotal(o))],
          [
            "扣除金额",
            deducting ? (
              <span key="d" className="font-medium text-red-600">
                - {fmtMoney(s.deductAmount)}
              </span>
            ) : (
              "—"
            ),
          ],
          [
            "实际退还",
            <span key="r" className="font-semibold">
              {fmtMoney(s.refundAmount)}
            </span>,
          ],
          ["退款方式", s.refundVia ?? "—"],
          ["操作人 / 时间", `${s.by} · ${s.at}`],
          ...(deducting
            ? ([
                ["扣除原因", <span key="reason" className="whitespace-pre-wrap">{s.reason ?? "—"}</span>],
                ["佐证附图", <AttachmentGallery key="att" items={s.attachments} />],
              ] as Row[])
            : []),
        ]}
      />
    </section>
  );
}

function DepositTab({ o }: { o: RentOrder }) {
  const state = depositStateOf(o);
  if (!state) return <Empty text="订单已取消，无押金记录" />;
  const p = o.depositPayment;
  const collector = collectorName(o);
  const collectorTitle = o.provider ? "服务商" : "商家";
  return (
    <div className="flex flex-col gap-4">
      <DocCard title="押金" no={p?.no} state={state} stateTone={depositTone[state]}>
        <InfoGrid
          cols={2}
          rows={[
            ["应缴押金", fmtMoney(depositTotal(o))],
            [
              "押金标准",
              `${fmtRate(o.deposit)} / ${o.goods.unit} × ${o.quantity.toLocaleString()} ${o.goods.unit}`,
            ],
            ["收款方", `${collector}（${collectorTitle}）`],
            ["缴纳方", o.buyer],
            ["缴纳方式", p ? "在线支付 · 平台托管" : "在线支付（仅支持）"],
            ["缴纳时间", p?.at ?? "—"],
            ["实缴金额", p ? fmtMoney(p.amount) : "—"],
            ["支付交易号", p?.ref ? <Mono key="ref">{p.ref}</Mono> : "—"],
            ["到账确认", p ? "支付成功后自动确认，无需人工核对" : "—"],
            ["退还时间", o.depositRefundedAt ?? "—"],
            ["退还约定", "归还验收后 3 个工作日内无息原路退回，损耗按合同约定折价从押金扣除"],
          ]}
        />
      </DocCard>
      <DepositSettlementCard o={o} />
      {o.status === "done" && state === "已收讫" && (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          租金已结清、租赁物已验收，押金 {fmtMoney(depositTotal(o))} 待{o.provider ? "服务商" : "商家"}
          退还或扣除后退还。
        </p>
      )}
      <p className="text-xs leading-relaxed text-muted-foreground">
        {o.provider
          ? "本单为委托租赁：押金由承租方在线缴纳至服务商账户并由平台托管、自动确认到账；租金可在线或线下支付，由服务商确认收款。"
          : "本单为自营租赁：押金由承租方在线缴纳至商家账户并由平台托管、自动确认到账；租金可在线或线下支付，由商家确认收款。"}
        {state === "待缴纳" && o.contractState !== "已签署" && " 双方签署租赁合同后方可缴纳押金。"}
      </p>
    </div>
  );
}

/* ---------- 对账单 ---------- */

function StatementTab({ o }: { o: RentOrder }) {
  const list = o.statements ?? [];
  if (!list.length)
    return <Empty text={o.reconcile === "免对账" ? "承租方免对账直接付款" : "尚未发起对账"} />;
  return (
    <div className="flex flex-col gap-4">
      {[...list].reverse().map((s) => {
        const paid = o.payments?.find((p) => p.statementNo === s.no);
        return (
          <DocCard
            key={s.no}
            title={`第 ${s.seq} 期对账单`}
            no={s.no}
            state={s.state}
            stateTone={s.state === "已确认" ? "good" : s.state === "有异议" ? "warn" : "muted"}
          >
            <InfoGrid
              cols={2}
              rows={[
                ["对账周期", `${s.period}（${s.cycle}）`],
                ["对账金额", <span key="amt" className="font-medium tabular-nums">{fmtMoney(s.amount)}</span>],
                ["金额构成", s.note ?? "—"],
                ["付款期限", s.settleDue ?? "—"],
                ["发起时间", s.createdAt],
                ["回复时间", s.repliedAt ?? "—"],
                ["对账联系人", [s.contact, s.phone].filter(Boolean).join(" ") || "—"],
                [
                  "付款状态",
                  paid ? (
                    <span key="p" className={paid.state === "已到账" ? "text-emerald-700" : "text-amber-700"}>
                      {paid.state} · <Mono>{paid.no}</Mono>
                    </span>
                  ) : (
                    "未付款"
                  ),
                ],
              ]}
            />
            {s.reply && (
              <p className="rounded bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                承租方回复：{s.reply}
              </p>
            )}
          </DocCard>
        );
      })}
    </div>
  );
}

/* ---------- 支付 / 发票 ---------- */

function PaymentTab({ o }: { o: RentOrder }) {
  const list = o.payments ?? [];
  const received = list.filter((p) => p.state === "已到账").reduce((n, p) => n + p.amount, 0);
  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-medium">租金支付记录</h3>
        {list.length ? (
          <div className="overflow-hidden rounded border border-border">
            <div className="grid grid-cols-[1.4fr_1fr_1.2fr_1fr_1.4fr_1fr_0.8fr] bg-muted/50 px-4 py-2 text-xs text-muted-foreground">
              <span>付款单号</span>
              <span>方式</span>
              <span>时间</span>
              <span>对应对账单</span>
              <span>支付凭证</span>
              <span className="text-right">金额</span>
              <span className="text-right">状态</span>
            </div>
            {list.map((p) => (
              <div
                key={p.no}
                className="grid grid-cols-[1.4fr_1fr_1.2fr_1fr_1.4fr_1fr_0.8fr] items-center border-t border-border px-4 py-2.5 text-sm"
              >
                <Mono>{p.no}</Mono>
                <span>{p.method}</span>
                <span className="text-xs text-muted-foreground">{p.at}</span>
                <span className="font-mono text-xs text-muted-foreground">{p.statementNo ?? "—"}</span>
                <span className="min-w-0 pr-2">
                  {p.method === "线下支付" ? (
                    <VoucherPreview voucher={p.voucher} size="sm" />
                  ) : (
                    <span className="text-xs text-muted-foreground">在线支付 · 无需凭证</span>
                  )}
                </span>
                <span className="text-right tabular-nums">{fmtMoney(p.amount)}</span>
                <span className={cn("text-right text-xs", p.state === "已到账" ? "text-emerald-700" : "text-amber-700")}>
                  {p.state}
                </span>
              </div>
            ))}
            <div className="flex items-center justify-between border-t border-border bg-muted/30 px-4 py-2 text-xs text-muted-foreground">
              <span>已到账合计</span>
              <span className="text-sm font-semibold text-foreground">{fmtMoney(received)}</span>
            </div>
          </div>
        ) : (
          <Empty text="尚无租金支付记录" />
        )}
      </section>
      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-medium">发票</h3>
        <InfoGrid
          cols={2}
          rows={[
            ["开票状态", o.invoice],
            ["发票号码", o.invoiceNo ? <Mono key="inv">{o.invoiceNo}</Mono> : "—"],
            ["支付方式", o.payMethod],
            ["对账状态", o.reconcile ?? "—"],
          ]}
        />
      </section>
    </div>
  );
}

/* ---------- 物流 / 归还 ---------- */

function LogisticsTab({ o }: { o: RentOrder }) {
  const shipped = Boolean(o.shipCompany || o.logistics);
  const batches = o.shipments ?? [];
  const received = !["toShip", "shipped", "negotiating", "toDeposit", "toReconcile", "unpaid", "cancelled"].includes(o.status);
  const lineRows = rentOrderLines(o).map((l) => ({ line: l }));
  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-medium">进场</h3>
        {batches.length > 0 ? (
          <DocCard
            title="发货单"
            no={`FH${o.id.slice(2)}`}
            state={received ? "已签收" : "运输中"}
            stateTone={received ? "good" : "warn"}
          >
            <ShipmentOrderInfo order={o} />
            <InfoGrid
              cols={2}
              rows={[
                ["送达地点", o.address],
                ["约定起租日", o.startDate],
              ]}
            />
            <div className="flex flex-col gap-2">
              <h4 className="text-xs font-medium text-muted-foreground">租赁物明细</h4>
              <ShipmentLinesTable rows={lineRows} priceLabel="日租金单价" />
            </div>
            <RentShipmentHistory order={o} title={`出场记录（${batches.length} 批）`} />
          </DocCard>
        ) : shipped ? (
          <DocCard
            title="发货单"
            no={`FH${o.id.slice(2)}`}
            state={received ? "已签收" : "运输中"}
            stateTone={received ? "good" : "warn"}
          >
            <ShipmentOrderInfo order={o} />
            <InfoGrid
              cols={2}
              rows={[
                ["承运", o.shipCompany ?? "—"],
                ["车辆 / 单号", o.logistics ?? "—"],
                ["送达地点", o.address],
                ["约定起租日", o.startDate],
              ]}
            />
            <div className="flex flex-col gap-2">
              <h4 className="text-xs font-medium text-muted-foreground">租赁物明细</h4>
              <ShipmentLinesTable rows={lineRows} priceLabel="日租金单价" />
            </div>
          </DocCard>
        ) : (
          <Empty text="租赁物尚未出场" />
        )}
      </section>
      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-medium">归还</h3>
        {o.returnDate || o.status === "returning" ? (
          <InfoGrid
            cols={2}
            rows={[
              ["约定到期日", o.dueDate],
              ["实际归还日", o.returnDate ?? "归还中"],
              ["损耗扣款", o.deduction ? fmtMoney(o.deduction) : "—"],
              ["验收说明", o.deductionNote ?? "—"],
            ]}
          />
        ) : (
          <Empty text="尚未归还" />
        )}
      </section>
    </div>
  );
}

/* ---------- 右侧：履约进度 ---------- */

function ProgressCard({ o }: { o: RentOrder }) {
  const statements = o.statements ?? [];
  const confirmed = statements.filter((s) => s.state === "已确认").length;
  const deposit = depositStateOf(o);
  const paid = (o.payments ?? []).some((p) => p.state === "已到账");
  const shipped = Boolean(o.shipCompany || o.logistics);
  const returned = o.status === "done";
  const steps: { label: string; value: string; done: boolean }[] = [
    {
      label: "合同",
      value: o.contractNo
        ? `${o.contractNo} · ${o.contractState ?? "—"}`
        : o.status === "negotiating"
          ? "议价中"
          : "未发起",
      done: o.contractState === "已签署",
    },
    {
      label: "押金",
      value: deposit
        ? deposit === "待缴纳"
          ? `待承租方缴纳 ${fmtMoney(depositTotal(o))}`
          : deposit === "待确认"
            ? `待${o.provider ? "服务商" : "商家"}确认收讫`
            : `${deposit} ${fmtMoney(o.depositPayment?.amount ?? depositTotal(o))}`
        : "—",
      done: deposit === "已收讫" || deposit === "已退还",
    },
    {
      label: "对账",
      value: statements.length
        ? `${confirmed}/${statements.length} 期已确认`
        : (o.reconcile ?? "未开始"),
      done: o.reconcile === "已对账" || o.reconcile === "免对账",
    },
    {
      label: "发货",
      value: shipped ? (o.status === "shipped" ? "运输中" : "已到场") : "未发货",
      done: shipped && o.status !== "shipped",
    },
    {
      label: "支付",
      value: paid ? `已收款 · ${o.payMethod}` : o.status === "unpaid" ? "待付款" : "未开始",
      done: paid,
    },
    {
      label: "归还收回",
      value: returned
        ? `${o.returnDate ?? "—"} 归还${o.deduction ? ` · 扣款 ${fmtMoney(o.deduction)}` : ""}`
        : o.status === "returning"
          ? "归还中"
          : "未归还",
      done: o.status === "done",
    },
    {
      label: "发票",
      value: o.invoice,
      done: o.invoice === "已开票" || o.invoice === "不开票",
    },
  ];
  return (
    <Card title="履约进度">
      <ol className="flex flex-col gap-3">
        {steps.map((s) => (
          <li key={s.label} className="flex items-start gap-3 text-sm">
            <span
              aria-hidden
              className={cn("mt-1 size-2 shrink-0 rounded-full", s.done ? "bg-emerald-500" : "bg-border")}
            />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-xs text-muted-foreground">{s.label}</span>
              <span className="truncate">{s.value}</span>
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/* ---------- 页面 ---------- */

export type RentDetailTab = Tab;

export function RentDetailPage({
  order: o,
  role,
  onBack,
  onChange,
  initialTab = "租赁信息",
  actions,
}: {
  order: RentOrder;
  role: OrderRole;
  onBack: () => void;
  onChange: AfterSaleChange<RentOrder>;
  /** 从列表操作直达某个页签（如「处理售后」直达售后管理） */
  initialTab?: Tab;
  /** 页头操作区：发起 / 确认合同、对账、发货、支付、收款等，与列表操作一致 */
  actions?: React.ReactNode;
}) {
  const [tab, setTab] = useState<Tab>(
    initialTab === "租赁信息" && o.status === "negotiating" ? "议价记录" : initialTab,
  );
  const deposit = depositStateOf(o);
  const ready: Record<Tab, boolean> = {
    租赁信息: true,
    议价记录: Boolean(o.bargains?.length) || canBargain(o),
    租赁合同: Boolean(o.contractNo),
    押金: deposit === "已收讫" || deposit === "已退还" || deposit === "待确认",
    对账单: Boolean(o.statements?.length),
    "支付/发票": Boolean(o.payments?.length) || o.invoice === "已开票",
    "发货/归还": Boolean(o.shipCompany || o.logistics),
    售后管理: Boolean(o.afterSale),
    业务日记: true,
  };
  const amountLabel =
    role === "provider" ? "服务收益" : role === "seller" ? "应收租金" : "应付租金";

  return (
    <div className="flex flex-col gap-4">
      <RentPageBar
        title="租赁订单详情"
        order={o}
        onBack={onBack}
        extra={
          <span className="flex items-center gap-4">
            <span className="flex items-center gap-3 text-xs text-muted-foreground">
              {o.closed && (
                <Tag className="bg-muted text-muted-foreground ring-border">已结束</Tag>
              )}
              {o.afterSale && (o.afterSale.state === "待受理" || o.afterSale.state === "处理中") && (
                <Tag className="bg-rose-50 text-rose-700 ring-rose-200">退租{o.afterSale.state}</Tag>
              )}
              <span>下单 {o.createdAt}</span>
              <span>更新 {o.updatedAt}</span>
            </span>
            {actions}
          </span>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        <section className="flex flex-col rounded-md border border-border bg-card">
          <div role="tablist" aria-label="租赁订单详情" className="flex gap-1 overflow-x-auto border-b border-border px-3">
            {TABS.map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={cn(
                  "-mb-px flex shrink-0 items-center gap-1.5 px-3 py-2.5 text-sm transition-colors",
                  tab === t
                    ? "border-b-2 border-[#1890ff] font-medium text-[#1890ff]"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t}
                {ready[t] && t !== "租赁信息" && t !== "业务日记" && (
                  <span className="size-1.5 rounded-full bg-emerald-500" aria-label="已生成" />
                )}
              </button>
            ))}
          </div>
          <div role="tabpanel" className="min-h-[320px] p-5">
            {tab === "租赁信息" && <GoodsTab o={o} role={role} />}
            {tab === "议价记录" && <BargainTab o={o} role={role} onChange={onChange} />}
            {tab === "租赁合同" && <ContractTab o={o} />}
            {tab === "押金" && <DepositTab o={o} />}
            {tab === "对账单" && <StatementTab o={o} />}
            {tab === "支付/发票" && <PaymentTab o={o} />}
            {tab === "发货/归还" && <LogisticsTab o={o} />}
            {tab === "售后管理" && <AfterSalesTab order={o} role={role} onChange={onChange} />}
            {tab === "业务日记" && <Timeline items={o.timeline} />}
          </div>
        </section>
        <div className="flex flex-col gap-4">
          <Card title="金额">
            <dl className="flex flex-col gap-2 text-sm">
              <div className="flex items-baseline justify-between">
                <dt className="text-xs text-muted-foreground">{amountLabel}</dt>
                <dd className="text-lg font-semibold tabular-nums">
                  {fmtMoney(role === "provider" ? providerGain(o) : rentAmount(o))}
                </dd>
              </div>
              <div className="flex items-baseline justify-between text-muted-foreground">
                <dt className="text-xs">押金</dt>
                <dd className="text-xs tabular-nums">
                  {fmtMoney(depositTotal(o))}
                  {deposit && <span className="ml-1">· {deposit}</span>}
                </dd>
              </div>
              {o.deduction ? (
                <div className="flex items-baseline justify-between text-muted-foreground">
                  <dt className="text-xs">损耗扣款</dt>
                  <dd className="text-xs tabular-nums">−{fmtMoney(o.deduction)}</dd>
                </div>
              ) : null}
              <div className="flex items-baseline justify-between border-t border-border pt-2">
                <dt className="text-xs text-muted-foreground">租金应结</dt>
                <dd className="tabular-nums">{fmtMoney(settleAmount(o))}</dd>
              </div>
            </dl>
          </Card>
          <ProgressCard o={o} />
        </div>
      </div>
    </div>
  );
}
