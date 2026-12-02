import { useSyncExternalStore } from 'react'

/** 禁售地区：精确到省或市，city 为空表示整省禁售 */
export type BanArea = { province: string; city?: string }

export function banAreaKey(a: BanArea) {
  return a.city ? `${a.province}/${a.city}` : a.province
}
export function banAreaLabel(a: BanArea) {
  return a.city ? `${a.province} · ${a.city}` : `${a.province}（全省）`
}

/** 区域禁售模板：商家维护，发布 / 上架 / 委托时引用后带入禁售地区，可继续自定义增减 */
export type BanTemplate = {
  id: string
  name: string
  desc: string
  areas: BanArea[]
  createdAt: string
  updatedAt: string
}

const seed: BanTemplate[] = [
  {
    id: 'T1',
    name: '仅限华东',
    desc: '北京、广东全省禁售',
    areas: [{ province: '北京市' }, { province: '广东省' }],
    createdAt: '2024-03-05 10:20',
    updatedAt: '2024-09-12 09:40',
  },
  {
    id: 'T2',
    name: '仅限本市',
    desc: '除上海外其余省份全部禁售',
    areas: [{ province: '北京市' }, { province: '浙江省' }, { province: '江苏省' }, { province: '广东省' }],
    createdAt: '2024-04-18 15:00',
    updatedAt: '2024-08-03 11:15',
  },
  {
    id: 'T3',
    name: '华南限售',
    desc: '广州、深圳禁售',
    areas: [
      { province: '广东省', city: '广州市' },
      { province: '广东省', city: '深圳市' },
    ],
    createdAt: '2024-07-21 09:30',
    updatedAt: '2024-07-21 09:30',
  },
]

let templates: BanTemplate[] = seed
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
const getSnapshot = () => templates

export function useBanTemplates() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

function stamp() {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

let seq = 3
export function addBanTemplate(input: Pick<BanTemplate, 'name' | 'desc' | 'areas'>) {
  seq += 1
  const now = stamp()
  const t: BanTemplate = { id: `T${seq}`, createdAt: now, updatedAt: now, ...input }
  templates = [...templates, t]
  emit()
  return t
}

export function updateBanTemplate(id: string, patch: Partial<Pick<BanTemplate, 'name' | 'desc' | 'areas'>>) {
  templates = templates.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: stamp() } : t))
  emit()
}

export function removeBanTemplate(id: string) {
  templates = templates.filter((t) => t.id !== id)
  emit()
}
