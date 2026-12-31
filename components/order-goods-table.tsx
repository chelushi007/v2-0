"use client";

import { cn } from "@/lib/utils";
import {
  fmtMoney,
  lineTerm,
  orderLines,
  rentOrderLines,
  taxLabel,
  type OrderLine,
  type RentOrder,
  type SaleOrder,
} from "@/lib/orders-data";

type AnyOrder = SaleOrder | RentOrder;

/** 同一商品下的多个规格行 */
export type GoodsGroup = { name: string; lines: OrderLine[] };

/** 按商品名称归并明细行（保持首次出现顺序），一个商品可包含多个规格 */
export function groupOrderLines<T extends { name: string }>(lines: T[]): { name: string; lines: T[] }[] {
  const groups: { name: string; lines: T[] }[] = [];
  for (const l of lines) {
    const g = groups.find((x) => x.name === l.name);
    if (g) g.lines.push(l);
    else groups.push({ name: l.name, lines: [l] });
  }
  return groups;
}

export function linesOfOrder(o: AnyOrder): OrderLine[] {
  return o.kind === "rent" ? rentOrderLines(o) : orderLines(o);
}

/** 商品 / 规格数量摘要，如「2 个商品 · 3 个规格」 */
export function goodsSummary(lines: { name: string }[]) {
  const goods = groupOrderLines(lines).length;
  return `${goods} 个商品 · ${lines.length} 个规格`;
}

const fmtRate = (n: number) => `¥ ${n.toLocaleString("zh-CN", { maximumFractionDigits: 3 })}`;

const th = "px-3 py-2 font-medium whitespace-nowrap";
const td = "px-3 py-2 align-top";

/**
 * 订单商品明细表（商品 → 规格两级）：销售 / 租赁订单详情共用。
 * 商品名称按规格行合并单元格展示，每个规格一行，列全部拆开（不在单元格内叠加副信息）。
 */
export function OrderGoodsTable({
  order: o,
  showMarket = true,
}: {
  order: AnyOrder;
  /** 是否展示上架时登记的市场参考价 */
  showMarket?: boolean;
}) {
  const isRent = o.kind === "rent";
  const lines = linesOfOrder(o);
  const groups = groupOrderLines(lines);
  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <table className={cn("w-full text-sm", isRent ? "min-w-[1040px]" : "min-w-[720px]")}>
        <thead className="bg-muted/40 text-xs text-muted-foreground">
          <tr>
            <th scope="col" className={cn(th, "text-left")}>商品名称</th>
            <th scope="col" className={cn(th, "text-left")}>规格</th>
            <th scope="col" className={cn(th, "text-left")}>规格编码</th>
            <th scope="col" className={cn(th, "text-right")}>数量</th>
            <th scope="col" className={cn(th, "text-left")}>单位</th>
            <th scope="col" className={cn(th, "text-right")}>{isRent ? "日租金（含税）" : "销售单价（含税）"}</th>
            {showMarket && (
              <th scope="col" className={cn(th, "text-right")}>{isRent ? "市场参考日租金" : "市场参考价"}</th>
            )}
            <th scope="col" className={cn(th, "text-right")}>税率</th>
            {isRent && <th scope="col" className={cn(th, "text-right")}>押金单价</th>}
            {isRent && <th scope="col" className={cn(th, "text-left")}>租期开始</th>}
            {isRent && <th scope="col" className={cn(th, "text-left")}>租期结束</th>}
            {isRent && <th scope="col" className={cn(th, "text-right")}>租期天数</th>}
            <th scope="col" className={cn(th, "text-right")}>{isRent ? "租金小计" : "小计"}</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((g) =>
            g.lines.map((l, i) => {
              const short = !isRent && l.minOrder !== undefined && l.quantity < l.minOrder;
              const market = isRent ? l.marketRent : l.marketPrice;
              const deposit = l.deposit ?? (isRent ? (o as RentOrder).deposit : 0);
              const term = isRent ? lineTerm(o as RentOrder, l) : undefined;
              return (
                <tr key={l.code} className="border-t border-border">
                  {i === 0 && (
                    <td rowSpan={g.lines.length} className={cn(td, "font-medium")}>
                      <span className="flex flex-col">
                        <span>{g.name}</span>
                        {g.lines.length > 1 && (
                          <span className="text-[11px] font-normal text-muted-foreground">{g.lines.length} 个规格</span>
                        )}
                      </span>
                    </td>
                  )}
                  <td className={td}>{l.spec || "—"}</td>
                  <td className={cn(td, "font-mono text-xs text-muted-foreground")}>{l.code}</td>
                  <td
                    className={cn(td, "text-right tabular-nums", short && "text-red-600")}
                    title={
                      l.minOrder !== undefined
                        ? `起订 ${l.minOrder.toLocaleString()} ${l.unit}${short ? "，未达起订量" : ""}`
                        : undefined
                    }
                  >
                    {l.quantity.toLocaleString()}
                  </td>
                  <td className={cn(td, "text-xs text-muted-foreground")}>{l.unit}</td>
                  <td className={cn(td, "text-right tabular-nums")}>
                    {isRent ? `${fmtRate(l.unitPrice)} / ${l.unit} / 天` : `${fmtMoney(l.unitPrice)} / ${l.unit}`}
                  </td>
                  {showMarket && (
                    <td className={cn(td, "text-right text-xs tabular-nums text-muted-foreground")}>
                      {market !== undefined ? (isRent ? fmtRate(market) : fmtMoney(market)) : "—"}
                    </td>
                  )}
                  <td className={cn(td, "text-right text-xs text-muted-foreground")}>{taxLabel(l.taxRate)}</td>
                  {isRent && (
                    <td className={cn(td, "text-right tabular-nums")}>
                      {fmtRate(deposit)} / {l.unit}
                    </td>
                  )}
                  {term && (
                    <>
                      <td className={cn(td, "whitespace-nowrap tabular-nums")}>{term.start}</td>
                      <td className={cn(td, "whitespace-nowrap tabular-nums")}>{term.end}</td>
                      <td className={cn(td, "text-right tabular-nums")}>{term.days} 天</td>
                    </>
                  )}
                  <td className={cn(td, "text-right font-medium tabular-nums")}>
                    {fmtMoney(l.unitPrice * l.quantity * (term?.days ?? 1))}
                  </td>
                </tr>
              );
            }),
          )}
        </tbody>
      </table>
    </div>
  );
}

export type DocLineRow = {
  line: OrderLine;
  /** 本单据涉及数量；缺省按订单数量 */
  qty?: number;
};

/**
 * 单据（合同 / 发货单 / 对账单 / 结算单）中的商品明细：商品 → 规格两级，
 * 可自定义数量列名与单价列名，金额 = 数量 × 单价（× 可选系数，如租期天数）。
 */
export function DocLinesTable({
  rows,
  qtyLabel = "数量",
  priceLabel = "单价",
  factor = 1,
  showOrdered = false,
}: {
  rows: DocLineRow[];
  qtyLabel?: string;
  priceLabel?: string;
  /** 金额系数（租赁按租期天数） */
  factor?: number;
  /** 本单据数量与订购数量不一致时，是否附带展示订购数量列 */
  showOrdered?: boolean;
}) {
  const groups = groupOrderLines(rows.map((r) => ({ ...r, name: r.line.name })));
  const qtyOf = (r: DocLineRow) => r.qty ?? r.line.quantity;
  const total = rows.reduce((s, r) => s + qtyOf(r) * r.line.unitPrice * factor, 0);
  const qty = rows.reduce((s, r) => s + qtyOf(r), 0);
  return (
    <div className="overflow-x-auto rounded border border-border">
      <table className="w-full min-w-[600px] text-xs">
        <thead className="bg-muted/40 text-muted-foreground">
          <tr>
            <th scope="col" className={cn(th, "text-left")}>商品名称</th>
            <th scope="col" className={cn(th, "text-left")}>规格</th>
            <th scope="col" className={cn(th, "text-left")}>规格编码</th>
            <th scope="col" className={cn(th, "text-right")}>{qtyLabel}</th>
            {showOrdered && <th scope="col" className={cn(th, "text-right")}>订购数量</th>}
            <th scope="col" className={cn(th, "text-right")}>{priceLabel}</th>
            <th scope="col" className={cn(th, "text-right")}>金额</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((g) =>
            g.lines.map((r, i) => {
              const l = r.line;
              const n = qtyOf(r);
              return (
                <tr key={l.code} className="border-t border-border">
                  {i === 0 && (
                    <td rowSpan={g.lines.length} className={cn(td, "font-medium")}>
                      {g.name}
                    </td>
                  )}
                  <td className={td}>{l.spec || "—"}</td>
                  <td className={cn(td, "font-mono text-muted-foreground")}>{l.code}</td>
                  <td className={cn(td, "text-right tabular-nums")}>{n.toLocaleString()} {l.unit}</td>
                  {showOrdered && (
                    <td className={cn(td, "text-right tabular-nums text-muted-foreground")}>
                      {l.quantity.toLocaleString()} {l.unit}
                    </td>
                  )}
                  <td className={cn(td, "text-right tabular-nums")}>{fmtRate(l.unitPrice)}</td>
                  <td className={cn(td, "text-right tabular-nums")}>{fmtMoney(n * l.unitPrice * factor)}</td>
                </tr>
              );
            }),
          )}
        </tbody>
        <tfoot>
          <tr className="border-t border-border bg-muted/20 font-medium">
            <td className="px-3 py-2" colSpan={3}>
              合计 {groups.length} 个商品 · {rows.length} 个规格
            </td>
            <td className="px-3 py-2 text-right tabular-nums">{qty.toLocaleString()}</td>
            {showOrdered && <td className="px-3 py-2" />}
            <td className="px-3 py-2" />
            <td className="px-3 py-2 text-right tabular-nums">{fmtMoney(total)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
