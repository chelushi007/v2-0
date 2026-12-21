"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Tag } from "@/components/goods-list";
import { BargainHistory } from "@/components/order-bargain-history";
import { nowStamp, withEvent } from "@/components/orders-shared";
import { useOrderReadOnly } from "@/components/order-read-only";
import {
  actorOf,
  fmtMoney,
  orderLines,
  rentDays,
  rentOrderLines,
  type Bargain,
  type OrderLine,
  type OrderRole,
  type RentOrder,
  type SaleOrder,
} from "@/lib/orders-data";

type AnyOrder = RentOrder | SaleOrder;
type Target = NonNullable<Bargain["target"]>;

type LineState = "未议价" | "待处理" | "待回应" | "已成交" | "已拒绝";

const stateTone: Record<LineState, string> = {
  未议价: "bg-muted text-muted-foreground ring-border",
  待处理: "bg-violet-50 text-violet-700 ring-violet-200",
  待回应: "bg-sky-50 text-sky-700 ring-sky-200",
  已成交: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  已拒绝: "bg-red-50 text-red-700 ring-red-200",
};

const fmtNum = (n: number) =>
  n.toLocaleString("zh-CN", { maximumFractionDigits: 3 });

function linesOf(o: AnyOrder): OrderLine[] {
  return o.kind === "rent" ? rentOrderLines(o) : orderLines(o);
}

/** 某规格、某议价对象的全部议价记录；早期整单议价（无 code）视为针对第一行 */
function lineBargains(o: AnyOrder, code: string, target: Target, firstCode: string) {
  return (o.bargains ?? []).filter(
    (b) =>
      (b.code ?? firstCode) === code && (b.target ?? "单价") === target,
  );
}

function stateOf(latest?: Bargain): LineState {
  if (!latest) return "未议价";
  if (latest.action === "出价") return "待处理";
  if (latest.action === "还价") return "待回应";
  if (latest.action === "接受") return "已成交";
  return "已拒绝";
}

/** 仍在议价中的规格数（最新记录为出价 / 还价） */
export function openBargainCount(o: AnyOrder) {
  const lines = linesOf(o);
  const first = lines[0]?.code ?? "";
  const targets: Target[] = o.kind === "rent" ? ["单价", "押金"] : ["单价"];
  let n = 0;
  for (const l of lines)
    for (const t of targets) {
      const list = lineBargains(o, l.code, t, first);
      const st = stateOf(list[list.length - 1]);
      if (st === "待处理" || st === "待回应") n++;
    }
  return n;
}

/** 订单是否还允许发起议价：未结束，且卖方尚未发生任何履约操作（合同、对账、发货、收款） */
export function canBargain(o: AnyOrder) {
  if (o.contractNo) return false;
  if (o.status === "cancelled" || o.status === "done") return false;
  if (o.kind === "sale" && o.status === "afterSale") return false;
  if (o.statements?.length) return false;
  if (o.shipments?.length) return false;
  if (o.payments?.length) return false;
  return true;
}

/** 议价全部结束后订单进入下一环节 */
function afterBargainSettled(o: AnyOrder): AnyOrder {
  if (openBargainCount(o) > 0 || o.status !== "negotiating") return o;
  if (o.kind === "rent")
    return { ...o, status: "toDeposit", bidPrice: undefined, depositState: "待缴纳" };
  return {
    ...o,
    // 议价成交后进入执行中：发货、对账、付款并行
    status: "toShip",
    bidPrice: undefined,
    reconcile: o.reconcile ?? "待对账",
  };
}

/** 把某规格的成交价 / 押金写回明细与订单主商品 */
function applyPrice(o: AnyOrder, code: string, target: Target, price: number): AnyOrder {
  const lines = linesOf(o).map((l) =>
    l.code === code
      ? target === "押金"
        ? { ...l, listDeposit: l.listDeposit ?? l.deposit, deposit: price }
        : { ...l, listPrice: l.listPrice ?? l.unitPrice, unitPrice: price }
      : l,
  );
  const first = lines[0];
  const base = { ...o, lines };
  if (first && first.code === code) {
    if (target === "押金" && base.kind === "rent") return { ...base, deposit: price };
    if (target === "单价") return { ...base, unitPrice: price };
  }
  return base;
}

function pushBargain(o: AnyOrder, b: Omit<Bargain, "at">): AnyOrder {
  return { ...o, bargains: [...(o.bargains ?? []), { ...b, at: nowStamp() }] };
}

type Draft = { code: string; target: Target; mode: "bid" | "counter" | "reject" };

/**
 * 议价面板：销售 / 租赁订单详情共用。
 * 按规格列出当前价、最新出价与议价状态；买/租方可对单个规格发起或继续出价，
 * 卖方（商家 / 服务商）可逐条接受、还价或拒绝；租赁订单额外支持对押金议价。
 */
export function BargainPanel({
  order: o,
  role,
  onChange,
}: {
  order: AnyOrder;
  role: OrderRole;
  onChange: (next: AnyOrder, message: string) => void;
}) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");

  const isRent = o.kind === "rent";
  const lines = linesOf(o);
  const first = lines[0]?.code ?? "";
  const by = actorOf[role];
  const readOnly = useOrderReadOnly();
  const isBuyer = role === "buyer";
  const buyerLabel = isRent ? "承租方" : "买方";
  const sellerLabel = o.provider ? "服务商" : "商家";
  /** 议价处理方：委托业务由服务商处理，非委托业务由商家处理；其他卖方角色仅可查看 */
  const handlerRole: OrderRole = o.provider ? "provider" : "seller";
  const canHandle = isBuyer || role === handlerRole;
  const allowed = canBargain(o) && !readOnly && canHandle;
  const targets: Target[] = isRent ? ["单价", "押金"] : ["单价"];
  const priceLabel = isRent ? "租金" : "单价";
  const unitOf = (l: OrderLine, t: Target) =>
    t === "押金" ? `/ ${l.unit}` : isRent ? `/ ${l.unit} / 天` : `/ ${l.unit}`;
  const currentOf = (l: OrderLine, t: Target) =>
    t === "押金" ? (l.deposit ?? (o.kind === "rent" ? o.deposit : 0)) : l.unitPrice;

  const open = (d: Draft, initial: number) => {
    setDraft(d);
    setPrice(String(initial));
    setNote("");
  };
  const close = () => setDraft(null);

  const commit = (l: OrderLine, t: Target, action: Bargain["action"], p: number) => {
    const targetName = t === "押金" ? "押金" : priceLabel;
    const unit = unitOf(l, t);
    let next: AnyOrder = pushBargain(o, {
      by,
      action,
      price: p,
      code: l.code,
      target: t,
      note: note || undefined,
    });
    let label = "";
    if (action === "出价") {
      next = {
        ...next,
        status: "negotiating",
        ...(l.code === first && t === "单价" ? { bidPrice: p } : {}),
      } as AnyOrder;
      label = `${buyerLabel}对「${l.spec}」${targetName}出价 ¥${fmtNum(p)} ${unit}`;
    } else if (action === "还价") {
      label = `${by}对「${l.spec}」${targetName}还价 ¥${fmtNum(p)} ${unit}`;
    } else if (action === "接受") {
      next = applyPrice(next, l.code, t, p);
      label = `${by}接受「${l.spec}」${targetName} ¥${fmtNum(p)} ${unit}`;
    } else {
      label = `${by}拒绝「${l.spec}」${targetName}议价`;
    }
    next = withEvent(next, label, by, note || undefined);
    next = afterBargainSettled(next);
    onChange(next, action === "出价" ? "出价已发送" : action === "还价" ? "还价已发送" : action === "接受" ? "已成交" : "已拒绝");
    close();
  };

  const rows = lines.flatMap((l) =>
    targets.map((t) => {
      const list = lineBargains(o, l.code, t, first);
      const latest = list[list.length - 1];
      const state = stateOf(latest);
      return { l, t, list, latest, state };
    }),
  );
  const openCount = rows.filter((r) => r.state === "待处理" || r.state === "待回应").length;
  const settledCount = rows.filter((r) => r.state === "已成交").length;

  const cols = isRent
    ? "grid-cols-[minmax(0,1.6fr)_72px_minmax(110px,1fr)_minmax(110px,1fr)_88px_minmax(150px,1.1fr)]"
    : "grid-cols-[minmax(0,1.8fr)_minmax(110px,1fr)_minmax(110px,1fr)_88px_minmax(150px,1.1fr)]";

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs">
        <span>
          <span className="text-muted-foreground">议价状态 </span>
          <span className="font-medium">
            {o.status === "negotiating"
              ? `议价中 · ${openCount} 项待处理`
              : settledCount
                ? `已结束 · ${settledCount} 项成交`
                : "未发起议价"}
          </span>
        </span>
        <span>
          <span className="text-muted-foreground">对象 </span>
          <span>{isRent ? "租金 / 押金" : "商品单价"}</span>
        </span>
        <span>
          <span className="text-muted-foreground">规格 </span>
          <span>{lines.length} 个</span>
        </span>
        {!allowed && (
          <span className="text-muted-foreground">
            {readOnly
              ? "运营查看模式，仅可查看议价记录"
              : !canHandle
                ? o.provider
                  ? "本单为委托业务，议价由服务商处理，商家仅可查看"
                  : "本单为自营业务，议价由商家处理，服务商仅可查看"
                : o.contractNo
                  ? "合同已发起，不可再议价"
                  : "当前状态不可议价"}
          </span>
        )}
      </div>

      <div className="overflow-hidden rounded border border-border">
        <div
          className={cn(
            "grid items-center gap-3 border-b border-border bg-muted/40 px-4 py-2 text-xs text-muted-foreground",
            cols,
          )}
        >
          <span>规格</span>
          {isRent && <span>对象</span>}
          <span className="text-right">当前价</span>
          <span className="text-right">最新出价</span>
          <span>状态</span>
          <span className="text-right">操作</span>
        </div>
        {rows.map(({ l, t, latest, state }) => {
          const current = currentOf(l, t);
          const unit = unitOf(l, t);
          const bid =
            latest && latest.action !== "拒绝" ? latest.price : undefined;
          const active = draft && draft.code === l.code && draft.target === t;
          const canBuyerBid = isBuyer && allowed && state !== "待处理";
          const canSellerHandle = !isBuyer && allowed && state === "待处理";
          const canBuyerAccept = isBuyer && allowed && state === "待回应";
          return (
            <div key={`${l.code}-${t}`} className="border-b border-border last:border-0">
              <div className={cn("grid items-center gap-3 px-4 py-2.5 text-sm", cols)}>
                <span className="flex min-w-0 flex-col leading-5">
                  <span className="truncate font-medium" title={l.spec}>
                    {l.spec}
                  </span>
                  <span className="truncate text-[11px] text-muted-foreground" title={l.name}>
                    {l.name} · {l.quantity.toLocaleString()} {l.unit}
                  </span>
                </span>
                {isRent && <span className="text-xs">{t === "押金" ? "押金" : "租金"}</span>}
                <span className="flex flex-col items-end tabular-nums">
                  <span>¥ {fmtNum(current)}</span>
                  <span className="text-[11px] text-muted-foreground">{unit}</span>
                </span>
                <span
                  className={cn(
                    "flex flex-col items-end tabular-nums",
                    state === "已成交"
                      ? "text-emerald-700"
                      : state === "待处理" || state === "待回应"
                        ? "text-violet-700"
                        : "text-muted-foreground",
                  )}
                >
                  {bid !== undefined ? (
                    <>
                      <span className="font-medium">¥ {fmtNum(bid)}</span>
                      <span className="text-[11px] font-normal text-muted-foreground">
                        {latest?.by} {latest?.action} · {latest?.at.slice(5, 16)}
                      </span>
                    </>
                  ) : (
                    "—"
                  )}
                </span>
                <span>
                  <Tag className={stateTone[state]}>
                    {state === "待处理"
                      ? `待${sellerLabel}处理`
                      : state === "待回应"
                        ? `待${buyerLabel}回应`
                        : state}
                  </Tag>
                </span>
                <span className="flex flex-wrap items-center justify-end gap-1">
                  {canBuyerAccept && (
                    <Button
                      size="sm"
                      className="h-7 bg-[#1890ff] px-2 text-xs text-white hover:bg-[#1890ff]/90"
                      onClick={() => commit(l, t, "接受", latest!.price)}
                    >
                      接受还价
                    </Button>
                  )}
                  {canBuyerBid && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 px-2 text-xs"
                      onClick={() =>
                        open({ code: l.code, target: t, mode: "bid" }, bid ?? current)
                      }
                    >
                      {state === "待回应" ? "继续出价" : state === "已成交" ? "重新议价" : "出价"}
                    </Button>
                  )}
                  {canSellerHandle && (
                    <>
                      <Button
                        size="sm"
                        className="h-7 bg-[#1890ff] px-2 text-xs text-white hover:bg-[#1890ff]/90"
                        onClick={() => commit(l, t, "接受", latest!.price)}
                      >
                        接受
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs"
                        onClick={() =>
                          open({ code: l.code, target: t, mode: "counter" }, current)
                        }
                      >
                        还价
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs text-red-600 hover:text-red-700"
                        onClick={() => open({ code: l.code, target: t, mode: "reject" }, latest!.price)}
                      >
                        拒绝
                      </Button>
                    </>
                  )}
                  {!canBuyerAccept && !canBuyerBid && !canSellerHandle && (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </span>
              </div>
              {active && draft && (
                <form
                  className="flex flex-wrap items-end gap-3 border-t border-dashed border-border bg-muted/30 px-4 py-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const p = Number(price);
                    if (draft.mode === "reject") return commit(l, t, "拒绝", latest?.price ?? current);
                    if (!(p > 0)) return;
                    commit(l, t, draft.mode === "bid" ? "出价" : "还价", p);
                  }}
                >
                  {draft.mode !== "reject" && (
                    <label className="flex flex-col gap-1 text-xs">
                      <span className="text-muted-foreground">
                        {draft.mode === "bid" ? "出价" : "还价"}（¥ {unit}）
                      </span>
                      <input
                        type="number"
                        step="any"
                        min={0}
                        required
                        autoFocus
                        value={price}
                        onChange={(e) => setPrice(e.target.value)}
                        className="h-8 w-40 rounded border border-border bg-background px-2 text-sm tabular-nums outline-none focus:border-[#1890ff]"
                      />
                    </label>
                  )}
                  <label className="flex min-w-[220px] flex-1 flex-col gap-1 text-xs">
                    <span className="text-muted-foreground">
                      {draft.mode === "reject" ? "拒绝原因" : "说明"}
                    </span>
                    <input
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      required={draft.mode === "reject"}
                      placeholder={draft.mode === "reject" ? "将同步给对方" : "选填，将同步给对方"}
                      className="h-8 rounded border border-border bg-background px-2 text-sm outline-none focus:border-[#1890ff]"
                    />
                  </label>
                  <span className="flex items-center gap-2">
                    <Button type="button" size="sm" variant="outline" className="h-8 text-xs" onClick={close}>
                      取消
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      className={cn(
                        "h-8 text-xs text-white",
                        draft.mode === "reject"
                          ? "bg-red-600 hover:bg-red-600/90"
                          : "bg-[#1890ff] hover:bg-[#1890ff]/90",
                      )}
                    >
                      {draft.mode === "bid" ? "发送出价" : draft.mode === "counter" ? "发送还价" : "确认拒绝"}
                    </Button>
                  </span>
                </form>
              )}
            </div>
          );
        })}
      </div>

      {(o.bargains ?? []).length > 0 && <BargainSummary order={o} />}

      <BargainHistory
        list={o.bargains ?? []}
        listPrice={lines[0]?.unitPrice ?? o.unitPrice}
        bidPrice={o.bidPrice}
        negotiating={o.status === "negotiating"}
        fmt={(n) => `¥ ${fmtNum(n)} ${lines[0] ? unitOf(lines[0], "单价") : ""}`}
        buyerLabel={buyerLabel}
        handlerLabel={sellerLabel}
        emptyText={allowed && isBuyer ? "尚无议价记录，可在上方对任一规格出价" : "尚无议价记录"}
      />
    </div>
  );
}

/** 议价前后金额汇总：按规格（及租金 / 押金）对比下单价与成交价，并给出合计差额 */
function BargainSummary({ order: o }: { order: AnyOrder }) {
  const isRent = o.kind === "rent";
  const lines = linesOf(o);
  const first = lines[0]?.code ?? "";
  const days = isRent ? rentDays(o) : 1;
  const targets: Target[] = isRent ? ["单价", "押金"] : ["单价"];
  const rows = lines.flatMap((l) =>
    targets.map((t) => {
      const list = lineBargains(o, l.code, t, first);
      const accepted = list.some((b) => b.action === "接受");
      const after = t === "押金" ? (l.deposit ?? (o.kind === "rent" ? o.deposit : 0)) : l.unitPrice;
      // 议价前价格：接受议价时记录的下单价；历史数据无记录时回退到上架市场参考价
      const before =
        t === "押金"
          ? (l.listDeposit ?? after)
          : (l.listPrice ?? (accepted ? (isRent ? l.marketRent : l.marketPrice) ?? after : after));
      const factor = t === "押金" ? 1 : days;
      return {
        key: `${l.code}-${t}`,
        l,
        t,
        bargained: list.length > 0,
        before,
        after,
        beforeAmount: before * l.quantity * factor,
        afterAmount: after * l.quantity * factor,
      };
    }),
  );
  const sum = (k: "beforeAmount" | "afterAmount") => rows.reduce((s, r) => s + r[k], 0);
  const diff = sum("afterAmount") - sum("beforeAmount");
  const diffCls = (d: number) => (d < 0 ? "text-emerald-700" : d > 0 ? "text-red-600" : "text-muted-foreground");
  const fmtDiff = (d: number) => (d === 0 ? "—" : `${d > 0 ? "+" : "−"}${fmtMoney(Math.abs(d))}`);
  const th = "px-3 py-2 font-medium whitespace-nowrap";
  return (
    <section className="flex flex-col gap-2">
      <h4 className="text-sm font-medium">议价前后金额对比</h4>
      <div className="overflow-x-auto rounded border border-border">
        <table className="w-full min-w-[720px] text-xs">
          <thead className="bg-muted/40 text-muted-foreground">
            <tr>
              <th scope="col" className={cn(th, "text-left")}>商品</th>
              <th scope="col" className={cn(th, "text-left")}>规格</th>
              {isRent && <th scope="col" className={cn(th, "text-left")}>对象</th>}
              <th scope="col" className={cn(th, "text-right")}>数量</th>
              <th scope="col" className={cn(th, "text-right")}>议价前单价</th>
              <th scope="col" className={cn(th, "text-right")}>议价后单价</th>
              <th scope="col" className={cn(th, "text-right")}>议价前金额</th>
              <th scope="col" className={cn(th, "text-right")}>议价后金额</th>
              <th scope="col" className={cn(th, "text-right")}>差额</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const d = r.afterAmount - r.beforeAmount;
              return (
                <tr key={r.key} className={cn("border-t border-border tabular-nums", !r.bargained && "text-muted-foreground")}>
                  <td className="px-3 py-2">{r.l.name}</td>
                  <td className="px-3 py-2 font-medium">{r.l.spec}</td>
                  {isRent && <td className="px-3 py-2">{r.t === "押金" ? "押金" : "租金"}</td>}
                  <td className="px-3 py-2 text-right">
                    {r.l.quantity.toLocaleString()} {r.l.unit}
                    {r.t === "单价" && isRent ? ` × ${days} 天` : ""}
                  </td>
                  <td className="px-3 py-2 text-right">¥ {fmtNum(r.before)}</td>
                  <td className="px-3 py-2 text-right font-medium">¥ {fmtNum(r.after)}</td>
                  <td className="px-3 py-2 text-right">{fmtMoney(r.beforeAmount)}</td>
                  <td className="px-3 py-2 text-right font-medium">{fmtMoney(r.afterAmount)}</td>
                  <td className={cn("px-3 py-2 text-right", diffCls(d))}>{fmtDiff(d)}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t border-border bg-muted/20 font-medium tabular-nums">
              <td className="px-3 py-2" colSpan={isRent ? 6 : 5}>
                合计{isRent ? "（租金 + 押金）" : ""}
              </td>
              <td className="px-3 py-2 text-right">{fmtMoney(sum("beforeAmount"))}</td>
              <td className="px-3 py-2 text-right">{fmtMoney(sum("afterAmount"))}</td>
              <td className={cn("px-3 py-2 text-right", diffCls(diff))}>{fmtDiff(diff)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="text-[11px] text-muted-foreground">
        议价前按下单时成交价计算；未议价的规格前后一致。差额为负表示议价后金额降低。
      </p>
    </section>
  );
}
