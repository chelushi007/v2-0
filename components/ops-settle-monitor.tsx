'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { ActionLink, Modal, Tag } from '@/components/goods-list'
import { IdCell, KpiStrip, MoneyCell, OrderTable, PartyCell, Stamp, StatusTabs, Timeline, Toast, type Column } from '@/components/orders-shared'
import { fmtMoney, TODAY, rentStatusMeta, saleStatusMeta, type RentOrder } from '@/lib/orders-data'
import { billStateMeta, billStateOrder, billTypes, invoiceStageMeta, OPEN_STATES, useSettleVersion } from '@/lib/settle-data'
import { useOpsVersion } from '@/lib/ops-data'
import { billFlagMeta, billFlagOrder, billMonitorRows, billMonitorSummary, type BillFlag, type BillMonitorRow } from '@/lib/ops-monitor-data'
import { ExportButton, Grid, MetaTag, OpsFilterPanel, Section } from '@/components/ops-shared'
import { exportCsv } from '@/components/export-button'

type Filters = { keyword: string; type: string; collector: string; state: string; pending: string; from: string; to: string; flag: BillFlag | '' }
const empty: Filters = { keyword: '', type: '', collector: '', state: '', pending: '', from: '', to: '', flag: '' }

const kindTag = (k: 'rent' | 'sale') => (
  <Tag className={k === 'rent' ? 'bg-sky-50 text-sky-700 ring-sky-200' : 'bg-orange-50 text-orange-700 ring-orange-200'}>{k === 'rent' ? '租赁' : '销售'}</Tag>
)

const stateOptions = billStateOrder.map((s) => billStateMeta[s].label)

export function OpsSettleMonitor() {
  useOpsVersion()
  useSettleVersion()
  const all = billMonitorRows()
  const sum = billMonitorSummary(all)
  const [draft, setDraft] = useState(empty)
  const [applied, setApplied] = useState(empty)
  const [detail, setDetail] = useState<BillMonitorRow | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const matches = (r: BillMonitorRow, f: Filters) => {
    const b = r.bill
    return (
      (!f.keyword || [b.id, b.order.id, b.payer, b.payee, b.order.goods.name].some((x) => x.includes(f.keyword))) &&
      (!f.type || b.type === f.type) &&
      (!f.collector || r.collectorType === f.collector) &&
      (!f.state || billStateMeta[b.state].label === f.state) &&
      (!f.pending || r.pending === f.pending) &&
      (!f.from || b.createdAt.slice(0, 10) >= f.from) &&
      (!f.to || b.createdAt.slice(0, 10) <= f.to)
    )
  }
  const base = all.filter((r) => matches(r, { ...applied, flag: '' }))
  const rows = applied.flag ? base.filter((r) => r.flags.includes(applied.flag as BillFlag)) : base

  const notify = (who: string) => {
    setToast(`已向${who}发送催办通知`)
    window.setTimeout(() => setToast(null), 2400)
  }

  const columns: Column<BillMonitorRow>[] = [
    { key: 'id', label: '结算单号', width: '190px', render: (r) => <IdCell id={r.bill.id} sub={r.bill.type} /> },
    { key: 'kind', label: '订单类型', width: '90px', render: (r) => kindTag(r.orderKind) },
    { key: 'order', label: '关联订单', width: '160px', render: (r) => <IdCell id={r.bill.order.id} sub={r.bill.order.goods.name} /> },
    { key: 'payer', label: '付款方', width: '160px', render: (r) => <PartyCell name={r.bill.payer} sub="买/租方" /> },
    { key: 'payee', label: '收款方', width: '170px', render: (r) => <PartyCell name={r.bill.payee} sub={r.collectorType === '服务商' ? '服务商 · 代理' : '商家 · 自营'} /> },
    {
      key: 'amount',
      label: '金额 / 已到账',
      width: '150px',
      align: 'right',
      render: (r) => (
        <MoneyCell
          main={fmtMoney(r.bill.amount)}
          sub={r.bill.type === '押金' ? (r.bill.state === 'refunded' ? '已退还' : r.bill.state === 'holding' ? '占用中' : undefined) : `已到账 ${fmtMoney(r.bill.paid)}`}
          tone={r.remaining > 0 && OPEN_STATES.includes(r.bill.state) ? 'warn' : undefined}
        />
      ),
    },
    { key: 'state', label: '状态', width: '100px', render: (r) => <Tag className={billStateMeta[r.bill.state].cls}>{billStateMeta[r.bill.state].label}</Tag> },
    {
      key: 'due',
      label: '付款期限',
      width: '110px',
      render: (r) =>
        r.bill.due ? (
          <span className={r.flags.includes('overdue') ? 'text-xs font-medium text-red-600' : 'text-xs'}>
            {r.bill.due}
            {r.flags.includes('overdue') && <span className="block text-[11px]">逾期 {r.overdueDays} 天</span>}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    { key: 'pending', label: '待动作方', width: '90px', render: (r) => <span className={r.pending === '—' ? 'text-xs text-muted-foreground' : 'text-xs'}>{r.pending}</span> },
    {
      key: 'flags',
      label: '预警',
      width: '200px',
      render: (r) =>
        r.flags.length ? (
          <span className="flex flex-wrap gap-1">
            {r.flags.map((f) => (
              <MetaTag key={f} meta={billFlagMeta[f]} />
            ))}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    { key: 'idle', label: '停留', width: '70px', align: 'right', render: (r) => <span className={r.idleDays > 7 ? 'tabular-nums text-amber-700' : 'tabular-nums text-muted-foreground'}>{r.idleDays} 天</span> },
    { key: 'at', label: '最近更新', width: '110px', render: (r) => <Stamp value={r.bill.updatedAt} /> },
    { key: 'ops', label: '操作', width: '70px', render: (r) => <ActionLink onClick={() => setDetail(r)}>查看</ActionLink> },
  ]

  if (detail) {
    return (
      <>
        <SettleMonitorDetail row={detail} onClose={() => setDetail(null)} onNotify={notify} />
        <Toast message={toast} />
      </>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <KpiStrip
        items={[
          { label: '全平台结算单', value: `${sum.total} 张`, },
          { label: '未结清金额', value: `${fmtMoney(sum.openAmount)}（${sum.openCount} 张）` },
          { label: '逾期未付', value: `${fmtMoney(sum.overdueAmount)}（${sum.overdueCount} 张）`, tone: sum.overdueCount ? 'warn' : 'default' },
          { label: '对账争议', value: `${sum.disputedCount} 张 · ${fmtMoney(sum.disputedAmount)}`, tone: sum.disputedCount ? 'warn' : 'default' },
          { label: '押金占用', value: `${fmtMoney(sum.holdingAmount)}${sum.holdingStuck ? `（滞留 ${sum.holdingStuck}）` : ''}`, tone: sum.holdingStuck ? 'warn' : 'default' },
          { label: `本月已完成（${TODAY.slice(5, 7)} 月）`, value: fmtMoney(sum.settledMonthAmount), tone: 'good' },
        ]}
      />
      <OpsFilterPanel
        keyword={draft.keyword}
        keywordLabel="结算单"
        keywordPlaceholder="结算单号 / 订单号 / 付款方 / 收款方 / 商品"
        onKeyword={(v) => setDraft({ ...draft, keyword: v })}
        selects={[
          { label: '结算类型', value: draft.type, options: billTypes, onChange: (v) => setDraft({ ...draft, type: v }) },
          { label: '收款方类型', value: draft.collector, options: ['商家', '服务商'], onChange: (v) => setDraft({ ...draft, collector: v }) },
          { label: '结算状态', value: draft.state, options: stateOptions, onChange: (v) => setDraft({ ...draft, state: v }) },
          { label: '待动作方', value: draft.pending, options: ['付款方', '收款方'], onChange: (v) => setDraft({ ...draft, pending: v }) },
        ]}
        date={{ from: draft.from, to: draft.to }}
        onDate={(d) => setDraft({ ...draft, ...d })}
        dateLabel="出具时间"
        onSearch={() => setApplied(draft)}
        onReset={() => {
          setDraft(empty)
          setApplied(empty)
        }}
        action={
          <ExportButton
            count={rows.length}
            onExport={() =>
              exportCsv(
                '结算监控',
                [
                  { label: '结算单号', value: (r) => r.id },
                  { label: '类型', value: (r) => r.bill.type },
                  { label: '订单类型', value: (r) => (r.orderKind === 'rent' ? '租赁' : '销售') },
                  { label: '收款方', value: (r) => r.bill.payee },
                  { label: '收款方类型', value: (r) => r.collectorType },
                  { label: '付款方', value: (r) => r.bill.payer },
                  { label: '金额', value: (r) => r.bill.amount },
                  { label: '未结', value: (r) => r.remaining },
                  { label: '状态', value: (r) => billStateMeta[r.bill.state].label },
                  { label: '待处理方', value: (r) => r.pending },
                  { label: '预警', value: (r) => r.flags.map((f) => billFlagMeta[f].label).join(' / ') },
                  { label: '停留天数', value: (r) => r.idleDays },
                ],
                rows,
              )
            }
          />
        }
      />
      <div className="rounded-md border border-border bg-card">
        <StatusTabs
          order={billFlagOrder}
          meta={billFlagMeta}
          active={applied.flag}
          countOf={(s) => base.filter((x) => !s || x.flags.includes(s)).length}
          onSelect={(s) => {
            setDraft({ ...draft, flag: s })
            setApplied({ ...applied, flag: s })
          }}
          ariaLabel="预警类型"
          right={<span className="text-xs">按预警数量与更新时间排序 · 共 {sum.abnormal} 张异常</span>}
        />
        <OrderTable columns={columns} rows={rows} minWidth="1700px" emptyText="没有符合条件的结算单" footer={<span>共 {rows.length} 张结算单</span>} />
      </div>
      <Toast message={toast} />
    </div>
  )
}

function flagDetail(r: BillMonitorRow, f: BillFlag) {
  const b = r.bill
  switch (f) {
    case 'overdue':
      return `付款期限 ${b.due} 已过 ${r.overdueDays} 天，仍有 ${fmtMoney(r.remaining)} 未到账；请催办付款方「${b.payer}」`
    case 'disputed':
      return `付款方对对账单提出异议${b.note ? `：${b.note}` : ''}，收款方「${b.payee}」尚未重新出具或回复，已停留 ${r.idleDays} 天`
    case 'confirmLag':
      return b.state === 'toConfirm'
        ? `对账单已出具 ${r.idleDays} 天，付款方「${b.payer}」尚未确认`
        : `付款方已提交付款凭证 ${r.idleDays} 天，收款方「${b.payee}」尚未确认到账`
    case 'invoiceLag':
      return `结算单已完成 ${r.idleDays} 天，发票状态「${invoiceStageMeta[b.invoice.stage].label}」，收款方尚未开具`
    case 'depositHold':
      return `租赁物已归还，押金 ${fmtMoney(b.amount)} 仍由收款方占用超过 7 天，未退还也未扣除`
  }
}

function SettleMonitorDetail({ row: r, onClose, onNotify }: { row: BillMonitorRow; onClose: () => void; onNotify: (who: string) => void }) {
  const b = r.bill
  const o = b.order
  const ro = o.kind === 'rent' ? (o as RentOrder) : null
  const meta = billStateMeta[b.state]

  return (
    <Modal
      title="结算监控详情"
      titleId="ops-settle-monitor-detail"
      mode="page"
      backLabel="返回结算监控"
      onClose={onClose}
      footer={
        <>
          {(r.flags.includes('overdue') || r.pending === '付款方') && (
            <Button variant="outline" className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => onNotify(`付款方 ${b.payer}`)}>
              催办付款方
            </Button>
          )}
          {(r.flags.includes('confirmLag') || r.flags.includes('invoiceLag') || r.flags.includes('depositHold')) && r.pending !== '付款方' && (
            <Button variant="outline" onClick={() => onNotify(`收款方 ${b.payee}`)}>
              催办收款方
            </Button>
          )}
          {r.flags.includes('disputed') && (
            <Button variant="outline" onClick={() => onNotify('双方')}>
              平台介入对账争议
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
          <Tag className="bg-muted text-foreground ring-border">{b.type}</Tag>
          <span className="font-mono text-base font-medium">{b.id}</span>
          <Tag className={meta.cls}>{meta.label}</Tag>
          {r.flags.map((f) => (
            <MetaTag key={f} meta={billFlagMeta[f]} />
          ))}
          <span className="ml-auto text-xs text-muted-foreground">
            最近更新 {b.updatedAt} · 已停留 {r.idleDays} 天
          </span>
        </div>

        {r.flags.length > 0 && (
          <div className="flex flex-col gap-2 rounded-md border border-red-200 bg-red-50/60 px-4 py-3">
            <span className="text-xs font-medium text-red-700">预警说明</span>
            <ul className="flex flex-col gap-1.5 text-sm text-red-800">
              {r.flags.map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <MetaTag meta={billFlagMeta[f]} />
                  <span className="leading-relaxed">{flagDetail(r, f)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
          <div className="flex flex-col gap-4">
            <Section title="结算信息">
              <Grid
                rows={[
                  ['结算金额', fmtMoney(b.amount)],
                  ['已到账', b.type === '押金' ? (b.state === 'refunded' ? '已退还' : fmtMoney(b.paid)) : fmtMoney(b.paid)],
                  ['未结清', <span key="rem" className={r.remaining > 0 && OPEN_STATES.includes(b.state) ? 'font-medium text-red-600' : ''}>{fmtMoney(r.remaining)}</span>],
                  ['结算周期', b.period ?? '—'],
                  ['付款期限', b.due ?? '—'],
                  ['出具时间', b.createdAt],
                  ['待动作方', r.pending],
                  ['发票', invoiceStageMeta[b.invoice.stage].label + (b.invoice.no ? ` · ${b.invoice.no}` : '')],
                  ['备注', b.note ?? '—'],
                ]}
              />
            </Section>

            <Section title="付款方与收款方">
              <Grid
                rows={[
                  ['付款方', `${b.payer} · 买/租方`],
                  ['收款方', `${b.payee} · ${r.collectorType === '服务商' ? '服务商（代理收款）' : '商家（自营）'}`],
                  ['委托商家', o.provider ? o.seller : '—（自营）'],
                ]}
              />
            </Section>

            <Section title="关联订单">
              <Grid
                rows={[
                  ['订单', <span key="o" className="flex items-center gap-1.5">{kindTag(r.orderKind)}<span className="font-mono">{o.id}</span></span>],
                  ['商品', `${o.goods.name} · ${o.goods.spec}`],
                  ['数量', `${o.quantity} ${o.goods.unit}`],
                  ['付款条件', o.payTerm],
                  ['订单状态', (o.kind === 'rent' ? rentStatusMeta[o.status].label : saleStatusMeta[o.status].label) + (o.closed ? '（已结束）' : '')],
                  ['合同', o.contractNo ? [o.contractNo, o.contractState].filter(Boolean).join(' · ') : '—'],
                  ...(ro ? ([['租期', `${ro.startDate} ~ ${ro.dueDate}`], ['实际归还', ro.returnDate ?? '—'], ['押金合计', fmtMoney(ro.deposit * ro.quantity)]] as [string, React.ReactNode][]) : []),
                ]}
              />
            </Section>

            <Section title={`支付记录（${b.payments.length}）`}>
              {b.payments.length === 0 ? (
                <p className="px-1 py-2 text-sm text-muted-foreground">暂无支付记录</p>
              ) : (
                <ul className="flex flex-col divide-y divide-border text-sm">
                  {b.payments.map((p) => (
                    <li key={p.no} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                      <span className="font-mono text-xs text-muted-foreground">{p.no}</span>
                      <span className="font-medium tabular-nums">{fmtMoney(p.amount)}</span>
                      <span className="text-xs text-muted-foreground">{p.method}</span>
                      <span className="text-xs text-muted-foreground">{p.at}</span>
                      {p.ref && <span className="font-mono text-xs text-muted-foreground">{p.ref}</span>}
                      <Tag className={p.state === '已到账' ? 'ml-auto bg-emerald-50 text-emerald-700 ring-emerald-200' : 'ml-auto bg-amber-50 text-amber-700 ring-amber-200'}>{p.state}</Tag>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </div>

          <Section title="流转记录">
            <div className="max-h-[560px] overflow-y-auto pr-1">
              <Timeline items={b.events.length ? b.events : o.timeline} />
            </div>
          </Section>
        </div>
      </div>
    </Modal>
  )
}
