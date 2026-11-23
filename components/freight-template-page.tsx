'use client'

import { useState } from 'react'
import { ArrowLeft, Copy, Pencil, Plus, Power, Star, Store, Trash2, Truck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { DialogField, DialogInput, Modal, PRIMARY_BTN, Tag } from '@/components/goods-list'
import { Toast } from '@/components/orders-shared'
import {
  FREIGHT_MODES,
  EMPTY_FREIGHT,
  addFreightTemplate,
  duplicateFreightTemplate,
  freightRuleOk,
  freightRuleText,
  removeFreightTemplate,
  setDefaultFreightTemplate,
  updateFreightTemplate,
  useFreightTemplates,
  type FreightMode,
  type FreightRule,
  type FreightTemplate,
} from '@/lib/freight-templates'

const SHOP_OPTIONS = [
  '沪上循环物资租售旗舰店',
  '华东建设工程有限公司周转材料店',
  '苏州分公司模板租赁店',
  '围挡与临建物资租售店（青浦）',
  '脚手架与支护租赁中心（松江）',
]

const MODE_TAG: Record<FreightMode, string> = {
  包邮: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  固定运费: 'bg-[#1890ff]/10 text-[#1890ff] ring-[#1890ff]/30',
  按数量计费: 'bg-violet-50 text-violet-700 ring-violet-200',
  按距离计费: 'bg-amber-50 text-amber-700 ring-amber-200',
  到付: 'bg-muted text-muted-foreground ring-border',
}

type Draft = { name: string; shop: string; rule: FreightRule; remark: string }

const emptyDraft = (): Draft => ({ name: '', shop: '', rule: { ...EMPTY_FREIGHT }, remark: '' })

/** 运费模板管理：商家维护运费计费模板，发布商品 / 上架 / 委托时选择模板带出计费方式；入口在商品管理的「管理运费模板」 */
export function FreightTemplatePage({ onBack }: { onBack?: () => void }) {
  const templates = useFreightTemplates()
  const [keyword, setKeyword] = useState('')
  const [mode, setMode] = useState<FreightMode | ''>('')
  const [onlyEnabled, setOnlyEnabled] = useState(false)
  const [editor, setEditor] = useState<{ id?: string; draft: Draft } | null>(null)
  const [removing, setRemoving] = useState<FreightTemplate | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const notify = (m: string) => {
    setToast(m)
    window.setTimeout(() => setToast(null), 2500)
  }

  const rows = templates.filter(
    (t) =>
      (!keyword || t.name.includes(keyword) || t.id.includes(keyword) || (t.shop ?? '').includes(keyword)) &&
      (!mode || t.rule.mode === mode) &&
      (!onlyEnabled || t.enabled),
  )
  const enabledCount = templates.filter((t) => t.enabled).length

  const openCreate = () => setEditor({ draft: emptyDraft() })
  const openEdit = (t: FreightTemplate) =>
    setEditor({ id: t.id, draft: { name: t.name, shop: t.shop ?? '', rule: { ...t.rule }, remark: t.remark ?? '' } })

  const save = () => {
    if (!editor) return
    const { id, draft } = editor
    const input = { name: draft.name.trim(), shop: draft.shop || undefined, rule: draft.rule, remark: draft.remark.trim() || undefined }
    if (id) {
      updateFreightTemplate(id, input)
      notify(`已保存运费模板「${input.name}」，引用该模板的商品按新规则生效`)
    } else {
      addFreightTemplate(input)
      notify(`已新建运费模板「${input.name}」`)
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

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="模板总数" value={`${templates.length} 个`} hint={`启用 ${enabledCount} · 停用 ${templates.length - enabledCount}`} />
        <Stat
          label="默认模板"
          value={templates.find((t) => t.isDefault)?.name ?? '未设置'}
          hint="发布商品 / 上架 / 委托时默认选中"
        />
        <Stat label="被引用商品" value={`${templates.reduce((s, t) => s + t.usedBy, 0)} 件`} hint="修改模板后引用商品同步生效" />
      </div>

      <div className="flex flex-col gap-3 rounded-md border border-border bg-card p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-64">
            <DialogInput label="搜索模板" value={keyword} onChange={setKeyword} placeholder="模板名称 / 编号 / 适用店铺" />
          </div>
          <select
            aria-label="计费方式"
            value={mode}
            onChange={(e) => setMode(e.target.value as FreightMode | '')}
            className="h-9 rounded border bg-background px-2 text-sm outline-none focus:border-[#1890ff]"
          >
            <option value="">全部计费方式</option>
            {FREIGHT_MODES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-1.5 text-sm">
            <input type="checkbox" checked={onlyEnabled} onChange={(e) => setOnlyEnabled(e.target.checked)} className="accent-[#1890ff]" />
            仅看启用
          </label>
          <span className="text-xs text-muted-foreground">共 {rows.length} 个模板</span>
          <Button size="sm" className={cn('ml-auto', PRIMARY_BTN)} onClick={openCreate}>
            <Plus className="size-4" aria-hidden />
            新建运费模板
          </Button>
        </div>

        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full min-w-[920px] table-fixed text-sm">
            <colgroup>
              <col className="w-[22%]" />
              <col className="w-[27%]" />
              <col className="w-[14%]" />
              <col className="w-[8%]" />
              <col className="w-[9%]" />
              <col className="w-[20%]" />
            </colgroup>
            <thead className="bg-muted/50 text-xs text-muted-foreground">
              <tr className="[&>th]:h-10 [&>th]:px-4 [&>th]:text-left [&>th]:font-medium">
                <th>模板</th>
                <th>计费方式与规则</th>
                <th>适用店铺</th>
                <th className="text-right">引用商品</th>
                <th>状态</th>
                <th className="text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-14 text-center text-sm text-muted-foreground">
                    <Truck className="mx-auto mb-2 size-6 text-muted-foreground/60" aria-hidden />
                    没有符合条件的运费模板
                  </td>
                </tr>
              )}
              {rows.map((t) => (
                <tr
                  key={t.id}
                  className={cn('align-top transition-colors hover:bg-muted/30 [&>td]:px-4 [&>td]:py-3', !t.enabled && 'bg-muted/10 text-muted-foreground')}
                >
                  <td>
                    <div className="flex items-start gap-3">
                      <span
                        className={cn(
                          'mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md',
                          t.enabled ? 'bg-[#1890ff]/10 text-[#1890ff]' : 'bg-muted text-muted-foreground',
                        )}
                      >
                        <Truck className="size-4" aria-hidden />
                      </span>
                      <div className="flex min-w-0 flex-col gap-1">
                        <span className="flex flex-wrap items-center gap-1.5 font-medium text-foreground">
                          <span className="truncate" title={t.name}>
                            {t.name}
                          </span>
                          {t.isDefault && (
                            <Tag className="bg-amber-50 text-amber-700 ring-amber-200">
                              <Star className="mr-0.5 size-3" aria-hidden />
                              默认
                            </Tag>
                          )}
                        </span>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {t.id} · 更新于 {t.updatedAt}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="flex flex-col gap-1.5">
                      <div>
                        <Tag className={MODE_TAG[t.rule.mode]}>{t.rule.mode}</Tag>
                      </div>
                      <span className="leading-5 text-foreground">{freightRuleText(t.rule)}</span>
                      {t.remark && <span className="text-xs text-muted-foreground">{t.remark}</span>}
                    </div>
                  </td>
                  <td>
                    {t.shop ? (
                      <span className="inline-flex items-start gap-1 leading-5">
                        <Store className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                        <span>{t.shop}</span>
                      </span>
                    ) : (
                      <Tag className="bg-muted text-muted-foreground ring-border">全部店铺通用</Tag>
                    )}
                  </td>
                  <td className="text-right tabular-nums">
                    <span className={cn('font-medium', t.usedBy > 0 ? 'text-foreground' : 'text-muted-foreground')}>{t.usedBy}</span>
                    <span className="ml-0.5 text-xs text-muted-foreground">件</span>
                  </td>
                  <td>
                    <span className="inline-flex items-center gap-1.5 text-xs">
                      <span className={cn('size-1.5 rounded-full', t.enabled ? 'bg-emerald-500' : 'bg-muted-foreground/40')} aria-hidden />
                      {t.enabled ? '启用中' : '已停用'}
                    </span>
                  </td>
                  <td>
                    <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-xs">
                      <Action icon={Pencil} onClick={() => openEdit(t)}>
                        编辑
                      </Action>
                      <Action
                        icon={Copy}
                        onClick={() => {
                          duplicateFreightTemplate(t.id)
                          notify(`已复制「${t.name}」为新模板`)
                        }}
                      >
                        复制
                      </Action>
                      {t.enabled && !t.isDefault && (
                        <Action
                          icon={Star}
                          onClick={() => {
                            setDefaultFreightTemplate(t.id)
                            notify(`已将「${t.name}」设为默认运费模板`)
                          }}
                        >
                          设为默认
                        </Action>
                      )}
                      <Action
                        icon={Power}
                        onClick={() => {
                          if (t.isDefault && t.enabled) {
                            notify('默认模板不能停用，请先将其他模板设为默认')
                            return
                          }
                          updateFreightTemplate(t.id, { enabled: !t.enabled })
                          notify(t.enabled ? `已停用「${t.name}」，已引用的商品不受影响，新上架不可再选择` : `已启用「${t.name}」`)
                        }}
                      >
                        {t.enabled ? '停用' : '启用'}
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
        <p className="text-xs text-muted-foreground">
          模板在「发布商品」「上架」「委托服务商运营」的运费设置中选择后带出计费方式与金额；买家自提的商品不使用运费模板。被商品引用的模板不可删除，可停用。
        </p>
      </div>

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
          title="删除运费模板"
          titleId="freight-remove-title"
          onClose={() => setRemoving(null)}
          footer={
            <>
              <Button variant="outline" size="sm" onClick={() => setRemoving(null)}>
                取消
              </Button>
              <Button
                size="sm"
                variant="destructive"
                disabled={removing.usedBy > 0}
                onClick={() => {
                  removeFreightTemplate(removing.id)
                  notify(`已删除运费模板「${removing.name}」`)
                  setRemoving(null)
                }}
              >
                确认删除
              </Button>
            </>
          }
        >
          {removing.usedBy > 0 ? (
            <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              「{removing.name}」仍被 {removing.usedBy} 件商品 / 上架单引用，不能删除。可先停用该模板，并在商品中改选其他模板。
            </p>
          ) : (
            <p className="text-sm">确定删除「{removing.name}」？删除后不可恢复。</p>
          )}
        </Modal>
      )}

      <Toast message={toast} />
    </div>
  )
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-md border border-border bg-card px-4 py-3">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="truncate text-base font-semibold" title={value}>
        {value}
      </span>
      <span className="text-xs text-muted-foreground">{hint}</span>
    </div>
  )
}

function Action({
  icon: Icon,
  danger,
  onClick,
  children,
}: {
  icon: typeof Pencil
  danger?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn('inline-flex items-center gap-1 hover:underline', danger ? 'text-red-600' : 'text-[#1890ff]')}
    >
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
  const f = draft.rule
  const setRule = (patch: Partial<FreightRule>) => onChange({ ...draft, rule: { ...f, ...patch } })
  const nameOk = draft.name.trim().length > 0 && !nameTaken
  const ok = nameOk && freightRuleOk(f)
  const num = (v: string) => (v === '' ? NaN : Number(v))

  return (
    <Modal
      title={editing ? '编辑运费模板' : '新建运费模板'}
      titleId="freight-editor-title"
      width="max-w-[640px]"
      onClose={onClose}
      footer={
        <>
          <span className="mr-auto text-xs text-muted-foreground">{freightRuleOk(f) ? freightRuleText(f) : '请完整填写计费参数'}</span>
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
          <DialogInput label="模板名称" value={draft.name} onChange={(v) => onChange({ ...draft, name: v })} placeholder="如 周转材料-固定运费" invalid={draft.name !== '' && nameTaken} />
        </DialogField>
        <DialogField label="适用店铺" hint="不选择则全部店铺通用">
          <select
            aria-label="适用店铺"
            value={draft.shop}
            onChange={(e) => onChange({ ...draft, shop: e.target.value })}
            className="h-9 w-full rounded border bg-background px-2 text-sm outline-none focus:border-[#1890ff]"
          >
            <option value="">全部店铺通用</option>
            {SHOP_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </DialogField>
      </div>

      <DialogField label="计费方式" required>
        <div role="radiogroup" aria-label="计费方式" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {FREIGHT_MODES.map((m) => {
            const active = f.mode === m
            return (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setRule({ mode: m })}
                className={cn(
                  'flex h-9 items-center justify-center gap-1 rounded border text-sm transition-colors',
                  active ? 'border-[#1890ff] bg-[#1890ff]/5 text-[#1890ff]' : 'border-border hover:border-[#1890ff]/50',
                )}
              >
                <Truck className="size-3.5" aria-hidden />
                {m}
              </button>
            )
          })}
        </div>
      </DialogField>

      {f.mode === '固定运费' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <DialogField label="每单运费" required>
            <DialogInput label="每单运费" type="number" prefix="¥" value={f.base} onChange={(v) => setRule({ base: v })} placeholder="0" invalid={!(num(f.base) >= 0)} />
          </DialogField>
          <DialogField label="满额包邮" hint="留空表示不设置包邮门槛">
            <DialogInput label="满额包邮" type="number" prefix="¥" value={f.freeOver} onChange={(v) => setRule({ freeOver: v })} placeholder="如 20000" />
          </DialogField>
        </div>
      )}
      {f.mode === '按数量计费' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <DialogField label="首件数量" required>
            <DialogInput label="首件数量" type="number" value={f.firstQty} onChange={(v) => setRule({ firstQty: v })} placeholder="如 100" suffix="件" invalid={!(num(f.firstQty) > 0)} />
          </DialogField>
          <DialogField label="首件运费" required>
            <DialogInput label="首件运费" type="number" prefix="¥" value={f.base} onChange={(v) => setRule({ base: v })} placeholder="如 300" invalid={!(num(f.base) >= 0)} />
          </DialogField>
          <DialogField label="续件数量" required>
            <DialogInput label="续件数量" type="number" value={f.addQty} onChange={(v) => setRule({ addQty: v })} placeholder="如 100" suffix="件" invalid={!(num(f.addQty) > 0)} />
          </DialogField>
          <DialogField label="续件运费" required>
            <DialogInput label="续件运费" type="number" prefix="¥" value={f.addFee} onChange={(v) => setRule({ addFee: v })} placeholder="如 150" invalid={!(num(f.addFee) >= 0)} />
          </DialogField>
          <DialogField label="满额包邮" hint="留空表示不设置包邮门槛">
            <DialogInput label="满额包邮" type="number" prefix="¥" value={f.freeOver} onChange={(v) => setRule({ freeOver: v })} placeholder="如 50000" />
          </DialogField>
        </div>
      )}
      {f.mode === '按距离计费' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <DialogField label="起步费" required>
            <DialogInput label="起步费" type="number" prefix="¥" value={f.base} onChange={(v) => setRule({ base: v })} placeholder="如 500" invalid={!(num(f.base) >= 0)} />
          </DialogField>
          <DialogField label="每公里运费" required hint="超出起步里程后按公里加收">
            <DialogInput label="每公里运费" type="number" prefix="¥" value={f.perKm} onChange={(v) => setRule({ perKm: v })} placeholder="如 8" suffix="/ km" invalid={!(num(f.perKm) > 0)} />
          </DialogField>
          <DialogField label="满额包邮" hint="留空表示不设置包邮门槛">
            <DialogInput label="满额包邮" type="number" prefix="¥" value={f.freeOver} onChange={(v) => setRule({ freeOver: v })} placeholder="如 80000" />
          </DialogField>
        </div>
      )}
      {(f.mode === '包邮' || f.mode === '到付') && (
        <p className="rounded-md bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          {f.mode === '包邮' ? '包邮模板不设置金额参数，运费由商家承担。' : '到付模板不设置金额参数，运费由买方在收货时向物流支付。'}
        </p>
      )}

      <DialogField label="备注">
        <textarea
          aria-label="备注"
          value={draft.remark}
          onChange={(e) => onChange({ ...draft, remark: e.target.value })}
          rows={2}
          placeholder="适用物资、区域或其他说明"
          className="w-full rounded border bg-background px-3 py-2 text-sm outline-none focus:border-[#1890ff]"
        />
      </DialogField>
    </Modal>
  )
}
