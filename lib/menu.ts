export type MenuNode = {
  id: string
  label: string
  description?: string
  emphasized?: boolean
  /** 不在左侧导航显示，仅通过页面内入口进入（面包屑与路由仍可用） */
  hidden?: boolean
  children?: MenuNode[]
}

const workbenchCommon = (prefix: string, role: string): MenuNode[] => [
  {
    id: `${prefix}-orders`,
    label: '订单管理',
    description: `${role}查看与处理所有销售、租赁订单`,
    children: [
      { id: `${prefix}-orders-sale`, label: '销售订单', description: '销售类订单列表、发货与签收' },
      { id: `${prefix}-orders-rent`, label: '租赁订单', description: '租赁类订单列表、状态流转与归还处理' },
    ],
  },
  {
    id: `${prefix}-settle`,
    label: '结算管理',
    description: `${role}的应收应付概览、待处理结算单与最近资金流水`,
    children: [
      {
        id: `${prefix}-settle-bill`,
        label: '结算单',
        description: '以结算单为单位跟踪结算金额与开票：结算单编号、结算金额、开票金额 / 状态 / 时间，支持查看、开具发票与下载',
      },
      {
        id: `${prefix}-settle-invoice`,
        label: '发票管理',
        description: '以结算单为单位的发票申请、开具与查看：按开票状态 / 订单类型 / 发票类型查询，查看发票单详情并下载电子发票',
      },
      {
        id: `${prefix}-settle-detail`,
        label: '账单明细',
        description: '每笔货款、租金、押金、退押金、代理货款的资金流水，按科目与收支方向查询、导出',
      },
    ],
  },
  {
    id: `${prefix}-contract`,
    label: '合同管理',
    description: `${role}签署的租赁/买卖合同归档与查看`,
  },
]

export const menuTree: MenuNode[] = [
  { id: 'portal', label: '门户首页', description: '面向所有访客的租售门户，展示店铺与商品' },
  {
    id: 'entry',
    label: '用户工作台入口选择',
    description: '登录后选择以商家、买/租方或服务商身份进入工作台',
  },
  {
    id: 'seller',
    label: '用户工作台-商家',
    children: [
      { id: 'seller-dashboard', label: '我的工作台', description: '商家经营概览：待办、订单、结算、店铺数据' },
      {
        id: 'seller-shop',
        label: '店铺管理',
        description: '店铺列表、新增店铺、店铺信息维护与开通 / 关闭',
      },
      {
        id: 'seller-goods',
        label: '商品管理',
        description: '全部商品的查询、上下架、批量操作与发布商品',
      },
      {
        id: 'seller-freight',
        label: '运费模板',
        hidden: true,
        description: '',
      },
      {
        id: 'seller-ban',
        label: '禁售模板',
        hidden: true,
        description: '',
      },
      ...workbenchCommon('seller', '商家'),
    ],
  },
  {
    id: 'buyer',
    label: '用户工作台-买/租方',
    children: [
      { id: 'buyer-dashboard', label: '我的工作台', description: '买/租方概览：在租商品、待付款、待归还' },
      ...workbenchCommon('buyer', '买/租方'),
    ],
  },
  {
    id: 'provider',
    label: '用户工作台-服务商',
    children: [
      { id: 'provider-dashboard', label: '我的工作台', description: '服务商概览：店铺、受托商品、服务订单、佣金结算' },
      {
        id: 'provider-shop',
        label: '店铺管理',
        emphasized: true,
        description: '服务商店铺列表、新增店铺、服务方式 / 受理类目 / 服务区域维护与开通 / 关闭；受托商品挂在店铺下上架',
      },
      {
        id: 'provider-goods',
        label: '商品管理',
        emphasized: true,
        description: '受理商家委托的商品并选择受理店铺，按约定加价或按原价上架收取服务费，以店铺名义代为出售与出租',
      },
      ...workbenchCommon('provider', '服务商'),
    ],
  },
  {
    id: 'ops',
    label: '运营工作台',
    children: [
      { id: 'ops-dashboard', label: '运营概览', description: '全平台概览：GMV、订单、店铺、商品与服务费趋势，待办审核入口' },
      {
        id: 'ops-shop',
        label: '店铺管理',
        description: '平台全部店铺的查询与入驻 / 变更审核',
        children: [
          { id: 'ops-shop-query', label: '店铺查询', description: '按店铺、所属单位、状态查询全平台店铺，查看店铺档案与经营数据，冻结 / 恢复店铺' },
          { id: 'ops-shop-audit', label: '店铺审核', description: '商家新开店铺、资质变更的审核：核对营业执照、经营范围与联系人，通过或驳回' },
        ],
      },
      {
        id: 'ops-goods',
        label: '商品管理',
        description: '平台全部商品与上架单的查询与审核',
        children: [
          { id: 'ops-goods-query', label: '商品查询', description: '按商品、店铺、业务类型、状态查询全平台在售 / 在租商品，强制下架违规商品' },
          { id: 'ops-goods-audit', label: '上架审核', description: '商家 / 服务商提交的上架单审核：核对价格、税率、起订量与描述合规性（新增商品无需审核）' },
        ],
      },
      {
        id: 'ops-orders',
        label: '订单监控',
        description: '全平台订单监控：按销售 / 租赁分别查看状态、服务费、超时预警与异常订单',
        children: [
          { id: 'ops-orders-sale', label: '销售订单监控', description: '全平台销售订单：状态分布、应收服务费、发货超时与售后纠纷预警' },
          { id: 'ops-orders-rent', label: '租赁订单监控', description: '全平台租赁订单：租期逾期、长时间未流转、应收服务费与异常处理' },
        ],
      },
      { id: 'ops-settle', label: '结算监控', description: '全平台对账单、押金与代理结算单监控：逾期未付、对账争议、确认超时、结清未开票、押金滞留预警与催办' },
      { id: 'ops-contracts', label: '合同监控', description: '全平台租赁 / 买卖合同监控：成交未发起、签署超时、到期与逾期、线下合同缺文件、续期待处理预警与催办' },
      {
        id: 'ops-fee',
        label: '财务管理',
        description: '平台服务费、保证金与发票的集中管理',
        children: [
          { id: 'ops-fee-service', label: '服务费管理', description: '平台服务费的确认、查询、统计（可自定义收费对象），登记线下缴纳' },
          { id: 'ops-fee-deposit', label: '保证金管理', description: '商家 / 服务商保证金的缴纳、补缴、扣罚与退还管理' },
          { id: 'ops-fee-invoice', label: '发票管理', description: '已缴纳服务费的开票查询与发票开具：按缴费方、账期、发票类型查询，开具服务费发票' },
        ],
      },
      { id: 'ops-system', label: '系统管理', description: '违禁词、服务费率、保证金配置、业务参数、数据字典与系统公告等配置' },
    ],
  },
]

export type RoleId = 'seller' | 'buyer' | 'provider' | 'ops'

export type Role = {
  id: RoleId
  label: string
  account: string
  org: string
}

export const userRoles: Role[] = [
  { id: 'seller', label: '商家', account: '演示商户', org: '演示商户（上海）有限公司' },
  { id: 'buyer', label: '买/租方', account: '演示集团', org: '演示集团股份有限公司' },
  { id: 'provider', label: '服务商', account: '演示服务商', org: '演示资产服务有限公司' },
]

export const opsRole: Role = { id: 'ops', label: '运营', account: '平台运营', org: '租售店铺运营中心' }

export function getRole(id: RoleId): Role {
  return id === 'ops' ? opsRole : userRoles.find((r) => r.id === id)!
}

export function workspaceMenu(role: RoleId): MenuNode[] {
  return menuTree.find((n) => n.id === role)?.children ?? []
}

export function findPath(nodes: MenuNode[], id: string, trail: MenuNode[] = []): MenuNode[] | null {
  for (const node of nodes) {
    const next = [...trail, node]
    if (node.id === id) return next
    if (node.children) {
      const found = findPath(node.children, id, next)
      if (found) return found
    }
  }
  return null
}
