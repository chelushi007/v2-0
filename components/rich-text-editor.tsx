'use client'

import { useEffect, useRef, useState } from 'react'
import { Bold, Heading2, Image as ImageIcon, Italic, List, ListOrdered, Minus, Underline } from 'lucide-react'
import { cn } from '@/lib/utils'

type Props = {
  value: string
  onChange: (html: string) => void
  placeholder?: string
  minHeight?: number
  maxLength?: number
}

const TOOLS: { cmd: string; label: string; icon: typeof Bold; arg?: string }[] = [
  { cmd: 'bold', label: '加粗', icon: Bold },
  { cmd: 'italic', label: '斜体', icon: Italic },
  { cmd: 'underline', label: '下划线', icon: Underline },
  { cmd: 'formatBlock', label: '小标题', icon: Heading2, arg: 'h3' },
  { cmd: 'insertUnorderedList', label: '项目符号', icon: List },
  { cmd: 'insertOrderedList', label: '编号列表', icon: ListOrdered },
  { cmd: 'insertHorizontalRule', label: '分割线', icon: Minus },
]

/** 轻量图文编辑器：支持加粗 / 斜体 / 标题 / 列表 / 插图，输出 HTML，用于店铺简介与商品详情 */
export function RichTextEditor({ value, onChange, placeholder = '请输入内容', minHeight = 180, maxLength }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [focused, setFocused] = useState(false)
  const [textLength, setTextLength] = useState(0)

  // 仅在外部值与编辑器内容不一致时回填，避免打断输入光标
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (el.innerHTML !== value) el.innerHTML = value
    setTextLength(el.textContent?.length ?? 0)
  }, [value])

  const emit = () => {
    const el = ref.current
    if (!el) return
    setTextLength(el.textContent?.length ?? 0)
    onChange(el.innerHTML === '<br>' ? '' : el.innerHTML)
  }

  const exec = (cmd: string, arg?: string) => {
    ref.current?.focus()
    document.execCommand(cmd, false, arg)
    emit()
  }

  const insertImage = (file: File) => {
    const reader = new FileReader()
    reader.onload = () => {
      ref.current?.focus()
      document.execCommand(
        'insertHTML',
        false,
        `<figure class="rt-figure"><img src="${reader.result}" alt="${file.name}" /><figcaption>${file.name.replace(/\.[^.]+$/, '')}</figcaption></figure><p><br/></p>`,
      )
      emit()
    }
    reader.readAsDataURL(file)
  }

  const isEmpty = textLength === 0 && !value.includes('<img')
  const overLimit = maxLength !== undefined && textLength > maxLength

  return (
    <div
      className={cn(
        'flex flex-col overflow-hidden rounded border bg-background transition-colors',
        focused ? 'border-[#1890ff] ring-2 ring-[#1890ff]/20' : 'border-border',
      )}
    >
      <div className="flex flex-wrap items-center gap-0.5 border-b border-border bg-muted/40 px-1.5 py-1" role="toolbar" aria-label="格式工具栏">
        {TOOLS.map((t) => (
          <button
            key={t.cmd + (t.arg ?? '')}
            type="button"
            title={t.label}
            aria-label={t.label}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec(t.cmd, t.arg)}
            className="flex size-7 items-center justify-center rounded text-muted-foreground hover:bg-background hover:text-foreground"
          >
            <t.icon className="size-4" aria-hidden />
          </button>
        ))}
        <span className="mx-1 h-4 w-px bg-border" aria-hidden />
        <button
          type="button"
          title="插入图片"
          aria-label="插入图片"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => fileRef.current?.click()}
          className="flex h-7 items-center gap-1 rounded px-1.5 text-xs text-muted-foreground hover:bg-background hover:text-foreground"
        >
          <ImageIcon className="size-4" aria-hidden />
          插入图片
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) insertImage(f)
            e.target.value = ''
          }}
        />
      </div>
      <div className="relative">
        {isEmpty && (
          <span className="pointer-events-none absolute left-3 top-2.5 text-xs text-muted-foreground/60">{placeholder}</span>
        )}
        <div
          ref={ref}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label={placeholder}
          onInput={emit}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={{ minHeight }}
          className="rich-text px-3 py-2 text-sm leading-relaxed text-foreground outline-none"
        />
      </div>
      {maxLength !== undefined && (
        <div className={cn('flex justify-end border-t border-border px-3 py-1 text-xs tabular-nums', overLimit ? 'text-destructive' : 'text-muted-foreground')}>
          {textLength}/{maxLength}
        </div>
      )}
    </div>
  )
}

/** 只读渲染富文本 HTML（详情页用） */
export function RichTextView({ html, empty = '暂无内容', className }: { html?: string; empty?: string; className?: string }) {
  if (!html || html.replace(/<[^>]+>/g, '').trim() === '' && !html.includes('<img')) {
    return <p className={cn('text-sm text-muted-foreground', className)}>{empty}</p>
  }
  return <div className={cn('rich-text text-sm leading-relaxed text-foreground', className)} dangerouslySetInnerHTML={{ __html: html }} />
}
