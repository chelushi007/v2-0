"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DialogField, DialogInput, PRIMARY_BTN } from "@/components/goods-list";
import {
  Card,
  InfoGrid,
  INPUT_CLS,
  OrderInfoCard,
  OrderLinesCard,
  PageBar,
  TEXTAREA_CLS,
} from "@/components/sale-page-shared";
import { VoucherPreview } from "@/components/payment-voucher";
import {
  fmtMoney,
  pendingPayment,
  saleAmount,
  type SaleOrder,
} from "@/lib/orders-data";

const TODAY = new Date().toISOString().slice(0, 10);

export type SaleConfirmPaidSubmit = {
  amount: number;
  receivedAt: string;
  ref: string;
  note: string;
};

/** 商家确认收款：以当前页打开，核对买方登记的付款信息后确认到账 */
export function SaleConfirmPaidPage({
  order: o,
  onBack,
  onSubmit,
}: {
  order: SaleOrder;
  onBack: () => void;
  onSubmit: (v: SaleConfirmPaidSubmit) => void;
}) {
  const pending = pendingPayment(o);
  const latest = o.statements?.[o.statements.length - 1];
  const due = pending?.amount ?? latest?.amount ?? o.statementAmount ?? saleAmount(o);
  const [amount, setAmount] = useState(String(due));
  const [receivedAt, setReceivedAt] = useState(
    pending?.at ? pending.at.slice(0, 10) : TODAY,
  );
  const [ref, setRef] = useState(pending?.ref ?? "");
  const [note, setNote] = useState("");

  const received = Number(amount) || 0;
  const diff = received - due;
  const valid = received > 0 && receivedAt.length > 0;

  return (
    <div className="flex flex-col gap-4">
      <PageBar title="确认收款" order={o} onBack={onBack} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-4">
          <OrderInfoCard order={o} amountLabel="应收金额" />
          <OrderLinesCard order={o} amountLabel="应收金额" />

          <Card title="买方付款登记">
            {pending ? (
              <div className="flex flex-col gap-3">
                <InfoGrid
                  cols={2}
                  rows={[
                    ["付款单号", <span key="no" className="font-mono">{pending.no}</span>],
                    ["付款方式", pending.method],
                    ["付款时间", pending.at],
                    ["付款金额", fmtMoney(pending.amount)],
                    ["转账流水号", <span key="ref" className="font-mono">{pending.ref ?? "—"}</span>],
                    ["对应对账单", pending.statementNo ?? "—"],
                  ]}
                />
                {pending.method === "线下支付" && (
                  <div className="flex flex-col gap-1.5 border-t border-border pt-3">
                    <span className="text-xs text-muted-foreground">支付凭证</span>
                    <VoucherPreview voucher={pending.voucher} />
                  </div>
                )}
              </div>
            ) : (
              <div
                role="status"
                className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800"
              >
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                买方尚未在线登记付款。若已通过线下渠道收到款项，请在下方登记实收金额与凭证号后确认。
              </div>
            )}
          </Card>

          <Card title="实收登记">
            <div className="grid gap-4 sm:grid-cols-2">
              <DialogField label="实收金额" required hint={`应收 ${fmtMoney(due)}`}>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">
                    ¥
                  </span>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    aria-label="实收金额"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className={cn(INPUT_CLS, "w-full pl-7 tabular-nums")}
                  />
                </div>
              </DialogField>
              <DialogField label="到账日期" required>
                <input
                  type="date"
                  aria-label="到账日期"
                  value={receivedAt}
                  max={TODAY}
                  onChange={(e) => setReceivedAt(e.target.value)}
                  className={cn(INPUT_CLS, "tabular-nums")}
                />
              </DialogField>
              <div className="sm:col-span-2">
                <DialogField label="收款凭证 / 流水号">
                  <DialogInput
                    label="收款凭证 / 流水号"
                    value={ref}
                    onChange={setRef}
                    placeholder="银行流水号或收据编号"
                  />
                </DialogField>
              </div>
              <div className="sm:col-span-2">
                <DialogField label="备注">
                  <textarea
                    aria-label="备注"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={3}
                    placeholder="如：差额为银行手续费，已与买方确认"
                    className={TEXTAREA_CLS}
                  />
                </DialogField>
              </div>
            </div>
            {diff !== 0 && received > 0 && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800"
              >
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                实收金额与应收金额相差 {fmtMoney(Math.abs(diff))}（{diff > 0 ? "多收" : "少收"}），请在备注中说明原因。
              </div>
            )}
          </Card>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card title="收款摘要">
            <InfoGrid
              cols={2}
              rows={[
                ["付款方", o.buyer],
                ["履约方式", o.payTerm],
                ["付款方式", pending?.method ?? o.payMethod],
                ["到账日期", receivedAt || "—"],
              ]}
            />
            <div className="flex flex-col gap-1 border-t border-border pt-3">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-muted-foreground">应收金额</span>
                <span className="tabular-nums">{fmtMoney(due)}</span>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-muted-foreground">实收金额</span>
                <span className="text-lg font-semibold tabular-nums">{fmtMoney(received)}</span>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {o.payTerm === "先款后货"
                ? "确认后订单转「待发货」，请及时安排发货。"
                : "确认后本期货款结清，订单转「已完成」。"}
            </p>
            <div className="flex flex-col gap-2">
              <Button
                className={PRIMARY_BTN}
                disabled={!valid}
                onClick={() =>
                  onSubmit({ amount: received, receivedAt, ref: ref.trim(), note: note.trim() })
                }
              >
                <CheckCircle2 data-icon="inline-start" />
                确认收款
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
