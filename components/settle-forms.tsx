"use client";

import { useState } from "react";
import { DocLinesTable, goodsSummary, linesOfOrder } from "@/components/order-goods-table";
import { ArrowLeft, Banknote, CreditCard, FileText, Landmark, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DialogField, DialogInput, PRIMARY_BTN, Tag } from "@/components/goods-list";
import { Card, INPUT_CLS, InfoGrid, ModeOption, TEXTAREA_CLS } from "@/components/sale-page-shared";
import { VoucherPreview, VoucherUpload } from "@/components/payment-voucher";
import { Timeline } from "@/components/orders-shared";
import { invoiceProfileOf } from "@/lib/invoice-profiles";
import { DEMO, TODAY, fmtMoney, type Attachment, type OrderRole, type PayMethod, type PaymentVoucher } from "@/lib/orders-data";
import {
  billActions,
  billStateMeta,
  invoiceStageMeta,
  invoiceTypes,
  isOverdue,
  type AnyOrder,
  type Bill,
  type InvoiceInfo,
  type InvoiceType,
} from "@/lib/settle-data";

const CHANNELS = ["企业网银", "支付宝", "微信支付"];
const RECEIVER = {
  bank: "中国工商银行上海市临港支行",
  account: "1001 2345 6789 0123 456",
};

function orderKindLabel(o: AnyOrder) {
  return o.kind === "rent" ? "租赁订单" : "销售订单";
}

export function meName(role: OrderRole): string {
  return role === "seller" ? DEMO.seller : role === "buyer" ? DEMO.buyer : DEMO.provider;
}

export function BillStateTag({ bill: b }: { bill: Bill }) {
  const m = billStateMeta[b.state];
  return (
    <span className="flex flex-wrap items-center gap-1">
      <Tag className={m.cls}>{m.label}</Tag>
      {isOverdue(b) && <Tag className="bg-rose-50 text-rose-700 ring-rose-200">逾期</Tag>}
    </span>
  );
}

export function InvoiceStageTag({ bill: b }: { bill: Bill }) {
  const m = invoiceStageMeta[b.invoice.stage];
  return <Tag className={m.cls}>{m.label}</Tag>;
}

function SettlePageBar({ title, bill: b, onBack, extra }: { title: string; bill: Bill; onBack: () => void; extra?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft data-icon="inline-start" />
          返回结算单
        </Button>
        <span className="h-4 w-px bg-border" aria-hidden />
        <h1 className="text-base font-semibold">{title}</h1>
        <span className="font-mono text-xs text-muted-foreground">{b.id}</span>
        <BillStateTag bill={b} />
      </div>
      {extra}
    </div>
  );
}

function BillInfoCard({ bill: b }: { bill: Bill }) {
  const o = b.order;
  return (
    <Card title="结算单信息">
      <InfoGrid
        rows={[
          ["结算单号", <span key="id" className="font-mono text-xs">{b.id}</span>],
          ["结算单类型", b.type],
          ["对账单号", b.statementNo ? <span key="s" className="font-mono text-xs">{b.statementNo}</span> : "—"],
          ["付款方", b.payer],
          ["收款方", b.payee],
          ["结算金额", <span key="a" className="font-medium tabular-nums">{fmtMoney(b.amount)}</span>],
          ["已到账", <span key="p" className="tabular-nums">{fmtMoney(b.paid)}</span>],
          ["未结金额", <span key="u" className="tabular-nums">{fmtMoney(Math.max(0, b.amount - b.paid))}</span>],
          ["周期 / 范围", b.period ?? "—"],
          ["结算期限", b.due ? <span className={cn(isOverdue(b) && "text-rose-600")}>{b.due}</span> : "—"],
          ["发起时间", b.createdAt],
          ["最近更新", b.updatedAt],
          ["关联订单", <span key="o" className="font-mono text-xs">{o.id}</span>],
          ["订单类型", orderKindLabel(o)],
          ["履约方式", o.payTerm],
          ["业务模式", o.provider ? "服务商代理" : "商家自营"],
          ["服务商", o.provider ?? "—"],
        ]}
      />
      {b.note && <p className="text-xs leading-relaxed text-muted-foreground">{b.note}</p>}
    </Card>
  );
}

/** 结算单商品信息：对账类结算单按本期对账数量展示，其余按订单全部明细 */
function BillGoodsCard({ bill: b }: { bill: Bill }) {
  const o = b.order;
  const all = linesOfOrder(o);
  const rows = (b.statementLines?.length ? b.statementLines : all.map((l) => ({ code: l.code, quantity: l.quantity })))
    .map((sl) => {
      const line = all.find((x) => x.code === sl.code);
      return line ? { line, qty: sl.quantity } : null;
    })
    .filter((x): x is { line: (typeof all)[number]; qty: number } => x !== null);
  const isRent = o.kind === "rent";
  const isDeposit = b.type === "押金";
  const depositRows = rows.map((r) => ({
    line: { ...r.line, unitPrice: r.line.deposit ?? (isRent ? o.deposit : 0) },
    qty: r.qty,
  }));
  return (
    <Card title="商品信息" extra={<span className="text-xs text-muted-foreground">{goodsSummary(all)}</span>}>
      {isDeposit ? (
        <DocLinesTable rows={depositRows} qtyLabel="数量" priceLabel="押金单价" />
      ) : (
        <DocLinesTable
          rows={rows}
          qtyLabel={b.statementLines?.length ? "本期对账数量" : "数量"}
          priceLabel={isRent ? "日租金" : "单价"}
          showOrdered={Boolean(b.statementLines?.length)}
        />
      )}
      {isRent && !isDeposit && (
        <p className="text-xs text-muted-foreground">租金按日租金 × 数量 × 对账周期天数计算，以结算金额为准。</p>
      )}
    </Card>
  );
}

function PaymentsCard({ bill: b }: { bill: Bill }) {
  return (
    <Card title="付款信息">
      <InfoGrid
        cols={3}
        rows={[
          ["付款方", b.payer],
          ["收款方", b.payee],
          ["已到账 / 结算金额", <span key="r" className="tabular-nums">{fmtMoney(b.paid)} / {fmtMoney(b.amount)}</span>],
        ]}
      />
      {b.payments.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted-foreground">暂无支付记录</p>
      ) : (
        <div className="overflow-x-auto rounded border border-border">
          <div className="grid min-w-[720px] grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_1fr_80px_100px_1fr_80px] bg-muted/50 px-4 py-2 text-xs text-muted-foreground">
            <span>支付单号</span>
            <span>流水 / 凭证号</span>
            <span>时间</span>
            <span>方式</span>
            <span>支付凭证</span>
            <span className="text-right">金额</span>
            <span className="text-right">状态</span>
          </div>
          {b.payments.map((p) => (
            <div key={p.no} className="grid min-w-[720px] grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_1fr_80px_100px_1fr_80px] items-center border-t border-border px-4 py-2.5 text-sm">
              <span className="font-mono text-xs">{p.no}</span>
              <span className="truncate font-mono text-xs text-muted-foreground">{p.ref ?? "—"}</span>
              <span className="text-xs text-muted-foreground">{p.at}</span>
              <span className="text-xs">{p.method}</span>
              <span className="text-xs">
                {p.method === "线下支付" ? <VoucherPreview voucher={p.voucher} size="sm" /> : <span className="text-muted-foreground">无需凭证</span>}
              </span>
              <span className="text-right font-medium tabular-nums">{fmtMoney(p.amount)}</span>
              <span className="text-right">
                {p.state === "已到账" ? (
                  <Tag className="bg-emerald-50 text-emerald-700 ring-emerald-200">已到账</Tag>
                ) : (
                  <Tag className="bg-amber-50 text-amber-700 ring-amber-200">待确认</Tag>
                )}
              </span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function InvoiceCard({ bill: b, role, onIssue, onRequest }: { bill: Bill; role: OrderRole; onIssue: () => void; onRequest: () => void }) {
  const inv = b.invoice;
  const acts = billActions(b, role);
  return (
    <Card
      title="开票信息"
      extra={
        <span className="flex items-center gap-2">
          <InvoiceStageTag bill={b} />
          {acts.canIssue && (
            <Button size="sm" className={PRIMARY_BTN} onClick={onIssue}>
              开具发票
            </Button>
          )}
          {acts.canRequest && (
            <Button size="sm" variant="outline" onClick={onRequest}>
              申请开票
            </Button>
          )}
        </span>
      }
    >
      {inv.stage === "issued" ? (
        <InfoGrid
          rows={[
            ["发票类型", inv.type ?? "—"],
            ["发票号码", <span key="n" className="font-mono">{inv.no ?? "—"}</span>],
            ["开票日期", inv.issuedAt ?? "—"],
            ["购买方", inv.title ?? b.payer],
            ["税号", <span key="t" className="font-mono text-xs">{inv.taxId ?? invoiceProfileOf(b.payer).taxId ?? "—"}</span>],
            ["开票金额", <span key="a" className="font-medium tabular-nums">{fmtMoney(inv.amount ?? b.amount)}</span>],
            ["销售方", b.payee],
            ["发票文件", inv.file ? <span key="f" className="inline-flex items-center gap-1 text-[#1890ff]"><FileText className="size-3.5" aria-hidden />{inv.file.name}</span> : "电子发票已推送至接收邮箱"],
            ["备注", inv.note ?? "—"],
          ]}
        />
      ) : inv.stage === "requested" ? (
        <>
          <p className="text-xs text-muted-foreground">付款方已于 {inv.requestedAt} 提交开票申请，等待 {b.payee} 开具。</p>
          <InfoGrid
            rows={[
              ["申请类型", inv.type ?? "—"],
              ["抬头", inv.title ?? "—"],
              ["税号", <span key="t" className="font-mono text-xs">{inv.taxId ?? "—"}</span>],
              ["开户行及账号", inv.bankInfo ?? "—"],
              ["地址电话", inv.address ?? "—"],
              ["接收邮箱", inv.email ?? "—"],
            ]}
          />
        </>
      ) : inv.stage === "pending" ? (
        <p className="text-xs leading-relaxed text-muted-foreground">
          {b.type === "代理结算"
            ? `代理结算单已确认，${b.payee}（委托商家）可按底价货款 + 转付运费向 ${b.payer}（服务商）开具发票。`
            : b.order.payTerm === "货到付款"
              ? `货到付款（先货后款）订单：对账单已由买/租方确认，${b.payee} 即可开具发票，无需等待款项到账。`
              : `先款后货订单：款项已到账，${b.payee} 可开具发票。`}
          开票金额默认为结算金额 {fmtMoney(inv.amount ?? b.amount)}。
        </p>
      ) : (
        <p className="text-xs leading-relaxed text-muted-foreground">{inv.lockReason ?? (inv.stage === "none" ? "订单下单时约定不开票。" : "—")}</p>
      )}
    </Card>
  );
}

/* =====================================================================
 * 结算单详情（页内打开）
 * ===================================================================== */

export function BillDetailPage({
  bill: b,
  role,
  onBack,
  onOpenOrder,
  onPay,
  onConfirm,
  onIssue,
  onRequest,
}: {
  bill: Bill;
  role: OrderRole;
  onBack: () => void;
  onOpenOrder: () => void;
  onPay: () => void;
  onConfirm: () => void;
  onIssue: () => void;
  onRequest: () => void;
}) {
  const acts = billActions(b, role);
  return (
    <div className="flex flex-col gap-4">
      <SettlePageBar
        title="结算单详情"
        bill={b}
        onBack={onBack}
        extra={
          <span className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={onOpenOrder}>
              查看订单
            </Button>
            {acts.canConfirm && (
              <Button size="sm" className={PRIMARY_BTN} onClick={onConfirm}>
                确认到账
              </Button>
            )}
            {acts.canPay && (
              <Button size="sm" className={PRIMARY_BTN} onClick={onPay}>
                支付 {fmtMoney(acts.remaining)}
              </Button>
            )}
          </span>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-4">
          <BillInfoCard bill={b} />
          <BillGoodsCard bill={b} />
          <InvoiceCard bill={b} role={role} onIssue={onIssue} onRequest={onRequest} />
          <PaymentsCard bill={b} />
        </div>
        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card title="结算摘要">
            <InfoGrid
              cols={2}
              rows={[
                ["方向", b.direction === "receivable" ? "应收" : "应付"],
                ["对方", b.party],
                ["结算金额", fmtMoney(b.amount)],
                ["已到账", fmtMoney(b.paid)],
              ]}
            />
            <div className="flex items-baseline justify-between border-t border-border pt-3">
              <span className="text-xs text-muted-foreground">未结金额</span>
              <span className="text-lg font-semibold tabular-nums">{fmtMoney(Math.max(acts.remaining, 0))}</span>
            </div>
          </Card>
          <Card title="流转记录">
            {b.events.length === 0 ? (
              <p className="py-2 text-xs text-muted-foreground">结算单内暂无操作记录，订单履约过程中的记录请在订单详情查看。</p>
            ) : (
              <Timeline items={b.events} />
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}

/* =====================================================================
 * 支付结算单
 * ===================================================================== */

export type BillPaySubmit = {
  amount: number;
  method: PayMethod;
  channel?: string;
  payer: string;
  ref: string;
  voucher?: PaymentVoucher;
  note?: string;
};

export function BillPayPage({ bill: b, role, onBack, onSubmit }: { bill: Bill; role: OrderRole; onBack: () => void; onSubmit: (v: BillPaySubmit) => void }) {
  const remaining = b.amount - b.paid;
  const [amountStr, setAmountStr] = useState(String(remaining));
  const [method, setMethod] = useState<PayMethod>(b.order.payMethod);
  const [channel, setChannel] = useState(CHANNELS[0]);
  const [payer, setPayer] = useState(meName(role));
  const [ref, setRef] = useState("");
  const [voucher, setVoucher] = useState<PaymentVoucher | null>(null);
  const [note, setNote] = useState("");
  const online = method === "在线支付";
  const amount = Number(amountStr);
  const amountOk = amount > 0 && amount <= remaining;
  const valid = amountOk && payer.trim() && (online || (ref.trim() && voucher));
  const payeeTitle = b.type === "代理结算" ? "委托商家" : b.order.provider ? "服务商" : "商家";

  return (
    <div className="flex flex-col gap-4">
      <SettlePageBar title="支付结算单" bill={b} onBack={onBack} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-4">
          <BillInfoCard bill={b} />

          <Card title="支付方式">
            <div role="radiogroup" aria-label="支付方式" className="flex flex-col gap-3 sm:flex-row">
              <ModeOption active={online} icon={CreditCard} title="在线支付" desc="通过企业网银 / 支付宝 / 微信即时支付，到账后结算单自动结清。" onClick={() => setMethod("在线支付")} />
              <ModeOption active={!online} icon={Landmark} title="线下支付" desc={`线下向收款账户转账后登记流水与凭证，${payeeTitle}确认到账后结清。`} onClick={() => setMethod("线下支付")} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <DialogField label="本次支付金额" required hint={b.paid > 0 ? `已到账 ${fmtMoney(b.paid)}，本次最多 ${fmtMoney(remaining)}` : "支持分笔支付，不得超过未结金额"}>
                <DialogInput label="本次支付金额" type="number" prefix="¥" value={amountStr} onChange={setAmountStr} invalid={!amountOk} />
              </DialogField>
              <DialogField label="付款方" required>
                <DialogInput label="付款方" value={payer} onChange={setPayer} />
              </DialogField>
            </div>
            {online ? (
              <DialogField label="支付渠道" required>
                <select aria-label="支付渠道" value={channel} onChange={(e) => setChannel(e.target.value)} className={INPUT_CLS}>
                  {CHANNELS.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </DialogField>
            ) : (
              <>
                <div className="rounded border border-border bg-muted/30 px-4 py-3 text-sm">
                  <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
                    <Banknote className="size-4" />
                    收款账户
                  </div>
                  <InfoGrid rows={[["户名", b.payee], ["开户行", RECEIVER.bank], ["账号", <span key="acc" className="font-mono">{RECEIVER.account}</span>]]} />
                </div>
                <DialogField label="转账流水号" required hint={`银行回单上的交易流水号，供${payeeTitle}核对到账`}>
                  <DialogInput label="转账流水号" value={ref} onChange={setRef} placeholder="如 CMB2024102600001" />
                </DialogField>
                <DialogField label="支付凭证" required hint="线下支付须上传银行回单或转账截图">
                  <VoucherUpload value={voucher} onChange={setVoucher} />
                </DialogField>
              </>
            )}
            <DialogField label="付款备注">
              <textarea aria-label="付款备注" value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="可选" className={TEXTAREA_CLS} />
            </DialogField>
          </Card>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card title="付款摘要">
            <InfoGrid
              cols={2}
              rows={[
                ["支付方式", online ? `在线支付 · ${channel}` : "线下支付"],
                ["收款方", b.payee],
                ["依据", b.id],
                ["付款后", amount >= remaining ? (b.type === "押金" ? "押金占用中" : "结算单结清") : "部分到账"],
              ]}
            />
            <div className="flex items-baseline justify-between border-t border-border pt-3">
              <span className="text-xs text-muted-foreground">本次支付</span>
              <span className="text-lg font-semibold tabular-nums">{fmtMoney(amountOk ? amount : 0)}</span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {online ? `支付成功后自动确认到账，无需${payeeTitle}再次确认。` : `登记后状态为「待确认到账」，${payeeTitle}确认后结算单更新。`}
              在结算单上发起的支付会同步到订单的支付记录，与订单内的支付入口互为补充。
            </p>
            <div className="flex flex-col gap-2">
              <Button
                className={PRIMARY_BTN}
                disabled={!valid}
                onClick={() =>
                  onSubmit({
                    amount,
                    method,
                    channel: online ? channel : undefined,
                    payer: payer.trim(),
                    ref: ref.trim(),
                    voucher: online ? undefined : (voucher ?? undefined),
                    note,
                  })
                }
              >
                {online ? `立即支付 ${fmtMoney(amountOk ? amount : 0)}` : "登记转账信息"}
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

/* =====================================================================
 * 确认到账（收款方）
 * ===================================================================== */

export function BillConfirmPage({ bill: b, onBack, onSubmit }: { bill: Bill; onBack: () => void; onSubmit: (paymentNo: string, v: { ref: string; note: string }) => void }) {
  const pending = b.payments.filter((p) => p.state === "待确认");
  const [no, setNo] = useState(pending[0]?.no ?? "");
  const [ref, setRef] = useState("");
  const [note, setNote] = useState("");
  const target = pending.find((p) => p.no === no);

  return (
    <div className="flex flex-col gap-4">
      <SettlePageBar title="确认到账" bill={b} onBack={onBack} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-4">
          <BillInfoCard bill={b} />
          <Card title="待确认的付款">
            {pending.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">没有待确认的付款</p>
            ) : (
              <div role="radiogroup" aria-label="待确认付款" className="flex flex-col gap-2">
                {pending.map((p) => (
                  <button
                    key={p.no}
                    type="button"
                    role="radio"
                    aria-checked={p.no === no}
                    onClick={() => setNo(p.no)}
                    className={cn(
                      "flex items-center justify-between rounded border px-4 py-3 text-left text-sm",
                      p.no === no ? "border-[#1890ff] bg-[#1890ff]/5" : "border-border hover:bg-muted/40",
                    )}
                  >
                    <span className="flex flex-col">
                      <span className="font-mono text-xs">{p.no}</span>
                      <span className="text-xs text-muted-foreground">
                        {p.at} · {p.method} · 流水 {p.ref ?? "—"}
                      </span>
                      <VoucherPreview voucher={p.voucher} size="sm" />
                    </span>
                    <span className="font-medium tabular-nums">{fmtMoney(p.amount)}</span>
                  </button>
                ))}
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <DialogField label="银行到账流水号" hint="可选，对账用">
                <DialogInput label="银行到账流水号" value={ref} onChange={setRef} />
              </DialogField>
              <DialogField label="备注">
                <DialogInput label="备注" value={note} onChange={setNote} />
              </DialogField>
            </div>
          </Card>
        </div>
        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card title="确认摘要">
            <InfoGrid cols={2} rows={[["付款方", b.payer], ["结算单", b.id], ["已到账", fmtMoney(b.paid)], ["本次确认", fmtMoney(target?.amount ?? 0)]]} />
            <div className="flex items-baseline justify-between border-t border-border pt-3">
              <span className="text-xs text-muted-foreground">确认后未结</span>
              <span className="text-lg font-semibold tabular-nums">{fmtMoney(Math.max(b.amount - b.paid - (target?.amount ?? 0), 0))}</span>
            </div>
            <div className="flex flex-col gap-2">
              <Button className={PRIMARY_BTN} disabled={!target} onClick={() => target && onSubmit(target.no, { ref: ref.trim(), note: note.trim() })}>
                确认到账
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

/* =====================================================================
 * 开具发票（收款方） / 申请开票（付款方）
 * ===================================================================== */

export type IssueInvoiceSubmit = Omit<InvoiceInfo, "stage" | "requestedAt">;

export function IssueInvoicePage({ bill: b, onBack, onSubmit }: { bill: Bill; onBack: () => void; onSubmit: (v: IssueInvoiceSubmit) => void }) {
  const inv = b.invoice;
  const profile = invoiceProfileOf(b.payer);
  const [type, setType] = useState<InvoiceType>(inv.type ?? "增值税专用发票");
  const [title, setTitle] = useState(inv.title ?? b.payer);
  const [taxId, setTaxId] = useState(inv.taxId ?? profile?.taxId ?? "");
  const [amountStr, setAmountStr] = useState(String(inv.amount ?? b.amount));
  const [no, setNo] = useState("");
  const [issuedAt, setIssuedAt] = useState(TODAY);
  const [email, setEmail] = useState(inv.email ?? profile?.email ?? "");
  const [file, setFile] = useState<Attachment | null>(null);
  const [note, setNote] = useState("");
  const amount = Number(amountStr);
  const valid = title.trim() && taxId.trim() && amount > 0 && amount <= b.amount && no.trim().length >= 8 && issuedAt;

  return (
    <div className="flex flex-col gap-4">
      <SettlePageBar title="开具发票" bill={b} onBack={onBack} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-4">
          <BillInfoCard bill={b} />
          {inv.stage === "requested" && (
            <div className="flex items-start gap-2 rounded-md border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-800">
              <Receipt className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                付款方于 {inv.requestedAt} 提交开票申请：{inv.type} · {inv.title} · 税号 {inv.taxId}
                {inv.bankInfo ? ` · ${inv.bankInfo}` : ""}
                {inv.address ? ` · ${inv.address}` : ""}。以下已按申请信息预填。
              </span>
            </div>
          )}
          <Card title="发票信息">
            <div className="grid gap-4 sm:grid-cols-2">
              <DialogField label="发票类型" required>
                <select aria-label="发票类型" value={type} onChange={(e) => setType(e.target.value as InvoiceType)} className={INPUT_CLS}>
                  {invoiceTypes.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </DialogField>
              <DialogField label="开票金额（含税）" required hint={`不超过结算金额 ${fmtMoney(b.amount)}`}>
                <DialogInput label="开票金额" type="number" prefix="¥" value={amountStr} onChange={setAmountStr} invalid={!(amount > 0 && amount <= b.amount)} />
              </DialogField>
              <DialogField label="购买方抬头" required>
                <DialogInput label="购买方抬头" value={title} onChange={setTitle} />
              </DialogField>
              <DialogField label="购买方税号" required>
                <DialogInput label="购买方税号" value={taxId} onChange={setTaxId} />
              </DialogField>
              <DialogField label="发票号码" required hint="税控系统开具后回填，20 位数电发票号码">
                <DialogInput label="发票号码" value={no} onChange={setNo} placeholder="如 03100024110000123456" />
              </DialogField>
              <DialogField label="开票日期" required>
                <input aria-label="开票日期" type="date" value={issuedAt} onChange={(e) => setIssuedAt(e.target.value)} className={INPUT_CLS} />
              </DialogField>
              <DialogField label="接收邮箱" hint="电子发票推送地址">
                <DialogInput label="接收邮箱" value={email} onChange={setEmail} />
              </DialogField>
            </div>
            <DialogField label="发票文件" hint="上传 PDF / OFD / 图片版发票，供付款方下载（可选）">
              <VoucherUpload value={file} onChange={setFile} hint="支持 PDF / OFD / JPG / PNG，单个文件不超过 10MB。" />
            </DialogField>
            <DialogField label="备注">
              <textarea aria-label="备注" value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="可选，如货物或应税劳务名称、税率说明" className={TEXTAREA_CLS} />
            </DialogField>
          </Card>
        </div>
        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card title="开票摘要">
            <InfoGrid cols={2} rows={[["销售方", b.payee], ["购买方", title || "—"], ["发票类型", type], ["开票日期", issuedAt]]} />
            <div className="flex items-baseline justify-between border-t border-border pt-3">
              <span className="text-xs text-muted-foreground">开票金额</span>
              <span className="text-lg font-semibold tabular-nums">{fmtMoney(amount > 0 ? amount : 0)}</span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {b.order.payTerm === "货到付款" && b.type !== "代理结算"
                ? "货到付款（先货后款）：对账确认即视为交易金额确定，可先开票后收款。"
                : b.type === "代理结算"
                  ? "委托商家按底价货款 + 转付运费向服务商开票；服务商留存的服务费由服务商另行向买方开票。"
                  : "先款后货：款项已到账，按实际到账金额开票。"}
            </p>
            <div className="flex flex-col gap-2">
              <Button
                className={PRIMARY_BTN}
                disabled={!valid}
                onClick={() =>
                  onSubmit({
                    type,
                    title: title.trim(),
                    taxId: taxId.trim(),
                    amount,
                    no: no.trim(),
                    issuedAt,
                    email: email.trim() || undefined,
                    file: file ?? undefined,
                    note: note.trim() || undefined,
                    bankInfo: inv.bankInfo,
                    address: inv.address,
                  })
                }
              >
                确认开票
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

export type RequestInvoiceSubmit = Omit<InvoiceInfo, "stage" | "requestedAt" | "no" | "issuedAt" | "file">;

export function RequestInvoicePage({ bill: b, role, onBack, onSubmit }: { bill: Bill; role: OrderRole; onBack: () => void; onSubmit: (v: RequestInvoiceSubmit) => void }) {
  const me = meName(role);
  const profile = invoiceProfileOf(me);
  const [type, setType] = useState<InvoiceType>("增值税专用发票");
  const [title, setTitle] = useState(me);
  const [taxId, setTaxId] = useState(profile?.taxId ?? "");
  const [bankInfo, setBankInfo] = useState(profile?.bank ?? "");
  const [address, setAddress] = useState(profile?.address ?? "");
  const [email, setEmail] = useState(profile?.email ?? "");
  const [note, setNote] = useState("");
  const special = type === "增值税专用发票";
  const valid = title.trim() && taxId.trim() && email.trim() && (!special || (bankInfo.trim() && address.trim()));

  return (
    <div className="flex flex-col gap-4">
      <SettlePageBar title="申请开票" bill={b} onBack={onBack} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-4">
          <BillInfoCard bill={b} />
          <Card title="开票信息">
            <div className="grid gap-4 sm:grid-cols-2">
              <DialogField label="发票类型" required>
                <select aria-label="发票类型" value={type} onChange={(e) => setType(e.target.value as InvoiceType)} className={INPUT_CLS}>
                  {invoiceTypes.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </DialogField>
              <DialogField label="接收邮箱" required>
                <DialogInput label="接收邮箱" value={email} onChange={setEmail} />
              </DialogField>
              <DialogField label="发票抬头" required>
                <DialogInput label="发票抬头" value={title} onChange={setTitle} />
              </DialogField>
              <DialogField label="纳税人识别号" required>
                <DialogInput label="纳税人识别号" value={taxId} onChange={setTaxId} />
              </DialogField>
              <DialogField label="开户行及账号" required={special} hint={special ? "专用发票必填" : "可选"}>
                <DialogInput label="开户行及账号" value={bankInfo} onChange={setBankInfo} />
              </DialogField>
              <DialogField label="地址、电话" required={special} hint={special ? "专用发票必填" : "可选"}>
                <DialogInput label="地址、电话" value={address} onChange={setAddress} />
              </DialogField>
            </div>
            <DialogField label="备注">
              <textarea aria-label="备注" value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="可选，如要求的开票品名、寄送地址" className={TEXTAREA_CLS} />
            </DialogField>
          </Card>
        </div>
        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card title="申请摘要">
            <InfoGrid cols={2} rows={[["开票方", b.payee], ["抬头", title || "—"], ["发票类型", type], ["结算单", b.id]]} />
            <div className="flex items-baseline justify-between border-t border-border pt-3">
              <span className="text-xs text-muted-foreground">申请开票金额</span>
              <span className="text-lg font-semibold tabular-nums">{fmtMoney(b.invoice.amount ?? b.amount)}</span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">提交后由 {b.payee} 按申请信息开具，开票完成后可在结算单中查看与下载。</p>
            <div className="flex flex-col gap-2">
              <Button
                className={PRIMARY_BTN}
                disabled={!valid}
                onClick={() =>
                  onSubmit({
                    type,
                    title: title.trim(),
                    taxId: taxId.trim(),
                    bankInfo: bankInfo.trim() || undefined,
                    address: address.trim() || undefined,
                    email: email.trim(),
                    note: note.trim() || undefined,
                    amount: b.invoice.amount ?? b.amount,
                  })
                }
              >
                提交申请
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
