'use client'

import { useId } from 'react'
import { AlertTriangle, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DEFAULT_SHOP_DEPOSIT, type ShopDeposit } from '@/components/shop-deposit-page'

/** 店铺是否仍需缴纳开店保证金（未缴纳视为需缴纳；缴纳待确认与已缴纳均不拦截） */
export function depositUnpaid(deposit?: ShopDeposit) {
  return (deposit ?? DEFAULT_SHOP_DEPOSIT).status === 'unpaid'
}

/** 上架拦截提醒：店铺开店已审批通过但尚未缴纳保证金，需先缴纳再上架 */
export function DepositReminderDialog({
  shopName,
  deposit,
  goodsName,
  action = '上架',
  onClose,
  onGoPay,
}: {
  shopName: string
  deposit?: ShopDeposit
  goodsName: string
  /** 被拦截的操作：上架 / 委托 */
  action?: '上架' | '委托'
  onClose: () => void
  /** 跳转至店铺管理缴纳保证金；未提供时仅可关闭 */
  onGoPay?: () => void
}) {
  const titleId = useId()
  const descId = useId()
  const d = deposit ?? DEFAULT_SHOP_DEPOSIT
  const remain = Math.max(d.required - d.paid, 0)
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="presentation">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className="flex w-full max-w-[460px] flex-col rounded-md bg-card shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <h3 id={titleId} className="text-base font-semibold">
            请先缴纳开店保证金
          </h3>
          <button
            type="button"
            aria-label="关闭"
            onClick={onClose}
            className="rounded p-1 text-muted-foreground hover:bg-muted"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <div id={descId} className="flex flex-col gap-4 p-5 text-sm">
          <div className="flex items-start gap-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-900">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden />
            <p className="leading-relaxed">
              店铺「{shopName}」开店申请已审批通过，但尚未缴纳平台开店保证金，待运营商品暂不能{action}。
              缴纳并经平台确认后，方可{action === '委托' ? '将「' + goodsName + '」委托给服务商运营' : '提交「' + goodsName + '」的上架申请'}。
            </p>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted-foreground">所属店铺</dt>
            <dd className="font-medium">{shopName}</dd>
            <dt className="text-muted-foreground">应缴金额</dt>
            <dd className="font-medium tabular-nums">¥ {d.required.toLocaleString()}</dd>
            <dt className="text-muted-foreground">待缴金额</dt>
            <dd className="font-semibold tabular-nums text-destructive">¥ {remain.toLocaleString()}</dd>
          </dl>
          <p className="text-xs text-muted-foreground">
            保证金为一次性缴纳，可在「店铺管理」列表的操作列中选择「缴纳保证金」完成支付。
          </p>
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-3">
          <Button type="button" variant="outline" onClick={onClose}>
            稍后缴纳
          </Button>
          {onGoPay && (
            <Button type="button" onClick={onGoPay}>
              前往缴纳保证金
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
