'use client'

import { useState } from 'react'
import { AlertTriangle, ArrowLeft, Clock, Download, Lock, Paperclip, Plus, Search, Store } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { RichTextEditor, RichTextView } from '@/components/rich-text-editor'
import { ListRow, listMinWidth } from '@/components/list-row'
import { ShopSubmitConfirmDialog } from '@/components/shop-submit-confirm'
import { DEFAULT_SHOP_DEPOSIT, ShopDepositPage, ShopDepositSummary, type ShopDeposit } from '@/components/shop-deposit-page'
import {
  CategoryPicker,
  Select,
  categoryTree,
  LogoUploader,
  MAX_CATEGORIES,
  RegionCascader,
  type Region,
} from '@/components/shop-form-fields'

/**
 * 与运营端店铺管理对齐：
 * draft 草稿（仅保存基础信息，可继续编辑 / 删除）→ reviewing 审核中（可编辑补充资料）→ open 运营中；
 * rejected 运营驳回（可修改后重新提交）；frozen 运营冻结（商家不可操作）；closed 商家主动关闭。
 */
type ShopStatus = 'open' | 'draft' | 'reviewing' | 'rejected' | 'frozen' | 'closed'

type AuditType = '入驻开店' | '资质变更' | '店铺信息变更'

/** 运营端最近一次审核 / 冻结记录 */
type OpsRecord = {
  type: AuditType | '店铺冻结'
  auditNo: string
  at: string
  by?: string
  opinion?: string
  files?: string[]
}

type OrgLevel = 'self' | 'sub'

/** 单位路径：[二级单位, 三级单位?, 项目部?]，本级为二级单位 */
type UnitPath = [string] | [string, string] | [string, string, string]

const UNIT_LEVEL_NAMES = ['二级单位', '三级单位', '项目部'] as const

function unitLevelName(unit: UnitPath) {
  return UNIT_LEVEL_NAMES[unit.length - 1]
}

function unitLabel(unit: UnitPath) {
  return unit.join(' - ')
}

type Shop = {
  id: string
  name: string
  status: ShopStatus
  openedAt: string | null
  contact: string
  phone: string
  /** 联系邮箱，非必填 */
  email?: string
  unit: UnitPath
  orgLevel: OrgLevel
  categories: string[]
  region: Region
  detailAddress: string
  intro: string
  hasLogo: boolean
  createdAt: string
  updatedAt: string
  /** 最近一次运营端审核 / 冻结记录（审核中、已驳回、已冻结时展示） */
  ops?: OpsRecord
  /** 店铺保证金（平台收取），未缴纳时操作列提供缴纳入口 */
  deposit?: ShopDeposit
}

function fullAddress(shop: Pick<Shop, 'region' | 'detailAddress'>) {
  const { province, city, district } = shop.region
  const parts = province === city ? [province, district] : [province, city, district]
  return [...parts, shop.detailAddress].filter(Boolean).join(' ')
}

const statusMeta: Record<ShopStatus, { label: string; className: string }> = {
  open: { label: '运营中', className: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  draft: { label: '草稿', className: 'bg-muted text-muted-foreground ring-border' },
  reviewing: { label: '审核中', className: 'bg-[#1890ff]/10 text-[#1890ff] ring-[#1890ff]/30' },
  rejected: { label: '已驳回', className: 'bg-red-50 text-red-700 ring-red-200' },
  frozen: { label: '已冻结', className: 'bg-orange-50 text-orange-700 ring-orange-200' },
  closed: { label: '已关闭', className: 'bg-gray-100 text-gray-600 ring-gray-200' },
}

const CURRENT_UNIT = '华东建设工程有限公司'

const shops: Shop[] = [
  {
    id: 'SP20240301001',
    name: '沪上循环物资租售旗舰店',
    status: 'open',
    deposit: { required: 20000, paid: 20000, status: 'paid', paidAt: '2024-03-01 09:40', serialNo: 'BZJ202403010001', method: '对公转账' },
    openedAt: '2024-03-01 10:20',
    contact: '王敏',
    phone: '138 0011 2233',
    email: 'wangmin@hdjs.example.com',
    unit: [CURRENT_UNIT],
    orgLevel: 'self',
    categories: ['模板类', '支护类', '脚手架类'],
    region: { province: '上海市', city: '上海市', district: '浦东新区' },
    detailAddress: '张江路 100 号 3 号楼',
    intro: [
      '<h3>华东建设工程有限公司周转材料店</h3>',
      '<p>专注<strong>建筑模板、支护体系、脚手架</strong>等循环物资的租赁与销售，为长三角地区房建、市政与地铁项目提供整体周转材料方案配置。</p>',
      '<figure class="rt-figure"><img src="/images/shop-materials-warehouse.png" alt="周转材料仓储基地" /><figcaption>苏州吴江周转材料仓储基地（占地 120 亩）</figcaption></figure>',
      '<p>主营品类：</p>',
      '<ul><li>钢支撑、钢围檩等基坑支护体系，含进出场质检</li><li>盘扣式、碗扣式脚手架及配套扣件</li><li>组合钢模板、铝合金模板及竹胶板</li></ul>',
      '<figure class="rt-figure"><img src="/images/shop-steel-depot.png" alt="钢支撑堆场" /><figcaption>钢支撑标准节堆场，支持 9m / 12m 标准节与 6m 调节节组合</figcaption></figure>',
      '<p>服务保障：自有车队 50km 内次日达，租赁物归还按损耗标准结算，支持自提与第三方质检。</p>',
    ].join(''),
    hasLogo: true,
    createdAt: '2024-02-26 15:02',
    updatedAt: '2024-09-18 09:41',
  },
  {
    id: 'SP20240415002',
    name: '脚手架与支护租赁中心（松江）',
    status: 'open',
    deposit: { required: 20000, paid: 20000, status: 'reviewing', paidAt: '2024-11-04 16:20', serialNo: 'BZJ202411040312', method: '对公转账' },
    openedAt: '2024-04-15 14:05',
    contact: '李强',
    phone: '139 2233 4455',
    email: 'liqiang@hdjs.example.com',
    unit: [CURRENT_UNIT],
    orgLevel: 'self',
    categories: ['脚手架类', '支护类', '拼装类', '型材类'],
    region: { province: '上海市', city: '上海市', district: '松江区' },
    detailAddress: '沪松公路 2000 号',
    intro: '盘扣脚手架、钢支撑、拼装式围挡等短租与长租。',
    hasLogo: true,
    createdAt: '2024-04-10 11:30',
    updatedAt: '2024-10-02 16:12',
  },
  {
    id: 'SP20241105009',
    name: '围挡与临建物资租售店（青浦）',
    status: 'open',
    deposit: { required: 20000, paid: 0, status: 'unpaid' },
    openedAt: '2024-11-05 15:30',
    contact: '高远',
    phone: '186 2233 7788',
    email: 'gaoyuan@hdjs.example.com',
    unit: [CURRENT_UNIT],
    orgLevel: 'self',
    categories: ['拼装类', '房屋建筑类', '其他材料'],
    region: { province: '上海市', city: '上海市', district: '青浦区' },
    detailAddress: '崧泽大道 6088 号',
    intro: '装配式围挡、临时用房、集装箱房等临建物资的租赁与销售。',
    hasLogo: true,
    createdAt: '2024-11-02 10:18',
    updatedAt: '2024-11-05 15:30',
  },
  {
    id: 'SP20240620003',
    name: '电线电缆周转物资店',
    status: 'rejected',
    openedAt: null,
    ops: {
      type: '入驻开店',
      auditNo: 'SA20241022007',
      at: '2024-10-23 11:20',
      by: '平台运营 · 李审',
      opinion: '营业执照经营范围不含「电线电缆租赁 / 销售」，且未上传店铺 Logo，请补充经营范围变更证明后重新提交。',
      files: ['经营范围核验截图.png', '入驻资料补充清单.pdf'],
    },
    contact: '赵雪',
    phone: '137 6655 8899',
    unit: [CURRENT_UNIT],
    orgLevel: 'self',
    categories: ['电线电缆', '其他材料'],
    region: { province: '上海市', city: '上海市', district: '徐汇区' },
    detailAddress: '漕河泾开发区 88 号',
    intro: '临电电缆、配电箱等周转物资租赁与二手销售。',
    hasLogo: false,
    createdAt: '2024-06-20 09:12',
    updatedAt: '2024-06-20 09:12',
  },
  {
    id: 'SP20230812004',
    name: '轨道型材租赁店（苏州分公司）',
    status: 'open',
    openedAt: '2023-08-12 09:00',
    contact: '陈浩',
    phone: '136 1122 3344',
    unit: [CURRENT_UNIT, '苏州分公司'],
    orgLevel: 'sub',
    categories: ['轨道类', '型材类', '拼装类'],
    region: { province: '江苏省', city: '苏州市', district: '工业园区' },
    detailAddress: '星湖街 328 号',
    intro: '施工轨道、钢型材等循环物资租赁。',
    hasLogo: true,
    createdAt: '2023-08-05 10:00',
    updatedAt: '2024-07-30 18:20',
  },
  {
    id: 'SP20241008005',
    name: '房屋建筑类物资租售店（杭州分公司）',
    status: 'reviewing',
    openedAt: null,
    ops: { type: '入驻开店', auditNo: 'SA20241026003', at: '2024-10-26 09:12' },
    contact: '周丽',
    phone: '135 9988 7766',
    email: 'shop04@hdjs.example.com',
    unit: [CURRENT_UNIT, '杭州分公司'],
    orgLevel: 'sub',
    categories: ['房屋建筑类', '模板类', '其他材料'],
    region: { province: '浙江省', city: '杭州市', district: '滨江区' },
    detailAddress: '江南大道 588 号',
    intro: '活动板房、集装箱房及配套建筑物资租售。',
    hasLogo: false,
    createdAt: '2024-10-08 13:45',
    updatedAt: '2024-10-08 13:45',
  },
  {
    id: 'SP20230310008',
    name: '浦西周转材料租售店（已停业）',
    status: 'closed',
    deposit: { required: 20000, paid: 20000, status: 'paid', paidAt: '2023-03-10 10:05', serialNo: 'BZJ202303100008', method: '对公转账' },
    openedAt: '2023-03-12 09:00',
    contact: '陈芳',
    phone: '136 7788 9900',
    email: 'chenfang@hdjs.example.com',
    unit: [CURRENT_UNIT],
    orgLevel: 'self',
    categories: ['模板类', '脚手架类'],
    region: { province: '上海市', city: '上海市', district: '普陀区' },
    detailAddress: '真北路 988 号',
    intro: '<p>原浦西片区周转材料租售门店，业务已并入沪上循环物资租售旗舰店，于 2024 年 8 月主动关闭。</p>',
    hasLogo: false,
    createdAt: '2023-03-08 14:20',
    updatedAt: '2024-08-30 17:10',
  },
  {
    id: 'SP20230105006',
    name: '模板支护租赁店（嘉兴项目部）',
    status: 'closed',
    openedAt: '2023-01-05 10:30',
    contact: '孙伟',
    phone: '131 4455 6677',
    unit: [CURRENT_UNIT, '嘉兴分公司', '南湖项目部'],
    orgLevel: 'sub',
    categories: ['模板类', '支护类'],
    region: { province: '浙江省', city: '嘉兴市', district: '南湖区' },
    detailAddress: '中环南路 1500 号',
    intro: '项目周边模板、支护物资就近周转租赁。',
    hasLogo: true,
    createdAt: '2022-12-28 09:00',
    updatedAt: '2024-05-16 14:08',
  },
  {
    id: 'SP20240518007',
    name: '临建设施租赁店（闵行）',
    status: 'frozen',
    openedAt: '2024-05-18 10:00',
    contact: '吴昊',
    phone: '133 7788 9900',
    unit: [CURRENT_UNIT],
    orgLevel: 'self',
    categories: ['房屋建筑类', '其他材料'],
    region: { province: '上海市', city: '上海市', district: '闵行区' },
    detailAddress: '莘庄工业区春光路 99 号',
    intro: '活动板房、围挡、临时用房等临建设施租赁。',
    hasLogo: true,
    createdAt: '2024-05-10 16:40',
    updatedAt: '2024-10-28 15:30',
    ops: {
      type: '店铺冻结',
      auditNo: 'OPS20241028002',
      at: '2024-10-28 15:30',
      by: '平台运营 · 王监',
      opinion: '近 30 天售后投诉 3 起且未按期处理，店铺冻结，在架商品已强制下架。整改完成后请联系平台运营申请恢复。',
      files: ['投诉工单汇总.xlsx'],
    },
  },
  {
    id: 'SP20241101008',
    name: '钢材型材直供店',
    status: 'reviewing',
    openedAt: null,
    contact: '郑华',
    phone: '150 1122 6688',
    unit: [CURRENT_UNIT],
    orgLevel: 'self',
    categories: ['型材类', '轨道类'],
    region: { province: '上海市', city: '上海市', district: '宝山区' },
    detailAddress: '蕰川路 1888 号',
    intro: '工字钢、槽钢、钢轨等型材销售与租赁。',
    hasLogo: false,
    createdAt: '2024-11-01 10:05',
    updatedAt: '2024-11-01 10:05',
    ops: { type: '入驻开店', auditNo: 'SA20241101008', at: '2024-11-01 10:05' },
  },
  {
    id: 'SP20241106009',
    name: '松江周转材料仓储店',
    status: 'draft',
    openedAt: null,
    contact: '刘晨',
    phone: '137 0188 2255',
    unit: [CURRENT_UNIT],
    orgLevel: 'self',
    categories: ['模板类'],
    region: { province: '上海市', city: '上海市', district: '松江区' },
    detailAddress: '',
    intro: '',
    hasLogo: false,
    createdAt: '2024-11-06 14:20',
    updatedAt: '2024-11-06 14:20',
  },
]

function StatusBadge({ status }: { status: ShopStatus }) {
  const meta = statusMeta[status]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
        meta.className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {meta.label}
    </span>
  )
}

function ActionLink({
  children,
  onClick,
  tone = 'primary',
}: {
  children: React.ReactNode
  onClick?: () => void
  tone?: 'primary' | 'danger' | 'muted' | 'warn'
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'text-xs hover:underline',
        tone === 'primary' && 'text-[#1890ff]',
        tone === 'warn' && 'font-medium text-amber-600',
        tone === 'danger' && 'text-red-600',
        tone === 'muted' && 'text-muted-foreground',
      )}
    >
      {children}
    </button>
  )
}

function HintTag({ children, title }: { children: React.ReactNode; title?: string }) {
  return (
    <span className="rounded bg-muted px-1.5 text-[10px] leading-4 text-muted-foreground ring-1 ring-inset ring-border" title={title}>
      {children}
    </span>
  )
}

/** 按店铺名称查找商家店铺（商品管理按店铺名归属，用于上架前校验保证金） */
export function merchantShopByName(name: string) {
  return shops.find((s) => s.name === name)
}

/** 保证金入口：开店审核通过后一次性缴纳，仅未缴纳时显示操作链接 */
function DepositAction({ shop, onDeposit }: { shop: Shop; onDeposit: () => void }) {
  const d = shop.deposit ?? DEFAULT_SHOP_DEPOSIT
  if (d.status !== 'unpaid') return null
  return (
    <ActionLink onClick={onDeposit} tone="warn">
      缴纳保证金
    </ActionLink>
  )
}

function RowActions({
  shop,
  onDetail,
  onEdit,
  onClose,
  onSubmit,
  onDeposit,
  onDelete,
}: {
  shop: Shop
  onDetail: () => void
  onEdit: () => void
  onClose: () => void
  onSubmit: () => void
  onDeposit: () => void
  onDelete: () => void
}) {
  const common = <ActionLink onClick={onDetail}>详情</ActionLink>
  const deposit = <DepositAction shop={shop} onDeposit={onDeposit} />
  if (shop.orgLevel === 'sub') {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {common}
        <HintTag title="下级单位的店铺仅支持查看，请由所属单位进行管理">仅可查看</HintTag>
      </div>
    )
  }
  switch (shop.status) {
    case 'open':
      return (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {common}
          <ActionLink onClick={onEdit}>编辑</ActionLink>
          {deposit}
          <ActionLink tone="danger" onClick={onClose}>
            关闭店铺
          </ActionLink>
        </div>
      )
    case 'draft':
      return (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {common}
          <ActionLink onClick={onEdit}>继续编辑</ActionLink>
          <ActionLink onClick={onSubmit}>提交开店审核</ActionLink>
          <ActionLink tone="danger" onClick={onDelete}>
            删除
          </ActionLink>
        </div>
      )
    case 'reviewing':
      return (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {common}
          <ActionLink onClick={onEdit}>编辑</ActionLink>
          <HintTag title={`审核单 ${shop.ops?.auditNo ?? ''}，审核期间可补充修改资料，修改后同步至平台运营`}>审核中</HintTag>
        </div>
      )
    case 'rejected':
      return (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {common}
          <ActionLink onClick={onEdit}>修改</ActionLink>
          <ActionLink onClick={onSubmit}>重新提交</ActionLink>
        </div>
      )
    case 'frozen':
      return (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {common}
          <HintTag title="店铺已被平台运营冻结，整改后请联系运营申请恢复">运营冻结</HintTag>
        </div>
      )
    case 'closed':
      return (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {common}
          <ActionLink onClick={onSubmit}>申请重新开通</ActionLink>
        </div>
      )
  }
}

type Filters = { id: string; name: string; status: ShopStatus | ''; category: string; includeSub: boolean }

const emptyFilters: Filters = { id: '', name: '', status: '', category: '', includeSub: false }

const statusOrder: ShopStatus[] = ['open', 'reviewing', 'rejected', 'draft', 'frozen', 'closed']
const statusOptions: { label: string; value: ShopStatus }[] = statusOrder.map((value) => ({ label: statusMeta[value].label, value }))

const allCategories = categoryTree.flatMap((g) => g.children)

function FilterInput({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string
  value: string
  placeholder: string
  onChange: (v: string) => void
}) {
  return (
    <input
      aria-label={label}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className="h-9 flex-1 rounded border border-border bg-background px-3 text-sm placeholder:text-xs placeholder:text-muted-foreground/60"
    />
  )
}

function FilterPanel({
  draft,
  onDraftChange,
  onSearch,
  onReset,
  onCreate,
}: {
  draft: Filters
  onDraftChange: (next: Filters) => void
  onSearch: () => void
  onReset: () => void
  onCreate: () => void
}) {
  const statusLabel = statusOptions.find((o) => o.value === draft.status)?.label ?? ''
  return (
    <div className="flex flex-col gap-4 rounded-md bg-card p-5">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <label className="flex items-center gap-3 text-sm">
          <span className="w-16 shrink-0 text-right">店铺编号</span>
          <FilterInput
            label="店铺编号"
            value={draft.id}
            placeholder="请输入"
            onChange={(id) => onDraftChange({ ...draft, id })}
          />
        </label>
        <label className="flex items-center gap-3 text-sm">
          <span className="w-16 shrink-0 text-right">店铺名称</span>
          <FilterInput
            label="店铺名称"
            value={draft.name}
            placeholder="请输入"
            onChange={(name) => onDraftChange({ ...draft, name })}
          />
        </label>
        <div className="flex items-center gap-3 text-sm">
          <span className="w-16 shrink-0 text-right">店铺状态</span>
          <Select
            label="店铺状态"
            value={statusLabel}
            placeholder="全部"
            options={statusOptions.map((o) => o.label)}
            onChange={(label) =>
              onDraftChange({ ...draft, status: statusOptions.find((o) => o.label === label)?.value ?? '' })
            }
          />
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="w-16 shrink-0 text-right">主营类目</span>
          <Select
            label="主营类目"
            value={draft.category}
            placeholder="全部类目"
            options={allCategories}
            onChange={(category) => onDraftChange({ ...draft, category })}
          />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Button className="bg-[#1890ff] hover:bg-[#1890ff]/90" onClick={onSearch}>
          <Search data-icon="inline-start" />
          查询
        </Button>
        <Button variant="outline" onClick={onReset}>
          重置
        </Button>
        <label className="ml-4 flex cursor-pointer select-none items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={draft.includeSub}
            onChange={(e) => onDraftChange({ ...draft, includeSub: e.target.checked })}
            className="size-4 rounded border-border accent-[#1890ff]"
          />
          本级及下级
        </label>
        <Button variant="outline" className="ml-auto" onClick={onCreate}>
          <Plus data-icon="inline-start" />
          新增店铺
        </Button>
      </div>
    </div>
  )
}

function matches(shop: Shop, f: Filters) {
  if (!f.includeSub && shop.orgLevel !== 'self') return false
  if (f.id && !shop.id.toLowerCase().includes(f.id.trim().toLowerCase())) return false
  if (f.name && !shop.name.includes(f.name.trim())) return false
  if (f.status && shop.status !== f.status) return false
  if (f.category && !shop.categories.includes(f.category)) return false
  return true
}

function ConfirmCloseDialog({ shop, onCancel, onConfirm }: { shop: Shop; onCancel: () => void; onConfirm: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="presentation">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="close-shop-title"
        aria-describedby="close-shop-desc"
        className="w-full max-w-[420px] rounded-md bg-card p-6 shadow-xl"
      >
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-600">
            <AlertTriangle className="size-4" aria-hidden />
          </span>
          <div className="flex flex-col gap-2">
            <h3 id="close-shop-title" className="text-base font-semibold">
              确认关闭店铺？
            </h3>
            <p id="close-shop-desc" className="text-sm leading-relaxed text-muted-foreground">
              关闭后「{shop.name}」将从门户下架，买/租方无法浏览和下单，进行中的订单与合同不受影响。关闭后可在列表中重新开通。
            </p>
          </div>
        </div>
        <div className="mt-6 flex items-center justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onCancel}>
            取消
          </Button>
          <Button size="sm" className="bg-red-600 text-white hover:bg-red-600/90" onClick={onConfirm}>
            确认关闭
          </Button>
        </div>
      </div>
    </div>
  )
}

function ConfirmDeleteDialog({ shop, onCancel, onConfirm }: { shop: Shop; onCancel: () => void; onConfirm: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="presentation">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-shop-title"
        aria-describedby="delete-shop-desc"
        className="w-full max-w-[420px] rounded-md bg-card p-6 shadow-xl"
      >
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
            <AlertTriangle className="size-4" aria-hidden />
          </span>
          <div className="flex flex-col gap-2">
            <h3 id="delete-shop-title" className="text-base font-semibold">
              确认删除店铺？
            </h3>
            <p id="delete-shop-desc" className="text-sm leading-relaxed text-muted-foreground">
              「{shop.name}」尚未提交开店审核，删除后已填写的店铺资料将一并清除且不可恢复。
            </p>
          </div>
        </div>
        <div className="mt-6 flex items-center justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onCancel}>
            取消
          </Button>
          <Button size="sm" className="bg-red-600 text-white hover:bg-red-600/90" onClick={onConfirm}>
            确认删除
          </Button>
        </div>
      </div>
    </div>
  )
}

/** 提交开店审核的前置条件自检（草稿 / 已驳回 / 已关闭重新提交时展示） */
function submitChecklist(shop: Shop): { label: string; ok: boolean }[] {
  return [
    { label: '店铺名称、联系人及联系电话已填写', ok: shop.name.trim() !== '' && shop.contact.trim() !== '' && shop.phone.trim() !== '' },
    { label: '至少选择一个经营品类', ok: shop.categories.length > 0 },
    { label: '所在地区与详细地址已完善', ok: Boolean(shop.region.province) && shop.detailAddress.trim() !== '' },
    { label: '已上传店铺 Logo', ok: shop.hasLogo },
    { label: '店铺简介已填写', ok: shop.intro.trim() !== '' },
  ]
}

const columns = '125px minmax(160px,1.4fr) minmax(150px,1fr) 80px 135px 60px 115px'
const ACTION_WIDTH = '190px'

function OrgCell({ shop }: { shop: Shop }) {
  const label = unitLabel(shop.unit)
  return (
    <span className="flex min-w-0 items-center gap-1.5" title={label}>
      <span className="truncate text-xs">{label}</span>
      <span
        className={cn(
          'shrink-0 rounded px-1 text-[10px] leading-4 ring-1 ring-inset',
          shop.orgLevel === 'self' ? 'bg-[#1890ff]/10 text-[#1890ff] ring-[#1890ff]/30' : 'bg-muted text-muted-foreground ring-border',
        )}
      >
        {unitLevelName(shop.unit)}
      </span>
    </span>
  )
}

function ShopList({
  shops,
  onDetail,
  onEdit,
  onCreate,
  onClose,
  onSubmit,
  onDeposit,
  onDelete,
}: {
  shops: Shop[]
  onDetail: (shop: Shop) => void
  onEdit: (shop: Shop) => void
  onCreate: () => void
  onClose: (shop: Shop) => void
  onSubmit: (shop: Shop) => void
  onDeposit: (shop: Shop) => void
  onDelete: (shop: Shop) => void
}) {
  const [draft, setDraft] = useState<Filters>(emptyFilters)
  const [applied, setApplied] = useState<Filters>(emptyFilters)
  // 状态计数基于「除状态外」的其他条件，这样切换状态时各状态数量保持稳定、可点选
  const base = shops.filter((s) => matches(s, { ...applied, status: '' }))
  const visible = applied.status ? base.filter((s) => s.status === applied.status) : base
  const isFiltered = Object.values(applied).some(Boolean)

  const countOf = (status: ShopStatus) => base.filter((s) => s.status === status).length

  // 下拉 / 勾选类条件即选即生效，文本条件点「查询」后生效
  const handleDraftChange = (next: Filters) => {
    setDraft(next)
    if (next.status !== draft.status || next.category !== draft.category || next.includeSub !== draft.includeSub) {
      setApplied({ ...applied, status: next.status, category: next.category, includeSub: next.includeSub })
    }
  }
  const setStatus = (status: ShopStatus | '') => {
    setDraft({ ...draft, status })
    setApplied({ ...applied, status })
  }

  return (
    <div className="flex flex-col gap-4">
      <FilterPanel
        draft={draft}
        onDraftChange={handleDraftChange}
        onSearch={() => setApplied(draft)}
        onReset={() => {
          setDraft(emptyFilters)
          setApplied(emptyFilters)
        }}
        onCreate={onCreate}
      />

      <div className="overflow-hidden rounded-md border border-border bg-card">
        <div className="flex flex-wrap items-center gap-x-1 gap-y-1 border-b border-border px-2 py-1.5 text-xs">
          <button
            type="button"
            onClick={() => setStatus('')}
            aria-pressed={!applied.status}
            className={cn(
              'rounded px-2 py-1 font-medium hover:bg-muted',
              !applied.status && 'bg-[#1890ff]/10 text-[#1890ff]',
            )}
          >
            {isFiltered && !applied.status ? `筛选结果 ${base.length}` : `全部 ${base.length}`}
          </button>
          {statusOrder.map((status) => {
            const n = countOf(status)
            const active = applied.status === status
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatus(active ? '' : status)}
                aria-pressed={active}
                className={cn(
                  'rounded px-2 py-1 hover:bg-muted',
                  active && 'bg-[#1890ff]/10 font-medium text-[#1890ff]',
                  !active && n === 0 && 'text-muted-foreground/60',
                )}
              >
                {statusMeta[status].label} {n}
              </button>
            )
          })}
          <span className="ml-auto text-muted-foreground">
            查看范围：{applied.includeSub ? '本级及下级' : '仅本级'}
          </span>
        </div>
        <div className="overflow-x-auto">
          <div style={{ minWidth: listMinWidth(columns, ACTION_WIDTH, '1040px') }}>
            <ListRow template={columns} index="header" action="操作" actionWidth={ACTION_WIDTH} header>
              <span>店铺编号</span>
              <span>店铺名称</span>
              <span>所属单位</span>
              <span>状态</span>
              <span>开通时间</span>
              <span>联系人</span>
              <span>联系人电话</span>
            </ListRow>
            {visible.length === 0 && (
              <p className="px-4 py-12 text-center text-sm text-muted-foreground">没有符合筛选条件的店铺</p>
            )}
            {visible.map((shop, i) => (
              <ListRow
                key={shop.id}
                template={columns}
                index={i + 1}
                actionWidth={ACTION_WIDTH}
                action={
                  <RowActions
                    shop={shop}
                    onDetail={() => onDetail(shop)}
                    onEdit={() => onEdit(shop)}
                    onClose={() => onClose(shop)}
                    onSubmit={() => onSubmit(shop)}
                    onDeposit={() => onDeposit(shop)}
                    onDelete={() => onDelete(shop)}
                  />
                }
              >
                <span className="font-mono text-xs text-muted-foreground">{shop.id}</span>
                <button
                  type="button"
                  onClick={() => onDetail(shop)}
                  className="truncate text-left font-medium hover:text-[#1890ff]"
                >
                  {shop.name}
                </button>
                <OrgCell shop={shop} />
                <StatusBadge status={shop.status} />
                <span className="text-xs tabular-nums text-muted-foreground">{shop.openedAt ?? '—'}</span>
                <span>{shop.contact}</span>
                <span className="tabular-nums">{shop.phone}</span>
              </ListRow>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between px-4 py-3 text-xs text-muted-foreground">
          <span>共 {visible.length} 条</span>
          <div className="flex items-center gap-1">
            <span className="flex h-7 w-7 items-center justify-center rounded border border-border">‹</span>
            <span className="flex h-7 w-7 items-center justify-center rounded border border-[#1890ff] text-[#1890ff]">1</span>
            <span className="flex h-7 w-7 items-center justify-center rounded border border-border">›</span>
            <span className="ml-2 flex h-7 items-center rounded border border-border px-2">10 条/页</span>
          </div>
        </div>
      </div>
    </div>
  )
}

function Field({
  label,
  required,
  children,
  span,
  hint,
}: {
  label: string
  required?: boolean
  children: React.ReactNode
  span?: boolean
  hint?: string
}) {
  return (
    <div className={cn('flex flex-col gap-1.5 text-sm', span && 'md:col-span-2')}>
      <span className="flex items-baseline gap-2 text-muted-foreground">
        <span>
          {required && <span className="mr-0.5 text-red-500">*</span>}
          {label}
        </span>
        {hint && <span className="text-xs text-muted-foreground/80">{hint}</span>}
      </span>
      {children}
    </div>
  )
}

const FIELD_CLASS =
  'w-full rounded border border-border bg-background px-3 text-sm text-foreground outline-none transition-colors placeholder:text-xs placeholder:text-muted-foreground/60 focus:border-[#1890ff] focus:ring-2 focus:ring-[#1890ff]/20'

function Input({
  placeholder,
  value,
  onChange,
  maxLength,
  type = 'text',
}: {
  placeholder?: string
  value: string
  onChange: (v: string) => void
  maxLength?: number
  type?: 'text' | 'tel' | 'email'
}) {
  return (
    <input
      type={type}
      value={value}
      maxLength={maxLength}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className={cn(FIELD_CLASS, 'h-9')}
    />
  )
}

function Textarea({
  placeholder,
  value,
  onChange,
  maxLength,
}: {
  placeholder?: string
  value: string
  onChange: (v: string) => void
  maxLength?: number
}) {
  return (
    <div className="relative">
      <textarea
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={cn(FIELD_CLASS, 'min-h-24 resize-y py-2 leading-relaxed')}
      />
      {maxLength && (
        <span className="pointer-events-none absolute bottom-2 right-3 text-xs text-muted-foreground tabular-nums">
          {value.length}/{maxLength}
        </span>
      )}
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-md border border-border bg-card p-5">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <span className="h-3.5 w-1 rounded-full bg-[#1890ff]" aria-hidden />
        {title}
      </h2>
      {children}
    </section>
  )
}

function ShopForm({
  shop,
  onBack,
  onSubmit,
  backLabel = '返回列表',
}: {
  shop?: Shop
  onBack: () => void
  /** 提交平台运营审核 */
  onSubmit?: () => void
  backLabel?: string
}) {
  const isEdit = Boolean(shop)
  const [name, setName] = useState(shop?.name ?? '')
  const [intro, setIntro] = useState(shop?.intro ?? '')
  const [contact, setContact] = useState(shop?.contact ?? '')
  const [phone, setPhone] = useState(shop?.phone ?? '')
  const [email, setEmail] = useState(shop?.email ?? '')
  const [categories, setCategories] = useState<string[]>(shop?.categories ?? [])
  const [region, setRegion] = useState<Region>(shop?.region ?? { province: '', city: '', district: '' })
  const [detailAddress, setDetailAddress] = useState(shop?.detailAddress ?? '')
  const [hasLogo, setHasLogo] = useState(shop?.hasLogo ?? false)
  const [agreed, setAgreed] = useState(isEdit)

  const canPublish = agreed && categories.length > 0 && name.trim() !== '' && contact.trim() !== '' && phone.trim() !== ''

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft data-icon="inline-start" />
          {backLabel}
        </Button>
        {isEdit && <StatusBadge status={shop!.status} />}
      </div>

      <Section title="基本信息">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="店铺名称" required>
            <Input placeholder="请输入店铺名称，不超过 30 个字" value={name} onChange={setName} maxLength={30} />
          </Field>
          <Field label="主营类目" required span hint={`最多选择 ${MAX_CATEGORIES} 个类目，首个类目将作为店铺主类目展示`}>
            <CategoryPicker value={categories} onChange={setCategories} />
          </Field>
          <Field label="店铺地址" required span>
            <RegionCascader
              value={region}
              onChange={setRegion}
              detail={detailAddress}
              onDetailChange={setDetailAddress}
            />
          </Field>
          <Field label="店铺 Logo" required span>
            <LogoUploader hasLogo={hasLogo} onToggle={() => setHasLogo((v) => !v)} />
          </Field>
          <Field label="店铺简介" span>
            <RichTextEditor
              value={intro}
              onChange={setIntro}
              placeholder="介绍店铺的经营范围、服务特色、资质荣誉等，可插入门店 / 仓储实景图"
              minHeight={160}
              maxLength={1000}
            />
          </Field>
        </div>
      </Section>

      <Section title="联系人信息">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="联系人" required>
            <Input placeholder="请输入联系人姓名" value={contact} onChange={setContact} maxLength={20} />
          </Field>
          <Field label="联系人电话" required>
            <Input type="tel" placeholder="请输入手机号" value={phone} onChange={setPhone} maxLength={11} />
          </Field>
          <Field label="联系邮箱" hint="用于接收订单、对账等通知">
            <Input type="email" placeholder="请输入联系邮箱（选填）" value={email} onChange={setEmail} />
          </Field>
        </div>
      </Section>

      <div className="sticky bottom-0 flex flex-col items-center gap-3 rounded-md border border-border bg-card px-5 py-4 text-center">
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="size-4 accent-[#1890ff]"
          />
          <span>
            请阅读并同意
            <button type="button" className="mx-0.5 text-[#1890ff] hover:underline">
              《租售店铺开店须知》
            </button>
            后发布
          </span>
        </label>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button className="bg-[#1890ff] hover:bg-[#1890ff]/90" disabled={!canPublish} onClick={onSubmit}>
            {shop?.status === 'open' ? '保存并提交变更审核' : shop?.status === 'rejected' ? '修改后重新提交审核' : '保存并提交开店审核'}
          </Button>
          <Button variant="outline" onClick={onBack}>
            {isEdit ? '仅保存' : '仅保存（未开通）'}
          </Button>
          <Button variant="ghost" onClick={onBack}>
            取消
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          {!agreed
            ? '勾选同意开店须知后方可提交'
            : categories.length === 0
              ? '请选择主营类目后提交'
              : shop?.status === 'open'
                ? '店铺名称、主营类目、地址等关键信息的变更需经平台运营审核，审核期间店铺照常营业，通过后新信息生效'
                : '提交后由平台运营审核（1 个工作日内），审核通过店铺自动开通；仅保存时状态为「未开通」'}
        </p>
      </div>
    </div>
  )
}

function DescItem({ label, value, span }: { label: string; value: React.ReactNode; span?: boolean }) {
  return (
    <div className={cn('flex flex-col gap-1 text-sm', span && 'md:col-span-2 lg:col-span-3')}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="leading-relaxed">{value}</dd>
    </div>
  )
}

function DetailActions({ shop, onEdit, onClose, onSubmit }: { shop: Shop; onEdit: () => void; onClose: () => void; onSubmit: () => void }) {
  if (shop.orgLevel === 'sub') {
    return (
      <span className="flex h-8 items-center gap-1.5 rounded border border-dashed border-border px-3 text-xs text-muted-foreground">
        <Lock className="size-3.5" aria-hidden />
        下级单位店铺，仅可查看，请由「{shop.unit[shop.unit.length - 1]}」管理
      </span>
    )
  }
  switch (shop.status) {
    case 'open':
      return (
        <>
          <Button variant="outline" size="sm" onClick={onEdit}>
            编辑
          </Button>
          <Button variant="outline" size="sm" className="text-red-600 hover:text-red-600" onClick={onClose}>
            关闭店铺
          </Button>
        </>
      )
    case 'draft':
      return (
        <>
          <Button variant="outline" size="sm" onClick={onEdit}>
            继续编辑
          </Button>
          <Button size="sm" className="bg-[#1890ff] hover:bg-[#1890ff]/90" onClick={onSubmit}>
            提交开店审核
          </Button>
        </>
      )
    case 'reviewing':
      return (
        <>
          <Button variant="outline" size="sm" onClick={onEdit}>
            编辑
          </Button>
          <span className="flex h-8 items-center gap-1.5 rounded border border-dashed border-[#1890ff]/40 bg-[#1890ff]/5 px-3 text-xs text-[#1890ff]">
            <Clock className="size-3.5" aria-hidden />
            平台运营审核中，修改后将同步至审核单
          </span>
        </>
      )
    case 'rejected':
      return (
        <>
          <Button variant="outline" size="sm" onClick={onEdit}>
            修改资料
          </Button>
          <Button size="sm" className="bg-[#1890ff] hover:bg-[#1890ff]/90" onClick={onSubmit}>
            重新提交审核
          </Button>
        </>
      )
    case 'frozen':
      return (
        <span className="flex h-8 items-center gap-1.5 rounded border border-dashed border-orange-300 bg-orange-50 px-3 text-xs text-orange-700">
          <Lock className="size-3.5" aria-hidden />
          店铺已被平台运营冻结，整改后请联系运营申请恢复
        </span>
      )
    case 'closed':
      return (
        <Button size="sm" className="bg-[#1890ff] hover:bg-[#1890ff]/90" onClick={onSubmit}>
          申请重新开通
        </Button>
      )
  }
}

const timeline: Record<ShopStatus, [string, string][]> = {
  open: [
    ['店铺开通', '平台运营审核通过，店铺上线运营'],
    ['提交开店审核', '完善店铺信息并提交平台运营'],
    ['创建店铺', '保存基础信息'],
  ],
  draft: [
    ['草稿', '仅保存了基础信息，店铺资料待完善'],
    ['创建店铺', '保存基础信息'],
  ],
  reviewing: [
    ['运营审核中', '平台运营受理中，预计 1 个工作日内反馈'],
    ['提交开店审核', '完善店铺信息并提交平台运营'],
    ['创建店铺', '保存基础信息'],
  ],
  rejected: [
    ['审核驳回', '平台运营驳回，请按审核意见修改后重新提交'],
    ['提交开店审核', '完善店铺信息并提交平台运营'],
    ['创建店铺', '保存基础信息'],
  ],
  frozen: [
    ['店铺冻结', '平台运营冻结，在架商品强制下架，在途订单继续履行'],
    ['店铺开通', '平台运营审核通过，店铺上线运营'],
    ['创建店铺', '保存基础信息'],
  ],
  closed: [
    ['店铺关闭', '商家主动关闭，商品全部下架'],
    ['店铺开通', '平台运营审核通过，店铺上线运营'],
    ['创建店铺', '保存基础信息'],
  ],
}

function OpsRecordPanel({ shop }: { shop: Shop }) {
  const rec = shop.ops
  if (!rec || !['reviewing', 'rejected', 'frozen'].includes(shop.status)) return null
  const tone =
    shop.status === 'reviewing'
      ? { box: 'border-[#1890ff]/30 bg-[#1890ff]/5', title: 'text-[#1890ff]', Icon: Clock }
      : shop.status === 'rejected'
        ? { box: 'border-red-200 bg-red-50', title: 'text-red-700', Icon: AlertTriangle }
        : { box: 'border-orange-200 bg-orange-50', title: 'text-orange-700', Icon: Lock }
  const heading = shop.status === 'reviewing' ? `${rec.type}审核中` : shop.status === 'rejected' ? `${rec.type}审核已驳回` : '店铺已被平台运营冻结'
  return (
    <section aria-label="平台运营反馈" className={cn('flex flex-col gap-3 rounded-md border p-4', tone.box)}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className={cn('flex items-center gap-1.5 text-sm font-medium', tone.title)}>
          <tone.Icon className="size-4" aria-hidden />
          {heading}
        </span>
        <span className="font-mono text-xs text-muted-foreground">{rec.auditNo}</span>
        <span className="text-xs text-muted-foreground tabular-nums">{rec.at}</span>
        {rec.by && <span className="text-xs text-muted-foreground">{rec.by}</span>}
      </div>
      {rec.opinion && <p className="text-sm leading-relaxed">{rec.opinion}</p>}
      {rec.files && rec.files.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="运营附件">
          {rec.files.map((f) => (
            <li key={f}>
              <button type="button" className="flex items-center gap-1.5 rounded border border-border bg-card px-2.5 py-1 text-xs hover:border-[#1890ff] hover:text-[#1890ff]">
                <Paperclip className="size-3.5" aria-hidden />
                {f}
                <Download className="size-3 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      {shop.status === 'reviewing' && <p className="text-xs text-muted-foreground">审核结果将以站内信与短信通知店铺联系人 {shop.contact}。</p>}
    </section>
  )
}

function ShopDetail({
  shop,
  onBack,
  onEdit,
  onClose,
  onSubmit,
}: {
  shop: Shop
  onBack: () => void
  onEdit: () => void
  onClose: () => void
  onSubmit: () => void
}) {
  const neverOpened = shop.openedAt === null
  const stats = [
    ['在售 / 在租商品', shop.status === 'open' ? '128' : '0'],
    ['累计订单', neverOpened ? '0' : '1,024'],
    ['本月成交额', shop.status === 'open' ? '¥ 186,400' : '¥ 0'],
    ['店铺评分', neverOpened ? '—' : '4.8'],
  ]

  return (
    <div className="flex flex-col gap-4">
      <Button variant="ghost" size="sm" onClick={onBack} className="self-start">
        <ArrowLeft data-icon="inline-start" />
        返回列表
      </Button>

      <OpsRecordPanel shop={shop} />

      <div className="flex flex-col gap-4 rounded-md border border-border bg-card p-5 md:flex-row md:items-center">
        <div
          className={cn(
            'flex size-16 shrink-0 items-center justify-center rounded-md',
            shop.hasLogo ? 'bg-[#1890ff]/10 text-[#1890ff]' : 'border border-dashed border-border text-muted-foreground',
          )}
          aria-label={shop.hasLogo ? '店铺 Logo' : '未上传 Logo'}
        >
          {shop.hasLogo ? <span className="text-2xl font-bold">{shop.name.slice(0, 1)}</span> : <Store className="size-7" aria-hidden />}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold">{shop.name}</h2>
            <StatusBadge status={shop.status} />
          </div>
          <p className="text-xs text-muted-foreground">
            店铺编号 <span className="font-mono">{shop.id}</span> · 主类目 {shop.categories[0]} · 开通时间{' '}
            {shop.openedAt ?? '—'}
          </p>
        </div>
        <div className="flex items-center gap-2">
            <DetailActions shop={shop} onEdit={onEdit} onClose={onClose} onSubmit={onSubmit} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map(([k, v]) => (
          <div key={k} className="rounded-md border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">{k}</p>
            <p className="mt-2 text-xl font-semibold tabular-nums">{v}</p>
          </div>
        ))}
      </div>

      <ShopDepositSummary deposit={shop.deposit} />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:col-span-2">
          <Section title="基本信息">
            <dl className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <DescItem label="店铺名称" value={shop.name} />
              <DescItem
                label="所属单位"
                value={`${unitLabel(shop.unit)}（${unitLevelName(shop.unit)}${shop.orgLevel === 'self' ? '，本级' : '，下级'}）`}
              />
              <DescItem
                label="店铺 Logo"
                value={shop.hasLogo ? <span className="text-emerald-700">已上传（1:1）</span> : <span className="text-amber-600">未上传</span>}
              />
              <DescItem
                label={`主营类目（${shop.categories.length}/${MAX_CATEGORIES}）`}
                span
                value={
                  <span className="flex flex-wrap gap-1.5">
                    {shop.categories.map((c, i) => (
                      <span
                        key={c}
                        className={cn(
                          'rounded px-2 py-0.5 text-xs',
                          i === 0 ? 'bg-[#1890ff] text-white' : 'bg-[#1890ff]/10 text-[#1890ff]',
                        )}
                      >
                        {i === 0 && '主 · '}
                        {c}
                      </span>
                    ))}
                  </span>
                }
              />
              <DescItem
                label="店铺地址"
                span
                value={
                  <span className="flex flex-col gap-0.5">
                    <span>{fullAddress(shop)}</span>
                    <span className="text-xs text-muted-foreground">
                      {shop.region.province} / {shop.region.city} / {shop.region.district}
                    </span>
                  </span>
                }
              />
              <DescItem label="店铺简介" value={<RichTextView html={shop.intro} empty="暂无简介" />} span />
            </dl>
          </Section>
          <Section title="联系人信息">
            <dl className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <DescItem label="联系人" value={shop.contact} />
              <DescItem label="联系人电话" value={<span className="tabular-nums">{shop.phone}</span>} />
              <DescItem
                label="联系邮箱"
                value={shop.email ? <span className="break-all">{shop.email}</span> : <span className="text-muted-foreground">未填写</span>}
              />
            </dl>
          </Section>
        </div>

        <div className="flex flex-col gap-4">
          <Section title="状态记录">
            <ol className="flex flex-col">
              {timeline[shop.status].map(([title, desc], i) => (
                <li key={title} className="relative flex gap-3 pb-4 last:pb-0">
                  <span className="flex flex-col items-center">
                    <span
                      className={cn('mt-1 size-2.5 rounded-full', i === 0 ? 'bg-[#1890ff]' : 'bg-border')}
                      aria-hidden
                    />
                    <span className="w-px flex-1 bg-border last:hidden" aria-hidden />
                  </span>
                  <div className="flex flex-col gap-0.5 text-sm">
                    <span className={cn(i === 0 && 'font-medium')}>{title}</span>
                    <span className="text-xs text-muted-foreground">{desc}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {i === 0 ? shop.updatedAt : shop.createdAt}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          </Section>
          <Section title="系统信息">
            <dl className="grid gap-3">
              <DescItem label="创建时间" value={<span className="tabular-nums">{shop.createdAt}</span>} />
              <DescItem label="最近更新" value={<span className="tabular-nums">{shop.updatedAt}</span>} />
              <DescItem label="所属商家" value="演示商户（上海）有限公司" />
            </dl>
          </Section>
        </div>
      </div>
    </div>
  )
}

type Mode =
  | { type: 'list' }
  | { type: 'create' }
  | { type: 'edit'; shop: Shop }
  | { type: 'detail'; shop: Shop }
  | { type: 'deposit'; shop: Shop }

export function ShopInfo({ onTitleChange }: { onTitleChange?: (title: string) => void }) {
  const [mode, setMode] = useState<Mode>({ type: 'list' })
  const [shopList, setShopList] = useState<Shop[]>(shops)
  const [closing, setClosing] = useState<Shop | null>(null)

  const [toast, setToast] = useState<string | null>(null)

  const applyUpdate = (updated: Shop) => {
    setShopList((list) => list.map((s) => (s.id === updated.id ? updated : s)))
    if (mode.type === 'detail' && mode.shop.id === updated.id) setMode({ type: 'detail', shop: updated })
  }

  const [deleting, setDeleting] = useState<Shop | null>(null)
  /** 待二次确认的提交审核（草稿 / 已驳回 / 已关闭）；运营中店铺的信息变更直接提交 */
  const [submitting, setSubmitting] = useState<{ shop: Shop; fromForm?: boolean } | null>(null)
  const requestSubmit = (shop: Shop, fromForm?: boolean) => {
    if (shop.status === 'open') submitForAudit(shop)
    else setSubmitting({ shop, fromForm })
  }
  const confirmDelete = () => {
    if (!deleting) return
    setShopList((list) => list.filter((s) => s.id !== deleting.id))
    setToast(`已删除店铺「${deleting.name}」`)
    window.setTimeout(() => setToast(null), 3200)
    setDeleting(null)
  }

  const confirmClose = () => {
    if (!closing) return
    const today = new Date().toISOString().slice(0, 10)
    applyUpdate({ ...closing, status: 'closed', updatedAt: today, ops: undefined })
    setClosing(null)
  }

  /** 提交平台运营审核：未开通 / 已驳回 / 已关闭 → 入驻开店审核；运营中 → 店铺信息变更审核（店铺照常营业） */
  const submitForAudit = (shop: Shop) => {
    const now = new Date()
    const at = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`
    const auditNo = `SA${now.toISOString().slice(0, 10).replace(/-/g, '')}${String(Math.floor(Math.random() * 900) + 100)}`
    const isChange = shop.status === 'open'
    const updated: Shop = {
      ...shop,
      status: isChange ? 'open' : 'reviewing',
      updatedAt: at,
      ops: { type: isChange ? '店铺信息变更' : '入驻开店', auditNo, at },
    }
    applyUpdate(updated)
    setToast(isChange ? `变更已提交平台运营审核（${auditNo}），审核期间店铺照常营业` : `已提交平台运营审核（${auditNo}），结果将通知 ${shop.contact}`)
    window.setTimeout(() => setToast(null), 3200)
    go({ type: 'list' })
  }

  const dialog = (
    <>
      {closing && <ConfirmCloseDialog shop={closing} onCancel={() => setClosing(null)} onConfirm={confirmClose} />}
      {deleting && <ConfirmDeleteDialog shop={deleting} onCancel={() => setDeleting(null)} onConfirm={confirmDelete} />}
      {submitting && (
        <ShopSubmitConfirmDialog
          shopName={submitting.shop.name}
          isResubmit={submitting.shop.status === 'rejected'}
          rejection={submitting.shop.status === 'rejected' && submitting.shop.ops?.opinion ? { by: submitting.shop.ops.by, at: submitting.shop.ops.at, opinion: submitting.shop.ops.opinion } : undefined}
          checklist={submitting.fromForm ? submitChecklist(submitting.shop).map((c) => ({ ...c, ok: true })) : submitChecklist(submitting.shop)}
          onCancel={() => setSubmitting(null)}
          onConfirm={() => {
            const target = submitting.shop
            setSubmitting(null)
            submitForAudit(target)
          }}
        />
      )}
      {toast && (
        <div role="status" className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-md bg-foreground px-4 py-2 text-sm text-background shadow-lg">
          {toast}
        </div>
      )}
    </>
  )

  const go = (next: Mode) => {
    setMode(next)
    onTitleChange?.(
      next.type === 'list'
        ? '店铺管理'
        : next.type === 'create'
          ? '新增店铺'
          : next.type === 'edit'
            ? '编辑店铺'
            : next.type === 'deposit'
              ? '缴纳保证金'
              : '店铺详情',
    )
  }

  switch (mode.type) {
    case 'list':
      return (
        <>
          <ShopList
            shops={shopList}
            onDetail={(shop) => go({ type: 'detail', shop })}
            onEdit={(shop) => go({ type: 'edit', shop })}
            onCreate={() => go({ type: 'create' })}
            onClose={setClosing}
            onSubmit={requestSubmit}
            onDeposit={(shop) => go({ type: 'deposit', shop })}
            onDelete={setDeleting}
          />
          {dialog}
        </>
      )
    case 'deposit':
      return (
        <ShopDepositPage
          shop={mode.shop}
          onBack={() => go({ type: 'list' })}
          onPaid={(deposit) => applyUpdate({ ...mode.shop, deposit })}
        />
      )
    case 'create':
      return (
        <>
          <ShopForm onBack={() => go({ type: 'list' })} />
          {dialog}
        </>
      )
    case 'edit':
      return (
        <>
          <ShopForm shop={mode.shop} onBack={() => go({ type: 'list' })} onSubmit={() => requestSubmit(mode.shop, true)} />
          {dialog}
        </>
      )
    case 'detail':
      return (
        <>
          <ShopDetail
            shop={mode.shop}
            onBack={() => go({ type: 'list' })}
            onEdit={() => go({ type: 'edit', shop: mode.shop })}
            onClose={() => setClosing(mode.shop)}
            onSubmit={() => requestSubmit(mode.shop)}
          />
          {dialog}
        </>
      )
  }
}
