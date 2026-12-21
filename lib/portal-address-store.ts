import { useSyncExternalStore } from 'react'
import { portalAddresses, type PortalAddress } from '@/lib/portal-data'

/** 省 / 市 / 区三级选项（原型内置常用区域） */
export const REGION_TREE: Record<string, Record<string, string[]>> = {
  北京市: { 市辖区: ['东城区', '西城区', '朝阳区', '海淀区'] },
  上海市: { 市辖区: ['浦东新区', '黄浦区', '徐汇区', '嘉定区', '松江区', '青浦区'] },
  江苏省: { 南京市: ['玄武区', '江宁区', '浦口区'], 苏州市: ['工业园区', '姑苏区', '吴中区'] },
  浙江省: { 杭州市: ['西湖区', '上城区', '滨江区'], 嘉兴市: ['南湖区', '秀洲区'] },
  湖北省: { 武汉市: ['江汉区', '洪山区'] },
  安徽省: { 合肥市: ['蜀山区', '包河区'] },
}

export type AddressInput = Omit<PortalAddress, 'id'>

export const PHONE_RE = /^1\d{10}$/
export const normalizePhone = (p: string) => p.replace(/\s+/g, '')
export const formatPhone = (p: string) => {
  const d = normalizePhone(p)
  return d.length === 11 ? `${d.slice(0, 3)} ${d.slice(3, 7)} ${d.slice(7)}` : d
}

export function splitRegion(region: string): [string, string, string] {
  const [p = '', c = '', d = ''] = region.split(' / ')
  return [p, c, d]
}

/** 校验通过返回 null，否则返回第一条错误提示 */
export function validateAddress(a: AddressInput): string | null {
  const name = a.name.trim()
  if (name.length < 2 || name.length > 20) return '收货人需为 2-20 个字'
  if (!PHONE_RE.test(normalizePhone(a.phone))) return '请输入 11 位手机号'
  const [p, c, d] = splitRegion(a.region)
  if (!REGION_TREE[p]?.[c]?.includes(d)) return '请选择完整的所在地区'
  const detail = a.detail.trim()
  if (detail.length < 5 || detail.length > 100) return '详细地址需为 5-100 个字'
  if ((a.tag ?? '').trim().length > 6) return '地址标签不超过 6 个字'
  return null
}

let addresses: PortalAddress[] = portalAddresses
let seq = portalAddresses.length
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
const getSnapshot = () => addresses

export function useAddresses() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

const clean = (a: AddressInput): AddressInput => ({
  name: a.name.trim(),
  phone: formatPhone(a.phone),
  region: a.region,
  detail: a.detail.trim(),
  tag: a.tag?.trim() || undefined,
  isDefault: Boolean(a.isDefault),
})

/** 设为默认时，其他地址自动取消默认 */
const applyDefault = (list: PortalAddress[], id: string, isDefault?: boolean) =>
  isDefault ? list.map((x) => ({ ...x, isDefault: x.id === id })) : list

export function addAddress(input: AddressInput) {
  seq += 1
  const id = `ADDR-${String(seq).padStart(2, '0')}`
  const a: PortalAddress = { id, ...clean(input) }
  addresses = applyDefault([...addresses, a], id, a.isDefault)
  emit()
  return a
}

export function updateAddress(id: string, input: AddressInput) {
  const next = clean(input)
  addresses = applyDefault(
    addresses.map((x) => (x.id === id ? { id, ...next } : x)),
    id,
    next.isDefault,
  )
  emit()
}
