"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Store, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DialogField, DialogInput, PRIMARY_BTN } from "@/components/goods-list";
import {
  Card,
  INPUT_CLS,
  InfoGrid,
  ModeOption,
  OrderInfoCard,
  PageBar,
  ReadonlyField,
  TEXTAREA_CLS,
} from "@/components/sale-page-shared";
import { Select } from "@/components/shop-form-fields";
import {
  FREIGHT_TYPES,
  TODAY,
  fmtMoney,
  orderLines,
  shipmentFreightType,
  shippedQty,
  type FreightType,
  type SaleOrder,
  type ShipMode,
  type ShipmentLine,
} from "@/lib/orders-data";

export type ShipSubmit = {
  no: string;
  mode: ShipMode;
  freightType: FreightType;
  freightAmount?: number;
  company: string;
  logisticsNo: string;
  shippedAt: string;
  contact: string;
  phone: string;
  lines: ShipmentLine[];
  note: string;
};

export function SaleShipPage({
  order: o,
  onBack,
  onSubmit,
}: {
  order: SaleOrder;
  onBack: () => void;
  onSubmit: (v: ShipSubmit) => void;
}) {
  const lines = orderLines(o);
  const history = o.shipments ?? [];
  const seq = history.length + 1;

  /** 各商品剩余可发数量 */
  const remaining = useMemo(
    () =>
      Object.fromEntries(
        lines.map((l) => [
          l.code,
          Math.max(0, l.quantity - shippedQty(o, l.code)),
        ]),
      ) as Record<string, number>,
    [lines, o],
  );

  const [no, setNo] = useState(
    `FH${o.id.slice(2)}${seq > 1 ? `-${seq}` : ""}`,
  );
  const [mode, setMode] = useState<ShipMode>(
    o.pickupNo ? "买方自提" : "物流配送",
  );
  const [freightType, setFreightType] = useState<FreightType>(() =>
    shipmentFreightType({ mode: o.pickupNo ? "买方自提" : "物流配送" }, o),
  );
  const [freightAmount, setFreightAmount] = useState(() =>
    seq === 1 && o.freight > 0 ? String(o.freight) : "",
  );
  const [company, setCompany] = useState("");
  const [logisticsNo, setLogisticsNo] = useState("");
  const [shippedAt, setShippedAt] = useState(TODAY);
  const [contact, setContact] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  /** 本次各商品发货数量，默认全部剩余数量 */
  const [qty, setQty] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      lines.map((l) => [l.code, String(remaining[l.code])]),
    ),
  );

  const qtyOf = (code: string) => {
    const n = Number(qty[code]);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  };
  const isAll = lines.every((l) => qtyOf(l.code) === remaining[l.code]);
  const overflow = lines.filter((l) => qtyOf(l.code) > remaining[l.code]);
  const shipLines: ShipmentLine[] = lines
    .filter((l) => qtyOf(l.code) > 0)
    .map((l) => ({ code: l.code, quantity: qtyOf(l.code) }));
  const totalQty = shipLines.reduce((s, l) => s + l.quantity, 0);
  const shipAmount = lines.reduce(
    (s, l) => s + l.unitPrice * qtyOf(l.code),
    0,
  );
  const afterThisAllDone = lines.every(
    (l) => qtyOf(l.code) >= remaining[l.code],
  );

  const setAll = () =>
    setQty(
      Object.fromEntries(
        lines.map((l) => [l.code, String(remaining[l.code])]),
      ),
    );

  const isPickup = mode === "买方自提";
  const freightHasAmount =
    !isPickup && freightType !== "包邮" && freightType !== "到付";
  const valid =
    no.trim().length > 0 &&
    company.trim().length > 0 &&
    logisticsNo.trim().length > 0 &&
    shippedAt.length > 0 &&
    shipLines.length > 0 &&
    overflow.length === 0;

  const cols = "grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_0.8fr_0.8fr_0.8fr_140px_1fr]";

  return (
    <div className="flex flex-col gap-4">
      <PageBar title={seq > 1 ? `发货（第 ${seq} 批）` : "发货"} order={o} onBack={onBack} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-4">
          <OrderInfoCard order={o} />

          {history.length > 0 && (
            <Card title={`历史发货单（${history.length} 批）`}>
              <div className="overflow-hidden rounded border border-border">
                <div className="grid grid-cols-[110px_minmax(0,1.4fr)_minmax(0,1.6fr)_90px] bg-muted/50 px-4 py-2 text-xs text-muted-foreground">
                  <span>批次</span>
                  <span>物流 / 车辆</span>
                  <span>发货商品</span>
                  <span className="text-right">状态</span>
                </div>
                {history.map((h) => (
                  <div
                    key={h.no}
                    className="grid grid-cols-[110px_minmax(0,1.4fr)_minmax(0,1.6fr)_90px] items-center border-t border-border px-4 py-2.5 text-sm"
                  >
                    <span className="flex flex-col">
                      <span className="font-medium">第 {h.seq} 批</span>
                      <span className="font-mono text-[11px] text-muted-foreground">{h.no}</span>
                    </span>
                    <span className="flex flex-col text-xs">
                      <span>
                        {h.mode} · {h.company}
                      </span>
                      <span className="font-mono text-muted-foreground">
                        {h.logisticsNo} · {h.shippedAt}
                      </span>
                    </span>
                    <span className="flex flex-col text-xs">
                      {h.lines.map((l) => {
                        const g = lines.find((x) => x.code === l.code);
                        return (
                          <span key={l.code}>
                            {g?.name ?? l.code} {l.quantity.toLocaleString()} {g?.unit ?? ""}
                          </span>
                        );
                      })}
                    </span>
                    <span className="text-right">
                      <span
                        className={cn(
                          "inline-flex rounded px-1.5 py-0.5 text-[11px] ring-1",
                          h.state === "已签收"
                            ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                            : "bg-amber-50 text-amber-700 ring-amber-200",
                        )}
                      >
                        {h.state}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                本次为第 {seq} 批发货，下方商品明细中「已发货」列已汇总历史批次，仅需填写本次发出的数量。
              </p>
            </Card>
          )}

          <Card
            title="商品明细"
            extra={
              <label className="flex cursor-pointer items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={isAll}
                  onChange={(e) => {
                    if (e.target.checked) setAll();
                  }}
                  className="size-3.5 accent-[#1890ff]"
                />
                全部发货
              </label>
            }
          >
            <div className="overflow-hidden rounded border border-border">
              <div
                className={cn(
                  "grid bg-muted/50 px-4 py-2 text-xs text-muted-foreground",
                  cols,
                )}
              >
                <span>商品名称</span>
                <span>规格</span>
                <span className="text-right">订购数量</span>
                <span className="text-right">已发货</span>
                <span className="text-right">待发货</span>
                <span className="text-right">本次发货</span>
                <span className="text-right">本次金额</span>
              </div>
              <ul className="divide-y divide-border">
                {lines.map((l) => {
                  const shipped = shippedQty(o, l.code);
                  const rem = remaining[l.code];
                  const n = qtyOf(l.code);
                  const over = n > rem;
                  return (
                    <li
                      key={l.code}
                      className={cn("grid items-center px-4 py-3 text-sm", cols)}
                    >
                      <span className="truncate" title={l.name}>
                        {l.name}
                      </span>
                      <span className="truncate font-medium" title={l.spec}>
                        {l.spec}
                      </span>
                      <span className="text-right tabular-nums">
                        {l.quantity.toLocaleString()} {l.unit}
                      </span>
                      <span className="text-right tabular-nums text-muted-foreground">
                        {shipped.toLocaleString()}
                      </span>
                      <span className="text-right tabular-nums">{rem.toLocaleString()}</span>
                      <span className="flex items-center justify-end gap-1">
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={rem}
                          step={1}
                          aria-label={`${l.name} 本次发货数量`}
                          value={qty[l.code] ?? ""}
                          disabled={rem === 0}
                          onChange={(e) =>
                            setQty((q) => ({ ...q, [l.code]: e.target.value }))
                          }
                          className={cn(
                            INPUT_CLS,
                            "h-8 w-24 text-right tabular-nums",
                            over && "border-red-400 focus:border-red-400",
                            rem === 0 && "bg-muted/40 text-muted-foreground",
                          )}
                        />
                        <span className="w-6 text-xs text-muted-foreground">
                          {l.unit}
                        </span>
                      </span>
                      <span className="text-right tabular-nums">
                        {fmtMoney(l.unitPrice * n)}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <div className="flex items-center justify-between border-t border-border bg-muted/30 px-4 py-2 text-xs text-muted-foreground">
                <span>
                  {isAll
                    ? "本次发出全部待发货商品"
                    : afterThisAllDone
                      ? "本次发货后订单全部发完"
                      : "部分发货，剩余数量可再次发货"}
                </span>
                <span className="flex items-center gap-6">
                  <span>
                    本次发货 {shipLines.length} 项 · 共{" "}
                    {totalQty.toLocaleString()}
                  </span>
                  <span>
                    本次金额{" "}
                    <span className="text-sm font-semibold text-foreground">
                      {fmtMoney(shipAmount)}
                    </span>
                  </span>
                </span>
              </div>
            </div>
            {overflow.length > 0 && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700"
              >
                <AlertTriangle className="size-4 shrink-0" aria-hidden />
                {overflow.map((l) => l.name).join("、")} 的本次发货数量超过待发货数量
              </div>
            )}
          </Card>

          <Card title="物流信息">
            <div
              role="radiogroup"
              aria-label="发货方式"
              className="flex flex-col gap-3 sm:flex-row"
            >
              <ModeOption
                active={mode === "物流配送"}
                icon={Truck}
                title="物流配送"
                desc="由商家委托物流公司或自有车辆送达买方收货地址，登记物流公司与运单号。"
                onClick={() => setMode("物流配送")}
              />
              <ModeOption
                active={mode === "买方自提"}
                icon={Store}
                title="买方自提"
                desc="买方凭提货单号到商家仓库自提，登记提货仓库与提货单号。"
                onClick={() => setMode("买方自提")}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <DialogField label="发货单号" required>
                <DialogInput label="发货单号" value={no} onChange={setNo} />
              </DialogField>
              <DialogField label="发货日期" required>
                <input
                  type="date"
                  aria-label="发货日期"
                  value={shippedAt}
                  onChange={(e) => setShippedAt(e.target.value)}
                  className={cn(INPUT_CLS, "tabular-nums")}
                />
              </DialogField>
              <DialogField
                label={isPickup ? "提货仓库" : "物流公司 / 车辆"}
                required
              >
                <DialogInput
                  label={isPickup ? "提货仓库" : "物流公司 / 车辆"}
                  value={company}
                  onChange={setCompany}
                  placeholder={
                    isPickup ? "如：上海青浦仓" : "如：德邦物流 或 沪A·D1286"
                  }
                />
              </DialogField>
              <DialogField
                label={isPickup ? "提货单号" : "物流单号"}
                required
              >
                <DialogInput
                  label={isPickup ? "提货单号" : "物流单号"}
                  value={logisticsNo}
                  onChange={setLogisticsNo}
                  placeholder={isPickup ? "请输入提货单号" : "请输入物流运单号"}
                />
              </DialogField>
              {!isPickup && (
                <DialogField label="运费类型" required>
                  <Select
                    label="运费类型"
                    placeholder="选择运费类型"
                    options={FREIGHT_TYPES}
                    value={freightType}
                    onChange={(v) => setFreightType(v as FreightType)}
                  />
                </DialogField>
              )}
              {freightHasAmount && (
                <DialogField label="本批运费">
                  <DialogInput
                    label="本批运费"
                    type="number"
                    value={freightAmount}
                    onChange={setFreightAmount}
                    placeholder="0.00"
                    prefix="¥"
                  />
                </DialogField>
              )}
              <DialogField label="发货联系人">
                <DialogInput
                  label="发货联系人"
                  value={contact}
                  onChange={setContact}
                  placeholder="请输入姓名"
                />
              </DialogField>
              <DialogField label="联系电话">
                <DialogInput
                  label="联系电话"
                  value={phone}
                  onChange={setPhone}
                  placeholder="请输入手机号"
                />
              </DialogField>
              <div className="sm:col-span-2">
                <DialogField label={isPickup ? "买方信息" : "收货地址"}>
                  <ReadonlyField>
                    <span className="truncate">
                      {isPickup ? o.buyer : o.address}
                    </span>
                  </ReadonlyField>
                </DialogField>
              </div>
              <div className="sm:col-span-2">
                <DialogField label="备注">
                  <textarea
                    aria-label="备注"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={3}
                    placeholder="补充装车、到货时间、卸货要求等"
                    className={TEXTAREA_CLS}
                  />
                </DialogField>
              </div>
            </div>
          </Card>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card title="发货摘要">
            <InfoGrid
              cols={2}
              rows={[
                [
                  "发货单号",
                  <span key="no" className="font-mono">
                    {no || "—"}
                  </span>,
                ],
                ["批次", `第 ${seq} 批`],
                ["发货方式", mode],
                [
                  "运费",
                  isPickup
                    ? "自提 · 无运费"
                    : freightHasAmount && freightAmount
                      ? `${freightType} · ¥ ${Number(freightAmount).toLocaleString("zh-CN")}`
                      : freightType,
                ],
                ["发货日期", shippedAt || "—"],
                [
                  isPickup ? "提货仓库" : "物流公司",
                  company || "—",
                ],
                [
                  isPickup ? "提货单号" : "物流单号",
                  <span key="ln" className="font-mono">
                    {logisticsNo || "—"}
                  </span>,
                ],
                [
                  "发货商品",
                  `${shipLines.length} 项 · ${totalQty.toLocaleString()}`,
                ],
                [
                  "发货范围",
                  afterThisAllDone ? (
                    "全部发货"
                  ) : (
                    <span key="p" className="text-amber-700">
                      部分发货
                    </span>
                  ),
                ],
              ]}
            />
            <div className="flex flex-col gap-1 border-t border-border pt-3">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-muted-foreground">本次发货金额</span>
                <span className="text-lg font-semibold tabular-nums">
                  {fmtMoney(shipAmount)}
                </span>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Button
                className={PRIMARY_BTN}
                disabled={!valid}
                onClick={() =>
                  onSubmit({
                    no: no.trim(),
                    mode,
                    freightType: isPickup ? "包邮" : freightType,
                    freightAmount:
                      freightHasAmount && Number(freightAmount) > 0
                        ? Number(freightAmount)
                        : undefined,
                    company: company.trim(),
                    logisticsNo: logisticsNo.trim(),
                    shippedAt,
                    contact: contact.trim(),
                    phone: phone.trim(),
                    lines: shipLines,
                    note: note.trim(),
                  })
                }
              >
                确认发货
              </Button>
              <Button variant="outline" onClick={onBack}>
                取消
              </Button>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
