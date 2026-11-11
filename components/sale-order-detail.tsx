"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Truck } from "lucide-react";
import { DocDownloadButton } from "@/components/doc-download";
import { ShipmentLinesTable, ShipmentOrderInfo } from "@/components/shipment-doc";
import { cn } from "@/lib/utils";
import { Tag } from "@/components/goods-list";
import { LogisticsValue, Timeline, type ActionDef } from "@/components/orders-shared";
import { Card, InfoGrid, PageBar } from "@/components/sale-page-shared";
import { AfterSalesTab, type AfterSaleChange } from "@/components/after-sales-tab";
import { BargainPanel, canBargain, openBargainCount } from "@/components/order-bargain-panel";
import { OrderReadOnlyProvider } from "@/components/order-read-only";
import { AttachmentGallery, VoucherPreview } from "@/components/payment-voucher";
import { fmtSettleDue } from "@/components/sale-reconcile-page";
import {
  ActionButtons,
  DetailTable,
  EmptyState,
  GroupTitle,
  InfoPanel,
  Mono,
  StateTag,
  TabHeader,
  pickActions,
  type DetailActionProps,
  type InfoItem,
  type StateTone,
  DocPageBar,
} from "@/components/order-detail-shared";
import {
  baseGoodsAmount,
  belowMinOrderLines,
  dealGoodsAmount,
  providerFeeRate,
  shipmentFreightLabel,
  fmtMoney,
  fullyShipped,
  logisticsSummary,
  shippedQty,
  goodsAmount,
  goodsTax,
  orderLines,
  isServiceFeeOrder,
  providerGain,
  providerSettleView,
  buyerDueAmount,
  sellerPayable,
  saleAmount,
  saleStatusMeta,
  taxLabel,
  taxRatesOf,
  type OrderRole,
  type SaleOrder,
  type Shipment,
  type Statement,
} from "@/lib/orders-data";
import { providerShopName } from "@/lib/provider-shop-store";

const TABS = [
  "订单商品",
  "议价记录",
  "订单合同",
  "对账单",
  "发货单",
  "支付/发票",
  "售后管理",
  "业务日记",
] as const;
type Tab = (typeof TABS)[number];

type Row = [string, React.ReactNode];
type Acts = DetailActionProps<SaleOrder>;

/** 各页签对应的列表操作 id（权限与可用性由 saleActions 按角色 / 状态决定，详情页仅做环节归类） */
const TAB_ACTIONS = {
  合同: ["contract", "sign"],
  对账: ["statement", "payDirect", "remindSeller", "sellerConfirm", "sellerPay"],
  对账行: ["reconcile", "dispute"],
  发货: ["ship", "notify", "urge"],
  发货行: ["receive", "track"],
  支付: ["pay", "confirmPaid", "urgePay", "payDirect"],
  发票: ["invoice"],
} as const;

/** 已在页签内承接的操作 id；页头只保留取消 / 结束订单等全局操作 */
export const SALE_TAB_ACTION_IDS: ReadonlySet<string> = new Set<string>([
  "bargain",
  ...Object.values(TAB_ACTIONS).flat(),
]);

function unitPrice(n: number, unit: string) {
  return `¥ ${n.toLocaleString("zh-CN", { maximumFractionDigits: 2 })} / ${unit}`;
}

function stampOf(o: SaleOrder, keyword: string) {
  return o.timeline.find((t) => t.label.includes(keyword))?.at;
}

/** 订单是否已完成付款（按状态推断，兼容无支付记录的历史订单） */
function isPaid(o: SaleOrder) {
  return !["negotiating", "toReconcile", "unpaid", "cancelled"].includes(o.status);
}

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

/* ---------- 订单商品 ---------- */

function GoodsTab({ o, role }: { o: SaleOrder; role: OrderRole }) {
  const lines = orderLines(o);
  const tax = goodsTax(o);
  const below = belowMinOrderLines(o);
  const meta = saleStatusMeta[o.status];
  const cols =
    "grid-cols-[minmax(0,1.8fr)_minmax(90px,0.9fr)_minmax(120px,1.1fr)_64px_minmax(110px,1fr)]";
  const base: InfoItem[] = [
    { label: "订单编号", value: <Mono className="text-sm">{o.id}</Mono> },
    { label: "商品名称", value: o.goods.name },
    {
      label: "订单状态",
      value: (
        <span className="flex items-center gap-2">
          <Tag className={meta.className}>{meta.label}</Tag>
          {o.closed && <Tag className="bg-muted text-muted-foreground ring-border">已结束</Tag>}
        </span>
      ),
    },
    {
      label: "订单总额",
      value: <span className="font-semibold tabular-nums">{fmtMoney(saleAmount(o))}</span>,
    },
    { label: "买方", value: o.buyer },
    { label: "卖方（商家）", value: `${o.seller} · ${o.shop}` },
    {
      label: "服务商",
      value: o.provider ? `${o.provider} · ${providerShopName(o.providerShopId)}` : "自营",
    },
    { label: "创建时间", value: o.createdAt },
    { label: "履约方式", value: o.payTerm },
    { label: "支付方式", value: o.payMethod },
    ...(o.status === "negotiating"
      ? [
          {
            label: "买方出价",
            value: (
              <span className="font-medium text-violet-700">
                {unitPrice(o.bidPrice ?? o.unitPrice, o.goods.unit)}
              </span>
            ),
          },
        ]
      : []),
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
    { label: "收货地址", value: o.address, wide: true },
    {
      label: "物流信息",
      value: <LogisticsValue items={logisticsSummary(o)} emptyText={o.status === "cancelled" ? "订单已取消，无物流" : "尚未发货"} />,
      wide: true,
    },
    ...(o.remark ? [{ label: "备注", value: o.remark, wide: true }] : []),
  ];

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <GroupTitle title="基础信息" />
        <InfoPanel items={base} />
      </section>

      <section className="flex flex-col gap-3">
        <GroupTitle
          title="商品信息"
          extra={
            <span className="text-xs text-muted-foreground">
              {o.goods.name}
              {lines.length > 1 && ` 等 ${lines.length} 项`}
            </span>
          }
        />
        <div className="overflow-hidden rounded-md border border-border">
          <div className={cn("grid bg-muted/40 px-3 py-2 text-xs text-muted-foreground", cols)}>
            <span>规格</span>
            <span className="text-right">数量（{o.goods.unit}）</span>
            <span className="text-right">销售单价（含税）</span>
            <span className="text-right">税率</span>
            <span className="text-right">小计</span>
          </div>
          <ul className="divide-y divide-border">
            {lines.map((l) => {
              const short = l.minOrder !== undefined && l.quantity < l.minOrder;
              return (
                <li key={l.code} className={cn("grid items-center px-3 py-3 text-sm", cols)}>
                  <span className="truncate font-medium" title={l.spec}>
                    {l.spec}
                  </span>
                  <span
                    className={cn("text-right tabular-nums", short && "text-red-600")}
                    title={
                      l.minOrder !== undefined
                        ? `起订 ${l.minOrder.toLocaleString()} ${l.unit}${short ? "，未达起订量" : ""}`
                        : undefined
                    }
                  >
                    {l.quantity.toLocaleString()}
                  </span>
                  <span className="flex flex-col items-end tabular-nums">
                    <span>{unitPrice(l.unitPrice, l.unit)}</span>
                    {l.marketPrice !== undefined && (
                      <span className="text-[11px] text-muted-foreground">
                        市场 {unitPrice(l.marketPrice, l.unit)}
                      </span>
                    )}
                  </span>
                  <span className="text-right text-xs text-muted-foreground">{taxLabel(l.taxRate)}</span>
                  <span className="text-right font-medium tabular-nums">
                    {fmtMoney(l.unitPrice * l.quantity)}
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="flex flex-col gap-1 border-t border-border bg-muted/20 px-3 py-2 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>货款小计</span>
              <span className="tabular-nums">{fmtMoney(goodsAmount(o))}</span>
            </div>
            {tax > 0 && (
              <div className="flex justify-between text-muted-foreground">
                <span>其中税额</span>
                <span className="tabular-nums">{fmtMoney(tax)}</span>
              </div>
            )}
            <div className="flex justify-between text-muted-foreground">
              <span>运费</span>
              <span className="tabular-nums">{o.freight ? fmtMoney(o.freight) : "免运费"}</span>
            </div>
            <div className="flex justify-between font-medium">
              <span>订单金额</span>
              <span className="tabular-nums">{fmtMoney(saleAmount(o))}</span>
            </div>
            {role === "provider" && (
              <div className="flex justify-between font-medium text-emerald-700">
                <span>服务收益</span>
                <span className="tabular-nums">{fmtMoney(providerGain(o))}</span>
              </div>
            )}
          </div>
        </div>
        {below.length > 0 && (
          <p className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {below.map((l) => l.name).join("、")} 的数量低于上架单起订量，发起合同时需确认。
          </p>
        )}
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
  o: SaleOrder;
  role: OrderRole;
  onChange: AfterSaleChange<SaleOrder>;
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
                ? "可在下表「操作」列对规格出价或接受还价"
                : role === (o.provider ? "provider" : "seller")
                  ? "可在下表「操作」列接受、还价或拒绝"
                  : "仅可查看议价记录"}
            </span>
          </>
        }
      />
      <BargainPanel
        order={o}
        role={role}
        onChange={(next, message) => onChange(next as SaleOrder, message)}
      />
    </div>
  );
}

/* ---------- 订单合同 ---------- */

function ContractTab({ o, actionDefs, onAction }: { o: SaleOrder } & Acts) {
  const acts = pickActions(actionDefs, TAB_ACTIONS.合同);
  const pending = o.contractState === "待签署";
  const lines = orderLines(o);
  const state = !o.contractNo ? "未发起" : pending ? "待买方签署" : "已签署";
  const tone: StateTone = !o.contractNo ? "muted" : pending ? "warn" : "good";
  return (
    <div className="flex flex-col gap-4">
      <TabHeader
        title="购销合同"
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
                ? "尚未发起合同，可点击上方按钮发起"
                : "尚未发起合同，等待商家 / 服务商发起"
          }
        />
      ) : (
        <DocCard
          title="购销合同"
          no={o.contractNo}
          state={pending ? "待买方签署" : "已签署"}
          stateTone={pending ? "warn" : "good"}
        >
          <InfoGrid
            cols={2}
            rows={[
              [
                "签署方式",
                o.contractSign
                  ? o.contractSign === "线上"
                    ? "线上电子签"
                    : "线下纸质签"
                  : "线上电子签",
              ],
              [pending ? "发起时间" : "签署时间", stampOf(o, "合同") ?? stampOf(o, "签署") ?? o.createdAt],
              ["合同金额", fmtMoney(saleAmount(o))],
              ["税率", taxRatesOf(o).map(taxLabel).join(" / ")],
              ["甲方（买方）", o.buyer],
              ["乙方（卖方）", o.seller],
              [
                "合同标的",
                <span key="subject" className="flex flex-col gap-0.5">
                  {lines.map((l) => (
                    <span key={l.code} className="text-xs">
                      {l.name} {l.quantity.toLocaleString()} {l.unit}
                      {l.listingNo && (
                        <span className="ml-1 font-mono text-muted-foreground">{l.listingNo}</span>
                      )}
                    </span>
                  ))}
                </span>,
              ],
              ["履约方式", o.payTerm],
            ]}
          />
          <div>
            <Button variant="outline" size="sm">
              查看合同文件
            </Button>
          </div>
        </DocCard>
      )}
    </div>
  );
}

/* ---------- 对账单 ---------- */

const statementTone = (s: Statement["state"]): StateTone =>
  s === "已确认" ? "good" : s === "有异议" ? "bad" : "warn";

function StatementDetail({ o, s }: { o: SaleOrder; s: Statement }) {
  return (
    <DocCard
      title={`对账单 · 第 ${s.seq} 期`}
      no={s.no}
      state={s.state}
      stateTone={s.state === "已确认" ? "good" : s.state === "有异议" ? "muted" : "warn"}
    >
      <InfoGrid
        cols={2}
        rows={[
          ["对账金额", <span key="amt" className="font-medium">{fmtMoney(s.amount)}</span>],
          ["对账方式", s.cycle ? `${s.cycle} · ${s.period ?? "—"}` : (s.period ?? "—")],
          ...(s.lines?.length
            ? ([
                [
                  "对账商品",
                  <span key="l" className="flex flex-col gap-0.5">
                    {s.lines.map((l) => {
                      const line = orderLines(o).find((x) => x.code === l.code);
                      return (
                        <span key={l.code} className="text-xs">
                          {line?.name ?? l.code}：{l.quantity.toLocaleString()} {line?.unit ?? ""}
                        </span>
                      );
                    })}
                  </span>,
                ],
              ] as Row[])
            : []),
          ["创建时间", s.createdAt],
          [s.state === "有异议" ? "异议时间" : "确认时间", s.repliedAt ?? "—"],
          [
            "对账联系人",
            s.contact ? (
              <span key="c">
                {s.contact}
                {s.phone && <span className="ml-2 tabular-nums text-muted-foreground">{s.phone}</span>}
              </span>
            ) : (
              "—"
            ),
          ],
          ["结算期限", fmtSettleDue(s.settleDue)],
          ...(s.note ? ([["对账说明", s.note]] as Row[]) : []),
          ...(s.reply
            ? ([
                [
                  "买方反馈",
                  <span key="r" className={s.state === "有异议" ? "text-red-700" : undefined}>
                    {s.reply}
                  </span>,
                ],
              ] as Row[])
            : []),
          ...(s.attachment
            ? ([["附件", <span key="a" className="text-[#1890ff]">{s.attachment}</span>]] as Row[])
            : []),
        ]}
      />
    </DocCard>
  );
}

function StatementTab({ o, actionDefs, onAction }: { o: SaleOrder } & Acts) {
  const list = o.statements ?? [];
  const latest = list[list.length - 1];
  const [openNo, setOpenNo] = useState<string | null>(null);
  const opened = openNo ? list.find((s) => s.no === openNo) : undefined;
  const headActs = pickActions(actionDefs, TAB_ACTIONS.对账);
  const rowActs = pickActions(actionDefs, TAB_ACTIONS.对账行);
  const paid = isPaid(o);
  const reconciled = o.reconcile === "已对账" || o.reconcile === "免对账";
  const confirmed = list.filter((s) => s.state === "已确认").length;
  const hasLegacy = list.length === 0 && Boolean(o.statementAmount || o.reconcile);

  if (opened) {
    const isLatest = opened.no === latest?.no;
    return (
      <div className="flex flex-col gap-4">
        <DocPageBar
          title={`对账单 · 第 ${opened.seq} 期`}
          subtitle={<Mono>{opened.no}</Mono>}
          onBack={() => setOpenNo(null)}
        >
          {isLatest && <ActionButtons actions={rowActs} onAction={onAction} />}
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
            <StateTag tone={reconciled ? "good" : o.reconcile ? "warn" : "muted"}>
              {o.reconcile ?? "未开始"}
            </StateTag>
            {list.length > 0 && (
              <span>
                共 {list.length} 期 · {confirmed} 期已确认
              </span>
            )}
            <span>{paid ? "已收款" : "待收款"}</span>
          </>
        }
      >
        <ActionButtons actions={headActs} onAction={onAction} />
      </TabHeader>

      {list.length === 0 && !hasLegacy ? (
        <EmptyState
          text={
            o.status === "negotiating"
              ? "议价成交后进入对账环节"
              : headActs.length
                ? "尚未生成对账单，可点击上方按钮发起"
                : "尚未生成对账单"
          }
        />
      ) : hasLegacy ? (
        <DocCard
          title="对账单"
          no={`DZ${o.id.slice(2)}`}
          state={o.reconcile ?? "待对账"}
          stateTone={reconciled ? "good" : "warn"}
        >
          <InfoGrid
            cols={2}
            rows={[
              [
                "对账金额",
                <span key="amt" className="font-medium">
                  {fmtMoney(o.statementAmount ?? saleAmount(o))}
                </span>,
              ],
              [
                "收款状态",
                paid ? (
                  <span className="text-emerald-700">已收款</span>
                ) : (
                  <span className="text-amber-700">待收款</span>
                ),
              ],
              ["支付方式", o.payMethod],
            ]}
          />
        </DocCard>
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
            {
              key: "due",
              label: "结算期限",
              render: (s) => <span className="text-xs">{fmtSettleDue(s.settleDue)}</span>,
            },
            {
              key: "time",
              label: "创建 / 回复时间",
              render: (s) => (
                <span className="flex flex-col text-xs text-muted-foreground">
                  <span>{s.createdAt}</span>
                  <span>{s.repliedAt ? `${s.state === "有异议" ? "异议" : "确认"} ${s.repliedAt}` : "—"}</span>
                </span>
              ),
            },
            {
              key: "state",
              label: "状态",
              render: (s) => <StateTag tone={statementTone(s.state)}>{s.state}</StateTag>,
            },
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

function ShipmentDetail({ o, s, signed }: { o: SaleOrder; s: Shipment; signed: boolean }) {
  const lines = orderLines(o);
  const nameOf = (code: string) => lines.find((l) => l.code === code);
  const isPickup = s.mode === "买方自提";
  const r = s.receipt;
  const receiptRows: Row[] = r
    ? [
        ["签收人", `${r.receiver}${r.phone ? ` · ${r.phone}` : ""}`],
        ["签收时间", r.receivedAt],
        [
          "验收结果",
          r.intact ? (
            <span key="ok" className="text-emerald-700">货物完好</span>
          ) : (
            <span key="warn" className="text-amber-700">存在差异 / 破损</span>
          ),
        ],
        [
          "实收数量",
          <span key="recv" className="flex flex-col gap-0.5">
            {r.lines.map((l) => {
              const g = nameOf(l.code);
              const sent = s.lines.find((x) => x.code === l.code)?.quantity ?? 0;
              const short = l.quantity < sent;
              return (
                <span key={l.code} className={cn("text-xs", short && "text-amber-700")}>
                  {g?.name ?? l.code}：{l.quantity.toLocaleString()} {g?.unit ?? ""}
                  {short && `（发 ${sent.toLocaleString()}，少 ${(sent - l.quantity).toLocaleString()}）`}
                </span>
              );
            })}
          </span>,
        ],
        ...(r.note ? ([["收货备注", r.note]] as Row[]) : []),
        ...(r.attachments?.length
          ? ([["收货附件", <AttachmentGallery key="att" items={r.attachments} />]] as Row[])
          : []),
      ]
    : [];
  return (
    <DocCard
      title={`发货单（第 ${s.seq} 批）`}
      no={s.no}
      state={signed ? "已签收" : "运输中"}
      stateTone={signed ? "good" : "warn"}
    >
      <ShipmentOrderInfo order={o} />
      <InfoGrid
        cols={2}
        rows={[
          ["发货日期", s.shippedAt],
          ["发货方式", s.mode],
          ["运费类型", shipmentFreightLabel(s, o)],
          [isPickup ? "提货仓库" : "物流公司 / 车辆", s.company],
          [isPickup ? "提货单号" : "物流单号", <span key="no" className="font-mono">{s.logisticsNo}</span>],
          ["发货联系人", s.contact ? `${s.contact}${s.phone ? ` · ${s.phone}` : ""}` : "—"],
          [isPickup ? "提货方" : "收货地址", isPickup ? o.buyer : o.address],
          ["备注", s.note ?? "—"],
        ]}
      />
      <div className="flex flex-col gap-2">
        <h4 className="text-xs font-medium text-muted-foreground">本批商品明细</h4>
        <ShipmentLinesTable
          rows={s.lines.flatMap((l) => {
            const g = nameOf(l.code);
            return g ? [{ line: g, shipped: l.quantity }] : [];
          })}
        />
      </div>
      {receiptRows.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-border pt-3">
          <h4 className="text-xs font-medium text-muted-foreground">买方签收</h4>
          <InfoGrid cols={2} rows={receiptRows} />
        </div>
      )}
    </DocCard>
  );
}

function ShipmentTab({ o, role, actionDefs, onAction }: { o: SaleOrder; role: OrderRole } & Acts) {
  const legacyNo = o.logistics ?? o.pickupNo;
  const [openNo, setOpenNo] = useState<string | null>(null);
  const received = o.status !== "shipped" && o.status !== "toShip";
  const lines = orderLines(o);
  const headActs = pickActions(actionDefs, TAB_ACTIONS.发货);
  const rowActs = pickActions(actionDefs, TAB_ACTIONS.发货行);
  const shipments = o.shipments ?? [];
  const allDone = shipments.length ? fullyShipped(o) : Boolean(legacyNo);
  const pendingLines = lines.filter((l) => shippedQty(o, l.code) < l.quantity);
  const signedOf = (s: Shipment) => received || s.state === "已签收";
  const opened = openNo ? shipments.find((s) => s.no === openNo) : undefined;
  /** 发货入口常驻：有可用的发货操作时可点，货物全部发出后置灰 */
  const shipAct = headActs.find((a) => a.id === "ship");
  const otherHeadActs = headActs.filter((a) => a.id !== "ship");
  const shipper = role === "seller" || role === "provider";
  const shipDisabledHint = allDone
    ? "货物已全部发出"
    : o.status === "toShip"
      ? undefined
      : "当前环节暂不可发货";

  const stateSummary = !legacyNo && !shipments.length
    ? "未发货"
    : allDone
      ? received
        ? "已全部签收"
        : "已全部发出"
      : "部分发货";

  if (opened) {
    const signed = signedOf(opened);
    return (
      <div className="flex flex-col gap-4">
        <DocPageBar
          title={`发货单（第 ${opened.seq} 批）`}
          subtitle={<Mono>{opened.no}</Mono>}
          onBack={() => setOpenNo(null)}
        >
          {!signed && <ActionButtons actions={rowActs} onAction={onAction} />}
        </DocPageBar>
        <ShipmentDetail o={o} s={opened} signed={signed} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <TabHeader
        title="发货单"
        summary={
          <>
            <StateTag tone={stateSummary === "未发货" ? "muted" : stateSummary === "已全部签收" ? "good" : "warn"}>
              {stateSummary}
            </StateTag>
            {shipments.length > 0 && <span>共 {shipments.length} 批</span>}
            {shipments.length > 0 && !allDone && (
              <span className="text-amber-700">
                待发货：
                {pendingLines
                  .map((l) => `${l.name} ${(l.quantity - shippedQty(o, l.code)).toLocaleString()} ${l.unit}`)
                  .join("，")}
              </span>
            )}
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
              disabled={!shipAct || allDone}
              title={shipAct && !allDone ? undefined : shipDisabledHint}
              onClick={() => shipAct && onAction(shipAct)}
            >
              <Truck data-icon="inline-start" />
              {allDone ? "已全部发出" : shipAct?.label ?? "发货"}
            </Button>
          )}
        </span>
      </TabHeader>

      {shipments.length === 0 && !legacyNo ? (
        <EmptyState
          text={
            o.status === "toShip"
              ? headActs.some((a) => a.id === "ship")
                ? "待发货，可点击上方按钮发货"
                : "待商家发货"
              : "尚未发货"
          }
        />
      ) : shipments.length === 0 ? (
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
              ["发货时间", stampOf(o, "发货") ?? "—"],
              ["签收时间", stampOf(o, "收货") ?? "—"],
              ["物流公司 / 车辆", o.shipCompany ?? "—"],
              [o.pickupNo ? "提货单号" : "物流单号", <span key="no" className="font-mono">{legacyNo}</span>],
            ]}
          />
          <div className="flex flex-col gap-2">
            <h4 className="text-xs font-medium text-muted-foreground">商品明细</h4>
            <ShipmentLinesTable rows={lines.map((l) => ({ line: l }))} />
          </div>
          {rowActs.length > 0 && !received && (
            <ActionButtons actions={rowActs} onAction={onAction} className="justify-start" />
          )}
        </DocCard>
      ) : (
        <DetailTable<Shipment>
          rows={[...shipments].reverse()}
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
              label: "发货日期",
              render: (s) => <span className="text-xs">{s.shippedAt}</span>,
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
              label: "发货明细",
              render: (s) => (
                <span className="flex flex-col text-xs">
                  {s.lines.map((l) => {
                    const g = lines.find((x) => x.code === l.code);
                    return (
                      <span key={l.code}>
                        {g?.name ?? l.code} {l.quantity.toLocaleString()} {g?.unit ?? ""}
                      </span>
                    );
                  })}
                </span>
              ),
            },
            {
              key: "state",
              label: "状态",
              render: (s) => (
                <StateTag tone={signedOf(s) ? "good" : "warn"}>{signedOf(s) ? "已签收" : "运输中"}</StateTag>
              ),
            },
            {
              key: "ops",
              label: "操作",
              align: "right",
              render: (s) =>
                !signedOf(s) && rowActs.length ? (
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

/* ---------- 支付 / 发票 ---------- */

function PaymentSection({ o, actionDefs, onAction }: { o: SaleOrder } & Acts) {
  const payments = o.payments ?? [];
  const paid = isPaid(o);
  const receivable = o.statementAmount ?? saleAmount(o);
  const received = payments.filter((p) => p.state === "已到账").reduce((s, p) => s + p.amount, 0);
  const paidAt = stampOf(o, "支付") ?? stampOf(o, "付款") ?? stampOf(o, "收款");
  const acts = pickActions(actionDefs, TAB_ACTIONS.支付);

  return (
    <section className="flex flex-col gap-3">
      <TabHeader
        title="支付信息"
        summary={
          paid ? (
            <StateTag tone="good">已收款</StateTag>
          ) : o.status === "unpaid" ? (
            <StateTag tone="warn">待付款</StateTag>
          ) : (
            <StateTag tone="muted">未到付款环节</StateTag>
          )
        }
      >
        <ActionButtons actions={acts} onAction={onAction} />
      </TabHeader>
      <InfoPanel
        items={[
          { label: "支付方式", value: o.payMethod },
          { label: "履约方式", value: o.payTerm },
          { label: "应付金额", value: <span className="font-medium tabular-nums">{fmtMoney(receivable)}</span> },
          {
            label: "已收金额",
            value: (
              <span className={cn("font-medium tabular-nums", paid ? "text-emerald-700" : "text-amber-700")}>
                {fmtMoney(payments.length ? received : paid ? receivable : 0)}
              </span>
            ),
          },
          { label: "付款时间", value: paidAt ?? payments[payments.length - 1]?.at ?? "—" },
          { label: "付款方", value: o.buyer },
          { label: "收款方", value: o.provider ?? o.seller },
        ]}
      />
      {payments.length > 0 ? (
        <DetailTable
          rows={[...payments].reverse()}
          rowKey={(p) => p.no}
          columns={[
            {
              key: "no",
              label: "支付单号",
              render: (p) => (
                <span className="flex min-w-0 flex-col">
                  <Mono>{p.no}</Mono>
                  {p.statementNo && (
                    <span className="truncate text-[11px] text-muted-foreground">对账单 {p.statementNo}</span>
                  )}
                </span>
              ),
            },
            {
              key: "amount",
              label: "金额",
              align: "right",
              render: (p) => <span className="font-medium tabular-nums">{fmtMoney(p.amount)}</span>,
            },
            { key: "method", label: "支付方式", render: (p) => <span className="text-xs">{p.method}</span> },
            {
              key: "ref",
              label: "流水 / 凭证号",
              render: (p) => <Mono className="text-muted-foreground">{p.ref ?? "—"}</Mono>,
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
              key: "at",
              label: "支付时间",
              render: (p) => <span className="text-xs tabular-nums text-muted-foreground">{p.at}</span>,
            },
            {
              key: "state",
              label: "状态",
              render: (p) => <StateTag tone={p.state === "已到账" ? "good" : "warn"}>{p.state}</StateTag>,
            },
          ]}
        />
      ) : (
        <p className="rounded border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
          {paid
            ? "该订单付款发生在支付记录功能上线前，未留存流水明细。"
            : "买方付款或商家确认收款后，支付流水将显示在这里。"}
        </p>
      )}
    </section>
  );
}

function InvoiceSection({ o, actionDefs, onAction }: { o: SaleOrder } & Acts) {
  const issued = o.invoice === "已开票";
  const acts = pickActions(actionDefs, TAB_ACTIONS.发票);
  return (
    <section className="flex flex-col gap-3">
      <TabHeader
        title="发票信息"
        summary={
          o.invoice === "不开票" ? (
            <StateTag tone="muted">买方选择不开票</StateTag>
          ) : issued ? (
            <StateTag tone="good">已开票</StateTag>
          ) : (
            <StateTag tone="warn">待开票</StateTag>
          )
        }
      >
        <ActionButtons actions={acts} onAction={onAction} />
      </TabHeader>
      {o.invoice === "不开票" ? (
        <EmptyState text="买方选择不开票" />
      ) : !issued ? (
        <EmptyState
          text={
            o.status === "done"
              ? acts.length
                ? "订单已完成，可点击上方按钮开票"
                : "订单已完成，待商家开票"
              : "订单完成后可开票"
          }
        />
      ) : (
        <DocCard title="增值税发票" no={o.invoiceNo ?? `FP${o.id.slice(2)}`} state="已开票" stateTone="good">
          <InfoGrid
            cols={2}
            rows={[
              ["开票时间", stampOf(o, "发票") ?? "—"],
              ["开票金额", <span key="amt" className="font-medium">{fmtMoney(o.statementAmount ?? saleAmount(o))}</span>],
              ["税率", taxRatesOf(o).map(taxLabel).join(" / ")],
              ["税额", goodsTax(o) > 0 ? fmtMoney(goodsTax(o)) : "—"],
              ["发票抬头", o.buyer],
              ["销售方", o.seller],
            ]}
          />
          <div>
            <Button variant="outline" size="sm">
              下载电子发票
            </Button>
          </div>
        </DocCard>
      )}
    </section>
  );
}

function PaymentInvoiceTab(props: { o: SaleOrder } & Acts) {
  return (
    <div className="flex flex-col gap-6">
      <PaymentSection {...props} />
      <div className="border-t border-border" />
      <InvoiceSection {...props} />
    </div>
  );
}

/* ---------- 右侧进度摘要 ---------- */

function ProgressCard({ o }: { o: SaleOrder }) {
  const statements = o.statements ?? [];
  const confirmed = statements.filter((s) => s.state === "已确认").length;
  const shipNo = o.logistics ?? o.pickupNo;
  const steps: { label: string; value: string; done: boolean }[] = [
    {
      label: "合同",
      value: o.contractNo
        ? `${o.contractNo}${o.contractState ? ` · ${o.contractState}` : ""}`
        : o.status === "negotiating"
          ? "议价中"
          : "未发起",
      done: Boolean(o.contractNo) && o.contractState !== "待签署",
    },
    {
      label: "对账",
      value:
        statements.length > 0 ? `${confirmed}/${statements.length} 期已确认` : (o.reconcile ?? "未开始"),
      done: o.reconcile === "已对账" || o.reconcile === "免对账",
    },
    {
      label: "发货",
      value: shipNo ? (o.status === "shipped" ? "运输中" : "已签收") : "未发货",
      done: Boolean(shipNo) && o.status !== "shipped",
    },
    {
      label: "支付",
      value: isPaid(o) ? `已收款 · ${o.payMethod}` : o.status === "unpaid" ? "待付款" : "未开始",
      done: isPaid(o),
    },
    {
      label: "发票",
      value: o.invoice ?? "待开票",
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

export type SaleDetailTab = Tab;

export function SaleDetailPage({
  order: o,
  role,
  onBack,
  onChange,
  initialTab = "订单商品",
  actions,
  actionDefs,
  onAction,
  readOnly = false,
  banner,
}: {
  order: SaleOrder;
  role: OrderRole;
  onBack: () => void;
  onChange: AfterSaleChange<SaleOrder>;
  /** 从列表操作直达某个页签（如「处理售后」直达售后管理） */
  initialTab?: Tab;
  /** 页头操作区：发起 / 确认合同、对账、发货、支付、收款等，与列表操作一致 */
  actions?: React.ReactNode;
  /** 列表操作定义：各页签据此渲染本环节可执行的操作，点击后走与列表相同的页面 / 弹窗 */
  actionDefs?: ActionDef<SaleOrder>[];
  onAction?: (a: ActionDef<SaleOrder>) => void;
  /** 只读查看（运营工作台）：隐藏议价 / 售后等业务操作 */
  readOnly?: boolean;
  /** 页头下方的附加区块（如运营预警说明） */
  banner?: React.ReactNode;
}) {
  const [tab, setTab] = useState<Tab>(
    initialTab === "订单商品" && o.status === "negotiating" ? "议价记录" : initialTab,
  );
  const ready: Record<Tab, boolean> = {
    订单商品: true,
    议价记录: Boolean(o.bargains?.length) || canBargain(o),
    订单合同: Boolean(o.contractNo),
    对账单: Boolean(o.statements?.length || o.statementAmount || o.reconcile),
    发货单: Boolean(o.logistics || o.pickupNo || o.shipments?.length),
    "支付/发票": Boolean(o.payments?.length) || o.invoice === "已开票",
    售后管理: Boolean(o.afterSale),
    业务日记: true,
  };
  /** 页签上的待办标记：本环节存在当前角色可执行的操作 */
  const todo: Partial<Record<Tab, boolean>> = {
    议价记录: pickActions(actionDefs, ["bargain"]).length > 0,
    订单合同: pickActions(actionDefs, TAB_ACTIONS.合同).length > 0,
    对账单: pickActions(actionDefs, [...TAB_ACTIONS.对账, ...TAB_ACTIONS.对账行]).length > 0,
    发货单: pickActions(actionDefs, [...TAB_ACTIONS.发货, ...TAB_ACTIONS.发货行]).length > 0,
    "支付/发票": pickActions(actionDefs, [...TAB_ACTIONS.支付, ...TAB_ACTIONS.发票]).length > 0,
    售后管理: (actionDefs ?? []).some((a) => a.group === "售后"),
  };
  const acts: Acts = { actionDefs, onAction };

  return (
    <OrderReadOnlyProvider value={readOnly}>
    <div className="flex flex-col gap-4">
      <PageBar
        title="订单详情"
        order={o}
        onBack={onBack}
        extra={
          <span className="flex items-center gap-4">
            <span className="flex items-center gap-3 text-xs text-muted-foreground">
              {o.closed && <Tag className="bg-muted text-muted-foreground ring-border">已结束</Tag>}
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
          <div role="tablist" aria-label="订单详情" className="flex gap-1 overflow-x-auto border-b border-border px-3">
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
                  t !== "订单商品" &&
                  t !== "业务日记" && (
                    <span className="size-1.5 rounded-full bg-emerald-500" aria-label="已生成" />
                  )
                )}
              </button>
            ))}
          </div>
          <div role="tabpanel" className="min-h-[320px] p-5">
            {tab === "订单商品" && <GoodsTab o={o} role={role} />}
            {tab === "议价记录" && <BargainTab o={o} role={role} onChange={onChange} />}
            {tab === "订单合同" && <ContractTab o={o} {...acts} />}
            {tab === "对账单" && <StatementTab o={o} {...acts} />}
            {tab === "发货单" && <ShipmentTab o={o} role={role} {...acts} />}
            {tab === "支付/发票" && <PaymentInvoiceTab o={o} {...acts} />}
            {tab === "售后管理" && <AfterSalesTab order={o} role={role} onChange={onChange} />}
            {tab === "业务日记" && <Timeline items={o.timeline} />}
          </div>
        </section>
        <div className="flex flex-col gap-4">
          <Card title="金额">
            <dl className="flex flex-col gap-2 text-sm">
              <div className="flex items-baseline justify-between">
                <dt className="text-xs text-muted-foreground">订单金额</dt>
                <dd className="text-lg font-semibold tabular-nums">{fmtMoney(saleAmount(o))}</dd>
              </div>
              <div className="flex items-baseline justify-between text-muted-foreground">
                <dt className="text-xs">税率</dt>
                <dd className="text-xs">{taxRatesOf(o).map(taxLabel).join(" / ")}</dd>
              </div>
              {goodsTax(o) > 0 && (
                <div className="flex items-baseline justify-between text-muted-foreground">
                  <dt className="text-xs">其中税额</dt>
                  <dd className="text-xs tabular-nums">{fmtMoney(goodsTax(o))}</dd>
                </div>
              )}
              <div className="flex items-baseline justify-between text-muted-foreground">
                <dt className="text-xs">运费</dt>
                <dd className="text-xs tabular-nums">{o.freight ? fmtMoney(o.freight) : "免运费"}</dd>
              </div>
              {role === "provider" && (
                <>
                  <div className="flex items-baseline justify-between border-t border-border pt-2">
                    <dt className="text-xs text-muted-foreground">
                      买方应收 · {providerSettleView(o).buyer.label}
                    </dt>
                    <dd className="tabular-nums">{fmtMoney(buyerDueAmount(o))}</dd>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <dt className="text-xs text-muted-foreground">
                      商家应付 · {providerSettleView(o).seller.label}
                    </dt>
                    <dd className="tabular-nums">{fmtMoney(sellerPayable(o))}</dd>
                  </div>
                  {o.sellerSettle && (
                    <div className="flex items-baseline justify-between text-muted-foreground">
                      <dt className="text-xs">结算单</dt>
                      <dd className="text-xs font-mono">{o.sellerSettle.no}</dd>
                    </div>
                  )}
                  <div className="flex items-baseline justify-between border-t border-border pt-2 text-emerald-700">
                    <dt className="text-xs">
                      {isServiceFeeOrder(o)
                        ? `服务收益（服务费 ${o.serviceFeeRate ?? 0}%）`
                        : "服务收益（留存服务费）"}
                    </dt>
                    <dd className="font-medium tabular-nums">{fmtMoney(providerGain(o))}</dd>
                  </div>
                </>
              )}
            </dl>
          </Card>
          <ProgressCard o={o} />
        </div>
      </div>
    </div>
    </OrderReadOnlyProvider>
  );
}
