"use client";

import { fmtMoney, type OrderLine, type RentOrder, type SaleOrder } from "@/lib/orders-data";

/** 发货单抬头：订单与交易双方信息，随单据一并打印 / 下载 */
export function ShipmentOrderInfo({ order: o }: { order: SaleOrder | RentOrder }) {
  const isRent = o.kind === "rent";
  const cells: [string, React.ReactNode][] = [
    ["订单编号", <span key="id" className="font-mono">{o.id}</span>],
    ["订单类型", isRent ? "租赁订单" : "销售订单"],
    [isRent ? "出租方" : "出售方", o.seller],
    [isRent ? "承租方" : "购买方", o.buyer],
    ["履约方式", o.payTerm],
    ["合同编号", o.contractNo ? <span key="c" className="font-mono">{o.contractNo}</span> : "—"],
    ["下单时间", o.createdAt],
    ["收货地址", o.address],
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 rounded border border-border bg-muted/30 px-3 py-2 text-xs sm:grid-cols-4">
      {cells.map(([k, v]) => (
        <div key={k} className="flex min-w-0 flex-col">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="truncate">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export type ShipmentLineRow = {
  line: OrderLine;
  /** 本批发货数量；缺省按订单数量 */
  shipped?: number;
};

/** 发货单商品明细表：规格、编码、本批数量、单价、金额 */
export function ShipmentLinesTable({
  rows,
  priceLabel = "单价",
}: {
  rows: ShipmentLineRow[];
  priceLabel?: string;
}) {
  const total = rows.reduce((s, r) => s + (r.shipped ?? r.line.quantity) * r.line.unitPrice, 0);
  const qty = rows.reduce((s, r) => s + (r.shipped ?? r.line.quantity), 0);
  return (
    <div className="overflow-x-auto rounded border border-border">
      <table className="w-full min-w-[520px] text-xs">
        <thead className="bg-muted/40 text-muted-foreground">
          <tr>
            <th scope="col" className="px-3 py-2 text-left font-medium">商品 / 规格</th>
            <th scope="col" className="px-3 py-2 text-left font-medium">编码</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">本批数量</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">{priceLabel}</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">金额</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ line: l, shipped }) => {
            const n = shipped ?? l.quantity;
            return (
              <tr key={l.code} className="border-t border-border">
                <td className="px-3 py-2">
                  <span className="flex flex-col">
                    <span>{l.name}</span>
                    {l.spec && <span className="text-muted-foreground">{l.spec}</span>}
                  </span>
                </td>
                <td className="px-3 py-2 font-mono text-muted-foreground">{l.code}</td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {n.toLocaleString()} {l.unit}
                  {shipped !== undefined && shipped !== l.quantity && (
                    <span className="block text-muted-foreground">订购 {l.quantity.toLocaleString()}</span>
                  )}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{fmtMoney(l.unitPrice)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{fmtMoney(n * l.unitPrice)}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="border-t border-border bg-muted/20 font-medium">
            <td className="px-3 py-2" colSpan={2}>合计 {rows.length} 项</td>
            <td className="px-3 py-2 text-right tabular-nums">{qty.toLocaleString()}</td>
            <td className="px-3 py-2" />
            <td className="px-3 py-2 text-right tabular-nums">{fmtMoney(total)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
