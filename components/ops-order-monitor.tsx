'use client'

import { useState } from 'react'
import { Store } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ActionLink, Tag } from '@/components/goods-list'
import { IdCell, KpiStrip, OrderTable, Stamp, StatusTabs, Toast, type Column } from '@/components/orders-shared'
import { SaleDetailPage } from '@/components/sale-order-detail'
import { RentDetailPage } from '@/components/rent-order-detail'
import { fmtMoney, TODAY, daysBetween, type OrderRole, type RentOrder, type SaleOrder } from '@/lib/orders-data'
import { feeStateMeta, monitorRows, ops, orderFlagMeta, useOpsVersion, type AnyOrder, type MonitorRow, type OrderFlag } from '@/lib/ops-data'
import { providerShopById } from '@/lib/provider-shop-store'
import { ExportButton, Grid, MetaTag, OpsFilterPanel, Section } from '@/components/ops-shared'
import { exportCsv } from '@/components/export-button'

const flagOrder: OrderFlag[] = ['overdue', 'stalled', 'dispute', 'highValue']

type Filters = { keyword: string; source: string; status: string; from: string; to: string; flag: OrderFlag | '' }
const empty: Filters = { keyword: '', source: '', status: '', from: '', to: '', flag: '' }

/** 来源店铺：自营订单来自商家店铺，服务商代理订单来自服务商的受理店铺 */
function sourceShopOf(o: AnyOrder) {
  if (o.provider) {
    const shop = providerShopById(o.providerShopId)
    return { name: shop?.name ?? `${o.provider}（未关联店铺）`, owner: o.provider, ownerType: '服务商' as const, region: shop ? `${shop.region.province} ${shop.region.city}` : undefined }
  }
  return { name: o.shop, owner: o.seller, ownerType: '商家' as const, region: undefined }
}

function SourceShopCell({ order }: { order: AnyOrder }) {
  const s = sourceShopOf(order)
  return (
    <span className="flex min-w-0 items-center gap-1 text-xs" title={s.name}>
      <Store className="size-3 shrink-0 text-muted-foreground" aria-hidden />
      <span className="truncate">{s.name}</span>
    </span>
  )
}

export function OpsOrderMonitor({ kind }: { kind: 'sale' | 'rent' }) {
  useOpsVersion()
  const all = monitorRows().filter((r) => r.kind === kind)
  const feeByOrder = new Map(ops.fees().map((f) => [f.orderId, f]))
  const kindLabel = kind === 'rent' ? '租赁' : '销售'
  const [draft, setDraft] = useState(empty)
  const [applied, setApplied] = useState(empty)
  const [detail, setDetail] = useState<MonitorRow | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const statusOptions = Array.from(new Set(all.map((r) => r.statusLabel)))
  const matches = (r: MonitorRow, f: Filters) =>
    (!f.keyword || [r.id, r.order.shop, sourceShopOf(r.order).name, r.order.seller, r.order.buyer, r.order.provider ?? '', r.order.goods.name].some((x) => x.includes(f.keyword))) &&
    (!f.source || r.source === f.source) &&
    (!f.status || r.statusLabel === f.status) &&
    (!f.from || r.order.createdAt.slice(0, 10) >= f.from) &&
    (!f.to || r.order.createdAt.slice(0, 10) <= f.to)
  const base = all.filter((r) => matches(r, applied))
  const rows = base.filter((r) => !applied.flag || r.flags.includes(applied.flag))

  const sellerLabel = kind === 'rent' ? '出租方' : '卖方'
  const buyerLabel = kind === 'rent' ? '承租方' : '买方'
  const columns: Column<MonitorRow>[] = [
    { key: 'id', label: '订单号', width: '150px', render: (r) => <IdCell id={r.id} /> },
    { key: 'goods', label: '商品', width: 'minmax(160px,1.2fr)', render: (r) => <span className="truncate text-sm" title={r.order.goods.name}>{r.order.goods.name}</span> },
    { key: 'shop', label: '来源店铺', width: 'minmax(180px,1.3fr)', render: (r) => <SourceShopCell order={r.order} /> },
    { key: 'seller', label: sellerLabel, width: 'minmax(160px,1.2fr)', render: (r) => <span className="truncate text-xs" title={r.collector}>{r.collector}</span> },
    { key: 'buyer', label: buyerLabel, width: 'minmax(160px,1.2fr)', render: (r) => <span className="truncate text-xs" title={r.order.buyer}>{r.order.buyer}</span> },
    { key: 'source', label: '来源', width: '90px', render: (r) => <span className="text-xs">{r.source}</span> },
    { key: 'amount', label: '成交金额', width: '120px', align: 'right', render: (r) => <span className="tabular-nums">{fmtMoney(r.amount)}</span> },
    {
      key: 'fee',
      label: '服务费',
      width: '110px',
      align: 'right',
      render: (r) => {
        const f = feeByOrder.get(r.id)
        if (!f) return <span className="text-xs text-muted-foreground">未生成</span>
        return <span className={f.state === 'waived' ? 'tabular-nums text-muted-foreground line-through' : 'tabular-nums font-medium'}>{fmtMoney(f.finalFee ?? f.fee)}</span>
      },
    },
    {
      key: 'status',
      label: '订单状态',
      width: '200px',
      render: (r) => (
        <div className="flex flex-col items-start gap-1">
          <Tag className={r.statusCls}>{r.statusLabel}</Tag>
          {r.progress && <span className="text-[11px] leading-4 text-muted-foreground">{r.progress}</span>}
        </div>
      ),
    },
    {
      key: 'flags',
      label: '预警',
      width: 'minmax(140px,1fr)',
      render: (r) =>
        r.flags.length ? (
          <span className="flex flex-wrap gap-1">
            {r.flags.map((f) => (
              <MetaTag key={f} meta={orderFlagMeta[f]} />
            ))}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">正常</span>
        ),
    },
    { key: 'idle', label: '停留', width: '70px', align: 'right', render: (r) => <span className={r.idleDays > 7 ? 'tabular-nums text-amber-700' : 'tabular-nums text-muted-foreground'}>{r.idleDays} 天</span> },
    { key: 'at', label: '最近更新', width: '110px', render: (r) => <Stamp value={r.order.updatedAt} /> },
    { key: 'ops', label: '操作', width: '70px', render: (r) => <ActionLink onClick={() => setDetail(r)}>查看</ActionLink> },
  ]

  const abnormal = all.filter((r) => r.flags.some((f) => f !== 'highValue'))
  const overdue = all.filter((r) => r.flags.includes('overdue'))
  const fees = all.map((r) => feeByOrder.get(r.id)).filter((f): f is NonNullable<typeof f> => !!f)
  const feeTotal = fees.filter((f) => f.state !== 'waived').reduce((s, f) => s + (f.finalFee ?? f.fee), 0)
  const feeToConfirm = fees.filter((f) => f.state === 'toConfirm').length
  const exportRows = () =>
    exportCsv(
      `${kindLabel}订单监控`,
      [
        { label: '订单号', value: (r) => r.id },
        { label: '商品', value: (r) => r.order.goods.name },
        { label: '规格', value: (r) => r.order.goods.spec },
        { label: '数量', value: (r) => `${r.order.quantity}${r.order.goods.unit}` },
        { label: '来源店铺', value: (r) => sourceShopOf(r.order).name },
        { label: sellerLabel, value: (r) => r.collector },
        { label: buyerLabel, value: (r) => r.order.buyer },
        { label: '来源', value: (r) => r.source },
        { label: '成交金额', value: (r) => r.amount },
        { label: '服务费', value: (r) => { const f = feeByOrder.get(r.id); return f ? f.finalFee ?? f.fee : '' } },
        { label: '收费对象', value: (r) => feeByOrder.get(r.id)?.payerType },
        { label: '服务费状态', value: (r) => { const f = feeByOrder.get(r.id); return f ? feeStateMeta[f.state].label : '未生成' } },
        { label: '订单状态', value: (r) => r.statusLabel },
        { label: '执行进度', value: (r) => r.progress || '—' },
        { label: '预警', value: (r) => r.flags.map((f) => orderFlagMeta[f].label).join(' / ') },
        { label: '停留天数', value: (r) => r.idleDays },
        { label: '最近更新', value: (r) => r.order.updatedAt },
      ],
      rows,
    )

  if (detail) {
    return (
      <>
        <MonitorDetail
          row={detail}
          onClose={() => setDetail(null)}
          onNotify={(who) => {
            setToast(`已向${who}发送催办通知`)
            window.setTimeout(() => setToast(null), 2400)
          }}
        />
        <Toast message={toast} />
      </>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <KpiStrip
        items={[
          { label: `${kindLabel}订单`, value: `${all.length} 笔` },
          { label: '进行中', value: `${all.filter((r) => !['done', 'cancelled'].includes(r.order.status)).length} 笔` },
          { label: '异常订单', value: kind === 'rent' ? `${abnormal.length} 笔（逾期 ${overdue.length}）` : `${abnormal.length} 笔`, tone: abnormal.length ? 'warn' : 'default' },
          { label: '应收服务费', value: `${fmtMoney(feeTotal)}${feeToConfirm ? ` · 待确认 ${feeToConfirm} 单` : ''}`, tone: feeToConfirm ? 'warn' : 'good' },
        ]}
      />
      <OpsFilterPanel
        keyword={draft.keyword}
        keywordLabel="订单"
        keywordPlaceholder="订单号 / 来源店铺 / 交易方 / 商品"
        onKeyword={(v) => setDraft({ ...draft, keyword: v })}
        selects={[
          { label: '订单来源', value: draft.source, options: ['自营', '服务商代理'], onChange: (v) => setDraft({ ...draft, source: v }) },
          { label: '订单状态', value: draft.status, options: statusOptions, onChange: (v) => setDraft({ ...draft, status: v }) },
        ]}
        date={{ from: draft.from, to: draft.to }}
        onDate={(d) => setDraft({ ...draft, ...d })}
        dateLabel="下单时间"
        onSearch={() => setApplied(draft)}
        onReset={() => {
          setDraft(empty)
          setApplied(empty)
        }}
        action={
          <ExportButton
            count={rows.length}
            onExport={() => {
              exportRows()
              setToast(`已导出 ${rows.length} 笔${kindLabel}订单`)
              window.setTimeout(() => setToast(null), 2400)
            }}
          />
        }
      />
      <div className="rounded-md border border-border bg-card">
        <StatusTabs
          order={flagOrder}
          meta={orderFlagMeta}
          active={applied.flag}
          countOf={(s) => base.filter((x) => !s || x.flags.includes(s)).length}
          onSelect={(s) => {
            setDraft({ ...draft, flag: s })
            setApplied({ ...applied, flag: s })
          }}
          ariaLabel="预警类型"
          right={<span className="text-xs">按预警数量与更新时间排序</span>}
        />
        <OrderTable columns={columns} rows={rows} minWidth="1600px" emptyText={`没有符合条件的${kindLabel}订单`} footer={<span>共 {rows.length} 笔{kindLabel}订单</span>} />
      </div>
      <Toast message={toast} />
    </div>
  )
}

function flagDetail(r: MonitorRow, f: OrderFlag) {
  const o = r.order
  if (f === 'overdue') {
    const ro = o as RentOrder
    return `约定到期日 ${ro.dueDate} 已过 ${-daysBetween(TODAY, ro.dueDate)} 天，承租方未发起归还也未续租；逾期期间按合同继续计租，押金 ${fmtMoney(ro.deposit * ro.quantity)} 暂不退还`
  }
  if (f === 'stalled') return `订单在「${r.statusLabel}」状态停留 ${r.idleDays} 天，超过流转预警阈值`
  if (f === 'dispute') return '买方已发起售后，待双方协商或平台介入'
  return `成交金额 ${fmtMoney(r.amount)}，达到大额订单关注线`
}

/** 监控详情：复用用户工作台的订单详情页（只读），页头挂运营催办操作，页头下方展示预警与来源店铺 / 服务费 */
function MonitorDetail({ row: r, onClose, onNotify }: { row: MonitorRow; onClose: () => void; onNotify: (who: string) => void }) {
  const o = r.order
  const shop = sourceShopOf(o)
  const collectorLabel = o.provider ? '服务商' : '商家'
  const risky = r.flags.filter((f) => f !== 'highValue')
  const fee = ops.fees().find((f) => f.orderId === r.id)
  const role: OrderRole = o.provider ? 'provider' : 'seller'

  const actions = (
    <span className="flex items-center gap-2">
      {r.flags.includes('overdue') && (
        <Button size="sm" variant="outline" className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => onNotify('承租方')}>
          催办承租方归还
        </Button>
      )}
      {r.flags.includes('stalled') && (
        <Button size="sm" variant="outline" onClick={() => onNotify(collectorLabel)}>
          催办{collectorLabel}处理
        </Button>
      )}
      {r.flags.includes('dispute') && (
        <Button size="sm" variant="outline" onClick={() => onNotify('双方')}>
          平台介入售后
        </Button>
      )}
    </span>
  )

  const banner = (
    <div className="flex flex-col gap-4">
      {risky.length > 0 && (
        <div className="flex flex-col gap-2 rounded-md border border-red-200 bg-red-50/60 px-4 py-3">
          <span className="text-xs font-medium text-red-700">预警说明</span>
          <ul className="flex flex-col gap-1.5 text-sm text-red-800">
            {risky.map((f) => (
              <li key={f} className="flex items-start gap-2">
                <MetaTag meta={orderFlagMeta[f]} />
                <span className="leading-relaxed">{flagDetail(r, f)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="来源店铺与监控">
          <Grid
            rows={[
              [
                '来源店铺',
                <span key="shop" className="flex items-center gap-1">
                  <Store className="size-3.5 text-muted-foreground" aria-hidden />
                  {shop.name}
                </span>,
              ],
              ['店铺归属', `${shop.ownerType} · ${shop.owner}`],
              ['店铺所在地', shop.region ?? '—'],
              ['订单来源', r.source],
              ['监控状态', <span key="st" className="flex flex-wrap items-center gap-1"><Tag className={r.statusCls}>{r.statusLabel}</Tag><span className="text-xs text-muted-foreground">已停留 {r.idleDays} 天</span></span>],
              ['预警', r.flags.length ? <span key="fl" className="flex flex-wrap gap-1">{r.flags.map((f) => <MetaTag key={f} meta={orderFlagMeta[f]} />)}</span> : '正常'],
            ]}
          />
        </Section>
        <Section title="平台服务费">
          {fee ? (
            <Grid
              rows={[
                ['服务费', <span key="fee" className={fee.state === 'waived' ? 'text-muted-foreground line-through' : 'font-medium'}>{fmtMoney(fee.finalFee ?? fee.fee)}</span>],
                ['收费对象', fee.payerType],
                ['状态', <MetaTag key="s" meta={feeStateMeta[fee.state]} />],
                ['成交金额', fmtMoney(r.amount)],
              ]}
            />
          ) : (
            <p className="text-sm text-muted-foreground">订单尚未成交，未生成平台服务费。</p>
          )}
        </Section>
      </div>
    </div>
  )

  if (r.kind === 'rent') {
    return <RentDetailPage order={o as RentOrder} role={role} onBack={onClose} onChange={() => {}} readOnly actions={actions} banner={banner} />
  }
  return <SaleDetailPage order={o as SaleOrder} role={role} onBack={onClose} onChange={() => {}} readOnly actions={actions} banner={banner} />
}
