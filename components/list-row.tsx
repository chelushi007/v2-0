'use client'

import type React from 'react'
import { cn } from '@/lib/utils'

/** 列表序号列宽度 */
export const INDEX_WIDTH = '48px'

const px = (v: string) => {
  const m = /([\d.]+)px/.exec(v)
  return m ? Number(m[1]) : 0
}

/**
 * 按网格列宽模板计算一行内容所需的最小像素宽度：
 * 固定列取其像素值，minmax 列取其下限，再加列间距（gap-3）与左右内边距（px-4）。
 */
export function templateMinWidth(template: string, indexed = true) {
  const tracks = template.trim().split(/\s+(?![^(]*\))/).filter(Boolean)
  const sum = tracks.reduce((s, t) => {
    const mm = /^minmax\(\s*([^,]+),/.exec(t)
    return s + px(mm ? mm[1] : t)
  }, 0)
  const n = tracks.length + (indexed ? 1 : 0)
  return sum + (indexed ? px(INDEX_WIDTH) : 0) + 12 * Math.max(n - 1, 0) + 32
}

/** 含固定操作列的列表最小宽度（CSS 长度），不低于调用方给定的 minWidth */
export function listMinWidth(template: string, actionWidth: string, minWidth = '0px', indexed = true) {
  const need = templateMinWidth(template, indexed) + px(actionWidth) + 33
  return `max(${minWidth}, ${need}px)`
}

/**
 * 手写网格列表的行原语：首列序号、末列操作固定在右侧（横向滚动时不随内容移动）。
 * template 为除序号 / 操作列以外的列宽；action 传入操作单元格内容。
 */
export function ListRow({
  template,
  index,
  action,
  actionWidth = '150px',
  header,
  className,
  children,
}: {
  template: string
  /** 行序号；表头传 'header' 显示「序号」 */
  index?: number | 'header'
  action?: React.ReactNode
  actionWidth?: string
  header?: boolean
  className?: string
  children: React.ReactNode
}) {
  const stickyCls =
    'sticky right-0 z-[1] flex shrink-0 items-center border-l border-border px-4 shadow-[-8px_0_12px_-10px_rgba(0,0,0,0.25)]'
  return (
    <div
      className={cn(
        'group flex items-stretch',
        header ? 'border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground' : 'border-b border-border text-sm last:border-0',
        className,
      )}
    >
      <div
        className={cn('grid min-w-0 flex-1 items-center gap-3 px-4', header ? 'py-2.5' : 'py-3 group-hover:bg-muted/30')}
        style={{ gridTemplateColumns: (index !== undefined ? `${INDEX_WIDTH} ` : '') + template }}
      >
        {index !== undefined && (
          <span className={cn('text-center', index !== 'header' && 'text-xs tabular-nums text-muted-foreground')}>
            {index === 'header' ? '序号' : index}
          </span>
        )}
        {children}
      </div>
      {action !== undefined && (
        <div className={cn(stickyCls, header ? 'bg-[#f5f6f8] py-2.5' : 'bg-card py-3 group-hover:bg-[#f7f8fa]')} style={{ width: actionWidth }}>
          <div className="min-w-0 flex-1">{action}</div>
        </div>
      )}
    </div>
  )
}

