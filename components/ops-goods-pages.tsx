'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ActionLink, Modal, PRIMARY_BTN, Tag } from '@/components/goods-list'
import { IdCell, KpiStrip, OrderTable, PartyCell, Stamp, StatusTabs, Toast, type Column } from '@/components/orders-shared'
import { fmtMoney } from '@/lib/orders-data'
import {
  auditStateMeta,
  auditStateOrder,
  forceOffGoods,
  goodsStateMeta,
  goodsStateOrder,
  ops,
  restoreGoods,
  reviewListing,
  useOpsVersion,
  type AuditState,
  type GoodsState,
  type ListingAudit,
  type PlatformGoods,
} from '@/lib/ops-data'
import { ExportButton, FileTags, Grid, LogList, MetaTag, OpsFilterPanel, ReviewDialog, RiskList, Section } from '@/components/ops-shared'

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
    { key: 'goods', label: '商品', width: 'minmax(220px,1.6fr)', render: (g) => <PartyCell name={g.name} sub={`${g.id} · ${g.spec}`} subTone="muted" /> },
    { key: 'biz', label: '业务', width: '70px', render: (g) => bizTag(g.biz) },
    { key: 'shop', label: '所属店铺', width: 'minmax(180px,1.2fr)', render: (g) => <PartyCell name={g.shopName} sub={g.ownerType} /> },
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
        <Modal
          title="商品档案"
          titleId="ops-goods-detail"
          mode="page"
          backLabel="返回商品列表"
          onClose={() => setDetail(null)}
          footer={
            <>
              {liveDetail.state === 'on' && (
                <Button variant="outline" className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => setOffDlg(liveDetail)}>
                  强制下架
                </Button>
              )}
              <Button variant="outline" onClick={() => setDetail(null)}>
                返回列表
              </Button>
            </>
          }
        >
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <span className="text-base font-medium">{liveDetail.name}</span>
              {bizTag(liveDetail.biz)}
              <MetaTag meta={goodsStateMeta[liveDetail.state]} />
            </div>
            <Grid
              rows={[
                ['商品编码', <span key="id" className="font-mono text-xs">{liveDetail.id}</span>],
                ['规格', liveDetail.spec],
                ['类目 / 单位', `${liveDetail.category} / ${liveDetail.unit}`],
                ['所属店铺', `${liveDetail.shopName}（${liveDetail.ownerType}）`],
                ['上架单号', <span key="l" className="font-mono text-xs">{liveDetail.listingNo}</span>],
                ['税率', liveDetail.taxRate],
                [liveDetail.biz === '出租' ? '日租金' : '售价', priceText(liveDetail)],
                ['库存 / 近 30 天成交', `${liveDetail.stock.toLocaleString()} / ${liveDetail.sold30d.toLocaleString()} ${liveDetail.unit}`],
                ['最近更新', liveDetail.updatedAt],
              ]}
            />
            <div className="flex flex-col gap-2 border-t border-border pt-4">
              <span className="text-xs font-medium text-muted-foreground">运营记录</span>
              <LogList items={liveDetail.logs} emptyText="尚无运营记录" />
            </div>
          </div>
        </Modal>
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
    { key: 'id', label: '上架单号', width: '130px', render: (a) => <IdCell id={a.id} sub={`${a.items.length} 条规格`} /> },
    { key: 'biz', label: '业务', width: '70px', render: (a) => bizTag(a.biz) },
    {
      key: 'goods',
      label: '商品',
      width: 'minmax(220px,1.6fr)',
      render: (a) => <PartyCell name={a.items[0].name} sub={a.items.length > 1 ? `${a.items[0].spec} 等 ${a.items.length} 个规格` : a.items[0].spec} subTone="muted" />,
    },
    { key: 'shop', label: '提交店铺', width: 'minmax(180px,1.2fr)', render: (a) => <PartyCell name={a.shopName} sub={a.submitter} /> },
    { key: 'owner', label: '所属主体', width: 'minmax(180px,1.2fr)', render: (a) => <span className="text-xs">{ownerOf(a.shopId)}</span> },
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
              { label: '含风险项', value: `${pending.filter((a) => a.risks.length).length} 单`, tone: 'warn' },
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
          defaultPass={review.risks.length === 0}
          summary={
            <span className="flex flex-col gap-1">
              <span>
                {review.id} · {review.shopName}
              </span>
              <span className="text-xs text-muted-foreground">
                {review.items.map((i) => `${i.name} ${i.spec}`).join('；')}
              </span>
              {review.risks.length > 0 && <span className="text-xs text-red-600">预检 {review.risks.length} 项风险，驳回时请在意见中说明</span>}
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
        <Section title="系统预检">
          <RiskList risks={a.risks} />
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
