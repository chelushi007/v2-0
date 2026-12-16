'use client'

import { useMemo, useState } from 'react'
import Image from 'next/image'
import { ChevronDown, ChevronRight, ChevronUp, MapPin, Minus, Package, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  portalAddresses,
  portalBuyer,
  portalGoods,
  type PortalBiz,
  type PortalGoods,
  type PurchaseItem,
} from '@/lib/portal-data'

const SUBMIT_BTN =
  'inline-flex h-12 min-w-40 items-center justify-center rounded-md bg-[#e84749] px-8 text-base font-medium text-[#ffffff] transition-colors hover:bg-[#d9363e] disabled:cursor-not-allowed disabled:opacity-50'

export type PurchaseRow = { it: PurchaseItem; g: PortalGoods }

const money = (n: number) => n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const price4 = (n: number) => n.toFixed(4)
const taxRate = (g: PortalGoods) => (Number.parseFloat(g.taxRate) || 0) / 100
const exTax = (g: PortalGoods) => g.price / (1 + taxRate(g))
export const rowAmount = ({ it, g }: PurchaseRow) => (g.biz === 'rent' ? g.price * it.qty * (it.days ?? 0) : g.price * it.qty)
export const rowDeposit = ({ it, g }: PurchaseRow) => (g.biz === 'rent' && g.deposit ? g.deposit * it.qty : 0)
const minQtyOf = (g: PortalGoods) => (g.biz === 'rent' ? (g.minRentQty ?? 1) : g.minQty)

export function toRows(items: PurchaseItem[]): PurchaseRow[] {
  return items
    .map((it) => ({ it, g: portalGoods.find((g) => g.id === it.goodsId) }))
    .filter((r): r is PurchaseRow => Boolean(r.g))
}

function groupByShop(rows: PurchaseRow[]) {
  const map = new Map<string, PurchaseRow[]>()
  for (const r of rows) map.set(r.g.shop, [...(map.get(r.g.shop) ?? []), r])
  return [...map.entries()].map(([shop, list]) => ({ shop, kind: list[0].g.shopKind, list }))
}

const REGIONS = [...new Set(portalAddresses.map((a) => a.region))]

/* ---------------- 进货单列表 ---------------- */

export function PurchaseList({
  items,
  onBack,
  onOpenGoods,
  onRemove,
  onUpdate,
  onCreateOrder,
}: {
  items: PurchaseItem[]
  onBack: () => void
  onOpenGoods: (id: string) => void
  onRemove: (ids: string[]) => void
  onUpdate: (id: string, patch: Partial<PurchaseItem>) => void
  onCreateOrder: (biz: PortalBiz, ids: string[], region: string) => void
}) {
  const rows = useMemo(() => toRows(items), [items])
  const [biz, setBiz] = useState<PortalBiz>('sale')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [region, setRegion] = useState(REGIONS[0])

  const tabRows = rows.filter((r) => r.g.biz === biz)
  const groups = groupByShop(tabRows)
  const picked = tabRows.filter((r) => selected.has(r.g.id))
  const total = picked.reduce((s, r) => s + rowAmount(r), 0)
  const deposit = picked.reduce((s, r) => s + rowDeposit(r), 0)
  const count = { sale: rows.filter((r) => r.g.biz === 'sale').length, rent: rows.filter((r) => r.g.biz === 'rent').length }
  const allPicked = tabRows.length > 0 && picked.length === tabRows.length

  const toggle = (ids: string[], on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev)
      for (const id of ids) {
        if (on) next.add(id)
        else next.delete(id)
      }
      return next
    })
  const remove = (ids: string[]) => {
    toggle(ids, false)
    onRemove(ids)
  }

  const cols =
    biz === 'sale'
      ? 'grid-cols-[minmax(0,1fr)_120px_120px_160px_130px_72px]'
      : 'grid-cols-[minmax(0,1fr)_110px_150px_130px_110px_120px_72px]'

  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="面包屑" className="flex items-center gap-1 text-xs text-muted-foreground">
        <button type="button" onClick={onBack} className="hover:text-[#1890ff]">
          首页
        </button>
        <ChevronRight className="size-3" aria-hidden />
        <span className="text-foreground">我的进货单</span>
      </nav>

      <section className="flex flex-col gap-4 rounded-md bg-card px-6 pb-8 pt-4">
        <div role="tablist" aria-label="业务类型" className="flex gap-10 border-b border-border">
          {(['sale', 'rent'] as const).map((b) => (
            <button
              key={b}
              type="button"
              role="tab"
              aria-selected={biz === b}
              onClick={() => setBiz(b)}
              className={cn(
                '-mb-px border-b-2 pb-3 text-base transition-colors',
                biz === b ? 'border-[#1890ff] font-medium text-[#1890ff]' : 'border-transparent text-foreground hover:text-[#1890ff]',
              )}
            >
              {b === 'sale' ? '销售' : '出租'}（{count[b]}）
            </button>
          ))}
        </div>

        {tabRows.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-16 text-center text-sm text-muted-foreground">
            <Package className="size-8" aria-hidden />
            {biz === 'sale' ? '还没有加入销售商品' : '还没有加入出租商品'}，去首页挑选吧
            <button type="button" onClick={onBack} className="rounded-md border border-border px-4 py-1.5 text-foreground hover:border-[#1890ff] hover:text-[#1890ff]">
              去逛逛
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <div className="flex min-w-[960px] flex-col gap-3">
              <div className={cn('grid items-center gap-2 bg-muted px-3 py-3 text-sm text-muted-foreground', cols)}>
                <label className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    className="size-4 accent-[#1890ff]"
                    checked={allPicked}
                    onChange={(e) => toggle(tabRows.map((r) => r.g.id), e.target.checked)}
                    aria-label="全选"
                  />
                  商品
                </label>
                {biz === 'sale' ? (
                  <>
                    <span className="text-center">销售单价（元）</span>
                    <span className="text-center">含税单价（元）</span>
                    <span className="text-center">数量</span>
                  </>
                ) : (
                  <>
                    <span className="text-center">含税日租金（元）</span>
                    <span className="text-center">数量</span>
                    <span className="text-center">租期（天）</span>
                    <span className="text-center">押金（元）</span>
                  </>
                )}
                <span className="text-center">商品总额（元）</span>
                <span className="text-center">操作</span>
              </div>

              {groups.map(({ shop, kind, list }) => {
                const ids = list.map((r) => r.g.id)
                const shopPicked = ids.every((id) => selected.has(id))
                return (
                  <div key={shop} className="rounded-sm border border-border">
                    <div className={cn('grid items-center gap-2 border-b border-border px-3 py-3', cols)}>
                      <label className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          className="size-4 accent-[#1890ff]"
                          checked={shopPicked}
                          onChange={(e) => toggle(ids, e.target.checked)}
                          aria-label={`选择 ${shop} 全部商品`}
                        />
                        <span
                          className={cn(
                            'rounded-sm px-1.5 py-0.5 text-xs font-medium text-[#ffffff]',
                            kind === '自营' ? 'bg-[#1d5bd8]' : 'bg-[#fa8c16]',
                          )}
                        >
                          {kind === '自营' ? '自营店铺' : '委托店铺'}
                        </span>
                        <span className="text-sm font-medium text-foreground">{shop}</span>
                      </label>
                      <span className={biz === 'sale' ? 'col-span-4' : 'col-span-5'} />
                      <button type="button" onClick={() => remove(ids)} className="text-sm text-[#e84749] hover:underline">
                        删除
                      </button>
                    </div>
                    <ul className="flex flex-col">
                      {list.map((r) => (
                        <ItemRow
                          key={r.g.id}
                          row={r}
                          cols={cols}
                          checked={selected.has(r.g.id)}
                          onCheck={(on) => toggle([r.g.id], on)}
                          onOpen={() => onOpenGoods(r.g.id)}
                          onUpdate={(patch) => onUpdate(r.g.id, patch)}
                          onRemove={() => remove([r.g.id])}
                        />
                      ))}
                    </ul>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </section>

      <section aria-label="结算明细" className="flex flex-col gap-4 rounded-md bg-card px-6 py-5 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-3">
          <h2 className="text-base font-semibold">结算明细</h2>
          <label className="flex items-center gap-3 text-sm text-muted-foreground">
            收货区域：
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="h-9 w-72 rounded-md border border-border bg-card px-3 text-sm text-foreground focus:border-[#1890ff] focus:outline-none"
            >
              {REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
          <p className="text-sm text-muted-foreground">
            商品数量：<span className="text-foreground tabular-nums">{picked.length}</span>
            {deposit > 0 && <span className="ml-4">另需押金：¥{money(deposit)}（归还后原路退回）</span>}
          </p>
        </div>
        <div className="flex items-center gap-6">
          <div className="flex flex-col items-end gap-1">
            <p className="flex items-baseline gap-2">
              <span className="text-base font-semibold">预估订单总价（元）</span>
              <span className="text-lg font-semibold text-[#e84749] tabular-nums">¥{money(total)}</span>
            </p>
            <span className="text-xs text-muted-foreground">不含运费，最终结算价格以实际订单总价为准</span>
          </div>
          <button
            type="button"
            disabled={picked.length === 0}
            onClick={() => onCreateOrder(biz, picked.map((r) => r.g.id), region)}
            className={SUBMIT_BTN}
          >
            创建订单
          </button>
        </div>
      </section>
    </div>
  )
}

function ItemRow({
  row,
  cols,
  checked,
  onCheck,
  onOpen,
  onUpdate,
  onRemove,
}: {
  row: PurchaseRow
  cols: string
  checked: boolean
  onCheck: (on: boolean) => void
  onOpen: () => void
  onUpdate: (patch: Partial<PurchaseItem>) => void
  onRemove: () => void
}) {
  const { it, g } = row
  return (
    <li className={cn('grid items-center gap-2 px-3 py-3 text-sm', cols)}>
      <div className="flex min-w-0 items-center gap-3">
        <input
          type="checkbox"
          className="size-4 shrink-0 accent-[#1890ff]"
          checked={checked}
          onChange={(e) => onCheck(e.target.checked)}
          aria-label={`选择 ${g.name}`}
        />
        <button type="button" onClick={onOpen} className="relative size-16 shrink-0 overflow-hidden rounded-sm bg-muted">
          <Image src={g.image} alt={g.name} fill sizes="64px" className="object-cover" />
        </button>
        <div className="flex min-w-0 flex-col gap-0.5">
          <button type="button" onClick={onOpen} className="truncate text-left text-foreground hover:text-[#1890ff]">
            {g.name}
          </button>
          <span className="truncate text-xs text-muted-foreground">
            {g.spec} · 单位：{g.unit}
          </span>
        </div>
      </div>
      {g.biz === 'sale' ? (
        <>
          <span className="text-center tabular-nums">¥{price4(exTax(g))}</span>
          <span className="text-center tabular-nums">¥{price4(g.price)}</span>
          <Stepper value={it.qty} min={minQtyOf(g)} max={g.stock} label={`${g.name} 数量`} onChange={(qty) => onUpdate({ qty })} />
        </>
      ) : (
        <>
          <span className="text-center tabular-nums">¥{price4(g.price)}</span>
          <Stepper value={it.qty} min={minQtyOf(g)} max={g.stock} label={`${g.name} 数量`} onChange={(qty) => onUpdate({ qty })} />
          <Stepper
            value={it.days ?? g.minQty}
            min={g.minQty}
            max={g.maxDays ?? 3650}
            label={`${g.name} 租期`}
            onChange={(days) => onUpdate({ days })}
          />
          <span className="text-center tabular-nums">¥{money(rowDeposit(row))}</span>
        </>
      )}
      <span className="text-center tabular-nums">¥{money(rowAmount(row))}</span>
      <button type="button" onClick={onRemove} className="text-[#e84749] hover:underline">
        删除
      </button>
    </li>
  )
}

function Stepper({ value, min, max, label, onChange }: { value: number; min: number; max: number; label: string; onChange: (n: number) => void }) {
  const clamp = (n: number) => Math.min(max, Math.max(min, Math.round(n)))
  return (
    <div className="mx-auto flex h-9 w-full max-w-36 items-stretch overflow-hidden rounded-md border border-border">
      <button
        type="button"
        onClick={() => onChange(clamp(value - 1))}
        disabled={value <= min}
        aria-label={`减少${label}`}
        className="flex w-8 items-center justify-center bg-muted text-muted-foreground hover:text-foreground disabled:opacity-40"
      >
        <Minus className="size-3.5" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        value={value}
        min={min}
        max={max}
        aria-label={label}
        onChange={(e) => {
          const n = Number(e.target.value)
          if (Number.isFinite(n)) onChange(clamp(n))
        }}
        className="w-0 flex-1 bg-card text-center text-sm tabular-nums focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button
        type="button"
        onClick={() => onChange(clamp(value + 1))}
        disabled={value >= max}
        aria-label={`增加${label}`}
        className="flex w-8 items-center justify-center bg-muted text-muted-foreground hover:text-foreground disabled:opacity-40"
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  )
}

/* ---------------- 创建订单 ---------------- */

function Panel({ title, extra, children }: { title: string; extra?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-md bg-card px-6 py-5">
      <div className="flex items-center justify-between">
        <h2 className="border-l-4 border-[#1890ff] pl-2 text-base font-semibold leading-5">{title}</h2>
        {extra}
      </div>
      {children}
    </section>
  )
}

const today = () => {
  const d = new Date()
  d.setDate(d.getDate() + 3)
  return d.toISOString().slice(0, 10)
}

export function CreateOrder({
  biz,
  rows,
  region,
  onBack,
  onHome,
  onSubmit,
}: {
  biz: PortalBiz
  rows: PurchaseRow[]
  region: string
  onBack: () => void
  onHome: () => void
  onSubmit: (orderCount: number) => void
}) {
  const initialAddr = portalAddresses.find((a) => a.region === region) ?? portalAddresses.find((a) => a.isDefault) ?? portalAddresses[0]
  const [addrId, setAddrId] = useState(initialAddr.id)
  const [expanded, setExpanded] = useState(false)
  const [remarks, setRemarks] = useState<Record<string, string>>({})
  const [startDates, setStartDates] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)

  const isRent = biz === 'rent'
  const groups = groupByShop(rows)
  const goodsTotal = rows.reduce((s, r) => s + rowAmount(r), 0)
  const deposit = rows.reduce((s, r) => s + rowDeposit(r), 0)
  const payable = goodsTotal + deposit

  const ordered = [portalAddresses.find((a) => a.id === addrId)!, ...portalAddresses.filter((a) => a.id !== addrId)]
  const visibleAddrs = expanded ? ordered : ordered.slice(0, 1)

  const submit = () => {
    if (isRent) {
      const missing = groups.find(({ shop }) => !(startDates[shop] ?? today()))
      if (missing) {
        setError(`请填写「${missing.shop}」的预计起租日期`)
        return
      }
    }
    setError(null)
    onSubmit(groups.length)
  }

  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="面包屑" className="flex items-center gap-1 text-xs text-muted-foreground">
        <button type="button" onClick={onHome} className="hover:text-[#1890ff]">
          首页
        </button>
        <ChevronRight className="size-3" aria-hidden />
        <button type="button" onClick={onBack} className="hover:text-[#1890ff]">
          我的进货单
        </button>
        <ChevronRight className="size-3" aria-hidden />
        <span className="text-foreground">创建订单（{isRent ? '出租' : '销售'}）</span>
      </nav>

      <Panel
        title="收货地址"
        extra={
          <button type="button" onClick={() => setExpanded((v) => !v)} className="flex items-center gap-1 text-sm text-[#1890ff] hover:underline" aria-expanded={expanded}>
            {expanded ? '收起地址' : `展开更多地址（${portalAddresses.length - 1}）`}
            {expanded ? <ChevronUp className="size-4" aria-hidden /> : <ChevronDown className="size-4" aria-hidden />}
          </button>
        }
      >
        <div role="radiogroup" aria-label="收货地址" className="grid gap-3 md:grid-cols-2">
          {visibleAddrs.map((a) => {
            const active = a.id === addrId
            return (
              <button
                key={a.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setAddrId(a.id)}
                className={cn(
                  'flex items-start gap-3 rounded-md border p-4 text-left transition-colors',
                  active ? 'border-[#1890ff] bg-[#e6f4ff]' : 'border-border hover:border-[#1890ff]',
                )}
              >
                <MapPin className={cn('mt-0.5 size-4 shrink-0', active ? 'text-[#1890ff]' : 'text-muted-foreground')} aria-hidden />
                <div className="flex min-w-0 flex-col gap-1 text-sm">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-foreground">{a.name}</span>
                    <span className="tabular-nums text-muted-foreground">{a.phone}</span>
                    {a.isDefault && <span className="rounded-sm bg-[#1890ff] px-1.5 text-xs text-[#ffffff]">默认</span>}
                    {a.tag && <span className="rounded-sm border border-border px-1.5 text-xs text-muted-foreground">{a.tag}</span>}
                  </p>
                  <p className="text-pretty leading-relaxed text-muted-foreground">
                    {a.region.replaceAll(' / ', '')} {a.detail}
                  </p>
                </div>
              </button>
            )
          })}
        </div>
      </Panel>

      <Panel title={isRent ? '承租方' : '买方'}>
        <dl className="grid gap-x-8 gap-y-3 text-sm md:grid-cols-2">
          {[
            [isRent ? '承租单位' : '采购单位', portalBuyer.company],
            ['统一社会信用代码', portalBuyer.creditCode],
            ['所属项目', portalBuyer.project],
            ['联系人', `${portalBuyer.contact}  ${portalBuyer.phone}`],
          ].map(([k, v]) => (
            <div key={k} className="flex gap-3">
              <dt className="w-32 shrink-0 text-muted-foreground">{k}</dt>
              <dd className="min-w-0 text-foreground">{v}</dd>
            </div>
          ))}
        </dl>
      </Panel>

      <Panel title="商品清单" extra={<span className="text-xs text-muted-foreground">按店铺拆分为 {groups.length} 张订单，分别由商家接单</span>}>
        <div className="flex flex-col gap-4 overflow-x-auto">
          {groups.map(({ shop, kind, list }) => {
            const sub = list.reduce((s, r) => s + rowAmount(r), 0)
            return (
              <div key={shop} className="min-w-[860px] rounded-sm border border-border">
                <div className="flex items-center gap-3 border-b border-border bg-muted px-4 py-2.5 text-sm">
                  <span className={cn('rounded-sm px-1.5 py-0.5 text-xs font-medium text-[#ffffff]', kind === '自营' ? 'bg-[#1d5bd8]' : 'bg-[#fa8c16]')}>
                    {kind === '自营' ? '自营店铺' : '委托店铺'}
                  </span>
                  <span className="font-medium">{shop}</span>
                </div>
                <table className="w-full text-sm">
                  <thead className="text-muted-foreground">
                    <tr className="border-b border-border">
                      <th className="px-4 py-2 text-left font-normal">商品</th>
                      <th className="px-2 py-2 text-right font-normal">{isRent ? '含税日租金（元）' : '含税单价（元）'}</th>
                      <th className="px-2 py-2 text-right font-normal">数量</th>
                      {isRent && <th className="px-2 py-2 text-right font-normal">租期（天）</th>}
                      {isRent && <th className="px-2 py-2 text-right font-normal">押金（元）</th>}
                      <th className="px-4 py-2 text-right font-normal">商品总额（元）</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((r) => (
                      <tr key={r.g.id} className="border-b border-border last:border-b-0">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="relative size-12 shrink-0 overflow-hidden rounded-sm bg-muted">
                              <Image src={r.g.image} alt={r.g.name} fill sizes="48px" className="object-cover" />
                            </div>
                            <div className="flex min-w-0 flex-col">
                              <span className="truncate">{r.g.name}</span>
                              <span className="truncate text-xs text-muted-foreground">
                                {r.g.spec} · 税率 {r.g.taxRate}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-2 py-3 text-right tabular-nums">¥{price4(r.g.price)}</td>
                        <td className="px-2 py-3 text-right tabular-nums">
                          {r.it.qty.toLocaleString('zh-CN')} {r.g.unit}
                        </td>
                        {isRent && <td className="px-2 py-3 text-right tabular-nums">{r.it.days}</td>}
                        {isRent && <td className="px-2 py-3 text-right tabular-nums">¥{money(rowDeposit(r))}</td>}
                        <td className="px-4 py-3 text-right tabular-nums">¥{money(rowAmount(r))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="flex flex-wrap items-center gap-4 border-t border-border px-4 py-3 text-sm">
                  {isRent && (
                    <label className="flex items-center gap-2 text-muted-foreground">
                      预计起租日期
                      <input
                        type="date"
                        value={startDates[shop] ?? today()}
                        onChange={(e) => setStartDates((p) => ({ ...p, [shop]: e.target.value }))}
                        className="h-8 rounded-md border border-border bg-card px-2 text-foreground focus:border-[#1890ff] focus:outline-none"
                      />
                    </label>
                  )}
                  <label className="flex flex-1 items-center gap-2 text-muted-foreground">
                    订单备注
                    <input
                      value={remarks[shop] ?? ''}
                      maxLength={200}
                      onChange={(e) => setRemarks((p) => ({ ...p, [shop]: e.target.value }))}
                      placeholder="选填，如卸货要求、进场时间等"
                      className="h-8 min-w-0 flex-1 rounded-md border border-border bg-card px-2 text-foreground placeholder:text-muted-foreground focus:border-[#1890ff] focus:outline-none"
                    />
                  </label>
                  <span className="ml-auto text-muted-foreground">
                    店铺小计：<span className="font-medium text-foreground tabular-nums">¥{money(sub)}</span>
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      </Panel>

      <Panel title="订单费用（元）">
        <dl className="ml-auto flex w-full max-w-sm flex-col gap-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{isRent ? '租金总额' : '商品总额'}</dt>
            <dd className="tabular-nums">¥{money(goodsTotal)}</dd>
          </div>
          {isRent && (
            <div className="flex justify-between">
              <dt className="text-muted-foreground">租赁押金</dt>
              <dd className="tabular-nums">¥{money(deposit)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-muted-foreground">运费</dt>
            <dd className="text-muted-foreground">商家接单后确认</dd>
          </div>
          <div className="flex items-baseline justify-between border-t border-border pt-3">
            <dt className="font-semibold">预估应付总额</dt>
            <dd className="text-xl font-semibold text-[#e84749] tabular-nums">¥{money(payable)}</dd>
          </div>
        </dl>
      </Panel>

      <div className="flex flex-col items-end gap-2 rounded-md bg-card px-6 py-4 md:flex-row md:items-center md:justify-end md:gap-6">
        {error && (
          <p role="alert" className="text-sm text-[#e84749]">
            {error}
          </p>
        )}
        <span className="text-xs text-muted-foreground">提交后由商家确认接单，接单前可在「我的订单」中取消</span>
        <button type="button" onClick={onBack} className="h-12 rounded-md border border-border px-6 text-base hover:border-[#1890ff] hover:text-[#1890ff]">
          返回进货单
        </button>
        <button type="button" onClick={submit} className={SUBMIT_BTN}>
          提交商家接单
        </button>
      </div>
    </div>
  )
}
