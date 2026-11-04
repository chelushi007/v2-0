'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { ActionLink, Modal, PRIMARY_BTN, Tag } from '@/components/goods-list'
import { IdCell, KpiStrip, OrderTable, PartyCell, Stamp, StatusTabs, Toast, type Column } from '@/components/orders-shared'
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
import { ExportButton, FileTags, Grid, LogList, MetaTag, OpsFilterPanel, ReviewDialog, RiskList, Section } from '@/components/ops-shared'

function useToast() {
  const [msg, setMsg] = useState<string | null>(null)
  const show = (m: string) => {
    setMsg(m)
    window.setTimeout(() => setMsg(null), 2400)
  }
  return [msg, show] as const
}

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
    { key: 'id', label: '店铺', width: 'minmax(220px,1.6fr)', render: (s) => <PartyCell name={s.name} sub={s.id} subTone="muted" /> },
    { key: 'owner', label: '所属主体', width: 'minmax(180px,1.4fr)', render: (s) => <PartyCell name={s.owner} sub={`${s.ownerType} · ${s.unit}`} /> },
    { key: 'region', label: '所在地', width: '140px', render: (s) => <span className="text-xs">{s.region}</span> },
    { key: 'cat', label: '经营类目', width: 'minmax(140px,1fr)', render: (s) => <span className="text-xs text-muted-foreground">{s.categories.join(' / ')}</span> },
    { key: 'goods', label: '在架商品', width: '80px', align: 'right', render: (s) => <span className="tabular-nums">{s.goodsOn}</span> },
    { key: 'gmv', label: '近 30 天成交', width: '130px', align: 'right', render: (s) => <span className="flex flex-col items-end tabular-nums"><span>{fmtMoney(s.gmv30d)}</span><span className="text-xs text-muted-foreground">{s.orders30d} 单</span></span> },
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
        <ShopDetail shop={liveDetail} onClose={() => setDetail(null)} onChangeStatus={(next) => setStatusDlg({ shop: liveDetail, next })} />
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
            <OrderTable columns={columns} rows={rows} minWidth="1240px" emptyText="没有符合条件的店铺" footer={<span>共 {rows.length} 家店铺</span>} />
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

function ShopDetail({ shop: s, onClose, onChangeStatus }: { shop: PlatformShop; onClose: () => void; onChangeStatus: (next: ShopStatus) => void }) {
  return (
    <Modal
      title="店铺档案"
      titleId="ops-shop-detail"
      mode="page"
      backLabel="返回店铺列表"
      onClose={onClose}
      footer={
        <>
          {s.status === 'open' && (
            <Button variant="outline" className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => onChangeStatus('frozen')}>
              冻结店铺
            </Button>
          )}
          {s.status === 'frozen' && (
            <Button className={PRIMARY_BTN} onClick={() => onChangeStatus('open')}>
              恢复营业
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>
            返回列表
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <span className="text-base font-medium">{s.name}</span>
          <MetaTag meta={shopStatusMeta[s.status]} />
          <span className="font-mono text-xs text-muted-foreground">{s.id}</span>
        </div>
        <Grid
          rows={[
            ['所属主体', `${s.owner}（${s.ownerType}）`],
            ['所属单位', s.unit],
            ['所在地', s.region],
            ['联系人', `${s.contact} · ${s.phone}`],
            ['经营类目', s.categories.join(' / ')],
            ['开通时间', s.openedAt ?? '未开通'],
            ['在架商品', `${s.goodsOn} 个`],
            ['近 30 天成交', `${fmtMoney(s.gmv30d)} · ${s.orders30d} 单`],
            ['店铺评分', s.rating ? `${s.rating.toFixed(1)} / 5.0` : '—'],
          ]}
        />
        <div className="flex flex-col gap-2 border-t border-border pt-4">
          <span className="text-xs font-medium text-muted-foreground">运营记录</span>
          <LogList items={s.logs} emptyText="尚无运营记录" />
        </div>
      </div>
    </Modal>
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
    { key: 'id', label: '审核单号', width: '150px', render: (a) => <IdCell id={a.id} sub={a.type} /> },
    { key: 'shop', label: '店铺', width: 'minmax(220px,1.6fr)', render: (a) => <PartyCell name={a.shopName} sub={a.shopId} subTone="muted" /> },
    { key: 'owner', label: '申请主体', width: 'minmax(180px,1.4fr)', render: (a) => <PartyCell name={a.owner} sub={`${a.ownerType} · ${a.contact} ${a.phone}`} /> },
    { key: 'region', label: '所在地', width: '130px', render: (a) => <span className="text-xs">{a.region}</span> },
    {
      key: 'risk',
      label: '预检',
      width: 'minmax(160px,1fr)',
      render: (a) => (a.risk ? <span className="text-xs text-red-600">{a.risk}</span> : <span className="text-xs text-emerald-700">无风险项</span>),
    },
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
            <OrderTable columns={columns} rows={rows} minWidth="1200px" emptyText="没有符合条件的审核单" footer={<span>共 {rows.length} 单</span>} />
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
              {review.risk && <span className="text-xs text-red-600">预检：{review.risk}</span>}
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

function ShopAuditDetail({ audit: a, onClose, onReview }: { audit: ShopAudit; onClose: () => void; onReview: () => void }) {
  return (
    <Modal
      title={`审核单 · ${a.type}`}
      titleId="ops-shop-audit-detail"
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
          <span className="text-base font-medium">{a.shopName}</span>
          <MetaTag meta={auditStateMeta[a.state]} />
          <span className="font-mono text-xs text-muted-foreground">{a.id}</span>
        </div>
        <Section title="申请信息">
          <Grid
            rows={[
              ['申请主体', `${a.owner}（${a.ownerType}）`],
              ['联系人', `${a.contact} · ${a.phone}`],
              ['所在地', a.region],
              ['经营类目', a.categories.join(' / ')],
              ['提交时间', a.submittedAt],
              ['店铺编号', a.shopId],
            ]}
          />
        </Section>
        <Section title="营业执照">
          <Grid
            rows={[
              ['统一社会信用代码', <span key="no" className="font-mono text-xs">{a.license.no}</span>],
              ['企业名称', a.license.name],
              ['法定代表人', a.license.legal],
              ['有效期至', a.license.expire],
              ['经营范围', a.license.scope],
              ['附件', a.files.length ? a.files.map((f) => <Tag key={f} className="mr-1 bg-muted text-foreground ring-border">{f}</Tag>) : '—'],
            ]}
          />
        </Section>
        {a.changes && (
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
        )}
        <Section title="系统预检">
          <RiskList risks={a.risk ? [a.risk] : []} />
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
