'use client'

import { useState } from 'react'
import { ArrowLeft, Eye, Pencil, Plus, Power, Trash2, Truck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { DialogField, DialogInput, Modal, PRIMARY_BTN, Tag } from '@/components/goods-list'
import { Toast } from '@/components/orders-shared'
import {
  FREIGHT_MODES,
  EMPTY_FREIGHT,
  addFreightTemplate,
  freightRuleOk,
  freightRuleText,
  removeFreightTemplate,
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
  const [editor, setEditor] = useState<{ id?: string; draft: Draft } | null>(null)
  const [viewing, setViewing] = useState<FreightTemplate | null>(null)
  const [removing, setRemoving] = useState<FreightTemplate | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const notify = (m: string) => {
    setToast(m)
    window.setTimeout(() => setToast(null), 2500)
  }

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

      <div className="flex flex-col gap-3 rounded-md border border-border bg-card p-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">共 {templates.length} 个模板</span>
          <Button size="sm" className={PRIMARY_BTN} onClick={openCreate}>
            <Plus className="size-4" aria-hidden />
            新建运费模板
          </Button>
        </div>

        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full min-w-[860px] table-fixed text-sm">
            <colgroup>
              <col className="w-[6%]" />
              <col className="w-[24%]" />
              <col className="w-[12%]" />
              <col className="w-[20%]" />
              <col className="w-[9%]" />
              <col className="w-[13%]" />
              <col className="w-[16%]" />
            </colgroup>
            <thead className="bg-muted/50 text-xs text-muted-foreground">
              <tr className="[&>th]:h-10 [&>th]:px-4 [&>th]:text-left [&>th]:font-medium">
                <th>序号</th>
                <th>模板名称</th>
                <th>计费方式</th>
                <th>适用店铺</th>
                <th>状态</th>
                <th>创建时间</th>
                <th className="text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {templates.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-14 text-center text-sm text-muted-foreground">
                    <Truck className="mx-auto mb-2 size-6 text-muted-foreground/60" aria-hidden />
                    暂无运费模板
                  </td>
                </tr>
              )}
              {templates.map((t, i) => (
                <tr
                  key={t.id}
                  className={cn('transition-colors hover:bg-muted/30 [&>td]:px-4 [&>td]:py-3', !t.enabled && 'bg-muted/10 text-muted-foreground')}
                >
                  <td className="tabular-nums text-muted-foreground">{i + 1}</td>
                  <td>
                    <span className="block truncate font-medium text-foreground" title={t.name}>
                      {t.name}
                    </span>
                  </td>
                  <td>
                    <Tag className={MODE_TAG[t.rule.mode]}>{t.rule.mode}</Tag>
                  </td>
                  <td>
                    {t.shop ? (
                      <span className="block truncate" title={t.shop}>
                        {t.shop}
                      </span>
                    ) : (
                      <Tag className="bg-muted text-muted-foreground ring-border">全部店铺通用</Tag>
                    )}
                  </td>
                  <td>
                    <span className="inline-flex items-center gap-1.5 text-xs">
                      <span className={cn('size-1.5 rounded-full', t.enabled ? 'bg-emerald-500' : 'bg-muted-foreground/40')} aria-hidden />
                      {t.enabled ? '启用中' : '已停用'}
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
                      <Action
                        icon={Power}
                        onClick={() => {
                          if (t.isDefault && t.enabled) {
                            notify('默认模板不能停用')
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
      </div>

      {viewing && (
        <TemplateDetail
          template={viewing}
          onClose={() => setViewing(null)}
          onEdit={() => {
            openEdit(viewing)
            setViewing(null)
          }}
        />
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

const fmtMoney = (v: string) => (v === '' ? '—' : `¥ ${Number(v).toLocaleString('zh-CN')}`)

/** 按计费方式拆出的参数项，仅展示该方式会用到的字段 */
function ruleParams(f: FreightRule): [string, string][] {
  const freeOver: [string, string] = ['满额包邮', f.freeOver ? fmtMoney(f.freeOver) : '不设置']
  switch (f.mode) {
    case '固定运费':
      return [['每单运费', fmtMoney(f.base)], freeOver]
    case '按数量计费':
      return [
        ['首件数量', `${f.firstQty || 0} 件`],
        ['首件运费', fmtMoney(f.base)],
        ['续件数量', `${f.addQty || 0} 件`],
        ['续件运费', fmtMoney(f.addFee)],
        freeOver,
      ]
    case '按距离计费':
      return [['起步费', fmtMoney(f.base)], ['每公里运费', `${fmtMoney(f.perKm)} / km`], freeOver]
    default:
      return []
  }
}

function TemplateDetail({ template: t, onClose, onEdit }: { template: FreightTemplate; onClose: () => void; onEdit: () => void }) {
  const params = ruleParams(t.rule)
  const basic: [string, React.ReactNode][] = [
    ['模板编号', <span key="id" className="font-mono">{t.id}</span>],
    ['模板名称', t.name],
    ['计费方式', <Tag key="mode" className={MODE_TAG[t.rule.mode]}>{t.rule.mode}</Tag>],
    [
      '状态',
      <span key="status" className="inline-flex items-center gap-1.5">
        <span className={cn('size-1.5 rounded-full', t.enabled ? 'bg-emerald-500' : 'bg-muted-foreground/40')} aria-hidden />
        {t.enabled ? '启用中' : '已停用'}
        {t.isDefault && <Tag className="bg-amber-50 text-amber-700 ring-amber-200">默认模板</Tag>}
      </span>,
    ],
    ['适用店铺', t.shop ?? '全部店铺通用'],
    ['引用商品', `${t.usedBy} 件`],
    ['创建时间', t.createdAt],
    ['更新时间', t.updatedAt],
  ]

  return (
    <Modal
      title="运费模板详情"
      titleId="freight-detail-title"
      width="max-w-[640px]"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose}>
            关闭
          </Button>
          <Button size="sm" className={PRIMARY_BTN} onClick={onEdit}>
            <Pencil className="size-3.5" aria-hidden />
            编辑
          </Button>
        </>
      }
    >
      <DetailSection title="基本信息">
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          {basic.map(([k, v]) => (
            <div key={k} className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">{k}</dt>
              <dd className="text-foreground">{v}</dd>
            </div>
          ))}
        </dl>
      </DetailSection>

      <DetailSection title="计费规则">
        <p className="rounded-md bg-muted/40 px-3 py-2 text-sm text-foreground">{freightRuleText(t.rule)}</p>
        {params.length > 0 && (
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
            {params.map(([k, v]) => (
              <div key={k} className="flex flex-col gap-0.5">
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className="tabular-nums text-foreground">{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </DetailSection>

      <DetailSection title="备注">
        <p className="text-sm text-foreground">{t.remark || <span className="text-muted-foreground">—</span>}</p>
      </DetailSection>
    </Modal>
  )
}

function DetailSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-medium text-foreground">{title}</h3>
      {children}
    </section>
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
