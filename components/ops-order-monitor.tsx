'use client'

import { useState } from 'react'
import { Store } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ActionLink, Modal, Tag } from '@/components/goods-list'
import { IdCell, KpiStrip, OrderTable, PartyCell, Stamp, StatusTabs, Timeline, Toast, type Column } from '@/components/orders-shared'
import { fmtMoney, rentDays, TODAY, daysBetween, type RentOrder, type SaleOrder } from '@/lib/orders-data'
import { feeStateMeta, monitorRows, ops, orderFlagMeta, useOpsVersion, type AnyOrder, type MonitorRow, type OrderFlag } from '@/lib/ops-data'
import { providerShopById } from '@/lib/provider-shop-store'
import { ExportButton, Grid, MetaTag, OpsFilterPanel, Section } from '@/components/ops-shared'
import { exportCsv } from '@/components/export-button'

const flagOrder: OrderFlag[] = ['overdue', 'stalled', 'dispute', 'highValue']

type Filters = { keyword: string; source: string; status: string; from: string; to: string; flag: OrderFlag | '' }
const empty: Filters = { keyword: '', source: '', status: '', from: '', to: '', flag: '' }

const kindTag = (k: 'rent' | 'sale') => <Tag className={k === 'rent' ? 'bg-sky-50 text-sky-700 ring-sky-200' : 'bg-orange-50 text-orange-700 ring-orange-200'}>{k === 'rent' ? '租赁' : '销售'}</Tag>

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
    <span className="flex min-w-0 flex-col text-xs">
      <span className="flex min-w-0 items-center gap-1" title={s.name}>
        <Store className="size-3 shrink-0 text-muted-foreground" aria-hidden />
        <span className="truncate">{s.name}</span>
      </span>
      <span className="truncate text-muted-foreground" title={s.owner}>
        {s.ownerType} · {s.owner}
      </span>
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

  const columns: Column<MonitorRow>[] = [
    { key: 'id', label: '订单号', width: '150px', render: (r) => <IdCell id={r.id} sub={r.order.goods.listingNo} /> },
    { key: 'goods', label: '商品', width: 'minmax(190px,1.4fr)', render: (r) => <PartyCell name={r.order.goods.name} sub={`${r.order.goods.spec} · ${r.order.quantity}${r.order.goods.unit}`} subTone="muted" /> },
    { key: 'shop', label: '来源店铺', width: 'minmax(190px,1.4fr)', render: (r) => <SourceShopCell order={r.order} /> },
    {
      key: 'party',
      label: '交易双方',
      width: 'minmax(210px,1.5fr)',
      render: (r) => (
        <span className="flex flex-col text-xs">
          <span className="truncate">卖/出租方：{r.collector}</span>
          <span className="truncate text-muted-foreground">买/承租方：{r.order.buyer}</span>
        </span>
      ),
    },
    { key: 'source', label: '来源', width: '90px', render: (r) => <span className="text-xs">{r.source}</span> },
    { key: 'amount', label: '成交金额', width: '120px', align: 'right', render: (r) => <span className="tabular-nums">{fmtMoney(r.amount)}</span> },
    {
      key: 'fee',
      label: '服务费',
      width: '130px',
      align: 'right',
      render: (r) => {
        const f = feeByOrder.get(r.id)
        if (!f) return <span className="text-xs text-muted-foreground">未生成</span>
        return (
          <span className="flex flex-col items-end tabular-nums">
            <span className={f.state === 'waived' ? 'text-muted-foreground line-through' : 'font-medium'}>{fmtMoney(f.finalFee ?? f.fee)}</span>
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
              {f.payerType}
              <MetaTag meta={feeStateMeta[f.state]} />
            </span>
          </span>
        )
      },
    },
    { key: 'status', label: '订单状态', width: '90px', render: (r) => <Tag className={r.statusCls}>{r.statusLabel}</Tag> },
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
        { label: '卖/出租方', value: (r) => r.collector },
        { label: '买/承租方', value: (r) => r.order.buyer },
        { label: '来源', value: (r) => r.source },
        { label: '成交金额', value: (r) => r.amount },
        { label: '服务费', value: (r) => { const f = feeByOrder.get(r.id); return f ? f.finalFee ?? f.fee : '' } },
        { label: '收费对象', value: (r) => feeByOrder.get(r.id)?.payerType },
        { label: '服务费状态', value: (r) => { const f = feeByOrder.get(r.id); return f ? feeStateMeta[f.state].label : '未生成' } },
        { label: '订单状态', value: (r) => r.statusLabel },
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
        <OrderTable columns={columns} rows={rows} minWidth="1560px" emptyText={`没有符合条件的${kindLabel}订单`} footer={<span>共 {rows.length} 笔{kindLabel}订单</span>} />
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

/** 本地打开的监控详情页：替换列表区域，带返回按钮 */
function MonitorDetail({ row: r, onClose, onNotify }: { row: MonitorRow; onClose: () => void; onNotify: (who: string) => void }) {
  const o = r.order
  const shop = sourceShopOf(o)
  const collectorLabel = o.provider ? '服务商' : '商家'
  const risky = r.flags.filter((f) => f !== 'highValue')
  const ro = r.kind === 'rent' ? (o as RentOrder) : null
  const so = r.kind === 'sale' ? (o as SaleOrder) : null
  const remain = ro && ro.status === 'renting' ? daysBetween(TODAY, ro.dueDate) : null

  return (
    <Modal
      title="订单监控详情"
      titleId="ops-order-monitor-detail"
      mode="page"
      backLabel="返回订单监控"
      onClose={onClose}
      footer={
        <>
          {r.flags.includes('overdue') && (
            <Button variant="outline" className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => onNotify('承租方')}>
              催办承租方归还
            </Button>
          )}
          {r.flags.includes('stalled') && (
            <Button variant="outline" onClick={() => onNotify(collectorLabel)}>
              催办{collectorLabel}处理
            </Button>
          )}
          {r.flags.includes('dispute') && (
            <Button variant="outline" onClick={() => onNotify('双方')}>
              平台介入售后
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>
            返回列表
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {kindTag(r.kind)}
          <span className="font-mono text-base font-medium">{o.id}</span>
          <Tag className={r.statusCls}>{r.statusLabel}</Tag>
          {r.flags.map((f) => (
            <MetaTag key={f} meta={orderFlagMeta[f]} />
          ))}
          <span className="ml-auto text-xs text-muted-foreground">
            最近更新 {o.updatedAt} · 已停留 {r.idleDays} 天
          </span>
        </div>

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

        <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
          <div className="flex flex-col gap-4">
            <Section title="订单信息">
              <Grid
                rows={[
                  ['订单类型', `${r.kind === 'rent' ? '租赁' : '销售'} · ${r.source}`],
                  ['商品', `${o.goods.name} · ${o.goods.spec}`],
                  ['数量', `${o.quantity} ${o.goods.unit}`],
                  ['成交金额', fmtMoney(r.amount)],
                  ['付款条件', o.payTerm],
                  ['下单时间', o.createdAt],
                  ['合同', o.contractNo ? [o.contractNo, o.contractState].filter(Boolean).join(' · ') : '—'],
                  ['发票', o.invoice],
                  ['大额订单', r.flags.includes('highValue') ? '是' : '否'],
                ]}
              />
            </Section>

            <Section title="来源店铺与交易方">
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
                  ['卖 / 出租方', o.seller],
                  ['买 / 承租方', o.buyer],
                  ['服务商', o.provider ?? '—（自营）'],
                ]}
              />
            </Section>

            {ro && (
              <Section title="租期">
                <Grid
                  rows={[
                    ['起租日', ro.startDate],
                    ['约定到期', ro.dueDate],
                    ['实际归还', ro.returnDate ?? '—'],
                    ['计费天数', `${rentDays(ro)} 天`],
                    [
                      '到期剩余',
                      remain === null ? '—' : remain < 0 ? <span className="font-medium text-red-600">已逾期 {-remain} 天</span> : remain <= 7 ? <span className="text-amber-700">{remain} 天（即将到期）</span> : `${remain} 天`,
                    ],
                    ['押金', fmtMoney(ro.deposit * ro.quantity)],
                  ]}
                />
              </Section>
            )}
            {so && (
              <Section title="交付">
                <Grid rows={[['收货地址', so.address], ['运费', fmtMoney(so.freight)], ['物流', so.logistics ?? '—']]} />
              </Section>
            )}
          </div>

          <Section title="流转记录">
            <div className="max-h-[560px] overflow-y-auto pr-1">
              <Timeline items={o.timeline} />
            </div>
          </Section>
        </div>
      </div>
    </Modal>
  )
}
