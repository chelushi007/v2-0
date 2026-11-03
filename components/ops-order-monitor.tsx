'use client'

import { useState } from 'react'
import { ActionLink, Tag } from '@/components/goods-list'
import { DetailModal, IdCell, KpiStrip, OrderTable, PartyCell, Stamp, StatusTabs, Toast, type Column, type DetailSection } from '@/components/orders-shared'
import { fmtMoney, rentDays, TODAY, daysBetween, type RentOrder, type SaleOrder } from '@/lib/orders-data'
import { monitorRows, orderFlagMeta, useOpsVersion, type MonitorRow, type OrderFlag } from '@/lib/ops-data'
import { MetaTag, OpsFilterPanel } from '@/components/ops-shared'

const flagOrder: OrderFlag[] = ['overdue', 'stalled', 'dispute', 'highValue']

type Filters = { keyword: string; kind: string; source: string; status: string; from: string; to: string; flag: OrderFlag | '' }
const empty: Filters = { keyword: '', kind: '', source: '', status: '', from: '', to: '', flag: '' }

const kindTag = (k: 'rent' | 'sale') => <Tag className={k === 'rent' ? 'bg-sky-50 text-sky-700 ring-sky-200' : 'bg-orange-50 text-orange-700 ring-orange-200'}>{k === 'rent' ? '租赁' : '销售'}</Tag>

export function OpsOrderMonitor() {
  useOpsVersion()
  const all = monitorRows()
  const [draft, setDraft] = useState(empty)
  const [applied, setApplied] = useState(empty)
  const [detail, setDetail] = useState<MonitorRow | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const statusOptions = Array.from(new Set(all.map((r) => r.statusLabel)))
  const matches = (r: MonitorRow, f: Filters) =>
    (!f.keyword || [r.id, r.order.shop, r.order.seller, r.order.buyer, r.order.provider ?? '', r.order.goods.name].some((x) => x.includes(f.keyword))) &&
    (!f.kind || (f.kind === '租赁' ? r.kind === 'rent' : r.kind === 'sale')) &&
    (!f.source || r.source === f.source) &&
    (!f.status || r.statusLabel === f.status) &&
    (!f.from || r.order.createdAt.slice(0, 10) >= f.from) &&
    (!f.to || r.order.createdAt.slice(0, 10) <= f.to)
  const base = all.filter((r) => matches(r, applied))
  const rows = base.filter((r) => !applied.flag || r.flags.includes(applied.flag))

  const columns: Column<MonitorRow>[] = [
    { key: 'id', label: '订单号', width: '150px', render: (r) => <IdCell id={r.id} sub={r.order.goods.listingNo} /> },
    { key: 'kind', label: '类型', width: '70px', render: (r) => kindTag(r.kind) },
    { key: 'goods', label: '商品', width: 'minmax(200px,1.5fr)', render: (r) => <PartyCell name={r.order.goods.name} sub={`${r.order.goods.spec} · ${r.order.quantity}${r.order.goods.unit}`} subTone="muted" /> },
    {
      key: 'party',
      label: '交易双方',
      width: 'minmax(220px,1.6fr)',
      render: (r) => (
        <span className="flex flex-col text-xs">
          <span className="truncate">卖/出租方：{r.collector}</span>
          <span className="truncate text-muted-foreground">买/承租方：{r.order.buyer}</span>
        </span>
      ),
    },
    { key: 'source', label: '来源', width: '90px', render: (r) => <span className="text-xs">{r.source}</span> },
    { key: 'amount', label: '成交金额', width: '120px', align: 'right', render: (r) => <span className="tabular-nums">{fmtMoney(r.amount)}</span> },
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
  return (
    <div className="flex flex-col gap-4">
      <KpiStrip
        items={[
          { label: '全平台订单', value: `${all.length} 笔` },
          { label: '进行中', value: `${all.filter((r) => !['done', 'cancelled'].includes(r.order.status)).length} 笔` },
          { label: '异常订单', value: `${abnormal.length} 笔`, tone: abnormal.length ? 'warn' : 'default' },
          { label: '异常涉及金额', value: fmtMoney(abnormal.reduce((s, r) => s + r.amount, 0)), tone: abnormal.length ? 'warn' : 'default' },
        ]}
      />
      <OpsFilterPanel
        keyword={draft.keyword}
        keywordLabel="订单"
        keywordPlaceholder="订单号 / 店铺 / 交易方 / 商品"
        onKeyword={(v) => setDraft({ ...draft, keyword: v })}
        selects={[
          { label: '订单类型', value: draft.kind, options: ['销售', '租赁'], onChange: (v) => setDraft({ ...draft, kind: v }) },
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
        <OrderTable columns={columns} rows={rows} minWidth="1400px" emptyText="没有符合条件的订单" footer={<span>共 {rows.length} 笔订单</span>} />
      </div>

      {detail && (
        <MonitorDetail
          row={detail}
          onClose={() => setDetail(null)}
          onNotify={(who) => {
            setToast(`已向${who}发送催办通知`)
            window.setTimeout(() => setToast(null), 2400)
            setDetail(null)
          }}
        />
      )}
      <Toast message={toast} />
    </div>
  )
}

function MonitorDetail({ row: r, onClose, onNotify }: { row: MonitorRow; onClose: () => void; onNotify: (who: string) => void }) {
  const o = r.order
  const base: DetailSection = {
    title: '订单信息',
    rows: [
      ['订单号', <span key="id" className="font-mono text-xs">{o.id}</span>],
      ['订单类型', `${r.kind === 'rent' ? '租赁' : '销售'} · ${r.source}`],
      ['店铺', o.shop],
      ['商品', `${o.goods.name} · ${o.goods.spec}`],
      ['数量', `${o.quantity} ${o.goods.unit}`],
      ['成交金额', fmtMoney(r.amount)],
      ['付款条件', o.payTerm],
      ['下单时间', o.createdAt],
      ['最近更新', `${o.updatedAt}（已停留 ${r.idleDays} 天）`],
    ],
  }
  const party: DetailSection = {
    title: '交易方',
    rows: [
      ['卖 / 出租方', o.seller],
      ['买 / 承租方', o.buyer],
      ['服务商', o.provider ?? '—（自营）'],
    ],
  }
  const sections: DetailSection[] = [base, party]
  if (r.kind === 'rent') {
    const ro = o as RentOrder
    sections.push({
      title: '租期',
      rows: [
        ['起租日', ro.startDate],
        ['约定到期', ro.dueDate],
        ['实际归还', ro.returnDate ?? '—'],
        ['计费天数', `${rentDays(ro)} 天`],
        ['到期剩余', ro.status === 'renting' ? `${daysBetween(TODAY, ro.dueDate)} 天` : '—'],
      ],
    })
  } else {
    const so = o as SaleOrder
    sections.push({ title: '交付', rows: [['收货地址', so.address], ['运费', fmtMoney(so.freight)], ['物流', so.logistics ?? '—']] })
  }
  if (r.flags.length) {
    sections.unshift({
      title: '预警说明',
      rows: r.flags.map((f) => [
        orderFlagMeta[f].label,
        f === 'overdue'
          ? `约定到期日 ${(o as RentOrder).dueDate} 已过 ${-daysBetween(TODAY, (o as RentOrder).dueDate)} 天仍未归还`
          : f === 'stalled'
            ? `订单在「${r.statusLabel}」状态停留 ${r.idleDays} 天，超过流转预警阈值`
            : f === 'dispute'
              ? '买方已发起售后，待双方协商或平台介入'
              : `成交金额 ${fmtMoney(r.amount)}，达到大额订单关注线`,
      ]),
    })
  }
  const collectorLabel = o.provider ? '服务商' : '商家'
  return (
    <DetailModal
      heading="订单监控详情"
      title={
        <span className="flex items-center gap-2">
          {kindTag(r.kind)}
          <span className="font-mono">{o.id}</span>
        </span>
      }
      status={
        <span className="flex flex-wrap gap-1">
          <Tag className={r.statusCls}>{r.statusLabel}</Tag>
          {r.flags.map((f) => (
            <MetaTag key={f} meta={orderFlagMeta[f]} />
          ))}
        </span>
      }
      sections={sections}
      timeline={o.timeline}
      onClose={onClose}
      actions={
        r.flags.some((f) => f !== 'highValue') ? (
          <>
            {r.flags.includes('overdue') && <ActionLink onClick={() => onNotify('承租方')}>催办承租方归还</ActionLink>}
            {r.flags.includes('stalled') && <ActionLink onClick={() => onNotify(collectorLabel)}>催办{collectorLabel}处理</ActionLink>}
            {r.flags.includes('dispute') && <ActionLink onClick={() => onNotify('双方')}>平台介入售后</ActionLink>}
          </>
        ) : undefined
      }
    />
  )
}
