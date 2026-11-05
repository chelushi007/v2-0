'use client'

import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'

export type ExportColumn<T> = { label: string; value: (row: T) => string | number | undefined | null }

/** 将列表导出为 CSV（带 BOM，Excel 可直接打开） */
export function exportCsv<T>(filename: string, columns: ExportColumn<T>[], rows: T[]) {
  const escape = (v: unknown) => {
    const s = v === undefined || v === null ? '' : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const lines = [columns.map((c) => escape(c.label)).join(','), ...rows.map((r) => columns.map((c) => escape(c.value(r))).join(','))]
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${filename}_${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

/** 列表页通用导出按钮：导出当前筛选结果 */
export function ExportButton<T>({
  filename,
  columns,
  rows,
  label = '导出',
  size = 'sm',
}: {
  filename: string
  columns: ExportColumn<T>[]
  rows: T[]
  label?: string
  size?: 'sm' | 'default'
}) {
  return (
    <Button
      variant="outline"
      size={size}
      disabled={rows.length === 0}
      onClick={() => exportCsv(filename, columns, rows)}
      title={rows.length === 0 ? '当前没有可导出的数据' : `导出当前 ${rows.length} 条`}
    >
      <Download data-icon="inline-start" />
      {label}
    </Button>
  )
}
