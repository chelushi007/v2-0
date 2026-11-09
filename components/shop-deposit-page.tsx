'use client'

import { useState } from 'react'
import { ArrowLeft, CheckCircle2, Landmark, Paperclip, ShieldCheck, Wallet } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export type ShopDeposit = {
  /** 平台规定应缴金额（一次性缴纳） */
  required: number
  /** 已缴金额 */
  paid: number
  status: 'unpaid' | 'paid' | 'reviewing'
  paidAt?: string
  /** 平台收款流水号 */
  serialNo?: string
  method?: '对公转账' | '在线支付'
}

export const DEFAULT_SHOP_DEPOSIT: ShopDeposit = { required: 20000, paid: 0, status: 'unpaid' }

export const depositStatusMeta: Record<ShopDeposit['status'], { label: string; className: string }> = {
  unpaid: { label: '待缴纳', className: 'bg-amber-50 text-amber-700 ring-amber-200' },
  reviewing: { label: '到账确认中', className: 'bg-[#1890ff]/10 text-[#1890ff] ring-[#1890ff]/30' },
  paid: { label: '已缴纳', className: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
}

const fmtMoney = (n: number) => n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** 店铺详情中的保证金信息：已缴纳 / 到账确认中时展示金额与缴纳流水，未缴纳时不渲染（由操作列提供缴纳入口） */
export function ShopDepositSummary({ deposit, className }: { deposit?: ShopDeposit; className?: string }) {
  const d = deposit ?? DEFAULT_SHOP_DEPOSIT
  if (d.status === 'unpaid') return null
  const meta = depositStatusMeta[d.status]
  return (
    <section className={cn('rounded-md border border-border bg-card', className)} aria-label="店铺保证金">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-5 py-3">
        <ShieldCheck className="size-4 text-[#1890ff]" aria-hidden />
        <h3 className="text-sm font-medium">店铺保证金</h3>
        <span className={cn('rounded px-1.5 text-[11px] leading-5 ring-1 ring-inset', meta.className)}>{meta.label}</span>
        {d.status === 'reviewing' && <span className="text-xs text-muted-foreground">平台确认到账后状态更新为「已缴纳」</span>}
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 px-5 py-4 text-sm md:grid-cols-4">
        <div className="flex flex-col gap-1">
          <dt className="text-xs text-muted-foreground">已缴金额</dt>
          <dd className="text-lg font-semibold tabular-nums">¥ {fmtMoney(d.paid)}</dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-xs text-muted-foreground">应缴金额</dt>
          <dd className="tabular-nums">¥ {fmtMoney(d.required)}</dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-xs text-muted-foreground">缴纳方式 / 时间</dt>
          <dd className="tabular-nums">
            {d.method ?? '—'} · {d.paidAt ?? '—'}
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-xs text-muted-foreground">收款流水号</dt>
          <dd className="font-mono text-xs">{d.serialNo ?? '—'}</dd>
        </div>
      </dl>
    </section>
  )
}

/** 缴纳店铺保证金：开店审核通过后一次性缴纳；支持对公转账（上传回单，平台确认到账）或在线支付（即时到账） */
export function ShopDepositPage({
  shop,
  onBack,
  onPaid,
}: {
  shop: { id: string; name: string; unit: string[]; categories: string[]; deposit?: ShopDeposit }
  onBack: () => void
  onPaid: (deposit: ShopDeposit) => void
}) {
  const current = shop.deposit ?? DEFAULT_SHOP_DEPOSIT
  const [method, setMethod] = useState<ShopDeposit['method']>('对公转账')
  const [payer, setPayer] = useState(shop.unit[shop.unit.length - 1] ?? '')
  const [payerAccount, setPayerAccount] = useState('')
  const [voucher, setVoucher] = useState<string | null>(null)
  const [remark, setRemark] = useState('')
  const [done, setDone] = useState<ShopDeposit | null>(null)

  const canSubmit = method === '在线支付' || (payer.trim() && voucher)

  const submit = () => {
    const now = new Date()
    const at = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`
    const serialNo = `BZJ${now.toISOString().slice(0, 10).replace(/-/g, '')}${String(Math.floor(Math.random() * 9000) + 1000)}`
    const next: ShopDeposit = {
      ...current,
      paid: current.required,
      status: method === '在线支付' ? 'paid' : 'reviewing',
      paidAt: at,
      serialNo,
      method,
    }
    setDone(next)
    onPaid(next)
  }

  if (done) {
    return (
      <div className="flex flex-col gap-4">
        <Button variant="ghost" size="sm" className="self-start" onClick={onBack}>
          <ArrowLeft data-icon="inline-start" />
          返回店铺列表
        </Button>
        <div className="flex flex-col items-center gap-3 rounded-md border border-border bg-card px-6 py-10 text-center">
          <CheckCircle2 className="size-10 text-emerald-500" aria-hidden />
          <h2 className="text-lg font-semibold">{done.status === 'paid' ? '保证金已缴纳' : '缴纳凭证已提交'}</h2>
          <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
            {done.status === 'paid'
              ? `已通过在线支付缴纳 ¥${fmtMoney(done.paid)}，平台已确认到账，店铺可正常上架经营。`
              : '已提交对公转账凭证，平台财务将在 1 个工作日内核对到账；在此期间店铺可继续完善信息。'}
          </p>
          <dl className="grid w-full max-w-md grid-cols-2 gap-x-6 gap-y-2 rounded bg-muted/40 px-4 py-3 text-left text-sm">
            <dt className="text-xs text-muted-foreground">店铺</dt>
            <dd className="truncate">{shop.name}</dd>
            <dt className="text-xs text-muted-foreground">缴纳金额</dt>
            <dd className="tabular-nums">¥{fmtMoney(done.paid)}</dd>
            <dt className="text-xs text-muted-foreground">缴纳方式</dt>
            <dd>{done.method}</dd>
            <dt className="text-xs text-muted-foreground">平台流水号</dt>
            <dd className="font-mono text-xs">{done.serialNo}</dd>
          </dl>
          <Button className="bg-[#1890ff] hover:bg-[#1890ff]/90" onClick={onBack}>
            返回店铺列表
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <Button variant="ghost" size="sm" className="self-start" onClick={onBack}>
        <ArrowLeft data-icon="inline-start" />
        返回店铺列表
      </Button>

      <div className="flex items-start gap-2 rounded border border-sky-200 bg-sky-50 px-3 py-2 text-xs leading-5 text-sky-800">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span>店铺保证金在开店审核通过后一次性缴纳，由平台统一托管，用于保障交易履约与售后赔付；缴纳后店铺方可上架商品。</span>
      </div>

      <section className="flex flex-col gap-3 rounded-md border border-border bg-card p-4">
        <h2 className="text-sm font-semibold">缴纳信息</h2>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
          <div className="flex flex-col gap-0.5 sm:col-span-2">
            <dt className="text-xs text-muted-foreground">店铺</dt>
            <dd className="truncate font-medium">{shop.name}</dd>
            <dd className="font-mono text-xs text-muted-foreground">{shop.id}</dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">主类目</dt>
            <dd>{shop.categories[0] ?? '—'}</dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">缴纳主体</dt>
            <dd className="truncate">{shop.unit[shop.unit.length - 1]}</dd>
          </div>
        </dl>

        <div className="flex items-baseline gap-3 rounded bg-muted/40 px-4 py-3 text-sm">
          <span className="text-xs text-muted-foreground">应缴保证金</span>
          <span className="text-xl font-semibold tabular-nums text-[#1890ff]">¥{fmtMoney(current.required)}</span>
          <span className="text-xs text-muted-foreground">一次性缴纳</span>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-muted-foreground">
            缴纳方式 <span className="text-red-500">*</span>
          </span>
          <div role="radiogroup" aria-label="缴纳方式" className="grid grid-cols-2 gap-2">
            {(
              [
                { v: '对公转账', icon: Landmark, desc: '上传银行转账回单，由平台财务确认到账' },
                { v: '在线支付', icon: Wallet, desc: '企业网银 / 银企直联在线支付，即时到账' },
              ] as const
            ).map((m) => {
              const active = method === m.v
              return (
                <button
                  key={m.v}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setMethod(m.v)}
                  className={cn(
                    'flex items-start gap-2 rounded border px-3 py-2.5 text-left transition-colors',
                    active ? 'border-[#1890ff] bg-[#1890ff]/5' : 'border-border hover:border-[#1890ff]/50',
                  )}
                >
                  <m.icon className={cn('mt-0.5 size-4 shrink-0', active ? 'text-[#1890ff]' : 'text-muted-foreground')} aria-hidden />
                  <span className="flex flex-col gap-0.5">
                    <span className={cn('text-sm font-medium', active && 'text-[#1890ff]')}>{m.v}</span>
                    <span className="text-xs leading-4 text-muted-foreground">{m.desc}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {method === '对公转账' ? (
          <div className="grid gap-4 md:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="text-xs text-muted-foreground">
                付款单位 <span className="text-red-500">*</span>
              </span>
              <input
                value={payer}
                onChange={(e) => setPayer(e.target.value)}
                className="h-9 rounded border border-border bg-background px-3 text-sm outline-none focus:border-[#1890ff]"
                placeholder="与转账付款户名一致"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="text-xs text-muted-foreground">付款账号</span>
              <input
                value={payerAccount}
                onChange={(e) => setPayerAccount(e.target.value)}
                className="h-9 rounded border border-border bg-background px-3 text-sm outline-none focus:border-[#1890ff]"
                placeholder="便于财务核对到账"
              />
            </label>
            <div className="flex flex-col gap-1.5 text-sm md:col-span-2">
              <span className="text-xs text-muted-foreground">
                转账回单 <span className="text-red-500">*</span>
              </span>
              {voucher ? (
                <div className="flex h-9 items-center justify-between rounded border border-border bg-muted/30 px-3 text-sm">
                  <span className="flex items-center gap-1.5 truncate">
                    <Paperclip className="size-3.5 text-muted-foreground" aria-hidden />
                    {voucher}
                  </span>
                  <button type="button" onClick={() => setVoucher(null)} className="text-xs text-muted-foreground hover:text-foreground">
                    移除
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setVoucher(`转账回单_${shop.id}.pdf`)}
                  className="flex h-9 items-center justify-center gap-1.5 rounded border border-dashed border-border text-sm text-muted-foreground hover:border-[#1890ff] hover:text-[#1890ff]"
                >
                  <Paperclip className="size-3.5" aria-hidden />
                  上传银行回单（PDF / 图片）
                </button>
              )}
            </div>
            <label className="flex flex-col gap-1.5 text-sm md:col-span-2">
              <span className="text-xs text-muted-foreground">备注</span>
              <textarea
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
                rows={2}
                className="rounded border border-border bg-background px-3 py-2 text-sm outline-none focus:border-[#1890ff]"
                placeholder="如付款户名与缴纳主体不一致等情况请说明"
              />
            </label>
          </div>
        ) : (
          <div className="flex flex-col gap-2 rounded border border-dashed border-border bg-muted/20 p-3 text-sm">
            <p>将跳转至企业网银完成支付，支付成功后保证金即时到账，店铺即可上架经营。</p>
            <p className="text-xs text-muted-foreground">支持工行、建行、招行等主流银行的企业网银及银企直联；单笔限额以开户行为准。</p>
          </div>
        )}
      </section>

      <div className="sticky bottom-0 flex items-center justify-end gap-2 rounded-md border border-border bg-card px-5 py-3">
        <span className="mr-auto text-xs text-muted-foreground">
          {method === '在线支付' ? `将支付 ¥${fmtMoney(current.required)}` : !voucher ? '请上传转账回单后提交' : '提交后平台财务将在 1 个工作日内确认到账'}
        </span>
        <Button variant="outline" onClick={onBack}>
          取消
        </Button>
        <Button className="bg-[#1890ff] hover:bg-[#1890ff]/90" disabled={!canSubmit} onClick={submit}>
          {method === '在线支付' ? '去支付' : '提交缴纳凭证'}
        </Button>
      </div>
    </div>
  )
}
