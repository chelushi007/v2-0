'use client'

import { useEffect, useState } from 'react'
import { AlertTriangle, ArrowLeft, Check, Clock, Download, Lock, Paperclip, Plus, Search, Star, Store } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { CategoryPicker, LogoUploader, RegionCascader, regionTree, type Region } from '@/components/shop-form-fields'
import { RichTextEditor, RichTextView } from '@/components/rich-text-editor'
import { ShopSubmitConfirmDialog } from '@/components/shop-submit-confirm'
import { DEFAULT_SHOP_DEPOSIT, ShopDepositPage, ShopDepositSummary } from '@/components/shop-deposit-page'
import { KpiStrip, OrderTable, StatusTabs, Toast, type Column } from '@/components/orders-shared'
import { Tag, PRIMARY_BTN } from '@/components/goods-list'
import { useEntrusts } from '@/lib/entrust-store'
import { providerShopGoodsStats } from '@/components/provider-goods'
import {
  CURRENT_PROVIDER,
  nextProviderShopId,
  removeProviderShop,
  setDefaultProviderShop,
  upsertProviderShop,
  useProviderShops,
  type ProviderShop,
  type ProviderShopStatus,
  type ServiceMode,
} from '@/lib/provider-shop-store'

const statusMeta: Record<ProviderShopStatus, { label: string; className: string }> = {
  open: { label: '运营中', className: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  reviewing: { label: '审核中', className: 'bg-[#1890ff]/10 text-[#1890ff] ring-[#1890ff]/30' },
  rejected: { label: '已驳回', className: 'bg-red-50 text-red-700 ring-red-200' },
  pending: { label: '未开通', className: 'bg-amber-50 text-amber-700 ring-amber-200' },
  frozen: { label: '已冻结', className: 'bg-orange-50 text-orange-700 ring-orange-200' },
  closed: { label: '已关闭', className: 'bg-gray-100 text-gray-600 ring-gray-200' },
}
const statusOrder: ProviderShopStatus[] = ['open', 'reviewing', 'rejected', 'pending', 'frozen', 'closed']

const SERVICE_MODES: ServiceMode[] = ['代售', '代租']

function StatusBadge({ status }: { status: ProviderShopStatus }) {
  const m = statusMeta[status]
  return <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', m.className)}>{m.label}</span>
}

export function ServiceTags({ services, size = 'sm' }: { services: ServiceMode[]; size?: 'sm' | 'xs' }) {
  return (
    <span className="inline-flex gap-1">
      {services.map((s) => (
        <Tag
          key={s}
          className={cn(
            s === '代售' ? 'bg-sky-50 text-sky-700 ring-sky-200' : 'bg-violet-50 text-violet-700 ring-violet-200',
            size === 'xs' && 'h-4 px-1 text-[10px]',
          )}
        >
          {s}
        </Tag>
      ))}
    </span>
  )
}

function ActionLink({ children, onClick, tone = 'primary' }: { children: React.ReactNode; onClick?: () => void; tone?: 'primary' | 'danger' | 'warn' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn('text-xs hover:underline', tone === 'danger' ? 'text-red-600' : tone === 'warn' ? 'font-medium text-amber-600' : 'text-[#1890ff]')}
    >
      {children}
    </button>
  )
}

/** 保证金入口：未缴纳为操作链接，否则显示状态 */
function DepositAction({ shop, onDeposit }: { shop: ProviderShop; onDeposit: () => void }) {
  const d = shop.deposit ?? DEFAULT_SHOP_DEPOSIT
  if (d.status === 'unpaid') {
    return (
      <ActionLink tone="warn" onClick={onDeposit}>
        缴纳保证金
      </ActionLink>
    )
  }
  return null
}

function HintTag({ children, title }: { children: React.ReactNode; title?: string }) {
  return (
    <span className="rounded bg-muted px-1.5 text-[10px] leading-4 text-muted-foreground ring-1 ring-inset ring-border" title={title}>
      {children}
    </span>
  )
}

function fmtRegion(s: ProviderShop) {
  const { province, city, district } = s.region
  return [province, city !== province ? city : '', district].filter(Boolean).join(' ')
}

/* ------------------------------------------------------------------ */
/* 列表                                                                 */
/* ------------------------------------------------------------------ */

type Filters = { keyword: string; service: ServiceMode | ''; status: ProviderShopStatus | '' }
const emptyFilters: Filters = { keyword: '', service: '', status: '' }

function matches(s: ProviderShop, f: Filters) {
  if (f.keyword && ![s.id, s.name, s.contact, s.phone, ...s.categories, ...s.serviceAreas].some((x) => x.includes(f.keyword))) return false
  if (f.service && !s.services.includes(f.service)) return false
  if (f.status && s.status !== f.status) return false
  return true
}

function OpsNotice({ shops, onDetail }: { shops: ProviderShop[]; onDetail: (s: ProviderShop) => void }) {
  const attention = shops.filter((s) => s.status === 'rejected' || s.status === 'frozen')
  if (attention.length === 0) return null
  return (
    <div className="flex flex-col gap-2 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="status">
      <span className="flex items-center gap-2 font-medium">
        <AlertTriangle className="size-4" aria-hidden />
        {attention.length} 家店铺需要处理平台运营反馈
      </span>
      <ul className="flex flex-col gap-1 text-xs">
        {attention.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <StatusBadge status={s.status} />
            <button type="button" onClick={() => onDetail(s)} className="font-medium hover:underline">
              {s.name}
            </button>
            <span className="text-amber-800/80">
              {s.ops?.type} · {s.ops?.at}
              {s.ops?.files?.length ? ` · 附件 ${s.ops.files.length} 个` : ''}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function ShopList({
  shops,
  statsOf,
  onDetail,
  onEdit,
  onCreate,
  onClose,
  onSubmit,
  onSetDefault,
  onDelete,
  onDeposit,
}: {
  shops: ProviderShop[]
  statsOf: (id: string) => { accepted: number; listed: number; pending: number }
  onDetail: (s: ProviderShop) => void
  onEdit: (s: ProviderShop) => void
  onCreate: () => void
  onClose: (s: ProviderShop) => void
  onSubmit: (s: ProviderShop) => void
  onSetDefault: (s: ProviderShop) => void
  onDelete: (s: ProviderShop) => void
  onDeposit: (s: ProviderShop) => void
}) {
  const [draft, setDraft] = useState<Filters>(emptyFilters)
  const [applied, setApplied] = useState<Filters>(emptyFilters)
  const base = shops.filter((s) => matches(s, { ...applied, status: '' }))
  const rows = base.filter((s) => !applied.status || s.status === applied.status)
  const openCount = shops.filter((s) => s.status === 'open').length
  const totalAccepted = shops.reduce((n, s) => n + statsOf(s.id).accepted, 0)
  const attention = shops.filter((s) => s.status === 'rejected' || s.status === 'frozen').length

  const columns: Column<ProviderShop>[] = [
    {
      key: 'id',
      label: '店铺编号',
      width: '140px',
      render: (s) => <span className="font-mono text-xs">{s.id}</span>,
    },
    {
      key: 'name',
      label: '店铺名称',
      width: 'minmax(200px,1.4fr)',
      render: (s) => (
        <span className="flex min-w-0 items-center gap-1.5">
          <button type="button" onClick={() => onDetail(s)} className="truncate text-left font-medium hover:text-[#1890ff] hover:underline">
            {s.name}
          </button>
          {s.isDefault && (
            <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-amber-50 px-1 text-[10px] leading-4 text-amber-700 ring-1 ring-inset ring-amber-200" title="受理委托时默认选中">
              <Star className="size-2.5 fill-current" aria-hidden />
              默认受理
            </span>
          )}
        </span>
      ),
    },
    {
      key: 'service',
      label: '服务方式',
      width: '120px',
      render: (s) => <ServiceTags services={s.services} />,
    },
    {
      key: 'categories',
      label: '受理类目',
      width: 'minmax(150px,1.2fr)',
      render: (s) => (
        <span className="truncate text-xs" title={s.categories.join('、')}>
          {s.categories.length ? s.categories.join('、') : <span className="text-muted-foreground">不限类目</span>}
        </span>
      ),
    },
    { key: 'contact', label: '联系人', width: '90px', render: (s) => <span className="text-xs">{s.contact}</span> },
    { key: 'phone', label: '电话', width: '120px', render: (s) => <span className="text-xs tabular-nums">{s.phone}</span> },
    { key: 'opened', label: '开通时间', width: '110px', render: (s) => <span className="text-xs tabular-nums text-muted-foreground">{s.openedAt ? s.openedAt.slice(0, 10) : '—'}</span> },
    { key: 'status', label: '状态', width: '90px', render: (s) => <StatusBadge status={s.status} /> },
    {
      key: 'actions',
      label: '操作',
      width: '200px',
      render: (s) => {
        const detail = <ActionLink onClick={() => onDetail(s)}>详情</ActionLink>
        switch (s.status) {
          case 'open':
            return (
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {detail}
                <ActionLink onClick={() => onEdit(s)}>编辑</ActionLink>
                {!s.isDefault && <ActionLink onClick={() => onSetDefault(s)}>设为默认</ActionLink>}
                <DepositAction shop={s} onDeposit={() => onDeposit(s)} />
                <ActionLink tone="danger" onClick={() => onClose(s)}>
                  关闭
                </ActionLink>
              </span>
            )
          case 'pending':
            return (
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {detail}
                <ActionLink onClick={() => onEdit(s)}>编辑</ActionLink>
                <ActionLink onClick={() => onSubmit(s)}>提交开店审核</ActionLink>
                <ActionLink tone="danger" onClick={() => onDelete(s)}>
                  删除
                </ActionLink>
              </span>
            )
          case 'reviewing':
            return (
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {detail}
                <HintTag title={`审核单 ${s.ops?.auditNo ?? ''}，运营审核期间不可修改`}>运营审核中</HintTag>
              </span>
            )
          case 'rejected':
            return (
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {detail}
                <ActionLink onClick={() => onEdit(s)}>修改</ActionLink>
                <ActionLink onClick={() => onSubmit(s)}>重新提交</ActionLink>
              </span>
            )
          case 'frozen':
            return (
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {detail}
                <HintTag title="店铺已被平台运营冻结，整改后请联系运营申请恢复">运营冻结</HintTag>
              </span>
            )
          case 'closed':
            return (
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {detail}
                <ActionLink onClick={() => onSubmit(s)}>申请重新开通</ActionLink>
              </span>
            )
        }
      },
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      <OpsNotice shops={shops} onDetail={onDetail} />
      <KpiStrip
        items={[
          { label: '店铺总数', value: `${shops.length} 家` },
          { label: '运营中（可受理委托）', value: `${openCount} 家`, tone: 'good' },
          { label: '店铺下受托商品', value: `${totalAccepted} 项` },
          { label: '待处理运营反馈', value: `${attention} 家`, tone: attention ? 'warn' : 'default' },
        ]}
      />

      <div className="flex flex-wrap items-end gap-3 rounded-md border border-border bg-card px-4 py-3">
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          店铺
          <span className="relative">
            <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              value={draft.keyword}
              onChange={(e) => setDraft({ ...draft, keyword: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) setApplied(draft)
              }}
              placeholder="店铺编号 / 名称 / 联系人 / 类目 / 区域"
              className="h-8 w-64 rounded border border-border bg-background pl-7 pr-2 text-sm text-foreground focus:border-[#1890ff] focus:outline-none"
            />
          </span>
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          服务方式
          <select
            value={draft.service}
            onChange={(e) => setDraft({ ...draft, service: e.target.value as Filters['service'] })}
            className="h-8 w-32 rounded border border-border bg-background px-2 text-sm text-foreground focus:border-[#1890ff] focus:outline-none"
          >
            <option value="">全部</option>
            {SERVICE_MODES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-2">
          <Button size="sm" className={PRIMARY_BTN} onClick={() => setApplied(draft)}>
            查询
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setDraft(emptyFilters)
              setApplied(emptyFilters)
            }}
          >
            重置
          </Button>
        </div>
        <Button size="sm" className={cn('ml-auto', PRIMARY_BTN)} onClick={onCreate}>
          <Plus data-icon="inline-start" />
          新增店铺
        </Button>
      </div>

      <div className="rounded-md border border-border bg-card">
        <StatusTabs
          order={statusOrder}
          meta={statusMeta}
          active={applied.status}
          countOf={(s) => base.filter((x) => !s || x.status === s).length}
          onSelect={(s) => {
            setDraft({ ...draft, status: s })
            setApplied({ ...applied, status: s })
          }}
          ariaLabel="店铺状态"
        />
        <OrderTable
          columns={columns}
          rows={rows}
          minWidth="1280px"
          emptyText="没有符合条件的店铺"
          footer={
            <span>
              共 {rows.length} 家店铺 · 受理委托时需选择一家运营中的店铺，受托商品将在该店铺下上架
            </span>
          }
        />
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 详情                                                                 */
/* ------------------------------------------------------------------ */

function Field({ label, value, full }: { label: string; value: React.ReactNode; full?: boolean }) {
  return (
    <div className={cn('flex flex-col gap-1', full && 'md:col-span-2')}>
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-sm leading-relaxed">{value}</span>
    </div>
  )
}

function OpsRecordPanel({ shop }: { shop: ProviderShop }) {
  const rec = shop.ops
  if (!rec || !['reviewing', 'rejected', 'frozen'].includes(shop.status)) return null
  const tone =
    shop.status === 'reviewing'
      ? { box: 'border-[#1890ff]/30 bg-[#1890ff]/5', title: 'text-[#1890ff]', Icon: Clock }
      : shop.status === 'rejected'
        ? { box: 'border-red-200 bg-red-50', title: 'text-red-700', Icon: AlertTriangle }
        : { box: 'border-orange-200 bg-orange-50', title: 'text-orange-700', Icon: Lock }
  const heading = shop.status === 'reviewing' ? `${rec.type}审核中` : shop.status === 'rejected' ? `${rec.type}审核已驳回` : '店铺已被平台运营冻结'
  return (
    <section aria-label="平台运营反馈" className={cn('flex flex-col gap-3 rounded-md border p-4', tone.box)}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className={cn('flex items-center gap-1.5 text-sm font-medium', tone.title)}>
          <tone.Icon className="size-4" aria-hidden />
          {heading}
        </span>
        <span className="font-mono text-xs text-muted-foreground">{rec.auditNo}</span>
        <span className="text-xs text-muted-foreground tabular-nums">{rec.at}</span>
        {rec.by && <span className="text-xs text-muted-foreground">{rec.by}</span>}
      </div>
      {rec.opinion && <p className="text-sm leading-relaxed">{rec.opinion}</p>}
      {rec.files && rec.files.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="运营附件">
          {rec.files.map((f) => (
            <li key={f}>
              <button type="button" className="flex items-center gap-1.5 rounded border border-border bg-card px-2.5 py-1 text-xs hover:border-[#1890ff] hover:text-[#1890ff]">
                <Paperclip className="size-3.5" aria-hidden />
                {f}
                <Download className="size-3 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      {shop.status === 'reviewing' && <p className="text-xs text-muted-foreground">审核结果将以站内信与短信通知店铺联系人 {shop.contact}。</p>}
      {shop.status === 'frozen' && <p className="text-xs text-muted-foreground">冻结期间该店铺不可受理新委托，店铺下在架商品已强制下架，在途订单继续履行。</p>}
    </section>
  )
}

const timeline: Record<ProviderShopStatus, [string, string][]> = {
  open: [
    ['店铺开通', '平台运营审核通过，可受理委托并上架'],
    ['提交开店审核', '完善店铺信息并提交平台运营'],
    ['创建店铺', '保存基础信息'],
  ],
  pending: [
    ['待开通', '信息已保存，尚未提交开店审核'],
    ['创建店铺', '保存基础信息'],
  ],
  reviewing: [
    ['运营审核中', '平台运营受理中，预计 1 个工作日内反馈'],
    ['提交开店审核', '完善店铺信息并提交平台运营'],
    ['创建店铺', '保存基础信息'],
  ],
  rejected: [
    ['审核驳回', '平台运营驳回，请按审核意见修改后重新提交'],
    ['提交开店审核', '完善店铺信息并提交平台运营'],
    ['创建店铺', '保存基础信息'],
  ],
  frozen: [
    ['店铺冻结', '平台运营冻结，在架商品强制下架'],
    ['店铺开通', '平台运营审核通过，可受理委托并上架'],
    ['创建店铺', '保存基础信息'],
  ],
  closed: [
    ['店铺关闭', '服务商主动关闭，受托商品已退回或迁移'],
    ['店铺开通', '平台运营审核通过，可受理委托并上架'],
    ['创建店铺', '保存基础信息'],
  ],
}

function ShopDetail({
  shop,
  stats,
  onBack,
  onEdit,
  onClose,
  onSubmit,
  onSetDefault,
}: {
  shop: ProviderShop
  stats: { accepted: number; listed: number; pending: number }
  onBack: () => void
  onEdit: () => void
  onClose: () => void
  onSubmit: () => void
  onSetDefault: () => void
}) {
  const actions = (() => {
    switch (shop.status) {
      case 'open':
        return (
          <>
            {!shop.isDefault && (
              <Button variant="outline" size="sm" onClick={onSetDefault}>
                <Star data-icon="inline-start" />
                设为默认受理店铺
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={onEdit}>
              编辑
            </Button>
            <Button variant="outline" size="sm" className="text-red-600 hover:text-red-600" onClick={onClose}>
              关闭店铺
            </Button>
          </>
        )
      case 'pending':
        return (
          <>
            <Button variant="outline" size="sm" onClick={onEdit}>
              编辑
            </Button>
            <Button size="sm" className={PRIMARY_BTN} onClick={onSubmit}>
              提交开店审核
            </Button>
          </>
        )
      case 'reviewing':
        return (
          <span className="flex h-8 items-center gap-1.5 rounded border border-dashed border-[#1890ff]/40 bg-[#1890ff]/5 px-3 text-xs text-[#1890ff]">
            <Clock className="size-3.5" aria-hidden />
            平台运营审核中，审核期间不可修改
          </span>
        )
      case 'rejected':
        return (
          <>
            <Button variant="outline" size="sm" onClick={onEdit}>
              修改资料
            </Button>
            <Button size="sm" className={PRIMARY_BTN} onClick={onSubmit}>
              重新提交审核
            </Button>
          </>
        )
      case 'frozen':
        return (
          <span className="flex h-8 items-center gap-1.5 rounded border border-dashed border-orange-300 bg-orange-50 px-3 text-xs text-orange-700">
            <Lock className="size-3.5" aria-hidden />
            店铺已被平台运营冻结，整改后请联系运营申请恢复
          </span>
        )
      case 'closed':
        return (
          <Button size="sm" className={PRIMARY_BTN} onClick={onSubmit}>
            申请重新开通
          </Button>
        )
    }
  })()

  const kpis = [
    ['受托商品', `${stats.accepted} 项`],
    ['在架商品', `${stats.listed} 项`],
    ['待受理委托', `${stats.pending} 项`],
    ['本月服务收益', shop.status === 'open' ? '¥ 28,600' : '¥ 0'],
  ]

  return (
    <div className="flex flex-col gap-4">
      <Button variant="ghost" size="sm" onClick={onBack} className="self-start">
        <ArrowLeft data-icon="inline-start" />
        返回列表
      </Button>

      <OpsRecordPanel shop={shop} />

      <div className="rounded-md border border-border bg-card">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="flex items-start gap-3">
            <span className="flex size-12 items-center justify-center rounded bg-muted text-muted-foreground">
              <Store className="size-6" aria-hidden />
            </span>
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold">{shop.name}</h2>
                <StatusBadge status={shop.status} />
                {shop.isDefault && (
                  <span className="inline-flex items-center gap-0.5 rounded bg-amber-50 px-1.5 text-[11px] leading-5 text-amber-700 ring-1 ring-inset ring-amber-200">
                    <Star className="size-3 fill-current" aria-hidden />
                    默认受理店铺
                  </span>
                )}
              </div>
              <span className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                <span className="font-mono">{shop.id}</span>
                <ServiceTags services={shop.services} size="xs" />
                <span>开通时间 {shop.openedAt ?? '—'}</span>
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        </div>

        <div className="grid grid-cols-2 gap-px border-b border-border bg-border lg:grid-cols-4">
          {kpis.map(([l, v]) => (
            <div key={l} className="flex flex-col gap-1 bg-card px-5 py-3">
              <span className="text-xs text-muted-foreground">{l}</span>
              <span className="text-lg font-semibold tabular-nums">{v}</span>
            </div>
          ))}
        </div>

        <div className="grid gap-x-8 gap-y-5 px-5 py-5 md:grid-cols-2">
          <Field label="服务方式" value={<ServiceTags services={shop.services} />} />
          <Field label="联系人" value={`${shop.contact} · ${shop.phone}`} />
          <Field label="受理类目" value={shop.categories.length ? shop.categories.join('、') : '不限类目'} />
          <Field label="服务区域" value={shop.serviceAreas.length ? shop.serviceAreas.join('、') : '全国（未限定）'} />
          <Field label="店铺地址" value={`${fmtRegion(shop)} ${shop.detailAddress}`} full />
          <Field label="最近更新" value={shop.updatedAt} />
          <Field label="店铺简介" value={<RichTextView html={shop.intro} empty="—" />} full />
        </div>
      </div>

      <ShopDepositSummary deposit={shop.deposit} />

      <div className="rounded-md border border-border bg-card px-5 py-4">
        <h3 className="mb-3 text-sm font-medium">状态记录</h3>
        <ol className="flex flex-col gap-3">
          {timeline[shop.status].map(([title, desc], i) => (
            <li key={title} className="flex gap-3 text-sm">
              <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', i === 0 ? 'bg-[#1890ff]' : 'bg-border')} aria-hidden />
              <span className="flex flex-col">
                <span className={cn(i === 0 ? 'font-medium' : 'text-muted-foreground')}>{title}</span>
                <span className="text-xs text-muted-foreground">{desc}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 表单                                                                 */
/* ------------------------------------------------------------------ */

function FormRow({ label, required, hint, children }: { label: string; required?: boolean; hint?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2 md:grid-cols-[140px_1fr] md:gap-4">
      <span className="pt-1.5 text-sm text-muted-foreground">
        {required && (
          <span className="mr-0.5 text-red-600" aria-hidden>
            *
          </span>
        )}
        {label}
      </span>
      <div className="flex flex-col gap-1.5">
        {children}
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </div>
    </div>
  )
}

const inputCls = 'h-9 rounded border border-border bg-background px-3 text-sm text-foreground focus:border-[#1890ff] focus:outline-none'

function ShopForm({ shop, onBack, onSave, onSubmit }: { shop?: ProviderShop; onBack: () => void; onSave: (s: ProviderShop) => void; onSubmit: (s: ProviderShop) => void }) {
  const isEdit = !!shop
  const [name, setName] = useState(shop?.name ?? '')
  const [services, setServices] = useState<ServiceMode[]>(shop?.services ?? ['代售', '代租'])
  const [categories, setCategories] = useState<string[]>(shop?.categories ?? [])
  const [areas, setAreas] = useState<string[]>(shop?.serviceAreas ?? [])
  const [region, setRegion] = useState<Region>(shop?.region ?? { province: '', city: '', district: '' })
  const [detail, setDetail] = useState(shop?.detailAddress ?? '')
  const [contact, setContact] = useState(shop?.contact ?? '')
  const [phone, setPhone] = useState(shop?.phone ?? '')
  const [intro, setIntro] = useState(shop?.intro ?? '')
  const [hasLogo, setHasLogo] = useState(shop?.hasLogo ?? false)
  const [isDefault, setIsDefault] = useState(shop?.isDefault ?? false)
  const [agreed, setAgreed] = useState(isEdit)

  const provinces = Object.keys(regionTree)
  const toggleArea = (p: string) => setAreas((a) => (a.includes(p) ? a.filter((x) => x !== p) : [...a, p]))
  const toggleService = (m: ServiceMode) => setServices((s) => (s.includes(m) ? s.filter((x) => x !== m) : [...s, m]))

  const complete = name.trim() && services.length > 0 && region.province && contact.trim() && phone.trim()
  const canSubmit = !!complete && agreed

  const build = (): ProviderShop => {
    const now = new Date()
    const at = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`
    return {
      id: shop?.id ?? nextProviderShopId(),
      name: name.trim(),
      status: shop?.status ?? 'pending',
      isDefault,
      openedAt: shop?.openedAt ?? null,
      contact: contact.trim(),
      phone: phone.trim(),
      services,
      categories,
      serviceAreas: areas,
      region,
      detailAddress: detail.trim(),
      intro: intro.trim(),
      hasLogo,
      createdAt: shop?.createdAt ?? at,
      updatedAt: at,
      ops: shop?.ops,
    }
  }

  const submitLabel = shop?.status === 'open' ? '保存并提交变更审核' : shop?.status === 'rejected' ? '修改后重新提交审核' : '保存并提交开店审核'

  return (
    <div className="flex flex-col gap-4">
      <Button variant="ghost" size="sm" onClick={onBack} className="self-start">
        <ArrowLeft data-icon="inline-start" />
        返回列表
      </Button>

      <div className="rounded-md border border-border bg-card">
        <div className="border-b border-border px-5 py-3">
          <h2 className="text-sm font-medium">{isEdit ? '编辑店铺' : '新增店铺'}</h2>
          <p className="text-xs text-muted-foreground">服务商店铺用于承接商家委托：受理委托时需选择店铺，受托商品在该店铺下对外出售 / 出租。</p>
        </div>

        <div className="flex flex-col gap-5 px-5 py-5">
          <FormRow label="店铺名称" required hint="建议体现服务方式与区域，如「华建周转材料服务店（苏州仓）」">
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="请输入店铺名称" className={cn(inputCls, 'max-w-md')} />
          </FormRow>

          <FormRow label="服务方式" required hint="决定该店铺可受理的委托类型：仅勾选「代租」的店铺不能受理出售委托">
            <div className="flex gap-2">
              {SERVICE_MODES.map((m) => {
                const on = services.includes(m)
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleService(m)}
                    className={cn(
                      'flex h-9 items-center gap-1.5 rounded border px-3 text-sm',
                      on ? 'border-[#1890ff] bg-[#1890ff]/5 text-[#1890ff]' : 'border-border text-muted-foreground hover:bg-muted/40',
                    )}
                  >
                    {on && <Check className="size-3.5" aria-hidden />}
                    {m === '代售' ? '代售 · 代商家出售' : '代租 · 代商家出租'}
                  </button>
                )
              })}
            </div>
          </FormRow>

          <FormRow label="受理类目" hint="不选择则视为不限类目；选择后，受理不在范围内的委托时会给出提示">
            <CategoryPicker value={categories} onChange={setCategories} />
          </FormRow>

          <FormRow label="服务区域" hint="选填，可多选，按省级划分；不填表示全国可受理，委托方按服务区域筛选服务商店铺">
            <div className="flex flex-wrap gap-2">
              {provinces.map((p) => {
                const on = areas.includes(p)
                return (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleArea(p)}
                    className={cn(
                      'h-8 rounded border px-3 text-xs',
                      on ? 'border-[#1890ff] bg-[#1890ff]/5 text-[#1890ff]' : 'border-border text-muted-foreground hover:bg-muted/40',
                    )}
                  >
                    {p}
                  </button>
                )
              })}
            </div>
          </FormRow>

          <FormRow label="店铺地址" required>
            <RegionCascader value={region} onChange={setRegion} detail={detail} onDetailChange={setDetail} />
          </FormRow>

          <FormRow label="联系人" required>
            <div className="flex flex-wrap gap-2">
              <input value={contact} onChange={(e) => setContact(e.target.value)} placeholder="姓名" className={cn(inputCls, 'w-40')} />
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="手机号" className={cn(inputCls, 'w-48')} />
            </div>
          </FormRow>

          <FormRow label="店铺 Logo">
            <LogoUploader hasLogo={hasLogo} onToggle={() => setHasLogo((v) => !v)} />
          </FormRow>

          <FormRow label="店铺简介">
            <div className="max-w-2xl">
              <RichTextEditor value={intro} onChange={setIntro} placeholder="介绍仓储能力、配送范围、服务特色等，可插入仓储实景图" minHeight={160} maxLength={1000} />
            </div>
          </FormRow>

          <FormRow label="默认受理店铺">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} className="size-4 accent-[#1890ff]" />
              受理委托时默认选中该店铺（仅运营中店铺生效）
            </label>
          </FormRow>

          {!isEdit && (
            <FormRow label="开店须知">
              <label className="flex items-start gap-2 text-sm leading-relaxed">
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1 size-4 accent-[#1890ff]" />
                <span>
                  我已阅读并同意《服务商店铺开店须知》：受托商品在委托价基础上加价上架，加价差额为服务收益；店铺需对受托商品的仓储、交付与售后负责。
                </span>
              </label>
            </FormRow>
          )}
        </div>

        <div className="flex flex-col items-center gap-2 border-t border-border px-5 py-4">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button className={PRIMARY_BTN} disabled={!canSubmit} onClick={() => onSubmit(build())}>
              {submitLabel}
            </Button>
            <Button variant="outline" disabled={!complete} onClick={() => onSave(build())}>
              {isEdit ? '仅保存' : '仅保存（未开通）'}
            </Button>
            <Button variant="ghost" onClick={onBack}>
              取消
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            {!complete
              ? '请完善带 * 的必填项'
              : !agreed
                ? '勾选同意开店须知后方可提交'
                : shop?.status === 'open'
                  ? '服务方式、受理类目、服务区域等变更需经平台运营审核，审核期间店铺照常受理'
                  : '提交后由平台运营审核（1 个工作日内），通过后店铺可受理委托'}
          </p>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 关闭确认                                                             */
/* ------------------------------------------------------------------ */

function ConfirmCloseDialog({ shop, stats, onCancel, onConfirm }: { shop: ProviderShop; stats: { accepted: number; listed: number }; onCancel: () => void; onConfirm: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])
  const blocked = stats.listed > 0
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4" role="dialog" aria-modal="true" aria-labelledby="provider-shop-close-title">
      <div className="flex w-full max-w-md flex-col gap-4 rounded-md border border-border bg-card p-5 shadow-xl">
        <h2 id="provider-shop-close-title" className="text-base font-semibold">
          关闭店铺
        </h2>
        <p className="text-sm leading-relaxed">
          确定关闭「{shop.name}」？关闭后该店铺不再受理新委托，在途订单与结算继续履行。
        </p>
        {blocked ? (
          <p className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800">
            该店铺下仍有 {stats.listed} 项在架商品，请先在「商品管理」中下架或迁移至其他店铺后再关闭。
          </p>
        ) : stats.accepted > 0 ? (
          <p className="rounded border border-border bg-muted/40 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
            该店铺下 {stats.accepted} 项已受理的受托商品将保留记录，可在商品管理中退回委托方。
          </p>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onCancel}>
            取消
          </Button>
          <Button size="sm" className="bg-red-600 hover:bg-red-600/90" disabled={blocked} onClick={onConfirm}>
            确认关闭
          </Button>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 根组件                                                               */
/* ------------------------------------------------------------------ */

type Mode =
  | { type: 'list' }
  | { type: 'create' }
  | { type: 'edit'; shop: ProviderShop }
  | { type: 'detail'; shop: ProviderShop }
  | { type: 'deposit'; shop: ProviderShop }

export function ProviderShopPage({ onTitleChange }: { onTitleChange?: (title: string) => void }) {
  const shops = useProviderShops()
  const records = useEntrusts()
  const [mode, setMode] = useState<Mode>({ type: 'list' })
  const [closing, setClosing] = useState<ProviderShop | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const statsOf = (id: string) => providerShopGoodsStats(records, id)

  const go = (m: Mode) => {
    setMode(m)
    onTitleChange?.(
      m.type === 'list' ? '' : m.type === 'create' ? '新增店铺' : m.type === 'edit' ? '编辑店铺' : m.type === 'deposit' ? '缴纳保证金' : '店铺详情',
    )
  }
  const notify = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(null), 3200)
  }

  const liveDetail = mode.type === 'detail' ? (shops.find((s) => s.id === mode.shop.id) ?? mode.shop) : null

  /** 草稿 / 已驳回 / 已关闭的提交需二次确认；运营中店铺的信息变更直接提交 */
  const [submitting, setSubmitting] = useState<{ shop: ProviderShop; fromForm?: boolean } | null>(null)
  const requestSubmit = (shop: ProviderShop, fromForm?: boolean) => {
    if (shop.status === 'open') submitForAudit(shop)
    else setSubmitting({ shop, fromForm })
  }
  const providerChecklist = (shop: ProviderShop) => [
    { label: '店铺名称、联系人及联系电话已填写', ok: shop.name.trim() !== '' && shop.contact.trim() !== '' && shop.phone.trim() !== '' },
    { label: '至少选择一种服务方式（代售 / 代租）', ok: shop.services.length > 0 },
    { label: '至少选择一个受理类目', ok: shop.categories.length > 0 },
    { label: '服务区域与详细地址已完善', ok: Boolean(shop.region?.province) && (shop.detailAddress ?? '').trim() !== '' },
    { label: '已上传店铺 Logo', ok: Boolean(shop.hasLogo) },
  ]

  const submitForAudit = (shop: ProviderShop) => {
    const now = new Date()
    const at = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`
    const auditNo = `SA${now.toISOString().slice(0, 10).replace(/-/g, '')}${String(Math.floor(Math.random() * 900) + 100)}`
    const isChange = shop.status === 'open'
    upsertProviderShop({
      ...shop,
      status: isChange ? 'open' : 'reviewing',
      updatedAt: at,
      ops: { type: isChange ? '店铺信息变更' : '入驻开店', auditNo, at },
    })
    notify(isChange ? `变更已提交平台运营审核（${auditNo}），审核期间店铺照常受理` : `已提交平台运营审核（${auditNo}），结果将通知 ${shop.contact}`)
    go({ type: 'list' })
  }

  const dialogs = (
    <>
      {closing && (
        <ConfirmCloseDialog
          shop={closing}
          stats={statsOf(closing.id)}
          onCancel={() => setClosing(null)}
          onConfirm={() => {
            upsertProviderShop({ ...closing, status: 'closed', isDefault: false, updatedAt: new Date().toISOString().slice(0, 10), ops: undefined })
            setClosing(null)
            notify('店铺已关闭')
          }}
        />
      )}
      {submitting && (
        <ShopSubmitConfirmDialog
          shopName={submitting.shop.name}
          isResubmit={submitting.shop.status === 'rejected'}
          rejection={submitting.shop.status === 'rejected' && submitting.shop.ops?.opinion ? { by: submitting.shop.ops.by, at: submitting.shop.ops.at, opinion: submitting.shop.ops.opinion } : undefined}
          checklist={submitting.fromForm ? providerChecklist(submitting.shop).map((c) => ({ ...c, ok: true })) : providerChecklist(submitting.shop)}
          onCancel={() => setSubmitting(null)}
          onConfirm={() => {
            const target = submitting.shop
            setSubmitting(null)
            submitForAudit(target)
          }}
        />
      )}
      <Toast message={toast} />
    </>
  )

  if (mode.type === 'deposit') {
    return (
      <ShopDepositPage
        shop={{ id: mode.shop.id, name: mode.shop.name, unit: [CURRENT_PROVIDER], categories: mode.shop.categories, deposit: mode.shop.deposit }}
        onBack={() => go({ type: 'list' })}
        onPaid={(deposit) => upsertProviderShop({ ...mode.shop, deposit })}
      />
    )
  }

  if (mode.type === 'create' || mode.type === 'edit') {
    return (
      <>
        <ShopForm
          shop={mode.type === 'edit' ? mode.shop : undefined}
          onBack={() => go({ type: 'list' })}
          onSave={(s) => {
            upsertProviderShop(s)
            notify(mode.type === 'edit' ? '店铺信息已保存' : '店铺已创建（未开通），可在列表中提交开店审核')
            go({ type: 'list' })
          }}
          onSubmit={(s) => requestSubmit(s, true)}
        />
        {dialogs}
      </>
    )
  }

  if (liveDetail) {
    return (
      <>
        <ShopDetail
          shop={liveDetail}
          stats={statsOf(liveDetail.id)}
          onBack={() => go({ type: 'list' })}
          onEdit={() => go({ type: 'edit', shop: liveDetail })}
          onClose={() => setClosing(liveDetail)}
          onSubmit={() => requestSubmit(liveDetail)}
          onSetDefault={() => {
            setDefaultProviderShop(liveDetail.id)
            notify(`已将「${liveDetail.name}」设为默认受理店铺`)
          }}
        />
        {dialogs}
      </>
    )
  }

  return (
    <>
      <ShopList
        shops={shops}
        statsOf={statsOf}
        onDetail={(s) => go({ type: 'detail', shop: s })}
        onEdit={(s) => go({ type: 'edit', shop: s })}
        onCreate={() => go({ type: 'create' })}
        onClose={setClosing}
        onSubmit={requestSubmit}
        onDeposit={(s) => go({ type: 'deposit', shop: s })}
        onSetDefault={(s) => {
          setDefaultProviderShop(s.id)
          notify(`已将「${s.name}」设为默认受理店铺`)
        }}
        onDelete={(s) => {
          removeProviderShop(s.id)
          notify('未开通店铺已删除')
        }}
      />
      {dialogs}
    </>
  )
}
