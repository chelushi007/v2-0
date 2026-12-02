import { useSyncExternalStore } from 'react'

export type FreightMode = '包邮' | '固定运费' | '按数量计费' | '按距离计费' | '到付'
export const FREIGHT_MODES: FreightMode[] = ['包邮', '固定运费', '按数量计费', '按距离计费', '到付']

/** 运费计费规则：表单内以字符串保存，便于直接绑定输入框 */
export type FreightRule = {
  mode: FreightMode
  /** 固定运费 / 按距离起步费 / 按数量首件运费 */
  base: string
  perKm: string
  freeOver: string
  /** 按数量计费：首件数量、续件数量、续件运费 */
  firstQty: string
  addQty: string
  addFee: string
}
export const EMPTY_FREIGHT: FreightRule = { mode: '包邮', base: '', perKm: '', freeOver: '', firstQty: '', addQty: '', addFee: '' }

/** 运费模板：商家维护，发布 / 上架 / 委托时选择带出计费方式与金额 */
export type FreightTemplate = {
  id: string
  name: string
  /** 适用店铺：为空表示全部店铺通用 */
  shop?: string
  rule: FreightRule
  enabled: boolean
  /** 被商品 / 上架单引用的数量（原型内静态统计） */
  usedBy: number
  isDefault?: boolean
  remark?: string
  createdAt: string
  updatedAt: string
}

const fmt = (v: string) => (v === '' ? '0' : Number(v).toLocaleString('zh-CN'))

/** 规则的一句话描述，列表 / 模板卡片 / 商品详情共用 */
export function freightRuleText(f: FreightRule, unit = '件') {
  if (f.mode === '包邮') return '全国包邮，由商家承担运费'
  if (f.mode === '到付') return '由买方承担运费，物流到付'
  if (f.mode === '固定运费')
    return `每单固定 ¥ ${fmt(f.base)}${f.freeOver ? `，订单满 ¥ ${fmt(f.freeOver)} 包邮` : ''}`
  if (f.mode === '按数量计费')
    return `首 ${f.firstQty || 0} ${unit} ¥ ${fmt(f.base)}，每续 ${f.addQty || 0} ${unit}加收 ¥ ${fmt(f.addFee)}${f.freeOver ? `；订单满 ¥ ${fmt(f.freeOver)} 包邮` : ''}`
  return `起步 ¥ ${fmt(f.base)}，超出部分每公里 ¥ ${fmt(f.perKm)}${f.freeOver ? `；订单满 ¥ ${fmt(f.freeOver)} 包邮` : ''}`
}

export function freightRuleOk(f: FreightRule) {
  const num = (v: string) => (v === '' ? NaN : Number(v))
  return (
    f.mode === '包邮' ||
    f.mode === '到付' ||
    (f.mode === '固定运费' && num(f.base) >= 0) ||
    (f.mode === '按距离计费' && num(f.base) >= 0 && num(f.perKm) > 0) ||
    (f.mode === '按数量计费' && num(f.firstQty) > 0 && num(f.base) >= 0 && num(f.addQty) > 0 && num(f.addFee) >= 0)
  )
}

const seed: FreightTemplate[] = [
  {
    id: 'FT001',
    name: '周转材料-包邮',
    rule: { ...EMPTY_FREIGHT, mode: '包邮' },
    enabled: true,
    usedBy: 6,
    isDefault: true,
    remark: '适用于长三角区域内的常规周转材料',
    createdAt: '2024-03-02 10:00',
    updatedAt: '2024-09-12 15:20',
  },
  {
    id: 'FT002',
    name: '周转材料-固定运费',
    rule: { ...EMPTY_FREIGHT, mode: '固定运费', base: '300', freeOver: '20000' },
    enabled: true,
    usedBy: 4,
    createdAt: '2024-03-02 10:05',
    updatedAt: '2024-08-30 09:10',
  },
  {
    id: 'FT003',
    name: '周转材料-按数量计费',
    rule: { ...EMPTY_FREIGHT, mode: '按数量计费', firstQty: '100', base: '300', addQty: '100', addFee: '150' },
    enabled: true,
    usedBy: 9,
    createdAt: '2024-03-15 14:30',
    updatedAt: '2024-10-08 11:00',
  },
  {
    id: 'FT004',
    name: '大件-按距离计费',
    shop: '沪上循环物资租售旗舰店',
    rule: { ...EMPTY_FREIGHT, mode: '按距离计费', base: '500', perKm: '8' },
    enabled: true,
    usedBy: 2,
    remark: '钢支撑、贝雷片等大件物资专用，按堆场到工地距离计费',
    createdAt: '2024-05-20 09:00',
    updatedAt: '2024-05-20 09:00',
  },
  {
    id: 'FT005',
    name: '运费到付',
    rule: { ...EMPTY_FREIGHT, mode: '到付' },
    enabled: true,
    usedBy: 3,
    createdAt: '2024-03-02 10:10',
    updatedAt: '2024-03-02 10:10',
  },
  {
    id: 'FT006',
    name: '旧版-按车计费（停用）',
    shop: '围挡与临建物资租售店（青浦）',
    rule: { ...EMPTY_FREIGHT, mode: '固定运费', base: '1200' },
    enabled: false,
    usedBy: 0,
    remark: '2024 年 7 月起停用，改用「周转材料-固定运费」',
    createdAt: '2024-01-18 16:40',
    updatedAt: '2024-07-01 08:30',
  },
]

let templates: FreightTemplate[] = seed
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
const getSnapshot = () => templates

export function useFreightTemplates() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

/** 可供发布 / 上架 / 委托选择的模板（启用中，默认模板排最前） */
export function enabledFreightTemplates(list: FreightTemplate[] = templates) {
  return [...list.filter((t) => t.enabled)].sort((a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)))
}

export function freightTemplateByName(name: string) {
  return templates.find((t) => t.name === name)
}

function stamp() {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

let seq = 6
export function addFreightTemplate(input: Pick<FreightTemplate, 'name' | 'rule' | 'remark'> & { shop?: string }) {
  seq += 1
  const now = stamp()
  const t: FreightTemplate = { id: `FT${String(seq).padStart(3, '0')}`, enabled: true, usedBy: 0, createdAt: now, updatedAt: now, ...input }
  templates = [t, ...templates]
  emit()
  return t
}

export function updateFreightTemplate(id: string, patch: Partial<Omit<FreightTemplate, 'id' | 'createdAt'>>) {
  templates = templates.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: stamp() } : t))
  emit()
}

/** 设为默认：同一时间仅一个默认模板 */
export function setDefaultFreightTemplate(id: string) {
  templates = templates.map((t) => ({ ...t, isDefault: t.id === id, updatedAt: t.id === id || t.isDefault ? stamp() : t.updatedAt }))
  emit()
}

export function removeFreightTemplate(id: string) {
  templates = templates.filter((t) => t.id !== id)
  emit()
}

export function duplicateFreightTemplate(id: string) {
  const src = templates.find((t) => t.id === id)
  if (!src) return
  addFreightTemplate({ name: `${src.name}-副本`, shop: src.shop, rule: { ...src.rule }, remark: src.remark })
}
