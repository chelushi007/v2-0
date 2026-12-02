'use client'

import { useState } from 'react'
import { ArrowLeft, Ban, Eye, Pencil, Plus, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { DialogField, DialogInput, Modal, PRIMARY_BTN } from '@/components/goods-list'
import { Toast } from '@/components/orders-shared'
import { Select, regionTree } from '@/components/shop-form-fields'
import {
  addBanTemplate,
  banAreaKey,
  banAreaLabel,
  removeBanTemplate,
  updateBanTemplate,
  useBanTemplates,
  type BanArea,
  type BanTemplate,
} from '@/lib/ban-templates'

type Draft = { name: string; desc: string; areas: BanArea[] }

const emptyDraft = (): Draft => ({ name: '', desc: '', areas: [] })

function AreaChip({ area, onRemove }: { area: BanArea; onRemove?: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded bg-red-50 px-1.5 text-[11px] leading-5 text-red-600 ring-1 ring-inset ring-red-200">
      {banAreaLabel(area)}
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label={`移除 ${banAreaLabel(area)}`} className="rounded hover:bg-red-100">
          <X className="size-3" aria-hidden />
        </button>
      )}
    </span>
  )
}

/** 禁售模板管理：商家维护区域禁售模板，发布商品 / 上架 / 委托时引用带入禁售地区；入口在商品管理列表 */
export function BanTemplatePage({ onBack }: { onBack?: () => void }) {
  const templates = useBanTemplates()
  const [editor, setEditor] = useState<{ id?: string; draft: Draft } | null>(null)
  const [viewing, setViewing] = useState<BanTemplate | null>(null)
  const [removing, setRemoving] = useState<BanTemplate | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const notify = (m: string) => {
    setToast(m)
    window.setTimeout(() => setToast(null), 2500)
  }

  const openCreate = () => setEditor({ draft: emptyDraft() })
  const openEdit = (t: BanTemplate) => setEditor({ id: t.id, draft: { name: t.name, desc: t.desc, areas: [...t.areas] } })

  const save = () => {
    if (!editor) return
    const { id, draft } = editor
    const input = { name: draft.name.trim(), desc: draft.desc.trim(), areas: draft.areas }
    if (id) {
      updateBanTemplate(id, input)
      notify(`已保存禁售模板「${input.name}」`)
    } else {
      addBanTemplate(input)
      notify(`已新建禁售模板「${input.name}」`)
    }
    setEditor(null)
  }

  return (
    <div className="flex flex-col gap-4">
      {onBack && (
        <div>
          <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-sm text-[#1890ff] hover:underline">
            <ArrowLeft className="size-4" aria-hidden />
            返回商品管理
          </button>
        </div>
      )}

      <div className="flex flex-col gap-3 rounded-md border border-border bg-card p-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">共 {templates.length} 个模板</span>
          <Button size="sm" className={PRIMARY_BTN} onClick={openCreate}>
            <Plus className="size-4" aria-hidden />
            新建禁售模板
          </Button>
        </div>

        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full min-w-[860px] table-fixed text-sm">
            <colgroup>
              <col className="w-[6%]" />
              <col className="w-[18%]" />
              <col className="w-[22%]" />
              <col className="w-[28%]" />
              <col className="w-[13%]" />
              <col className="w-[13%]" />
            </colgroup>
            <thead className="bg-muted/50 text-xs text-muted-foreground">
              <tr className="[&>th]:h-10 [&>th]:px-4 [&>th]:text-left [&>th]:font-medium">
                <th>序号</th>
                <th>模板名称</th>
                <th>说明</th>
                <th>禁售地区</th>
                <th>创建时间</th>
                <th className="text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {templates.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-14 text-center text-sm text-muted-foreground">
                    <Ban className="mx-auto mb-2 size-6 text-muted-foreground/60" aria-hidden />
                    暂无禁售模板
                  </td>
                </tr>
              )}
              {templates.map((t, i) => (
                <tr key={t.id} className="align-top transition-colors hover:bg-muted/30 [&>td]:px-4 [&>td]:py-3">
                  <td className="tabular-nums text-muted-foreground">{i + 1}</td>
                  <td>
                    <span className="block truncate font-medium text-foreground" title={t.name}>
                      {t.name}
                    </span>
                  </td>
                  <td>
                    <span className="block truncate text-muted-foreground" title={t.desc}>
                      {t.desc || '—'}
                    </span>
                  </td>
                  <td>
                    <span className="flex flex-wrap gap-1">
                      {t.areas.slice(0, 4).map((a) => (
                        <AreaChip key={banAreaKey(a)} area={a} />
                      ))}
                      {t.areas.length > 4 && <span className="text-xs text-muted-foreground">等 {t.areas.length} 个地区</span>}
                    </span>
                  </td>
                  <td className="tabular-nums text-muted-foreground">{t.createdAt}</td>
                  <td>
                    <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-xs">
                      <Action icon={Eye} onClick={() => setViewing(t)}>
                        查看
                      </Action>
                      <Action icon={Pencil} onClick={() => openEdit(t)}>
                        编辑
                      </Action>
                      <Action icon={Trash2} danger onClick={() => setRemoving(t)}>
                        删除
                      </Action>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {viewing && (
        <Modal
          title="禁售模板详情"
          titleId="ban-detail-title"
          width="max-w-[600px]"
          onClose={() => setViewing(null)}
          footer={
            <>
              <Button variant="outline" size="sm" onClick={() => setViewing(null)}>
                关闭
              </Button>
              <Button
                size="sm"
                className={PRIMARY_BTN}
                onClick={() => {
                  openEdit(viewing)
                  setViewing(null)
                }}
              >
                <Pencil className="size-3.5" aria-hidden />
                编辑
              </Button>
            </>
          }
        >
          <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            {(
              [
                ['模板编号', <span key="id" className="font-mono">{viewing.id}</span>],
                ['模板名称', viewing.name],
                ['创建时间', viewing.createdAt],
                ['更新时间', viewing.updatedAt],
                ['说明', viewing.desc || '—'],
              ] as [string, React.ReactNode][]
            ).map(([k, v]) => (
              <div key={k} className="flex flex-col gap-0.5">
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className="text-foreground">{v}</dd>
              </div>
            ))}
          </dl>
          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-medium text-foreground">禁售地区（{viewing.areas.length}）</h3>
            <div className="flex flex-wrap gap-1.5 rounded-md bg-muted/40 px-3 py-2">
              {viewing.areas.map((a) => (
                <AreaChip key={banAreaKey(a)} area={a} />
              ))}
            </div>
          </section>
        </Modal>
      )}

      {editor && (
        <TemplateEditor
          editing={Boolean(editor.id)}
          draft={editor.draft}
          onChange={(d) => setEditor({ ...editor, draft: d })}
          onClose={() => setEditor(null)}
          onSave={save}
          nameTaken={templates.some((t) => t.id !== editor.id && t.name === editor.draft.name.trim())}
        />
      )}

      {removing && (
        <Modal
          title="删除禁售模板"
          titleId="ban-remove-title"
          onClose={() => setRemoving(null)}
          footer={
            <>
              <Button variant="outline" size="sm" onClick={() => setRemoving(null)}>
                取消
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => {
                  removeBanTemplate(removing.id)
                  notify(`已删除禁售模板「${removing.name}」`)
                  setRemoving(null)
                }}
              >
                确认删除
              </Button>
            </>
          }
        >
          <p className="text-sm">确定删除「{removing.name}」？已引用该模板的商品禁售设置不受影响，删除后不可恢复。</p>
        </Modal>
      )}

      <Toast message={toast} />
    </div>
  )
}

function Action({ icon: Icon, danger, onClick, children }: { icon: typeof Pencil; danger?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={cn('inline-flex items-center gap-1 hover:underline', danger ? 'text-red-600' : 'text-[#1890ff]')}>
      <Icon className="size-3.5" aria-hidden />
      {children}
    </button>
  )
}

function TemplateEditor({
  editing,
  draft,
  nameTaken,
  onChange,
  onClose,
  onSave,
}: {
  editing: boolean
  draft: Draft
  nameTaken: boolean
  onChange: (d: Draft) => void
  onClose: () => void
  onSave: () => void
}) {
  const [pick, setPick] = useState<{ province: string; city: string }>({ province: '', city: '' })
  const ok = draft.name.trim().length > 0 && !nameTaken && draft.areas.length > 0

  const addArea = () => {
    if (!pick.province) return
    const area: BanArea = pick.city ? { province: pick.province, city: pick.city } : { province: pick.province }
    const key = banAreaKey(area)
    // 整省禁售时移除该省下已单独添加的城市；添加城市时若整省已禁售则忽略
    if (draft.areas.some((a) => banAreaKey(a) === key || (!a.city && a.province === area.province))) return
    const rest = area.city ? draft.areas : draft.areas.filter((a) => a.province !== area.province)
    onChange({ ...draft, areas: [...rest, area] })
    setPick({ province: '', city: '' })
  }
  const removeArea = (key: string) => onChange({ ...draft, areas: draft.areas.filter((a) => banAreaKey(a) !== key) })

  return (
    <Modal
      title={editing ? '编辑禁售模板' : '新建禁售模板'}
      titleId="ban-editor-title"
      width="max-w-[640px]"
      onClose={onClose}
      footer={
        <>
          <span className="mr-auto text-xs text-muted-foreground">
            {draft.areas.length > 0 ? `已选 ${draft.areas.length} 个禁售地区` : '请至少添加一个禁售地区'}
          </span>
          <Button variant="outline" size="sm" onClick={onClose}>
            取消
          </Button>
          <Button size="sm" className={PRIMARY_BTN} disabled={!ok} onClick={onSave}>
            {editing ? '保存' : '创建模板'}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <DialogField label="模板名称" required hint={nameTaken ? '已存在同名模板' : undefined}>
          <DialogInput label="模板名称" value={draft.name} onChange={(v) => onChange({ ...draft, name: v })} placeholder="如 仅限华东" invalid={draft.name !== '' && nameTaken} />
        </DialogField>
        <DialogField label="说明">
          <DialogInput label="说明" value={draft.desc} onChange={(v) => onChange({ ...draft, desc: v })} placeholder="选填，便于识别模板用途" />
        </DialogField>
      </div>

      <DialogField label="添加禁售地区" required hint="可选择整省禁售，或精确到地级市">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex w-40">
            <Select label="省份" placeholder="选择省份" value={pick.province} options={Object.keys(regionTree)} onChange={(province) => setPick({ province, city: '' })} />
          </div>
          <div className="flex w-40">
            <Select
              label="城市"
              placeholder={pick.province ? '全省' : '先选择省份'}
              value={pick.city}
              options={pick.province ? Object.keys(regionTree[pick.province]) : []}
              onChange={(city) => setPick((p) => ({ ...p, city }))}
              disabled={!pick.province}
            />
          </div>
          <Button type="button" variant="outline" size="sm" onClick={addArea} disabled={!pick.province}>
            <Plus className="size-3.5" aria-hidden />
            添加
          </Button>
        </div>
      </DialogField>

      <DialogField label="已选禁售地区">
        {draft.areas.length === 0 ? (
          <p className="rounded-md bg-muted/40 px-3 py-2 text-xs text-muted-foreground">尚未添加禁售地区</p>
        ) : (
          <div className="flex flex-wrap gap-1.5 rounded-md border border-border px-3 py-2">
            {draft.areas.map((a) => (
              <AreaChip key={banAreaKey(a)} area={a} onRemove={() => removeArea(banAreaKey(a))} />
            ))}
          </div>
        )}
      </DialogField>
    </Modal>
  )
}
