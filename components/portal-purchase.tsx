'use client'

import { useMemo, useState } from 'react'
import Image from 'next/image'
import { ChevronDown, ChevronRight, ChevronUp, MapPin, Minus, Package, Pencil, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  portalBuyer,
  portalGoods,
  type PortalAddress,
  type PortalBiz,
  type PortalGoods,
  type PurchaseItem,
  purchaseKey,
  rentDaysBetween,
  rentEndFrom,
  validRentTerm,
} from '@/lib/portal-data'
import { useFreightTemplates } from '@/lib/freight-templates'
import { freightByShop, type ShopFreight } from '@/lib/portal-freight'
import { useAddresses } from '@/lib/portal-address-store'
import { AddressDialog } from '@/components/portal-address-dialog'

const SUBMIT_BTN =
  'inline-flex h-12 min-w-40 items-center justify-center rounded-md bg-[#e84749] px-8 text-base font-medium text-[#ffffff] transition-colors hover:bg-[#d9363e] disabled:cursor-not-allowed disabled:opacity-50'

/** g 为合并了所选规格（单价、库存、押金）后的商品；key 为进货单条目唯一键 */
export type PurchaseRow = { key: string; it: PurchaseItem; g: PortalGoods }

const money = (n: number) => n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const price4 = (n: number) => n.toFixed(4)
const taxRate = (g: PortalGoods) => (Number.parseFloat(g.taxRate) || 0) / 100
const exTax = (g: PortalGoods) => g.price / (1 + taxRate(g))
export const rowAmount = ({ it, g }: PurchaseRow) => (g.biz === 'rent' ? g.price * it.qty * (it.days ?? 0) : g.price * it.qty)
export const rowDeposit = ({ it, g }: PurchaseRow) => (g.biz === 'rent' && g.deposit ? g.deposit * it.qty : 0)
const minQtyOf = (g: PortalGoods) => (g.biz === 'rent' ? (g.minRentQty ?? 1) : g.minQty)

export function toRows(items: PurchaseItem[]): PurchaseRow[] {
  return items.flatMap((it) => {
    const base = portalGoods.find((g) => g.id === it.goodsId)
    if (!base) return []
    const sp = it.specCode ? base.specs?.find((x) => x.code === it.specCode) : undefined
    const g = sp ? { ...base, spec: sp.spec, price: sp.price, marketPrice: sp.marketPrice, stock: sp.stock, deposit: sp.deposit } : base
    return [{ key: purchaseKey(it), it, g }]
  })
}

function groupByShop(rows: PurchaseRow[]) {
  const map = new Map<string, PurchaseRow[]>()
  for (const r of rows) map.set(r.g.shop, [...(map.get(r.g.shop) ?? []), r])
  return [...map.entries()].map(([shop, list]) => ({ shop, kind: list[0].g.shopKind, list }))
}

const defaultAddress = (list: PortalAddress[]) => list.find((a) => a.isDefault) ?? list[0]
const addressText = (a: PortalAddress) => `${a.region.replaceAll(' / ', '')} ${a.detail}`

/** 订单运费合计；到付不计入订单金额 */
function useFreight(rows: PurchaseRow[], address: PortalAddress | undefined) {
  const templates = useFreightTemplates()
  const shops = useMemo(() => freightByShop(rows, templates, address), [rows, templates, address])
  return { shops, fee: shops.reduce((s, f) => s + f.fee, 0), cod: shops.some((f) => f.cod) }
}

type AddrEditor = { mode: 'create' } | { mode: 'edit'; address: PortalAddress } | null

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
  onUpdate: (ids: string[], patch: Partial<PurchaseItem>) => void
  onCreateOrder: (biz: PortalBiz, ids: string[], addressId: string) => void
}) {
  const rows = useMemo(() => toRows(items), [items])
  const addresses = useAddresses()
  const [biz, setBiz] = useState<PortalBiz>('sale')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const address = defaultAddress(addresses)

  const tabRows = rows.filter((r) => r.g.biz === biz)
  const groups = groupByShop(tabRows)
  const picked = useMemo(() => tabRows.filter((r) => selected.has(r.key)), [tabRows, selected])
  const goodsTotal = picked.reduce((s, r) => s + rowAmount(r), 0)
  const deposit = picked.reduce((s, r) => s + rowDeposit(r), 0)
  const freight = useFreight(picked, address)
  const total = goodsTotal + freight.fee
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
      : 'grid-cols-[minmax(0,1fr)_100px_140px_250px_110px_100px_110px_64px]'
  const untermed = biz === 'rent' ? picked.filter((r) => !validRentTerm(r.it.start, r.it.end)) : []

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

        {biz === 'rent' && tabRows.length > 0 && (
          <BatchRentTerm count={picked.length} onApply={(patch) => onUpdate(picked.map((r) => r.key), patch)} />
        )}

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
                    onChange={(e) => toggle(tabRows.map((r) => r.key), e.target.checked)}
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
                    <span className="text-center">租期（起租 - 到期）</span>
                    <span className="text-center">租期天数</span>
                    <span className="text-center">押金（元）</span>
                  </>
                )}
                <span className="text-center">商品总额（元）</span>
                <span className="text-center">操作</span>
              </div>

              {groups.map(({ shop, kind, list }) => {
                const ids = list.map((r) => r.key)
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
                      <span className={biz === 'sale' ? 'col-span-4' : 'col-span-6'} />
                      <button type="button" onClick={() => remove(ids)} className="text-sm text-[#e84749] hover:underline">
                        删除
                      </button>
                    </div>
                    <ul className="flex flex-col">
                      {list.map((r) => (
                        <ItemRow
                          key={r.key}
                          row={r}
                          cols={cols}
                          checked={selected.has(r.key)}
                          onCheck={(on) => toggle([r.key], on)}
                          onOpen={() => onOpenGoods(r.g.id)}
                          onUpdate={(patch) => onUpdate([r.key], patch)}
                          onRemove={() => remove([r.key])}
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

      <section aria-label="合计" className="flex flex-col gap-4 rounded-md bg-card px-6 py-5 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-3">
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span>
              商品数量：<span className="text-foreground tabular-nums">{picked.length}</span>
            </span>
            <span>
              商品总额：<span className="text-foreground tabular-nums">¥{money(goodsTotal)}</span>
            </span>
            <span>
              运费：<span className="text-foreground tabular-nums">{picked.length === 0 ? '¥0.00' : freightLabel(freight.fee, freight.cod)}</span>
            </span>
            {deposit > 0 && <span>另需押金：¥{money(deposit)}（归还后原路退回）</span>}
          </p>
          {untermed.length > 0 && (
            <p className="text-xs text-[#e84749]">已选商品中有 {untermed.length} 个规格未设置租期，请设置后再创建订单</p>
          )}
        </div>
        <div className="flex items-center gap-6">
          <div className="flex flex-col items-end gap-1">
            <p className="flex items-baseline gap-2">
              <span className="text-base font-semibold">预估订单总价（元）</span>
              <span className="text-lg font-semibold text-[#e84749] tabular-nums">¥{money(total)}</span>
            </p>
            {freight.fee > 0 && <span className="text-xs text-muted-foreground tabular-nums">含运费 ¥{money(freight.fee)}</span>}
          </div>
          <button
            type="button"
            disabled={picked.length === 0 || untermed.length > 0}
            onClick={() => onCreateOrder(biz, picked.map((r) => r.key), address?.id ?? '')}
            className={SUBMIT_BTN}
          >
            创建订单
          </button>
        </div>
      </section>
    </div>
  )
}

function freightLabel(fee: number, cod: boolean) {
  if (fee > 0) return `¥${money(fee)}${cod ? ' + 部分到付' : ''}`
  return cod ? '到付' : '包邮'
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
          <RentTermInput item={it} label={`${g.name} ${g.spec}`} onChange={onUpdate} />
          <RentDaysInput item={it} label={`${g.name} ${g.spec}`} onChange={onUpdate} />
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

const todayIso = () => new Date().toISOString().slice(0, 10)

/** 租期起止：改起租日保持天数顺延到期日，改到期日重算天数 */
function RentTermInput({ item, label, onChange }: { item: PurchaseItem; label: string; onChange: (patch: Partial<PurchaseItem>) => void }) {
  const start = item.start ?? ''
  const end = item.end ?? ''
  const unset = !start && !end
  const invalid = !unset && !validRentTerm(start, end)
  const field = cn(
    'h-8 w-full min-w-0 rounded border bg-card px-1.5 text-xs tabular-nums outline-none focus:border-[#1890ff]',
    invalid || unset ? 'border-[#e84749]/60' : 'border-border',
  )
  const setStart = (v: string) => {
    if (!v) return onChange({ start: undefined, end: undefined, days: undefined })
    if (item.days) return onChange({ start: v, end: rentEndFrom(v, item.days) })
    onChange({ start: v, days: end ? rentDaysBetween(v, end) || undefined : undefined })
  }
  const setEnd = (v: string) => onChange({ end: v || undefined, days: start && v ? rentDaysBetween(start, v) || undefined : item.days })
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="flex w-full items-center gap-1">
        <input type="date" aria-label={`${label} 起租日期`} value={start} min={todayIso()} max={end || undefined} aria-invalid={invalid || unset} onChange={(e) => setStart(e.target.value)} className={field} />
        <span className="text-xs text-muted-foreground">至</span>
        <input type="date" aria-label={`${label} 到期日期`} value={end} min={start || todayIso()} aria-invalid={invalid || unset} onChange={(e) => setEnd(e.target.value)} className={field} />
      </div>
      {(unset || invalid) && <span className="text-xs text-[#e84749]">{unset ? '请设置租期' : '到期日期不能早于起租日期'}</span>}
    </div>
  )
}

/** 租期天数：单独一列，修改后按起租日推算到期日（未设起租日时默认今天起租） */
function RentDaysInput({ item, label, onChange }: { item: PurchaseItem; label: string; onChange: (patch: Partial<PurchaseItem>) => void }) {
  const set = (raw: string) => {
    const n = Math.floor(Number(raw))
    if (!raw || !Number.isFinite(n) || n <= 0) return onChange({ days: undefined, end: undefined })
    const start = item.start ?? todayIso()
    onChange({ start, days: n, end: rentEndFrom(start, n) })
  }
  return (
    <div className="mx-auto flex h-8 w-full max-w-24 items-center overflow-hidden rounded border border-border bg-card focus-within:border-[#1890ff]">
      <input
        type="number"
        inputMode="numeric"
        min={1}
        value={item.days ?? ''}
        placeholder="天数"
        aria-label={`${label} 租期天数`}
        onChange={(e) => set(e.target.value)}
        className="w-0 flex-1 bg-transparent px-2 text-center text-sm tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
      />
      <span className="pr-2 text-xs text-muted-foreground">天</span>
    </div>
  )
}

const DAY_PRESETS = [30, 60, 90, 180]

/** 批量设置租期：按起租日 + 天数应用到已选规格 */
function BatchRentTerm({ count, onApply }: { count: number; onApply: (patch: Partial<PurchaseItem>) => void }) {
  const [start, setStart] = useState(todayIso())
  const [days, setDays] = useState('30')
  const n = Math.floor(Number(days))
  const ok = Boolean(start) && Number.isFinite(n) && n > 0
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-sm border border-[#1890ff]/30 bg-[#1890ff]/5 px-4 py-3 text-sm">
      <span className="font-medium">批量设置租期</span>
      <label className="flex items-center gap-2">
        <span className="text-muted-foreground">起租日期</span>
        <input type="date" value={start} min={todayIso()} onChange={(e) => setStart(e.target.value)} className="h-8 rounded border border-border bg-card px-2 text-xs tabular-nums outline-none focus:border-[#1890ff]" />
      </label>
      <label className="flex items-center gap-2">
        <span className="text-muted-foreground">租期天数</span>
        <input
          type="number"
          min={1}
          value={days}
          onChange={(e) => setDays(e.target.value)}
          className="h-8 w-20 rounded border border-border bg-card px-2 text-center text-sm tabular-nums outline-none focus:border-[#1890ff]"
        />
        <span className="text-muted-foreground">天</span>
      </label>
      <div className="flex gap-1.5" role="group" aria-label="常用天数">
        {DAY_PRESETS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDays(String(d))}
            aria-pressed={n === d}
            className={cn('h-7 rounded border px-2 text-xs', n === d ? 'border-[#1890ff] text-[#1890ff]' : 'border-border text-muted-foreground hover:text-foreground')}
          >
            {d} 天
          </button>
        ))}
      </div>
      {ok && <span className="text-xs text-muted-foreground tabular-nums">到期 {rentEndFrom(start, n)}</span>}
      <button
        type="button"
        disabled={!ok || count === 0}
        onClick={() => onApply({ start, days: n, end: rentEndFrom(start, n) })}
        className="ml-auto h-8 rounded bg-[#1890ff] px-4 text-sm text-[#ffffff] hover:bg-[#1677d9] disabled:cursor-not-allowed disabled:opacity-50"
      >
        应用到已选（{count}）
      </button>
    </div>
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
  addressId,
  onBack,
  onHome,
  onSubmit,
}: {
  biz: PortalBiz
  rows: PurchaseRow[]
  addressId: string
  onBack: () => void
  onHome: () => void
  onSubmit: (orderCount: number) => void
}) {
  const addresses = useAddresses()
  const [addrId, setAddrId] = useState(addressId)
  const [expanded, setExpanded] = useState(false)
  const [addrEditor, setAddrEditor] = useState<AddrEditor>(null)
  const [error, setError] = useState<string | null>(null)

  const address = addresses.find((a) => a.id === addrId) ?? defaultAddress(addresses)
  const isRent = biz === 'rent'
  const groups = groupByShop(rows)
  const goodsTotal = rows.reduce((s, r) => s + rowAmount(r), 0)
  const deposit = rows.reduce((s, r) => s + rowDeposit(r), 0)
  const freight = useFreight(rows, address)
  const freightOf = (shop: string) => freight.shops.find((f) => f.shop === shop)
  const payable = goodsTotal + deposit + freight.fee

  const ordered = address ? [address, ...addresses.filter((a) => a.id !== address.id)] : addresses
  const visibleAddrs = expanded ? ordered : ordered.slice(0, 1)

  const submit = () => {
    if (!address) {
      setError('请先新增收货地址')
      return
    }
    if (isRent) {
      const bad = rows.find((r) => !validRentTerm(r.it.start, r.it.end))
      if (bad) {
        setError(`「${bad.g.name} ${bad.g.spec}」未设置有效租期，请返回进货单修改`)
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
          <div className="flex items-center gap-4 text-sm">
            <button type="button" onClick={() => setAddrEditor({ mode: 'create' })} className="flex items-center gap-1 text-[#1890ff] hover:underline">
              <Plus className="size-4" aria-hidden />
              新增地址
            </button>
            {addresses.length > 1 && (
              <button type="button" onClick={() => setExpanded((v) => !v)} className="flex items-center gap-1 text-[#1890ff] hover:underline" aria-expanded={expanded}>
                {expanded ? '收起地址' : `展开更多地址（${addresses.length - 1}）`}
                {expanded ? <ChevronUp className="size-4" aria-hidden /> : <ChevronDown className="size-4" aria-hidden />}
              </button>
            )}
          </div>
        }
      >
        {addresses.length === 0 ? (
          <p className="text-sm text-muted-foreground">暂无收货地址，请先新增</p>
        ) : (
          <div role="radiogroup" aria-label="收货地址" className="grid gap-3 md:grid-cols-2">
            {visibleAddrs.map((a) => {
              const active = a.id === address?.id
              return (
                <div
                  key={a.id}
                  className={cn(
                    'flex items-start gap-3 rounded-md border p-4 transition-colors',
                    active ? 'border-[#1890ff] bg-[#e6f4ff]' : 'border-border hover:border-[#1890ff]',
                  )}
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setAddrId(a.id)}
                    className="flex min-w-0 flex-1 items-start gap-3 text-left"
                  >
                    <MapPin className={cn('mt-0.5 size-4 shrink-0', active ? 'text-[#1890ff]' : 'text-muted-foreground')} aria-hidden />
                    <span className="flex min-w-0 flex-col gap-1 text-sm">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-foreground">{a.name}</span>
                        <span className="tabular-nums text-muted-foreground">{a.phone}</span>
                        {a.isDefault && <span className="rounded-sm bg-[#1890ff] px-1.5 text-xs text-[#ffffff]">默认</span>}
                        {a.tag && <span className="rounded-sm border border-border px-1.5 text-xs text-muted-foreground">{a.tag}</span>}
                      </span>
                      <span className="text-pretty leading-relaxed text-muted-foreground">{addressText(a)}</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddrEditor({ mode: 'edit', address: a })}
                    className="flex shrink-0 items-center gap-1 text-sm text-[#1890ff] hover:underline"
                    aria-label={`编辑 ${a.name} 的收货地址`}
                  >
                    <Pencil className="size-3.5" aria-hidden />
                    编辑
                  </button>
                </div>
              )
            })}
          </div>
        )}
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

      <Panel title="商品清单">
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
                      {isRent && <th className="px-2 py-2 text-right font-normal">租期</th>}
                      {isRent && <th className="px-2 py-2 text-right font-normal">租期天数</th>}
                      {isRent && <th className="px-2 py-2 text-right font-normal">押金（元）</th>}
                      <th className="px-4 py-2 text-right font-normal">商品总额（元）</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((r) => (
                      <tr key={r.key} className="border-b border-border last:border-b-0">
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
                        {isRent && (
                          <td className="whitespace-nowrap px-2 py-3 text-right tabular-nums">
                            {r.it.start ?? '—'} 至 {r.it.end ?? '—'}
                          </td>
                        )}
                        {isRent && <td className="px-2 py-3 text-right tabular-nums">{r.it.days ?? 0} 天</td>}
                        {isRent && <td className="px-2 py-3 text-right tabular-nums">¥{money(rowDeposit(r))}</td>}
                        <td className="px-4 py-3 text-right tabular-nums">¥{money(rowAmount(r))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="flex flex-wrap items-center gap-4 border-t border-border px-4 py-3 text-sm">
                  <span className="ml-auto text-muted-foreground">
                    店铺小计：<span className="font-medium text-foreground tabular-nums">¥{money(sub + (freightOf(shop)?.fee ?? 0))}</span>
                  </span>
                </div>
                <FreightDetail freight={freightOf(shop)} />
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
            <dd className="tabular-nums">{freightLabel(freight.fee, freight.cod)}</dd>
          </div>
          {freight.cod && <p className="text-xs text-muted-foreground">到付运费由物流在收货时收取，不计入订单金额</p>}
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
        <button type="button" onClick={onBack} className="h-12 rounded-md border border-border px-6 text-base hover:border-[#1890ff] hover:text-[#1890ff]">
          返回进货单
        </button>
        <button type="button" onClick={submit} className={SUBMIT_BTN}>
          提交商家接单
        </button>
      </div>

      {addrEditor && (
        <AddressDialog
          address={addrEditor.mode === 'edit' ? addrEditor.address : undefined}
          onClose={() => setAddrEditor(null)}
          onSaved={(a) => {
            setAddrId(a.id)
            setAddrEditor(null)
          }}
        />
      )}
    </div>
  )
}

function FreightDetail({ freight }: { freight: ShopFreight | undefined }) {
  if (!freight || freight.lines.length === 0) return null
  return (
    <ul className="flex flex-col gap-1 border-t border-dashed border-border bg-muted/40 px-4 py-2.5 text-xs text-muted-foreground">
      {freight.lines.map((l) => (
        <li key={l.template.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>
            运费：<span className="text-foreground">{l.template.name}</span>（{l.template.rule.mode}）
          </span>
          <span>{l.note}</span>
          <span className="ml-auto text-sm text-foreground tabular-nums">{l.cod ? '到付' : `¥${money(l.fee)}`}</span>
        </li>
      ))}
    </ul>
  )
}
