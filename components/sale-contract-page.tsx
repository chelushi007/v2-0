'use client'

import { useState } from 'react'
import { goodsSummary } from '@/components/order-goods-table'
import { AlertTriangle, FileSignature, FileText, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { DialogField, DialogInput, PRIMARY_BTN } from '@/components/goods-list'
import { Card, InfoGrid, OrderInfoCard, PageBar, TEXTAREA_CLS } from '@/components/sale-page-shared'
import {
  belowMinOrderLines,
  fmtMoney,
  goodsTax,
  orderLines,
  saleAmount,
  taxLabel,
  taxRatesOf,
  type PayTerm,
  type SaleOrder,
} from '@/lib/orders-data'

type SignMode = NonNullable<SaleOrder['contractSign']>

/** 合同模板：销售业务统一为货款并行，模板按条款详略区分 */
type ContractTemplate = {
  id: string
  name: string
  desc: string
  clauses: string[]
}

const TEMPLATES: ContractTemplate[] = [
  {
    id: 'T-SALE-PARALLEL',
    name: '周转材料购销合同（货款并行）',
    desc: '对账、付款、发货互不前置；已对账时买方基于对账单付款，货到齐且款结清后交易完成。',
    clauses: [
      '卖方在合同生效后 5 个工作日内发货，可分批发货；发货不以货款到账为前提',
      '买方可在对账前直接付款，卖方发起对账后买方在 3 个工作日内确认对账单、确认后 7 个工作日内按对账单付清',
      '货物验收以签收单为准，异议期 7 天；买方付款后或确认对账单后可申请开票',
    ],
  },
  {
    id: 'T-SALE-SIMPLE',
    name: '周转材料购销合同（简易版）',
    desc: '适用于小额、一次性交易：一次性对账，确认后付清货款。',
    clauses: ['卖方在合同生效后 5 个工作日内一次性发货', '买方签收后 3 个工作日内确认对账单并付清货款', '货物验收以签收单为准，异议期 7 天'],
  },
]

export type ContractSubmit = {
  no: string
  mode: SignMode
  template: string
  /** 线上电子签：签署由电子签平台完成，不在此登记签署人 */
  signer: string
  phone: string
  /** 线下纸质签：不再登记签署日期，保留字段兼容旧数据 */
  signedAt: string
  /** 线下纸质签：双方纸质合同上的自定义合同编号（选填） */
  customNo?: string
  file: string
  note: string
}

function ModeOption({ active, title, desc, icon: Icon, onClick }: { active: boolean; title: string; desc: string; icon: typeof FileText; onClick: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn(
        'flex flex-1 items-start gap-3 rounded-md border p-4 text-left transition-colors',
        active ? 'border-[#1890ff] bg-[#1890ff]/5' : 'border-border hover:border-[#1890ff]/50',
      )}
    >
      <span className={cn('mt-0.5 flex size-8 shrink-0 items-center justify-center rounded', active ? 'bg-[#1890ff] text-white' : 'bg-muted text-muted-foreground')}>
        <Icon className="size-4" />
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-sm font-medium">{title}</span>
        <span className="text-xs leading-relaxed text-muted-foreground">{desc}</span>
      </span>
    </button>
  )
}

function ReadonlyField({ children }: { children: React.ReactNode }) {
  return <div className="flex h-9 items-center rounded border border-border bg-muted/40 px-3 text-sm tabular-nums">{children}</div>
}

export function SaleContractPage({ order: o, onBack, onSubmit }: { order: SaleOrder; onBack: () => void; onSubmit: (v: ContractSubmit) => void }) {
  const matched = TEMPLATES[0]
  const [no, setNo] = useState(`HT${o.id.slice(2)}`)
  const [mode, setMode] = useState<SignMode>('线上')
  const [templateId, setTemplateId] = useState(matched.id)
  const [customNo, setCustomNo] = useState('')
  const [file, setFile] = useState('')
  const [note, setNote] = useState('')
  const [ackMinOrder, setAckMinOrder] = useState(false)

  const template = TEMPLATES.find((t) => t.id === templateId) ?? matched
  const templateMismatch = false
  const lines = orderLines(o)
  const amount = saleAmount(o)
  const tax = goodsTax(o)
  const below = belowMinOrderLines(o)
  const taxText = taxRatesOf(o).map(taxLabel).join(' / ')

  const valid =
    no.trim() &&
    (below.length === 0 || ackMinOrder) &&
    (mode === '线上' || file.trim())

  return (
    <div className="flex flex-col gap-4">
      <PageBar title="发起合同" order={o} onBack={onBack} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-4">
          <OrderInfoCard order={o} amountLabel="合同金额" showLines />

          {below.length > 0 && (
            <div role="alert" className="flex flex-col gap-2 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
              <span className="flex items-center gap-2 font-medium">
                <AlertTriangle className="size-4 shrink-0" aria-hidden />
                以下商品数量低于上架单约定的起订量
              </span>
              <ul className="flex flex-col gap-0.5 pl-6">
                {below.map((l) => (
                  <li key={l.code}>
                    {l.name}：订购 {l.quantity.toLocaleString()} {l.unit}，起订 {l.minOrder?.toLocaleString()} {l.unit}
                  </li>
                ))}
              </ul>
              <label className="flex cursor-pointer items-center gap-2 pl-6">
                <input type="checkbox" checked={ackMinOrder} onChange={(e) => setAckMinOrder(e.target.checked)} className="size-3.5 accent-[#1890ff]" />
                已与买方协商一致，按实际数量签订合同
              </label>
            </div>
          )}

          <Card title="签署方式">
            <div role="radiogroup" aria-label="签署方式" className="flex flex-col gap-3 sm:flex-row">
              <ModeOption active={mode === '线上'} icon={FileSignature} title="线上电子签" desc="由平台生成电子合同，双方通过电子签署入口在线完成电子签章，签署完成后自动归档。" onClick={() => setMode('线上')} />
              <ModeOption active={mode === '线下'} icon={FileText} title="线下纸质签" desc="双方线下签订纸质合同，商家上传盖章扫描件并可登记纸质合同编号，买方在线确认后合同生效。" onClick={() => setMode('线下')} />
            </div>
            <p className="text-xs leading-5 text-muted-foreground">
              合同编号 <span className="font-mono text-foreground">{no}</span> 由系统生成，合同模板「{template.name}」按订单履约方式自动匹配，金额、税率、标的均取自订单，无需重复填写。
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              {mode === '线上' ? (
                <div className="sm:col-span-2">
                  <DialogField label="电子签署入口" hint="发起后双方签署人在电子签平台完成实名与签章，签署人信息由平台在签署时采集">
                    <div className="flex flex-col gap-3 rounded border border-dashed border-[#1890ff]/40 bg-[#1890ff]/5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <span className="flex items-start gap-2 text-sm">
                        <FileSignature className="mt-0.5 size-4 shrink-0 text-[#1890ff]" aria-hidden />
                        <span className="flex flex-col gap-0.5">
                          <span className="font-medium">电子合同 {no}</span>
                          <span className="text-xs text-muted-foreground">点击右侧「发起线上签署」后，签署入口将同步推送给买方 {o.buyer}</span>
                        </span>
                      </span>
                      <Button className={PRIMARY_BTN} size="sm" disabled={!valid} onClick={() => onSubmit({ no: no.trim(), mode, template: template.name, signer: '', phone: '', signedAt: '', file: '', note })}>
                        发起线上签署
                      </Button>
                    </div>
                  </DialogField>
                </div>
              ) : (
                <>
                  <DialogField label="自定义合同编号" hint="选填：双方纸质合同上的编号，便于与系统编号对照">
                    <DialogInput label="自定义合同编号" value={customNo} onChange={setCustomNo} placeholder="如 GS-2024-1028-01" />
                  </DialogField>
                  <DialogField label="合同扫描件" required hint="支持 PDF / JPG / PNG，需含双方盖章页">
                    {file ? (
                      <div className="flex h-9 items-center justify-between rounded border border-border bg-background px-3 text-sm">
                        <span className="flex min-w-0 items-center gap-2">
                          <FileText className="size-4 shrink-0 text-muted-foreground" />
                          <span className="truncate">{file}</span>
                        </span>
                        <button type="button" className="text-xs text-muted-foreground hover:text-foreground" onClick={() => setFile('')}>
                          移除
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setFile(`${no || '合同'}-盖章扫描件.pdf`)}
                        className="flex h-9 items-center justify-center gap-2 rounded border border-dashed border-border text-sm text-muted-foreground hover:border-[#1890ff] hover:text-[#1890ff]"
                      >
                        <Upload className="size-4" />
                        上传扫描件
                      </button>
                    )}
                  </DialogField>
                </>
              )}
              <div className="sm:col-span-2">
                <DialogField label="备注">
                  <textarea aria-label="备注" value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="补充合同约定、交付要求等" className={TEXTAREA_CLS} />
                </DialogField>
              </div>
            </div>
          </Card>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card title="合同摘要">
            <InfoGrid
              cols={2}
              rows={[
                ['合同编号', <span key="no" className="font-mono">{no || '—'}</span>],
                ['签署方式', mode === '线上' ? '线上电子签' : '线下纸质签'],
                ...(mode === '线下' ? ([['自定义编号', customNo.trim() || '—']] as [string, React.ReactNode][]) : []),
                ['合同模板', template.name],
                ['标的', goodsSummary(lines)],
                ['履约方式', '货款并行'],
                ['税率', taxText],
                ['起订量校验', below.length ? <span key="mo" className="text-amber-700">{below.length} 项未达</span> : '全部达标'],
              ]}
            />
            <div className="flex flex-col gap-1 border-t border-border pt-3">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-muted-foreground">合同金额</span>
                <span className="text-lg font-semibold tabular-nums">{fmtMoney(amount)}</span>
              </div>
              {tax > 0 && (
                <div className="flex items-baseline justify-between text-xs text-muted-foreground">
                  <span>其中税额</span>
                  <span className="tabular-nums">{fmtMoney(tax)}</span>
                </div>
              )}
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {mode === '线上' ? '发起后合同状态为「待签署」，买方完成电子签后自动变为「已签署」。' : '登记后合同状态为「待签署」，买方核对扫描件并确认后变为「已签署」。'}
            </p>
            <div className="flex flex-col gap-2">
              <Button
                className={PRIMARY_BTN}
                disabled={!valid}
                onClick={() =>
                  onSubmit({
                    no: no.trim(),
                    mode,
                    template: template.name,
                    signer: '',
                    phone: '',
                    signedAt: '',
                    customNo: mode === '线下' ? customNo.trim() || undefined : undefined,
                    file: mode === '线下' ? file : '',
                    note,
                  })
                }
              >
                {mode === '线上' ? '发起线上签署' : '登记线下合同'}
              </Button>
              <Button variant="outline" onClick={onBack}>
                取消
              </Button>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  )
}
