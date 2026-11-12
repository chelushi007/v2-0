"use client";

import { type OrderLine, type RentOrder, type SaleOrder } from "@/lib/orders-data";
import { DocLinesTable, goodsSummary, linesOfOrder } from "@/components/order-goods-table";

/** 发货单抬头：订单与交易双方信息，随单据一并打印 / 下载 */
export function ShipmentOrderInfo({ order: o }: { order: SaleOrder | RentOrder }) {
  const isRent = o.kind === "rent";
  const cells: [string, React.ReactNode][] = [
    ["订单编号", <span key="id" className="font-mono">{o.id}</span>],
    ["订单类型", isRent ? "租赁订单" : "销售订单"],
    ["商品明细", goodsSummary(linesOfOrder(o))],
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

/** 发货单商品明细表：商品 → 规格两级，本批数量与订购数量分列展示 */
export function ShipmentLinesTable({
  rows,
  priceLabel = "单价",
}: {
  rows: ShipmentLineRow[];
  priceLabel?: string;
}) {
  const partial = rows.some((r) => r.shipped !== undefined && r.shipped !== r.line.quantity);
  return (
    <DocLinesTable
      rows={rows.map((r) => ({ line: r.line, qty: r.shipped }))}
      qtyLabel="本批数量"
      priceLabel={priceLabel}
      showOrdered={partial}
    />
  );
}
