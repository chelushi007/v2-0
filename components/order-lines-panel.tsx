'use client'

import { useState } from 'react'
import { Check, MessageSquareMore, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  actorOf,
  fmtMoney,
  orderLines,
  rentOrderLines,
  type Actor,
  type Bargain,
  type OrderLine,
  type OrderRole,
  type RentOrder,
  type SaleOrder,
} from '@/lib/orders-data'
import { nowStamp, withEvent } from '@/components/orders-shared'

/** 单价保留到三位小数（租金单价常为 0.0xx 元/件/天） */
const fmtRate = (n: number) => `¥ ${n.toLocaleString('zh-CN', { maximumFractionDigits: 3 })}`

type AnyOrder = RentOrder | SaleOrder
type Target = NonNullable<Bargain['target']>

/** 该规格、该对象（单价 / 押金）最近一次议价记录 */
function latestFor(o: AnyOrder, code: string, target: Target) {
  const list = (o.bargains ?? []).filter((b) => (b.code ?? o.goods.code) === code && (b.target ?? '单价') === target)
  return list[list.length - 1]
}

/** 议价尚未结束（最近一次为出价 / 还价） */
function isOpen(b?: Bargain) {
  return b !== undefined && (b.action === '出价' || b.action === '还价')
}

/** 买/租方在下单后、发货前可发起议价 */
export function canBargain(o: AnyOrder) {
  if (o.closed) return false
  return ['negotiating', 'toDeposit', 'toReconcile', 'unpaid'].includes(o.status)
}

function recalc<T extends AnyOrder>(o: T, lines: OrderLine[]): T {
  const totalQty = lines.reduce((s, l) => s + l.quantity, 0)
  const amount = lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0)
  const unitPrice = totalQty > 0 ? Math.round((amount / totalQty) * 100) / 100 : o.unitPrice
  const head = lines.find((l) => l.code === o.goods.code) ?? lines[0]
  const next = { ...o, lines, unitPrice: lines.length === 1 ? head.unitPrice : unitPrice }
  if (o.kind === 'rent' && head.deposit !== undefined) {
    return { ...next, deposit: lines.length === 1 ? head.deposit : (next as RentOrder).deposit } as T
  }
  return next as T
}

/**
 * 对某规格的单价 / 押金追加一条议价记录；接受时同步更新该规格成交价。
 * 议价发生在下单之后：出价不改变订单状态，接受后订单价格按新成交价重算。
 */
export function applyLineBargain<T extends AnyOrder>(
  o: T,
  input: { code: string; target: Target; action: Bargain['action']; price: number; note?: string; by: Actor },
): T {
  const lines = o.kind === 'rent' ? rentOrderLines(o as RentOrder) : orderLines(o as SaleOrder)
  const line = lines.find((l) => l.code === input.code) ?? lines[0]
  const bargain: Bargain = { at: nowStamp(), by: input.by, action: input.action, price: input.price, note: input.note, code: line.code, target: input.target }
  let next: T = { ...o, bargains: [...(o.bargains ?? []), bargain] }
  const label = `${input.by}${input.action}「${line.spec}」${input.target} ${fmtRate(input.price)}`
  if (input.action === '接受') {
    const updated = lines.map((l) =>
      l.code !== line.code ? l : input.target === '押金' ? { ...l, deposit: input.price } : { ...l, unitPrice: input.price },
    )
    next = recalc(next, updated)
    if (o.kind === 'rent' && input.target === '押金') {
      const totalQty = updated.reduce((s, l) => s + l.quantity, 0)
      const depositSum = updated.reduce((s, l) => s + l.quantity * (l.deposit ?? 0), 0)
      next = { ...next, deposit: updated.length === 1 ? input.price : Math.round((depositSum / totalQty) * 100) / 100 }
    }
  }
  return withEvent(next, label, input.by, input.note)
}

function InlineBargainForm({
  title,
  unit,
  current,
  onSubmit,
  onCancel,
  withReason,
}: {
  title: string
  unit: string
  current: number
  onSubmit: (price: number, note: string) => void
  onCancel: () => void
  withReason?: boolean
}) {
  const [price, setPrice] = useState('')
  const [note, setNote] = useState('')
  const ok = Number(price) > 0
  return (
    <div className="flex flex-wrap items-end gap-2 rounded border border-[#1890ff]/40 bg-[#1890ff]/5 px-3 py-2">
      <span className="text-xs text-muted-foreground">
        {title}（当前 {fmtRate(current)} / {unit}）
      </span>
      <label className="flex items-center gap-1 text-xs">
        <span className="sr-only">价格</span>
        <span className="text-muted-foreground">¥</span>
        <input
          type="number"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder="0.00"
          className="h-7 w-24 rounded border border-border bg-background px-2 text-xs tabular-nums outline-none focus:border-[#1890ff]"
        />
      </label>
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder={withReason ? '说明（选填）' : '备注（选填）'}
        aria-label="备注"
        className="h-7 w-44 rounded border border-border bg-background px-2 text-xs outline-none focus:border-[#1890ff]"
      />
      <Button size="sm" className="h-7 bg-[#1890ff] px-2 text-xs hover:bg-[#1890ff]/90" disabled={!ok} onClick={() => onSubmit(Number(price), note)}>
        提交
      </Button>
      <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={onCancel}>
        取消
      </Button>
    </div>
  )
}

/**
 * 订单列表展开区：按规格展示商品明细，并支持对每个规格的单价（租赁含押金）单独议价。
 * 买/租方：出价 / 接受还价；商家或服务商（收款方）：接受 / 还价 / 拒绝。
 */
export function OrderLinesPanel({ order, role, onChange }: { order: AnyOrder; role: OrderRole; onChange: (next: AnyOrder, toast: string) => void }) {
  const isRent = order.kind === 'rent'
  const lines = isRent ? rentOrderLines(order as RentOrder) : orderLines(order as SaleOrder)
  const by = actorOf[role]
  const buyerSide = role === 'buyer'
  const sellerSide = role === 'provider' ? Boolean(order.provider) : role === 'seller' ? !order.provider : false
  const allowed = canBargain(order)
  const [editing, setEditing] = useState<{ code: string; target: Target; mode: '出价' | '还价' } | null>(null)

  const totalQty = lines.reduce((s, l) => s + l.quantity, 0)
  const totalAmount = lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0)
  const totalDeposit = isRent ? lines.reduce((s, l) => s + l.quantity * (l.deposit ?? (order as RentOrder).deposit), 0) : 0

  const act = (code: string, target: Target, action: Bargain['action'], price: number, note?: string) => {
    const next = applyLineBargain(order, { code, target, action, price, note, by })
    const spec = lines.find((l) => l.code === code)?.spec ?? code
    onChange(next, action === '接受' ? `已接受「${spec}」${target}议价，成交价 ${fmtRate(price)}` : `已${action}「${spec}」${target} ${fmtRate(price)}`)
    setEditing(null)
  }

  const cols = isRent ? 'minmax(200px,1.4fr) 90px 110px 110px 110px minmax(220px,1.6fr)' : 'minmax(200px,1.4fr) 90px 110px 110px minmax(220px,1.6fr)'

  const renderBargainCell = (line: OrderLine, target: Target, current: number, unit: string) => {
    const latest = latestFor(order, line.code, target)
    const open = isOpen(latest)
    const mineOpen = open && latest!.by === by
    const isEditing = editing?.code === line.code && editing.target === target
    if (isEditing) {
      return (
        <InlineBargainForm
          title={`${editing.mode}${target}`}
          unit={unit}
          current={current}
          withReason={editing.mode === '还价'}
          onSubmit={(p, n) => act(line.code, target, editing.mode, p, n || undefined)}
          onCancel={() => setEditing(null)}
        />
      )
    }
    return (
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        {latest ? (
          <span className={cn('rounded px-1.5 py-0.5 ring-1 ring-inset', open ? 'bg-amber-50 text-amber-700 ring-amber-200' : latest.action === '接受' ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-muted text-muted-foreground ring-border')}>
            {latest.by}
            {latest.action} {fmtRate(latest.price)}
          </span>
        ) : (
          <span className="text-muted-foreground">未议价</span>
        )}
        {allowed && buyerSide && !open && (
          <button type="button" onClick={() => setEditing({ code: line.code, target, mode: '出价' })} className="flex items-center gap-0.5 text-[#1890ff] hover:underline">
            <MessageSquareMore className="size-3" aria-hidden />
            {latest ? '再次出价' : `议${target}`}
          </button>
        )}
        {allowed && buyerSide && open && !mineOpen && (
          <>
            <button type="button" onClick={() => act(line.code, target, '接受', latest!.price)} className="flex items-center gap-0.5 text-emerald-600 hover:underline">
              <Check className="size-3" aria-hidden />
              接受还价
            </button>
            <button type="button" onClick={() => setEditing({ code: line.code, target, mode: '出价' })} className="text-[#1890ff] hover:underline">
              继续出价
            </button>
          </>
        )}
        {allowed && buyerSide && mineOpen && <span className="text-muted-foreground">等待对方处理</span>}
        {allowed && sellerSide && open && !mineOpen && (
          <>
            <button type="button" onClick={() => act(line.code, target, '接受', latest!.price)} className="flex items-center gap-0.5 text-emerald-600 hover:underline">
              <Check className="size-3" aria-hidden />
              接受
            </button>
            <button type="button" onClick={() => setEditing({ code: line.code, target, mode: '还价' })} className="text-[#1890ff] hover:underline">
              还价
            </button>
            <button type="button" onClick={() => act(line.code, target, '拒绝', latest!.price, '维持原价')} className="flex items-center gap-0.5 text-red-600 hover:underline">
              <X className="size-3" aria-hidden />
              拒绝
            </button>
          </>
        )}
        {allowed && sellerSide && !open && (
          <button type="button" onClick={() => setEditing({ code: line.code, target, mode: '还价' })} className="flex items-center gap-0.5 text-[#1890ff] hover:underline">
            <MessageSquareMore className="size-3" aria-hidden />
            {latest ? '重新报价' : `报${target}`}
          </button>
        )}
        {allowed && sellerSide && mineOpen && <span className="text-muted-foreground">等待对方回应</span>}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2 border-t border-dashed border-border bg-muted/20 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          商品明细 · {lines.length} 个规格 · 共 {totalQty.toLocaleString()} {order.goods.unit}
          {isRent ? ` · 日租金 ${fmtMoney(totalAmount)} · 押金合计 ${fmtMoney(totalDeposit)}` : ` · 货款 ${fmtMoney(totalAmount)}`}
        </span>
        {!allowed && <span>{order.closed ? '订单已结束' : '当前阶段不可议价（发货后价格锁定）'}</span>}
      </div>
      <div className="overflow-x-auto rounded border border-border bg-card">
        <div className="grid items-center gap-3 border-b border-border bg-muted/40 px-3 py-1.5 text-[11px] font-medium text-muted-foreground" style={{ gridTemplateColumns: cols }}>
          <span>规格型号 / 规格编码</span>
          <span className="text-right">数量</span>
          <span className="text-right">{isRent ? '租金单价' : '成交单价'}</span>
          {isRent && <span className="text-right">押金单价</span>}
          <span className="text-right">小计</span>
          <span>议价（{isRent ? '租金 / 押金' : '单价'}）</span>
        </div>
        {lines.map((l) => {
          const dep = l.deposit ?? (isRent ? (order as RentOrder).deposit : 0)
          return (
            <div key={l.code} className="grid items-start gap-3 border-b border-border px-3 py-2 text-sm last:border-0" style={{ gridTemplateColumns: cols }}>
              <span className="flex min-w-0 flex-col leading-4">
                <span className="truncate" title={l.spec}>
                  {l.spec}
                </span>
                <span className="font-mono text-[11px] text-muted-foreground">{l.code}</span>
              </span>
              <span className="text-right text-xs tabular-nums">
                {l.quantity.toLocaleString()} {l.unit}
              </span>
              <span className="text-right text-xs tabular-nums">{fmtRate(l.unitPrice)}</span>
              {isRent && <span className="text-right text-xs tabular-nums">{fmtMoney(dep)}</span>}
              <span className="text-right text-xs tabular-nums">{fmtMoney(l.quantity * l.unitPrice)}</span>
              <div className="flex flex-col gap-1.5">
                {renderBargainCell(l, '单价', l.unitPrice, l.unit)}
                {isRent && renderBargainCell(l, '押金', dep, l.unit)}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
