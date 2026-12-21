import type { FreightTemplate } from '@/lib/freight-templates'
import type { PortalAddress, PortalGoods, PurchaseItem } from '@/lib/portal-data'

type Row = { it: PurchaseItem; g: PortalGoods }

/** 门户商品引用的运费模板（对应商家「运费模板」中的模板编号） */
const GOODS_FREIGHT: Record<string, string> = {
  'G-S-001': 'FT003',
  'G-S-003': 'FT003',
  'G-S-002': 'FT004',
  'G-R-001': 'FT001',
  'G-R-003': 'FT001',
  'G-R-002': 'FT002',
}

/** 城市坐标（用于按距离计费估算发货地到收货地的里程） */
const CITY_COORDS: Record<string, [number, number]> = {
  北京: [39.9, 116.4],
  上海: [31.23, 121.47],
  嘉定: [31.38, 121.25],
  浦东: [31.22, 121.54],
  苏州: [31.3, 120.62],
  南京: [32.06, 118.8],
  杭州: [30.27, 120.15],
  嘉兴: [30.75, 120.76],
  武汉: [30.59, 114.3],
  合肥: [31.82, 117.23],
}

const strip = (s: string) => s.replace(/(省|市)$/, '')

function goodsCoord(location: string) {
  const [prov = '', city = ''] = location.split('·').map((s) => s.trim())
  return CITY_COORDS[city] ?? CITY_COORDS[prov]
}

function addressCoord(region: string) {
  const [prov = '', city = ''] = region.split(' / ')
  const key = city && city !== '市辖区' ? strip(city) : strip(prov)
  return CITY_COORDS[key]
}

/** 发货地到收货地的估算道路里程（直线距离 × 1.2，取整），无法定位时返回 null */
export function distanceKm(location: string, region: string) {
  const a = goodsCoord(location)
  const b = addressCoord(region)
  if (!a || !b) return null
  const rad = (d: number) => (d * Math.PI) / 180
  const dLat = rad(b[0] - a[0])
  const dLng = rad(b[1] - a[1])
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2
  const km = 2 * 6371 * Math.asin(Math.sqrt(h)) * 1.2
  return Math.max(5, Math.round(km))
}

const num = (v: string) => (v === '' ? 0 : Number(v) || 0)
const rowAmount = ({ it, g }: Row) => (g.biz === 'rent' ? g.price * it.qty * (it.days ?? 0) : g.price * it.qty)

export type FreightLine = {
  template: FreightTemplate
  fee: number
  /** 计费说明，如「首 100 张 ¥300 + 续 11 × ¥150」 */
  note: string
  cod: boolean
}

export type ShopFreight = { shop: string; fee: number; cod: boolean; lines: FreightLine[] }

function pickTemplate(goodsId: string, templates: FreightTemplate[]) {
  const enabled = templates.filter((t) => t.enabled)
  const bound = enabled.find((t) => t.id === GOODS_FREIGHT[goodsId])
  return bound ?? enabled.find((t) => t.isDefault) ?? enabled[0]
}

function lineFee(t: FreightTemplate, rows: Row[], address: PortalAddress | undefined): FreightLine {
  const r = t.rule
  const subtotal = rows.reduce((s, x) => s + rowAmount(x), 0)
  const unit = rows[0]?.g.unit ?? '件'
  const freeOver = num(r.freeOver)
  if (r.mode === '包邮') return { template: t, fee: 0, note: '包邮', cod: false }
  if (r.mode === '到付') return { template: t, fee: 0, note: '运费到付，由物流向收货方收取', cod: true }
  if (freeOver > 0 && subtotal >= freeOver)
    return { template: t, fee: 0, note: `订单满 ¥${freeOver.toLocaleString('zh-CN')} 包邮`, cod: false }
  if (r.mode === '固定运费') return { template: t, fee: num(r.base), note: '每单固定运费', cod: false }
  if (r.mode === '按数量计费') {
    const qty = rows.reduce((s, x) => s + x.it.qty, 0)
    const first = Math.max(1, num(r.firstQty))
    const step = Math.max(1, num(r.addQty))
    const extra = Math.max(0, Math.ceil((qty - first) / step))
    const fee = num(r.base) + extra * num(r.addFee)
    return {
      template: t,
      fee,
      note: `共 ${qty.toLocaleString('zh-CN')} ${unit}：首 ${first} ${unit} ¥${num(r.base)}${extra ? ` + 续 ${extra} × ¥${num(r.addFee)}` : ''}`,
      cod: false,
    }
  }
  const km = address ? distanceKm(rows[0].g.location, address.region) : null
  if (km === null) return { template: t, fee: num(r.base), note: '起步费（收货地址未定位，里程费由商家确认）', cod: false }
  const fee = num(r.base) + km * num(r.perKm)
  return { template: t, fee, note: `起步 ¥${num(r.base)} + 约 ${km} 公里 × ¥${num(r.perKm)}`, cod: false }
}

/** 按店铺（即每张订单）计算运费：同一店铺内引用同一模板的商品合并计费 */
export function freightByShop(rows: Row[], templates: FreightTemplate[], address: PortalAddress | undefined): ShopFreight[] {
  const shops = new Map<string, Row[]>()
  for (const r of rows) shops.set(r.g.shop, [...(shops.get(r.g.shop) ?? []), r])
  return [...shops.entries()].map(([shop, list]) => {
    const byTpl = new Map<string, { t: FreightTemplate; rows: Row[] }>()
    for (const r of list) {
      const t = pickTemplate(r.g.id, templates)
      if (!t) continue
      const cur = byTpl.get(t.id)
      if (cur) cur.rows.push(r)
      else byTpl.set(t.id, { t, rows: [r] })
    }
    const lines = [...byTpl.values()].map(({ t, rows: rs }) => lineFee(t, rs, address))
    return {
      shop,
      lines,
      fee: Math.round(lines.reduce((s, l) => s + l.fee, 0) * 100) / 100,
      cod: lines.some((l) => l.cod),
    }
  })
}
