'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ActionLink, DialogField, DialogInput, Modal, PRIMARY_BTN } from '@/components/goods-list'
import { IdCell, KpiStrip, OrderTable, PartyCell, Stamp, StatusTabs, type Column } from '@/components/orders-shared'
import { fmtMoney } from '@/lib/orders-data'
import {
  feeInvoiceState,
  feeInvoiceStateMeta,
  feeInvoiceStateOrder,
  feeInvoiceTypes,
  feePayerRoles,
  issueFeeInvoice,
  mockTaxNo,
  type FeeInvoiceState,
  type FeeInvoiceType,
  type ServiceFee,
} from '@/lib/ops-data'
import { ExportButton, Grid, LogList, MetaTag, OpsFilterPanel } from '@/components/ops-shared'
import { exportCsv } from '@/components/export-button'
import { amountOf, kindTag } from '@/components/ops-fee-page'

type Filters = { keyword: string; kind: string; payerType: string; period: string; invoiceType: string; state: FeeInvoiceState | '' }
const emptyFilters: Filters = { keyword: '', kind: '', payerType: '', period: '', invoiceType: '', state: '' }

const thisMonth = () => new Date().toISOString().slice(0, 7)

/** 发票管理：仅已缴纳的服务费进入开票范围，支持查询与开具服务费发票 */
export function OpsInvoicePanel({ fees, onDone }: { fees: ServiceFee[]; onDone: (m: string) => void }) {
  const [draft, setDraft] = useState(emptyFilters)
  const [applied, setApplied] = useState(emptyFilters)
  const [detail, setDetail] = useState<ServiceFee | null>(null)
  const [issueDlg, setIssueDlg] = useState<ServiceFee | null>(null)

  const scope = fees.filter((f) => feeInvoiceState(f) !== null)
  const toIssue = scope.filter((f) => feeInvoiceState(f) === 'toIssue')
  const issued = scope.filter((f) => f.invoice)
  const issuedThisMonth = issued.filter((f) => f.invoice!.issuedAt.startsWith(thisMonth()))

  const matches = (f: ServiceFee, q: Filters) =>
    (!q.keyword || [f.id, f.orderId, f.payer, f.shop, f.invoice?.no ?? '', f.invoice?.title ?? ''].some((x) => x.includes(q.keyword))) &&
    (!q.kind || (q.kind === '租赁' ? f.kind === 'rent' : f.kind === 'sale')) &&
    (!q.payerType || f.payerType === q.payerType) &&
    (!q.period || f.period === q.period) &&
    (!q.invoiceType || f.invoice?.type === q.invoiceType)
  const base = scope.filter((f) => matches(f, applied))
  const rows = base.filter((f) => !applied.state || feeInvoiceState(f) === applied.state)
  const periods = Array.from(new Set(scope.map((f) => f.period))).sort().reverse()

  const columns: Column<ServiceFee>[] = [
    { key: 'id', label: '服务费单', width: '160px', render: (f) => <IdCell id={f.id} sub={`订单 ${f.orderId}`} /> },
    { key: 'kind', label: '类型', width: '70px', render: (f) => kindTag(f.kind) },
    { key: 'payer', label: '缴费方 / 抬头', width: 'minmax(200px,1.5fr)', render: (f) => <PartyCell name={f.invoice?.title ?? f.payer} sub={`${f.payerType} · ${f.shop}`} /> },
    { key: 'period', label: '账期', width: '80px', render: (f) => <span className="font-mono text-xs">{f.period}</span> },
    { key: 'amount', label: '开票金额', width: '110px', align: 'right', render: (f) => <span className="font-medium tabular-nums">{fmtMoney(f.invoice?.amount ?? amountOf(f))}</span> },
    { key: 'paidAt', label: '缴纳时间', width: '110px', render: (f) => (f.paidAt ? <Stamp value={f.paidAt} /> : <span className="text-xs text-muted-foreground">—</span>) },
    {
      key: 'invoice',
      label: '发票',
      width: 'minmax(180px,1.2fr)',
      render: (f) =>
        f.invoice ? (
          <span className="flex flex-col gap-0.5">
            <span className="font-mono text-xs">{f.invoice.no}</span>
            <span className="text-xs text-muted-foreground">{f.invoice.type}</span>
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">未开具</span>
        ),
    },
    { key: 'state', label: '开票状态', width: '90px', render: (f) => <MetaTag meta={feeInvoiceStateMeta[feeInvoiceState(f)!]} /> },
    { key: 'issuedAt', label: '开票时间', width: '110px', render: (f) => (f.invoice ? <Stamp value={f.invoice.issuedAt} /> : <span className="text-xs text-muted-foreground">—</span>) },
    {
      key: 'ops',
      label: '操作',
      width: '120px',
      render: (f) => (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <ActionLink onClick={() => setDetail(f)}>查看</ActionLink>
          {!f.invoice && <ActionLink onClick={() => setIssueDlg(f)}>开具发票</ActionLink>}
        </div>
      ),
    },
  ]

  return (
    <>
      <KpiStrip
        items={[
          { label: '待开票', value: `${toIssue.length} 单 · ${fmtMoney(toIssue.reduce((s, f) => s + amountOf(f), 0))}`, tone: toIssue.length ? 'warn' : 'default' },
          { label: '本月已开票', value: `${issuedThisMonth.length} 张 · ${fmtMoney(issuedThisMonth.reduce((s, f) => s + f.invoice!.amount, 0))}` },
          { label: '累计已开票', value: fmtMoney(issued.reduce((s, f) => s + f.invoice!.amount, 0)), tone: 'good' },
          { label: '累计开票张数', value: `${issued.length} 张` },
        ]}
      />
      <OpsFilterPanel
        keyword={draft.keyword}
        keywordLabel="关键字"
        keywordPlaceholder="服务费单号 / 订单号 / 发票号码 / 缴费方 / 抬头"
        onKeyword={(v) => setDraft({ ...draft, keyword: v })}
        selects={[
          { label: '订单类型', value: draft.kind, options: ['销售', '租赁'], onChange: (v) => setDraft({ ...draft, kind: v }) },
          { label: '收费对象', value: draft.payerType, options: [...feePayerRoles], onChange: (v) => setDraft({ ...draft, payerType: v }) },
          { label: '账期', value: draft.period, options: periods, onChange: (v) => setDraft({ ...draft, period: v }) },
          { label: '发票类型', value: draft.invoiceType, options: [...feeInvoiceTypes], onChange: (v) => setDraft({ ...draft, invoiceType: v }) },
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
              exportCsv(
                '服务费发票',
                [
                  { label: '服务费单', value: (f) => f.id },
                  { label: '关联订单', value: (f) => f.orderId },
                  { label: '类型', value: (f) => (f.kind === 'rent' ? '租赁' : '销售') },
                  { label: '收费对象', value: (f) => f.payerType },
                  { label: '缴费方', value: (f) => f.payer },
                  { label: '账期', value: (f) => f.period },
                  { label: '开票金额', value: (f) => f.invoice?.amount ?? amountOf(f) },
                  { label: '缴纳时间', value: (f) => f.paidAt },
                  { label: '开票状态', value: (f) => feeInvoiceStateMeta[feeInvoiceState(f)!].label },
                  { label: '发票号码', value: (f) => f.invoice?.no },
                  { label: '发票类型', value: (f) => f.invoice?.type },
                  { label: '发票抬头', value: (f) => f.invoice?.title },
                  { label: '税号', value: (f) => f.invoice?.taxNo },
                  { label: '开票时间', value: (f) => f.invoice?.issuedAt },
                ],
                rows,
              )
              onDone(`已导出 ${rows.length} 条发票记录`)
            }}
          />
        }
      />
      <div className="rounded-md border border-border bg-card">
        <StatusTabs
          order={feeInvoiceStateOrder}
          meta={feeInvoiceStateMeta}
          active={applied.state}
          countOf={(s) => base.filter((x) => !s || feeInvoiceState(x) === s).length}
          onSelect={(s) => {
            setDraft({ ...draft, state: s })
            setApplied({ ...applied, state: s })
          }}
          ariaLabel="开票状态"
        />
        <OrderTable
          columns={columns}
          rows={rows}
          minWidth="1280px"
          emptyText="没有符合条件的服务费开票记录"
          footer={
            <>
              <span>共 {rows.length} 单</span>
              <span>
                合计金额 <span className="font-medium text-foreground tabular-nums">{fmtMoney(rows.reduce((s, f) => s + (f.invoice?.amount ?? amountOf(f)), 0))}</span>
              </span>
            </>
          }
        />
      </div>
      {detail && (
        <Modal
          title="服务费发票详情"
          titleId="ops-fee-invoice-detail"
          width="max-w-[760px]"
          onClose={() => setDetail(null)}
          footer={
            <>
              {!detail.invoice && (
                <Button className={PRIMARY_BTN} onClick={() => setIssueDlg(detail)}>
                  开具发票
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
              <MetaTag meta={feeInvoiceStateMeta[feeInvoiceState(detail)!]} />
            </div>
            <Grid
              rows={[
                ['关联订单', <span key="o" className="font-mono text-xs">{detail.orderId}</span>],
                ['店铺', detail.shop],
                ['缴费方', `${detail.payer}（${detail.payerType}）`],
                ['商品', detail.goods],
                ['账期', detail.period],
                ['服务费金额', fmtMoney(amountOf(detail))],
                ['缴纳时间', detail.paidAt ?? '—'],
                ['发票号码', detail.invoice ? <span key="n" className="font-mono text-xs">{detail.invoice.no}</span> : '未开具'],
                ['发票类型', detail.invoice?.type ?? '—'],
                ['发票抬头', detail.invoice?.title ?? '—'],
                ['纳税人识别号', detail.invoice ? <span key="t" className="font-mono text-xs">{detail.invoice.taxNo}</span> : '—'],
                ['开票金额', detail.invoice ? fmtMoney(detail.invoice.amount) : '—'],
                ['开票时间', detail.invoice?.issuedAt ?? '—'],
                ['开票人', detail.invoice?.by ?? '—'],
                ['备注', detail.invoice?.note ?? '—'],
              ]}
            />
            <div className="flex flex-col gap-2 border-t border-border pt-4">
              <span className="text-xs font-medium text-muted-foreground">处理记录</span>
              <LogList items={detail.logs} />
            </div>
          </div>
        </Modal>
      )}
      {issueDlg && (
        <IssueDialog
          fee={issueDlg}
          onClose={() => setIssueDlg(null)}
          onSubmit={(v) => {
            issueFeeInvoice(issueDlg.id, v)
            onDone('服务费发票已开具，已同步通知缴费方')
            setIssueDlg(null)
            setDetail(null)
          }}
        />
      )}
    </>
  )
}

function IssueDialog({
  fee: f,
  onClose,
  onSubmit,
}: {
  fee: ServiceFee
  onClose: () => void
  onSubmit: (v: { type: FeeInvoiceType; title: string; taxNo: string; note?: string }) => void
}) {
  const [type, setType] = useState<FeeInvoiceType>('增值税专用发票')
  const [title, setTitle] = useState(f.payer)
  const [taxNo, setTaxNo] = useState(mockTaxNo(f.payer))
  const [note, setNote] = useState('')
  const taxNoOk = /^[0-9A-Z]{15}$|^[0-9A-Z]{18}$/.test(taxNo.trim())
  const ok = title.trim().length > 0 && taxNoOk
  return (
    <Modal
      title="开具服务费发票"
      titleId="ops-fee-invoice-issue"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            取消
          </Button>
          <Button className={PRIMARY_BTN} disabled={!ok} onClick={() => onSubmit({ type, title: title.trim(), taxNo: taxNo.trim(), note: note.trim() })}>
            确认开具
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 text-sm">
        <div className="flex flex-col gap-1 rounded-md bg-muted/40 px-4 py-3">
          <span>
            {f.id} · {f.kind === 'rent' ? '租赁' : '销售'}订单 {f.orderId}
          </span>
          <span className="text-xs text-muted-foreground">
            缴纳时间 {f.paidAt} · 开票金额 <span className="font-medium text-foreground tabular-nums">{fmtMoney(amountOf(f))}</span>（按实缴服务费开具，不可修改）
          </span>
        </div>
        <DialogField label="发票类型" required>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="发票类型">
            {feeInvoiceTypes.map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={type === t}
                onClick={() => setType(t)}
                className={cn(
                  'rounded border px-3 py-1.5 text-sm',
                  type === t ? 'border-[#1890ff] bg-[#1890ff]/5 text-[#1890ff]' : 'border-border text-muted-foreground hover:text-foreground',
                )}
              >
                {t}
              </button>
            ))}
          </div>
        </DialogField>
        <DialogField label="发票抬头" required hint="默认为缴费方主体名称，可按缴费方要求调整">
          <DialogInput label="发票抬头" value={title} onChange={setTitle} placeholder="购方单位全称" />
        </DialogField>
        <DialogField label="纳税人识别号" required hint="15 或 18 位统一社会信用代码">
          <DialogInput label="纳税人识别号" value={taxNo} onChange={(v) => setTaxNo(v.toUpperCase())} placeholder="请输入购方税号" invalid={taxNo.length > 0 && !taxNoOk} />
        </DialogField>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs text-muted-foreground">备注</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder="可选，如备注订单号、收票邮箱等"
            className="rounded border border-border bg-background px-3 py-2 text-sm focus:border-[#1890ff] focus:outline-none"
          />
        </label>
        <p className="text-xs leading-relaxed text-muted-foreground">开具后生成全电发票并推送至缴费方的结算中心「发票」栏目，同时记录到服务费单处理记录。</p>
      </div>
    </Modal>
  )
}
