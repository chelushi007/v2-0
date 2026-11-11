"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Truck } from "lucide-react";
import { cn } from "@/lib/utils";
import { DocDownloadButton } from "@/components/doc-download";
import { ShipmentLinesTable, ShipmentOrderInfo } from "@/components/shipment-doc";
import { Tag } from "@/components/goods-list";
import { LogisticsValue, Timeline, type ActionDef } from "@/components/orders-shared";
import { Card, InfoGrid } from "@/components/sale-page-shared";
import { AfterSalesTab, type AfterSaleChange } from "@/components/after-sales-tab";
import { BargainPanel, canBargain, openBargainCount } from "@/components/order-bargain-panel";
import { OrderReadOnlyProvider } from "@/components/order-read-only";
import { AttachmentGallery, VoucherPreview } from "@/components/payment-voucher";
import { RentPageBar, rentTermLabel } from "@/components/rent-pages";
import {
  ActionButtons,
  DetailTable,
  EmptyState,
  GroupTitle,
  InfoPanel,
  DocPageBar,
  Mono,
  StateTag,
  TabHeader,
  pickActions,
  type DetailActionProps,
  type InfoItem,
  type StateTone,
} from "@/components/order-detail-shared";
import {
  baseGoodsAmount,
  collectorName,
  dealGoodsAmount,
  depositStateOf,
  depositTotal,
  fmtMoney,
  isServiceFeeOrder,
  logisticsSummary,
  overdueDays,
  providerBaseLabel,
  providerFeeRate,
  providerGain,
  rentAmount,
  rentDays,
  rentOrderLines,
  rentOriginalValue,
  rentReceivedQty,
  rentShippedQty,
  rentStatusMeta,
  settleAmount,
  taxLabel,
  type DepositState,
  type OrderRole,
  type RentOrder,
  type RentShipment,
  type Statement,
} from "@/lib/orders-data";
import { providerShopName } from "@/lib/provider-shop-store";

/** 页签与销售订单详情对齐：押金并入「支付/发票」，归还并入「售后管理」 */
const TABS = [
  "租赁信息",
  "议价记录",
  "租赁合同",
  "对账单",
  "发货单",
  "支付/发票",
  "售后管理",
  "业务日记",
] as const;
type Tab = (typeof TABS)[number];

type Row = [string, React.ReactNode];
type Acts = DetailActionProps<RentOrder>;

/** 各页签对应的列表操作 id（权限与可用性由 rentActions 按角色 / 状态决定，详情页仅做环节归类） */
const TAB_ACTIONS = {
  合同: ["contract", "sign"],
  对账: ["statement", "sellerConfirm"],
  对账行: ["reconcile"],
  发货: ["ship", "notify", "urge"],
  发货行: ["receive"],
  押金: ["depositPay", "urgeDeposit", "depositRefund", "depositDeduct"],
  支付: ["pay", "confirmPaid", "urgePay", "payDirect"],
  归还: ["return", "remind", "collect"],
} as const;

/** 已在页签内承接的操作 id；页头只保留取消 / 结束订单等全局操作 */
export const RENT_TAB_ACTION_IDS: ReadonlySet<string> = new Set<string>([
  "bargain",
  ...Object.values(TAB_ACTIONS).flat(),
]);

const fmtRate = (n: number) => `¥ ${n.toLocaleString("zh-CN", { maximumFractionDigits: 3 })}`;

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
    <section ref={ref} className="flex flex-col gap-3 rounded-md border border-border bg-card p-4">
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

/* ---------- 租赁信息 ---------- */

function GoodsTab({ o, role }: { o: RentOrder; role: OrderRole }) {
  const overdue = overdueDays(o);
  const meta = rentStatusMeta[o.status];
  const cols =
    "grid-cols-[minmax(0,1.8fr)_minmax(72px,0.7fr)_minmax(130px,1.2fr)_56px_minmax(96px,1fr)_minmax(96px,1fr)]";
  const lines = rentOrderLines(o);
  const base: InfoItem[] = [
    { label: "订单编号", value: <Mono className="text-sm">{o.id}</Mono> },
    { label: "商品名称", value: o.goods.name },
    {
      label: "订单状态",
      value: (
        <span className="flex flex-wrap items-center gap-2">
          <Tag className={meta.className}>{meta.label}</Tag>
          {o.closed && <Tag className="bg-muted text-muted-foreground ring-border">已结束</Tag>}
          {overdue > 0 && <Tag className="bg-amber-50 text-amber-700 ring-amber-200">逾期 {overdue} 天</Tag>}
        </span>
      ),
    },
    {
      label: "订单总额（总租金）",
      value: (
        <span className="flex flex-col">
          <span className="font-semibold tabular-nums">{fmtMoney(rentAmount(o))}</span>
          <span className="text-xs text-muted-foreground">押金 {fmtMoney(depositTotal(o))}</span>
        </span>
      ),
    },
    { label: "租方（承租方）", value: o.buyer },
    { label: "出租方（商家）", value: `${o.seller} · ${o.shop}` },
    {
      label: "业务类型",
      value: o.provider
        ? `委托租赁 · ${o.provider} · ${providerShopName(o.providerShopId)}`
        : "自营租赁",
    },
    {
      label: "租期",
      value: `${o.startDate} ~ ${o.returnDate ?? o.dueDate}（${rentDays(o)} 天）`,
    },
    { label: "创建时间", value: o.createdAt },
    { label: "履约方式", value: rentTermLabel(o.payTerm) },
    { label: "对账周期", value: o.statementCycle ?? "一次性" },
    { label: "收款方", value: `${collectorName(o)}（${o.provider ? "服务商" : "商家"}）` },
    { label: "原值", value: fmtMoney(rentOriginalValue(o)) },
    ...(role === "provider"
      ? [
          { label: "成交价", value: fmtMoney(dealGoodsAmount(o)) },
          { label: "底价", value: fmtMoney(baseGoodsAmount(o)) },
          {
            label: "服务费率",
            value: `${providerFeeRate(o)}%（${isServiceFeeOrder(o) ? "服务费" : "加价"}）`,
          },
          {
            label: "服务收益",
            value: <span className="font-medium text-emerald-700">{fmtMoney(providerGain(o))}</span>,
          },
        ]
      : []),
    { label: "使用地点", value: o.address, wide: true },
    {
      label: "物流信息",
      value: <LogisticsValue items={logisticsSummary(o)} emptyText={o.status === "cancelled" ? "订单已取消，无物流" : "尚未发货"} />,
      wide: true,
    },
    ...(o.remark ? [{ label: "订单备注", value: o.remark, wide: true }] : []),
  ];
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <GroupTitle title="基础信息" />
        <InfoPanel items={base} />
        {overdue > 0 && (
          <div role="alert" className="rounded-md border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
            已超过约定到期日 {o.dueDate}，逾期 {overdue} 天，逾期租金按日租金继续计算
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <GroupTitle
          title="商品信息"
          extra={
            <span className="text-xs text-muted-foreground">
              {o.goods.name}
              {lines.length > 1 && ` 等 ${lines.length} 个规格`}
            </span>
          }
        />
        <div className="overflow-hidden rounded-md border border-border">
          <div className={cn("grid bg-muted/40 px-4 py-2 text-xs text-muted-foreground", cols)}>
            <span>规格</span>
            <span className="text-right">数量（{o.goods.unit}）</span>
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
              <span className="truncate font-medium" title={l.spec}>
                {l.spec}
              </span>
              <span className="text-right tabular-nums">{l.quantity.toLocaleString()}</span>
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
          <div className="flex flex-col gap-1 border-t border-border bg-muted/20 px-4 py-2 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>
                {lines.length > 1
                  ? `${lines.length} 个规格 · ${rentDays(o)} 天`
                  : `${o.quantity.toLocaleString()} ${o.goods.unit} × ${fmtRate(o.unitPrice)} × ${rentDays(o)} 天`}
              </span>
              <span className="tabular-nums">租金合计 {fmtMoney(rentAmount(o))}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>押金合计</span>
              <span className="tabular-nums">{fmtMoney(depositTotal(o))}</span>
            </div>
            <div className="flex justify-between font-medium">
              <span>订单总额（总租金）</span>
              <span className="tabular-nums">{fmtMoney(rentAmount(o))}</span>
            </div>
            {role === "provider" && (
              <div className="flex justify-between font-medium text-emerald-700">
                <span>服务收益</span>
                <span className="tabular-nums">{fmtMoney(providerGain(o))}</span>
              </div>
            )}
          </div>
        </div>
      </section>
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
  const open = openBargainCount(o);
  return (
    <div className="flex flex-col gap-4">
      <TabHeader
        title="议价记录"
        summary={
          <>
            <span>
              {o.status === "negotiating"
                ? `议价中 · ${open} 项待处理`
                : o.bargains?.length
                  ? "议价已结束"
                  : "未发起议价"}
            </span>
            <span>{o.provider ? "委托业务 · 服务商处理议价" : "自营业务 · 商家处理议价"}</span>
            <span>
              {role === "buyer"
                ? "可在下表「操作」列对租金 / 押金出价或接受还价"
                : role === (o.provider ? "provider" : "seller")
                  ? "可在下表「操作」列接受、还价或拒绝"
                  : "仅可查看议价记录"}
            </span>
          </>
        }
      />
      <BargainPanel order={o} role={role} onChange={(next, message) => onChange(next as RentOrder, message)} />
    </div>
  );
}

/* ---------- 合同 ---------- */

function ContractTab({ o, actionDefs, onAction }: { o: RentOrder } & Acts) {
  const acts = pickActions(actionDefs, TAB_ACTIONS.合同);
  const signed = o.contractState === "已签署";
  const state = !o.contractNo ? "未发起" : signed ? "已签署" : "待承租方签署";
  const tone: StateTone = !o.contractNo ? "muted" : signed ? "good" : "warn";
  return (
    <div className="flex flex-col gap-4">
      <TabHeader
        title="租赁合同"
        summary={
          <>
            <StateTag tone={tone}>{state}</StateTag>
            {o.contractNo && <Mono>{o.contractNo}</Mono>}
          </>
        }
      >
        <ActionButtons actions={acts} onAction={onAction} />
      </TabHeader>
      {!o.contractNo ? (
        <EmptyState
          text={
            o.status === "negotiating"
              ? "议价成交后可发起合同"
              : acts.length
                ? "合同尚未发起，可点击上方按钮发起"
                : "合同尚未发起，等待出租方 / 服务商发起"
          }
        />
      ) : (
        <DocCard title="租赁合同" no={o.contractNo} state={o.contractState ?? "—"} stateTone={signed ? "good" : "warn"}>
          <InfoGrid
            cols={2}
            rows={[
              ["签署方式", o.contractSign ?? "—"],
              ...(o.contractSignedAt ? ([["签署日期", o.contractSignedAt]] as Row[]) : []),
              ["出租方", o.seller],
              ["承租方", o.buyer],
              ["服务商", o.provider ?? "—"],
              ...(o.provider ? ([["受理店铺", providerShopName(o.providerShopId)]] as Row[]) : []),
              ["租期", `${o.startDate} ~ ${o.dueDate}`],
              ["租金合计", fmtMoney(rentAmount(o))],
              ["押金合计", fmtMoney(depositTotal(o))],
              ["履约方式", rentTermLabel(o.payTerm)],
              ...(o.contractFile
                ? ([["合同扫描件", <AttachmentGallery key="file" items={[o.contractFile]} />]] as Row[])
                : []),
            ]}
          />
        </DocCard>
      )}
    </div>
  );
}

/* ---------- 对账单 ---------- */

const statementTone = (s: Statement["state"]): StateTone =>
  s === "已确认" ? "good" : s === "有异议" ? "bad" : "warn";

function StatementDetail({ o, s }: { o: RentOrder; s: Statement }) {
  const paid = o.payments?.find((p) => p.statementNo === s.no);
  return (
    <DocCard
      title={`第 ${s.seq} 期对账单`}
      no={s.no}
      state={s.state}
      stateTone={s.state === "已确认" ? "good" : s.state === "有异议" ? "warn" : "muted"}
    >
      <InfoGrid
        cols={2}
        rows={[
          ["对账周期", `${s.period ?? "—"}（${s.cycle ?? "一次性"}）`],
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
        <p className="rounded bg-muted/40 px-3 py-2 text-xs text-muted-foreground">承租方回复：{s.reply}</p>
      )}
    </DocCard>
  );
}

function StatementTab({ o, actionDefs, onAction }: { o: RentOrder } & Acts) {
  const list = o.statements ?? [];
  const latest = list[list.length - 1];
  const headActs = pickActions(actionDefs, TAB_ACTIONS.对账);
  const rowActs = pickActions(actionDefs, TAB_ACTIONS.对账行);
  const confirmed = list.filter((s) => s.state === "已确认").length;
  const reconciled = o.reconcile === "已对账" || o.reconcile === "免对账";
  const [openNo, setOpenNo] = useState<string | null>(null);
  const opened = openNo ? list.find((s) => s.no === openNo) : undefined;
  if (opened) {
    return (
      <div className="flex flex-col gap-4">
        <DocPageBar
          title={`对账单 · 第 ${opened.seq} 期`}
          subtitle={<Mono>{opened.no}</Mono>}
          onBack={() => setOpenNo(null)}
        >
          {opened.no === latest?.no && <ActionButtons actions={rowActs} onAction={onAction} />}
        </DocPageBar>
        <StatementDetail o={o} s={opened} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <TabHeader
        title="对账单"
        summary={
          <>
            <StateTag tone={reconciled ? "good" : o.reconcile ? "warn" : "muted"}>{o.reconcile ?? "未开始"}</StateTag>
            <span>对账周期 {o.statementCycle ?? "一次性"}</span>
            {list.length > 0 && (
              <span>
                共 {list.length} 期 · {confirmed} 期已确认
              </span>
            )}
          </>
        }
      >
        <ActionButtons actions={headActs} onAction={onAction} />
      </TabHeader>
      {list.length === 0 ? (
        <EmptyState
          text={
            o.reconcile === "免对账"
              ? "承租方免对账直接付款"
              : headActs.length
                ? "尚未发起对账，可点击上方按钮发起"
                : "尚未发起对账"
          }
        />
      ) : (
        <DetailTable<Statement>
          rows={[...list].reverse()}
          rowKey={(s) => s.no}
          onDetail={(s) => setOpenNo(s.no)}
          columns={[
            {
              key: "no",
              label: "期次 / 对账单号",
              render: (s) => (
                <span className="flex flex-col">
                  <span className="font-medium">第 {s.seq} 期</span>
                  <Mono className="text-muted-foreground">{s.no}</Mono>
                </span>
              ),
            },
            {
              key: "period",
              label: "对账周期",
              render: (s) => (
                <span className="flex flex-col text-xs">
                  <span>{s.period ?? "—"}</span>
                  {s.cycle && <span className="text-muted-foreground">{s.cycle}</span>}
                </span>
              ),
            },
            {
              key: "amount",
              label: "对账金额",
              align: "right",
              render: (s) => <span className="font-medium tabular-nums">{fmtMoney(s.amount)}</span>,
            },
            { key: "due", label: "付款期限", render: (s) => <span className="text-xs">{s.settleDue ?? "—"}</span> },
            {
              key: "created",
              label: "发起时间",
              render: (s) => <span className="text-xs text-muted-foreground">{s.createdAt}</span>,
            },
            {
              key: "pay",
              label: "付款状态",
              render: (s) => {
                const p = o.payments?.find((x) => x.statementNo === s.no);
                return p ? (
                  <StateTag tone={p.state === "已到账" ? "good" : "warn"}>{p.state}</StateTag>
                ) : (
                  <span className="text-xs text-muted-foreground">未付款</span>
                );
              },
            },
            { key: "state", label: "状态", render: (s) => <StateTag tone={statementTone(s.state)}>{s.state}</StateTag> },
            {
              key: "ops",
              label: "操作",
              align: "right",
              render: (s) =>
                s.no === latest?.no && rowActs.length ? (
                  <ActionButtons size="xs" actions={rowActs} onAction={onAction} />
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                ),
            },
          ]}
        />
      )}
    </div>
  );
}

/* ---------- 发货单 ---------- */

function ShipmentDetail({ o, s }: { o: RentOrder; s: RentShipment }) {
  const isPickup = s.mode === "买方自提";
  const r = s.receipt;
  const line = rentOrderLines(o)[0];
  return (
    <DocCard
      title={`发货单（第 ${s.seq} 批）`}
      no={s.no}
      state={s.state}
      stateTone={s.state === "已签收" ? "good" : "warn"}
    >
      <ShipmentOrderInfo order={o} />
      <InfoGrid
        cols={2}
        rows={[
          ["发货日期", s.shippedAt],
          ["预计到场", s.arriveAt],
          ["发货方式", s.mode],
          [isPickup ? "提货仓库" : "物流公司 / 车辆", s.company],
          [isPickup ? "提货单号" : "物流单号", <Mono key="no">{s.logisticsNo}</Mono>],
          ["发货联系人", s.contact ? `${s.contact}${s.phone ? ` · ${s.phone}` : ""}` : "—"],
          ["本批出场数量", `${s.quantity.toLocaleString()} ${o.goods.unit}`],
          ["送达地点", o.address],
          ...(s.freightAmount !== undefined ? ([["本批运费", fmtMoney(s.freightAmount)]] as Row[]) : []),
          ["备注", s.note ?? "—"],
        ]}
      />
      {line && (
        <div className="flex flex-col gap-2">
          <h4 className="text-xs font-medium text-muted-foreground">租赁物明细</h4>
          <ShipmentLinesTable rows={[{ line, shipped: s.quantity }]} priceLabel="日租金单价" />
        </div>
      )}
      {r && (
        <div className="flex flex-col gap-2 border-t border-border pt-3">
          <h4 className="text-xs font-medium text-muted-foreground">承租方签收</h4>
          <InfoGrid
            cols={2}
            rows={[
              ["签收人", `${r.receiver}${r.phone ? ` · ${r.phone}` : ""}`],
              ["签收时间", r.receivedAt],
              [
                "验收结果",
                r.intact ? (
                  <span key="ok" className="text-emerald-700">完好</span>
                ) : (
                  <span key="warn" className="text-amber-700">存在差异 / 破损</span>
                ),
              ],
              [
                "实收数量",
                <span key="q" className={cn(r.quantity < s.quantity && "text-amber-700")}>
                  {r.quantity.toLocaleString()} {o.goods.unit}
                  {r.quantity < s.quantity && `（少 ${(s.quantity - r.quantity).toLocaleString()}）`}
                </span>,
              ],
              ...(r.note ? ([["签收备注", r.note]] as Row[]) : []),
              ...(r.attachments?.length
                ? ([["签收附件", <AttachmentGallery key="att" items={r.attachments} />]] as Row[])
                : []),
            ]}
          />
        </div>
      )}
    </DocCard>
  );
}

function ShipmentTab({ o, role, actionDefs, onAction }: { o: RentOrder; role: OrderRole } & Acts) {
  const batches = o.shipments ?? [];
  const [openNo, setOpenNo] = useState<string | null>(null);
  const legacy = batches.length === 0 && Boolean(o.shipCompany || o.logistics);
  const received = !["toShip", "shipped", "negotiating", "toDeposit", "toReconcile", "unpaid", "cancelled"].includes(
    o.status,
  );
  const headActs = pickActions(actionDefs, TAB_ACTIONS.发货);
  const rowActs = pickActions(actionDefs, TAB_ACTIONS.发货行);
  const shipped = rentShippedQty(o);
  const got = rentReceivedQty(o);
  const opened = openNo ? batches.find((s) => s.no === openNo) : undefined;
  const allShipped = shipped >= o.quantity;
  const shipAct = headActs.find((a) => a.id === "ship");
  const otherHeadActs = headActs.filter((a) => a.id !== "ship");
  const shipper = role === "seller" || role === "provider";
  const summaryState =
    !batches.length && !legacy
      ? "未发货"
      : batches.length
        ? got >= o.quantity
          ? "已全部到场"
          : shipped >= o.quantity
            ? "已全部发出"
            : "部分发货"
        : received
          ? "已到场"
          : "运输中";
  if (opened) {
    return (
      <div className="flex flex-col gap-4">
        <DocPageBar
          title={`发货单（第 ${opened.seq} 批）`}
          subtitle={<Mono>{opened.no}</Mono>}
          onBack={() => setOpenNo(null)}
        >
          {opened.state !== "已签收" && <ActionButtons actions={rowActs} onAction={onAction} />}
        </DocPageBar>
        <ShipmentDetail o={o} s={opened} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <TabHeader
        title="发货单"
        summary={
          <>
            <StateTag tone={summaryState === "未发货" ? "muted" : summaryState.startsWith("已全部到场") || summaryState === "已到场" ? "good" : "warn"}>
              {summaryState}
            </StateTag>
            {batches.length > 0 && (
              <span>
                共 {batches.length} 批 · 已出场 {shipped.toLocaleString()} / {o.quantity.toLocaleString()} {o.goods.unit} · 已签收{" "}
                {got.toLocaleString()} {o.goods.unit}
              </span>
            )}
            <span>约定起租日 {o.startDate}</span>
          </>
        }
      >
        <span className="flex flex-wrap items-center justify-end gap-2">
          <ActionButtons actions={otherHeadActs} onAction={onAction} />
          {shipper && onAction && (
            <Button
              type="button"
              size="sm"
              className="h-8 bg-[#1890ff] text-xs text-white hover:bg-[#1890ff]/90"
              disabled={!shipAct || allShipped}
              title={shipAct && !allShipped ? undefined : allShipped ? "租赁物已全部出场" : "当前环节暂不可发货"}
              onClick={() => shipAct && onAction(shipAct)}
            >
              <Truck data-icon="inline-start" />
              {allShipped && batches.length > 0 ? "已全部发出" : (shipAct?.label ?? "发货")}
            </Button>
          )}
        </span>
      </TabHeader>

      {!batches.length && !legacy ? (
        <EmptyState
          text={
            o.status === "toShip"
              ? headActs.some((a) => a.id === "ship")
                ? "待发货，可点击上方按钮安排出场"
                : "待出租方发货"
              : "租赁物尚未出场"
          }
        />
      ) : legacy ? (
        <DocCard title="发货单" no={`FH${o.id.slice(2)}`} state={received ? "已签收" : "运输中"} stateTone={received ? "good" : "warn"}>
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
            <ShipmentLinesTable rows={rentOrderLines(o).map((l) => ({ line: l }))} priceLabel="日租金单价" />
          </div>
          {rowActs.length > 0 && !received && (
            <ActionButtons actions={rowActs} onAction={onAction} className="justify-start" />
          )}
        </DocCard>
      ) : (
        <DetailTable<RentShipment>
          rows={[...batches].reverse()}
          rowKey={(s) => s.no}
          onDetail={(s) => setOpenNo(s.no)}
          columns={[
            {
              key: "no",
              label: "批次 / 发货单号",
              render: (s) => (
                <span className="flex flex-col">
                  <span className="font-medium">第 {s.seq} 批</span>
                  <Mono className="text-muted-foreground">{s.no}</Mono>
                </span>
              ),
            },
            {
              key: "date",
              label: "发货 / 预计到场",
              render: (s) => (
                <span className="flex flex-col text-xs">
                  <span>{s.shippedAt}</span>
                  <span className="text-muted-foreground">到场 {s.arriveAt}</span>
                </span>
              ),
            },
            { key: "mode", label: "发货方式", render: (s) => <span className="text-xs">{s.mode}</span> },
            {
              key: "company",
              label: "物流公司 / 单号",
              render: (s) => (
                <span className="flex flex-col text-xs">
                  <span>{s.company}</span>
                  <Mono className="text-muted-foreground">{s.logisticsNo}</Mono>
                </span>
              ),
            },
            {
              key: "qty",
              label: "出场 / 实收",
              align: "right",
              render: (s) => (
                <span className="flex flex-col items-end text-xs tabular-nums">
                  <span>
                    {s.quantity.toLocaleString()} {o.goods.unit}
                  </span>
                  {s.receipt && (
                    <span className={cn("text-muted-foreground", s.receipt.quantity < s.quantity && "text-amber-700")}>
                      实收 {s.receipt.quantity.toLocaleString()}
                    </span>
                  )}
                </span>
              ),
            },
            {
              key: "state",
              label: "状态",
              render: (s) => <StateTag tone={s.state === "已签收" ? "good" : "warn"}>{s.state}</StateTag>,
            },
            {
              key: "ops",
              label: "操作",
              align: "right",
              render: (s) =>
                s.state !== "已签收" && rowActs.length ? (
                  <ActionButtons size="xs" actions={rowActs} onAction={onAction} />
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                ),
            },
          ]}
        />
      )}
    </div>
  );
}

/* ---------- 支付 / 发票（含押金） ---------- */

const depositTone: Record<DepositState, StateTone> = {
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
        <h4 className="text-sm font-medium">押金结算</h4>
        <StateTag tone={deducting ? "warn" : "good"}>{s.kind}</StateTag>
      </div>
      <InfoGrid
        cols={2}
        rows={[
          ["在押押金", fmtMoney(depositTotal(o))],
          [
            "扣除金额",
            deducting ? <span key="d" className="font-medium text-red-600">- {fmtMoney(s.deductAmount)}</span> : "—",
          ],
          ["实际退还", <span key="r" className="font-semibold">{fmtMoney(s.refundAmount)}</span>],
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

function DepositSection({ o, actionDefs, onAction }: { o: RentOrder } & Acts) {
  const state = depositStateOf(o);
  const acts = pickActions(actionDefs, TAB_ACTIONS.押金);
  const p = o.depositPayment;
  const collectorTitle = o.provider ? "服务商" : "商家";
  return (
    <section className="flex flex-col gap-3">
      <TabHeader
        title="押金"
        summary={
          <>
            <StateTag tone={state ? depositTone[state] : "muted"}>{state ?? "无押金记录"}</StateTag>
            <span>应缴 {fmtMoney(depositTotal(o))}</span>
            <span>
              收款方 {collectorName(o)}（{collectorTitle}）
            </span>
          </>
        }
      >
        <ActionButtons actions={acts} onAction={onAction} />
      </TabHeader>
      {!state ? (
        <EmptyState text="订单已取消，无押金记录" />
      ) : (
        <>
          <InfoPanel
            items={[
              { label: "应缴押金", value: <span className="font-medium tabular-nums">{fmtMoney(depositTotal(o))}</span> },
              {
                label: "押金标准",
                value: `${fmtRate(o.deposit)} / ${o.goods.unit} × ${o.quantity.toLocaleString()} ${o.goods.unit}`,
              },
              { label: "缴纳方", value: o.buyer },
              { label: "缴纳方式", value: p ? "在线支付 · 平台托管" : "在线支付（仅支持）" },
              { label: "缴纳时间", value: p?.at ?? "—" },
              { label: "实缴金额", value: p ? fmtMoney(p.amount) : "—" },
              { label: "支付交易号", value: p?.ref ? <Mono>{p.ref}</Mono> : "—" },
              { label: "押金单号", value: p?.no ? <Mono>{p.no}</Mono> : "—" },
              { label: "退还时间", value: o.depositRefundedAt ?? "—" },
              {
                label: "退还约定",
                value: "归还验收后 3 个工作日内无息原路退回，损耗按合同约定折价从押金扣除",
                wide: true,
              },
            ]}
          />
          <DepositSettlementCard o={o} />
          {o.status === "done" && state === "已收讫" && (
            <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              租金已结清、租赁物已验收，押金 {fmtMoney(depositTotal(o))} 待{collectorTitle}退还或扣除后退还。
            </p>
          )}
          {state === "待缴纳" && o.contractState !== "已签署" && (
            <p className="text-xs text-muted-foreground">双方签署租赁合同后方可缴纳押金。</p>
          )}
        </>
      )}
    </section>
  );
}

function RentPaymentSection({ o, actionDefs, onAction }: { o: RentOrder } & Acts) {
  const list = o.payments ?? [];
  const received = list.filter((p) => p.state === "已到账").reduce((n, p) => n + p.amount, 0);
  const pending = list.some((p) => p.state !== "已到账");
  const acts = pickActions(actionDefs, TAB_ACTIONS.支付);
  const due = settleAmount(o);
  return (
    <section className="flex flex-col gap-3">
      <TabHeader
        title="租金支付"
        summary={
          <>
            {received >= due && due > 0 ? (
              <StateTag tone="good">已结清</StateTag>
            ) : pending ? (
              <StateTag tone="warn">待确认收款</StateTag>
            ) : o.status === "unpaid" ? (
              <StateTag tone="warn">待付款</StateTag>
            ) : (
              <StateTag tone="muted">{received > 0 ? "部分支付" : "未到付款环节"}</StateTag>
            )}
            <span>支付方式 {o.payMethod}</span>
          </>
        }
      >
        <ActionButtons actions={acts} onAction={onAction} />
      </TabHeader>
      <InfoPanel
        items={[
          { label: "租金应结", value: <span className="font-medium tabular-nums">{fmtMoney(due)}</span> },
          {
            label: "已到账",
            value: (
              <span className={cn("font-medium tabular-nums", received >= due && due > 0 ? "text-emerald-700" : "text-amber-700")}>
                {fmtMoney(received)}
              </span>
            ),
          },
          { label: "付款方", value: o.buyer },
          { label: "收款方", value: `${collectorName(o)}（${o.provider ? "服务商" : "商家"}）` },
          ...(o.payTerm === "先款后货"
            ? [
                {
                  label: "付款方案",
                  value: o.rentPayPlan
                    ? o.rentPayPlan === "全部支付"
                      ? "全部支付 · 一次付清全租期租金及运费"
                      : "分期支付 · 按对账单逐期支付"
                    : "待承租方支付时选择（全部支付 / 分期支付）",
                },
              ]
            : []),
          {
            label: "与押金关系",
            value:
              o.payTerm === "先款后货"
                ? `押金 ${fmtMoney(depositTotal(o))} 已单独在线缴纳，不计入租金；首期租金对账后支付，两笔到账后发货`
                : `押金 ${fmtMoney(depositTotal(o))} 已单独在线缴纳，不计入租金；租金待验收计租、对账后另行支付`,
            wide: true,
          },
        ]}
      />
      {list.length ? (
        <DetailTable
          rows={[...list].reverse()}
          rowKey={(p) => p.no}
          columns={[
            { key: "no", label: "付款单号", render: (p) => <Mono>{p.no}</Mono> },
            { key: "method", label: "方式", render: (p) => <span className="text-xs">{p.method}</span> },
            { key: "at", label: "时间", render: (p) => <span className="text-xs text-muted-foreground">{p.at}</span> },
            {
              key: "stmt",
              label: "对应对账单",
              render: (p) => <Mono className="text-muted-foreground">{p.statementNo ?? "—"}</Mono>,
            },
            {
              key: "voucher",
              label: "支付凭证",
              render: (p) =>
                p.method === "线下支付" ? (
                  <VoucherPreview voucher={p.voucher} size="sm" />
                ) : (
                  <span className="text-xs text-muted-foreground">在线支付 · 无需凭证</span>
                ),
            },
            {
              key: "amount",
              label: "金额",
              align: "right",
              render: (p) => <span className="font-medium tabular-nums">{fmtMoney(p.amount)}</span>,
            },
            { key: "state", label: "状态", render: (p) => <StateTag tone={p.state === "已到账" ? "good" : "warn"}>{p.state}</StateTag> },
          ]}
          footer={
            <span className="flex items-center justify-between">
              <span>已到账合计</span>
              <span className="text-sm font-semibold text-foreground">{fmtMoney(received)}</span>
            </span>
          }
        />
      ) : (
        <EmptyState text="尚无租金支付记录" />
      )}
    </section>
  );
}

function InvoiceSection({ o }: { o: RentOrder }) {
  const issued = o.invoice === "已开票";
  return (
    <section className="flex flex-col gap-3">
      <TabHeader
        title="发票"
        summary={
          o.invoice === "不开票" ? (
            <StateTag tone="muted">承租方选择不开票</StateTag>
          ) : issued ? (
            <StateTag tone="good">已开票</StateTag>
          ) : (
            <StateTag tone="warn">待开票</StateTag>
          )
        }
      />
      <InfoPanel
        items={[
          { label: "开票状态", value: o.invoice },
          { label: "发票号码", value: o.invoiceNo ? <Mono>{o.invoiceNo}</Mono> : "—" },
          { label: "支付方式", value: o.payMethod },
          { label: "对账状态", value: o.reconcile ?? "—" },
        ]}
      />
    </section>
  );
}

function PaymentInvoiceTab(props: { o: RentOrder } & Acts) {
  return (
    <div className="flex flex-col gap-6">
      <DepositSection {...props} />
      <div className="border-t border-border" />
      <RentPaymentSection {...props} />
      <div className="border-t border-border" />
      <InvoiceSection o={props.o} />
      <p className="text-xs leading-relaxed text-muted-foreground">
        {props.o.provider
          ? "本单为委托租赁：押金由承租方在线缴纳至服务商账户并由平台托管、自动确认到账；租金可在线或线下支付，由服务商确认收款。"
          : "本单为自营租赁：押金由承租方在线缴纳至商家账户并由平台托管、自动确认到账；租金可在线或线下支付，由商家确认收款。"}
      </p>
    </div>
  );
}

/* ---------- 售后管理（含归还） ---------- */

function ReturnSection({ o, actionDefs, onAction }: { o: RentOrder } & Acts) {
  const acts = pickActions(actionDefs, TAB_ACTIONS.归还);
  const overdue = overdueDays(o);
  const returned = o.status === "done" && Boolean(o.returnDate);
  const state = returned
    ? "已归还验收"
    : o.status === "checking"
      ? "待验收"
      : o.status === "returning"
        ? "归还中"
        : o.status === "renting"
          ? overdue > 0
            ? `租赁中 · 逾期 ${overdue} 天`
            : "租赁中"
          : "未到归还环节";
  const tone: StateTone = returned ? "good" : o.status === "returning" || o.status === "checking" ? "warn" : overdue > 0 ? "bad" : "muted";
  const started = Boolean(o.returnDate) || o.status === "returning" || o.status === "checking";
  return (
    <section className="flex flex-col gap-3">
      <TabHeader
        title="归还 / 收回"
        summary={
          <>
            <StateTag tone={tone}>{state}</StateTag>
            <span>约定到期日 {o.dueDate}</span>
          </>
        }
      >
        <ActionButtons actions={acts} onAction={onAction} />
      </TabHeader>
      {started ? (
        <InfoPanel
          items={[
            { label: "约定到期日", value: o.dueDate },
            { label: "实际归还日", value: o.returnDate ?? "归还中" },
            { label: "计费租期", value: `${rentDays(o)} 天` },
            {
              label: "损耗扣款",
              value: o.deduction ? <span className="text-red-600">−{fmtMoney(o.deduction)}</span> : "—",
            },
            { label: "验收说明", value: o.deductionNote ?? "—", wide: true },
          ]}
        />
      ) : (
        <EmptyState
          text={
            o.status === "renting"
              ? acts.some((a) => a.id === "return")
                ? "租赁中，可点击上方按钮申请归还"
                : "租赁中，等待承租方申请归还"
              : "尚未归还"
          }
        />
      )}
    </section>
  );
}

function AfterSaleTabContent({
  o,
  role,
  onChange,
  actionDefs,
  onAction,
}: {
  o: RentOrder;
  role: OrderRole;
  onChange: AfterSaleChange<RentOrder>;
} & Acts) {
  return (
    <div className="flex flex-col gap-6">
      <ReturnSection o={o} actionDefs={actionDefs} onAction={onAction} />
      <div className="border-t border-border" />
      <section className="flex flex-col gap-3">
        <TabHeader
          title="退租售后"
          summary={
            o.afterSale ? (
              <>
                <StateTag
                  tone={
                    o.afterSale.state === "已完成"
                      ? "good"
                      : o.afterSale.state === "待受理" || o.afterSale.state === "处理中"
                        ? "warn"
                        : "muted"
                  }
                >
                  {o.afterSale.state}
                </StateTag>
                <Mono>{o.afterSale.no}</Mono>
              </>
            ) : (
              <StateTag tone="muted">无售后申请</StateTag>
            )
          }
        />
        <AfterSalesTab order={o} role={role} onChange={onChange} />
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
  const shipped = Boolean(o.shipCompany || o.logistics || o.shipments?.length);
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
      value: statements.length ? `${confirmed}/${statements.length} 期已确认` : (o.reconcile ?? "未开始"),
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
          : o.status === "checking"
            ? "待验收"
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
            <span aria-hidden className={cn("mt-1 size-2 shrink-0 rounded-full", s.done ? "bg-emerald-500" : "bg-border")} />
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
  actionDefs,
  onAction,
  readOnly = false,
  banner,
}: {
  order: RentOrder;
  role: OrderRole;
  onBack: () => void;
  onChange: AfterSaleChange<RentOrder>;
  /** 从列表操作直达某个页签（如「处理售后」直达售后管理） */
  initialTab?: Tab;
  /** 页头操作区：发起 / 确认合同、对账、发货、支付、收款等，与列表操作一致 */
  actions?: React.ReactNode;
  /** 列表操作定义：各页签据此渲染本环节可执行的操作，点击后走与列表相同的页面 / 弹窗 */
  actionDefs?: ActionDef<RentOrder>[];
  onAction?: (a: ActionDef<RentOrder>) => void;
  /** 只读查看（运营工作台）：隐藏议价 / 售后等业务操作 */
  readOnly?: boolean;
  /** 页头下方的附加区块（如运营预警说明） */
  banner?: React.ReactNode;
}) {
  const [tab, setTab] = useState<Tab>(
    initialTab === "租赁信息" && o.status === "negotiating" ? "议价记录" : initialTab,
  );
  const deposit = depositStateOf(o);
  const ready: Record<Tab, boolean> = {
    租赁信息: true,
    议价记录: Boolean(o.bargains?.length) || canBargain(o),
    租赁合同: Boolean(o.contractNo),
    对账单: Boolean(o.statements?.length),
    发货单: Boolean(o.shipCompany || o.logistics || o.shipments?.length),
    "支付/发票":
      Boolean(o.payments?.length) ||
      o.invoice === "已开票" ||
      deposit === "已收讫" ||
      deposit === "已退还" ||
      deposit === "待确认",
    售后管理: Boolean(o.afterSale) || Boolean(o.returnDate) || o.status === "returning" || o.status === "checking",
    业务日记: true,
  };
  const todo: Partial<Record<Tab, boolean>> = {
    议价记录: pickActions(actionDefs, ["bargain"]).length > 0,
    租赁合同: pickActions(actionDefs, TAB_ACTIONS.合同).length > 0,
    对账单: pickActions(actionDefs, [...TAB_ACTIONS.对账, ...TAB_ACTIONS.对账行]).length > 0,
    发货单: pickActions(actionDefs, [...TAB_ACTIONS.发货, ...TAB_ACTIONS.发货行]).length > 0,
    "支付/发票": pickActions(actionDefs, [...TAB_ACTIONS.押金, ...TAB_ACTIONS.支付]).length > 0,
    售后管理:
      pickActions(actionDefs, TAB_ACTIONS.归还).length > 0 || (actionDefs ?? []).some((a) => a.group === "售后"),
  };
  const acts: Acts = { actionDefs, onAction };
  const amountLabel = role === "provider" ? "服务收益" : role === "seller" ? "应收租金" : "应付租金";

  return (
    <OrderReadOnlyProvider value={readOnly}>
    <div className="flex flex-col gap-4">
      <RentPageBar
        title="租赁订单详情"
        order={o}
        onBack={onBack}
        extra={
          <span className="flex items-center gap-4">
            <span className="flex items-center gap-3 text-xs text-muted-foreground">
              {o.closed && <Tag className="bg-muted text-muted-foreground ring-border">已结束</Tag>}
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
      {banner}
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
                {todo[t] ? (
                  <span className="size-1.5 rounded-full bg-amber-500" aria-label="有待办" />
                ) : (
                  ready[t] &&
                  t !== "租赁信息" &&
                  t !== "业务日记" && (
                    <span className="size-1.5 rounded-full bg-emerald-500" aria-label="已生成" />
                  )
                )}
              </button>
            ))}
          </div>
          <div role="tabpanel" className="min-h-[320px] p-5">
            {tab === "租赁信息" && <GoodsTab o={o} role={role} />}
            {tab === "议价记录" && <BargainTab o={o} role={role} onChange={onChange} />}
            {tab === "租赁合同" && <ContractTab o={o} {...acts} />}
            {tab === "对账单" && <StatementTab o={o} {...acts} />}
            {tab === "发货单" && <ShipmentTab o={o} role={role} {...acts} />}
            {tab === "支付/发票" && <PaymentInvoiceTab o={o} {...acts} />}
            {tab === "售后管理" && (
              <AfterSaleTabContent o={o} role={role} onChange={onChange} {...acts} />
            )}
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
    </OrderReadOnlyProvider>
  );
}
