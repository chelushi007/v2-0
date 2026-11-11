"use client";

import { cn } from "@/lib/utils";
import { Tag } from "@/components/goods-list";
import { InfoGrid } from "@/components/sale-page-shared";
import type { Bargain } from "@/lib/orders-data";

const bargainTone: Record<Bargain["action"], string> = {
  出价: "bg-violet-50 text-violet-700 ring-violet-200",
  还价: "bg-sky-50 text-sky-700 ring-sky-200",
  接受: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  拒绝: "bg-red-50 text-red-700 ring-red-200",
};

/**
 * 议价记录：销售 / 租赁订单详情共用。
 * 上半部分为议价摘要（挂牌价、成交 / 最新出价、轮次、状态），下半部分为时间线。
 */
export function BargainHistory({
  list,
  listPrice,
  bidPrice,
  negotiating,
  fmt,
  buyerLabel = "买方",
  handlerLabel = "商家",
  emptyText,
}: {
  list: Bargain[];
  /** 挂牌单价（上架单价格） */
  listPrice: number;
  /** 买/租方最新出价 */
  bidPrice?: number;
  /** 订单是否处于议价中 */
  negotiating: boolean;
  /** 单价格式化（含单位，如 ¥ 4,600 / 吨 或 ¥ 11.5 / 吨 / 天） */
  fmt: (price: number) => string;
  buyerLabel?: string;
  /** 议价处理方：自营为商家，委托业务为服务商 */
  handlerLabel?: string;
  emptyText?: string;
}) {
  if (list.length === 0)
    return (
      <div className="flex h-32 items-center justify-center rounded-md border border-dashed border-border text-sm text-muted-foreground">
        {emptyText ?? (negotiating ? `${buyerLabel}尚未出价` : "该订单按挂牌价成交，无议价记录")}
      </div>
    );
  const latest = list[list.length - 1];
  const settled = list.find((b) => b.action === "接受");
  const rejected = list.find((b) => b.action === "拒绝");
  const rounds = list.filter((b) => b.action === "出价" || b.action === "还价").length;

  return (
    <div className="flex flex-col gap-4">
      <InfoGrid
        cols={2}
        rows={[
          ["挂牌单价（含税）", fmt(listPrice)],
          [
            settled ? "成交单价（含税）" : rejected ? "被拒单价" : `${buyerLabel}最新出价`,
            <span
              key="p"
              className={cn(
                "font-medium",
                settled ? "text-emerald-700" : rejected ? "text-red-700" : "text-violet-700",
              )}
            >
              {fmt(settled?.price ?? rejected?.price ?? bidPrice ?? latest.price)}
            </span>,
          ],
          ["议价轮次", `${rounds} 轮`],
          [
            "议价状态",
            settled
              ? `已成交 · ${settled.at}`
              : rejected
                ? `已拒绝 · ${rejected.at}`
                : latest.by === "买/租方"
                  ? `待${handlerLabel}处理`
                  : `待${buyerLabel}回应`,
          ],
        ]}
      />
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium">议价过程</h3>
          <span className="text-xs text-muted-foreground">共 {list.length} 条记录</span>
        </div>
        <ol className="flex flex-col">
          {list.map((b, i) => {
            const prev = list[i - 1];
            const diff = prev ? b.price - prev.price : 0;
            return (
              <li key={`${b.at}-${i}`} className="relative flex gap-3 pb-4 last:pb-0">
                <span className="flex flex-col items-center">
                  <span
                    aria-hidden
                    className={cn(
                      "mt-1.5 size-2 shrink-0 rounded-full",
                      b.action === "接受"
                        ? "bg-emerald-500"
                        : b.action === "拒绝"
                          ? "bg-red-500"
                          : b.by === "买/租方"
                            ? "bg-violet-500"
                            : "bg-sky-500",
                    )}
                  />
                  {i < list.length - 1 && <span aria-hidden className="mt-1 w-px flex-1 bg-border" />}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-medium">{b.by}</span>
                    <Tag className={bargainTone[b.action]}>{b.action}</Tag>
                    {(b.code || b.target) && (
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                        {b.code ? `规格 ${b.code}` : "整单"}
                        {b.target ? ` · ${b.target}` : ""}
                      </span>
                    )}
                    <span className="tabular-nums">
                      {b.target === "押金" ? `¥ ${b.price.toLocaleString("zh-CN", { maximumFractionDigits: 3 })}` : fmt(b.price)}
                    </span>
                    {prev && diff !== 0 && prev.code === b.code && prev.target === b.target && (
                      <span
                        className={cn(
                          "text-xs tabular-nums",
                          diff > 0 ? "text-red-600" : "text-emerald-700",
                        )}
                      >
                        {diff > 0 ? "+" : ""}
                        {diff.toLocaleString("zh-CN", { maximumFractionDigits: 3 })}
                      </span>
                    )}
                    <span className="ml-auto text-xs tabular-nums text-muted-foreground">{b.at}</span>
                  </div>
                  {b.note && <p className="text-xs leading-relaxed text-muted-foreground">{b.note}</p>}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
