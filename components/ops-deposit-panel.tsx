'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ActionLink, DialogField, DialogInput, Modal, PRIMARY_BTN, Tag } from '@/components/goods-list'
import { IdCell, OrderTable, PartyCell, Stamp, StatusTabs, type Column } from '@/components/orders-shared'
import { fmtMoney } from '@/lib/orders-data'
import {
  deductDeposit,
  depositStateMeta,
  depositStateOrder,
  notifyDepositTopUp,
  recordDepositTopUp,
  reviewDepositRefund,
  type DepositState,
  type MerchantDeposit,
} from '@/lib/ops-data'
import { ExportButton, Grid, LogList, MetaTag, OpsFilterPanel } from '@/components/ops-shared'
import { exportCsv } from '@/components/export-button'

type Filters = { keyword: string; ownerType: string; state: DepositState | '' }
const empty: Filters = { keyword: '', ownerType: '', state: '' }

type Dialog = { kind: 'topUp' | 'deduct' | 'refund'; row: MerchantDeposit } | null

export function OpsDepositPanel({ deposits, onDone }: { deposits: MerchantDeposit[]; onDone: (m: string) => void }) {
  const [draft, setDraft] = useState(empty)
  const [applied, setApplied] = useState(empty)
  const [detail, setDetail] = useState<MerchantDeposit | null>(null)
  const [dialog, setDialog] = useState<Dialog>(null)

  const matches = (d: MerchantDeposit, q: Filters) =>
    (!q.keyword || [d.id, d.shop, d.owner, d.shopId].some((x) => x.includes(q.keyword))) && (!q.ownerType || d.ownerType === q.ownerType)
  const base = deposits.filter((d) => matches(d, applied))
  const rows = base.filter((d) => !applied.state || d.state === applied.state)

  const columns: Column<MerchantDeposit>[] = [
    { key: 'id', label: '保证金账户', width: '150px', render: (d) => <IdCell id={d.id} sub={`店铺 ${d.shopId}`} /> },
    { key: 'shop', label: '店铺 / 主体', width: 'minmax(220px,1.6fr)', render: (d) => <PartyCell name={d.shop} sub={d.owner} /> },
    {
      key: 'type',
      label: '主体类型',
      width: '90px',
      render: (d) => <Tag className={d.ownerType === '服务商' ? 'bg-violet-50 text-violet-700 ring-violet-200' : 'bg-sky-50 text-sky-700 ring-sky-200'}>{d.ownerType}</Tag>,
    },
    { key: 'required', label: '应缴', width: '110px', align: 'right', render: (d) => <span className="tabular-nums">{fmtMoney(d.required)}</span> },
    {
      key: 'balance',
      label: '当前余额',
      width: '120px',
      align: 'right',
      render: (d) => (
        <span className="flex flex-col items-end tabular-nums">
          <span className={cn('font-medium', d.balance < d.required && d.state !== 'refunded' && 'text-amber-700')}>{fmtMoney(d.balance)}</span>
          {d.deducted > 0 && <span className="text-xs text-muted-foreground">累计扣罚 {fmtMoney(d.deducted)}</span>}
        </span>
      ),
    },
    {
      key: 'gap',
      label: '缺口',
      width: '100px',
      align: 'right',
      render: (d) => {
        const gap = d.state === 'refunded' ? 0 : Math.max(0, d.required - d.balance)
        return gap > 0 ? <span className="tabular-nums text-red-600">{fmtMoney(gap)}</span> : <span className="text-xs text-muted-foreground">—</span>
      },
    },
    { key: 'state', label: '状态', width: '100px', render: (d) => <MetaTag meta={depositStateMeta[d.state]} /> },
    { key: 'paidAt', label: '缴纳日期', width: '110px', render: (d) => (d.paidAt ? <Stamp value={d.paidAt} /> : <span className="text-xs text-muted-foreground">—</span>) },
    {
      key: 'ops',
      label: '操作',
      width: '200px',
      render: (d) => (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <ActionLink onClick={() => setDetail(d)}>查看</ActionLink>
          {d.state === 'short' && (
            <>
              <ActionLink onClick={() => setDialog({ kind: 'topUp', row: d })}>登记补缴</ActionLink>
              <ActionLink
                onClick={() => {
                  notifyDepositTopUp(d.id)
                  onDone(`已向「${d.owner}」发送补缴通知`)
                }}
              >
                催缴
              </ActionLink>
            </>
          )}
          {(d.state === 'paid' || d.state === 'short') && <ActionLink onClick={() => setDialog({ kind: 'deduct', row: d })}>扣罚</ActionLink>}
          {d.state === 'refunding' && <ActionLink onClick={() => setDialog({ kind: 'refund', row: d })}>退还审核</ActionLink>}
        </div>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      <OpsFilterPanel
        keyword={draft.keyword}
        keywordLabel="关键字"
        keywordPlaceholder="账户号 / 店铺 / 主体"
        onKeyword={(v) => setDraft({ ...draft, keyword: v })}
        selects={[{ label: '主体类型', value: draft.ownerType, options: ['商家', '服务商'], onChange: (v) => setDraft({ ...draft, ownerType: v }) }]}
        onSearch={() => setApplied(draft)}
        onReset={() => {
          setDraft(empty)
          setApplied(empty)
        }}
        action={
          <ExportButton
            count={rows.length}
            onExport={() => {
              exportCsv(
                '保证金台账',
                [
                  { label: '保证金账户', value: (d) => d.id },
                  { label: '店铺', value: (d) => d.shop },
                  { label: '主体', value: (d) => d.owner },
                  { label: '主体类型', value: (d) => d.ownerType },
                  { label: '应缴', value: (d) => d.required },
                  { label: '当前余额', value: (d) => d.balance },
                  { label: '累计扣罚', value: (d) => d.deducted },
                  { label: '状态', value: (d) => depositStateMeta[d.state].label },
                  { label: '缴纳日期', value: (d) => d.paidAt },
                ],
                rows,
              )
              onDone(`已导出 ${rows.length} 条保证金记录`)
            }}
          />
        }
      />
      <div className="rounded-md border border-border bg-card">
        <StatusTabs
          order={depositStateOrder}
          meta={depositStateMeta}
          active={applied.state}
          countOf={(s) => base.filter((x) => !s || x.state === s).length}
          onSelect={(s) => {
            setDraft({ ...draft, state: s })
            setApplied({ ...applied, state: s })
          }}
          ariaLabel="保证金状态"
          right={<span className="text-xs">标准：商家 ¥ 50,000 · 服务商 ¥ 100,000</span>}
        />
        <OrderTable
          columns={columns}
          rows={rows}
          minWidth="1240px"
          emptyText="没有符合条件的保证金账户"
          footer={
            <>
              <span>共 {rows.length} 个账户</span>
              <span>
                在管余额 <span className="font-medium text-foreground tabular-nums">{fmtMoney(rows.reduce((s, d) => s + d.balance, 0))}</span>
              </span>
            </>
          }
        />
      </div>

      {detail && (
        <Modal title="保证金账户详情" titleId="ops-deposit-detail" width="max-w-[720px]" onClose={() => setDetail(null)} footer={<Button variant="outline" onClick={() => setDetail(null)}>关闭</Button>}>
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <span className="font-mono text-base font-medium">{detail.id}</span>
              <MetaTag meta={depositStateMeta[detail.state]} />
            </div>
            <Grid
              rows={[
                ['店铺', detail.shop],
                ['主体', `${detail.owner}（${detail.ownerType}）`],
                ['应缴保证金', fmtMoney(detail.required)],
                ['当前余额', fmtMoney(detail.balance)],
                ['累计扣罚', fmtMoney(detail.deducted)],
                ['缴纳日期', detail.paidAt ?? '—'],
              ]}
            />
            <div className="flex flex-col gap-2 border-t border-border pt-4">
              <span className="text-xs font-medium text-muted-foreground">资金记录</span>
              <LogList items={detail.logs} />
            </div>
          </div>
        </Modal>
      )}

      {dialog?.kind === 'topUp' && (
        <AmountDialog
          title="登记保证金补缴"
          titleId="ops-deposit-topup"
          row={dialog.row}
          defaultAmount={Math.max(0, dialog.row.required - dialog.row.balance)}
          amountLabel="补缴金额"
          noteLabel="银行流水号 / 凭证号"
          noteRequired
          submitLabel="确认到账"
          onClose={() => setDialog(null)}
          onSubmit={(amount, note) => {
            recordDepositTopUp(dialog.row.id, amount, note)
            onDone(`已登记「${dialog.row.owner}」补缴 ${fmtMoney(amount)}`)
            setDialog(null)
          }}
        />
      )}
      {dialog?.kind === 'deduct' && (
        <AmountDialog
          title="扣罚保证金"
          titleId="ops-deposit-deduct"
          row={dialog.row}
          defaultAmount={0}
          max={dialog.row.balance}
          amountLabel="扣罚金额"
          noteLabel="扣罚原因"
          noteRequired
          submitLabel="确认扣罚"
          danger
          onClose={() => setDialog(null)}
          onSubmit={(amount, note) => {
            deductDeposit(dialog.row.id, amount, note)
            onDone(`已从「${dialog.row.owner}」保证金扣罚 ${fmtMoney(amount)}`)
            setDialog(null)
          }}
        />
      )}
      {dialog?.kind === 'refund' && (
        <RefundDialog
          row={dialog.row}
          onClose={() => setDialog(null)}
          onSubmit={(approve, note) => {
            reviewDepositRefund(dialog.row.id, approve, note)
            onDone(approve ? `已通过退还申请，原路退回 ${fmtMoney(dialog.row.balance)}` : '已驳回退还申请')
            setDialog(null)
          }}
        />
      )}
    </div>
  )
}

function AmountDialog({
  title,
  titleId,
  row,
  defaultAmount,
  max,
  amountLabel,
  noteLabel,
  noteRequired,
  submitLabel,
  danger,
  onClose,
  onSubmit,
}: {
  title: string
  titleId: string
  row: MerchantDeposit
  defaultAmount: number
  max?: number
  amountLabel: string
  noteLabel: string
  noteRequired?: boolean
  submitLabel: string
  danger?: boolean
  onClose: () => void
  onSubmit: (amount: number, note: string) => void
}) {
  const [amount, setAmount] = useState(defaultAmount ? String(defaultAmount) : '')
  const [note, setNote] = useState('')
  const n = Number(amount)
  const invalid = !Number.isFinite(n) || n <= 0 || (max !== undefined && n > max)
  return (
    <Modal
      title={title}
      titleId={titleId}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            取消
          </Button>
          <Button className={cn(!danger && PRIMARY_BTN)} variant={danger ? 'destructive' : 'default'} disabled={invalid || (noteRequired && !note.trim())} onClick={() => onSubmit(n, note.trim())}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 text-sm">
        <p className="rounded-md bg-muted/40 px-4 py-3">
          {row.owner} · 应缴 <span className="font-medium tabular-nums">{fmtMoney(row.required)}</span> · 当前余额 <span className="font-medium tabular-nums">{fmtMoney(row.balance)}</span>
        </p>
        <DialogField label={amountLabel} required hint={max !== undefined ? `不可超过当前余额 ${fmtMoney(max)}` : undefined}>
          <DialogInput label={amountLabel} type="number" prefix="¥" value={amount} onChange={setAmount} invalid={amount !== '' && invalid} />
        </DialogField>
        <DialogField label={noteLabel} required={noteRequired}>
          <DialogInput label={noteLabel} value={note} onChange={setNote} placeholder={noteRequired ? '必填，将记录到资金记录' : '可选'} />
        </DialogField>
      </div>
    </Modal>
  )
}

function RefundDialog({ row, onClose, onSubmit }: { row: MerchantDeposit; onClose: () => void; onSubmit: (approve: boolean, note: string) => void }) {
  const [note, setNote] = useState('')
  return (
    <Modal
      title="保证金退还审核"
      titleId="ops-deposit-refund"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            取消
          </Button>
          <Button variant="outline" disabled={!note.trim()} onClick={() => onSubmit(false, note.trim())}>
            驳回
          </Button>
          <Button className={PRIMARY_BTN} onClick={() => onSubmit(true, note.trim())}>
            通过并退还
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 text-sm">
        <Grid
          cols={2}
          rows={[
            ['店铺', row.shop],
            ['主体', row.owner],
            ['可退金额', fmtMoney(row.balance)],
            ['累计扣罚', fmtMoney(row.deducted)],
          ]}
        />
        <p className="text-xs leading-relaxed text-muted-foreground">退还前请确认该店铺无在途订单、未结清结算单与未缴服务费；通过后按原缴纳路径退回。</p>
        <DialogField label="审核意见" hint="驳回时必填">
          <DialogInput label="审核意见" value={note} onChange={setNote} placeholder="可选" />
        </DialogField>
      </div>
    </Modal>
  )
}
