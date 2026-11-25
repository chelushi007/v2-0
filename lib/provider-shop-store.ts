import { useSyncExternalStore } from 'react'
import type { Region } from '@/components/shop-form-fields'
import type { ShopDeposit } from '@/components/shop-deposit-page'

/** 当前登录的服务商 */
export const CURRENT_PROVIDER = '华建周转材料服务有限公司'

/**
 * 服务商店铺状态（与商家店铺、运营端店铺审核对齐）：
 * pending 草稿（与商家店铺 draft 对应）→ reviewing 运营审核中 → open 运营中；
 * rejected 运营驳回；frozen 运营冻结；closed 服务商主动关闭。
 */
export type ProviderShopStatus = 'open' | 'pending' | 'reviewing' | 'rejected' | 'frozen' | 'closed'

export type ServiceMode = '代售' | '代租'

/** 运营端最近一次审核 / 冻结记录 */
export type ProviderOpsRecord = {
  type: '入驻开店' | '店铺信息变更' | '店铺冻结'
  auditNo: string
  at: string
  by?: string
  opinion?: string
  files?: string[]
}

/**
 * 服务商店铺：服务商受理商家委托后，受托商品挂在具体店铺下对外出售 / 出租。
 * 一家服务商可按服务方式、服务区域或业务线开多家店铺。
 */
export type ProviderShop = {
  id: string
  name: string
  status: ProviderShopStatus
  /** 是否为默认受理店铺：受理委托时预选 */
  isDefault: boolean
  openedAt: string | null
  contact: string
  phone: string
  /** 服务方式 */
  services: ServiceMode[]
  /** 可受理的主营类目 */
  categories: string[]
  /** 服务区域（省级） */
  serviceAreas: string[]
  region: Region
  detailAddress: string
  intro: string
  hasLogo: boolean
  createdAt: string
  updatedAt: string
  ops?: ProviderOpsRecord
  /** 店铺保证金（平台收取） */
  deposit?: ShopDeposit
}

const seed: ProviderShop[] = [
  {
    id: 'SPS20240315001',
    name: '华建周转材料服务店（上海总店）',
    status: 'open',
    isDefault: true,
    deposit: { required: 20000, paid: 20000, status: 'paid', paidAt: '2024-03-15 09:30', serialNo: 'BZJ202403150002', method: '在线支付' },
    openedAt: '2024-03-15 10:20',
    contact: '周明',
    phone: '138 1234 5678',
    services: ['代售', '代租'],
    categories: ['支护类', '模板类', '脚手架类', '型材类', '拼装类'],
    serviceAreas: ['上海市', '江苏省', '浙江省'],
    region: { province: '上海市', city: '上海市', district: '松江区' },
    detailAddress: '松江工业区民益路 201 号',
    intro: '承接商家钢支撑、模板、脚手架等周转材料的代售代租服务，自有仓储 12,000 m²。',
    hasLogo: true,
    createdAt: '2024-03-10 09:00',
    updatedAt: '2024-10-20 16:30',
  },
  {
    id: 'SPS20240608002',
    name: '华建周转材料服务店（苏州仓）',
    status: 'open',
    isDefault: false,
    deposit: { required: 20000, paid: 20000, status: 'paid', paidAt: '2024-06-08 11:20', serialNo: 'BZJ202406080007', method: '对公转账' },
    openedAt: '2024-06-08 14:00',
    contact: '陈雪',
    phone: '139 8765 4321',
    services: ['代租'],
    categories: ['支护类', '脚手架类'],
    serviceAreas: ['江苏省'],
    region: { province: '江苏省', city: '苏州市', district: '吴中区' },
    detailAddress: '木渎镇金枫路 1188 号',
    intro: '苏南区域就近代租仓，支持项目周边 48 小时送达。',
    hasLogo: true,
    createdAt: '2024-06-01 11:30',
    updatedAt: '2024-09-12 10:05',
  },
  {
    id: 'SPS20241105004',
    name: '华建周转材料服务店（无锡仓）',
    status: 'open',
    isDefault: false,
    deposit: { required: 20000, paid: 0, status: 'unpaid' },
    openedAt: '2024-11-05 16:40',
    contact: '陈雪',
    phone: '139 8765 4321',
    services: ['代售', '代租'],
    categories: ['模板类', '脚手架类', '临建类'],
    serviceAreas: ['江苏省'],
    region: { province: '江苏省', city: '无锡市', district: '惠山区' },
    detailAddress: '洛社镇惠洲大道 668 号',
    intro: '苏锡常区域模板、脚手架代售代租仓，开店审批已通过，待缴纳保证金后上架。',
    hasLogo: false,
    createdAt: '2024-11-01 09:30',
    updatedAt: '2024-11-05 16:40',
  },
  {
    id: 'SPS20241026003',
    name: '华建周转材料服务商杭州店',
    status: 'reviewing',
    isDefault: false,
    openedAt: null,
    contact: '何总',
    phone: '130 0000 1111',
    services: ['代售', '代租'],
    categories: ['模板类', '脚手架类'],
    serviceAreas: ['浙江省'],
    region: { province: '浙江省', city: '杭州市', district: '余杭区' },
    detailAddress: '仓前街道良睦路 1399 号',
    intro: '面向浙江区域的模板、方木、脚手架代售代租店。',
    hasLogo: false,
    createdAt: '2024-10-26 11:00',
    updatedAt: '2024-10-26 11:00',
    // 与运营端「店铺审核」中的 SH20241026010 为同一条开店申请
    ops: { type: '入驻开店', auditNo: 'SH20241026010', at: '2024-10-26 11:00' },
  },
  {
    id: 'SPS20240120004',
    name: '华建临建设施代租店',
    status: 'closed',
    isDefault: false,
    openedAt: '2024-01-20 09:30',
    contact: '周明',
    phone: '138 1234 5678',
    services: ['代租'],
    categories: ['临建类'],
    serviceAreas: ['上海市'],
    region: { province: '上海市', city: '上海市', district: '嘉定区' },
    detailAddress: '安亭镇墨玉路 28 号',
    intro: '活动板房、围挡代租业务已并入上海总店。',
    hasLogo: true,
    createdAt: '2024-01-12 10:00',
    updatedAt: '2024-08-30 17:00',
  },
  {
    id: 'SPS20240915005',
    name: '华建周转材料服务店（南京仓）',
    status: 'rejected',
    isDefault: false,
    openedAt: null,
    contact: '李强',
    phone: '137 2222 3333',
    services: ['代售'],
    categories: ['型材类', '电线电缆'],
    serviceAreas: ['江苏省', '安徽省'],
    region: { province: '江苏省', city: '南京市', district: '江宁区' },
    detailAddress: '秣陵街道双龙大道 1500 号',
    intro: '面向宁镇扬及皖南区域的型材、电缆代售店。',
    hasLogo: false,
    createdAt: '2024-09-15 10:20',
    updatedAt: '2024-09-18 15:40',
    ops: {
      type: '入驻开店',
      auditNo: 'SH20240915006',
      at: '2024-09-18 15:40',
      by: '平台运营-王琳',
      opinion: '营业执照经营范围未包含建材销售，且仓储场地租赁合同缺少出租方盖章页，请补充后重新提交。',
      files: ['驳回说明-SPS20240915005.pdf'],
    },
  },
  {
    id: 'SPS20240705006',
    name: '华建周转材料服务店（合肥仓）',
    status: 'frozen',
    isDefault: false,
    deposit: { required: 20000, paid: 20000, status: 'paid', paidAt: '2024-07-05 10:10', serialNo: 'BZJ202407050003', method: '在线支付' },
    openedAt: '2024-07-05 15:00',
    contact: '李强',
    phone: '137 2222 3333',
    services: ['代售', '代租'],
    categories: ['模板类', '支护类'],
    serviceAreas: ['安徽省'],
    region: { province: '安徽省', city: '合肥市', district: '肥西县' },
    detailAddress: '桃花镇繁华大道 2288 号',
    intro: '安徽区域模板、钢支撑代售代租仓。',
    hasLogo: true,
    createdAt: '2024-06-28 09:40',
    updatedAt: '2024-11-12 09:15',
    ops: {
      type: '店铺冻结',
      auditNo: 'DJ20241112002',
      at: '2024-11-12 09:15',
      by: '平台运营-赵磊',
      opinion: '近 30 天内 3 笔代租订单发货超时且未响应买家投诉，店铺暂予冻结，在架商品已强制下架，请在 7 日内提交整改说明。',
      files: ['冻结通知-SPS20240705006.pdf'],
    },
  },
  {
    id: 'SPS20241118007',
    name: '华建周转材料服务店（宁波仓）',
    status: 'pending',
    isDefault: false,
    openedAt: null,
    contact: '何总',
    phone: '130 0000 1111',
    services: ['代租'],
    categories: ['脚手架类', '拼装类'],
    serviceAreas: ['浙江省'],
    region: { province: '浙江省', city: '宁波市', district: '北仑区' },
    detailAddress: '大碶街道庐山东路 99 号',
    intro: '浙东区域脚手架、盘扣代租仓，资料待完善。',
    hasLogo: false,
    createdAt: '2024-11-18 14:20',
    updatedAt: '2024-11-18 14:20',
  },
]

let shops: ProviderShop[] = seed
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
const getSnapshot = () => shops

/** 订阅当前服务商的全部店铺（店铺管理、商品管理、订单、工作台共用） */
export function useProviderShops() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

export function providerShopById(id?: string) {
  return id ? shops.find((s) => s.id === id) : undefined
}

export function providerShopName(id?: string) {
  return providerShopById(id)?.name ?? '—'
}

/** 可受理委托的店铺：仅运营中店铺 */
export function acceptableProviderShops(list: ProviderShop[] = shops) {
  return list.filter((s) => s.status === 'open')
}

export function defaultProviderShop(list: ProviderShop[] = shops) {
  const open = acceptableProviderShops(list)
  return open.find((s) => s.isDefault) ?? open[0]
}

/** 店铺是否可受理某商品：运营中 + 服务方式匹配 + 类目在受理范围内（类目为空视为不限） */
export function shopCanAccept(shop: ProviderShop, biz: 'sale' | 'rent', subCategory: string) {
  if (shop.status !== 'open') return false
  if (!shop.services.includes(biz === 'sale' ? '代售' : '代租')) return false
  return shop.categories.length === 0 || shop.categories.includes(subCategory)
}

export function upsertProviderShop(next: ProviderShop) {
  const exists = shops.some((s) => s.id === next.id)
  shops = exists ? shops.map((s) => (s.id === next.id ? next : s)) : [next, ...shops]
  if (next.isDefault) shops = shops.map((s) => (s.id === next.id ? s : { ...s, isDefault: false }))
  emit()
}

export function setDefaultProviderShop(id: string) {
  shops = shops.map((s) => ({ ...s, isDefault: s.id === id }))
  emit()
}

export function removeProviderShop(id: string) {
  shops = shops.filter((s) => s.id !== id)
  emit()
}

export function nextProviderShopId() {
  const d = new Date()
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  return `SPS${ymd}${String(shops.length + 1).padStart(3, '0')}`
}
