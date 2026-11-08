'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import Image from 'next/image'
import {
  BadgeCheck,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Handshake,
  MapPin,
  Minus,
  Package,
  Plus,
  Receipt,
  ShoppingCart,
  Store,
  Trash2,
  Search,
  X,
  type LucideIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { DialogField, DialogInput, Modal, PRIMARY_BTN } from '@/components/goods-list'
import {
  fmtCny,
  initialPurchaseList,
  portalCategories,
  portalGoods,
  portalShops,
  portalStats,
  priceUnit,
  type PortalBiz,
  portalFloors,
  type PortalFloor,
  type PortalGoods,
  type PortalShop,
  type PurchaseItem,
} from '@/lib/portal-data'
import type { RoleId } from '@/lib/menu'

type PortalView =
  | { kind: 'home' }
  | { kind: 'zone'; biz: PortalBiz }
  | { kind: 'detail'; id: string }
  | { kind: 'shop'; name: string }
  | { kind: 'purchase' }
type BizFilter = 'all' | PortalBiz
type NavId = 'home' | PortalBiz

type BargainRecord = { goodsId: string; qty: number; days?: number; price: number; note: string; at: string }

export function PortalPage({
  onEnter,
  onOpenWorkbench,
}: {
  onEnter: () => void
  onOpenWorkbench: (role: RoleId, menuId: string) => void
}) {
  const [view, setViewState] = useState<PortalView>({ kind: 'home' })
  const [stack, setStack] = useState<PortalView[]>([])
  /** 顶级切换：清空返回栈 */
  const setView = (v: PortalView) => {
    setViewState(v)
    setStack([])
    window.scrollTo({ top: 0 })
  }
  /** 下钻：记录来源，便于「返回」回到原列表 */
  const pushView = (v: PortalView) => {
    setStack((s) => [...s, view])
    setViewState(v)
    window.scrollTo({ top: 0 })
  }
  const goBack = () => {
    const prev = stack[stack.length - 1] ?? { kind: 'home' }
    setStack((s) => s.slice(0, -1))
    setViewState(prev)
    window.scrollTo({ top: 0 })
  }
  const [purchase, setPurchase] = useState<PurchaseItem[]>(initialPurchaseList)
  const [bargains, setBargains] = useState<BargainRecord[]>([])
  const [bargainFor, setBargainFor] = useState<PortalGoods | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const notify = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(null), 2600)
  }

  const [search, setSearch] = useState<SearchState>({ keyword: '', region: '', category: '' })

  const goods = useMemo(() => portalGoods.filter((g) => matchSearch(g, search)), [search])

  const addToPurchase = (g: PortalGoods, qty: number, days?: number) => {
    setPurchase((prev) => {
      const exists = prev.find((p) => p.goodsId === g.id)
      if (exists) return prev.map((p) => (p.goodsId === g.id ? { ...p, qty: p.qty + qty, days: days ?? p.days } : p))
      return [...prev, { goodsId: g.id, qty, days, addedAt: nowStamp() }]
    })
    notify(`已加入进货单：${g.name}`)
  }

  const submitBargain = (r: Omit<BargainRecord, 'at'>) => {
    setBargains((prev) => [...prev, { ...r, at: nowStamp() }])
    setBargainFor(null)
    notify('议价已发起，商家回复后可在「我的订单 · 议价中」查看')
  }

  const detailGoods = view.kind === 'detail' ? portalGoods.find((g) => g.id === view.id) : undefined
  const detailShop = view.kind === 'shop' ? portalShops.find((s) => s.name === view.name) : undefined
  const activeNav: NavId | null = view.kind === 'home' ? 'home' : view.kind === 'zone' ? view.biz : null
  const openGoods = (id: string) => pushView({ kind: 'detail', id })
  const openShop = (name: string) => pushView({ kind: 'shop', name })

  return (
    <div className="flex min-h-full flex-col bg-[#f0f2f5]">
      <PortalHeader active={activeNav} onNav={(id) => setView(id === 'home' ? { kind: 'home' } : { kind: 'zone', biz: id })} />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-6">
        {view.kind === 'home' && (
          <Home
            goods={goods}
            search={search}
            onSearch={setSearch}
            purchaseCount={purchase.length}
            bargainCount={bargains.length}
            onOpenGoods={openGoods}
            onOpenShop={openShop}
            onPurchase={() => setView({ kind: 'purchase' })}
            onOpenWorkbench={onOpenWorkbench}
          />
        )}
        {view.kind === 'zone' && <ZoneList key={view.biz} biz={view.biz} onOpenGoods={openGoods} onOpenShop={openShop} />}
        {view.kind === 'detail' && detailGoods && (
          <GoodsDetail
            goods={detailGoods}
            pendingBargain={bargains.find((b) => b.goodsId === detailGoods.id)}
            onBack={goBack}
            onAdd={(qty, days) => addToPurchase(detailGoods, qty, days)}
            onViewBargain={() => setView({ kind: 'purchase' })}
            onOpenShop={() => openShop(detailGoods.shop)}
            purchase={purchase}
            onRemovePurchase={(id) => setPurchase((p) => p.filter((x) => x.goodsId !== id))}
            onViewPurchase={() => setView({ kind: 'purchase' })}
            onOpenGoods={openGoods}
            onBargain={(g) => setBargainFor(g)}
            onCheckout={() => {
              notify(`已按店铺拆分生成 ${new Set(purchase.map((p) => portalGoods.find((g) => g.id === p.goodsId)?.shop)).size} 张订单草稿`)
              onOpenWorkbench('buyer', 'buyer-orders')
            }}
          />
        )}
        {view.kind === 'shop' && detailShop && <ShopDetail shop={detailShop} onBack={goBack} onOpenGoods={openGoods} />}
        {view.kind === 'purchase' && (
          <PurchaseList
            items={purchase}
            onBack={() => setView({ kind: 'home' })}
            onOpenGoods={openGoods}
            onRemove={(id) => setPurchase((p) => p.filter((x) => x.goodsId !== id))}
            onBargain={(g) => setBargainFor(g)}
            onCheckout={() => {
              notify(`已按店铺拆分生成 ${new Set(purchase.map((p) => portalGoods.find((g) => g.id === p.goodsId)?.shop)).size} 张订单草稿`)
              onOpenWorkbench('buyer', 'buyer-orders')
            }}
          />
        )}
      </main>

      <footer className="border-t border-border bg-card">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-6 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span>租售店铺 · 建筑周转物资租赁与销售平台</span>
          <span>交易由平台托管 · 押金在线缴纳原路退回 · 合同在线签署</span>
        </div>
      </footer>

      {bargainFor && (
        <BargainDialog
          goods={bargainFor}
          defaultQty={purchase.find((p) => p.goodsId === bargainFor.id)?.qty}
          defaultDays={purchase.find((p) => p.goodsId === bargainFor.id)?.days}
          onClose={() => setBargainFor(null)}
          onSubmit={submitBargain}
        />
      )}

      {toast && (
        <div role="status" className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-md bg-foreground px-4 py-2 text-sm text-background shadow-lg">
          {toast}
        </div>
      )}
    </div>
  )
}

/* ---------------- 头部 ---------------- */

function PortalHeader({ active, onNav }: { active: NavId | null; onNav: (id: NavId) => void }) {
  const navs: { id: NavId; label: string }[] = [
    { id: 'home', label: '首页' },
    { id: 'rent', label: '租赁专区' },
    { id: 'sale', label: '出售专区' },
  ]
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-card">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-4 px-6">
        <button type="button" onClick={() => onNav('home')} className="flex items-center gap-2">
          <div className="flex size-7 items-center justify-center rounded bg-[#1890ff] text-white">
            <Store className="size-4" aria-hidden />
          </div>
          <span className="text-base font-semibold">租售店铺</span>
        </button>
        <nav className="hidden items-center gap-1 text-sm md:flex" aria-label="门户导航">
          {navs.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => onNav(n.id)}
              className={cn(
                'rounded px-3 py-1.5 transition-colors',
                active === n.id ? 'bg-[#1890ff]/10 font-medium text-[#1890ff]' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {n.label}
            </button>
          ))}
        </nav>
      </div>
    </header>
  )
}

/* ---------------- 首页 ---------------- */

function Home({
  goods,
  search,
  onSearch,
  purchaseCount,
  bargainCount,
  onOpenGoods,
  onOpenShop,
  onPurchase,
  onOpenWorkbench,
}: {
  goods: PortalGoods[]
  search: SearchState
  onSearch: (s: SearchState) => void
  onOpenShop: (name: string) => void
  purchaseCount: number
  bargainCount: number
  onOpenGoods: (id: string) => void
  onPurchase: () => void
  onOpenWorkbench: (role: RoleId, menuId: string) => void
}) {
  const entries: WorkbenchEntry[] = [
    { icon: ShoppingCart, label: '我的进货单', desc: `${purchaseCount} 件待下单`, badge: purchaseCount, onClick: onPurchase },
    { icon: Store, label: '我的店铺', desc: '店铺信息与商品管理', onClick: () => onOpenWorkbench('seller', 'seller-shop') },
    {
      icon: ClipboardList,
      label: '我的订单',
      desc: `待付款 2 · 待收货 1${bargainCount ? ` · 议价中 ${bargainCount}` : ''}`,
      badge: bargainCount,
      onClick: () => onOpenWorkbench('buyer', 'buyer-orders'),
    },
    { icon: Receipt, label: '我的结算单', desc: '本月待付 ¥86,400', onClick: () => onOpenWorkbench('buyer', 'buyer-settle') },
  ]
  const hasSearch = Boolean(search.keyword.trim() || search.region || search.category)
  const [biz, setBiz] = useState<BizFilter>('all')
  const shown = biz === 'all' ? goods : goods.filter((g) => g.biz === biz)

  return (
    <>
      {/* 首屏：平台价值 + 开通店铺引导 */}
      <section className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col justify-between gap-6 rounded-md bg-[#1f2d3d] p-8 text-white">
          <div className="flex flex-col gap-3">
            <span className="w-fit rounded-sm bg-white/10 px-2 py-0.5 text-xs text-white/80">建筑周转物资 · 租赁与销售</span>
            <h1 className="text-balance text-2xl font-semibold leading-snug md:text-3xl">
              模板、脚手架、钢支撑
              <br />
              在线询价、议价、签约、结算一站完成
            </h1>
            <p className="max-w-lg text-pretty text-sm leading-relaxed text-white/70">
              商家自营与委托代理商品统一展示，支持在线议价与合同签署；押金由平台托管、归还后原路退回。
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              ['入驻店铺', portalStats.shops],
              ['在售在租商品', portalStats.goods],
              ['累计成交', portalStats.deals],
              ['累计交易额', portalStats.gmv],
            ].map(([k, v]) => (
              <div key={k} className="flex flex-col gap-0.5">
                <dt className="text-xs text-white/60">{k}</dt>
                <dd className="text-lg font-semibold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
        </div>

        <MyWorkbenchPanel entries={entries} onOpenShop={() => onOpenWorkbench('seller', 'seller-shop')} />
      </section>

      <SearchPanel search={search} onSearch={onSearch} resultCount={goods.length} />

      {/* 商品列表 */}
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">
            {hasSearch ? '搜索结果' : '热门商品'}
            {hasSearch && <span className="ml-2 text-sm font-normal text-muted-foreground">共 {shown.length} 件</span>}
          </h2>
          <div role="tablist" className="flex items-center gap-1 rounded border border-border bg-card p-0.5 text-sm">
            {(
              [
                ['all', '全部'],
                ['rent', '租赁'],
                ['sale', '出售'],
              ] as [BizFilter, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                role="tab"
                aria-selected={biz === id}
                type="button"
                onClick={() => setBiz(id)}
                className={cn('rounded-sm px-3 py-1', biz === id ? 'bg-[#1890ff] text-white' : 'text-muted-foreground hover:text-foreground')}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {shown.length === 0 ? (
          <div className="rounded-md border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">没有匹配的商品</div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((g) => (
              <GoodsCard key={g.id} goods={g} onClick={() => onOpenGoods(g.id)} />
            ))}
          </div>
        )}
      </section>

      {/* 分类楼层 */}
      {portalFloors.map((floor) => (
        <CategoryFloor key={floor.code} floor={floor} onOpenShop={onOpenShop} />
      ))}

      {/* 优选店铺 */}
      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">优选店铺</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {portalShops.map((s) => (
            <ShopCard key={s.name} shop={s} onClick={() => onOpenShop(s.name)} />
          ))}
        </div>
      </section>
    </>
  )
}

type SearchState = { keyword: string; region: string; category: string }

/** 取地区的省/市级（"上海 · 嘉定" → "上海"） */
const regionOf = (location: string) => location.split('·')[0].trim()
const portalRegions = Array.from(new Set(portalGoods.map((g) => regionOf(g.location))))

const normalizeText = (s: string) => s.toLowerCase().replace(/[\s·、，,×x\-_/()（）]/g, '')

/** 模糊检索：按空格拆词，每个词满足 子串命中 或 字符顺序命中（如 "铝模" 匹配 "铝合金模板"） */
function fuzzyMatch(haystack: string, keyword: string) {
  const hay = normalizeText(haystack)
  return keyword
    .split(/\s+/)
    .map(normalizeText)
    .filter(Boolean)
    .every((term) => {
      if (hay.includes(term)) return true
      let i = 0
      for (const ch of hay) {
        if (ch === term[i]) i++
        if (i === term.length) return true
      }
      return false
    })
}

const categoryNameOf = (code: string) => portalCategories.find((c) => c.code === code)?.name ?? ''

function matchSearch(g: PortalGoods, s: SearchState) {
  if (s.region && regionOf(g.location) !== s.region) return false
  if (s.category && g.category !== s.category) return false
  if (!s.keyword.trim()) return true
  return fuzzyMatch([g.name, g.spec, g.shop, g.location, categoryNameOf(g.category), g.id, g.materialCode].join(' '), s.keyword)
}

const SELECT_CLS =
  'h-10 rounded border border-border bg-background px-3 text-sm outline-none focus:border-[#1890ff] disabled:text-muted-foreground'

function SearchPanel({ search, onSearch, resultCount }: { search: SearchState; onSearch: (s: SearchState) => void; resultCount: number }) {
  const hasFilter = Boolean(search.keyword.trim() || search.region || search.category)
  const hot = ['铝模', '盘扣', '钢管', '安全网', '竹胶板']
  return (
    <section aria-label="商品搜索" className="flex flex-col gap-3 rounded-md border border-border bg-card p-4">
      <form
        className="flex flex-col gap-2 md:flex-row"
        onSubmit={(e) => e.preventDefault()}
        role="search"
      >
        <div className="flex gap-2">
          <select
            aria-label="地区"
            value={search.region}
            onChange={(e) => onSearch({ ...search, region: e.target.value })}
            className={cn(SELECT_CLS, 'w-32')}
          >
            <option value="">全部地区</option>
            {portalRegions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <select
            aria-label="分类"
            value={search.category}
            onChange={(e) => onSearch({ ...search, category: e.target.value })}
            className={cn(SELECT_CLS, 'w-40')}
          >
            <option value="">全部分类</option>
            {portalCategories.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <label className="flex h-10 flex-1 items-center gap-2 rounded border border-border bg-background px-3 text-sm focus-within:border-[#1890ff]">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={search.keyword}
            onChange={(e) => onSearch({ ...search, keyword: e.target.value })}
            placeholder="搜索商品名称、规格、店铺或编码，支持模糊检索"
            aria-label="搜索关键词"
            className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
          />
          {search.keyword && (
            <button type="button" onClick={() => onSearch({ ...search, keyword: '' })} aria-label="清空关键词" className="text-muted-foreground hover:text-foreground">
              <X className="size-4" />
            </button>
          )}
        </label>
        <Button type="submit" className={cn(PRIMARY_BTN, 'h-10 px-6')}>
          搜索
        </Button>
      </form>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground">分类：</span>
          {portalCategories.map((c) => {
            const active = search.category === c.code
            return (
              <button
                key={c.code}
                type="button"
                aria-pressed={active}
                onClick={() => onSearch({ ...search, category: active ? '' : c.code })}
                className={cn(
                  'flex items-center gap-1 rounded border px-2.5 py-1',
                  active ? 'border-[#1890ff] bg-[#1890ff]/10 text-[#1890ff]' : 'border-border hover:border-[#1890ff] hover:text-[#1890ff]',
                )}
              >
                {c.name}
                <span className={cn(active ? 'text-[#1890ff]/70' : 'text-muted-foreground')}>{c.count}</span>
              </button>
            )
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground">热搜：</span>
          {hot.map((h) => (
            <button key={h} type="button" onClick={() => onSearch({ ...search, keyword: h })} className="text-muted-foreground hover:text-[#1890ff]">
              {h}
            </button>
          ))}
        </div>
        {hasFilter && (
          <div className="ml-auto flex items-center gap-3">
            <span className="text-muted-foreground">
              匹配 <span className="font-medium text-foreground">{resultCount}</span> 件
            </span>
            <button type="button" onClick={() => onSearch({ keyword: '', region: '', category: '' })} className="text-[#1890ff] hover:underline">
              清除筛选
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

type WorkbenchEntry = {
  icon: LucideIcon
  label: string
  desc: string
  badge?: number
  onClick: () => void
}

function MyWorkbenchPanel({ entries, onOpenShop }: { entries: WorkbenchEntry[]; onOpenShop: () => void }) {
  return (
    <aside aria-label="我的工作台" className="flex flex-col gap-4 rounded-md border border-border bg-card p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">我的工作台</h2>
        <button type="button" onClick={onOpenShop} className="flex items-center gap-1 text-sm text-[#1890ff] hover:underline">
          <Store className="size-4" aria-hidden />
          开通店铺
          <ChevronRight className="size-3.5" aria-hidden />
        </button>
      </div>
      <div className="grid flex-1 grid-cols-2 gap-3">
        {entries.map((e) => (
          <button
            key={e.label}
            type="button"
            onClick={e.onClick}
            className="group flex flex-col items-start gap-3 rounded-md border border-border bg-background p-4 text-left transition-colors hover:border-[#1890ff] hover:bg-[#1890ff]/5"
          >
            <div className="relative flex size-10 items-center justify-center rounded bg-[#1890ff]/10 text-[#1890ff]">
              <e.icon className="size-5" aria-hidden />
              {e.badge ? (
                <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#f5222d] px-1 text-[10px] font-medium leading-none text-white">
                  {e.badge}
                </span>
              ) : null}
            </div>
            <div className="flex w-full items-center justify-between gap-1">
              <div className="min-w-0">
                <p className="text-sm font-medium">{e.label}</p>
                <p className="truncate text-xs text-muted-foreground">{e.desc}</p>
              </div>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-[#1890ff]" aria-hidden />
            </div>
          </button>
        ))}
      </div>
    </aside>
  )
}

/* ---------------- 首页分类楼层 ---------------- */

function CategoryFloor({ floor, onOpenShop }: { floor: PortalFloor; onOpenShop: (name: string) => void }) {
  const [biz, setBiz] = useState<PortalBiz>('sale')
  const [sub, setSub] = useState('')
  const items = floor.items.filter((i) => i.biz === biz && (!sub || i.sub === sub)).slice(0, 6)
  const navItems = ['', ...floor.subs]

  return (
    <section aria-label={floor.title} className="grid gap-4 lg:grid-cols-[300px_1fr]">
      <aside className="relative flex min-h-[560px] flex-col overflow-hidden rounded-md">
        <Image src={floor.image} alt="" fill sizes="300px" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#e8f0fb] via-[#e8f0fb]/90 to-[#e8f0fb]/40" aria-hidden />
        <div className="relative flex flex-col gap-4 p-6 pb-0">
          <div className="flex items-end justify-between">
            <h2 className="text-3xl font-bold tracking-tight">{floor.title}</h2>
            <button type="button" className="flex items-center text-sm text-muted-foreground hover:text-[#1890ff]">
              更多
              <ChevronRight className="size-3.5" aria-hidden />
            </button>
          </div>
          <div role="tablist" aria-label="交易方式" className="flex w-fit rounded bg-card p-0.5 text-sm shadow-sm">
            {(['sale', 'rent'] as const).map((b) => (
              <button
                key={b}
                role="tab"
                aria-selected={biz === b}
                type="button"
                onClick={() => setBiz(b)}
                className={cn('rounded px-4 py-1', biz === b ? 'bg-[#1890ff] text-white' : 'text-foreground hover:text-[#1890ff]')}
              >
                {b === 'sale' ? '出售' : '出租'}
              </button>
            ))}
          </div>
        </div>
        <ul className="relative mt-4 flex flex-col">
          {navItems.map((s) => {
            const active = sub === s
            return (
              <li key={s || 'all'}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSub(s)}
                  className={cn(
                    'flex w-full items-center gap-3 px-6 py-3 text-left text-sm transition-colors',
                    active ? 'bg-gradient-to-r from-[#1890ff] to-[#1890ff]/60 text-white' : 'text-foreground hover:bg-card/70',
                  )}
                >
                  <span className={cn('size-2 shrink-0', active ? 'bg-white' : 'bg-[#1890ff]')} aria-hidden />
                  {s || '全部'}
                </button>
              </li>
            )
          })}
        </ul>
      </aside>

      {items.length === 0 ? (
        <div className="flex items-center justify-center rounded-md border border-dashed border-border bg-card text-sm text-muted-foreground">
          该子类暂无{biz === 'sale' ? '出售' : '出租'}商品
        </div>
      ) : (
        <div className="grid content-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((i) => (
            <article key={i.id} className="group flex flex-col overflow-hidden rounded-md border border-border bg-card transition-colors hover:border-[#1890ff]">
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
                <Image
                  src={i.image}
                  alt={i.name}
                  fill
                  sizes="(min-width: 1280px) 280px, (min-width: 640px) 50vw, 100vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <div className="flex flex-col gap-1.5 p-4 text-sm">
                <h3 className="truncate font-semibold">{i.name}</h3>
                <p className="truncate text-muted-foreground">
                  店铺：
                  <button type="button" onClick={() => onOpenShop(i.shop)} className="hover:text-[#1890ff] hover:underline">
                    {i.shop}
                  </button>
                </p>
                <p className="text-muted-foreground">
                  价格：
                  <span className="text-base font-semibold text-[#f5222d]">{i.price.toFixed(2)}</span>
                  <span className="text-[#f5222d]"> 元/{i.unit}</span>
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

/* ---------------- 店铺卡片 ---------------- */

function ShopCard({ shop: s, onClick }: { shop: PortalShop; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex flex-col overflow-hidden rounded-md border border-border bg-card text-left transition-colors hover:border-[#1890ff]"
    >
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-muted">
        <Image
          src={s.image}
          alt={`${s.name}封面`}
          fill
          sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw"
          className="object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <span className="absolute left-3 top-3 rounded bg-card/90 px-1.5 py-0.5 shadow-sm">
          <BizTag kind={s.kind} />
        </span>
      </div>
      <div className="flex w-full flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="truncate text-sm font-medium">{s.name}</h3>
          <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="size-3" aria-hidden />
            {s.location}
          </span>
        </div>
        <p className="truncate text-xs text-muted-foreground">主营：{s.main}</p>
        <div className="flex items-center gap-6 border-t border-border pt-2 text-xs text-muted-foreground">
          <span>商品 {s.goodsCount}</span>
          <span>成交 {s.dealCount}</span>
        </div>
      </div>
    </button>
  )
}

/* ---------------- 租赁 / 出售专区 ---------------- */

type ZoneSort = 'default' | 'priceAsc' | 'priceDesc' | 'stockDesc'
type ZoneFilter = {
  keyword: string
  region: string
  category: string
  shopKind: '' | '自营' | '委托'
  bargainOnly: boolean
  sort: ZoneSort
}
const EMPTY_ZONE_FILTER: ZoneFilter = { keyword: '', region: '', category: '', shopKind: '', bargainOnly: false, sort: 'default' }

function FilterRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-4 border-b border-dashed border-border py-2.5 last:border-b-0">
      <span className="w-16 shrink-0 pt-1 text-xs text-muted-foreground">{label}</span>
      <div className="flex flex-wrap gap-x-1 gap-y-1.5">{children}</div>
    </div>
  )
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn('rounded px-2.5 py-1 text-sm transition-colors', active ? 'bg-[#1890ff] text-white' : 'text-foreground hover:text-[#1890ff]')}
    >
      {children}
    </button>
  )
}

function ZoneList({ biz, onOpenGoods, onOpenShop }: { biz: PortalBiz; onOpenGoods: (id: string) => void; onOpenShop: (name: string) => void }) {
  const isRent = biz === 'rent'
  const [f, setF] = useState<ZoneFilter>(EMPTY_ZONE_FILTER)
  const patch = (p: Partial<ZoneFilter>) => setF((prev) => ({ ...prev, ...p }))

  const zoneGoods = useMemo(() => portalGoods.filter((g) => g.biz === biz), [biz])
  const regions = useMemo(() => Array.from(new Set(zoneGoods.map((g) => regionOf(g.location)))), [zoneGoods])
  const categories = useMemo(() => {
    const codes = new Set(zoneGoods.map((g) => g.category))
    return portalCategories.filter((c) => codes.has(c.code)).map((c) => ({ ...c, count: zoneGoods.filter((g) => g.category === c.code).length }))
  }, [zoneGoods])
  const shops = useMemo(() => portalShops.filter((s) => zoneGoods.some((g) => g.shop === s.name)), [zoneGoods])

  const result = useMemo(() => {
    const list = zoneGoods.filter((g) => {
      if (!matchSearch(g, f)) return false
      if (f.shopKind && g.shopKind !== f.shopKind) return false
      if (f.bargainOnly && !g.bargainable) return false
      return true
    })
    switch (f.sort) {
      case 'priceAsc':
        return [...list].sort((a, b) => a.price - b.price)
      case 'priceDesc':
        return [...list].sort((a, b) => b.price - a.price)
      case 'stockDesc':
        return [...list].sort((a, b) => b.stock - a.stock)
      default:
        return list
    }
  }, [zoneGoods, f])

  const activeChips: { label: string; clear: () => void }[] = [
    f.keyword.trim() ? { label: `关键词：${f.keyword.trim()}`, clear: () => patch({ keyword: '' }) } : null,
    f.region ? { label: `地区：${f.region}`, clear: () => patch({ region: '' }) } : null,
    f.category ? { label: `分类：${categoryNameOf(f.category)}`, clear: () => patch({ category: '' }) } : null,
    f.shopKind ? { label: `店铺：${f.shopKind}`, clear: () => patch({ shopKind: '' }) } : null,
    f.bargainOnly ? { label: '仅看可议价', clear: () => patch({ bargainOnly: false }) } : null,
  ].filter((x): x is { label: string; clear: () => void } => x !== null)

  const sorts: [ZoneSort, string][] = [
    ['default', '综合'],
    ['priceAsc', isRent ? '租金从低到高' : '价格从低到高'],
    ['priceDesc', isRent ? '租金从高到低' : '价格从高到低'],
    ['stockDesc', isRent ? '可租数量' : '库存优先'],
  ]

  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="面包屑" className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <span>首页</span>
        <ChevronRight className="size-3" aria-hidden />
        <span className="text-foreground">{isRent ? '租赁专区' : '出售专区'}</span>
      </nav>

      <section className={cn('flex items-center justify-between rounded-md border px-6 py-5', isRent ? 'border-[#1890ff]/30 bg-[#1890ff]/5' : 'border-[#fa8c16]/30 bg-[#fa8c16]/5')}>
        <div>
          <h1 className="text-xl font-semibold">{isRent ? '租赁专区' : '出售专区'}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isRent ? '周转物资按天计租，押金平台托管、归还后原路退回。' : '现货直销与退场物资处置，含税开票、支持批量议价。'}
          </p>
        </div>
        <div className="hidden items-center gap-6 text-center text-sm sm:flex">
          <div>
            <p className={cn('text-2xl font-semibold tabular-nums', isRent ? 'text-[#1890ff]' : 'text-[#fa8c16]')}>{zoneGoods.length}</p>
            <p className="text-xs text-muted-foreground">在架商品</p>
          </div>
          <div>
            <p className={cn('text-2xl font-semibold tabular-nums', isRent ? 'text-[#1890ff]' : 'text-[#fa8c16]')}>{shops.length}</p>
            <p className="text-xs text-muted-foreground">供应店铺</p>
          </div>
        </div>
      </section>

      <section aria-label="筛选条件" className="rounded-md border border-border bg-card px-4 py-1">
        <FilterRow label="分类">
          <FilterChip active={!f.category} onClick={() => patch({ category: '' })}>
            全部
          </FilterChip>
          {categories.map((c) => (
            <FilterChip key={c.code} active={f.category === c.code} onClick={() => patch({ category: f.category === c.code ? '' : c.code })}>
              {c.name}
              <span className={cn('ml-1 text-xs', f.category === c.code ? 'text-white/80' : 'text-muted-foreground')}>{c.count}</span>
            </FilterChip>
          ))}
        </FilterRow>
        <FilterRow label="地区">
          <FilterChip active={!f.region} onClick={() => patch({ region: '' })}>
            全部
          </FilterChip>
          {regions.map((r) => (
            <FilterChip key={r} active={f.region === r} onClick={() => patch({ region: f.region === r ? '' : r })}>
              {r}
            </FilterChip>
          ))}
        </FilterRow>
        <FilterRow label="店铺类型">
          {(['', '自营', '委托'] as const).map((k) => (
            <FilterChip key={k || 'all'} active={f.shopKind === k} onClick={() => patch({ shopKind: k })}>
              {k || '全部'}
            </FilterChip>
          ))}
          <label className="ml-4 flex items-center gap-1.5 text-sm">
            <input type="checkbox" checked={f.bargainOnly} onChange={(e) => patch({ bargainOnly: e.target.checked })} className="accent-[#1890ff]" />
            仅看可议价
          </label>
        </FilterRow>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3 rounded-md border border-border bg-card px-4 py-2">
          <div role="tablist" aria-label="排序" className="flex items-center text-sm">
            {sorts.map(([id, label]) => (
              <button
                key={id}
                role="tab"
                aria-selected={f.sort === id}
                type="button"
                onClick={() => patch({ sort: id })}
                className={cn('border-r border-border px-3 py-1 last:border-r-0', f.sort === id ? 'font-medium text-[#1890ff]' : 'text-muted-foreground hover:text-foreground')}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="ml-auto flex h-8 w-64 items-center gap-2 rounded border border-border bg-background px-2.5 text-sm focus-within:border-[#1890ff]">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <input
              type="search"
              value={f.keyword}
              onChange={(e) => patch({ keyword: e.target.value })}
              placeholder={`在${isRent ? '租赁' : '出售'}专区内搜索`}
              aria-label="专区内搜索"
              className="min-w-0 flex-1 bg-transparent outline-none"
            />
          </label>
          <span className="text-xs text-muted-foreground">
            共 <span className="font-medium text-foreground">{result.length}</span> 件
          </span>
        </div>

        {activeChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted-foreground">已选：</span>
            {activeChips.map((c) => (
              <button
                key={c.label}
                type="button"
                onClick={c.clear}
                className="flex items-center gap-1 rounded border border-[#1890ff]/40 bg-[#1890ff]/5 px-2 py-0.5 text-[#1890ff]"
              >
                {c.label}
                <X className="size-3" aria-hidden />
              </button>
            ))}
            <button type="button" onClick={() => setF(EMPTY_ZONE_FILTER)} className="text-muted-foreground hover:text-[#1890ff]">
              清空全部
            </button>
          </div>
        )}

        {result.length === 0 ? (
          <div className="rounded-md border border-dashed border-border bg-card p-12 text-center text-sm text-muted-foreground">
            没有符合条件的商品，试试放宽筛选条件
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {result.map((g) => (
              <GoodsCard key={g.id} goods={g} onClick={() => onOpenGoods(g.id)} />
            ))}
          </div>
        )}
      </section>

      {shops.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">{isRent ? '租赁' : '出售'}店铺</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shops.map((s) => (
              <ShopCard key={s.name} shop={s} onClick={() => onOpenShop(s.name)} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

/* ---------------- 店铺详情 ---------------- */

function ShopDetail({ shop: s, onBack, onOpenGoods }: { shop: PortalShop; onBack: () => void; onOpenGoods: (id: string) => void }) {
  const [biz, setBiz] = useState<BizFilter>('all')
  const [keyword, setKeyword] = useState('')
  const shopGoods = useMemo(() => portalGoods.filter((g) => g.shop === s.name), [s.name])
  const rentCount = shopGoods.filter((g) => g.biz === 'rent').length
  const saleCount = shopGoods.length - rentCount
  const shown = shopGoods.filter((g) => (biz === 'all' || g.biz === biz) && (!keyword.trim() || fuzzyMatch(`${g.name} ${g.spec} ${g.id}`, keyword)))

  const tabs: [BizFilter, string, number][] = [
    ['all', '全部商品', shopGoods.length],
    ['rent', '出租', rentCount],
    ['sale', '出售', saleCount],
  ]

  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="面包屑" className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <button type="button" onClick={onBack} className="flex items-center gap-1 hover:text-[#1890ff]">
          <ChevronLeft className="size-3.5" aria-hidden />
          返回
        </button>
        <ChevronRight className="size-3" aria-hidden />
        <span>店铺</span>
        <ChevronRight className="size-3" aria-hidden />
        <span className="text-foreground">{s.name}</span>
      </nav>

      <section className="overflow-hidden rounded-md border border-border bg-card">
        <div className="relative h-36 w-full bg-muted">
          <Image src={s.image} alt={`${s.name}封面`} fill priority sizes="1152px" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-foreground/70 via-foreground/40 to-transparent" />
          <div className="absolute inset-x-6 bottom-4 flex flex-wrap items-end justify-between gap-3 text-background">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-semibold">{s.name}</h1>
                <BizTag kind={s.kind} />
                <span className="flex items-center gap-1 text-xs">
                  <BadgeCheck className="size-3.5 text-[#52c41a]" aria-hidden />
                  平台认证
                </span>
                {s.deposit !== undefined && (
                  <span className="flex items-center gap-1 rounded bg-background/15 px-1.5 text-xs ring-1 ring-inset ring-background/30" title="该店铺已向平台缴纳保证金，交易纠纷可按规则从保证金先行赔付">
                    <ShieldCheck className="size-3.5 text-[#52c41a]" aria-hidden />
                    已缴保证金 ¥ {s.deposit.toLocaleString('zh-CN')}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs opacity-90">{s.company}</p>
            </div>
            <div className="flex items-center gap-6 text-center text-xs">
              <div>
                <p className="text-lg font-semibold tabular-nums">{s.goodsCount}</p>
                <p className="opacity-80">在架商品</p>
              </div>
              <div>
                <p className="text-lg font-semibold tabular-nums">{s.dealCount}</p>
                <p className="opacity-80">累计成交</p>
              </div>
            </div>
          </div>
        </div>
        <dl className="grid gap-x-8 gap-y-2 px-6 py-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex gap-2">
            <dt className="shrink-0 text-muted-foreground">主营：</dt>
            <dd>{s.main}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="shrink-0 text-muted-foreground">所在地：</dt>
            <dd className="flex items-center gap-1">
              <MapPin className="size-3.5 text-muted-foreground" aria-hidden />
              {s.location}
            </dd>
          </div>
          <div className="flex gap-2">
            <dt className="shrink-0 text-muted-foreground">联系人：</dt>
            <dd>
              {s.contact} <span className="font-mono text-muted-foreground">{s.phone}</span>
            </dd>
          </div>
          <div className="flex gap-2">
            <dt className="shrink-0 text-muted-foreground">开店时间：</dt>
            <dd className="tabular-nums">{s.since}</dd>
          </div>
        </dl>
      </section>

      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <aside className="flex h-fit flex-col gap-4 rounded-md border border-border bg-card p-4 text-sm">
          <div>
            <h2 className="font-medium">店铺简介</h2>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{s.intro}</p>
          </div>
          <div>
            <h2 className="font-medium">服务承诺</h2>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {s.promises.map((p) => (
                <li key={p} className="rounded border border-[#52c41a]/40 bg-[#52c41a]/5 px-2 py-0.5 text-xs text-[#389e0d]">
                  {p}
                </li>
              ))}
            </ul>
          </div>
          <div className="border-t border-border pt-3">
            <h2 className="font-medium">商品构成</h2>
            <dl className="mt-2 flex flex-col gap-1.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">出租商品</dt>
                <dd className="tabular-nums">{rentCount}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">出售商品</dt>
                <dd className="tabular-nums">{saleCount}</dd>
              </div>
            </dl>
          </div>
        </aside>

        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3 rounded-md border border-border bg-card px-4 py-2">
            <div role="tablist" className="flex items-center gap-1 text-sm">
              {tabs.map(([id, label, n]) => (
                <button
                  key={id}
                  role="tab"
                  aria-selected={biz === id}
                  type="button"
                  onClick={() => setBiz(id)}
                  className={cn('rounded px-3 py-1', biz === id ? 'bg-[#1890ff]/10 font-medium text-[#1890ff]' : 'text-muted-foreground hover:text-foreground')}
                >
                  {label}
                  <span className="ml-1 text-xs opacity-70">{n}</span>
                </button>
              ))}
            </div>
            <label className="ml-auto flex h-8 w-56 items-center gap-2 rounded border border-border bg-background px-2.5 text-sm focus-within:border-[#1890ff]">
              <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <input
                type="search"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="搜索本店商品"
                aria-label="搜索本店商品"
                className="min-w-0 flex-1 bg-transparent outline-none"
              />
            </label>
          </div>
          {shown.length === 0 ? (
            <div className="rounded-md border border-dashed border-border bg-card p-12 text-center text-sm text-muted-foreground">该店铺暂无匹配商品</div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {shown.map((g) => (
                <GoodsCard key={g.id} goods={g} onClick={() => onOpenGoods(g.id)} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function GoodsCard({ goods: g, onClick }: { goods: PortalGoods; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col overflow-hidden rounded-md border border-border bg-card text-left transition-shadow hover:border-[#1890ff] hover:shadow-sm"
    >
      <div className="relative aspect-[4/3] w-full bg-muted">
        <Image src={g.image} alt={g.name} fill sizes="(min-width: 1024px) 360px, 100vw" className="object-cover" />
        <span className={cn('absolute left-2 top-2 rounded-sm px-1.5 py-0.5 text-[11px] font-medium text-white', g.biz === 'rent' ? 'bg-[#1890ff]' : 'bg-[#fa8c16]')}>
          {g.biz === 'rent' ? '出租' : '出售'}
        </span>
      </div>
      <div className="flex flex-col gap-2 p-4">
        <div>
          <p className="truncate text-sm font-medium">{g.name}</p>
          <p className="truncate text-xs text-muted-foreground">{g.spec}</p>
        </div>
        <div className="flex items-baseline gap-1">
          <span className="text-lg font-semibold text-[#fa541c] tabular-nums">¥{fmtCny(g.price)}</span>
          <span className="text-xs text-muted-foreground">{priceUnit(g)}</span>
          {g.marketPrice && <span className="ml-auto text-xs text-muted-foreground line-through">¥{fmtCny(g.marketPrice)}</span>}
        </div>
        <div className="flex flex-wrap gap-1">
          {g.bargainable && <span className="rounded-sm bg-[#fa8c16]/10 px-1.5 py-0.5 text-[11px] text-[#d46b08]">支持议价</span>}
          {g.tags.slice(0, 2).map((t) => (
            <span key={t} className="rounded-sm bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
              {t}
            </span>
          ))}
        </div>
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span className="flex items-center gap-1 truncate">
            <BizTag kind={g.shopKind} />
            <span className="truncate">{g.shop}</span>
          </span>
          <span className="shrink-0">成交 {g.dealCount}</span>
        </div>
      </div>
    </button>
  )
}

function BizTag({ kind }: { kind: '自营' | '委托' }) {
  return (
    <span className={cn('shrink-0 rounded-sm px-1 text-[10px] leading-4', kind === '自营' ? 'bg-[#1890ff]/10 text-[#1890ff]' : 'bg-[#722ed1]/10 text-[#722ed1]')}>
      {kind}
    </span>
  )
}

/* ---------------- 商品详情 ---------------- */

function GoodsDetail({
  goods: g,
  pendingBargain,
  onBack,
  onAdd,
  onViewBargain,
  onOpenShop,
  purchase,
  onRemovePurchase,
  onViewPurchase,
  onOpenGoods,
  onBargain,
  onCheckout,
}: {
  goods: PortalGoods
  pendingBargain?: BargainRecord
  onBack: () => void
  onAdd: (qty: number, days?: number) => void
  onViewBargain: () => void
  onOpenShop: () => void
  purchase: PurchaseItem[]
  onRemovePurchase: (id: string) => void
  onViewPurchase: () => void
  onOpenGoods: (id: string) => void
  onBargain: (goods: PortalGoods) => void
  onCheckout: () => void
}) {
  const shopInfo = portalShops.find((s) => s.name === g.shop)
  const isRent = g.biz === 'rent'
  const minDays = isRent ? g.minQty : 0
  const minQty = isRent ? (g.minRentQty ?? 1) : g.minQty
  const today = new Date().toISOString().slice(0, 10)
  const addDays = (iso: string, n: number) => {
    const t = new Date(iso)
    t.setDate(t.getDate() + n)
    return t.toISOString().slice(0, 10)
  }
  const [qty, setQty] = useState(String(minQty))
  const [startDate, setStartDate] = useState(today)
  const [endDate, setEndDate] = useState(() => addDays(today, Math.max(minDays - 1, 0)))
  const [address, setAddress] = useState('北京市 / 市辖区 / 海淀区')
  const q = Number(qty) || 0
  const d = isRent ? Math.max(0, Math.round((new Date(endDate).getTime() - new Date(startDate).getTime()) / 86400000) + 1) : 0
  const rate = (parseFloat(g.taxRate) || 0) / 100
  const total = isRent ? g.price * q * d : g.price * q
  const tax = total - total / (1 + rate)
  const depositTotal = isRent && g.deposit ? g.deposit * q : 0
  const qtyInvalid = q < minQty
  const daysInvalid = isRent && (d < minDays || (g.maxDays !== undefined && d > g.maxDays))
  const step = (delta: number) => setQty(String(Math.max(0, q + delta)))

  const infoRows: [string, ReactNode][] = [
    ['商品运费', '包邮'],
    ['商品编码', <span key="code" className="font-mono">{g.id}</span>],
    ['计量单位', g.unit],
    ...(isRent
      ? ([
          [
            '租期',
            <span key="term" className="flex flex-wrap items-center gap-2">
              <span className={cn('flex h-7 items-center gap-2 rounded border bg-card px-2 text-xs', daysInvalid ? 'border-[#f5222d]' : 'border-border')}>
                <input type="date" value={startDate} max={endDate} onChange={(e) => setStartDate(e.target.value)} aria-label="起租日期" className="bg-transparent outline-none" />
                <span className="text-muted-foreground">至</span>
                <input type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} aria-label="到期日期" className="bg-transparent outline-none" />
              </span>
              <span className={cn('text-xs', daysInvalid ? 'text-[#f5222d]' : 'text-muted-foreground')}>
                （共 {d} 天{daysInvalid ? `，需 ${minDays}${g.maxDays ? `–${g.maxDays}` : ''} 天` : ''}）
              </span>
            </span>,
          ],
        ] as [string, ReactNode][])
      : []),
    [
      '配送至',
      <span key="addr" className="flex items-center gap-2">
        <select
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          aria-label="配送地址"
          className="h-7 rounded border border-border bg-card px-2 text-xs outline-none focus:border-[#1890ff]"
        >
          <option>北京市 / 市辖区 / 海淀区</option>
          <option>上海市 / 市辖区 / 浦东新区</option>
          <option>广东省 / 广州市 / 南沙区</option>
        </select>
        <button type="button" className="text-xs text-[#1890ff] hover:underline">
          常用地址
        </button>
      </span>,
    ],
    [isRent ? '禁租区域' : '禁售区域', '暂无'],
    ['商品所在地', g.location],
  ]
  const wideRowFrom = 4

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <nav aria-label="面包屑" className="flex items-center gap-1 text-xs text-muted-foreground">
          <button type="button" onClick={onBack} className="hover:text-[#1890ff]">
            首页
          </button>
          <ChevronRight className="size-3" aria-hidden />
          <span>{isRent ? '租赁专区' : '出售专区'}</span>
          <ChevronRight className="size-3" aria-hidden />
          <span className="text-foreground">{g.name}</span>
        </nav>
        <DetailPurchasePanel
          items={purchase}
          currentId={g.id}
          onRemove={onRemovePurchase}
          onView={onViewPurchase}
          onOpenGoods={onOpenGoods}
          onBargain={onBargain}
          onCheckout={onCheckout}
        />
      </div>

      {/* 商品基本信息 */}
      <section className="grid gap-6 rounded-md border border-border bg-card p-6 lg:grid-cols-[360px_1fr]">
        <div className="flex flex-col gap-3">
          <div className="relative aspect-square overflow-hidden rounded-sm bg-muted">
            <Image src={g.image} alt={g.name} fill sizes="360px" className="object-cover" priority />
            <span className={cn('absolute right-0 top-0 rounded-bl-sm px-2.5 py-0.5 text-xs font-medium text-white', isRent ? 'bg-[#1890ff]' : 'bg-[#fa541c]')}>
              {isRent ? '出租' : '销售'}
            </span>
          </div>
          <div className="flex gap-2">
            <button type="button" aria-label="查看图片 1" aria-pressed className="relative size-14 overflow-hidden rounded-sm border-2 border-[#fa541c]">
              <Image src={g.image} alt="" fill sizes="56px" className="object-cover" />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div>
            <h1 className="text-lg font-semibold">{g.name}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{g.spec}</p>
          </div>

          <div className={cn('grid gap-x-8 gap-y-3 rounded-sm bg-muted/60 px-4 py-4', isRent && 'lg:grid-cols-2')}>
            <dl className="flex flex-col gap-3">
              <div className="flex items-baseline gap-6">
                <dt className="w-28 shrink-0 text-sm text-muted-foreground">{isRent ? '出租单价（含税）' : '销售单价（含税）'}</dt>
                <dd className="flex items-baseline gap-1 text-[#f5222d]">
                  <span className="text-2xl font-semibold tabular-nums">¥{fmtCny(g.price)}</span>
                  <span className="text-sm text-muted-foreground">{priceUnit(g)}</span>
                </dd>
              </div>
              <div className="flex items-baseline gap-6">
                <dt className="w-28 shrink-0 text-sm text-muted-foreground">市场单价</dt>
                <dd className="text-sm text-muted-foreground">
                  {g.marketPrice ? (
                    <>
                      <s className="tabular-nums">¥{fmtCny(g.marketPrice)}</s> {priceUnit(g)}
                    </>
                  ) : (
                    '暂无'
                  )}
                </dd>
              </div>
            </dl>
            {isRent && (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <div className="flex gap-3">
                  <dt className="w-20 shrink-0 text-muted-foreground">租金计价方式</dt>
                  <dd>按日租</dd>
                </div>
                <div className="flex gap-3">
                  <dt className="w-14 shrink-0 text-muted-foreground">起订量</dt>
                  <dd className="tabular-nums">
                    {fmtCny(minQty)} {g.unit}
                  </dd>
                </div>
                <div className="flex gap-3">
                  <dt className="w-20 shrink-0 text-muted-foreground">起租时长</dt>
                  <dd className="tabular-nums">{minDays} 天</dd>
                </div>
                <div className="flex gap-3">
                  <dt className="w-14 shrink-0 text-muted-foreground">起租上限</dt>
                  <dd className="tabular-nums">{g.maxDays ? `${g.maxDays} 天` : '不限'}</dd>
                </div>
              </dl>
            )}
          </div>

          <dl className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
            {infoRows.map(([k, v], i) => (
              <div key={k} className={cn('flex items-center gap-6', i >= wideRowFrom && 'sm:col-span-2')}>
                <dt className="w-28 shrink-0 text-muted-foreground">{k}</dt>
                <dd className="min-w-0">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* 选择商品规格 */}
      <section className="flex flex-col gap-4 rounded-md border border-border bg-card p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">选择商品规格</h2>
          <Button className={PRIMARY_BTN} disabled={qtyInvalid || daysInvalid} onClick={() => onAdd(q, isRent ? d : undefined)}>
            <ShoppingCart data-icon="inline-start" />
            加入进货单
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-sm">
            <thead className="bg-muted/60 text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2.5 text-left font-medium">规格编码</th>
                <th scope="col" className="px-3 py-2.5 text-left font-medium">物料编码</th>
                <th scope="col" className="px-3 py-2.5 text-left font-medium">商品规格</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">{isRent ? '含税出租单价（元/天）' : '含税单价（元）'}</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">{isRent ? '不含税出租单价（元/天）' : '不含税单价（元）'}</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">税率</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">库存</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">起订量</th>
                {isRent && <th scope="col" className="px-3 py-2.5 text-right font-medium">起租时长（天）</th>}
                {isRent && <th scope="col" className="px-3 py-2.5 text-right font-medium">租期上限（天）</th>}
                <th scope="col" className="px-3 py-2.5 text-right font-medium">数量（{g.unit}）</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border bg-[#1890ff]/5">
                <td className="px-3 py-3 font-mono text-xs">{g.id}-SKU</td>
                <td className="px-3 py-3 font-mono text-xs">{g.materialCode}</td>
                <td className="max-w-[200px] truncate px-3 py-3" title={g.spec}>{g.spec}</td>
                <td className="px-3 py-3 text-right tabular-nums">{fmtCny(g.price)}</td>
                <td className="px-3 py-3 text-right tabular-nums">{fmtCny(g.price / (1 + rate))}</td>
                <td className="px-3 py-3 text-right">{g.taxRate}</td>
                <td className="px-3 py-3 text-right tabular-nums">{fmtCny(g.stock)}</td>
                <td className="px-3 py-3 text-right tabular-nums">{fmtCny(minQty)}</td>
                {isRent && <td className="px-3 py-3 text-right tabular-nums">{minDays}</td>}
                {isRent && <td className="px-3 py-3 text-right tabular-nums">{g.maxDays ?? '不限'}</td>}
                <td className="px-3 py-3">
                  <div className={cn('ml-auto flex h-8 w-fit items-stretch overflow-hidden rounded border bg-card', qtyInvalid ? 'border-[#f5222d]' : 'border-border')}>
                    <button type="button" onClick={() => step(-1)} aria-label="减少数量" className="flex w-8 items-center justify-center text-muted-foreground hover:bg-muted">
                      <Minus className="size-3.5" aria-hidden />
                    </button>
                    <input
                      type="number"
                      min={0}
                      value={qty}
                      onChange={(e) => setQty(e.target.value)}
                      aria-label={`数量（${g.unit}）`}
                      aria-invalid={qtyInvalid}
                      className="w-20 border-x border-border bg-transparent text-center text-sm outline-none"
                    />
                    <button type="button" onClick={() => step(1)} aria-label="增加数量" className="flex w-8 items-center justify-center text-muted-foreground hover:bg-muted">
                      <Plus className="size-3.5" aria-hidden />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="flex flex-col items-end gap-1 text-sm">
          {isRent && (
            <p>
              <span className="text-muted-foreground">押金总额：</span>
              <span className="font-semibold text-[#f5222d] tabular-nums">¥{fmtCny(depositTotal)}</span>
            </p>
          )}
          <p>
            <span className="text-muted-foreground">{isRent ? '租金（含税）' : '商品总额（含税）'}：</span>
            <span className="font-semibold text-[#f5222d] tabular-nums">¥{fmtCny(total)}</span>
          </p>
          <p>
            <span className="text-muted-foreground">税额：</span>
            <span className="font-semibold text-[#f5222d] tabular-nums">¥{fmtCny(tax)}</span>
          </p>
        </div>

        {pendingBargain ? (
          <div className="flex items-center gap-3 rounded-md border border-[#fa8c16]/40 bg-[#fff7e6] px-4 py-3 text-sm">
            <Handshake className="size-4 shrink-0 text-[#d46b08]" aria-hidden />
            <div className="flex-1">
              <p className="font-medium text-[#d46b08]">议价中 · 等待商家回复</p>
              <p className="text-xs text-muted-foreground">
                {pendingBargain.at} 出价 ¥{fmtCny(pendingBargain.price)} {priceUnit(g)} × {fmtCny(pendingBargain.qty)} {g.unit}
                {pendingBargain.days ? ` × ${pendingBargain.days} 天` : ''}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={onViewBargain}>
              在进货单中查看
            </Button>
          </div>
        ) : null}
      </section>

      {/* 店铺信息 + 商品介绍 */}
      <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
        <aside className="flex h-fit flex-col gap-3 rounded-md border border-border bg-card p-4 text-sm">
          <p className="font-medium">{g.shop}</p>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <BizTag kind={g.shopKind} />
            <BadgeCheck className="size-3.5 text-[#52c41a]" aria-hidden />
            平台认证
          </div>
          <dl className="flex flex-col gap-1.5 text-xs">
            <div className="flex gap-2">
              <dt className="w-16 shrink-0 text-muted-foreground">联 系 人：</dt>
              <dd>{shopInfo?.contact ?? '采购顾问'}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-16 shrink-0 text-muted-foreground">联系电话：</dt>
              <dd className="font-mono">{shopInfo?.phone ?? '400-800-1234'}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-16 shrink-0 text-muted-foreground">所 在 地：</dt>
              <dd>{g.location}</dd>
            </div>
          </dl>
          <Button
            variant="outline"
            size="sm"
            onClick={onOpenShop}
            className="mx-auto mt-1 border-[#fa541c]/50 text-[#fa541c] hover:bg-[#fa541c]/5 hover:text-[#fa541c]"
          >
            <Store data-icon="inline-start" />
            进入店铺
          </Button>
        </aside>

        <section className="rounded-md border border-border bg-card">
          <div className="flex border-b border-border text-sm">
            <h2 className="-mb-px border-b-2 border-[#1890ff] px-5 py-3 font-medium text-[#1890ff]">商品介绍</h2>
          </div>
          <div className="min-h-[120px] p-5 text-sm leading-relaxed">
            <ul className="flex list-disc flex-col gap-2 pl-5">
              {g.description.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  )
}

/* ---------------- 议价弹窗 ---------------- */

function BargainDialog({
  goods: g,
  defaultQty,
  defaultDays,
  onClose,
  onSubmit,
}: {
  goods: PortalGoods
  defaultQty?: number
  defaultDays?: number
  onClose: () => void
  onSubmit: (r: Omit<BargainRecord, 'at'>) => void
}) {
  const isRent = g.biz === 'rent'
  const [qty, setQty] = useState(String(defaultQty ?? g.minQty))
  const [days, setDays] = useState(String(defaultDays ?? (isRent ? g.minQty : '')))
  const [price, setPrice] = useState('')
  const [note, setNote] = useState('')
  const q = Number(qty) || 0
  const d = Number(days) || 0
  const p = Number(price) || 0
  const priceInvalid = price !== '' && (p <= 0 || p >= g.price)
  const qtyInvalid = isRent ? q <= 0 : q < g.minQty
  const daysInvalid = isRent && d < g.minQty
  const canSubmit = p > 0 && !priceInvalid && !qtyInvalid && !daysInvalid
  const total = isRent ? p * q * d : p * q
  const listTotal = isRent ? g.price * q * d : g.price * q
  const discount = p > 0 ? Math.round((1 - p / g.price) * 1000) / 10 : 0

  return (
    <Modal
      title="发起议价"
      titleId="portal-bargain"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            取消
          </Button>
          <Button className={PRIMARY_BTN} disabled={!canSubmit} onClick={() => onSubmit({ goodsId: g.id, qty: q, days: isRent ? d : undefined, price: p, note })}>
            提交出价
          </Button>
        </>
      }
    >
      <div className="flex items-center gap-3 rounded-md bg-muted/40 p-3">
        <div className="relative size-14 shrink-0 overflow-hidden rounded bg-muted">
          <Image src={g.image} alt="" fill sizes="56px" className="object-cover" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{g.name}</p>
          <p className="truncate text-xs text-muted-foreground">{g.spec}</p>
          <p className="text-xs text-muted-foreground">
            挂牌价 <span className="font-medium text-foreground">¥{fmtCny(g.price)}</span> {priceUnit(g)} · {g.shop}
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <DialogField label={`数量（${g.unit}）`} required hint={isRent ? undefined : `${g.minQty} ${g.unit}起订`}>
          <DialogInput label="议价数量" type="number" value={qty} onChange={setQty} invalid={qtyInvalid} suffix={g.unit} />
        </DialogField>
        {isRent && (
          <DialogField label="租期（天）" required hint={`最短 ${g.minQty} 天`}>
            <DialogInput label="议价租期" type="number" value={days} onChange={setDays} invalid={daysInvalid} suffix="天" />
          </DialogField>
        )}
      </div>

      <DialogField label={`出价单价（${priceUnit(g)}）`} required hint={priceInvalid ? `出价需低于挂牌价 ¥${fmtCny(g.price)} 且大于 0` : '出价需低于挂牌价；商家可接受、还价或拒绝'}>
        <DialogInput label="出价单价" type="number" value={price} onChange={setPrice} prefix="¥" placeholder={`低于 ${fmtCny(g.price)}`} invalid={priceInvalid} />
      </DialogField>

      <DialogField label="留言（选填）" hint="说明用量、工期或付款方式等，有助于商家接受出价">
        <textarea
          aria-label="议价留言"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          placeholder="例如：项目 3 月开工，首批先租 6000 根，后续按进度追加"
          className="w-full rounded border border-border bg-background px-3 py-2 text-sm outline-none placeholder:text-xs placeholder:text-muted-foreground/60 focus:border-[#1890ff]"
        />
      </DialogField>

      <div className="flex items-center justify-between rounded-md bg-[#fff7e6] px-4 py-3 text-sm">
        <div className="text-xs text-muted-foreground">
          挂牌合计 ¥{fmtCny(listTotal)}
          {p > 0 && !priceInvalid && <span className="ml-2 text-[#d46b08]">较挂牌价低 {discount}%</span>}
        </div>
        <div className="flex items-baseline gap-1">
          <span className="text-xs text-muted-foreground">出价合计</span>
          <span className="text-lg font-semibold text-[#fa541c] tabular-nums">¥{fmtCny(p > 0 && !priceInvalid ? total : 0)}</span>
        </div>
      </div>
    </Modal>
  )
}

/* ---------------- 详情页内嵌进货单 ---------------- */

function DetailPurchasePanel({
  items,
  currentId,
  onRemove,
  onView,
  onOpenGoods,
  onBargain,
  onCheckout,
}: {
  items: PurchaseItem[]
  currentId: string
  onRemove: (id: string) => void
  onView: () => void
  onOpenGoods: (id: string) => void
  onBargain: (g: PortalGoods) => void
  onCheckout: () => void
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const rows = items
    .map((it) => ({ it, g: portalGoods.find((g) => g.id === it.goodsId) }))
    .filter((r): r is { it: PurchaseItem; g: PortalGoods } => Boolean(r.g))
  const subtotal = (it: PurchaseItem, g: PortalGoods) => (g.biz === 'rent' ? g.price * it.qty * (it.days ?? 0) : g.price * it.qty)
  const total = rows.reduce((s, { it, g }) => s + subtotal(it, g), 0)
  const deposit = rows.reduce((s, { it, g }) => s + (g.biz === 'rent' && g.deposit ? g.deposit * it.qty : 0), 0)
  const shops = new Set(rows.map((r) => r.g.shop)).size
  const count = items.length

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        aria-label={`我的进货单，${count} 件`}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'relative flex size-9 items-center justify-center rounded-md border border-border bg-card text-foreground transition-colors hover:border-[#1890ff] hover:text-[#1890ff]',
          open && 'border-[#1890ff] text-[#1890ff]',
        )}
      >
        <ShoppingCart className="size-4" aria-hidden />
        {count > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#f5222d] px-1 text-[10px] font-medium leading-none text-white tabular-nums">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>

      {open && (
        <section
          role="dialog"
          aria-label="我的进货单"
          className="absolute right-0 top-full z-30 mt-2 w-[560px] max-w-[calc(100vw-3rem)] overflow-hidden rounded-md border border-border bg-card shadow-lg"
        >
          <div className="flex items-center justify-between border-b border-border px-5 py-3">
            <h2 className="text-base font-semibold">我的进货单</h2>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span>
                {rows.length} 件商品 · 来自 {shops} 家店铺
              </span>
              {rows.length > 0 && (
                <button type="button" onClick={onView} className="flex items-center text-[#1890ff] hover:underline">
                  查看全部
                  <ChevronRight className="size-3.5" aria-hidden />
                </button>
              )}
            </div>
          </div>
          {rows.length === 0 ? (
            <div className="flex flex-col items-center gap-3 p-10 text-center text-sm text-muted-foreground">
              <Package className="size-8" aria-hidden />
              进货单还是空的，填写数量后点击「加入进货单」
            </div>
          ) : (
            <>
              <ul className="flex max-h-[360px] flex-col divide-y divide-border overflow-y-auto">
                {rows.map(({ it, g }) => (
                  <li key={g.id} className={cn('flex items-center gap-3 px-5 py-4', g.id === currentId && 'bg-[#1890ff]/5')}>
                    <button
                      type="button"
                      onClick={() => onOpenGoods(g.id)}
                      className="relative size-16 shrink-0 overflow-hidden rounded bg-muted"
                      aria-label={`查看 ${g.name}`}
                    >
                      <Image src={g.image} alt="" fill sizes="64px" className="object-cover" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={() => onOpenGoods(g.id)} className="truncate text-sm font-medium hover:text-[#1890ff]">
                          {g.name}
                        </button>
                        {g.bargainable && (
                          <span className="shrink-0 rounded-sm bg-[#fa8c16]/10 px-1.5 py-0.5 text-[11px] text-[#d46b08]">支持议价</span>
                        )}
                        {g.id === currentId && <span className="shrink-0 text-xs text-[#1890ff]">当前商品</span>}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {g.spec} · {g.shop}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        ¥{fmtCny(g.price)} {priceUnit(g)} × {fmtCny(it.qty)} {g.unit}
                        {it.days ? ` × ${it.days} 天` : ''} · 加入于 {it.addedAt}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className="text-base font-semibold text-[#fa541c] tabular-nums">¥{fmtCny(subtotal(it, g))}</span>
                      {g.biz === 'rent' && g.deposit && <span className="text-xs text-muted-foreground">押金 ¥{fmtCny(g.deposit * it.qty)}</span>}
                    </div>
                    <div className="ml-2 flex items-center gap-1">
                      {g.bargainable && (
                        <Button variant="ghost" size="sm" className="text-[#d46b08] hover:text-[#d46b08]" onClick={() => onBargain(g)}>
                          <Handshake data-icon="inline-start" />
                          议价
                        </Button>
                      )}
                      <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => onRemove(g.id)} aria-label={`移除 ${g.name}`}>
                        <Trash2 />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-4">
                <div className="text-xs text-muted-foreground">
                  {deposit > 0 && <span>含租赁押金 ¥{fmtCny(deposit)}（归还后原路退回）</span>}
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex items-baseline gap-1">
                    <span className="text-xs text-muted-foreground">预计合计</span>
                    <span className="text-xl font-semibold text-[#fa541c] tabular-nums">¥{fmtCny(total)}</span>
                  </div>
                  <Button className={PRIMARY_BTN} onClick={onCheckout}>
                    合并下单（{shops} 张订单）
                  </Button>
                </div>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  )
}

/* ---------------- 进货单 ---------------- */

function PurchaseList({
  items,
  onBack,
  onOpenGoods,
  onRemove,
  onBargain,
  onCheckout,
}: {
  items: PurchaseItem[]
  onBack: () => void
  onOpenGoods: (id: string) => void
  onRemove: (id: string) => void
  onBargain: (g: PortalGoods) => void
  onCheckout: () => void
}) {
  const rows = items
    .map((it) => ({ it, g: portalGoods.find((g) => g.id === it.goodsId) }))
    .filter((r): r is { it: PurchaseItem; g: PortalGoods } => Boolean(r.g))
  const subtotal = (it: PurchaseItem, g: PortalGoods) => (g.biz === 'rent' ? g.price * it.qty * (it.days ?? 0) : g.price * it.qty)
  const total = rows.reduce((s, { it, g }) => s + subtotal(it, g), 0)
  const deposit = rows.reduce((s, { it, g }) => s + (g.biz === 'rent' && g.deposit ? g.deposit * it.qty : 0), 0)
  const shops = new Set(rows.map((r) => r.g.shop)).size

  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="面包屑" className="flex items-center gap-1 text-xs text-muted-foreground">
        <button type="button" onClick={onBack} className="hover:text-[#1890ff]">
          首页
        </button>
        <ChevronRight className="size-3" aria-hidden />
        <span className="text-foreground">我的进货单</span>
      </nav>

      <section className="rounded-md border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <h1 className="text-base font-semibold">我的进货单</h1>
          <span className="text-xs text-muted-foreground">
            {rows.length} 件商品 · 来自 {shops} 家店铺，下单时按店铺拆分订单
          </span>
        </div>
        {rows.length === 0 ? (
          <div className="flex flex-col items-center gap-3 p-12 text-center text-sm text-muted-foreground">
            <Package className="size-8" aria-hidden />
            进货单还是空的，去首页挑选商品吧
            <Button variant="outline" size="sm" onClick={onBack}>
              去逛逛
            </Button>
          </div>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {rows.map(({ it, g }) => (
              <li key={g.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                <button type="button" onClick={() => onOpenGoods(g.id)} className="relative size-16 shrink-0 overflow-hidden rounded bg-muted">
                  <Image src={g.image} alt={g.name} fill sizes="64px" className="object-cover" />
                </button>
                <div className="min-w-0 flex-1">
                  <button type="button" onClick={() => onOpenGoods(g.id)} className="truncate text-sm font-medium hover:text-[#1890ff]">
                    {g.name}
                  </button>
                  <p className="truncate text-xs text-muted-foreground">
                    {g.spec} · {g.shop}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    ¥{fmtCny(g.price)} {priceUnit(g)} × {fmtCny(it.qty)} {g.unit}
                    {it.days ? ` × ${it.days} 天` : ''} · 加入于 {it.addedAt}
                  </p>
                </div>
                <div className="flex items-center gap-4 sm:flex-col sm:items-end sm:gap-1">
                  <span className="text-base font-semibold text-[#fa541c] tabular-nums">¥{fmtCny(subtotal(it, g))}</span>
                  {g.biz === 'rent' && g.deposit && <span className="text-xs text-muted-foreground">押金 ¥{fmtCny(g.deposit * it.qty)}</span>}
                </div>
                <div className="flex items-center gap-1 sm:ml-2">
                  {g.bargainable && (
                    <Button variant="ghost" size="sm" className="text-[#d46b08] hover:text-[#d46b08]" onClick={() => onBargain(g)}>
                      <Handshake data-icon="inline-start" />
                      议价
                    </Button>
                  )}
                  <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => onRemove(g.id)} aria-label={`移除 ${g.name}`}>
                    <Trash2 />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {rows.length > 0 && (
          <div className="flex flex-col gap-3 border-t border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-muted-foreground">
              {deposit > 0 && <span>含租赁押金 ¥{fmtCny(deposit)}（在线缴纳，归还后原路退回）</span>}
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-baseline gap-1">
                <span className="text-xs text-muted-foreground">预计合计</span>
                <span className="text-xl font-semibold text-[#fa541c] tabular-nums">¥{fmtCny(total)}</span>
              </div>
              <Button className={PRIMARY_BTN} onClick={onCheckout}>
                合并下单（{shops} 张订单）
              </Button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

function nowStamp() {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}
