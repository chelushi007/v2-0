"use client";

import { ArrowLeft, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Tag } from "@/components/goods-list";
import {
  fmtMoney,
  goodsTax,
  orderLines,
  saleAmount,
  saleStatusMeta,
  taxLabel,
  taxRatesOf,
  type SaleOrder,
} from "@/lib/orders-data";

export function Card({
  title,
  extra,
  children,
}: {
  title: string;
  extra?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col rounded-md border border-border bg-card">
      <header className="flex items-center justify-between border-b border-border px-5 py-3">
        <h2 className="text-sm font-medium">{title}</h2>
        {extra}
      </header>
      <div className="flex flex-col gap-4 px-5 py-4">{children}</div>
    </section>
  );
}

/** 单选卡片（发货方式 / 支付方式 / 对账结果等） */
export function ModeOption({
  active,
  title,
  desc,
  icon: Icon,
  tone = "primary",
  onClick,
}: {
  active: boolean;
  title: string;
  desc: string;
  icon: LucideIcon;
  tone?: "primary" | "danger";
  onClick: () => void;
}) {
  const danger = tone === "danger";
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn(
        "flex flex-1 items-start gap-3 rounded-md border p-4 text-left transition-colors",
        active
          ? danger
            ? "border-red-400 bg-red-50/60"
            : "border-[#1890ff] bg-[#1890ff]/5"
          : "border-border hover:border-[#1890ff]/50",
      )}
    >
      <span
        className={cn(
          "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded",
          active
            ? danger
              ? "bg-red-500 text-white"
              : "bg-[#1890ff] text-white"
            : "bg-muted text-muted-foreground",
        )}
      >
        <Icon className="size-4" />
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-sm font-medium">{title}</span>
        <span className="text-xs leading-relaxed text-muted-foreground">
          {desc}
        </span>
      </span>
    </button>
  );
}

export function ReadonlyField({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-9 items-center rounded border border-border bg-muted/40 px-3 text-sm tabular-nums">
      {children}
    </div>
  );
}

export function InfoGrid({
  rows,
  cols = 3,
}: {
  rows: [string, React.ReactNode][];
  cols?: 2 | 3;
}) {
  return (
    <dl
      className={cn(
        "grid gap-x-6 gap-y-3 text-sm",
        cols === 3 ? "grid-cols-2 lg:grid-cols-3" : "grid-cols-2",
      )}
    >
      {rows.map(([k, v]) => (
        <div key={k} className="flex min-w-0 flex-col gap-0.5">
          <dt className="text-xs text-muted-foreground">{k}</dt>
          <dd
            className="truncate"
            title={typeof v === "string" ? v : undefined}
          >
            {v}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function PageBar({
  title,
  order: o,
  onBack,
  extra,
}: {
  title: string;
  order: SaleOrder;
  onBack: () => void;
  extra?: React.ReactNode;
}) {
  const meta = saleStatusMeta[o.status];
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft data-icon="inline-start" />
          返回销售订单
        </Button>
        <span className="h-4 w-px bg-border" aria-hidden />
        <h1 className="text-base font-semibold">{title}</h1>
        <span className="font-mono text-xs text-muted-foreground">{o.id}</span>
        <Tag className={meta.className}>{meta.label}</Tag>
      </div>
      {extra}
    </div>
  );
}

export function goodsCountOf(lines: { name: string }[]) {
  return new Set(lines.map((l) => l.name)).size;
}

/** 商品明细表：按商品 / 规格逐行列示数量、单价、税率与小计 */
export function SaleLinesTable({
  order: o,
  amountLabel = "订单金额",
}: {
  order: SaleOrder;
  amountLabel?: string;
}) {
  const amount = saleAmount(o);
  const tax = goodsTax(o);
  const lines = orderLines(o);
  const cols = "grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_0.8fr_1fr_88px_1fr]";
  return (
    <div className="overflow-hidden rounded border border-border">
      <div
        className={cn(
          "grid bg-muted/50 px-4 py-2 text-xs text-muted-foreground",
          cols,
        )}
      >
        <span>商品</span>
        <span>
          规格
          {lines.length > 1 && (
            <span className="ml-1">（{lines.length} 项）</span>
          )}
        </span>
        <span className="text-right">数量</span>
        <span className="text-right">单价</span>
        <span className="text-right">税率</span>
        <span className="text-right">小计</span>
      </div>
      <ul className="divide-y divide-border">
        {lines.map((l) => {
          const below = l.minOrder !== undefined && l.quantity < l.minOrder;
          return (
            <li
              key={l.code}
              className={cn("grid items-center px-4 py-3 text-sm", cols)}
            >
              <span className="truncate font-medium" title={l.name}>
                {l.name}
              </span>
              <span className="truncate text-muted-foreground" title={l.spec}>
                {l.spec}
              </span>
              <span
                className={cn("text-right tabular-nums", below && "text-red-600")}
                title={
                  l.minOrder !== undefined
                    ? `起订 ${l.minOrder.toLocaleString()} ${l.unit}${below ? "，未达起订量" : ""}`
                    : undefined
                }
              >
                {l.quantity.toLocaleString()} {l.unit}
              </span>
              <span className="text-right tabular-nums">
                ¥{" "}
                {l.unitPrice.toLocaleString("zh-CN", {
                  maximumFractionDigits: 2,
                })}{" "}
                / {l.unit}
              </span>
              <span className="text-right text-xs text-muted-foreground">
                {taxLabel(l.taxRate)}
              </span>
              <span className="text-right tabular-nums">
                {fmtMoney(l.unitPrice * l.quantity)}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="flex items-center justify-end gap-6 border-t border-border bg-muted/30 px-4 py-2 text-xs text-muted-foreground">
        {tax > 0 && <span>其中税额 {fmtMoney(tax)}</span>}
        <span>运费 {o.freight ? fmtMoney(o.freight) : "免运费"}</span>
        <span>
          {amountLabel}{" "}
          <span className="text-sm font-semibold text-foreground">
            {fmtMoney(amount)}
          </span>
        </span>
      </div>
    </div>
  );
}

/** 独立的「商品明细」模块（付款 / 确认收款等页面与订单信息分开展示） */
export function OrderLinesCard({
  order: o,
  amountLabel,
}: {
  order: SaleOrder;
  amountLabel?: string;
}) {
  const lines = orderLines(o);
  return (
    <Card
      title="商品明细"
      extra={
        <span className="text-xs text-muted-foreground">
          {goodsCountOf(lines)} 个商品 / {lines.length} 个规格
        </span>
      }
    >
      <SaleLinesTable order={o} amountLabel={amountLabel} />
    </Card>
  );
}

export function OrderInfoCard({
  order: o,
  amountLabel = "订单金额",
  showLines = false,
}: {
  order: SaleOrder;
  amountLabel?: string;
  /** 在订单信息内直接列出商品明细（合同类页面）；默认不展示，由页面单独的商品明细模块承载 */
  showLines?: boolean;
}) {
  const amount = saleAmount(o);
  const lines = orderLines(o);
  return (
    <Card title="订单信息">
      <InfoGrid
        rows={[
          [
            "订单号",
            <span key="id" className="font-mono">
              {o.id}
            </span>,
          ],
          ["商品", `${goodsCountOf(lines)} 个商品 / ${lines.length} 个规格`],
          ["下单时间", o.createdAt],
          ["履约方式", o.payTerm],
          ["税率", taxRatesOf(o).map(taxLabel).join(" / ")],
          ["买方（甲方）", o.buyer],
          ["卖方（乙方）", o.seller],
          ["所属店铺", o.shop],
          ["服务商", o.provider ?? "—"],
          ["支付方式", o.payMethod],
          [
            "合同编号",
            o.contractNo ? (
              <span key="ht" className="font-mono">
                {o.contractNo}
                {o.contractState && (
                  <span className="ml-1 font-sans text-xs text-muted-foreground">
                    {o.contractState}
                  </span>
                )}
              </span>
            ) : (
              "—"
            ),
          ],
          ["收货地址", o.address],
          [
            amountLabel,
            <span key="amt" className="font-semibold tabular-nums">
              {fmtMoney(amount)}
              <span className="ml-1 font-normal text-xs text-muted-foreground">
                {o.freight ? `含运费 ${fmtMoney(o.freight)}` : "免运费"}
              </span>
            </span>,
          ],
        ]}
      />
      {showLines && <SaleLinesTable order={o} amountLabel={amountLabel} />}
    </Card>
  );
}

export const INPUT_CLS =
  "h-9 rounded border border-border bg-background px-3 text-sm focus:border-[#1890ff] focus:outline-none";
export const TEXTAREA_CLS =
  "w-full resize-none rounded border border-border bg-background px-3 py-2 text-sm placeholder:text-xs placeholder:text-muted-foreground/60 focus:border-[#1890ff] focus:outline-none";
