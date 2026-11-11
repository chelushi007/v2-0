'use client'

import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Tag } from '@/components/goods-list'
import { fmtMoney, TODAY } from '@/lib/orders-data'
import { categoryTop, monitorRows, opsOverview, orderFlagMeta, ops, useOpsVersion, weeklyTrend } from '@/lib/ops-data'
import { billMonitorRows, billMonitorSummary, contractMonitorRows, contractMonitorSummary } from '@/lib/ops-monitor-data'
import { Bars, Columns, MetaTag, Section } from '@/components/ops-shared'

function Metric({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'warn' | 'good' }) {
  return (
    <div className="flex flex-col gap-1 rounded-md border border-border bg-card px-4 py-3">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className={cn('text-xl font-semibold tabular-nums', tone === 'warn' && 'text-red-600', tone === 'good' && 'text-emerald-600')}>{value}</span>
      {sub && <span className="text-xs text-muted-foreground">{sub}</span>}
    </div>
  )
}

export function OpsOverview({ onNavigate }: { onNavigate: (id: string) => void }) {
  useOpsVersion()
  const o = opsOverview()
  const [trendKey, setTrendKey] = useState<'gmv' | 'orders'>('gmv')
  const abnormal = monitorRows().filter((r) => r.flags.some((f) => f !== 'highValue')).slice(0, 6)
  const todos: [string, number, string, string][] = [
    ['店铺审核', o.shopsPending, 'ops-shop-audit', '入驻 / 变更申请待审'],
    ['上架审核', o.listingsPending, 'ops-goods-audit', '上架单待审'],
    ['服务费确认', o.feeToConfirm, 'ops-fee-service', '服务费单待确认'],
    ['异常订单', o.abnormal, 'ops-orders-rent', '逾期 / 停滞 / 纠纷'],
    ['异常结算单', billMonitorSummary(billMonitorRows()).abnormal, 'ops-settle', '逾期未付 / 对账争议 / 押金滞留'],
    ['异常合同', contractMonitorSummary(contractMonitorRows()).abnormal, 'ops-contracts', '未发起 / 签署超时 / 到期逾期'],
  ]
  const shops = ops.shops()
  const topShops = [...shops].filter((s) => s.gmv30d > 0).sort((a, b) => b.gmv30d - a.gmv30d).slice(0, 10)

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric label="平台累计成交额" value={fmtMoney(o.gmv)} sub={`${o.orders} 笔订单 · 租赁占 ${o.rentShare}%`} />
        <Metric label="进行中订单" value={`${o.activeOrders} 笔`} sub={`自营 ${o.bySource.self} · 服务商代理 ${o.bySource.agent}`} />
        <Metric label="营业中店铺 / 在架商品" value={`${o.shopsOpen} / ${o.goodsOn}`} sub={`${o.shopsPending} 家店铺、${o.listingsPending} 张上架单待审`} />
        <Metric label={`本月服务费（${TODAY.slice(5, 7)} 月）`} value={fmtMoney(o.feeMonth)} sub={`待缴纳 ${fmtMoney(o.feeToPay)}`} tone="good" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Section
            title="成交趋势（近 8 周）"
            extra={
              <div className="flex rounded border border-border text-xs" role="tablist" aria-label="趋势指标">
                {(['gmv', 'orders'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    role="tab"
                    aria-selected={trendKey === k}
                    onClick={() => setTrendKey(k)}
                    className={cn('px-3 py-1', trendKey === k ? 'bg-[#1890ff] text-white' : 'text-muted-foreground hover:bg-muted/60')}
                  >
                    {k === 'gmv' ? '成交额（万元）' : '订单数'}
                  </button>
                ))}
              </div>
            }
          >
            <Columns data={weeklyTrend} valueKey={trendKey} label={trendKey === 'gmv' ? '成交额' : '订单数'} />
          </Section>
        </div>
        <Section title="待办事项">
          <ul className="flex flex-col divide-y divide-border">
            {todos.map(([label, n, id, desc]) => (
              <li key={id}>
                <button type="button" onClick={() => onNavigate(id)} className="flex w-full items-center justify-between gap-3 py-2.5 text-left text-sm hover:text-[#1890ff]">
                  <span className="flex flex-col">
                    <span>{label}</span>
                    <span className="text-xs text-muted-foreground">{desc}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium tabular-nums', n > 0 ? 'bg-amber-50 text-amber-700' : 'bg-muted text-muted-foreground')}>{n}</span>
                    <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Section>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Section title="类目成交 TOP10（近 30 天 · 万元）">
          <Bars ranked data={categoryTop.slice(0, 10).map((c) => ({ label: c.name, value: c.gmv, sub: `${c.share}%` }))} />
        </Section>
        <Section title="店铺成交 TOP10（近 30 天）">
          <Bars ranked data={topShops.map((s) => ({ label: s.name, value: Math.round(s.gmv30d / 10_000), sub: `${s.orders30d} 单` }))} unit="万" color="bg-emerald-500" />
        </Section>
        <Section
          title="异常订单"
          extra={
            <button type="button" onClick={() => onNavigate('ops-orders-sale')} className="text-xs text-[#1890ff] hover:underline">
              进入订单监控
            </button>
          }
        >
          {abnormal.length === 0 ? (
            <p className="text-sm text-muted-foreground">当前无异常订单</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {abnormal.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <span className="flex min-w-0 flex-col">
                    <span className="font-mono text-xs">{r.id}</span>
                    <span className="truncate text-xs text-muted-foreground">{r.order.shop}</span>
                  </span>
                  <span className="flex shrink-0 flex-wrap justify-end gap-1">
                    <Tag className={r.statusCls}>{r.statusLabel}</Tag>
                    {r.flags
                      .filter((f) => f !== 'highValue')
                      .map((f) => (
                        <MetaTag key={f} meta={orderFlagMeta[f]} />
                      ))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </div>
  )
}
