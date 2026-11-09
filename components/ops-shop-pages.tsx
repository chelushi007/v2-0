'use client'

import { useState } from 'react'
import { ArrowLeft, Store } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ActionLink, Modal, PRIMARY_BTN, Tag } from '@/components/goods-list'
import { IdCell, KpiStrip, OrderTable, Stamp, StatusTabs, Toast, type Column } from '@/components/orders-shared'
import { RichTextView } from '@/components/rich-text-editor'
import { ShopDepositSummary } from '@/components/shop-deposit-page'
import { fmtMoney } from '@/lib/orders-data'
import {
  auditStateMeta,
  auditStateOrder,
  ops,
  reviewShop,
  setShopStatus,
  shopStatusMeta,
  shopStatusOrder,
  useOpsVersion,
  type AuditState,
  type PlatformShop,
  type ShopAudit,
  type ShopStatus,
} from '@/lib/ops-data'
import { ExportButton, FileTags, Grid, LogList, MetaTag, OpsFilterPanel, ReviewDialog, Section } from '@/components/ops-shared'

function useToast() {
  const [msg, setMsg] = useState<string | null>(null)
  const show = (m: string) => {
    setMsg(m)
    window.setTimeout(() => setMsg(null), 2400)
  }
  return [msg, show] as const
}

const ownerTypeTag = (t: '商家' | '服务商') => (
  <Tag className={t === '服务商' ? 'bg-violet-50 text-violet-700 ring-violet-200' : 'bg-sky-50 text-sky-700 ring-sky-200'}>{t}</Tag>
)

/* ================= 店铺查询 ================= */

type ShopFilters = { keyword: string; ownerType: string; region: string; status: ShopStatus | ''; openedFrom: string; openedTo: string }
const emptyShopFilters: ShopFilters = { keyword: '', ownerType: '', region: '', status: '', openedFrom: '', openedTo: '' }

export function OpsShopQuery() {
  useOpsVersion()
  const shops = ops.shops()
  const [draft, setDraft] = useState(emptyShopFilters)
  const [applied, setApplied] = useState(emptyShopFilters)
  const [detail, setDetail] = useState<PlatformShop | null>(null)
  const [statusDlg, setStatusDlg] = useState<{ shop: PlatformShop; next: ShopStatus } | null>(null)
  const [toast, showToast] = useToast()

  const regions = Array.from(new Set(shops.map((s) => s.region.split(' · ')[0])))
  const matches = (s: PlatformShop, f: ShopFilters) =>
    (!f.keyword || [s.id, s.name, s.owner, s.contact, s.phone].some((x) => x.includes(f.keyword))) &&
    (!f.ownerType || s.ownerType === f.ownerType) &&
    (!f.region || s.region.startsWith(f.region)) &&
    (!f.openedFrom || (!!s.openedAt && s.openedAt.slice(0, 10) >= f.openedFrom)) &&
    (!f.openedTo || (!!s.openedAt && s.openedAt.slice(0, 10) <= f.openedTo))
  const base = shops.filter((s) => matches(s, applied))
  const rows = base.filter((s) => !applied.status || s.status === applied.status)

  const columns: Column<PlatformShop>[] = [
    { key: 'id', label: '店铺编号', width: '140px', render: (s) => <IdCell id={s.id} /> },
    { key: 'name', label: '店铺名称', width: 'minmax(180px,1.4fr)', render: (s) => <span className="truncate text-sm" title={s.name}>{s.name}</span> },
    { key: 'owner', label: '所属主体', width: 'minmax(180px,1.3fr)', render: (s) => <span className="truncate text-xs" title={s.owner}>{s.owner}</span> },
    { key: 'ownerType', label: '主体类型', width: '90px', render: (s) => ownerTypeTag(s.ownerType) },
    { key: 'region', label: '所在地', width: '130px', render: (s) => <span className="text-xs">{s.region}</span> },
    { key: 'cat', label: '经营类目', width: 'minmax(130px,1fr)', render: (s) => <span className="text-xs text-muted-foreground">{s.categories.join(' / ')}</span> },
    { key: 'goods', label: '在架商品', width: '80px', align: 'right', render: (s) => <span className="tabular-nums">{s.goodsOn}</span> },
    { key: 'gmv', label: '近 30 天成交金额', width: '130px', align: 'right', render: (s) => <span className="tabular-nums">{fmtMoney(s.gmv30d)}</span> },
    { key: 'orders', label: '近 30 天成交数量', width: '120px', align: 'right', render: (s) => <span className="tabular-nums">{s.orders30d} 单</span> },
    { key: 'status', label: '状态', width: '90px', render: (s) => <MetaTag meta={shopStatusMeta[s.status]} /> },
    { key: 'at', label: '开通时间', width: '100px', render: (s) => (s.openedAt ? <Stamp value={s.openedAt} /> : <span className="text-xs text-muted-foreground">—</span>) },
    {
      key: 'ops',
      label: '操作',
      width: '130px',
      render: (s) => (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <ActionLink onClick={() => setDetail(s)}>查看</ActionLink>
          {s.status === 'open' && <ActionLink tone="danger" onClick={() => setStatusDlg({ shop: s, next: 'frozen' })}>冻结</ActionLink>}
          {s.status === 'frozen' && <ActionLink onClick={() => setStatusDlg({ shop: s, next: 'open' })}>恢复</ActionLink>}
        </div>
      ),
    },
  ]

  const liveDetail = detail ? (shops.find((s) => s.id === detail.id) ?? detail) : null

  return (
    <div className="flex flex-col gap-4">
      {liveDetail ? (
        <ShopProfile
          shop={liveDetail}
          onBack={() => setDetail(null)}
          backLabel="返回店铺列表"
          actions={
            <>
              {liveDetail.status === 'open' && (
                <Button variant="outline" size="sm" className="text-red-600 hover:text-red-600" onClick={() => setStatusDlg({ shop: liveDetail, next: 'frozen' })}>
                  冻结店铺
                </Button>
              )}
              {liveDetail.status === 'frozen' && (
                <Button size="sm" className={PRIMARY_BTN} onClick={() => setStatusDlg({ shop: liveDetail, next: 'open' })}>
                  恢复营业
                </Button>
              )}
            </>
          }
        />
      ) : (
        <>
          <KpiStrip
            items={[
              { label: '店铺总数', value: `${shops.length} 家` },
              { label: '营业中', value: `${shops.filter((s) => s.status === 'open').length} 家`, tone: 'good' },
              { label: '已冻结', value: `${shops.filter((s) => s.status === 'frozen').length} 家`, tone: shops.some((s) => s.status === 'frozen') ? 'warn' : 'default' },
              { label: '近 30 天成交', value: fmtMoney(shops.reduce((a, s) => a + s.gmv30d, 0)) },
            ]}
          />
          <OpsFilterPanel
            keyword={draft.keyword}
            keywordLabel="店铺"
            keywordPlaceholder="店铺编号 / 名称 / 主体 / 联系人"
            onKeyword={(v) => setDraft({ ...draft, keyword: v })}
            selects={[
              { label: '主体类型', value: draft.ownerType, options: ['商家', '服务商'], onChange: (v) => setDraft({ ...draft, ownerType: v }) },
              { label: '所在省市', value: draft.region, options: regions, onChange: (v) => setDraft({ ...draft, region: v }) },
            ]}
            date={{ from: draft.openedFrom, to: draft.openedTo }}
            onDate={(d) => setDraft({ ...draft, openedFrom: d.from, openedTo: d.to })}
            dateLabel="开通时间"
            onSearch={() => setApplied(draft)}
            onReset={() => {
              setDraft(emptyShopFilters)
              setApplied(emptyShopFilters)
            }}
            action={<ExportButton count={rows.length} onExport={() => showToast(`已导出 ${rows.length} 家店铺（Excel）`)} />}
          />
          <div className="rounded-md border border-border bg-card">
            <StatusTabs
              order={shopStatusOrder}
              meta={shopStatusMeta}
              active={applied.status}
              countOf={(s) => base.filter((x) => !s || x.status === s).length}
              onSelect={(s) => {
                setDraft({ ...draft, status: s })
                setApplied({ ...applied, status: s })
              }}
              ariaLabel="店铺状态"
            />
            <OrderTable columns={columns} rows={rows} minWidth="1480px" emptyText="没有符合条件的店铺" footer={<span>共 {rows.length} 家店铺</span>} />
          </div>
        </>
      )}

      {statusDlg && (
        <ShopStatusDialog
          shop={statusDlg.shop}
          next={statusDlg.next}
          onClose={() => setStatusDlg(null)}
          onSubmit={(note) => {
            setShopStatus(statusDlg.shop.id, statusDlg.next, note)
            showToast(statusDlg.next === 'frozen' ? '店铺已冻结，在架商品已强制下架' : '店铺已恢复营业')
            setStatusDlg(null)
            setDetail(null)
          }}
        />
      )}
      <Toast message={toast} />
    </div>
  )
}

/* ================= 店铺档案（与商家端店铺详情一致） ================= */

function ProfileSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-md border border-border bg-card p-5">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <span className="h-3.5 w-1 rounded-full bg-[#1890ff]" aria-hidden />
        {title}
      </h2>
      {children}
    </section>
  )
}

function ProfileItem({ label, value, span }: { label: string; value: React.ReactNode; span?: boolean }) {
  return (
    <div className={cn('flex flex-col gap-1 text-sm', span && 'md:col-span-2 lg:col-span-3')}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="leading-relaxed">{value}</dd>
    </div>
  )
}

const statusTimeline: Record<ShopStatus, [string, string][]> = {
  open: [
    ['店铺开通', '平台运营审核通过，店铺上线运营'],
    ['提交开店审核', '完善店铺信息并提交平台运营'],
    ['创建店铺', '保存基础信息'],
  ],
  pending: [
    ['运营审核中', '入驻开店审核受理中'],
    ['提交开店审核', '完善店铺信息并提交平台运营'],
    ['创建店铺', '保存基础信息'],
  ],
  frozen: [
    ['店铺冻结', '平台运营冻结，在架商品强制下架，在途订单继续履行'],
    ['店铺开通', '平台运营审核通过，店铺上线运营'],
    ['创建店铺', '保存基础信息'],
  ],
  closed: [
    ['店铺关闭', '店铺主动关闭，商品全部下架'],
    ['店铺开通', '平台运营审核通过，店铺上线运营'],
    ['创建店铺', '保存基础信息'],
  ],
}

/** 运营端店铺档案：布局与字段与商家端「店铺管理 › 店铺详情」保持一致，操作区替换为运营权限（冻结 / 恢复） */
export function ShopProfile({
  shop: s,
  onBack,
  backLabel = '返回列表',
  actions,
  showLogs = true,
}: {
  shop: PlatformShop
  onBack?: () => void
  backLabel?: string
  actions?: React.ReactNode
  showLogs?: boolean
}) {
  const [province, city] = s.region.split(' · ')
  const updatedAt = s.updatedAt ?? s.logs.at(-1)?.at ?? s.createdAt
  const stats: [string, string][] = [
    ['在售 / 在租商品', `${s.goodsOn}`],
    ['近 30 天成交数量', `${s.orders30d} 单`],
    ['近 30 天成交金额', fmtMoney(s.gmv30d)],
    ['店铺评分', s.rating ? s.rating.toFixed(1) : '—'],
  ]

  return (
    <div className="flex flex-col gap-4">
      {onBack && (
        <Button variant="ghost" size="sm" onClick={onBack} className="self-start">
          <ArrowLeft data-icon="inline-start" />
          {backLabel}
        </Button>
      )}

      <div className="flex flex-col gap-4 rounded-md border border-border bg-card p-5 md:flex-row md:items-center">
        <div
          className={cn(
            'flex size-16 shrink-0 items-center justify-center rounded-md',
            s.hasLogo ? 'bg-[#1890ff]/10 text-[#1890ff]' : 'border border-dashed border-border text-muted-foreground',
          )}
          aria-label={s.hasLogo ? '店铺 Logo' : '未上传 Logo'}
        >
          {s.hasLogo ? <span className="text-2xl font-bold">{s.name.slice(0, 1)}</span> : <Store className="size-7" aria-hidden />}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold">{s.name}</h2>
            <MetaTag meta={shopStatusMeta[s.status]} />
            {ownerTypeTag(s.ownerType)}
          </div>
          <p className="text-xs text-muted-foreground">
            店铺编号 <span className="font-mono">{s.id}</span> · 主类目 {s.categories[0]} · 开通时间 {s.openedAt ?? '—'}
          </p>
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map(([k, v]) => (
          <div key={k} className="rounded-md border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">{k}</p>
            <p className="mt-2 text-xl font-semibold tabular-nums">{v}</p>
          </div>
        ))}
      </div>

      <ShopDepositSummary deposit={s.deposit} />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:col-span-2">
          <ProfileSection title="基本信息">
            <dl className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <ProfileItem label="店铺名称" value={s.name} />
              <ProfileItem label="所属单位" value={s.unit} />
              <ProfileItem label="营业时间" value={s.businessHours ?? '工作日 09:00 – 18:00'} />
              <ProfileItem
                label="店铺 Logo"
                value={s.hasLogo ? <span className="text-emerald-700">已上传（1:1）</span> : <span className="text-amber-600">未上传</span>}
              />
              <ProfileItem
                label={`主营类目（${s.categories.length}）`}
                span
                value={
                  <span className="flex flex-wrap gap-1.5">
                    {s.categories.map((c, i) => (
                      <span key={c} className={cn('rounded px-2 py-0.5 text-xs', i === 0 ? 'bg-[#1890ff] text-white' : 'bg-[#1890ff]/10 text-[#1890ff]')}>
                        {i === 0 && '主 · '}
                        {c}
                      </span>
                    ))}
                  </span>
                }
              />
              <ProfileItem
                label="店铺地址"
                span
                value={
                  <span className="flex flex-col gap-0.5">
                    <span>{s.address ?? `${province}${city ?? ''}（详细地址以店铺资料为准）`}</span>
                    <span className="text-xs text-muted-foreground">
                      {province}
                      {city ? ` / ${city}` : ''}
                    </span>
                  </span>
                }
              />
              <ProfileItem label="店铺简介" value={<RichTextView html={s.intro} empty="暂无简介" />} span />
            </dl>
          </ProfileSection>
          <ProfileSection title="联系人信息">
            <dl className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <ProfileItem label="联系人" value={s.contact} />
              <ProfileItem label="联系人电话" value={<span className="tabular-nums">{s.phone}</span>} />
              <ProfileItem label="联系邮箱" value={s.email ? <span className="break-all">{s.email}</span> : <span className="text-muted-foreground">未填写</span>} />
            </dl>
          </ProfileSection>
          {showLogs && (
            <ProfileSection title="运营记录">
              <LogList items={s.logs} emptyText="尚无运营记录" />
            </ProfileSection>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <ProfileSection title="状态记录">
            <ol className="flex flex-col">
              {statusTimeline[s.status].map(([title, desc], i) => (
                <li key={title} className="relative flex gap-3 pb-4 last:pb-0">
                  <span className="flex flex-col items-center">
                    <span className={cn('mt-1 size-2.5 rounded-full', i === 0 ? 'bg-[#1890ff]' : 'bg-border')} aria-hidden />
                    <span className="w-px flex-1 bg-border last:hidden" aria-hidden />
                  </span>
                  <div className="flex flex-col gap-0.5 text-sm">
                    <span className={cn(i === 0 && 'font-medium')}>{title}</span>
                    <span className="text-xs text-muted-foreground">{desc}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">{i === 0 ? updatedAt : s.createdAt}</span>
                  </div>
                </li>
              ))}
            </ol>
          </ProfileSection>
          <ProfileSection title="系统信息">
            <dl className="grid gap-3">
              <ProfileItem label="创建时间" value={<span className="tabular-nums">{s.createdAt}</span>} />
              <ProfileItem label="最近更新" value={<span className="tabular-nums">{updatedAt}</span>} />
              <ProfileItem label={`所属${s.ownerType}`} value={s.owner} />
            </dl>
          </ProfileSection>
        </div>
      </div>
    </div>
  )
}

function ShopStatusDialog({ shop, next, onClose, onSubmit }: { shop: PlatformShop; next: ShopStatus; onClose: () => void; onSubmit: (note: string) => void }) {
  const [note, setNote] = useState('')
  const freeze = next === 'frozen'
  return (
    <Modal
      title={freeze ? '冻结店铺' : '恢复店铺营业'}
      titleId="ops-shop-status"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            取消
          </Button>
          <Button className={freeze ? 'bg-red-600 hover:bg-red-600/90' : PRIMARY_BTN} disabled={freeze && !note.trim()} onClick={() => onSubmit(note.trim())}>
            {freeze ? '确认冻结' : '确认恢复'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 text-sm">
        <p className="rounded-md bg-muted/40 px-4 py-3">
          {shop.name}
          <span className="ml-2 font-mono text-xs text-muted-foreground">{shop.id}</span>
        </p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {freeze ? '冻结后店铺不可接单，在架商品全部强制下架，在途订单继续履行；冻结原因将通知店铺联系人。' : '恢复后店铺可重新上架商品并接单，之前被强制下架的商品需重新提交上架审核。'}
        </p>
        <label className="flex flex-col gap-1.5">
          <span>
            {freeze ? '冻结原因' : '备注'}
            {freeze && <span className="ml-1 text-red-600">*</span>}
          </span>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} className="rounded border border-border bg-background px-3 py-2 text-sm focus:border-[#1890ff] focus:outline-none" />
        </label>
      </div>
    </Modal>
  )
}

/* ================= 店铺审核 ================= */

type AuditFilters = { keyword: string; type: string; ownerType: string; state: AuditState | '' }
const emptyAuditFilters: AuditFilters = { keyword: '', type: '', ownerType: '', state: 'pending' }

export function OpsShopAudit() {
  useOpsVersion()
  const audits = ops.shopAudits()
  const [draft, setDraft] = useState(emptyAuditFilters)
  const [applied, setApplied] = useState(emptyAuditFilters)
  const [detail, setDetail] = useState<ShopAudit | null>(null)
  const [review, setReview] = useState<ShopAudit | null>(null)
  const [toast, showToast] = useToast()

  const matches = (a: ShopAudit, f: AuditFilters) =>
    (!f.keyword || [a.id, a.shopName, a.owner, a.contact].some((x) => x.includes(f.keyword))) && (!f.type || a.type === f.type) && (!f.ownerType || a.ownerType === f.ownerType)
  const base = audits.filter((a) => matches(a, applied))
  const rows = base.filter((a) => !applied.state || a.state === applied.state)

  const columns: Column<ShopAudit>[] = [
    { key: 'id', label: '审核单号', width: '150px', render: (a) => <IdCell id={a.id} /> },
    { key: 'type', label: '审核类型', width: '110px', render: (a) => <span className="text-xs">{a.type}</span> },
    { key: 'shop', label: '店铺', width: 'minmax(200px,1.5fr)', render: (a) => <span className="flex min-w-0 flex-col"><span className="truncate text-sm" title={a.shopName}>{a.shopName}</span><span className="font-mono text-[11px] text-muted-foreground">{a.shopId}</span></span> },
    { key: 'owner', label: '申请主体', width: 'minmax(170px,1.3fr)', render: (a) => <span className="truncate text-xs" title={a.owner}>{a.owner}</span> },
    { key: 'ownerType', label: '主体类型', width: '90px', render: (a) => ownerTypeTag(a.ownerType) },
    { key: 'contact', label: '联系人', width: '150px', render: (a) => <span className="text-xs">{a.contact} {a.phone}</span> },
    { key: 'region', label: '所在地', width: 'minmax(120px,1fr)', render: (a) => <span className="text-xs">{a.region}</span> },
    { key: 'state', label: '状态', width: '90px', render: (a) => <MetaTag meta={auditStateMeta[a.state]} /> },
    { key: 'at', label: '提交时间', width: '110px', render: (a) => <Stamp value={a.submittedAt} /> },
    {
      key: 'ops',
      label: '操作',
      width: '110px',
      render: (a) => (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <ActionLink onClick={() => setDetail(a)}>查看</ActionLink>
          {a.state === 'pending' && <ActionLink onClick={() => setReview(a)}>审核</ActionLink>}
        </div>
      ),
    },
  ]

  const pending = audits.filter((a) => a.state === 'pending')
  const liveDetail = detail ? (audits.find((a) => a.id === detail.id) ?? detail) : null

  return (
    <div className="flex flex-col gap-4">
      {liveDetail ? (
        <ShopAuditDetail audit={liveDetail} onClose={() => setDetail(null)} onReview={() => setReview(liveDetail)} />
      ) : (
        <>
          <KpiStrip
            items={[
              { label: '待审核', value: `${pending.length} 单`, tone: pending.length ? 'warn' : 'default' },
              { label: '其中入驻开店', value: `${pending.filter((a) => a.type === '入驻开店').length} 单` },
              { label: '本月已通过', value: `${audits.filter((a) => a.state === 'approved').length} 单`, tone: 'good' },
              { label: '本月已驳回', value: `${audits.filter((a) => a.state === 'rejected').length} 单` },
            ]}
          />
          <OpsFilterPanel
            keyword={draft.keyword}
            keywordLabel="关键字"
            keywordPlaceholder="审核单号 / 店铺 / 主体 / 联系人"
            onKeyword={(v) => setDraft({ ...draft, keyword: v })}
            selects={[
              { label: '审核类型', value: draft.type, options: ['入驻开店', '资质变更', '店铺信息变更'], onChange: (v) => setDraft({ ...draft, type: v }) },
              { label: '主体类型', value: draft.ownerType, options: ['商家', '服务商'], onChange: (v) => setDraft({ ...draft, ownerType: v }) },
            ]}
            onSearch={() => setApplied(draft)}
            onReset={() => {
              setDraft(emptyAuditFilters)
              setApplied(emptyAuditFilters)
            }}
          />
          <div className="rounded-md border border-border bg-card">
            <StatusTabs
              order={auditStateOrder}
              meta={auditStateMeta}
              active={applied.state}
              countOf={(s) => base.filter((x) => !s || x.state === s).length}
              onSelect={(s) => {
                setDraft({ ...draft, state: s })
                setApplied({ ...applied, state: s })
              }}
              ariaLabel="审核状态"
            />
            <OrderTable columns={columns} rows={rows} minWidth="1300px" emptyText="没有符合条件的审核单" footer={<span>共 {rows.length} 单</span>} />
          </div>
        </>
      )}

      {review && (
        <ReviewDialog
          title={`店铺审核 · ${review.type}`}
          summary={
            <span className="flex flex-col gap-0.5">
              <span>{review.shopName}</span>
              <span className="text-xs text-muted-foreground">
                {review.owner} · {review.ownerType} · {review.id}
              </span>
            </span>
          }
          onClose={() => setReview(null)}
          onSubmit={(pass, opinion, files) => {
            reviewShop(review.id, pass, opinion, files)
            showToast(pass ? (review.type === '入驻开店' ? '审核通过，店铺已开通' : '审核通过，变更已生效') : files.length ? `已驳回，意见及 ${files.length} 个附件已通知申请方` : '已驳回，结果已通知申请方')
            setReview(null)
            setDetail(null)
          }}
        />
      )}
      <Toast message={toast} />
    </div>
  )
}

/** 审核单对应的店铺档案：优先取平台店铺库中的记录，入驻开店尚未建档时按申请信息组装 */
function shopOfAudit(a: ShopAudit): PlatformShop {
  const found = ops.shops().find((s) => s.id === a.shopId)
  if (found) return found
  return {
    id: a.shopId,
    name: a.shopName,
    owner: a.owner,
    ownerType: a.ownerType,
    unit: a.license.name,
    region: a.region,
    categories: a.categories,
    contact: a.contact,
    phone: a.phone,
    status: 'pending',
    goodsOn: 0,
    orders30d: 0,
    gmv30d: 0,
    rating: 0,
    createdAt: a.submittedAt,
    logs: [],
  }
}

function ShopAuditDetail({ audit: a, onClose, onReview }: { audit: ShopAudit; onClose: () => void; onReview: () => void }) {
  const shop = shopOfAudit(a)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onClose}>
          <ArrowLeft data-icon="inline-start" />
          返回审核列表
        </Button>
        <span className="font-mono text-sm font-medium">{a.id}</span>
        <Tag className="bg-muted text-foreground ring-border">{a.type}</Tag>
        <MetaTag meta={auditStateMeta[a.state]} />
        <span className="text-xs text-muted-foreground">提交时间 {a.submittedAt}</span>
        <div className="ml-auto flex items-center gap-2">
          {a.state === 'pending' && (
            <Button size="sm" className={PRIMARY_BTN} onClick={onReview}>
              去审核
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="营业执照">
          <Grid
            cols={2}
            rows={[
              ['统一社会信用代码', <span key="no" className="font-mono text-xs">{a.license.no}</span>],
              ['企业名称', a.license.name],
              ['法定代表人', a.license.legal],
              ['有效期至', a.license.expire],
              ['经营范围', a.license.scope],
              ['附件', a.files.length ? <FileTags key="f" files={a.files} /> : '—'],
            ]}
          />
        </Section>
        {a.changes ? (
          <Section title="变更内容">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr className="border-b border-border text-left">
                  <th className="py-1.5 font-medium">字段</th>
                  <th className="py-1.5 font-medium">变更前</th>
                  <th className="py-1.5 font-medium">变更后</th>
                </tr>
              </thead>
              <tbody>
                {a.changes.map(([k, from, to]) => (
                  <tr key={k} className="border-b border-border last:border-0">
                    <td className="py-2 text-muted-foreground">{k}</td>
                    <td className="py-2 line-through decoration-muted-foreground/60">{from}</td>
                    <td className="py-2 font-medium text-[#1890ff]">{to}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>
        ) : (
          <Section title="审核结论">
            {a.state === 'pending' ? (
              <p className="text-sm text-muted-foreground">待审核：请核对营业执照、经营范围与下方店铺档案后给出结论。</p>
            ) : (
              <Grid
                cols={2}
                rows={[
                  ['结论', <MetaTag key="s" meta={auditStateMeta[a.state]} />],
                  ['审核人 / 时间', `${a.reviewer} · ${a.reviewedAt}`],
                  ['审核意见', a.opinion || '—'],
                  ...(a.state === 'rejected' ? ([['意见附件', <FileTags key="f" files={a.opinionFiles} />]] as [string, React.ReactNode][]) : []),
                ]}
              />
            )}
          </Section>
        )}
      </div>
      {a.changes && a.state !== 'pending' && (
        <Section title="审核结论">
          <Grid
            rows={[
              ['结论', <MetaTag key="s" meta={auditStateMeta[a.state]} />],
              ['审核人 / 时间', `${a.reviewer} · ${a.reviewedAt}`],
              ['审核意见', a.opinion || '—'],
              ...(a.state === 'rejected' ? ([['意见附件', <FileTags key="f" files={a.opinionFiles} />]] as [string, React.ReactNode][]) : []),
            ]}
          />
        </Section>
      )}

      <div className="flex items-center gap-2 pt-2">
        <span className="h-3.5 w-1 rounded-full bg-[#1890ff]" aria-hidden />
        <h2 className="text-sm font-semibold">店铺档案</h2>
        <span className="text-xs text-muted-foreground">与店铺查询中的店铺详情一致</span>
      </div>
      <ShopProfile shop={shop} showLogs={false} />
    </div>
  )
}
