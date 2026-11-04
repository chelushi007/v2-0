'use client'

import { Building2, Handshake, ShieldCheck, Store } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { opsRole, userRoles, type RoleId } from '@/lib/menu'

export { PortalPage } from '@/components/portal-page'

const roleIcons: Record<RoleId, typeof Store> = {
  seller: Store,
  buyer: Building2,
  provider: Handshake,
  ops: ShieldCheck,
}

const roleDesc: Record<RoleId, string> = {
  seller: '管理店铺、发布租售商品、处理订单与结算',
  buyer: '查看在租商品、订单、账单与合同',
  provider: '管理受托商品、服务订单与佣金结算',
  ops: '平台用户、审核、订单监控与系统配置',
}

export function EntryPage({
  onPick,
  onBackPortal,
}: {
  onPick: (role: RoleId) => void
  onBackPortal: () => void
}) {
  const roles = [...userRoles, opsRole]
  return (
    <div className="flex min-h-full flex-col items-center justify-center bg-[#f0f2f5] p-6">
      <div className="w-full max-w-4xl">
        <div className="mb-8 flex flex-col items-center gap-2 text-center">
          <div className="flex size-10 items-center justify-center rounded bg-[#1890ff] text-white">
            <Store className="size-5" aria-hidden />
          </div>
          <h1 className="text-xl font-semibold">选择工作台入口</h1>
          <p className="text-sm text-muted-foreground">当前账号拥有多个身份，请选择要进入的工作台</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {roles.map((r) => {
            const Icon = roleIcons[r.id]
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => onPick(r.id)}
                className="flex flex-col gap-3 rounded-md border border-border bg-card p-5 text-left transition-colors hover:border-[#1890ff] hover:shadow-sm"
              >
                <div className="flex size-10 items-center justify-center rounded bg-[#1890ff]/10 text-[#1890ff]">
                  <Icon className="size-5" aria-hidden />
                </div>
                <div>
                  <p className="font-medium">{r.id === 'ops' ? '运营工作台' : `${r.label}工作台`}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{r.account}</p>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">{roleDesc[r.id]}</p>
              </button>
            )
          })}
        </div>
        <div className="mt-6 text-center">
          <Button variant="link" className="text-muted-foreground" onClick={onBackPortal}>
            返回门户首页
          </Button>
        </div>
      </div>
    </div>
  )
}
