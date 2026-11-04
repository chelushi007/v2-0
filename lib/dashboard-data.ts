import {
  DEMO,
  TODAY,
  actorOf,
  collectorRole,
  daysBetween,
  ownsOrder,
  pendingPayment,
  rentOrdersData,
  saleOrdersData,
  settleAmount,
  type OrderRole,
  type RentOrder,
} from "@/lib/orders-data";
import { billSummary, billsFor, ledgerFor, type AnyOrder, type Bill, type LedgerEntry } from "@/lib/settle-data";
import { contractSummary, contractsFor, type Contract } from "@/lib/contract-data";

/** 服务商受托商品概况（由商品管理页的数据派生） */
export type GoodsStats = { pending: number; listed: number; accepted: number };

export type Todo = {
  key: string;
  label: string;
  count: number;
  /** 点击后跳转的菜单 id */
  target: string;
  /** 一句话说明 */
  hint: string;
  /** 需要尽快处理（逾期 / 影响对方） */
  urgent?: boolean;
};

export type DueReminder = {
  order: RentOrder;
  /** 对应的租赁合同（含已批准的续租） */
  contract?: Contract;
  /** 距到期天数，负数表示已逾期 */
  days: number;
};

/** 工作台「合同速览」中需要关注的合同 */
export type ContractAttention = {
  contract: Contract;
  reason: "sign" | "waitSign" | "renewal" | "renewalWait" | "expiring" | "overdue";
};

export type Dashboard = {
  role: OrderRole;
  me: string;
  roleLabel: string;
  todos: Todo[];
  kpis: { label: string; value: string; sub?: string; tone?: "default" | "warn" | "good" }[];
  recentOrders: AnyOrder[];
  bills: Bill[];
  summary: ReturnType<typeof billSummary>;
  ledger: LedgerEntry[];
  reminders: DueReminder[];
  contracts: Contract[];
  contractSum: ReturnType<typeof contractSummary>;
  contractAttention: ContractAttention[];
};

const ACTIVE_EXCLUDED = new Set(["done", "cancelled"]);

function myOrders(role: OrderRole): AnyOrder[] {
  return [...rentOrdersData, ...saleOrdersData].filter((o) => ownsOrder(o, role));
}

function isActive(o: AnyOrder) {
  return !ACTIVE_EXCLUDED.has(o.status);
}

function inMonth(date: string) {
  return date.slice(0, 7) === TODAY.slice(0, 7);
}

function ordersTarget(role: OrderRole, orders: AnyOrder[]) {
  // 有租赁订单优先跳到租赁列表，否则销售列表
  const kind = orders.some((o) => o.kind === "rent") ? "rent" : "sale";
  return `${role}-orders-${kind}`;
}

function todo(role: OrderRole, key: string, label: string, hint: string, orders: AnyOrder[], urgent?: boolean): Todo {
  return { key, label, hint, count: orders.length, target: ordersTarget(role, orders), urgent };
}

/** 服务商店铺概况（由工作台从店铺存储派生） */
export type ProviderShopStats = {
  total: number;
  open: number;
  /** 被驳回 / 冻结，需要服务商处理 */
  attention: number;
  /** 待审核 / 审核中 */
  reviewing: number;
};

export function buildDashboard(role: OrderRole, goods: GoodsStats, shopStats?: ProviderShopStats): Dashboard {
  const orders = myOrders(role);
  const rents = orders.filter((o): o is RentOrder => o.kind === "rent");
  const bills = billsFor(role);
  const summary = billSummary(bills);
  const ledger = ledgerFor(role).slice(0, 5);
  const me = DEMO[role];

  const contracts = contractsFor(role);
  const contractSum = contractSummary(contracts);
  const contractByOrder = new Map(contracts.map((c) => [c.order.id, c]));

  // 到期提醒以合同为准：续租获批后按新到期日计算
  const reminders: DueReminder[] = rents
    .filter((o) => o.status === "renting")
    .map((o) => {
      const contract = contractByOrder.get(o.id);
      const end = contract?.term?.end ?? o.dueDate;
      return { order: o, contract, days: daysBetween(TODAY, end) };
    })
    .filter((r) => r.days <= 14)
    .sort((a, b) => a.days - b.days);

  const contractAttention: ContractAttention[] = [];
  for (const c of contracts) {
    if (c.state === "toSign") contractAttention.push({ contract: c, reason: c.actor === "me" ? "sign" : "waitSign" });
    else if (c.renewal?.state === "requested") contractAttention.push({ contract: c, reason: role === "buyer" ? "renewalWait" : "renewal" });
    else if (c.state === "overdue") contractAttention.push({ contract: c, reason: "overdue" });
    else if (c.state === "expiring" && (c.dueDays ?? 99) <= 14) contractAttention.push({ contract: c, reason: "expiring" });
  }
  const attentionRank: Record<ContractAttention["reason"], number> = { sign: 0, renewal: 1, overdue: 2, expiring: 3, waitSign: 4, renewalWait: 5 };
  contractAttention.sort((a, b) => attentionRank[a.reason] - attentionRank[b.reason] || (a.contract.dueDays ?? 0) - (b.contract.dueDays ?? 0));

  const todos: Todo[] = [];
  const contractTodo = (): Todo =>
    role === "buyer"
      ? {
          key: "contract",
          label: "合同待签署",
          hint: "对方已发起的租赁 / 买卖合同，签署后进入押金或对账环节",
          count: contractSum.mine,
          target: `${role}-contract`,
          urgent: contractSum.mine > 0,
        }
      : {
          key: "contract",
          label: "合同待对方签署",
          hint: "已发起、等待买/租方电子签署或确认线下合同",
          count: contractSum.toSign,
          target: `${role}-contract`,
        };
  const renewalTodo = (): Todo => ({
    key: "renewal",
    label: "续租待处理",
    hint: "承租方提交的续租申请，同意后合同到期日自动顺延",
    count: contractSum.renewals,
    target: `${role}-contract`,
    urgent: contractSum.renewals > 0,
  });
  const billTodo = (): Todo => ({
    key: "bills",
    label: "结算单待处理",
    hint: "待确认对账单、待付款或待确认到账的结算单",
    count: summary.mine,
    target: `${role}-settle-bill`,
    urgent: summary.overdue > 0,
  });
  const invoiceTodo = (): Todo => ({
    key: "invoice",
    label: "待开票",
    hint: "对账已确认或款项已到账，可以开具发票",
    count: summary.toInvoice,
    target: `${role}-settle-bill`,
  });

  if (role === "seller") {
    todos.push(
      todo(role, "bargain", "议价待回复", "自营订单的买/租方出价，需要回复或接受", orders.filter((o) => o.status === "negotiating" && !o.provider)),
      contractTodo(),
      renewalTodo(),
      todo(role, "statement", "待发对账单", "货已交付或到期，向买/租方发送对账单", orders.filter((o) => o.status === "toReconcile" && !o.provider)),
      todo(role, "ship", "待发货", "已收款或约定货到付款，等待安排出场", orders.filter((o) => o.status === "toShip"), true),
      todo(role, "receipt", "待确认到账", "买/租方已上传线下付款凭证", orders.filter((o) => pendingPayment(o) && collectorRole(o) === "seller")),
      todo(role, "check", "归还待验收", "承租方已归还，需验收并结算押金", rents.filter((o) => o.status === "checking" && !o.provider)),
      todo(role, "after", "售后待处理", "买/租方发起的退货、退租或质量问题", orders.filter((o) => o.status === "afterSale")),
      billTodo(),
      invoiceTodo(),
    );
  } else if (role === "buyer") {
    todos.push(
      contractTodo(),
      todo(role, "deposit", "待缴押金", "合同已签署，缴纳押金后进入对账 / 发货", rents.filter((o) => o.status === "toDeposit" && !o.depositPayment), true),
      todo(role, "pay", "待付款", "对账单已确认，等待付款", orders.filter((o) => o.status === "unpaid" && !pendingPayment(o)), true),
      todo(role, "receive", "待收货", "货物已出场，到场后请及时签收", orders.filter((o) => o.status === "shipped")),
      {
        key: "due",
        label: "合同即将到期",
        hint: "14 天内到期或已逾期的租赁合同，可在合同管理中申请续租或安排归还",
        count: reminders.length,
        target: `${role}-contract`,
        urgent: reminders.some((r) => r.days < 0),
      },
      todo(role, "bargain", "议价进行中", "等待商家 / 服务商回复的出价", orders.filter((o) => o.status === "negotiating")),
      billTodo(),
      {
        key: "request",
        label: "可申请开票",
        hint: "对账已确认，可向开票方提交开票申请",
        count: summary.toRequest,
        target: `${role}-settle-bill`,
      },
    );
  } else {
    todos.push(
      {
        key: "entrust",
        label: "待受理委托",
        hint:
          shopStats && shopStats.open === 0
            ? "暂无运营中店铺，需先开通店铺才能受理"
            : "商家新发起的商品委托，受理时选择受理店铺与收益方式（加价 / 服务费）后上架",
        count: goods.pending,
        target: "provider-goods",
        urgent: goods.pending > 0,
      },
      {
        key: "shop",
        label: "店铺待处理",
        hint: "开店 / 变更被驳回或店铺被冻结，需按运营意见处理",
        count: shopStats?.attention ?? 0,
        target: "provider-shop",
        urgent: (shopStats?.attention ?? 0) > 0,
      },
      todo(role, "bargain", "议价待回复", "代理商品的买/租方出价，需在底价之上回复", orders.filter((o) => o.status === "negotiating")),
      contractTodo(),
      renewalTodo(),
      todo(role, "statement", "待发对账单", "代理订单货已交付或到期，向买/租方发送对账单", orders.filter((o) => o.status === "toReconcile")),
      todo(role, "receipt", "待确认到账", "买/租方已上传线下付款凭证", orders.filter((o) => pendingPayment(o) && collectorRole(o) === "provider")),
      todo(role, "check", "归还待验收", "承租方已归还，需验收并结算押金", rents.filter((o) => o.status === "checking")),
      billTodo(),
      invoiceTodo(),
    );
  }

  const active = orders.filter(isActive);
  const renting = rents.filter((o) => o.status === "renting");
  const monthAmount = orders.filter((o) => inMonth(o.createdAt) && o.status !== "cancelled").reduce((n, o) => n + settleAmount(o), 0);
  const money = (n: number) => `¥${n.toLocaleString("zh-CN", { maximumFractionDigits: 0 })}`;

  const kpis: Dashboard["kpis"] =
    role === "seller"
      ? [
          { label: "进行中订单", value: String(active.length), sub: `销售 ${active.filter((o) => o.kind === "sale").length} · 租赁 ${active.filter((o) => o.kind === "rent").length}` },
          { label: "租赁中", value: `${renting.length} 单`, sub: `${renting.reduce((n, o) => n + o.quantity, 0).toLocaleString()} 件在租` },
          { label: "本月成交额", value: money(monthAmount), sub: `${orders.filter((o) => inMonth(o.createdAt)).length} 笔新订单`, tone: "good" },
          { label: "应收合计", value: money(summary.receivable), sub: summary.overdue ? `${summary.overdue} 单逾期` : "无逾期", tone: summary.overdue ? "warn" : "default" },
        ]
      : role === "buyer"
        ? [
            { label: "进行中订单", value: String(active.length), sub: `销售 ${active.filter((o) => o.kind === "sale").length} · 租赁 ${active.filter((o) => o.kind === "rent").length}` },
            { label: "在租商品", value: `${renting.length} 单`, sub: `${renting.reduce((n, o) => n + o.quantity, 0).toLocaleString()} 件在租` },
            { label: "待付合计", value: money(summary.payable), sub: summary.overdue ? `${summary.overdue} 单逾期` : "无逾期", tone: summary.payable ? "warn" : "default" },
            { label: "押金占用", value: money(summary.holding), sub: "归还验收后退还" },
          ]
        : [
            {
              label: "店铺 / 受托商品",
              value: `${shopStats?.open ?? 0} 家 / ${goods.accepted} 项`,
              sub: `${goods.listed} 项运营中 · ${goods.pending} 项待受理${shopStats?.reviewing ? ` · ${shopStats.reviewing} 家店铺审核中` : ""}`,
            },
            { label: "进行中订单", value: String(active.length), sub: `销售 ${active.filter((o) => o.kind === "sale").length} · 租赁 ${active.filter((o) => o.kind === "rent").length}` },
            { label: "本月代理成交", value: money(monthAmount), sub: `${orders.filter((o) => inMonth(o.createdAt)).length} 笔新订单`, tone: "good" },
            { label: "待收 / 待付", value: `${money(summary.receivable)} / ${money(summary.payable)}`, sub: "买/租方待付 · 应付委托商家", tone: summary.payable ? "warn" : "default" },
          ];

  const nearDue = contractSum.expiring + contractSum.overdue;
  kpis.push({
    label: "履行中合同",
    value: `${contractSum.active} 份`,
    sub: `${contractSum.toSign} 份待签署 · ${nearDue ? `${nearDue} 份近期到期` : "无近期到期"}`,
    tone: contractSum.overdue > 0 ? "warn" : "default",
  });

  const recentOrders = [...orders].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)).slice(0, 6);

  return { role, me, roleLabel: actorOf[role], todos, kpis, recentOrders, bills, summary, ledger, reminders, contracts, contractSum, contractAttention };
}
