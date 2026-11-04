'use client'

import { useMemo, useState } from 'react'
import Image from 'next/image'
import {
  Anchor,
  ArrowRight,
  BadgeCheck,
  ChevronRight,
  ClipboardList,
  Columns3,
  Construction,
  FileSignature,
  Grid2x2,
  Handshake,
  Heart,
  Home as HomeIcon,
  Landmark,
  Layers,
  LayoutGrid,
  MapPin,
  Mountain,
  Package,
  Search,
  ShoppingCart,
  Store,
  TrainTrack,
  Trash2,
  Zap,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { DialogField, DialogInput, Modal, PRIMARY_BTN } from '@/components/goods-list'
import {
  fmtCny,
  initialPurchaseList,
  portalBanners,
  portalCategories,
  portalFeatures,
  portalGoods,
  portalShops,
  priceUnit,
  type PortalBiz,
  type PortalGoods,
  type PurchaseItem,
} from '@/lib/portal-data'
import type { RoleId } from '@/lib/menu'

type PortalView = { kind: 'home' } | { kind: 'detail'; id: string } | { kind: 'purchase' }
type BizFilter = 'all' | PortalBiz

type BargainRecord = { goodsId: string; qty: number; days?: number; price: number; note: string; at: string }

export function PortalPage({
  onEnter,
  onOpenWorkbench,
}: {
  onEnter: () => void
  onOpenWorkbench: (role: RoleId, menuId: string) => void
}) {
  const [view, setViewState] = useState<PortalView>({ kind: 'home' })
  const setView = (v: PortalView) => {
    setViewState(v)
    window.scrollTo({ top: 0 })
  }
  const [biz, setBiz] = useState<BizFilter>('all')
  const [keyword, setKeyword] = useState('')
  const [purchase, setPurchase] = useState<PurchaseItem[]>(initialPurchaseList)
  const [bargains, setBargains] = useState<BargainRecord[]>([])
  const [bargainFor, setBargainFor] = useState<PortalGoods | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const notify = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(null), 2600)
  }

  const goods = useMemo(() => {
    const k = keyword.trim()
    return portalGoods.filter((g) => (biz === 'all' || g.biz === biz) && (!k || `${g.name}${g.spec}${g.shop}`.includes(k)))
  }, [biz, keyword])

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

  return (
    <div className="flex min-h-full flex-col bg-[#f0f2f5]">
      <PortalHeader
        purchaseCount={purchase.length}
        active={view.kind === 'purchase' ? 'purchase' : biz}
        onNav={(b) => {
          setBiz(b)
          setView({ kind: 'home' })
        }}
        onPurchase={() => setView({ kind: 'purchase' })}
        onOrders={() => onOpenWorkbench('buyer', 'buyer-orders')}
        onEnter={onEnter}
      />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-6">
        {view.kind === 'home' && (
          <Home
            goods={goods}
            biz={biz}
            onBiz={setBiz}
            keyword={keyword}
            onKeyword={setKeyword}
            purchaseCount={purchase.length}
            bargainCount={bargains.length}
            onOpenGoods={(id) => setView({ kind: 'detail', id })}
            onPurchase={() => setView({ kind: 'purchase' })}
            onOpenWorkbench={onOpenWorkbench}
          />
        )}
        {view.kind === 'detail' && detailGoods && (
          <GoodsDetail
            goods={detailGoods}
            pendingBargain={bargains.find((b) => b.goodsId === detailGoods.id)}
            onBack={() => setView({ kind: 'home' })}
            onAdd={(qty, days) => addToPurchase(detailGoods, qty, days)}
            onBargain={() => setBargainFor(detailGoods)}
            onOrder={() => {
              notify('已生成订单草稿，正在前往买/租方工作台')
              onOpenWorkbench('buyer', 'buyer-orders')
            }}
          />
        )}
        {view.kind === 'purchase' && (
          <PurchaseList
            items={purchase}
            onBack={() => setView({ kind: 'home' })}
            onOpenGoods={(id) => setView({ kind: 'detail', id })}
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

function PortalHeader({
  purchaseCount,
  active,
  onNav,
  onPurchase,
  onOrders,
  onEnter,
}: {
  purchaseCount: number
  active: BizFilter | 'purchase'
  onNav: (b: BizFilter) => void
  onPurchase: () => void
  onOrders: () => void
  onEnter: () => void
}) {
  const navs: { id: BizFilter; label: string }[] = [
    { id: 'all', label: '首页' },
    { id: 'rent', label: '租赁专区' },
    { id: 'sale', label: '出售专区' },
  ]
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-card">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-4 px-6">
        <button type="button" onClick={() => onNav('all')} className="flex items-center gap-2">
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
        <div className="ml-auto flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={onOrders} className="text-muted-foreground">
            <ClipboardList data-icon="inline-start" />
            我的订单
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={onPurchase}
            className={cn('relative', active === 'purchase' ? 'text-[#1890ff]' : 'text-muted-foreground')}
          >
            <ShoppingCart data-icon="inline-start" />
            我的进货单
            {purchaseCount > 0 && (
              <span className="ml-1 rounded-full bg-[#1890ff] px-1.5 text-[10px] font-medium leading-4 text-white">{purchaseCount}</span>
            )}
          </Button>
        </div>
        <Button size="sm" className={PRIMARY_BTN} onClick={onEnter}>
          进入工作台
          <ArrowRight data-icon="inline-end" />
        </Button>
      </div>
    </header>
  )
}

/* ---------------- 首页 ---------------- */

function Home({
  goods,
  biz,
  onBiz,
  keyword,
  onKeyword,
  purchaseCount,
  bargainCount,
  onOpenGoods,
  onPurchase,
  onOpenWorkbench,
}: {
  goods: PortalGoods[]
  biz: BizFilter
  onBiz: (b: BizFilter) => void
  keyword: string
  onKeyword: (v: string) => void
  purchaseCount: number
  bargainCount: number
  onOpenGoods: (id: string) => void
  onPurchase: () => void
  onOpenWorkbench: (role: RoleId, menuId: string) => void
}) {
  return (
    <>
      {/* 首屏：分类导航 | 搜索 + 轮播 | 个人面板 */}
      <section className="grid gap-4 lg:grid-cols-[220px_1fr_300px]">
        <CategoryNav onPick={(k) => onKeyword(k)} />
        <div className="flex min-w-0 flex-col gap-4">
          <SearchBar biz={biz} onBiz={onBiz} keyword={keyword} onKeyword={onKeyword} />
          <BannerCarousel />
        </div>
        <UserPanel purchaseCount={purchaseCount} bargainCount={bargainCount} onPurchase={onPurchase} onOpenWorkbench={onOpenWorkbench} />
      </section>

      {/* 特色专区 */}
      <section className="flex flex-col gap-5">
        <SectionTitle title="特色专区" sub="建材限时特惠 · 直享专属底价" />
        <FeatureGrid onOpenGoods={onOpenGoods} />
      </section>

      {/* 热门商品 */}
      <section className="flex flex-col gap-5">
        <SectionTitle title="热门商品" sub="爆款现货充足 · 采购高效省心" />
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {biz === 'rent' ? '租赁专区' : biz === 'sale' ? '出售专区' : '全部商品'} · 共 {goods.length} 件
            {keyword.trim() && <span>，关键词「{keyword.trim()}」</span>}
          </p>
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
                onClick={() => onBiz(id)}
                className={cn('rounded-sm px-3 py-1', biz === id ? 'bg-[#1890ff] text-white' : 'text-muted-foreground hover:text-foreground')}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {goods.length === 0 ? (
          <div className="rounded-md border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">没有匹配的商品</div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {goods.map((g) => (
              <GoodsCard key={g.id} goods={g} onClick={() => onOpenGoods(g.id)} />
            ))}
          </div>
        )}
      </section>

      {/* 推广横幅 */}
      <section className="relative aspect-[6/1] min-h-[120px] w-full overflow-hidden rounded-md">
        <Image src="/images/portal-banner-promo.png" alt="" fill sizes="(min-width: 1152px) 1152px, 100vw" className="object-cover" />
        <div className="absolute inset-0 flex flex-col justify-center gap-1 bg-gradient-to-r from-[#0b2a5b]/80 via-[#0b2a5b]/40 to-transparent px-8 text-white">
          <span className="text-sm text-white/80">租售店铺 · 平台托管交易</span>
          <h2 className="text-balance text-xl font-semibold md:text-2xl">工程周转物资一站式集采 · 直通央企项目好货源</h2>
        </div>
      </section>

      {/* 优选店铺 */}
      <section className="flex flex-col gap-5">
        <SectionTitle title="优选店铺" sub="资质已审核 · 平台认证商家" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {portalShops.map((s) => (
            <div key={s.name} className="flex flex-col gap-3 rounded-md border border-border bg-card p-4">
              <div className="flex items-start gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded bg-muted text-muted-foreground">
                  <Store className="size-5" aria-hidden />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{s.name}</p>
                  <p className="flex items-center gap-1 text-xs text-muted-foreground">
                    <BizTag kind={s.kind} />
                    <MapPin className="size-3" aria-hidden />
                    {s.location}
                  </p>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">主营：{s.main}</p>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>商品 {s.goodsCount}</span>
                <span>成交 {s.dealCount}</span>
                <span>评分 {s.rating}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  )
}

function SectionTitle({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="flex w-full items-center gap-4">
        <span className="h-px flex-1 bg-gradient-to-l from-[#1890ff] to-transparent" aria-hidden />
        <h2 className="text-xl font-semibold tracking-wide">{title}</h2>
        <span className="h-px flex-1 bg-gradient-to-r from-[#1890ff] to-transparent" aria-hidden />
      </div>
      <p className="text-sm text-muted-foreground">{sub}</p>
    </div>
  )
}

const categoryIcons = [LayoutGrid, Anchor, Construction, Layers, TrainTrack, Columns3, Mountain, Landmark, Zap, HomeIcon, Grid2x2]

function CategoryNav({ onPick }: { onPick: (keyword: string) => void }) {
  return (
    <nav aria-label="物资分类" className="hidden rounded-md border border-border bg-card py-2 lg:block">
      <ul className="flex flex-col">
        {portalCategories.map((c, i) => {
          const Icon = categoryIcons[i % categoryIcons.length]
          return (
            <li key={c.code}>
              <button type="button" onClick={() => onPick(c.subs[0])} className="group flex w-full items-center gap-2 px-4 py-2 text-left hover:bg-[#1890ff]/5">
                <Icon className="size-4 shrink-0 text-muted-foreground group-hover:text-[#1890ff]" aria-hidden />
                <span className="shrink-0 text-sm font-medium group-hover:text-[#1890ff]">{c.name}</span>
                <span className="truncate text-xs text-muted-foreground">{c.subs.join(' / ')}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

function SearchBar({ biz, onBiz, keyword, onKeyword }: { biz: BizFilter; onBiz: (b: BizFilter) => void; keyword: string; onKeyword: (v: string) => void }) {
  return (
    <form role="search" onSubmit={(e) => e.preventDefault()} className="flex h-12 items-stretch overflow-hidden rounded-md border border-[#1890ff] bg-card">
      <label className="flex items-center border-r border-border bg-muted/40 pl-3 pr-2 text-sm">
        <span className="sr-only">交易方式</span>
        <select value={biz} onChange={(e) => onBiz(e.target.value as BizFilter)} className="bg-transparent pr-1 outline-none">
          <option value="all">直购直租</option>
          <option value="rent">直租</option>
          <option value="sale">直购</option>
        </select>
      </label>
      <input
        value={keyword}
        onChange={(e) => onKeyword(e.target.value)}
        placeholder="请输入您要搜索的商品、规格或店铺"
        aria-label="搜索商品"
        className="min-w-0 flex-1 bg-transparent px-4 text-sm outline-none placeholder:text-muted-foreground/70"
      />
      <button type="submit" className="flex w-24 items-center justify-center bg-[#1890ff] text-white hover:bg-[#1890ff]/90" aria-label="搜索">
        <Search className="size-5" aria-hidden />
      </button>
    </form>
  )
}

function BannerCarousel() {
  const [idx, setIdx] = useState(0)
  const b = portalBanners[idx]
  return (
    <div className="relative aspect-[21/9] w-full overflow-hidden rounded-md bg-muted">
      <Image key={b.id} src={b.image} alt="" fill priority sizes="(min-width: 1024px) 600px, 100vw" className="object-cover" />
      <div className="absolute inset-0 flex flex-col justify-center gap-2 bg-gradient-to-r from-[#0b2a5b]/70 via-[#0b2a5b]/20 to-transparent px-8 text-white">
        <h1 className="text-3xl font-semibold tracking-wide md:text-4xl">{b.title}</h1>
        <p className="text-base text-white/85 md:text-lg">{b.sub}</p>
      </div>
      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5" role="tablist" aria-label="轮播">
        {portalBanners.map((x, i) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={i === idx}
            aria-label={`第 ${i + 1} 张`}
            onClick={() => setIdx(i)}
            className={cn('h-1.5 rounded-full transition-all', i === idx ? 'w-6 bg-white' : 'w-1.5 bg-white/50')}
          />
        ))}
      </div>
    </div>
  )
}

function UserPanel({
  purchaseCount,
  bargainCount,
  onPurchase,
  onOpenWorkbench,
}: {
  purchaseCount: number
  bargainCount: number
  onPurchase: () => void
  onOpenWorkbench: (role: RoleId, menuId: string) => void
}) {
  const entries = [
    { icon: Heart, label: '我的收藏', desc: '关注的商品', onClick: onPurchase },
    { icon: Store, label: '关注店铺', desc: '常用供应商', onClick: () => onOpenWorkbench('buyer', 'buyer-orders') },
    { icon: FileSignature, label: '我的合同', desc: '1 份待签署', onClick: () => onOpenWorkbench('buyer', 'buyer-contract') },
    { icon: ClipboardList, label: '我的订单', desc: bargainCount ? `议价中 ${bargainCount}` : '待付款 2 · 待收货 1', onClick: () => onOpenWorkbench('buyer', 'buyer-orders') },
  ]
  return (
    <aside className="flex flex-col gap-3">
      <button type="button" onClick={onPurchase} className="flex items-center gap-3 rounded-md border border-border bg-card px-4 py-3 text-left transition-colors hover:border-[#1890ff]">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#1890ff]/10 text-[#1890ff]">
          <ShoppingCart className="size-5" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-base font-semibold">我的进货单</p>
          <p className="text-xs text-muted-foreground">待下单 / 议价中的商品</p>
        </div>
        <span className="text-3xl font-semibold text-[#1890ff] tabular-nums">{purchaseCount}</span>
      </button>

      <div className="grid grid-cols-2 gap-3">
        {entries.map((e) => (
          <button key={e.label} type="button" onClick={e.onClick} className="flex flex-col items-center gap-1.5 rounded-md border border-border bg-card px-3 py-4 text-center transition-colors hover:border-[#1890ff]">
            <e.icon className="size-6 text-[#1890ff]" aria-hidden />
            <span className="text-sm font-medium">{e.label}</span>
            <span className="truncate text-xs text-muted-foreground">{e.desc}</span>
          </button>
        ))}
      </div>

      <OpenShopGuide onOpen={() => onOpenWorkbench('seller', 'seller-shop')} />
    </aside>
  )
}

function OpenShopGuide({ onOpen }: { onOpen: () => void }) {
  return (
    <div className="relative flex-1 overflow-hidden rounded-md border border-border bg-card">
      <div className="absolute inset-y-0 right-0 w-1/2">
        <Image src="/images/portal-shop-entry.png" alt="" fill sizes="150px" className="object-cover object-left" />
        <div className="absolute inset-0 bg-gradient-to-r from-card to-transparent" aria-hidden />
      </div>
      <div className="relative flex h-full min-h-[150px] flex-col justify-center gap-1.5 p-5">
        <h2 className="text-lg font-semibold">店铺入驻</h2>
        <p className="text-xs text-muted-foreground">免费开店 · 集采客源全覆盖</p>
        <p className="text-xs text-muted-foreground">提交资质 → 平台审核 → 发布商品</p>
        <Button size="sm" variant="outline" onClick={onOpen} className="mt-2 w-fit border-[#1890ff] text-[#1890ff] hover:bg-[#1890ff]/5 hover:text-[#1890ff]">
          立即入驻
          <ChevronRight data-icon="inline-end" />
        </Button>
      </div>
    </div>
  )
}

function FeatureGrid({ onOpenGoods }: { onOpenGoods: (id: string) => void }) {
  const [f1, f2, f3, f4, f5] = portalFeatures
  const tile = (f: (typeof portalFeatures)[number], className: string, sizes: string) => (
    <button key={f.id} type="button" onClick={() => onOpenGoods(f.goodsId)} className={cn('group relative overflow-hidden rounded-md bg-muted text-left', className)}>
      <Image src={f.image} alt="" fill sizes={sizes} className="object-cover transition-transform duration-300 group-hover:scale-105" />
      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-0.5 bg-gradient-to-t from-black/70 to-transparent px-4 pb-3 pt-10 text-white">
        <span className="text-sm font-medium">{f.title}</span>
        <span className="text-xs text-white/80">{f.sub}</span>
      </div>
    </button>
  )
  return (
    <div className="grid auto-rows-[200px] grid-cols-2 gap-3 lg:grid-cols-4">
      {tile(f1, 'row-span-2', '(min-width:1024px) 280px, 50vw')}
      {tile(f2, 'row-span-2', '(min-width:1024px) 280px, 50vw')}
      {tile(f3, 'col-span-2', '(min-width:1024px) 570px, 100vw')}
      {tile(f4, '', '(min-width:1024px) 280px, 50vw')}
      {tile(f5, '', '(min-width:1024px) 280px, 50vw')}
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
  onBargain,
  onOrder,
}: {
  goods: PortalGoods
  pendingBargain?: BargainRecord
  onBack: () => void
  onAdd: (qty: number, days?: number) => void
  onBargain: () => void
  onOrder: () => void
}) {
  const [qty, setQty] = useState(String(g.minQty))
  const [days, setDays] = useState(String(g.biz === 'rent' ? g.minQty : ''))
  const [tab, setTab] = useState<'desc' | 'params' | 'trade'>('desc')
  const isRent = g.biz === 'rent'
  const q = Number(qty) || 0
  const d = Number(days) || 0
  const total = isRent ? g.price * q * d : g.price * q
  const depositTotal = isRent && g.deposit ? g.deposit * q : 0
  const qtyInvalid = isRent ? q <= 0 : q < g.minQty
  const daysInvalid = isRent && d < g.minQty

  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="面包屑" className="flex items-center gap-1 text-xs text-muted-foreground">
        <button type="button" onClick={onBack} className="hover:text-[#1890ff]">
          首页
        </button>
        <ChevronRight className="size-3" aria-hidden />
        <span>{isRent ? '租赁专区' : '出售专区'}</span>
        <ChevronRight className="size-3" aria-hidden />
        <span className="text-foreground">{g.name}</span>
      </nav>

      <section className="grid gap-6 rounded-md border border-border bg-card p-6 lg:grid-cols-[440px_1fr]">
        <div className="relative aspect-[4/3] overflow-hidden rounded-md bg-muted">
          <Image src={g.image} alt={g.name} fill sizes="440px" className="object-cover" priority />
          <span className={cn('absolute left-3 top-3 rounded-sm px-2 py-0.5 text-xs font-medium text-white', isRent ? 'bg-[#1890ff]' : 'bg-[#fa8c16]')}>
            {isRent ? '出租' : '出售'}
          </span>
        </div>

        <div className="flex flex-col gap-4">
          <div>
            <h1 className="text-xl font-semibold">{g.name}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {g.spec} · 商品编码 <span className="font-mono">{g.id}</span>
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {g.bargainable && <span className="rounded-sm bg-[#fa8c16]/10 px-2 py-0.5 text-xs text-[#d46b08]">支持议价</span>}
              {g.tags.map((t) => (
                <span key={t} className="rounded-sm bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                  {t}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-md bg-[#fff7e6] p-4">
            <div className="flex items-baseline gap-2">
              <span className="text-xs text-muted-foreground">{isRent ? '日租金' : '含税单价'}</span>
              <span className="text-2xl font-semibold text-[#fa541c] tabular-nums">¥{fmtCny(g.price)}</span>
              <span className="text-sm text-muted-foreground">{priceUnit(g)}</span>
              {g.marketPrice && <span className="text-xs text-muted-foreground">市场参考价 ¥{fmtCny(g.marketPrice)}</span>}
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs sm:grid-cols-4">
              <Kv k={isRent ? '最短租期' : '起订量'} v={`${g.minQty} ${isRent ? '天' : g.unit}`} />
              <Kv k={isRent ? '可租数量' : '可售数量'} v={`${fmtCny(g.stock)} ${g.unit}`} />
              {isRent && g.deposit !== undefined && <Kv k="押金" v={`¥${fmtCny(g.deposit)}/${g.unit}`} />}
              <Kv k="税率" v={g.taxRate} />
            </dl>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <DialogField label={isRent ? `租赁数量（${g.unit}）` : `购买数量（${g.unit}）`} required hint={isRent ? undefined : `${g.minQty} ${g.unit}起订`}>
              <DialogInput label="数量" type="number" value={qty} onChange={setQty} invalid={qtyInvalid} suffix={g.unit} />
            </DialogField>
            {isRent && (
              <DialogField label="租期（天）" required hint={`最短 ${g.minQty} 天，到期可续租`}>
                <DialogInput label="租期" type="number" value={days} onChange={setDays} invalid={daysInvalid} suffix="天" />
              </DialogField>
            )}
          </div>

          <div className="flex items-end justify-between border-t border-border pt-3">
            <div className="text-xs text-muted-foreground">
              {isRent ? '预计租金' : '预计货款'}
              {isRent && depositTotal > 0 && <span className="ml-2">押金 ¥{fmtCny(depositTotal)}（归还后原路退回）</span>}
            </div>
            <span className="text-xl font-semibold text-[#fa541c] tabular-nums">¥{fmtCny(total)}</span>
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
              <Button variant="outline" size="sm" onClick={onOrder}>
                查看议价
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button className={PRIMARY_BTN} disabled={qtyInvalid || daysInvalid} onClick={onOrder}>
                {isRent ? '立即租赁' : '立即购买'}
              </Button>
              <Button variant="outline" disabled={qtyInvalid || daysInvalid} onClick={() => onAdd(q, isRent ? d : undefined)}>
                <ShoppingCart data-icon="inline-start" />
                加入进货单
              </Button>
              {g.bargainable && (
                <Button variant="outline" className="border-[#fa8c16]/50 text-[#d46b08] hover:bg-[#fff7e6] hover:text-[#d46b08]" onClick={onBargain}>
                  <Handshake data-icon="inline-start" />
                  发起议价
                </Button>
              )}
            </div>
          )}
          {g.bargainable && !pendingBargain && (
            <p className="text-xs text-muted-foreground">
              议价流程：出价 → 商家接受 / 还价 / 拒绝 → 成交后{isRent ? '签署合同、在线缴纳押金' : '签署合同'}，进入订单履约。
            </p>
          )}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <section className="rounded-md border border-border bg-card">
          <div role="tablist" className="flex border-b border-border text-sm">
            {(
              [
                ['desc', '商品详情'],
                ['params', '规格参数'],
                ['trade', '交易说明'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                role="tab"
                aria-selected={tab === id}
                type="button"
                onClick={() => setTab(id)}
                className={cn('-mb-px border-b-2 px-5 py-3', tab === id ? 'border-[#1890ff] font-medium text-[#1890ff]' : 'border-transparent text-muted-foreground hover:text-foreground')}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="p-5 text-sm leading-relaxed">
            {tab === 'desc' && (
              <ul className="flex list-disc flex-col gap-2 pl-5">
                {g.description.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            )}
            {tab === 'params' && (
              <dl className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
                {g.params.map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 border-b border-dashed border-border py-1.5">
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="text-right">{v}</dd>
                  </div>
                ))}
              </dl>
            )}
            {tab === 'trade' && (
              <ul className="flex list-disc flex-col gap-2 pl-5 text-muted-foreground">
                <li>成交后由双方在线签署{isRent ? '租赁' : '买卖'}合同，合同生效后进入履约。</li>
                {isRent && <li>押金仅支持在线缴纳，由平台托管，归还验收后 3 个工作日内无息原路退回。</li>}
                <li>{isRent ? '租金' : '货款'}按合同约定在线或线下支付，收款方确认到账后{isRent ? '发货' : '安排发货'}。</li>
                <li>{g.shopKind === '委托' ? '本商品由服务商代理销售，合同与结算由服务商负责。' : '本商品由商家自营，合同与结算由商家负责。'}</li>
              </ul>
            )}
          </div>
        </section>

        <aside className="flex h-fit flex-col gap-3 rounded-md border border-border bg-card p-5">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded bg-muted text-muted-foreground">
              <Store className="size-5" aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium">{g.shop}</p>
              <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                <BizTag kind={g.shopKind} />
                <MapPin className="size-3" aria-hidden />
                {g.location}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <BadgeCheck className="size-3.5 text-[#52c41a]" aria-hidden />
            平台认证 · 资质已审核
          </div>
          <Button variant="outline" size="sm">
            进入店铺
          </Button>
        </aside>
      </div>
    </div>
  )
}

function Kv({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="font-medium">{v}</dd>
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
