"use client";

import { useState } from "react";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Circle,
  HandCoins,
  Landmark,
  Send,
  Store,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  DialogField,
  DialogInput,
  PRIMARY_BTN,
  Tag,
} from "@/components/goods-list";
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
import {
  TODAY,
  buyerDueAmount,
  buyerPaidAmount,
  fmtMoney,
  orderLines,
  providerGain,
  providerSettleView,
  saleAmount,
  sellerGoodsAmount,
  sellerPayable,
  type SaleOrder,
} from "@/lib/orders-data";

export type ProviderSettleMode = "statement" | "pay";

export type ProviderSettleSubmit =
  | {
      mode: "statement";
      no: string;
      contact: string;
      phone: string;
      settleDue: string;
      note: string;
    }
  | {
      mode: "pay";
      method: "对公转账" | "平台余额";
      ref: string;
      paidAt: string;
      note: string;
    };

const TONE_CLS = {
  default: "bg-muted text-muted-foreground ring-border",
  warn: "bg-amber-50 text-amber-700 ring-amber-200",
  good: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  info: "bg-sky-50 text-sky-700 ring-sky-200",
} as const;

function addDays(base: string, days: number) {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function Money({ n, className }: { n: number; className?: string }) {
  return (
    <span className={cn("tabular-nums", className)}>{fmtMoney(n)}</span>
  );
}

/** 一侧（买方 / 商家）的结算面板 */
function SidePanel({
  icon: Icon,
  title,
  subtitle,
  state,
  rows,
  accent,
}: {
  icon: typeof Store;
  title: string;
  subtitle: string;
  state: { label: string; tone: keyof typeof TONE_CLS; sub?: string };
  rows: [string, React.ReactNode][];
  accent: "sky" | "violet";
}) {
  return (
    <div className="flex flex-1 flex-col gap-3 rounded-md border border-border bg-background p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "flex size-8 items-center justify-center rounded",
              accent === "sky"
                ? "bg-sky-50 text-sky-600"
                : "bg-violet-50 text-violet-600",
            )}
          >
            <Icon className="size-4" />
          </span>
          <div className="flex flex-col">
            <span className="text-sm font-medium">{title}</span>
            <span className="text-xs text-muted-foreground">{subtitle}</span>
          </div>
        </div>
        <Tag className={TONE_CLS[state.tone]}>{state.label}</Tag>
      </div>
      <dl className="flex flex-col divide-y divide-border text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between py-1.5">
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className="tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function ProviderSettlePage({
  order: o,
  mode,
  onBack,
  onSubmit,
}: {
  order: SaleOrder;
  mode: ProviderSettleMode;
  onBack: () => void;
  onSubmit: (v: ProviderSettleSubmit) => void;
}) {
  const view = providerSettleView(o);
  const lines = orderLines(o);
  const due = buyerDueAmount(o);
  const paid = buyerPaidAmount(o);
  const fee = providerGain(o);
  const goodsAmount = sellerGoodsAmount(o);
  const payable = sellerPayable(o);
  const ratio = o.basePrice ? o.basePrice / o.unitPrice : 1;
  const feeRate = fee > 0 ? (fee / (saleAmount(o) - o.freight)) * 100 : 0;
  const ss = o.sellerSettle;
  const latestStatement = o.statements?.[o.statements.length - 1];
  const lastPayment = o.payments?.[o.payments.length - 1];
  const no = ss?.no ?? `JS${o.id.slice(2)}-01`;

  const [contact, setContact] = useState(ss?.contact ?? "");
  const [phone, setPhone] = useState(ss?.phone ?? "");
  const [settleDue, setSettleDue] = useState(ss?.settleDue ?? addDays(TODAY, 7));
  const [note, setNote] = useState("");
  const [method, setMethod] = useState<"对公转账" | "平台余额">("对公转账");
  const [ref, setRef] = useState("");
  const [paidAt, setPaidAt] = useState(TODAY);

  const phoneOk = /^\d[\d\s-]{6,}$/.test(phone.trim());
  const valid =
    mode === "statement"
      ? contact.trim().length > 0 && phoneOk && settleDue.length > 0
      : method === "平台余额" || ref.trim().length >= 6;

  const steps = [
    { label: "买方付款到账", done: view.buyerPaid, at: lastPayment?.at },
    {
      label: "发送结算单给商家",
      done: !!ss,
      at: ss?.createdAt,
    },
    { label: "商家确认结算单", done: !!ss?.confirmedAt, at: ss?.confirmedAt },
    {
      label: "结算付款至商家",
      done: ss?.state === "已结算",
      at: ss?.settledAt,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <PageBar
        title={mode === "statement" ? "与商家对账" : "结算商家货款"}
        order={o}
        onBack={onBack}
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-4">
          <OrderInfoCard order={o} />

          <Card
            title="双边结算总览"
            extra={
              <span className="text-xs text-muted-foreground">
                买方按成交价付款给服务商，服务商按商家底价结算给委托方
              </span>
            }
          >
            <div className="flex flex-col gap-3 lg:flex-row lg:items-stretch">
              <SidePanel
                icon={Building2}
                accent="sky"
                title={o.buyer}
                subtitle="买方 · 应收"
                state={view.buyer}
                rows={[
                  [
                    "成交单价",
                    `¥ ${o.unitPrice.toLocaleString("zh-CN")}/${o.goods.unit}`,
                  ],
                  ["买方应收", <Money key="due" n={due} />],
                  [
                    "对账状态",
                    latestStatement
                      ? `${latestStatement.no} · ${latestStatement.state}`
                      : (o.reconcile ?? "—"),
                  ],
                  [
                    "已收款",
                    <Money
                      key="paid"
                      n={paid}
                      className={paid >= due ? "text-emerald-700" : ""}
                    />,
                  ],
                  [
                    "未收款",
                    <Money
                      key="rest"
                      n={Math.max(due - paid, 0)}
                      className={due - paid > 0 ? "text-amber-700" : ""}
                    />,
                  ],
                ]}
              />

              <div className="flex shrink-0 flex-col items-center justify-center gap-2 rounded-md border border-dashed border-emerald-300 bg-emerald-50/50 px-5 py-4 text-center lg:w-44">
                <span className="text-xs text-emerald-700">服务商留存服务费</span>
                <Money n={fee} className="text-2xl font-semibold text-emerald-700" />
                <span className="text-xs text-muted-foreground">
                  费率 {feeRate.toFixed(1)}% · (成交价 − 底价) × 数量
                </span>
                <div className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
                  <span>买方</span>
                  <ArrowRight className="size-3" />
                  <span className="font-medium text-foreground">服务商</span>
                  <ArrowRight className="size-3" />
                  <span>商家</span>
                </div>
              </div>

              <SidePanel
                icon={Store}
                accent="violet"
                title={o.seller}
                subtitle="委托方（商家）· 应付"
                state={view.seller}
                rows={[
                  [
                    "结算底价",
                    `¥ ${(o.basePrice ?? o.unitPrice).toLocaleString("zh-CN")}/${o.goods.unit}`,
                  ],
                  ["底价货款", <Money key="g" n={goodsAmount} />],
                  ["转付运费", <Money key="f" n={o.freight} />],
                  ["应付商家合计", <Money key="p" n={payable} className="font-medium" />],
                  [
                    "结算单",
                    ss ? `${ss.no} · ${ss.state}` : "尚未发起",
                  ],
                ]}
              />
            </div>
          </Card>

          <Card title="结算明细">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="py-2 text-left font-normal">商品</th>
                    <th className="py-2 text-right font-normal">数量</th>
                    <th className="py-2 text-right font-normal">成交单价</th>
                    <th className="py-2 text-right font-normal">结算底价</th>
                    <th className="py-2 text-right font-normal text-sky-700">
                      买方应收
                    </th>
                    <th className="py-2 text-right font-normal text-violet-700">
                      商家应付
                    </th>
                    <th className="py-2 text-right font-normal text-emerald-700">
                      服务费
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {lines.map((l) => {
                    const base = Math.round(l.unitPrice * ratio * 100) / 100;
                    const recv = l.unitPrice * l.quantity;
                    const pay = base * l.quantity;
                    return (
                      <tr key={l.code} className="tabular-nums">
                        <td className="py-2">
                          <div className="flex flex-col">
                            <span>{l.name}</span>
                            <span className="text-xs text-muted-foreground">
                              {l.code} · {l.spec}
                            </span>
                          </div>
                        </td>
                        <td className="py-2 text-right">
                          {l.quantity.toLocaleString()} {l.unit}
                        </td>
                        <td className="py-2 text-right">
                          ¥ {l.unitPrice.toLocaleString("zh-CN")}
                        </td>
                        <td className="py-2 text-right">
                          ¥ {base.toLocaleString("zh-CN")}
                        </td>
                        <td className="py-2 text-right">{fmtMoney(recv)}</td>
                        <td className="py-2 text-right">{fmtMoney(pay)}</td>
                        <td className="py-2 text-right text-emerald-700">
                          {fmtMoney(recv - pay)}
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="tabular-nums text-muted-foreground">
                    <td className="py-2" colSpan={4}>
                      运费（买方承担，服务商原额转付商家）
                    </td>
                    <td className="py-2 text-right">{fmtMoney(o.freight)}</td>
                    <td className="py-2 text-right">{fmtMoney(o.freight)}</td>
                    <td className="py-2 text-right">¥ 0</td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr className="border-t border-border font-medium tabular-nums">
                    <td className="py-2" colSpan={4}>
                      合计
                    </td>
                    <td className="py-2 text-right text-sky-700">
                      {fmtMoney(saleAmount(o))}
                    </td>
                    <td className="py-2 text-right text-violet-700">
                      {fmtMoney(payable)}
                    </td>
                    <td className="py-2 text-right text-emerald-700">
                      {fmtMoney(fee)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Card>

          {mode === "statement" ? (
            <Card title="发送结算单给商家">
              <div className="grid gap-4 sm:grid-cols-2">
                <DialogField label="结算单号">
                  <ReadonlyField>
                    <span className="font-mono">{no}</span>
                  </ReadonlyField>
                </DialogField>
                <DialogField label="结算依据">
                  <ReadonlyField>
                    买方已到账 {fmtMoney(paid)} · 对账单{" "}
                    {latestStatement?.no ?? "免对账"}
                  </ReadonlyField>
                </DialogField>
                <DialogField label="商家结算联系人" required>
                  <DialogInput
                    label="商家结算联系人"
                    value={contact}
                    onChange={setContact}
                    placeholder="如：财务部 王敏"
                  />
                </DialogField>
                <DialogField label="联系电话" required>
                  <DialogInput
                    label="联系电话"
                    value={phone}
                    onChange={setPhone}
                    placeholder="商家结算联系电话"
                    invalid={phone.length > 0 && !phoneOk}
                  />
                </DialogField>
                <DialogField label="结算期限" required>
                  <input
                    type="date"
                    aria-label="结算期限"
                    value={settleDue}
                    min={TODAY}
                    onChange={(e) => setSettleDue(e.target.value)}
                    className={INPUT_CLS}
                  />
                </DialogField>
                <DialogField label="应付商家">
                  <ReadonlyField>
                    <span className="font-medium">{fmtMoney(payable)}</span>
                    <span className="ml-2 text-xs text-muted-foreground">
                      含运费 {fmtMoney(o.freight)}
                    </span>
                  </ReadonlyField>
                </DialogField>
                <div className="sm:col-span-2">
                  <DialogField label="结算说明">
                    <textarea
                      aria-label="结算说明"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="如：底价口径、运费承担、发票要求等（选填）"
                      className={TEXTAREA_CLS}
                    />
                  </DialogField>
                </div>
              </div>
            </Card>
          ) : (
            <Card
              title="结算付款"
              extra={
                ss && (
                  <Tag className={TONE_CLS[view.seller.tone]}>{ss.state}</Tag>
                )
              }
            >
              {ss && (
                <InfoGrid
                  rows={[
                    [
                      "结算单号",
                      <span key="no" className="font-mono">
                        {ss.no}
                      </span>,
                    ],
                    ["发送时间", ss.createdAt],
                    ["商家确认时间", ss.confirmedAt ?? "—"],
                    ["结算期限", ss.settleDue ?? "—"],
                    ["商家联系人", [ss.contact, ss.phone].filter(Boolean).join(" · ") || "—"],
                    ["应付商家", <Money key="p" n={ss.payable} className="font-medium" />],
                  ]}
                />
              )}
              <div className="flex flex-col gap-3 sm:flex-row" role="radiogroup">
                <ModeOption
                  active={method === "对公转账"}
                  icon={Landmark}
                  title="对公转账"
                  desc="向商家对公账户汇款，登记转账流水号后商家确认到账。"
                  onClick={() => setMethod("对公转账")}
                />
                <ModeOption
                  active={method === "平台余额"}
                  icon={Wallet}
                  title="平台余额划转"
                  desc="从买方已到账的平台托管资金中直接划转，即时到账。"
                  onClick={() => setMethod("平台余额")}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {method === "对公转账" ? (
                  <DialogField label="转账流水号" required>
                    <DialogInput
                      label="转账流水号"
                      value={ref}
                      onChange={setRef}
                      placeholder="银行回单流水号"
                      invalid={ref.length > 0 && ref.trim().length < 6}
                    />
                  </DialogField>
                ) : (
                  <DialogField label="划转来源">
                    <ReadonlyField>
                      买方托管款 {fmtMoney(paid)} → 划转 {fmtMoney(payable)}
                    </ReadonlyField>
                  </DialogField>
                )}
                <DialogField label="付款日期" required>
                  <input
                    type="date"
                    aria-label="付款日期"
                    value={paidAt}
                    max={TODAY}
                    onChange={(e) => setPaidAt(e.target.value)}
                    className={INPUT_CLS}
                  />
                </DialogField>
                <div className="sm:col-span-2">
                  <DialogField label="备注">
                    <textarea
                      aria-label="备注"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="选填"
                      className={TEXTAREA_CLS}
                    />
                  </DialogField>
                </div>
              </div>
            </Card>
          )}
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card title="结算摘要">
            <InfoGrid
              cols={2}
              rows={[
                ["买方已收", <Money key="a" n={paid} />],
                ["服务费", <Money key="b" n={fee} className="text-emerald-700" />],
                ["应付商家", <Money key="c" n={payable} className="font-medium" />],
                [
                  mode === "statement" ? "结算期限" : "付款方式",
                  mode === "statement" ? settleDue : method,
                ],
              ]}
            />
            <div className="flex items-baseline justify-between border-t border-border pt-3">
              <span className="text-xs text-muted-foreground">
                {mode === "statement" ? "本次结算单金额" : "本次付款金额"}
              </span>
              <span className="text-lg font-semibold tabular-nums">
                {fmtMoney(payable)}
              </span>
            </div>
            <div className="flex flex-col gap-2">
              <Button
                className={PRIMARY_BTN}
                disabled={!valid}
                onClick={() =>
                  onSubmit(
                    mode === "statement"
                      ? {
                          mode,
                          no,
                          contact: contact.trim(),
                          phone: phone.trim(),
                          settleDue,
                          note: note.trim(),
                        }
                      : {
                          mode,
                          method,
                          ref: ref.trim(),
                          paidAt,
                          note: note.trim(),
                        },
                  )
                }
              >
                {mode === "statement" ? (
                  <Send data-icon="inline-start" />
                ) : (
                  <HandCoins data-icon="inline-start" />
                )}
                {mode === "statement" ? "发送结算单" : `确认结算 ${fmtMoney(payable)}`}
              </Button>
              <Button variant="outline" onClick={onBack}>
                取消
              </Button>
            </div>
          </Card>

          <Card title="结算进度">
            <ol className="flex flex-col gap-3">
              {steps.map((s, i) => (
                <li key={s.label} className="flex items-start gap-2 text-sm">
                  {s.done ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                  ) : (
                    <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground/50" />
                  )}
                  <div className="flex min-w-0 flex-col">
                    <span className={cn(!s.done && "text-muted-foreground")}>
                      {i + 1}. {s.label}
                    </span>
                    {s.at && (
                      <span className="text-xs text-muted-foreground">{s.at}</span>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </aside>
      </div>
    </div>
  );
}
