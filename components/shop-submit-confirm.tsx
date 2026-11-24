'use client'

import { useState } from 'react'
import { Store } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export type SubmitCheckItem = { label: string; ok: boolean }

/**
 * 店铺提交开店审核 / 驳回后重新提交的二次确认：
 * 列出提交条件自检结果，已驳回时回显上次审核意见，勾选确认后方可提交。
 */
export function ShopSubmitConfirmDialog({
  shopName,
  isResubmit,
  rejection,
  checklist,
  onCancel,
  onConfirm,
}: {
  shopName: string
  isResubmit: boolean
  rejection?: { by?: string; at: string; opinion: string }
  checklist: SubmitCheckItem[]
  onCancel: () => void
  onConfirm: () => void
}) {
  const [agreed, setAgreed] = useState(false)
  const missing = checklist.filter((c) => !c.ok)
  const canConfirm = agreed && missing.length === 0

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="presentation">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="submit-shop-title"
        aria-describedby="submit-shop-desc"
        className="w-full max-w-[480px] rounded-md bg-card p-6 shadow-xl"
      >
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-[#1890ff]/10 text-[#1890ff]">
            <Store className="size-4" aria-hidden />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <h3 id="submit-shop-title" className="text-base font-semibold">
              {isResubmit ? '确认重新提交审核？' : '确认提交开店审核？'}
            </h3>
            <p id="submit-shop-desc" className="text-sm leading-relaxed text-muted-foreground">
              {isResubmit
                ? `「${shopName}」将再次提交平台运营审核，请确认已按审核意见完成修改。`
                : `「${shopName}」提交后进入审核中，审核期间仅可补充资料，无法撤回。请确认当前草稿满足以下提交条件。`}
            </p>
          </div>
        </div>

        {isResubmit && rejection && (
          <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-xs leading-relaxed text-red-700">
            <div className="mb-1 font-medium">
              上次驳回意见{rejection.by ? `（${rejection.by}）` : ''}
              <span className="ml-2 font-normal text-red-600/80">{rejection.at}</span>
            </div>
            {rejection.opinion}
          </div>
        )}

        <ul className="mt-4 flex flex-col gap-1.5 rounded-md border border-border bg-muted/30 px-3 py-2.5 text-xs" aria-label="提交条件自检">
          {checklist.map((item) => (
            <li key={item.label} className={cn('flex items-center gap-2', item.ok ? 'text-foreground' : 'text-red-600')}>
              <span
                className={cn(
                  'inline-flex size-4 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ring-1 ring-inset',
                  item.ok ? 'bg-emerald-50 text-emerald-600 ring-emerald-200' : 'bg-red-50 text-red-600 ring-red-200',
                )}
                aria-hidden
              >
                {item.ok ? '✓' : '!'}
              </span>
              {item.label}
              {!item.ok && <span className="text-muted-foreground">（未满足，请先编辑店铺补充）</span>}
            </li>
          ))}
        </ul>

        <label className="mt-4 flex cursor-pointer items-start gap-2 text-sm">
          <input type="checkbox" className="mt-0.5 size-4 accent-[#1890ff]" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
          <span className="leading-relaxed">
            {isResubmit ? '我已按审核意见完成修改，确认资料真实有效并满足重新提交条件' : '我已核对店铺资料，确认当前草稿满足开店审核提交条件'}
          </span>
        </label>

        <div className="mt-6 flex items-center justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onCancel}>
            取消
          </Button>
          <Button size="sm" className="bg-[#1890ff] hover:bg-[#1890ff]/90" disabled={!canConfirm} onClick={onConfirm}>
            {isResubmit ? '确认重新提交' : '确认提交审核'}
          </Button>
        </div>
      </div>
    </div>
  )
}
