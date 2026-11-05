'use client'

import { useState } from 'react'
import { FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ActionLink, Modal, Tag } from '@/components/goods-list'
import { IdCell, KpiStrip, OrderTable, PartyCell, Stamp, StatusTabs, Timeline, Toast, type Column } from '@/components/orders-shared'
import { fmtMoney, TODAY, rentStatusMeta, saleStatusMeta, type RentOrder, type SaleOrder } from '@/lib/orders-data'
import { contractKinds, contractStateMeta, contractStateOrder, useContractVersion } from '@/lib/contract-data'
import { useOpsVersion } from '@/lib/ops-data'
import { contractFlagMeta, contractFlagOrder, contractMonitorRows, contractMonitorSummary, type ContractFlag, type ContractMonitorRow } from '@/lib/ops-monitor-data'
import { ExportButton, Grid, MetaTag, OpsFilterPanel, Section } from '@/components/ops-shared'
import { exportCsv } from '@/components/export-button'

type Filters = { keyword: string; kind: string; signMode: string; issuer: string; state: string; from: string; to: string; flag: ContractFlag | '' }
const empty: Filters = { keyword: '', kind: '', signMode: '', issuer: '', state: '', from: '', to: '', flag: '' }

const stateOptions = contractStateOrder.map((s) => contractStateMeta[s].label)

const kindTag = (k: 'rent' | 'sale') => (
  <Tag className={k === 'rent' ? 'bg-sky-50 text-sky-700 ring-sky-200' : 'bg-orange-50 text-orange-700 ring-orange-200'}>{k === 'rent' ? '租赁' : '销售'}</Tag>
)

function orderStatusLabel(o: RentOrder | SaleOrder) {
  return o.kind === 'rent' ? rentStatusMeta[o.status].label : saleStatusMeta[o.status].label
}

export function OpsContractMonitor() {
  useOpsVersion()
  useContractVersion()
  const all = contractMonitorRows()
  const sum = contractMonitorSummary(all)
  const [draft, setDraft] = useState(empty)
  const [applied, setApplied] = useState(empty)
  const [detail, setDetail] = useState<ContractMonitorRow | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const matches = (r: ContractMonitorRow, f: Filters) => {
    const c = r.contract
    return (
      (!f.keyword || [c.id, c.order.id, c.partyA, c.partyB, c.agent ?? '', c.order.goods.name].some((x) => x.includes(f.keyword))) &&
      (!f.kind || c.kind === f.kind) &&
      (!f.signMode || c.signMode === f.signMode) &&
      (!f.issuer || r.issuerType === f.issuer) &&
      (!f.state || contractStateMeta[c.state].label === f.state) &&
      (!f.from || (c.signedAt ?? c.createdAt).slice(0, 10) >= f.from) &&
      (!f.to || (c.signedAt ?? c.createdAt).slice(0, 10) <= f.to)
    )
  }
  const base = all.filter((r) => matches(r, { ...applied, flag: '' }))
  const rows = applied.flag ? base.filter((r) => r.flags.includes(applied.flag as ContractFlag)) : base

  const notify = (who: string) => {
    setToast(`已向${who}发送提醒`)
    window.setTimeout(() => setToast(null), 2400)
  }

  const columns: Column<ContractMonitorRow>[] = [
    { key: 'id', label: '合同编号', width: '190px', render: (r) => <IdCell id={r.contract.id} sub={`${r.contract.kind} · ${r.contract.signMode}签署`} /> },
    { key: 'kind', label: '订单类型', width: '90px', render: (r) => kindTag(r.orderKind) },
    { key: 'order', label: '关联订单', width: '160px', render: (r) => <IdCell id={r.contract.order.id} sub={orderStatusLabel(r.contract.order)} /> },
    { key: 'partyA', label: '甲方（买/租方）', width: '160px', render: (r) => <PartyCell name={r.contract.partyA} /> },
    {
      key: 'partyB',
      label: '乙方 / 代理',
      width: '190px',
      render: (r) => <PartyCell name={r.contract.partyB} sub={r.contract.agent ? `代理 · ${r.contract.agent}` : '商家自营'} subTone={r.contract.agent ? 'primary' : 'muted'} />,
    },
    { key: 'amount', label: '合同金额', width: '120px', align: 'right', render: (r) => <span className="tabular-nums">{fmtMoney(r.contract.amount)}</span> },
    { key: 'state', label: '合同状态', width: '100px', render: (r) => <Tag className={contractStateMeta[r.contract.state].cls}>{contractStateMeta[r.contract.state].label}</Tag> },
    {
      key: 'term',
      label: '履行期限',
      width: '170px',
      render: (r) => {
        const c = r.contract
        if (!c.term) return <span className="text-xs text-muted-foreground">按交付完成</span>
        const d = c.dueDays
        return (
          <span className="flex flex-col text-xs">
            <span>
              {c.term.start} ~ {c.term.end}
            </span>
            {d !== undefined && ['active', 'expiring', 'overdue'].includes(c.state) && (
              <span className={d < 0 ? 'font-medium text-red-600' : d <= 7 ? 'text-amber-700' : 'text-muted-foreground'}>{d < 0 ? `已逾期 ${-d} 天` : `剩余 ${d} 天`}</span>
            )}
          </span>
        )
      },
    },
    {
      key: 'file',
      label: '合同文件',
      width: '90px',
      render: (r) =>
        r.contract.file ? (
          <span className="flex items-center gap-1 text-xs text-emerald-700">
            <FileText className="size-3.5" aria-hidden />
            已上传
          </span>
        ) : r.contract.signMode === '线上' && r.contract.signedAt ? (
          <span className="text-xs text-muted-foreground">电子合同</span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    { key: 'pending', label: '待动作方', width: '130px', render: (r) => <span className={r.pending === '—' ? 'text-xs text-muted-foreground' : 'text-xs'}>{r.pending}</span> },
    {
      key: 'flags',
      label: '预警',
      width: '200px',
      render: (r) =>
        r.flags.length ? (
          <span className="flex flex-wrap gap-1">
            {r.flags.map((f) => (
              <MetaTag key={f} meta={contractFlagMeta[f]} />
            ))}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    { key: 'idle', label: '停留', width: '70px', align: 'right', render: (r) => <span className={r.idleDays > 7 ? 'tabular-nums text-amber-700' : 'tabular-nums text-muted-foreground'}>{r.idleDays} 天</span> },
    { key: 'at', label: '最近更新', width: '110px', render: (r) => <Stamp value={r.contract.updatedAt} /> },
    { key: 'ops', label: '操作', width: '70px', render: (r) => <ActionLink onClick={() => setDetail(r)}>查看</ActionLink> },
  ]

  if (detail) {
    return (
      <>
        <ContractMonitorDetail row={detail} onClose={() => setDetail(null)} onNotify={notify} />
        <Toast message={toast} />
      </>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <KpiStrip
        items={[
          { label: '全平台合同', value: `${sum.total} 份（线上 ${sum.online}）` },
          { label: '履行中合同金额', value: `${fmtMoney(sum.liveAmount)}（${sum.liveCount} 份）` },
          { label: '成交未发起', value: `${sum.uninitiated} 份`, tone: sum.uninitiated ? 'warn' : 'default' },
          { label: '未确认', value: `${sum.unconfirmed} 份（超 48h ${sum.unconfirmedStale}）`, tone: sum.unconfirmedStale ? 'warn' : 'default' },
          { label: '租期逾期', value: `${sum.overdue} 份（即将到期 ${sum.expiring}）`, tone: sum.overdue ? 'warn' : 'default' },
          { label: `本月签署（${TODAY.slice(5, 7)} 月）`, value: `${sum.signedMonth} 份`, tone: 'good' },
        ]}
      />
      <OpsFilterPanel
        keyword={draft.keyword}
        keywordLabel="合同"
        keywordPlaceholder="合同编号 / 订单号 / 甲方 / 乙方 / 服务商 / 商品"
        onKeyword={(v) => setDraft({ ...draft, keyword: v })}
        selects={[
          { label: '合同类型', value: draft.kind, options: contractKinds, onChange: (v) => setDraft({ ...draft, kind: v }) },
          { label: '签署方式', value: draft.signMode, options: ['线上', '线下'], onChange: (v) => setDraft({ ...draft, signMode: v }) },
          { label: '发起方类型', value: draft.issuer, options: ['商家', '服务商'], onChange: (v) => setDraft({ ...draft, issuer: v }) },
          { label: '合同状态', value: draft.state, options: stateOptions, onChange: (v) => setDraft({ ...draft, state: v }) },
        ]}
        date={{ from: draft.from, to: draft.to }}
        onDate={(d) => setDraft({ ...draft, ...d })}
        dateLabel="签署时间"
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
                '合同监控',
                [
                  { label: '合同编号', value: (r) => r.id },
                  { label: '合同类型', value: (r) => r.contract.kind },
                  { label: '订单类型', value: (r) => (r.orderKind === 'rent' ? '租赁' : '销售') },
                  { label: '甲方', value: (r) => r.contract.partyA },
                  { label: '乙方', value: (r) => r.contract.partyB },
                  { label: '发起方类型', value: (r) => r.issuerType },
                  { label: '签署方式', value: (r) => r.contract.signMode },
                  { label: '合同金额', value: (r) => r.contract.amount },
                  { label: '状态', value: (r) => contractStateMeta[r.contract.state].label },
                  { label: '待处理方', value: (r) => r.pending },
                  { label: '预警', value: (r) => r.flags.map((f) => contractFlagMeta[f].label).join(' / ') },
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
          order={contractFlagOrder}
          meta={contractFlagMeta}
          active={applied.flag}
          countOf={(s) => base.filter((x) => !s || x.flags.includes(s)).length}
          onSelect={(s) => {
            setDraft({ ...draft, flag: s })
            setApplied({ ...applied, flag: s })
          }}
          ariaLabel="预警类型"
          right={<span className="text-xs">按预警数量与更新时间排序 · 共 {sum.abnormal} 份异常</span>}
        />
        <OrderTable columns={columns} rows={rows} minWidth="1780px" emptyText="没有符合条件的合同" footer={<span>共 {rows.length} 份合同</span>} />
      </div>
      <Toast message={toast} />
    </div>
  )
}

function flagDetail(r: ContractMonitorRow, f: ContractFlag) {
  const c = r.contract
  const issuer = c.agent ? `服务商「${c.agent}」` : `商家「${c.partyB}」`
  switch (f) {
    case 'uninitiated':
      return `订单 ${c.order.id} 已成交 ${r.idleDays} 天，${issuer}尚未发起合同；无合同履约存在纠纷举证风险`
    case 'unconfirmed':
      return `合同已由${issuer}发起 ${r.idleDays} 天，甲方「${c.partyA}」尚未确认签署${r.idleDays >= 2 ? '（已超过 48 小时）' : ''}，订单后续发货 / 收款被阻塞`
    case 'overdue':
      return `租赁合同约定到期日 ${c.term?.end} 已过 ${-(c.dueDays ?? 0)} 天，租赁物仍未归还也未办理续期；逾期期间按合同继续计租`
  }
}

function ContractMonitorDetail({ row: r, onClose, onNotify }: { row: ContractMonitorRow; onClose: () => void; onNotify: (who: string) => void }) {
  const c = r.contract
  const o = c.order
  const meta = contractStateMeta[c.state]
  const issuerLabel = c.agent ? `服务商 ${c.agent}` : `商家 ${c.partyB}`

  return (
    <Modal
      title="合同监控详情"
      titleId="ops-contract-monitor-detail"
      mode="page"
      backLabel="返回合同监控"
      onClose={onClose}
      footer={
        <>
          {r.flags.includes('uninitiated') && (
            <Button variant="outline" onClick={() => onNotify(issuerLabel)}>
              催办发起合同
            </Button>
          )}
          {r.flags.includes('unconfirmed') && (
            <Button variant="outline" className="border-amber-200 text-amber-700 hover:bg-amber-50 hover:text-amber-800" onClick={() => onNotify(`甲方 ${c.partyA}`)}>
              催办甲方确认签署
            </Button>
          )}
          {r.flags.includes('overdue') && (
            <Button variant="outline" className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => onNotify(`承租方 ${c.partyA}`)}>
              催办归还 / 续期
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
          <Tag className="bg-muted text-foreground ring-border">{c.kind}</Tag>
          <span className="font-mono text-base font-medium">{c.id}</span>
          <Tag className={meta.cls}>{meta.label}</Tag>
          <Tag className="bg-muted text-muted-foreground ring-border">{c.signMode}签署</Tag>
          {r.flags.map((f) => (
            <MetaTag key={f} meta={contractFlagMeta[f]} />
          ))}
          <span className="ml-auto text-xs text-muted-foreground">
            最近更新 {c.updatedAt} · 已停留 {r.idleDays} 天
          </span>
        </div>

        {r.flags.length > 0 && (
          <div className="flex flex-col gap-2 rounded-md border border-red-200 bg-red-50/60 px-4 py-3">
            <span className="text-xs font-medium text-red-700">预警说明</span>
            <ul className="flex flex-col gap-1.5 text-sm text-red-800">
              {r.flags.map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <MetaTag meta={contractFlagMeta[f]} />
                  <span className="leading-relaxed">{flagDetail(r, f)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
          <div className="flex flex-col gap-4">
            <Section title="合同信息">
              <Grid
                rows={[
                  ['合同金额', fmtMoney(c.amount)],
                  ['签署方式', c.signMode],
                  ['签署时间', c.signedAt ?? '—'],
                  ['发起时间', c.createdAt],
                  ['待动作方', r.pending],
                  ['押金合计', c.depositTotal ? fmtMoney(c.depositTotal) : '—'],
                  [
                    '合同文件',
                    c.file ? (
                      <span key="f" className="flex items-center gap-1 text-emerald-700">
                        <FileText className="size-3.5" aria-hidden />
                        {c.file.name}
                      </span>
                    ) : c.signMode === '线上' && c.signedAt ? (
                      '平台电子合同'
                    ) : (
                      <span key="nf" className="text-red-600">未上传</span>
                    ),
                  ],
                  ['备注', c.note ?? '—'],
                ]}
              />
            </Section>

            <Section title="签约方">
              <Grid
                rows={[
                  ['甲方（买/租方）', c.partyA],
                  ['乙方（出租/出卖方）', c.partyB],
                  ['代理（服务商）', c.agent ?? '—（商家自营）'],
                  ['发起方', issuerLabel],
                ]}
              />
            </Section>

            {c.term && (
              <Section title="履行期限与续期">
                <Grid
                  rows={[
                    ['起止', `${c.term.start} ~ ${c.term.end}`],
                    ['约定天数', `${c.term.days} 天`],
                    [
                      '到期剩余',
                      c.dueDays === undefined || !['active', 'expiring', 'overdue'].includes(c.state)
                        ? '—'
                        : c.dueDays < 0
                          ? <span key="od" className="font-medium text-red-600">已逾期 {-c.dueDays} 天</span>
                          : c.dueDays <= 7
                            ? <span key="ex" className="text-amber-700">{c.dueDays} 天（即将到期）</span>
                            : `${c.dueDays} 天`,
                    ],
                    [
                      '续期申请',
                      c.renewal
                        ? `${c.renewal.from} → ${c.renewal.to} · ${c.renewal.state === 'requested' ? '待处理' : c.renewal.state === 'approved' ? '已同意' : '已拒绝'}${c.renewal.note ? ` · ${c.renewal.note}` : ''}`
                        : '—',
                    ],
                  ]}
                />
              </Section>
            )}

            <Section title="关联订单">
              <Grid
                rows={[
                  ['订单', <span key="o" className="flex items-center gap-1.5">{kindTag(r.orderKind)}<span className="font-mono">{o.id}</span></span>],
                  ['订单状态', orderStatusLabel(o) + (o.closed ? '（已结束）' : '')],
                  ['商品', `${o.goods.name} · ${o.goods.spec}`],
                  ['数量', `${o.quantity} ${o.goods.unit}`],
                  ['付款条件', o.payTerm],
                  ['下单时间', o.createdAt],
                ]}
              />
            </Section>
          </div>

          <Section title="合同流转记录">
            <div className="max-h-[560px] overflow-y-auto pr-1">
              <Timeline items={c.events.length ? c.events : o.timeline} />
            </div>
          </Section>
        </div>
      </div>
    </Modal>
  )
}
