"use client";

import { useMemo } from "react";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  ChevronRight,
  FileText,
  Plus,
  Receipt,
  ShoppingBag,
  Store,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Tag } from "@/components/goods-list";
import { useEntrusts, type EntrustRecord } from "@/lib/entrust-store";
import { providerGoodsStats, providerShopGoodsStats } from "@/components/provider-goods";
import { useProviderShops, type ProviderShop } from "@/lib/provider-shop-store";
import {
  buildDashboard,
  type ContractAttention,
  type Dashboard as DashboardData,
  type ProviderShopStats,
  type Todo,
} from "@/lib/dashboard-data";
import { TODAY, fmtMoney, rentStatusMeta, saleStatusMeta, settleAmount, type OrderRole } from "@/lib/orders-data";
import { billStateMeta, useSettleVersion, type AnyOrder } from "@/lib/settle-data";
import { useContractVersion, type Contract } from "@/lib/contract-data";
import { menuTree, type MenuNode } from "@/lib/menu";

type Props = {
  role: OrderRole;
  onNavigate: (id: string) => void;
  onOpenOrder: (order: AnyOrder) => void;
  onOpenContract: (contract: Contract) => void;
};

const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];

function dateLabel(d: string) {
  const t = new Date(`${d}T00:00:00`);
  return `${t.getMonth() + 1}月${t.getDate()}日 星期${WEEKDAYS[t.getDay()]}`;
}

const QUICK_ACTIONS: Record<OrderRole, { label: string; target: string; icon: typeof Plus; primary?: boolean }[]> = {
  seller: [
    { label: "发布商品", target: "seller-goods", icon: Plus, primary: true },
    { label: "店铺管理", target: "seller-shop", icon: Store },
    { label: "合同管理", target: "seller-contract", icon: FileText },
    { label: "结算单", target: "seller-settle-bill", icon: Receipt },
  ],
  buyer: [
    { label: "租赁订单", target: "buyer-orders-rent", icon: CalendarClock, primary: true },
    { label: "销售订单", target: "buyer-orders-sale", icon: ShoppingBag },
    { label: "结算单", target: "buyer-settle-bill", icon: Receipt },
  ],
  provider: [
    { label: "受理委托", target: "provider-goods", icon: Plus, primary: true },
    { label: "店铺管理", target: "provider-shop", icon: Store },
    { label: "租赁订单", target: "provider-orders-rent", icon: CalendarClock },
    { label: "结算单", target: "provider-settle-bill", icon: Receipt },
  ],
};

const SHOP_STATUS_TAG: Record<ProviderShop["status"], { label: string; cls: string }> = {
  open: { label: "运营中", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  pending: { label: "待审核", cls: "bg-slate-100 text-slate-600 ring-slate-200" },
  reviewing: { label: "审核中", cls: "bg-sky-50 text-sky-700 ring-sky-200" },
  rejected: { label: "已驳回", cls: "bg-red-50 text-red-700 ring-red-200" },
  frozen: { label: "已冻结", cls: "bg-amber-50 text-amber-700 ring-amber-200" },
  closed: { label: "已关闭", cls: "bg-slate-100 text-slate-500 ring-slate-200" },
};

/** 服务商：店铺概览——每家店铺的状态与挂在其下的受托 / 在架商品 */
function ProviderShopGlance({
  shops,
  entrusts,
  onNavigate,
}: {
  shops: ProviderShop[];
  entrusts: EntrustRecord[];
  onNavigate: (id: string) => void;
}) {
  const visible = shops.filter((s) => s.status !== "closed").slice(0, 4);
  return (
    <section className="flex flex-col rounded-md border border-border bg-card">
      <header className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="flex items-center gap-1.5 text-sm font-medium">
          <Store className="size-4 text-muted-foreground" aria-hidden />
          我的店铺
          <span className="text-xs font-normal text-muted-foreground">
            {shops.filter((s) => s.status === "open").length}/{shops.length} 家运营中
          </span>
        </h2>
        <button type="button" className="flex items-center gap-0.5 text-xs text-[#1890ff] hover:underline" onClick={() => onNavigate("provider-shop")}>
          店铺管理
          <ChevronRight className="size-3.5" aria-hidden />
        </button>
      </header>
      {visible.length === 0 ? (
        <div className="flex flex-col items-start gap-2 px-4 py-5 text-xs text-muted-foreground">
          <span>还没有店铺，受理委托前需先开通店铺。</span>
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => onNavigate("provider-shop")}>
            去新增店铺
          </Button>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {visible.map((s) => {
            const st = providerShopGoodsStats(entrusts, s.id);
            const tag = SHOP_STATUS_TAG[s.status];
            return (
              <li key={s.id} className="flex items-center gap-3 px-4 py-2.5">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-medium" title={s.name}>
                      {s.name}
                    </span>
                    {s.isDefault && <span className="rounded bg-amber-50 px-1 text-[10px] leading-4 text-amber-700 ring-1 ring-inset ring-amber-200">默认受理</span>}
                  </div>
                  <span className="truncate text-xs text-muted-foreground">
                    {s.services.join(" / ")} ·{" "}
                    {s.serviceAreas.length ? s.serviceAreas.slice(0, 2).join("、") : "全国"}
                    {s.serviceAreas.length > 2 ? "…" : ""}
                  </span>
                </div>
                <div className="hidden flex-col items-end text-xs sm:flex">
                  <span>
                    受托 <span className="font-medium tabular-nums">{st.accepted}</span>
                  </span>
                  <span className="text-muted-foreground">
                    在架 <span className="tabular-nums">{st.listed}</span>
                  </span>
                </div>
                <Tag className={tag.cls}>{tag.label}</Tag>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function Dashboard({ role, onNavigate, onOpenOrder, onOpenContract }: Props) {
  const entrusts = useEntrusts();
  const version = useSettleVersion();
  const contractVersion = useContractVersion();
  const providerShops = useProviderShops();
  const shopStats = useMemo<ProviderShopStats>(
    () => ({
      total: providerShops.length,
      open: providerShops.filter((s) => s.status === "open").length,
      attention: providerShops.filter((s) => s.status === "rejected" || s.status === "frozen").length,
      reviewing: providerShops.filter((s) => s.status === "pending" || s.status === "reviewing").length,
    }),
    [providerShops],
  );
  const data = useMemo(
    () => buildDashboard(role, providerGoodsStats(entrusts), role === "provider" ? shopStats : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 结算 / 合同操作后重新派生
    [role, entrusts, shopStats, version, contractVersion],
  );
  const quick = (menuTree.find((n) => n.id === role)?.children ?? []).filter((n) => !n.id.endsWith("dashboard") && !n.hidden);

  return (
    <div className="flex flex-col gap-4">
      <Greeting data={data} onNavigate={onNavigate} />
      <TodoBoard todos={data.todos} onNavigate={onNavigate} />
      <KpiRow kpis={data.kpis} />
      <div className="grid gap-4 xl:grid-cols-3">
        <RecentOrders role={role} orders={data.recentOrders} onOpenOrder={onOpenOrder} onNavigate={onNavigate} />
        <div className="flex flex-col gap-4">
          {role === "provider" && <ProviderShopGlance shops={providerShops} entrusts={entrusts} onNavigate={onNavigate} />}
          <ContractGlance data={data} onNavigate={onNavigate} onOpenContract={onOpenContract} />
          <SettleGlance data={data} onNavigate={onNavigate} />
          <DueReminders data={data} onOpenOrder={onOpenOrder} onOpenContract={onOpenContract} />
        </div>
      </div>
      <QuickEntries nodes={quick} onNavigate={onNavigate} />
    </div>
  );
}

/* ---------- 问候与快捷操作 ---------- */

function Greeting({ data, onNavigate }: { data: DashboardData; onNavigate: (id: string) => void }) {
  const pending = data.todos.reduce((n, t) => n + t.count, 0);
  const urgent = data.todos.filter((t) => t.urgent && t.count > 0).length;
  return (
    <section className="flex flex-col gap-4 rounded-md border border-border bg-card px-5 py-4 md:flex-row md:items-center md:justify-between">
      <div className="flex items-center gap-4">
        <span
          aria-hidden
          className="flex size-12 shrink-0 items-center justify-center rounded-md bg-[#1890ff]/10 text-lg font-semibold text-[#1890ff]"
        >
          {data.me.slice(0, 1)}
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-base font-semibold">{data.me}</h2>
            <Tag className="bg-[#1890ff]/10 text-[#1890ff] ring-[#1890ff]/20">{data.roleLabel}</Tag>
          </div>
          <p className="text-sm text-muted-foreground">
            {dateLabel(TODAY)} · 今天有{" "}
            <span className={cn("font-medium tabular-nums", pending ? "text-foreground" : "")}>{pending}</span> 项待办
            {urgent > 0 && (
              <>
                ，其中 <span className="font-medium text-rose-600 tabular-nums">{urgent}</span> 类需要尽快处理
              </>
            )}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {QUICK_ACTIONS[data.role].map((a) => (
          <Button
            key={a.label}
            size="sm"
            variant={a.primary ? "default" : "outline"}
            className={a.primary ? "bg-[#1890ff] hover:bg-[#1890ff]/90" : undefined}
            onClick={() => onNavigate(a.target)}
          >
            <a.icon data-icon="inline-start" />
            {a.label}
          </Button>
        ))}
      </div>
    </section>
  );
}

/* ---------- 待办中心 ---------- */

function TodoBoard({ todos, onNavigate }: { todos: Todo[]; onNavigate: (id: string) => void }) {
  return (
    <section className="flex flex-col gap-3 rounded-md border border-border bg-card p-5">
      <header className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">待办中心</h3>
        <span className="text-xs text-muted-foreground">点击任一卡片进入对应列表处理</span>
      </header>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-5">
        {todos.map((t) => {
          const active = t.count > 0;
          return (
            <li key={t.key}>
              <button
                type="button"
                onClick={() => onNavigate(t.target)}
                title={t.hint}
                className={cn(
                  "group flex h-full w-full flex-col gap-1 rounded-md border px-3 py-3 text-left transition-colors",
                  active
                    ? t.urgent
                      ? "border-rose-200 bg-rose-50/60 hover:bg-rose-50"
                      : "border-[#1890ff]/30 bg-[#1890ff]/5 hover:bg-[#1890ff]/10"
                    : "border-border bg-background hover:bg-muted/40",
                )}
              >
                <span
                  className={cn(
                    "text-2xl font-semibold tabular-nums leading-none",
                    active ? (t.urgent ? "text-rose-600" : "text-[#1890ff]") : "text-muted-foreground",
                  )}
                >
                  {t.count}
                </span>
                <span className="flex items-center gap-1 text-xs font-medium">
                  {t.label}
                  <ChevronRight className="size-3 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ---------- 经营概览 ---------- */

function KpiRow({ kpis }: { kpis: DashboardData["kpis"] }) {
  return (
    <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      {kpis.map((k) => (
        <div key={k.label} className="flex flex-col gap-1 rounded-md border border-border bg-card px-4 py-3">
          <span className="text-xs text-muted-foreground">{k.label}</span>
          <span
            className={cn(
              "text-lg font-semibold tabular-nums",
              k.tone === "warn" && "text-amber-600",
              k.tone === "good" && "text-emerald-600",
            )}
          >
            {k.value}
          </span>
          {k.sub && <span className="text-xs text-muted-foreground">{k.sub}</span>}
        </div>
      ))}
    </section>
  );
}

/* ---------- 最近订单 ---------- */

function statusOf(o: AnyOrder) {
  return o.kind === "rent" ? rentStatusMeta[o.status] : saleStatusMeta[o.status];
}

function counterparty(o: AnyOrder, role: OrderRole) {
  if (role === "buyer") return o.provider ?? o.seller;
  if (role === "seller") return o.provider ? `${o.buyer}（${o.provider} 代理）` : o.buyer;
  return `${o.buyer} · 委托 ${o.seller}`;
}

function RecentOrders({
  role,
  orders,
  onOpenOrder,
  onNavigate,
}: {
  role: OrderRole;
  orders: AnyOrder[];
  onOpenOrder: (o: AnyOrder) => void;
  onNavigate: (id: string) => void;
}) {
  return (
    <section className="flex flex-col rounded-md border border-border bg-card xl:col-span-2">
      <header className="flex items-center justify-between border-b border-border px-5 py-3">
        <h3 className="text-sm font-semibold">最近订单</h3>
        <div className="flex items-center gap-3 text-xs">
          <button type="button" className="text-[#1890ff] hover:underline" onClick={() => onNavigate(`${role}-orders-sale`)}>
            销售订单
          </button>
          <button type="button" className="text-[#1890ff] hover:underline" onClick={() => onNavigate(`${role}-orders-rent`)}>
            租赁订单
          </button>
        </div>
      </header>
      <ul className="flex flex-col divide-y divide-border">
        {orders.map((o) => {
          const s = statusOf(o);
          return (
            <li key={o.id}>
              <button
                type="button"
                onClick={() => onOpenOrder(o)}
                className="flex w-full items-center gap-4 px-5 py-3 text-left transition-colors hover:bg-muted/40"
              >
                <Tag
                  className={
                    o.kind === "rent" ? "bg-violet-50 text-violet-700 ring-violet-200" : "bg-sky-50 text-sky-700 ring-sky-200"
                  }
                >
                  {o.kind === "rent" ? "租赁" : "销售"}
                </Tag>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex items-center gap-2">
                    <span className="font-mono text-xs">{o.id}</span>
                    <span className="truncate text-sm">{o.goods.name}</span>
                    <span className="text-xs text-muted-foreground">
                      × {o.quantity.toLocaleString()} {o.goods.unit}
                    </span>
                  </span>
                  <span className="truncate text-xs text-muted-foreground">{counterparty(o, role)}</span>
                </span>
                <span className="hidden text-sm font-medium tabular-nums md:block">{fmtMoney(settleAmount(o))}</span>
                <Tag className={s.className}>{s.label}</Tag>
                <span className="hidden w-24 text-right text-xs text-muted-foreground tabular-nums lg:block">
                  {o.updatedAt.slice(5, 16)}
                </span>
              </button>
            </li>
          );
        })}
        {orders.length === 0 && <li className="px-5 py-10 text-center text-sm text-muted-foreground">暂无订单</li>}
      </ul>
    </section>
  );
}

/* ---------- 结算速览 ---------- */

function SettleGlance({ data, onNavigate }: { data: DashboardData; onNavigate: (id: string) => void }) {
  const { summary, role } = data;
  const rows =
    role === "buyer"
      ? [
          { label: "待付合计", value: fmtMoney(summary.payable), tone: summary.payable ? "warn" : "" },
          { label: "押金占用", value: fmtMoney(summary.holding) },
          { label: "本月已结清", value: fmtMoney(summary.settledThisMonth), tone: "good" },
        ]
      : role === "seller"
        ? [
            { label: "应收合计", value: fmtMoney(summary.receivable), tone: summary.receivable ? "warn" : "" },
            { label: "逾期未收", value: `${summary.overdue} 单`, tone: summary.overdue ? "warn" : "" },
            { label: "本月已结清", value: fmtMoney(summary.settledThisMonth), tone: "good" },
          ]
        : [
            { label: "待收（买/租方）", value: fmtMoney(summary.receivable), tone: summary.receivable ? "warn" : "" },
            { label: "待付（委托商家）", value: fmtMoney(summary.payable), tone: summary.payable ? "warn" : "" },
            { label: "本月已结清", value: fmtMoney(summary.settledThisMonth), tone: "good" },
          ];
  const open = data.bills.filter((b) => b.actor === "me").slice(0, 3);

  return (
    <section className="flex flex-col rounded-md border border-border bg-card">
      <header className="flex items-center justify-between border-b border-border px-5 py-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <Wallet className="size-4 text-muted-foreground" />
          结算速览
        </h3>
        <button type="button" className="text-xs text-[#1890ff] hover:underline" onClick={() => onNavigate(`${role}-settle`)}>
          结算管理
        </button>
      </header>
      <dl className="grid grid-cols-3 divide-x divide-border border-b border-border">
        {rows.map((r) => (
          <div key={r.label} className="flex flex-col gap-1 px-4 py-3">
            <dt className="text-xs text-muted-foreground">{r.label}</dt>
            <dd
              className={cn(
                "text-sm font-semibold tabular-nums",
                r.tone === "warn" && "text-amber-600",
                r.tone === "good" && "text-emerald-600",
              )}
            >
              {r.value}
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-col gap-2 px-5 py-3">
        <span className="text-xs font-medium text-muted-foreground">待我方处理的结算单</span>
        {open.length === 0 ? (
          <span className="text-xs text-muted-foreground">暂无</span>
        ) : (
          <ul className="flex flex-col gap-2">
            {open.map((b) => (
              <li key={b.id}>
                <button
                  type="button"
                  onClick={() => onNavigate(`${role}-settle-bill`)}
                  className="flex w-full items-center gap-2 text-left text-xs hover:text-[#1890ff]"
                >
                  <span className="font-mono">{b.id}</span>
                  <span className="text-muted-foreground">{b.type}</span>
                  <span className="ml-auto font-medium tabular-nums">{fmtMoney(b.amount - b.paid)}</span>
                  <Tag className={billStateMeta[b.state].cls}>{billStateMeta[b.state].label}</Tag>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {data.ledger.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-border px-5 py-3">
          <span className="text-xs font-medium text-muted-foreground">最近资金流水</span>
          <ul className="flex flex-col gap-1.5">
            {data.ledger.slice(0, 3).map((e) => (
              <li key={e.id} className="flex items-center gap-2 text-xs">
                {e.flow === "in" ? (
                  <ArrowDownLeft className="size-3.5 text-emerald-600" />
                ) : (
                  <ArrowUpRight className="size-3.5 text-amber-600" />
                )}
                <span className="text-muted-foreground">{e.kind}</span>
                <span className="truncate">{e.party}</span>
                <span className={cn("ml-auto font-medium tabular-nums", e.flow === "in" ? "text-emerald-600" : "text-amber-600")}>
                  {e.flow === "in" ? "+" : "-"}
                  {fmtMoney(e.amount)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/* ---------- 合同速览 ---------- */

const ATTENTION_META: Record<
  ContractAttention["reason"],
  { label: string; action: string; cls: string }
> = {
  sign: { label: "待我签署", action: "去签署", cls: "bg-rose-50 text-rose-700 ring-rose-200" },
  waitSign: { label: "待对方签署", action: "查看", cls: "bg-amber-50 text-amber-700 ring-amber-200" },
  renewal: { label: "续租待处理", action: "去处理", cls: "bg-rose-50 text-rose-700 ring-rose-200" },
  renewalWait: { label: "续租审核中", action: "查看", cls: "bg-violet-50 text-violet-700 ring-violet-200" },
  overdue: { label: "已逾期", action: "查看", cls: "bg-rose-50 text-rose-700 ring-rose-200" },
  expiring: { label: "即将到期", action: "查看", cls: "bg-amber-50 text-amber-700 ring-amber-200" },
};

function ContractGlance({
  data,
  onNavigate,
  onOpenContract,
}: {
  data: DashboardData;
  onNavigate: (id: string) => void;
  onOpenContract: (c: Contract) => void;
}) {
  const { role, contractSum: s } = data;
  const rows = [
    { label: "履行中", value: `${s.active} 份`, tone: "default" as const },
    { label: role === "buyer" ? "待我签署" : "待对方签署", value: `${s.toSign} 份`, tone: s.toSign ? ("warn" as const) : ("default" as const) },
    { label: "30 天内到期", value: `${s.expiring + s.overdue} 份`, tone: s.overdue ? ("warn" as const) : ("default" as const) },
  ];
  const list = data.contractAttention.slice(0, 4);

  return (
    <section className="flex flex-col rounded-md border border-border bg-card">
      <header className="flex items-center justify-between border-b border-border px-5 py-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <FileText className="size-4 text-muted-foreground" />
          合同速览
        </h3>
        <button type="button" className="text-xs text-[#1890ff] hover:underline" onClick={() => onNavigate(`${role}-contract`)}>
          合同管理
        </button>
      </header>
      <dl className="grid grid-cols-3 divide-x divide-border border-b border-border">
        {rows.map((r) => (
          <div key={r.label} className="flex flex-col gap-1 px-4 py-3">
            <dt className="text-xs text-muted-foreground">{r.label}</dt>
            <dd className={cn("text-sm font-semibold tabular-nums", r.tone === "warn" && "text-amber-600")}>{r.value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-col gap-2 px-5 py-3">
        <span className="text-xs font-medium text-muted-foreground">需要关注的合同</span>
        {list.length === 0 ? (
          <span className="text-xs text-muted-foreground">所有合同均正常履行中</span>
        ) : (
          <ul className="flex flex-col gap-2">
            {list.map(({ contract: c, reason }) => {
              const m = ATTENTION_META[reason];
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => onOpenContract(c)}
                    className="group flex w-full items-center gap-2 text-left text-xs hover:text-[#1890ff]"
                  >
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="flex items-center gap-2">
                        <span className="font-mono">{c.id}</span>
                        <span className="text-muted-foreground">{c.kind}</span>
                      </span>
                      <span className="truncate text-muted-foreground">
                        {c.party}
                        {c.term && (reason === "expiring" || reason === "overdue") ? ` · 到期 ${c.term.end}` : ""}
                        {c.renewal && (reason === "renewal" || reason === "renewalWait") ? ` · 申请续租至 ${c.renewal.to}` : ""}
                      </span>
                    </span>
                    <Tag className={m.cls}>{m.label}</Tag>
                    <span className="text-[#1890ff] opacity-0 transition-opacity group-hover:opacity-100">{m.action}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {s.signedThisMonth > 0 && (
        <p className="border-t border-border px-5 py-2 text-xs text-muted-foreground">
          本月新签 <span className="font-medium tabular-nums text-foreground">{s.signedThisMonth}</span> 份 · 履行中金额{" "}
          <span className="font-medium tabular-nums text-foreground">{fmtMoney(s.activeAmount)}</span>
        </p>
      )}
    </section>
  );
}

/* ---------- 租期提醒 ---------- */

function DueReminders({
  data,
  onOpenOrder,
  onOpenContract,
}: {
  data: DashboardData;
  onOpenOrder: (o: AnyOrder) => void;
  onOpenContract: (c: Contract) => void;
}) {
  const title = data.role === "buyer" ? "租期提醒（需归还 / 续租）" : "租期提醒（到期回收）";
  return (
    <section className="flex flex-col rounded-md border border-border bg-card">
      <header className="flex items-center gap-2 border-b border-border px-5 py-3">
        <CalendarClock className="size-4 text-muted-foreground" />
        <h3 className="text-sm font-semibold">{title}</h3>
        <span className="ml-auto text-xs text-muted-foreground">按合同到期日 · 14 天内</span>
      </header>
      {data.reminders.length === 0 ? (
        <p className="px-5 py-6 text-center text-xs text-muted-foreground">近 14 天没有到期的租赁合同</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {data.reminders.slice(0, 4).map(({ order: o, contract, days }) => (
            <li key={o.id}>
              <button
                type="button"
                onClick={() => (contract ? onOpenContract(contract) : onOpenOrder(o))}
                className="flex w-full items-center gap-3 px-5 py-2.5 text-left text-xs hover:bg-muted/40"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm">{o.goods.name}</span>
                  <span className="truncate text-muted-foreground">
                    {contract ? contract.id : o.id} · 到期 {contract?.term?.end ?? o.dueDate}
                    {contract?.renewal?.state === "approved" ? "（已续租）" : ""}
                  </span>
                </span>

                <Tag
                  className={
                    days < 0
                      ? "bg-rose-50 text-rose-700 ring-rose-200"
                      : days <= 3
                        ? "bg-amber-50 text-amber-700 ring-amber-200"
                        : "bg-muted text-muted-foreground ring-border"
                  }
                >
                  {days < 0 ? `逾期 ${-days} 天` : days === 0 ? "今日到期" : `${days} 天后`}
                </Tag>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ---------- 功能入口 ---------- */

function QuickEntries({ nodes, onNavigate }: { nodes: MenuNode[]; onNavigate: (id: string) => void }) {
  return (
    <section className="flex flex-col gap-3 rounded-md border border-border bg-card p-5">
      <h3 className="text-sm font-semibold">功能入口</h3>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {nodes.map((n) => (
          <li key={n.id} className="flex h-full flex-col gap-2 rounded-md border border-border px-4 py-3 transition-colors hover:border-[#1890ff]/40">
            <button
              type="button"
              onClick={() => onNavigate(n.children?.[0]?.id ?? n.id)}
              className="group flex flex-col gap-1 text-left"
            >
              <span className="flex items-center gap-2 text-sm font-medium">
                <FileText className="size-4 text-muted-foreground" />
                {n.label}
                <ArrowRight className="ml-auto size-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
              </span>
              <span className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">{n.description}</span>
            </button>
            {n.children && (
              <span className="flex flex-wrap gap-x-3 text-xs">
                {n.children.map((c) => (
                  <button key={c.id} type="button" onClick={() => onNavigate(c.id)} className="text-[#1890ff] hover:underline">
                    {c.label}
                  </button>
                ))}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
