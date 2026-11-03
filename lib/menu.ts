export type MenuNode = {
  id: string
  label: string
  description?: string
  emphasized?: boolean
  /** 父级仅作分组入口，没有自己的页面：点击时直接进入第一个子级 */
  groupOnly?: boolean
  children?: MenuNode[]
}

const workbenchCommon = (prefix: string, role: string): MenuNode[] => [
  {
    id: `${prefix}-orders`,
    label: '订单管理',
    description: `${role}查看与处理所有销售、租赁订单`,
    groupOnly: true,
    children: [
      { id: `${prefix}-orders-sale`, label: '销售订单', description: '销售类订单列表、发货与签收' },
      { id: `${prefix}-orders-rent`, label: '租赁订单', description: '租赁类订单列表、状态流转与归还处理' },
    ],
  },
  {
    id: `${prefix}-settle`,
    label: '结算管理',
    description: `${role}的结算单、账单明细与资金往来`,
    children: [
      { id: `${prefix}-settle-bill`, label: '结算单', description: '按周期生成的结算单列表与确认' },
      { id: `${prefix}-settle-detail`, label: '账单明细', description: '每笔收支、押金、租金明细' },
      { id: `${prefix}-settle-account`, label: '账户与提现', description: '账户余额、提现申请与记录' },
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
      { id: 'provider-dashboard', label: '我的工作台', description: '服务商概览：受托商品、服务订单、佣金结算' },
      {
        id: 'provider-goods',
        label: '商品管理',
        emphasized: true,
        description: '受理商家委托的商品，在底价基础上加价上架、代为出售与出租',
      },
      ...workbenchCommon('provider', '服务商'),
    ],
  },
  {
    id: 'ops',
    label: '运营工作台',
    children: [
      { id: 'ops-dashboard', label: '运营概览', description: '平台整体 GMV、店铺数、订单与用户趋势' },
      { id: 'ops-users', label: '用户管理', description: '商家、买/租方、服务商账号管理与权限' },
      { id: 'ops-audit-shop', label: '店铺审核', description: '店铺入驻与资质审核' },
      { id: 'ops-audit-goods', label: '商品上架审核', description: '商家 / 服务商上架单审核（新增商品无需审核）' },
      { id: 'ops-orders', label: '订单监控', description: '全平台订单、纠纷与异常监控' },
      { id: 'ops-settings', label: '系统设置', description: '租售规则、费率、字典与通知配置' },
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

/** 将仅作分组的父级入口解析为其默认子级（第一个子级），其余 id 原样返回 */
export function resolveMenuTarget(id: string): string {
  const trail = findPath(menuTree, id)
  const node = trail?.[trail.length - 1]
  if (node?.groupOnly && node.children?.length) return resolveMenuTarget(node.children[0].id)
  return id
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
