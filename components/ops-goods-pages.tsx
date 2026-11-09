'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ImageIcon, Lock } from 'lucide-react'
import { ActionLink, DescItem, DetailHeader, DetailSection, Modal, PRIMARY_BTN, StatCard, Tag } from '@/components/goods-list'
import { IdCell, KpiStrip, OrderTable, Stamp, StatusTabs, Toast, type Column } from '@/components/orders-shared'
import { RichTextView } from '@/components/rich-text-editor'
import { fmtMoney } from '@/lib/orders-data'
import {
  auditStateMeta,
  auditStateOrder,
  forceOffGoods,
  goodsListings,
  goodsStateMeta,
  goodsStateOrder,
  ops,
  restoreGoods,
  reviewListing,
  useOpsVersion,
  type AuditState,
  type GoodsEntrustState,
  type GoodsState,
  type ListingAudit,
  type PlatformGoods,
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

const bizTag = (biz: '出售' | '出租') => (
  <Tag className={biz === '出租' ? 'bg-sky-50 text-sky-700 ring-sky-200' : 'bg-orange-50 text-orange-700 ring-orange-200'}>{biz}</Tag>
)

function priceText(g: { biz: '出售' | '出租'; price: number; unit: string }) {
  return g.biz === '出租' ? `${fmtMoney(g.price)} / ${g.unit} · 日` : `${fmtMoney(g.price)} / ${g.unit}`
}

function deviation(price: number, market: number) {
  if (!market) return 0
  return Math.round(((price - market) / market) * 100)
}

/** 商品所属主体 = 其所属店铺的开店主体（企业 / 服务商名称） */
function ownerOf(shopId: string) {
  return ops.shops().find((s) => s.id === shopId)?.owner ?? '—'
}

/* ================= 商品查询 ================= */

type GoodsFilters = { keyword: string; biz: string; ownerType: string; category: string; state: GoodsState | '' }
const emptyGoodsFilters: GoodsFilters = { keyword: '', biz: '', ownerType: '', category: '', state: '' }

export function OpsGoodsQuery() {
  useOpsVersion()
  const goods = ops.goods()
  const [draft, setDraft] = useState(emptyGoodsFilters)
  const [applied, setApplied] = useState(emptyGoodsFilters)
  const [detail, setDetail] = useState<PlatformGoods | null>(null)
  const [offDlg, setOffDlg] = useState<PlatformGoods | null>(null)
  const [toast, showToast] = useToast()

  const matches = (g: PlatformGoods, f: GoodsFilters) =>
    (!f.keyword || [g.id, g.name, g.spec, g.shopName, ownerOf(g.shopId), g.listingNo].some((x) => x.includes(f.keyword))) &&
    (!f.biz || g.biz === f.biz) &&
    (!f.ownerType || g.ownerType === f.ownerType) &&
    (!f.category || g.category === f.category)
  const base = goods.filter((g) => matches(g, applied))
  const rows = base.filter((g) => !applied.state || g.state === applied.state)

  const columns: Column<PlatformGoods>[] = [
    { key: 'goods', label: '商品', width: 'minmax(160px,1.3fr)', render: (g) => <span className="truncate text-sm" title={g.name}>{g.name}</span> },
    {
      key: 'biz',
      label: '业务',
      width: '110px',
      render: (g) => {
        const kinds = Array.from(new Set(goodsListings(g).map((l) => l.biz)))
        return (
          <span className="flex flex-wrap gap-1">
            {kinds.map((b) => <span key={b}>{bizTag(b)}</span>)}
            {g.entrusts?.some((e) => e.state !== '已撤回' && e.state !== '已退回') && <Tag className="bg-violet-50 text-violet-700 ring-violet-200">委托</Tag>}
          </span>
        )
      },
    },
    { key: 'shop', label: '所属店铺', width: 'minmax(180px,1.2fr)', render: (g) => <span className="flex min-w-0 flex-col"><span className="truncate text-sm" title={g.shopName}>{g.shopName}</span><span className="text-[11px] text-muted-foreground">{g.ownerType}</span></span> },
    { key: 'owner', label: '所属主体', width: 'minmax(180px,1.2fr)', render: (g) => <span className="text-xs">{ownerOf(g.shopId)}</span> },
    { key: 'cat', label: '类目', width: '90px', render: (g) => <span className="text-xs">{g.category}</span> },
    { key: 'listing', label: '上架单号', width: '120px', render: (g) => <span className="font-mono text-xs text-muted-foreground">{g.listingNo}</span> },
    { key: 'stock', label: '库存', width: '90px', align: 'right', render: (g) => <span className="tabular-nums">{g.stock.toLocaleString()} {g.unit}</span> },
    { key: 'sold', label: '近 30 天成交', width: '100px', align: 'right', render: (g) => <span className="tabular-nums">{g.sold30d.toLocaleString()} {g.unit}</span> },
    { key: 'state', label: '状态', width: '90px', render: (g) => <MetaTag meta={goodsStateMeta[g.state]} /> },
    { key: 'at', label: '更新时间', width: '110px', render: (g) => <Stamp value={g.updatedAt} /> },
    {
      key: 'ops',
      label: '操作',
      width: '130px',
      render: (g) => (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <ActionLink onClick={() => setDetail(g)}>查看</ActionLink>
          {g.state === 'on' && <ActionLink tone="danger" onClick={() => setOffDlg(g)}>强制下架</ActionLink>}
          {g.state === 'forced' && (
            <ActionLink
              onClick={() => {
                restoreGoods(g.id)
                showToast('商品已恢复上架')
              }}
            >
              恢复上架
            </ActionLink>
          )}
        </div>
      ),
    },
  ]

  const liveDetail = detail ? (goods.find((g) => g.id === detail.id) ?? detail) : null

  return (
    <div className="flex flex-col gap-4">
      {!liveDetail && (
        <>
          <KpiStrip
            items={[
              { label: '商品总数', value: `${goods.length} 个` },
              { label: '已上架', value: `${goods.filter((g) => g.state === 'on').length} 个`, tone: 'good' },
              { label: '审核中', value: `${goods.filter((g) => g.state === 'reviewing').length} 个` },
              { label: '已强制下架', value: `${goods.filter((g) => g.state === 'forced').length} 个`, tone: goods.some((g) => g.state === 'forced') ? 'warn' : 'default' },
            ]}
          />
          <OpsFilterPanel
            keyword={draft.keyword}
            keywordLabel="商品"
            keywordPlaceholder="商品编码 / 名称 / 规格 / 店铺 / 主体 / 上架单号"
            onKeyword={(v) => setDraft({ ...draft, keyword: v })}
            selects={[
              { label: '业务类型', value: draft.biz, options: ['出售', '出租'], onChange: (v) => setDraft({ ...draft, biz: v }) },
              { label: '主体类型', value: draft.ownerType, options: ['商家', '服务商'], onChange: (v) => setDraft({ ...draft, ownerType: v }) },
              { label: '类目', value: draft.category, options: Array.from(new Set(goods.map((g) => g.category))), onChange: (v) => setDraft({ ...draft, category: v }) },
            ]}
            onSearch={() => setApplied(draft)}
            onReset={() => {
              setDraft(emptyGoodsFilters)
              setApplied(emptyGoodsFilters)
            }}
            action={<ExportButton count={rows.length} onExport={() => showToast(`已导出 ${rows.length} 个商品（Excel）`)} />}
          />
          <div className="rounded-md border border-border bg-card">
            <StatusTabs
              order={goodsStateOrder}
              meta={goodsStateMeta}
              active={applied.state}
              countOf={(s) => base.filter((x) => !s || x.state === s).length}
              onSelect={(s) => {
                setDraft({ ...draft, state: s })
                setApplied({ ...applied, state: s })
              }}
              ariaLabel="商品状态"
            />
            <OrderTable columns={columns} rows={rows} minWidth="1400px" emptyText="没有符合条件的商品" footer={<span>共 {rows.length} 个商品</span>} />
          </div>
        </>
      )}

      {liveDetail && (
        <OpsGoodsDetail
          goods={liveDetail}
          onBack={() => setDetail(null)}
          onForceOff={() => setOffDlg(liveDetail)}
          onRestore={() => {
            restoreGoods(liveDetail.id)
            showToast('商品已恢复上架')
          }}
        />
      )}
      {offDlg && (
        <ForceOffDialog
          goods={offDlg}
          onClose={() => setOffDlg(null)}
          onSubmit={(reason) => {
            forceOffGoods(offDlg.id, reason)
            showToast('商品已强制下架，已通知店铺')
            setOffDlg(null)
            setDetail(null)
          }}
        />
      )}
      <Toast message={toast} />
    </div>
  )
}

const entrustStateCls: Record<GoodsEntrustState, string> = {
  待受理: 'bg-amber-50 text-amber-700 ring-amber-200',
  已受理: 'bg-sky-50 text-sky-700 ring-sky-200',
  已上架: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  已撤回: 'bg-muted text-muted-foreground ring-border',
  已退回: 'bg-muted text-muted-foreground ring-border',
}

const specColumns = '150px minmax(160px,1.4fr) 110px 110px 110px 110px 110px 120px'
const listingColumns = '130px 70px 150px 120px 100px 150px'
const entrustColumns = '130px minmax(160px,1.3fr) minmax(160px,1.3fr) 110px minmax(140px,1fr) 90px 150px'

/** 运营端商品详情：布局与区块与商家端「商品管理 › 商品详情」一致；运营仅可查看与强制下架 / 恢复，不可编辑、上架、委托 */
function OpsGoodsDetail({ goods: g, onBack, onForceOff, onRestore }: { goods: PlatformGoods; onBack: () => void; onForceOff: () => void; onRestore: () => void }) {
  const listings = goodsListings(g)
  const onListings = listings.filter((l) => l.state === 'on')
  const locked = onListings.reduce((s, l) => s + l.qty, 0)
  const entrusts = g.entrusts ?? []
  const activeEntrusts = entrusts.filter((e) => e.state !== '已撤回' && e.state !== '已退回')
  const entrusted = activeEntrusts.reduce((s, e) => s + e.qty, 0)
  const saleListings = listings.filter((l) => l.biz === '出售')
  const rentListings = listings.filter((l) => l.biz === '出租')
  const images = g.images ?? []
  const meta = goodsStateMeta[g.state]

  return (
    <div className="flex flex-col gap-4">
      <DetailHeader
        title={g.name}
        onBack={onBack}
        tags={
          <>
            <MetaTag meta={meta} />
            {Array.from(new Set(listings.map((l) => l.biz))).map((b) => (
              <span key={b}>{bizTag(b)}</span>
            ))}
            {activeEntrusts.length > 0 && <Tag className="bg-violet-50 text-violet-700 ring-violet-200">委托运营</Tag>}
          </>
        }
        subtitle={
          <span className="flex flex-wrap gap-x-3 gap-y-1">
            <span className="font-mono">{g.id}</span>
            <span>{g.shopName}</span>
            <span>
              {g.category}
              {g.subCategory ? ` / ${g.subCategory}` : ''}
            </span>
            <span>计量单位：{g.unit}</span>
          </span>
        }
        actions={
          <>
            <span className="flex h-8 items-center gap-1.5 rounded border border-dashed border-border px-3 text-xs text-muted-foreground">
              <Lock className="size-3.5" aria-hidden />
              运营查看：编辑 / 上架 / 委托由{g.ownerType}在其工作台操作
            </span>
            {g.state === 'on' && (
              <Button variant="outline" size="sm" className="text-red-600 hover:text-red-600" onClick={onForceOff}>
                强制下架
              </Button>
            )}
            {g.state === 'forced' && (
              <Button size="sm" className={PRIMARY_BTN} onClick={onRestore}>
                恢复上架
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="总库存" value={g.stock} unit={g.unit} hint={`上架占用 ${locked.toLocaleString()} · 委托中 ${entrusted.toLocaleString()} · 可上架 ${Math.max(g.stock - locked - entrusted, 0).toLocaleString()} ${g.unit}`} />
        <StatCard label="上架单" value={listings.length} unit="张" hint={`出售 ${saleListings.length} 张 · 出租 ${rentListings.length} 张 · 上架中 ${onListings.length} 张`} />
        <StatCard label="近 30 天成交" value={g.sold30d} unit={g.unit} hint={`市场参考 ${priceText({ biz: g.biz, price: g.marketPrice, unit: g.unit })}`} />
        <StatCard
          label="委托运营"
          value={activeEntrusts.length ? entrusted : '无'}
          unit={activeEntrusts.length ? g.unit : undefined}
          hint={activeEntrusts.length ? `${activeEntrusts.length} 张委托单 · ${new Set(activeEntrusts.map((e) => e.provider)).size} 家服务商 · 已上架 ${activeEntrusts.filter((e) => e.state === '已上架').length} 张` : '全部由本店自营'}
        />
      </div>

      <DetailSection title="基本信息">
        <div className="flex flex-col gap-4 lg:flex-row">
          <div className="flex shrink-0 gap-2">
            {images.length > 0 ? (
              images.map((src) => <img key={src} src={src} alt={`${g.name} 商品图`} className="size-28 rounded border border-border object-cover" />)
            ) : (
              <div className="flex size-28 flex-col items-center justify-center gap-1 rounded border border-dashed border-border text-[11px] text-muted-foreground">
                <ImageIcon className="size-5" aria-hidden />
                暂无图片
              </div>
            )}
          </div>
          <div className="grid flex-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <div className="sm:col-span-2 xl:col-span-3">
              <DescItem label="商品名称">{g.name}</DescItem>
            </div>
            <DescItem label="所属店铺">
              {g.shopName}
              <span className="ml-1 text-xs text-muted-foreground">（{g.ownerType}）</span>
            </DescItem>
            <DescItem label="品类">
              {g.category}
              {g.subCategory ? ` / ${g.subCategory}` : ''}
            </DescItem>
            <DescItem label="计量单位">{g.unit}</DescItem>
            <div className="sm:col-span-2 xl:col-span-3">
              <DescItem label="商品所在地">{g.location ?? '—'}</DescItem>
            </div>
            <DescItem label="税率">{g.taxRate}</DescItem>
            <DescItem label="创建时间">
              <span className="font-mono text-xs">{g.createdAt ?? '—'}</span>
            </DescItem>
            <DescItem label="最近更新">
              <span className="font-mono text-xs">{g.updatedAt}</span>
            </DescItem>
          </div>
        </div>
      </DetailSection>

      <DetailSection title="商品明细" extra={`1 个规格 · 总库存 ${g.stock.toLocaleString()} ${g.unit}；下架按规格操作`} flush>
        <div className="overflow-x-auto">
          <div className="grid items-center gap-3 border-b border-border bg-muted/40 px-4 py-2 text-xs font-medium text-muted-foreground" style={{ gridTemplateColumns: specColumns }}>
            <span>规格编码</span>
            <span>规格型号</span>
            <span>总库存</span>
            <span>上架占用</span>
            <span>委托中</span>
            <span>可上架</span>
            <span>状态</span>
            <span>操作</span>
          </div>
          <div className="grid items-center gap-3 px-4 py-2.5 text-sm" style={{ gridTemplateColumns: specColumns }}>
            <span className="font-mono text-xs text-muted-foreground">{g.id}</span>
            <span className="truncate font-medium" title={g.spec}>
              {g.spec}
            </span>
            <span className="tabular-nums">
              {g.stock.toLocaleString()} {g.unit}
            </span>
            <span className="tabular-nums">
              {locked.toLocaleString()} {g.unit}
            </span>
            <span className="tabular-nums">
              {entrusted.toLocaleString()} {g.unit}
            </span>
            <span className="tabular-nums">
              {Math.max(g.stock - locked - entrusted, 0).toLocaleString()} {g.unit}
            </span>
            <span>
              <MetaTag meta={meta} />
            </span>
            <span className="flex items-center gap-3">
              {g.state === 'on' ? (
                <ActionLink tone="danger" onClick={onForceOff}>
                  强制下架
                </ActionLink>
              ) : g.state === 'forced' ? (
                <ActionLink onClick={onRestore}>恢复上架</ActionLink>
              ) : (
                <span className="text-xs text-muted-foreground">—</span>
              )}
            </span>
          </div>
        </div>
      </DetailSection>

      <DetailSection title="商品详情" extra="图文详情由店铺维护，运营仅可查看">
        <RichTextView html={g.description} empty="暂无详情描述" />
      </DetailSection>

      <DetailSection title="上架记录" extra="每次上架生成一张上架单；同一商品可同时存在出售与出租上架单" flush>
        <div className="overflow-x-auto">
          <div className="grid items-center gap-3 border-b border-border bg-muted/40 px-4 py-2 text-xs font-medium text-muted-foreground" style={{ gridTemplateColumns: listingColumns }}>
            <span>上架单号</span>
            <span>业务</span>
            <span>售价 / 日租金</span>
            <span>上架数量</span>
            <span>状态</span>
            <span>上架时间</span>
          </div>
          {listings.map((l) => (
            <div key={l.no} className="grid items-center gap-3 border-b border-border px-4 py-2.5 text-sm last:border-0" style={{ gridTemplateColumns: listingColumns }}>
              <span className="font-mono text-xs">{l.no}</span>
              <span>{bizTag(l.biz)}</span>
              <span className="tabular-nums">{priceText({ biz: l.biz, price: l.price, unit: g.unit })}</span>
              <span className="tabular-nums">
                {l.qty.toLocaleString()} {g.unit}
              </span>
              <span>
                <MetaTag meta={goodsStateMeta[l.state]} />
              </span>
              <span className="font-mono text-xs text-muted-foreground">{l.at}</span>
            </div>
          ))}
        </div>
      </DetailSection>

      <DetailSection title="委托记录" extra="商家将商品委托给服务商，由服务商在其受理店铺以加价或原价收服务费方式代为上架" flush>
        {entrusts.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">该商品未委托服务商运营</p>
        ) : (
          <div className="overflow-x-auto">
            <div className="grid items-center gap-3 border-b border-border bg-muted/40 px-4 py-2 text-xs font-medium text-muted-foreground" style={{ gridTemplateColumns: entrustColumns }}>
              <span>委托单号</span>
              <span>服务商</span>
              <span>受理店铺</span>
              <span>委托数量</span>
              <span>上架方式</span>
              <span>状态</span>
              <span>委托时间</span>
            </div>
            {entrusts.map((e) => (
              <div key={e.id} className="grid items-center gap-3 border-b border-border px-4 py-2.5 text-sm last:border-0" style={{ gridTemplateColumns: entrustColumns }}>
                <span className="font-mono text-xs">{e.id}</span>
                <span className="truncate" title={e.provider}>
                  {e.provider}
                </span>
                <span className="truncate text-muted-foreground" title={e.providerShop}>
                  {e.providerShop}
                </span>
                <span className="tabular-nums">
                  {e.qty.toLocaleString()} {g.unit}
                </span>
                <span className="text-xs">{e.mode}</span>
                <span>
                  <Tag className={entrustStateCls[e.state]}>{e.state}</Tag>
                </span>
                <span className="font-mono text-xs text-muted-foreground">{e.at}</span>
              </div>
            ))}
          </div>
        )}
      </DetailSection>

      <DetailSection title="运营记录" extra="平台运营对该商品的处理记录">
        <LogList items={g.logs} emptyText="尚无运营记录" />
      </DetailSection>
    </div>
  )
}

function ForceOffDialog({ goods, onClose, onSubmit }: { goods: PlatformGoods; onClose: () => void; onSubmit: (reason: string) => void }) {
  const reasons = ['价格严重偏离市场参考价', '商品描述含违禁词 / 虚假宣传', '资质不符或超经营范围', '多次售后投诉', '其他']
  const [reason, setReason] = useState(reasons[0])
  const [note, setNote] = useState('')
  return (
    <Modal
      title="强制下架"
      titleId="ops-force-off"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            取消
          </Button>
          <Button className="bg-red-600 hover:bg-red-600/90" disabled={reason === '其他' && !note.trim()} onClick={() => onSubmit(note.trim() ? `${reason}：${note.trim()}` : reason)}>
            确认下架
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 text-sm">
        <p className="rounded-md bg-muted/40 px-4 py-3">
          {goods.name} · {goods.spec}
          <span className="ml-2 text-xs text-muted-foreground">{goods.shopName}</span>
        </p>
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5">下架原因</legend>
          {reasons.map((r) => (
            <label key={r} className="flex items-center gap-2">
              <input type="radio" name="off-reason" checked={reason === r} onChange={() => setReason(r)} className="accent-[#1890ff]" />
              {r}
            </label>
          ))}
        </fieldset>
        <label className="flex flex-col gap-1.5">
          <span>补充说明{reason === '其他' && <span className="ml-1 text-red-600">*</span>}</span>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className="rounded border border-border bg-background px-3 py-2 text-sm focus:border-[#1890ff] focus:outline-none" />
        </label>
        <p className="text-xs text-muted-foreground">下架后商品立即从门户隐藏，进行中订单不受影响；店铺修改后需重新提交上架审核。</p>
      </div>
    </Modal>
  )
}

/* ================= 上架审核 ================= */

type ListingFilters = { keyword: string; biz: string; submitter: string; state: AuditState | '' }
const emptyListingFilters: ListingFilters = { keyword: '', biz: '', submitter: '', state: 'pending' }

export function OpsListingAudit() {
  useOpsVersion()
  const audits = ops.listingAudits()
  const [draft, setDraft] = useState(emptyListingFilters)
  const [applied, setApplied] = useState(emptyListingFilters)
  const [detail, setDetail] = useState<ListingAudit | null>(null)
  const [review, setReview] = useState<ListingAudit | null>(null)
  const [toast, showToast] = useToast()

  const matches = (a: ListingAudit, f: ListingFilters) =>
    (!f.keyword || [a.id, a.shopName, ...a.items.map((i) => i.name)].some((x) => x.includes(f.keyword))) && (!f.biz || a.biz === f.biz) && (!f.submitter || a.submitter === f.submitter)
  const base = audits.filter((a) => matches(a, applied))
  const rows = base.filter((a) => !applied.state || a.state === applied.state)

  const columns: Column<ListingAudit>[] = [
    { key: 'id', label: '上架单号', width: '130px', render: (a) => <IdCell id={a.id} /> },
    { key: 'biz', label: '业务', width: '70px', render: (a) => bizTag(a.biz) },
    {
      key: 'goods',
      label: '商品',
      width: 'minmax(160px,1.3fr)',
      render: (a) => {
        const names = Array.from(new Set(a.items.map((i) => i.name)))
        return <span className="truncate text-sm" title={names.join('、')}>{names.join('、')}</span>
      },
    },
    { key: 'shop', label: '提交店铺', width: 'minmax(180px,1.3fr)', render: (a) => <span className="truncate text-sm" title={a.shopName}>{a.shopName}</span> },
    { key: 'owner', label: '所属主体', width: 'minmax(170px,1.2fr)', render: (a) => <span className="truncate text-xs" title={ownerOf(a.shopId)}>{ownerOf(a.shopId)}</span> },
    { key: 'ownerType', label: '主体类型', width: '90px', render: (a) => <Tag className={a.submitter === '服务商' ? 'bg-violet-50 text-violet-700 ring-violet-200' : 'bg-sky-50 text-sky-700 ring-sky-200'}>{a.submitter}</Tag> },
    {
      key: 'price',
      label: '售价 / 日租金',
      width: '150px',
      align: 'right',
      render: (a) => {
        const it = a.items[0]
        return (
          <span className="flex flex-col items-end tabular-nums">
            <span>{priceText({ biz: a.biz, price: it.price, unit: it.unit })}</span>
            {a.items.length > 1 && <span className="text-xs text-muted-foreground">起 · {a.items.length} 个规格</span>}
          </span>
        )
      },
    },
    { key: 'qty', label: '上架数量', width: '110px', align: 'right', render: (a) => <span className="tabular-nums">{a.items.reduce((n, i) => n + i.qty, 0).toLocaleString()} {a.items[0].unit}</span> },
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
        <ListingAuditDetail audit={liveDetail} onClose={() => setDetail(null)} onReview={() => setReview(liveDetail)} />
      ) : (
        <>
          <KpiStrip
            items={[
              { label: '待审核上架单', value: `${pending.length} 单`, tone: pending.length ? 'warn' : 'default' },
              { label: '服务商提交', value: `${pending.filter((a) => a.submitter === '服务商').length} 单` },
              { label: '已通过', value: `${audits.filter((a) => a.state === 'approved').length} 单`, tone: 'good' },
              { label: '已驳回', value: `${audits.filter((a) => a.state === 'rejected').length} 单` },
            ]}
          />
          <OpsFilterPanel
            keyword={draft.keyword}
            keywordLabel="关键字"
            keywordPlaceholder="上架单号 / 商品名称 / 店铺"
            onKeyword={(v) => setDraft({ ...draft, keyword: v })}
            selects={[
              { label: '业务类型', value: draft.biz, options: ['出售', '出租'], onChange: (v) => setDraft({ ...draft, biz: v }) },
              { label: '提交方', value: draft.submitter, options: ['商家', '服务商'], onChange: (v) => setDraft({ ...draft, submitter: v }) },
            ]}
            onSearch={() => setApplied(draft)}
            onReset={() => {
              setDraft(emptyListingFilters)
              setApplied(emptyListingFilters)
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
            <OrderTable columns={columns} rows={rows} minWidth="1320px" emptyText="没有符合条件的上架单" footer={<span>共 {rows.length} 单</span>} />
          </div>
        </>
      )}

      {review && (
        <ReviewDialog
          title="上架审核"
          summary={
            <span className="flex flex-col gap-1">
              <span>
                {review.id} · {review.shopName}
              </span>
              <span className="text-xs text-muted-foreground">
                {review.items.map((i) => `${i.name} ${i.spec}`).join('；')}
              </span>
            </span>
          }
          onClose={() => setReview(null)}
          onSubmit={(pass, opinion, files) => {
            reviewListing(review.id, pass, opinion, files)
            showToast(pass ? '审核通过，商品已上架' : files.length ? `已驳回，意见及 ${files.length} 个附件已发送店铺` : '已驳回，店铺可修改后重新提交')
            setReview(null)
            setDetail(null)
          }}
        />
      )}
      <Toast message={toast} />
    </div>
  )
}

function ListingAuditDetail({ audit: a, onClose, onReview }: { audit: ListingAudit; onClose: () => void; onReview: () => void }) {
  return (
    <Modal
      title="上架单详情"
      titleId="ops-listing-detail"
      mode="page"
      backLabel="返回审核列表"
      onClose={onClose}
      footer={
        <>
          {a.state === 'pending' && (
            <Button className={PRIMARY_BTN} onClick={onReview}>
              去审核
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>
            返回列表
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-3">
          <span className="font-mono text-base font-medium">{a.id}</span>
          {bizTag(a.biz)}
          <MetaTag meta={auditStateMeta[a.state]} />
        </div>
        <Section title="上架信息">
          <Grid
            rows={[
              ['提交店铺', `${a.shopName}（${a.submitter}）`],
              ['提交时间', a.submittedAt],
              ['税率', a.taxRate],
              ...(a.biz === '出售'
                ? ([['起订量', a.minOrder ? `${a.minOrder} ${a.items[0].unit}` : '不限']] as [string, React.ReactNode][])
                : ([
                    ['最短租期', a.rentMinDays ? `${a.rentMinDays} 天` : '不限'],
                    ['押金', a.deposit ? `${fmtMoney(a.deposit)} / ${a.items[0].unit}` : '无'],
                  ] as [string, React.ReactNode][])),
              ['商品描述', a.description],
            ]}
          />
        </Section>
        <Section title="规格与价格">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr className="border-b border-border text-left">
                <th className="py-1.5 font-medium">商品</th>
                <th className="py-1.5 font-medium">规格</th>
                <th className="py-1.5 text-right font-medium">{a.biz === '出租' ? '日租金' : '售价'}</th>
                <th className="py-1.5 text-right font-medium">市场参考</th>
                <th className="py-1.5 text-right font-medium">偏离</th>
                <th className="py-1.5 text-right font-medium">数量</th>
              </tr>
            </thead>
            <tbody>
              {a.items.map((it) => {
                const d = deviation(it.price, it.marketPrice)
                return (
                  <tr key={it.goodsId} className="border-b border-border last:border-0">
                    <td className="py-2">
                      <span className="flex flex-col">
                        <span>{it.name}</span>
                        <span className="font-mono text-[11px] text-muted-foreground">{it.goodsId}</span>
                      </span>
                    </td>
                    <td className="py-2 text-muted-foreground">{it.spec}</td>
                    <td className="py-2 text-right tabular-nums">{fmtMoney(it.price)}</td>
                    <td className="py-2 text-right tabular-nums text-muted-foreground">{fmtMoney(it.marketPrice)}</td>
                    <td className={cn('py-2 text-right tabular-nums', Math.abs(d) > 30 ? 'font-medium text-red-600' : '')}>
                      {d > 0 ? '+' : ''}
                      {d}%
                    </td>
                    <td className="py-2 text-right tabular-nums">
                      {it.qty.toLocaleString()} {it.unit}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Section>
        {a.state !== 'pending' && (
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
      </div>
    </Modal>
  )
}
