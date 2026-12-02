'use client'

import { useState } from 'react'
import { Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ShopInfo } from '@/components/shop-info'
import { GoodsList } from '@/components/goods-list'
import { FreightTemplatePage } from '@/components/freight-template-page'
import { BanTemplatePage } from '@/components/ban-template-page'
import { GoodsPublish, type GoodsPublishDraft } from '@/components/goods-publish'
import { ProviderGoods } from '@/components/provider-goods'
import { ProviderShopPage } from '@/components/provider-shop'
import { OrdersPage, type OrdersKind } from '@/components/orders'
import { SettlePage, type SettleView } from '@/components/settle-pages'
import { Dashboard } from '@/components/dashboard'
import { ContractManagePage } from '@/components/contract-pages'
import { OpsOverview } from '@/components/ops-overview'
import { OpsShopAudit, OpsShopQuery } from '@/components/ops-shop-pages'
import { OpsGoodsQuery, OpsListingAudit } from '@/components/ops-goods-pages'
import { OpsOrderMonitor } from '@/components/ops-order-monitor'
import { OpsSettleMonitor } from '@/components/ops-settle-monitor'
import { OpsContractMonitor } from '@/components/ops-contract-monitor'
import { OpsFeePage } from '@/components/ops-fee-page'
import { OpsSystemPage } from '@/components/ops-system-page'

const OPS_PAGES: Record<string, React.ComponentType> = {
  'ops-shop-query': OpsShopQuery,
  'ops-shop-audit': OpsShopAudit,
  // 商品管理父级不再展示汇总入口，直接呈现下级「商品查询」
  'ops-goods': OpsGoodsQuery,
  'ops-goods-query': OpsGoodsQuery,
  'ops-goods-audit': OpsListingAudit,
  'ops-orders-sale': () => <OpsOrderMonitor kind="sale" />,
  'ops-orders-rent': () => <OpsOrderMonitor kind="rent" />,
  'ops-settle': OpsSettleMonitor,
  'ops-contracts': OpsContractMonitor,
  // 财务管理父级直接呈现下级「服务费管理」
  // 「财务管理」本级不展示内容，侧边栏点击时已重定向到「服务费管理」；此处兜底同样渲染服务费
  'ops-fee': () => <OpsFeePage section="service" />,
  'ops-fee-service': () => <OpsFeePage section="service" />,
  'ops-fee-deposit': () => <OpsFeePage section="deposit" />,
  'ops-fee-invoice': () => <OpsFeePage section="invoice" />,
  'ops-system': OpsSystemPage,
}
import type { OrderRole } from '@/lib/orders-data'
import type { MenuNode } from '@/lib/menu'

const ORDER_KINDS: Record<string, OrdersKind> = { rent: 'rent', sale: 'sale' }

/** 解析 `${role}-orders-${kind}` 形式的菜单 id */
function parseOrdersRoute(id: string): { role: OrderRole; kind: OrdersKind } | null {
  const m = /^(seller|buyer|provider)-orders-(rent|sale)$/.exec(id)
  return m ? { role: m[1] as OrderRole, kind: ORDER_KINDS[m[2]] } : null
}

const SETTLE_VIEWS: Record<string, SettleView> = { '': 'overview', bill: 'bill', detail: 'detail', invoice: 'invoice' }

/** 解析 `${role}-settle` / `${role}-settle-bill` / `${role}-settle-detail` / `${role}-settle-invoice` */
function parseSettleRoute(id: string): { role: OrderRole; view: SettleView } | null {
  const m = /^(seller|buyer|provider)-settle(?:-(bill|detail|invoice))?$/.exec(id)
  return m ? { role: m[1] as OrderRole, view: SETTLE_VIEWS[m[2] ?? ''] } : null
}

type Props = {
  path: MenuNode[]
  onNavigate: (id: string) => void
}

function Block({ label, className = '' }: { label: string; className?: string }) {
  return (
    <div
      className={`flex items-center justify-center rounded-md border border-dashed border-border bg-muted/40 text-xs text-muted-foreground ${className}`}
    >
      {label}
    </div>
  )
}

function DashboardLayout() {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {['待处理订单', '在租商品', '本月结算', '待签合同'].map((k) => (
          <div key={k} className="rounded-md border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">{k}</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums">--</p>
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Block label="趋势图表占位" className="h-56 lg:col-span-2" />
        <Block label="待办事项列表" className="h-56" />
      </div>
    </div>
  )
}

function ListLayout() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 rounded-md bg-card p-5">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[
            ['编号', '请输入'],
            ['名称', '请输入'],
            ['类型', '全部'],
            ['状态', '请选择'],
            ['创建时间', '开始日期 - 结束日期'],
          ].map(([label, placeholder]) => (
            <label key={label} className="flex items-center gap-3 text-sm">
              <span className="w-16 shrink-0 text-right">{label}</span>
              <span className="flex h-9 flex-1 items-center rounded border border-border px-3 text-muted-foreground">
                {placeholder}
              </span>
            </label>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Button className="bg-[#1890ff] hover:bg-[#1890ff]/90">
            <Search data-icon="inline-start" />
            查询
          </Button>
          <Button variant="outline">重置</Button>
          <Button variant="outline" className="ml-auto">
            <Plus data-icon="inline-start" />
            新增
          </Button>
        </div>
      </div>
      <div className="overflow-hidden rounded-md border border-border bg-card">
        <div className="grid grid-cols-6 border-b border-border bg-muted/50 px-4 py-2 text-xs font-medium text-muted-foreground">
          {['编号', '名称', '类型', '状态', '更新时间', '操作'].map((h) => (
            <span key={h}>{h}</span>
          ))}
        </div>
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="grid grid-cols-6 items-center border-b border-border px-4 py-3 last:border-0">
            {Array.from({ length: 5 }).map((_, j) => (
              <span key={j} className="h-3 w-3/4 rounded bg-muted" />
            ))}
            <span className="text-xs text-primary">查看 · 编辑</span>
          </div>
        ))}
        <div className="flex items-center justify-end gap-2 px-4 py-3 text-xs text-muted-foreground">
          共 -- 条
          <Block label="分页" className="h-7 w-40" />
        </div>
      </div>
    </div>
  )
}

function HubLayout({ node, onNavigate }: { node: MenuNode; onNavigate: (id: string) => void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {node.children!.map((child) => (
        <button
          key={child.id}
          type="button"
          onClick={() => onNavigate(child.id)}
          className="flex flex-col gap-2 rounded-md border border-border bg-card p-4 text-left transition-colors hover:border-primary/40 hover:bg-primary/5"
        >
          <span className="text-sm font-medium">{child.label}</span>
          <span className="text-xs leading-relaxed text-muted-foreground">{child.description}</span>
          {child.children && (
            <span className="mt-1 text-xs text-primary">{child.children.length} 个子页面</span>
          )}
        </button>
      ))}
    </div>
  )
}

/** 商品管理：列表与发布商品在同一入口内切换 */
function GoodsManage({
  onTitleChange,
  onGoShop,
  onManageFreight,
  onManageBan,
}: {
  onTitleChange: (title: string | null) => void
  onGoShop: () => void
  onManageFreight: () => void
  onManageBan: () => void
}) {
  const [view, setView] = useState<'list' | 'publish'>('list')
  const [draft, setDraft] = useState<GoodsPublishDraft | null>(null)
  const go = (next: 'list' | 'publish', nextDraft: GoodsPublishDraft | null = null) => {
    setDraft(nextDraft)
    setView(next)
    onTitleChange(next === 'publish' ? (nextDraft ? '继续编辑商品' : '发布商品') : null)
  }
  if (view === 'publish') {
    return (
      <GoodsPublish
        key={draft?.code ?? 'new'}
        draft={draft ?? undefined}
        onBack={() => go('list')}
        onSubmitted={() => go('list')}
      />
    )
  }
  return (
    <GoodsList
      onCreate={() => go('publish')}
      onEditDraft={(d) => go('publish', d)}
      onTitleChange={onTitleChange}
      onGoShop={onGoShop}
      onManageFreight={onManageFreight}
      onManageBan={onManageBan}
    />
  )
}

export function PageCanvas({ path, onNavigate }: Props) {
  const node = path[path.length - 1]
  const isDashboard = node.id.endsWith('dashboard') || node.id === 'portal'
  const isHub = Boolean(node.children?.length)
  const [subTitle, setSubTitle] = useState<string | null>(null)
  const [titleNode, setTitleNode] = useState(node.id)
  if (titleNode !== node.id) {
    setTitleNode(node.id)
    setSubTitle(null)
  }
  const title =
    (node.id === 'seller-shop' || node.id === 'seller-goods' || node.id === 'provider-goods' || node.id === 'provider-shop') && subTitle
      ? subTitle
      : node.label
  const ordersRoute = parseOrdersRoute(node.id)
  const settleRoute = parseSettleRoute(node.id)
  const dashboardRole = /^(seller|buyer|provider)-dashboard$/.exec(node.id)?.[1] as OrderRole | undefined
  const contractRole = /^(seller|buyer|provider)-contract$/.exec(node.id)?.[1] as OrderRole | undefined
  // 从结算管理跳转到订单列表时预填订单号，离开订单页后清空
  const [orderFocus, setOrderFocus] = useState<string | undefined>(undefined)
  if (orderFocus && !ordersRoute) setOrderFocus(undefined)
  // 从工作台跳转到合同管理时直接打开对应合同详情，离开后清空
  const [contractFocus, setContractFocus] = useState<string | undefined>(undefined)
  if (contractFocus && !contractRole) setContractFocus(undefined)

  const openOrder = (role: OrderRole, order: { id: string; kind: 'rent' | 'sale' }) => {
    setOrderFocus(order.id)
    onNavigate(`${role}-orders-${order.kind}`)
  }

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h1 className="text-lg font-semibold tracking-tight">{title}</h1>
        {node.description !== '' && <p className="text-sm text-muted-foreground">{node.description ?? '页面说明待补充'}</p>}
      </header>

      {node.id === 'seller-shop' ? (
        <ShopInfo key={node.id} onTitleChange={setSubTitle} />
      ) : node.id === 'seller-goods' ? (
        <GoodsManage
          key={node.id}
          onTitleChange={setSubTitle}
          onGoShop={() => onNavigate('seller-shop')}
          onManageFreight={() => onNavigate('seller-freight')}
          onManageBan={() => onNavigate('seller-ban')}
        />
      ) : node.id === 'seller-freight' ? (
        <FreightTemplatePage key={node.id} onBack={() => onNavigate('seller-goods')} />
      ) : node.id === 'seller-ban' ? (
        <BanTemplatePage key={node.id} onBack={() => onNavigate('seller-goods')} />
      ) : node.id === 'provider-shop' ? (
        <ProviderShopPage key={node.id} onTitleChange={setSubTitle} />
      ) : node.id === 'provider-goods' ? (
        <ProviderGoods key={node.id} onTitleChange={setSubTitle} onGoShop={() => onNavigate('provider-shop')} />
      ) : ordersRoute ? (
        <OrdersPage key={`${node.id}-${orderFocus ?? ''}`} role={ordersRoute.role} kind={ordersRoute.kind} initialKeyword={orderFocus} />
      ) : settleRoute ? (
        <SettlePage
          key={node.id}
          role={settleRoute.role}
          view={settleRoute.view}
          onOpenOrder={(o) => openOrder(settleRoute.role, o)}
          onGo={(v) => onNavigate(`${settleRoute.role}-settle-${v}`)}
        />
      ) : contractRole ? (
        <ContractManagePage
          key={`${node.id}-${contractFocus ?? ''}`}
          role={contractRole}
          initialContractId={contractFocus}
          onOpenOrder={(o) => openOrder(contractRole, o)}
        />
      ) : dashboardRole ? (
        <Dashboard
          key={node.id}
          role={dashboardRole}
          onNavigate={onNavigate}
          onOpenOrder={(o) => openOrder(dashboardRole, o)}
          onOpenContract={(c) => {
            setContractFocus(c.id)
            onNavigate(`${dashboardRole}-contract`)
          }}
        />
      ) : node.id === 'ops-dashboard' ? (
        <OpsOverview key={node.id} onNavigate={onNavigate} />
      ) : OPS_PAGES[node.id] ? (
        (() => {
          const OpsPage = OPS_PAGES[node.id]
          return <OpsPage key={node.id} />
        })()
      ) : isHub ? (
        <HubLayout node={node} onNavigate={onNavigate} />
      ) : isDashboard ? (
        <DashboardLayout />
      ) : (
        <ListLayout />
      )}
    </div>
  )
}
