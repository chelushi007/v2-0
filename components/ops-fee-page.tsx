'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ActionLink, DialogField, DialogInput, Modal, PRIMARY_BTN, Tag } from '@/components/goods-list'
import { IdCell, KpiStrip, OrderTable, PartyCell, Stamp, StatusTabs, Toast, type Column } from '@/components/orders-shared'
import { fmtMoney } from '@/lib/orders-data'
import { confirmFee, feePayerName, feePayerOptions, feePayerRoles, feeStateMeta, feeStateOrder, markFeePaid, ops, orderById, useOpsVersion, type FeePayerRole, type FeeState, type ServiceFee } from '@/lib/ops-data'
import { Bars, ExportButton, Grid, LogList, MetaTag, OpsFilterPanel, Section } from '@/components/ops-shared'
import { exportCsv } from '@/components/export-button'
import { OpsDepositPanel } from '@/components/ops-deposit-panel'
import { OpsInvoicePanel } from '@/components/ops-invoice-panel'

/** 财务管理下级：服务费管理 / 保证金管理 / 发票管理 */
export type FeeSection = 'service' | 'deposit' | 'invoice'

type View = 'confirm' | 'query' | 'stats'
const views: [View, string][] = [
  ['confirm', '服务费确认'],
  ['query', '服务费查询'],
  ['stats', '服务费统计'],
]

export const kindTag = (k: 'rent' | 'sale') => <Tag className={k === 'rent' ? 'bg-sky-50 text-sky-700 ring-sky-200' : 'bg-orange-50 text-orange-700 ring-orange-200'}>{k === 'rent' ? '租赁' : '销售'}</Tag>
export const amountOf = (f: ServiceFee) => f.finalFee ?? f.fee

export function OpsFeePage({ section = 'service' }: { section?: FeeSection }) {
  useOpsVersion()
  const [toast, setToast] = useState<string | null>(null)
  const show = (m: string) => {
    setToast(m)
    window.setTimeout(() => setToast(null), 2400)
  }
  return (
    <div className="flex flex-col gap-4">
      {section === 'service' && <ServiceFeeSection onDone={show} />}
      {section === 'deposit' && <DepositSection onDone={show} />}
      {section === 'invoice' && <OpsInvoicePanel fees={ops.fees()} onDone={show} />}
      <Toast message={toast} />
    </div>
  )
}

/* ---------- 保证金管理（功能沿用原保证金面板） ---------- */

function DepositSection({ onDone }: { onDone: (m: string) => void }) {
  const deposits = ops.deposits()
  const short = deposits.filter((d) => d.state === 'short')
  const refunding = deposits.filter((d) => d.state === 'refunding')
  const paid = deposits.filter((d) => d.state === 'paid')
  return (
    <>
      <KpiStrip
        items={[
          { label: '保证金在管余额', value: fmtMoney(deposits.reduce((s, d) => s + d.balance, 0)) },
          { label: '已足额缴纳', value: `${paid.length} 家`, tone: 'good' },
          { label: '待补缴', value: `${short.length} 家 · ${fmtMoney(short.reduce((s, d) => s + Math.max(0, d.required - d.balance), 0))}`, tone: short.length ? 'warn' : 'default' },
          { label: '待退还', value: `${refunding.length} 家 · ${fmtMoney(refunding.reduce((s, d) => s + d.balance, 0))}`, tone: refunding.length ? 'warn' : 'default' },
        ]}
      />
      <OpsDepositPanel deposits={deposits} onDone={onDone} />
    </>
  )
}

/* ---------- 服务费管理：确认 / 查询 / 统计 ---------- */

function ServiceFeeSection({ onDone: show }: { onDone: (m: string) => void }) {
  const [view, setView] = useState<View>('confirm')
  const fees = ops.fees()
  const toConfirm = fees.filter((f) => f.state === 'toConfirm')
  const toPay = fees.filter((f) => f.state === 'toPay')
  const paid = fees.filter((f) => f.state === 'paid')
  const waived = fees.filter((f) => f.state === 'waived')
  return (
    <>
      <KpiStrip
        items={[
          { label: '服务费待确认', value: `${toConfirm.length} 单 · ${fmtMoney(toConfirm.reduce((s, f) => s + f.fee, 0))}`, tone: toConfirm.length ? 'warn' : 'default' },
          { label: '服务费待缴纳', value: `${toPay.length} 单 · ${fmtMoney(toPay.reduce((s, f) => s + amountOf(f), 0))}` },
          { label: '服务费已缴纳', value: fmtMoney(paid.reduce((s, f) => s + amountOf(f), 0)), tone: 'good' },
          { label: '已减免', value: `${waived.length} 单 · ${fmtMoney(waived.reduce((s, f) => s + f.fee, 0))}` },
        ]}
      />
      <div className="flex items-center gap-1 border-b border-border" role="tablist" aria-label="服务费管理视图">
        {views.map(([v, label]) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={view === v}
            onClick={() => setView(v)}
            className={cn('relative flex h-10 items-center gap-1.5 px-4 text-sm', view === v ? 'font-medium text-[#1890ff]' : 'text-muted-foreground hover:text-foreground')}
          >
            {label}
            {v === 'confirm' && toConfirm.length > 0 && <span className="rounded-full bg-amber-50 px-1.5 text-xs text-amber-700 tabular-nums">{toConfirm.length}</span>}
            {view === v && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-[#1890ff]" aria-hidden />}
          </button>
        ))}
      </div>
      {view === 'confirm' && <FeeConfirm fees={toConfirm} onDone={show} />}
      {view === 'query' && <FeeQuery fees={fees} onDone={show} />}
      {view === 'stats' && <FeeStats fees={fees} />}
    </>
  )
}

/* ---------- 确认 ---------- */

function FeeConfirm({ fees, onDone }: { fees: ServiceFee[]; onDone: (m: string) => void }) {
  const [target, setTarget] = useState<ServiceFee | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const toggle = (id: string) => setSelected((s) => {
    const n = new Set(s)
    if (n.has(id)) n.delete(id)
    else n.add(id)
    return n
  })
  const allChecked = fees.length > 0 && fees.every((f) => selected.has(f.id))
  const columns: Column<ServiceFee>[] = [
    {
      key: 'sel',
      label: '',
      width: '32px',
      render: (f) => <input type="checkbox" aria-label={`选择 ${f.id}`} checked={selected.has(f.id)} onChange={() => toggle(f.id)} className="accent-[#1890ff]" />,
    },
    { key: 'id', label: '服务费单', width: '160px', render: (f) => <IdCell id={f.id} sub={`订单 ${f.orderId}`} /> },
    { key: 'kind', label: '类型', width: '70px', render: (f) => kindTag(f.kind) },
    { key: 'payer', label: '缴费方', width: 'minmax(200px,1.5fr)', render: (f) => <PartyCell name={f.payer} sub={`${f.payerType} · ${f.shop}`} /> },
    { key: 'goods', label: '商品', width: 'minmax(160px,1.2fr)', render: (f) => <span className="truncate text-xs">{f.goods}</span> },
    { key: 'base', label: '计费基数', width: '120px', align: 'right', render: (f) => <span className="tabular-nums">{fmtMoney(f.base)}</span> },
    { key: 'rate', label: '费率', width: '60px', align: 'right', render: (f) => <span className="tabular-nums">{f.rate}%</span> },
    { key: 'fee', label: '应收服务费', width: '110px', align: 'right', render: (f) => <span className="font-medium tabular-nums">{fmtMoney(f.fee)}</span> },
    { key: 'at', label: '生成时间', width: '110px', render: (f) => <Stamp value={f.createdAt} /> },
    { key: 'ops', label: '操作', width: '70px', render: (f) => <ActionLink onClick={() => setTarget(f)}>确认</ActionLink> },
  ]
  return (
    <div className="rounded-md border border-border bg-card">
      <div className="flex items-center gap-3 border-b border-border px-4 py-2.5 text-xs text-muted-foreground">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            aria-label="全选"
            checked={allChecked}
            onChange={() => setSelected(allChecked ? new Set() : new Set(fees.map((f) => f.id)))}
            className="accent-[#1890ff]"
          />
          全选
        </label>
        <span>已选 {selected.size} 单</span>
        <Button
          size="sm"
          className={cn(PRIMARY_BTN, 'ml-auto')}
          disabled={selected.size === 0}
          onClick={() => {
            fees.filter((f) => selected.has(f.id)).forEach((f) => confirmFee(f.id, { finalFee: f.fee, note: '', waive: false }))
            onDone(`已按系统计算金额批量确认 ${selected.size} 单`)
            setSelected(new Set())
          }}
        >
          按计算金额批量确认
        </Button>
      </div>
      <OrderTable columns={columns} rows={fees} minWidth="1200px" emptyText="没有待确认的服务费单" footer={<span>共 {fees.length} 单 · 服务费在订单进入收款阶段时按「成交金额 × 费率」自动生成，确认后进入待缴纳</span>} />
      {target && (
        <ConfirmDialog
          fee={target}
          onClose={() => setTarget(null)}
          onSubmit={(v) => {
            confirmFee(target.id, v)
            onDone(v.waive ? '已减免，服务费单关闭' : '已确认，服务费单进入待缴纳')
            setTarget(null)
          }}
        />
      )}
    </div>
  )
}

function ConfirmDialog({ fee: f, onClose, onSubmit }: { fee: ServiceFee; onClose: () => void; onSubmit: (v: { finalFee: number; note: string; waive: boolean; payerRole: FeePayerRole }) => void }) {
  const [mode, setMode] = useState<'asIs' | 'adjust' | 'waive'>('asIs')
  const [amount, setAmount] = useState(String(f.fee))
  const [note, setNote] = useState('')
  const [payerRole, setPayerRole] = useState<FeePayerRole>(f.payerType)
  const order = orderById(f.orderId)
  const roleOptions = order ? feePayerOptions(order) : [f.payerType]
  const payerName = (order && feePayerName(order, payerRole)) ?? f.payer
  const n = Number(amount)
  const invalidAmount = mode === 'adjust' && (!Number.isFinite(n) || n < 0 || n > f.fee)
  const needNote = mode !== 'asIs' && !note.trim()
  return (
    <Modal
      title="确认服务费"
      titleId="ops-fee-confirm"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            取消
          </Button>
          <Button className={PRIMARY_BTN} disabled={invalidAmount || needNote} onClick={() => onSubmit({ finalFee: mode === 'adjust' ? n : f.fee, note: note.trim(), waive: mode === 'waive', payerRole })}>
            确认
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 text-sm">
        <Grid
          cols={2}
          rows={[
            ['服务费单', <span key="id" className="font-mono text-xs">{f.id}</span>],
            ['关联订单', <span key="o" className="font-mono text-xs">{f.orderId}</span>],
            ['计费', `${fmtMoney(f.base)} × ${f.rate}% = ${fmtMoney(f.fee)}`],
            ['系统默认缴费方', `${f.payer}（${f.payerType}）`],
          ]}
        />
        <DialogField label="收费对象" required hint={`将向「${payerName}」收取，可按业务约定改收其他订单角色`}>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="收费对象">
            {roleOptions.map((r) => (
              <button
                key={r}
                type="button"
                role="radio"
                aria-checked={payerRole === r}
                onClick={() => setPayerRole(r)}
                className={cn('rounded-md border px-3 py-1.5 text-sm', payerRole === r ? 'border-[#1890ff] bg-[#1890ff]/5 text-[#1890ff]' : 'border-border text-muted-foreground hover:bg-muted/40')}
              >
                {r}
                <span className="ml-1 text-xs opacity-70">{order ? feePayerName(order, r) : f.payer}</span>
              </button>
            ))}
          </div>
        </DialogField>
        <div className="flex gap-2" role="radiogroup" aria-label="确认方式">
          {(
            [
              ['asIs', '按计算金额确认'],
              ['adjust', '调整金额'],
              ['waive', '全额减免'],
            ] as const
          ).map(([v, label]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={mode === v}
              onClick={() => setMode(v)}
              className={cn('flex-1 rounded-md border px-3 py-2 text-sm', mode === v ? 'border-[#1890ff] bg-[#1890ff]/5 text-[#1890ff]' : 'border-border text-muted-foreground hover:bg-muted/40')}
            >
              {label}
            </button>
          ))}
        </div>
        {mode === 'adjust' && (
          <DialogField label="确认金额" required hint={`不可高于计算金额 ${fmtMoney(f.fee)}`}>
            <DialogInput label="确认金额" type="number" prefix="¥" value={amount} onChange={setAmount} invalid={invalidAmount} />
          </DialogField>
        )}
        <label className="flex flex-col gap-1.5">
          <span>
            备注{mode !== 'asIs' && <span className="ml-1 text-red-600">*</span>}
          </span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder={mode === 'asIs' ? '可选' : '请说明调整 / 减免原因，将记录到服务费单'}
            className="rounded border border-border bg-background px-3 py-2 text-sm focus:border-[#1890ff] focus:outline-none"
          />
        </label>
        <p className="text-xs leading-relaxed text-muted-foreground">确认后系统通知缴费方，默认从其结算余额代扣；余额不足时由缴费方线下缴纳，运营登记到账。</p>
      </div>
    </Modal>
  )
}

/* ---------- 查询 ---------- */

type Filters = { keyword: string; kind: string; payerType: string; period: string; state: FeeState | '' }
const emptyFilters: Filters = { keyword: '', kind: '', payerType: '', period: '', state: '' }

function FeeQuery({ fees, onDone }: { fees: ServiceFee[]; onDone: (m: string) => void }) {
  const [draft, setDraft] = useState(emptyFilters)
  const [applied, setApplied] = useState(emptyFilters)
  const [detail, setDetail] = useState<ServiceFee | null>(null)
  const [payDlg, setPayDlg] = useState<ServiceFee | null>(null)
  const matches = (f: ServiceFee, q: Filters) =>
    (!q.keyword || [f.id, f.orderId, f.payer, f.shop, f.goods].some((x) => x.includes(q.keyword))) &&
    (!q.kind || (q.kind === '租赁' ? f.kind === 'rent' : f.kind === 'sale')) &&
    (!q.payerType || f.payerType === q.payerType) &&
    (!q.period || f.period === q.period)
  const base = fees.filter((f) => matches(f, applied))
  const rows = base.filter((f) => !applied.state || f.state === applied.state)
  const periods = Array.from(new Set(fees.map((f) => f.period))).sort().reverse()

  const columns: Column<ServiceFee>[] = [
    { key: 'id', label: '服务费单', width: '160px', render: (f) => <IdCell id={f.id} sub={`订单 ${f.orderId}`} /> },
    { key: 'kind', label: '类型', width: '70px', render: (f) => kindTag(f.kind) },
    { key: 'payer', label: '缴费方', width: 'minmax(200px,1.5fr)', render: (f) => <PartyCell name={f.payer} sub={`${f.payerType} · ${f.shop}`} /> },
    { key: 'period', label: '账期', width: '80px', render: (f) => <span className="font-mono text-xs">{f.period}</span> },
    { key: 'base', label: '计费基数 × 费率', width: '160px', align: 'right', render: (f) => <span className="flex flex-col items-end tabular-nums"><span>{fmtMoney(f.base)}</span><span className="text-xs text-muted-foreground">× {f.rate}%</span></span> },
    {
      key: 'fee',
      label: '服务费',
      width: '120px',
      align: 'right',
      render: (f) => (
        <span className="flex flex-col items-end tabular-nums">
          <span className={cn('font-medium', f.state === 'waived' && 'text-muted-foreground line-through')}>{fmtMoney(f.fee)}</span>
          {f.finalFee !== undefined && f.finalFee !== f.fee && <span className="text-xs text-violet-700">确认 {fmtMoney(f.finalFee)}</span>}
        </span>
      ),
    },
    { key: 'state', label: '状态', width: '90px', render: (f) => <MetaTag meta={feeStateMeta[f.state]} /> },
    { key: 'at', label: '确认 / 缴纳', width: '120px', render: (f) => (f.paidAt ? <Stamp value={f.paidAt} /> : f.confirmedAt ? <Stamp value={f.confirmedAt} /> : <span className="text-xs text-muted-foreground">—</span>) },
    {
      key: 'ops',
      label: '操作',
      width: '120px',
      render: (f) => (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <ActionLink onClick={() => setDetail(f)}>查看</ActionLink>
          {f.state === 'toPay' && <ActionLink onClick={() => setPayDlg(f)}>登记缴纳</ActionLink>}
        </div>
      ),
    },
  ]
  return (
    <div className="flex flex-col gap-4">
      <OpsFilterPanel
        keyword={draft.keyword}
        keywordLabel="关键字"
        keywordPlaceholder="服务费单号 / 订单号 / 缴费方 / 店铺"
        onKeyword={(v) => setDraft({ ...draft, keyword: v })}
        selects={[
          { label: '订单类型', value: draft.kind, options: ['销售', '租赁'], onChange: (v) => setDraft({ ...draft, kind: v }) },
          { label: '收费对象', value: draft.payerType, options: [...feePayerRoles], onChange: (v) => setDraft({ ...draft, payerType: v }) },
          { label: '账期', value: draft.period, options: periods, onChange: (v) => setDraft({ ...draft, period: v }) },
        ]}
        onSearch={() => setApplied(draft)}
        onReset={() => {
          setDraft(emptyFilters)
          setApplied(emptyFilters)
        }}
        action={
          <ExportButton
            count={rows.length}
            onExport={() => {
              exportCsv('服务费单', [
                { label: '服务费单', value: (f) => f.id },
                { label: '关联订单', value: (f) => f.orderId },
                { label: '类型', value: (f) => (f.kind === 'rent' ? '租赁' : '销售') },
                { label: '收费对象', value: (f) => f.payerType },
                { label: '缴费方', value: (f) => f.payer },
                { label: '店铺', value: (f) => f.shop },
                { label: '账期', value: (f) => f.period },
                { label: '计费基数', value: (f) => f.base },
                { label: '费率%', value: (f) => f.rate },
                { label: '计算金额', value: (f) => f.fee },
                { label: '确认金额', value: (f) => f.finalFee },
                { label: '状态', value: (f) => feeStateMeta[f.state].label },
                { label: '确认时间', value: (f) => f.confirmedAt },
                { label: '缴纳时间', value: (f) => f.paidAt },
              ], rows)
              onDone(`已导出 ${rows.length} 条服务费记录`)
            }}
          />
        }
      />
      <div className="rounded-md border border-border bg-card">
        <StatusTabs
          order={feeStateOrder}
          meta={feeStateMeta}
          active={applied.state}
          countOf={(s) => base.filter((x) => !s || x.state === s).length}
          onSelect={(s) => {
            setDraft({ ...draft, state: s })
            setApplied({ ...applied, state: s })
          }}
          ariaLabel="服务费状态"
        />
        <OrderTable
          columns={columns}
          rows={rows}
          minWidth="1240px"
          emptyText="没有符合条件的服务费单"
          footer={
            <>
              <span>共 {rows.length} 单</span>
              <span>
                合计服务费 <span className="font-medium text-foreground tabular-nums">{fmtMoney(rows.filter((f) => f.state !== 'waived').reduce((s, f) => s + amountOf(f), 0))}</span>
              </span>
            </>
          }
        />
      </div>
      {detail && (
        <Modal
          title="服务费单详情"
          titleId="ops-fee-detail"
          width="max-w-[760px]"
          onClose={() => setDetail(null)}
          footer={
            <>
              {detail.state === 'toPay' && (
                <Button className={PRIMARY_BTN} onClick={() => setPayDlg(detail)}>
                  登记缴纳
                </Button>
              )}
              <Button variant="outline" onClick={() => setDetail(null)}>
                关闭
              </Button>
            </>
          }
        >
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <span className="font-mono text-base font-medium">{detail.id}</span>
              {kindTag(detail.kind)}
              <MetaTag meta={feeStateMeta[detail.state]} />
            </div>
            <Grid
              rows={[
                ['关联订单', <span key="o" className="font-mono text-xs">{detail.orderId}</span>],
                ['店铺', detail.shop],
                ['缴费方', `${detail.payer}（${detail.payerType}）`],
                ['商品', detail.goods],
                ['账期', detail.period],
                ['计费基数', fmtMoney(detail.base)],
                ['费率', `${detail.rate}%`],
                ['计算金额', fmtMoney(detail.fee)],
                ['确认金额', detail.finalFee !== undefined ? fmtMoney(detail.finalFee) : '待确认'],
                ['确认时间', detail.confirmedAt ?? '—'],
                ['缴纳时间', detail.paidAt ?? '—'],
                ['备注', detail.note ?? '—'],
              ]}
            />
            <div className="flex flex-col gap-2 border-t border-border pt-4">
              <span className="text-xs font-medium text-muted-foreground">处理记录</span>
              <LogList items={detail.logs} />
            </div>
          </div>
        </Modal>
      )}
      {payDlg && (
        <PayDialog
          fee={payDlg}
          onClose={() => setPayDlg(null)}
          onSubmit={(ref) => {
            markFeePaid(payDlg.id, ref)
            onDone('已登记缴纳，服务费单关闭')
            setPayDlg(null)
            setDetail(null)
          }}
        />
      )}
    </div>
  )
}

function PayDialog({ fee: f, onClose, onSubmit }: { fee: ServiceFee; onClose: () => void; onSubmit: (ref: string) => void }) {
  const [ref, setRef] = useState('')
  return (
    <Modal
      title="登记线下缴纳"
      titleId="ops-fee-pay"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            取消
          </Button>
          <Button className={PRIMARY_BTN} disabled={!ref.trim()} onClick={() => onSubmit(ref.trim())}>
            确认到账
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 text-sm">
        <p className="rounded-md bg-muted/40 px-4 py-3">
          {f.payer} · 应缴 <span className="font-medium tabular-nums">{fmtMoney(amountOf(f))}</span>
        </p>
        <DialogField label="银行流水号 / 凭证号" required>
          <DialogInput label="银行流水号" value={ref} onChange={setRef} placeholder="请输入到账凭证号" />
        </DialogField>
      </div>
    </Modal>
  )
}

/* ---------- 统计 ---------- */

function FeeStats({ fees }: { fees: ServiceFee[] }) {
  const effective = fees.filter((f) => f.state !== 'waived')
  const sum = (list: ServiceFee[]) => list.reduce((s, f) => s + amountOf(f), 0)
  const periods = Array.from(new Set(fees.map((f) => f.period))).sort()
  const byPeriod = periods.map((p) => ({ label: p, value: sum(effective.filter((f) => f.period === p)), sub: `${fees.filter((f) => f.period === p).length} 单` }))
  const byKind = [
    { label: '销售订单', value: sum(effective.filter((f) => f.kind === 'sale')) },
    { label: '租赁订单', value: sum(effective.filter((f) => f.kind === 'rent')) },
  ]
  const byPayerType = feePayerRoles.map((r) => ({ label: r, value: sum(effective.filter((f) => f.payerType === r)) })).filter((x) => x.value > 0)
  const payerMap = new Map<string, { total: number; count: number; paid: number }>()
  effective.forEach((f) => {
    const cur = payerMap.get(f.payer) ?? { total: 0, count: 0, paid: 0 }
    cur.total += amountOf(f)
    cur.count += 1
    if (f.state === 'paid') cur.paid += amountOf(f)
    payerMap.set(f.payer, cur)
  })
  const topPayers = [...payerMap.entries()].sort((a, b) => b[1].total - a[1].total)
  const rate = effective.length ? Math.round((effective.filter((f) => f.state === 'paid').length / effective.length) * 100) : 0
  const rules = ops.feeRules()
  return (
    <div className="flex flex-col gap-4">
      <KpiStrip
        items={[
          { label: '应收服务费合计', value: fmtMoney(sum(effective)) },
          { label: '已到账', value: fmtMoney(sum(effective.filter((f) => f.state === 'paid'))), tone: 'good' },
          { label: '缴纳率（按单）', value: `${rate}%` },
          { label: '当前费率', value: rules.map((r) => `${r.biz} ${r.rate}%`).join(' / ') },
        ]}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <Section title="按账期">
          <Bars data={byPeriod} />
        </Section>
        <Section title="按订单类型">
          <Bars data={byKind} color="bg-orange-400" />
        </Section>
        <Section title="按收费对象">
          <Bars data={byPayerType} color="bg-emerald-500" />
        </Section>
      </div>
      <Section title="缴费方排行">
        <table className="w-full text-sm">
          <thead className="text-xs text-muted-foreground">
            <tr className="border-b border-border text-left">
              <th className="py-1.5 font-medium">缴费方</th>
              <th className="py-1.5 text-right font-medium">服务费单</th>
              <th className="py-1.5 text-right font-medium">应收合计</th>
              <th className="py-1.5 text-right font-medium">已到账</th>
              <th className="py-1.5 text-right font-medium">到账率</th>
            </tr>
          </thead>
          <tbody>
            {topPayers.map(([name, v]) => (
              <tr key={name} className="border-b border-border last:border-0">
                <td className="py-2">{name}</td>
                <td className="py-2 text-right tabular-nums">{v.count}</td>
                <td className="py-2 text-right tabular-nums">{fmtMoney(v.total)}</td>
                <td className="py-2 text-right tabular-nums text-emerald-700">{fmtMoney(v.paid)}</td>
                <td className="py-2 text-right tabular-nums">{v.total ? Math.round((v.paid / v.total) * 100) : 0}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
    </div>
  )
}
