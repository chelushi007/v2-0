'use client'

import { useState } from 'react'
import { Download, Paperclip, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Select } from '@/components/shop-form-fields'
import { Modal, PRIMARY_BTN, Tag } from '@/components/goods-list'
import { FilterRow } from '@/components/orders-shared'
import type { Meta, OpsLog } from '@/lib/ops-data'

export const OPS_INPUT =
  'h-9 min-w-0 flex-1 rounded border border-border bg-background px-3 text-sm placeholder:text-xs placeholder:text-muted-foreground/60 focus:border-[#1890ff] focus:outline-none'

export function MetaTag({ meta }: { meta: Meta }) {
  return <Tag className={meta.cls}>{meta.label}</Tag>
}

/** 列表页通用筛选面板：关键字 + 任意下拉 + 日期范围 */
export function OpsFilterPanel({
  keyword,
  keywordLabel,
  keywordPlaceholder,
  onKeyword,
  selects,
  date,
  onDate,
  dateLabel = '创建时间',
  onSearch,
  onReset,
  action,
}: {
  keyword: string
  keywordLabel: string
  keywordPlaceholder: string
  onKeyword: (v: string) => void
  selects: { label: string; value: string; options: string[]; onChange: (v: string) => void }[]
  date?: { from: string; to: string }
  onDate?: (d: { from: string; to: string }) => void
  dateLabel?: string
  onSearch: () => void
  onReset: () => void
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-4 rounded-md border border-border bg-card p-5">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <FilterRow label={keywordLabel}>
          <input
            aria-label={keywordLabel}
            value={keyword}
            placeholder={keywordPlaceholder}
            onChange={(e) => onKeyword(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) onSearch()
            }}
            className={OPS_INPUT}
          />
        </FilterRow>
        {selects.map((s) => (
          <FilterRow key={s.label} label={s.label}>
            <Select label={s.label} placeholder="全部" value={s.value} options={s.options} onChange={s.onChange} />
          </FilterRow>
        ))}
        {date && onDate && (
          <FilterRow label={dateLabel}>
            <input
              type="date"
              aria-label={`${dateLabel}开始`}
              value={date.from}
              max={date.to || undefined}
              onChange={(e) => onDate({ ...date, from: e.target.value })}
              className="h-9 min-w-0 flex-1 rounded border border-border bg-background px-2 text-sm"
            />
            <span className="text-xs text-muted-foreground">至</span>
            <input
              type="date"
              aria-label={`${dateLabel}结束`}
              value={date.to}
              min={date.from || undefined}
              onChange={(e) => onDate({ ...date, to: e.target.value })}
              className="h-9 min-w-0 flex-1 rounded border border-border bg-background px-2 text-sm"
            />
          </FilterRow>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Button className={PRIMARY_BTN} onClick={onSearch}>
          <Search data-icon="inline-start" />
          查询
        </Button>
        <Button variant="outline" onClick={onReset}>
          重置
        </Button>
        {action && <div className="ml-auto flex items-center gap-2">{action}</div>}
      </div>
    </div>
  )
}

export function ExportButton({ count, label = '导出', onExport }: { count: number; label?: string; onExport: () => void }) {
  return (
    <Button variant="outline" size="sm" disabled={count === 0} onClick={onExport} title={count ? `导出当前筛选结果 ${count} 条` : '没有可导出的数据'}>
      <Download data-icon="inline-start" />
      {label}
    </Button>
  )
}

export function LogList({ items, emptyText = '暂无记录' }: { items: OpsLog[]; emptyText?: string }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{emptyText}</p>
  return (
    <ol className="flex flex-col gap-3">
      {[...items].reverse().map((e, i) => (
        <li key={`${e.at}-${i}`} className="flex gap-3 text-sm">
          <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', i === 0 ? 'bg-[#1890ff]' : 'bg-border')} aria-hidden />
          <div className="flex min-w-0 flex-col">
            <span>
              {e.label}
              <span className="ml-2 text-xs text-muted-foreground">{e.by}</span>
            </span>
            {e.note && <span className="text-xs text-muted-foreground">{e.note}</span>}
            <span className="font-mono text-[11px] text-muted-foreground">{e.at}</span>
          </div>
        </li>
      ))}
    </ol>
  )
}

export function Section({ title, children, extra }: { title: string; children: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <section className="flex flex-col rounded-md border border-border bg-card">
      <header className="flex items-center justify-between border-b border-border px-5 py-3">
        <h2 className="text-sm font-medium">{title}</h2>
        {extra}
      </header>
      <div className="p-5">{children}</div>
    </section>
  )
}

export function Grid({ rows, cols = 3 }: { rows: [string, React.ReactNode][]; cols?: 2 | 3 }) {
  return (
    <dl className={cn('grid gap-x-6 gap-y-3 text-sm', cols === 3 ? 'sm:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2')}>
      {rows.map(([k, v]) => (
        <div key={k} className="flex flex-col gap-0.5">
          <dt className="text-xs text-muted-foreground">{k}</dt>
          <dd className="min-w-0 break-words">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

export function RiskList({ risks }: { risks: string[] }) {
  if (risks.length === 0) return <p className="text-xs text-emerald-700">系统预检未发现风险项</p>
  return (
    <ul className="flex flex-col gap-1.5">
      {risks.map((r) => (
        <li key={r} className="flex items-start gap-2 rounded border border-red-200 bg-red-50 px-3 py-1.5 text-xs text-red-700">
          <span className="mt-0.5 size-1.5 shrink-0 rounded-full bg-red-500" aria-hidden />
          {r}
        </li>
      ))}
    </ul>
  )
}

/** 审核结论弹窗：通过 / 驳回 + 意见 */
export function ReviewDialog({
  title,
  summary,
  defaultPass = true,
  requireOpinionOnReject = true,
  onClose,
  onSubmit,
}: {
  title: string
  summary: React.ReactNode
  defaultPass?: boolean
  requireOpinionOnReject?: boolean
  onClose: () => void
  onSubmit: (pass: boolean, opinion: string, files: string[]) => void
}) {
  const [pass, setPass] = useState(defaultPass)
  const [opinion, setOpinion] = useState('')
  const [files, setFiles] = useState<string[]>([])
  const invalid = !pass && requireOpinionOnReject && !opinion.trim()
  return (
    <Modal
      title={title}
      titleId="ops-review-title"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            取消
          </Button>
          <Button className={pass ? PRIMARY_BTN : 'bg-red-600 hover:bg-red-600/90'} disabled={invalid} onClick={() => onSubmit(pass, opinion.trim(), pass ? [] : files)}>
            {pass ? '确认通过' : '确认驳回'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="rounded-md bg-muted/40 px-4 py-3 text-sm">{summary}</div>
        <div className="flex gap-2" role="radiogroup" aria-label="审核结论">
          {[
            [true, '通过'],
            [false, '驳回'],
          ].map(([v, label]) => (
            <button
              key={String(v)}
              type="button"
              role="radio"
              aria-checked={pass === v}
              onClick={() => setPass(v as boolean)}
              className={cn(
                'flex-1 rounded-md border px-3 py-2 text-sm',
                pass === v ? (v ? 'border-[#1890ff] bg-[#1890ff]/5 text-[#1890ff]' : 'border-red-500 bg-red-50 text-red-700') : 'border-border text-muted-foreground hover:bg-muted/40',
              )}
            >
              {label as string}
            </button>
          ))}
        </div>
        <label className="flex flex-col gap-1.5 text-sm">
          <span>
            审核意见
            {!pass && requireOpinionOnReject && <span className="ml-1 text-red-600">*</span>}
          </span>
          <textarea
            value={opinion}
            onChange={(e) => setOpinion(e.target.value)}
            rows={3}
            placeholder={pass ? '可选，填写通过说明' : '请说明驳回原因，将同步通知申请方'}
            className="rounded border border-border bg-background px-3 py-2 text-sm focus:border-[#1890ff] focus:outline-none"
          />
        </label>
        {!pass && <AttachmentUpload files={files} onChange={setFiles} hint="可上传整改说明、截图等佐证材料，随驳回结果一并发送给申请方" />}
      </div>
    </Modal>
  )
}

/** 附件上传（原型：仅记录文件名） */
export function AttachmentUpload({ files, onChange, hint, max = 5 }: { files: string[]; onChange: (files: string[]) => void; hint?: string; max?: number }) {
  const inputId = `ops-attach-${hint?.length ?? 0}`
  return (
    <div className="flex flex-col gap-2 text-sm">
      <div className="flex items-center justify-between">
        <span>
          附件 <span className="text-xs text-muted-foreground">（{files.length}/{max}）</span>
        </span>
        <label
          htmlFor={inputId}
          className={cn(
            'flex h-7 cursor-pointer items-center gap-1 rounded border border-border px-2.5 text-xs hover:bg-muted/40',
            files.length >= max && 'pointer-events-none opacity-50',
          )}
        >
          <Paperclip className="size-3.5" aria-hidden />
          上传附件
        </label>
        <input
          id={inputId}
          type="file"
          multiple
          accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx"
          className="sr-only"
          onChange={(e) => {
            const names = Array.from(e.target.files ?? []).map((f) => f.name)
            onChange([...files, ...names.filter((n) => !files.includes(n))].slice(0, max))
            e.target.value = ''
          }}
        />
      </div>
      {files.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {files.map((f) => (
            <li key={f} className="flex items-center gap-2 rounded border border-border bg-muted/30 px-2.5 py-1.5 text-xs">
              <Paperclip className="size-3 shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0 flex-1 truncate">{f}</span>
              <button type="button" aria-label={`移除 ${f}`} onClick={() => onChange(files.filter((x) => x !== f))} className="text-muted-foreground hover:text-red-600">
                <X className="size-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        hint && <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>
      )}
    </div>
  )
}

/** 只读附件列表 */
export function FileTags({ files }: { files?: string[] }) {
  if (!files || files.length === 0) return <span className="text-muted-foreground">—</span>
  return (
    <span className="flex flex-wrap gap-1">
      {files.map((f) => (
        <Tag key={f} className="bg-muted text-foreground ring-border">
          <Paperclip className="mr-1 size-3" aria-hidden />
          {f}
        </Tag>
      ))}
    </span>
  )
}

/** 简单横向条形图（无第三方依赖） */
export function Bars({ data, unit, color = 'bg-[#1890ff]', ranked = false }: { data: { label: string; value: number; sub?: string }[]; unit?: string; color?: string; ranked?: boolean }) {
  const max = Math.max(1, ...data.map((d) => d.value))
  return (
    <ul className="flex flex-col gap-2.5">
      {data.map((d, i) => (
        <li key={d.label} className="flex items-center gap-3 text-xs">
          {ranked && (
            <span
              className={cn(
                'flex size-5 shrink-0 items-center justify-center rounded text-[11px] font-medium tabular-nums',
                i < 3 ? 'bg-[#1890ff] text-primary-foreground' : 'bg-muted text-muted-foreground',
              )}
              aria-label={`第 ${i + 1} 名`}
            >
              {i + 1}
            </span>
          )}
          <span className="w-28 shrink-0 truncate text-muted-foreground" title={d.label}>
            {d.label}
          </span>
          <span className="flex h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
            <span className={cn('h-full rounded-full', color)} style={{ width: `${(d.value / max) * 100}%` }} />
          </span>
          <span className="w-20 shrink-0 text-right tabular-nums">
            {d.value.toLocaleString()}
            {unit}
            {d.sub && <span className="ml-1 text-muted-foreground">{d.sub}</span>}
          </span>
        </li>
      ))}
    </ul>
  )
}

/** 简单柱状趋势图 */
export function Columns({ data, valueKey, label }: { data: { week: string; gmv: number; orders: number }[]; valueKey: 'gmv' | 'orders'; label: string }) {
  const max = Math.max(1, ...data.map((d) => d[valueKey]))
  return (
    <figure className="flex flex-col gap-2">
      <div className="flex h-40 items-end gap-2">
        {data.map((d) => (
          <div key={d.week} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
            <span className="text-[10px] tabular-nums text-muted-foreground">{d[valueKey]}</span>
            <span
              className="w-full rounded-t bg-[#1890ff]/80"
              style={{ height: `${(d[valueKey] / max) * 85}%` }}
              aria-label={`${d.week} ${label} ${d[valueKey]}`}
            />
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        {data.map((d) => (
          <span key={d.week} className="flex-1 text-center font-mono text-[10px] text-muted-foreground">
            {d.week}
          </span>
        ))}
      </div>
    </figure>
  )
}
