import type { BizType } from "@/components/goods-list";

/** 原型固定「今天」，用于计算逾期与剩余租期 */
export const TODAY = "2024-10-28";

/** 三个演示账号。同一笔订单会同时出现在相关角色的列表中，只是视角与可用操作不同 */
import { buildMultiRentOrders, buildMultiSaleOrders } from "@/lib/orders-sample-multi";

export const DEMO = {
  seller: "演示商户（上海）有限公司",
  buyer: "演示集团股份有限公司",
  provider: "演示资产服务有限公司",
} as const;

export type OrderRole = "seller" | "buyer" | "provider";
export type Actor = "商家" | "买/租方" | "服务商" | "系统" | "平台";

export const actorOf: Record<OrderRole, Actor> = {
  seller: "商家",
  buyer: "买/租方",
  provider: "服务商",
};

export type TimelineItem = {
  at: string;
  label: string;
  by: Actor;
  note?: string;
};

export type OrderGoods = {
  code: string;
  name: string;
  spec: string;
  unit: string;
  /** 成交所依据的上架单号（与商品管理「上架单」一致） */
  listingNo?: string;
  /** 上架单约定的税率，「不含税」表示报价不含税 */
  taxRate?: string;
  /** 上架单约定的起订量（出售） */
  minOrder?: number;
  /** 上架时登记的市场参考单价（出售，含税） */
  marketPrice?: number;
  /** 上架时登记的市场参考日租金（出租，含税） */
  marketRent?: number;
  /** 出租上架设置中的单件原值（押金 = 原值 × 押金比例） */
  originalValue?: number;
};

/** 税率字符串转小数，不含税 / 未设置返回 0 */
export function taxRateValue(taxRate?: string) {
  const n = Number.parseFloat(taxRate ?? "");
  return Number.isFinite(n) ? n / 100 : 0;
}

/** 含税金额中的税额 */
export function taxOf(amount: number, taxRate?: string) {
  const r = taxRateValue(taxRate);
  return r ? amount - amount / (1 + r) : 0;
}

/** 税率显示文案 */
export function taxLabel(taxRate?: string) {
  if (!taxRate || taxRate === "不含税") return "不含税";
  return `含税 ${taxRate}`;
}

/**
 * 履约方式（历史字段）。销售与租赁业务均为「货款并行」：对账、付款、发货互不前置，
 * 可先发货后付款，也可先付款后发货；若已先对账，则基于对账单付款。
 * 字段仅用于兼容历史数据，不再参与流程判断与界面设置。
 */
export type PayTerm = "先款后货" | "货到付款";
/** 货款并行的履约说明，列表 / 详情 / 合同共用 */
export const PAY_TERM_PARALLEL = "货款并行";
export const PAY_TERM_PARALLEL_DESC = "对账、付款、发货互不前置；已对账时基于对账单付款";
/** 对账状态：待对账 / 已对账 / 免对账（跳过对账直接付款）；未到对账环节时为空 */
export type ReconcileState = "待对账" | "已对账" | "免对账";

export type StatementState = "待确认" | "已确认" | "有异议";
/** 对账方式：一次性（全部数量一次对账）或按月 / 按季度分期对账 */
export type StatementCycle = "一次性" | "按月" | "按季度" | "自定义";
export const statementCycles: StatementCycle[] = [
  "一次性",
  "按月",
  "按季度",
  "自定义",
];

/** 订单商品明细行（多商品订单） */
export type OrderLine = OrderGoods & {
  quantity: number;
  unitPrice: number;
  /** 租赁订单：该规格押金单价 */
  deposit?: number;
  /** 议价前（下单时）的成交单价；首次接受议价时记录，用于议价前后金额对比 */
  listPrice?: number;
  /** 议价前（下单时）的押金单价（仅租赁） */
  listDeposit?: number;
  /** 租赁订单：该规格租期开始（缺省按订单起租日） */
  startDate?: string;
  /** 租赁订单：该规格租期结束（缺省按订单到期 / 归还日） */
  endDate?: string;
};
/** 对账单中某个商品本期对账的数量 */
export type StatementLine = { code: string; quantity: number };

export type Statement = {
  no: string;
  /** 第几期 */
  seq: number;
  amount: number;
  cycle?: StatementCycle;
  /** 对账周期 / 范围 */
  period?: string;
  /** 周期起止日期（按月 / 按季度 / 自定义） */
  periodStart?: string;
  periodEnd?: string;
  /** 本期各商品对账数量 */
  lines?: StatementLine[];
  /** 对账信息：商家侧对账联系人 / 电话 / 结算期限 */
  contact?: string;
  phone?: string;
  settleDue?: string;
  note?: string;
  attachment?: string;
  state: StatementState;
  createdAt: string;
  /** 买方确认 / 异议时间 */
  repliedAt?: string;
  /** 异议内容 */
  reply?: string;
};

/** 发货单中某个商品本次发货的数量 */
export type ShipmentLine = { code: string; quantity: number };
export type ShipMode = "物流配送" | "买方自提";
export type ShipmentState = "运输中" | "已签收";

/** 一次发货形成一张发货单，支持分批发货 */
/** 运费类型：与商品上架运费设置一致，发货时随发货单带给收货方 */
export type FreightType = "包邮" | "固定运费" | "按数量计费" | "按距离计费" | "到付";
export const FREIGHT_TYPES: FreightType[] = ["包邮", "固定运费", "按数量计费", "按距离计费", "到付"];

/** 发货单运费类型；未登记时按订单运费推断（自提无运费） */
export function shipmentFreightType(
  s: { mode: ShipMode; freightType?: FreightType },
  o: { freight: number },
): FreightType {
  if (s.freightType) return s.freightType;
  if (s.mode === "买方自提") return "包邮";
  return o.freight > 0 ? "按数量计费" : "包邮";
}

/** 发货单运费展示：类型 + 本批运费金额（到付 / 包邮无金额） */
export function shipmentFreightLabel(
  s: { mode: ShipMode; freightType?: FreightType; freightAmount?: number },
  o: { freight: number },
) {
  const t = shipmentFreightType(s, o);
  if (s.mode === "买方自提") return "买方自提 · 无运费";
  if (t === "包邮" || t === "到付") return t;
  return s.freightAmount !== undefined ? `${t} · ¥ ${s.freightAmount.toLocaleString("zh-CN")}` : t;
}

export type Shipment = {
  no: string;
  /** 第几批 */
  seq: number;
  mode: ShipMode;
  /** 运费类型（来自上架运费设置，发货时确认） */
  freightType?: FreightType;
  /** 本批运费金额（固定 / 按数量 / 按距离计费时登记） */
  freightAmount?: number;
  /** 物流公司 / 车辆 */
  company: string;
  /** 物流单号 / 提货单号 */
  logisticsNo: string;
  shippedAt: string;
  /** 发货联系人 / 电话 */
  contact?: string;
  phone?: string;
  lines: ShipmentLine[];
  note?: string;
  state: ShipmentState;
  createdAt: string;
  /** 买方签收记录（state 为「已签收」时存在） */
  receipt?: SaleReceipt;
};

/** 买/租方对某一批次的签收 / 验收记录（销售、租赁共用字段） */
export type ShipmentReceipt = {
  receiver: string;
  phone?: string;
  receivedAt: string;
  /** 货物完好（false 表示存在差异或破损） */
  intact: boolean;
  note?: string;
  /** 收货现场照片 / 签收单附图（非必填） */
  attachments?: Attachment[];
};

/** 销售发货单的签收：按商品记录实收数量 */
export type SaleReceipt = ShipmentReceipt & { lines: ShipmentLine[] };

type OrderBase = {
  id: string;
  goods: OrderGoods;
  quantity: number;
  seller: string;
  buyer: string;
  /** 服务商代理成交时存在；为空表示商家自营 */
  provider?: string;
  /** 代理成交时成交商品所属的服务商店铺（受理委托时选定，上架带入） */
  providerShopId?: string;
  /** 代理成交时商家给服务商的底价；服务费模式下等于成交单价（按委托价原价上架） */
  basePrice?: number;
  /**
   * 代理成交时服务商的收益方式：
   * markup（默认）为加价销售，收益 = 成交价 − 底价；
   * serviceFee 为按委托价原价上架，收益 = 成交金额 × 服务费率，从应付商家货款中扣收。
   */
  feeMode?: ProviderFeeMode;
  /** 服务费模式下的服务费率（%） */
  serviceFeeRate?: number;
  /** 对买/租方的成交单价 */
  unitPrice: number;
  payTerm: PayTerm;
  reconcile?: ReconcileState;
  /** 已发送的对账单金额 */
  statementAmount?: number;
  contractNo?: string;
  remark?: string;
  /** 买/租方提交的开票申请（销售：付款后或确认对账单后；租赁：确认对账单后） */
  invoiceRequest?: InvoiceRequest;
  /** 服务费模式代理订单：服务商向委托商家发起的服务费对账单（不从货款扣收，委托方一次性支付） */
  serviceFeeSettle?: ServiceFeeSettlement;
  /** 订单已由某一方结束（归档）：已完成订单各方均可结束，结束后不再发起售后 / 开票等操作 */
  closed?: boolean;
  /** 结束订单的角色 */
  closedBy?: Actor;
  closedAt?: string;
  createdAt: string;
  updatedAt: string;
  timeline: TimelineItem[];
};

export type RentStatus =
  | "negotiating"
  | "toDeposit"
  | "toReconcile"
  | "unpaid"
  | "toShip"
  | "shipped"
  | "renting"
  | "returning"
  | "checking"
  | "done"
  | "cancelled";

/**
 * 租赁订单。与销售共用合同 / 对账 / 支付三段流程，差异在于：
 * - 计价按「数量 × 日租金 × 租期天数」，并额外收取押金（归还验收后退还）；
 * - 押金环节：双方签署合同后，承租方缴纳押金 → 收款方确认收讫，订单才进入对账 / 发货。
 *   收款方由业务类型决定：委托租赁（有服务商）由服务商确认，自营租赁由商家确认，租金同理；
 * - 先款后货 = 预付：押金 → 对账（首期租金）→ 付款 → 发货 → 起租；
 *   货到付款 = 后付：押金 → 发货 → 起租 → 租赁中按期对账 → 归还验收 → 尾款对账 → 付款；
 * - 对账单按租期分期（按月 / 按季度），期末验收时扣除损耗后结清。
 */
export type RentOrder = OrderBase & {
  kind: "rent";
  status: RentStatus;
  /** 商家所属店铺 */
  shop: string;
  /** 押金单价（元/单位） */
  deposit: number;
  /** 押金环节状态；未设置时按订单状态推断（见 depositStateOf） */
  depositState?: DepositState;
  /** 押金缴纳记录 */
  depositPayment?: Payment;
  /** 押金退还时间 */
  depositRefundedAt?: string;
  /** 押金结算结果（订单完成后由收款方退还或扣除） */
  depositSettlement?: DepositSettlement;
  /** 出场发货单（支持分批出场，按批次升序） */
  shipments?: RentShipment[];
  /** 委托租赁：商家按底价向服务商发起的租金结算单（服务商确认后支付） */
  sellerSettle?: SellerSettlement;
  /** 售后管理：承租方申请全部退租 */
  afterSale?: AfterRequest;
  /** 先款后货租金付款方案：一次付清全部租期租金，或按对账单分期支付；押金始终单独缴纳 */
  rentPayPlan?: RentPayPlan;
  startDate: string;
  dueDate: string;
  returnDate?: string;
  address: string;
  /** 进出场运费（由承租方承担，随首期对账单收取） */
  freight: number;
  /** 物流公司 / 车辆 */
  shipCompany?: string;
  logistics?: string;
  /** 验收时的损耗扣款 */
  deduction?: number;
  /** 验收说明 */
  deductionNote?: string;
  /** 承租方议价出价（元/单位/天） */
  bidPrice?: number;
  /** 议价记录（按时间升序；可针对某个规格 code 及租金 / 押金分别议价） */
  bargains?: Bargain[];
  /** 多规格订单的明细行；为空时以 goods / quantity / unitPrice / deposit 作为唯一一行 */
  lines?: OrderLine[];
  /** 下单时约定的对账周期，发起对账时带入；未约定时按一次性对账 */
  statementCycle?: StatementCycle;
  /** 合同签署方式 / 状态 */
  contractSign?: "线上" | "线下";
  contractState?: "待签署" | "已签署";
  /** 线下签署：纸质合同签署日期 */
  contractSignedAt?: string;
  /** 线下签署：出租方上传的盖章扫描件 */
  contractFile?: Attachment;
  /** 历史对账单（按创建时间升序，租赁按期对账） */
  statements?: Statement[];
  payMethod: PayMethod;
  invoice: InvoiceState;
  invoiceNo?: string;
  /** 支付记录（按时间升序） */
  payments?: Payment[];
};

/** 买/租方已登记、等待出租方确认到账的付款 */
export function pendingPayment(o: { payments?: Payment[] }) {
  return o.payments?.find((p) => p.state === "待确认");
}

export type DepositState = "待缴纳" | "待确认" | "已收讫" | "已退还" | "已扣除";

/**
 * 押金结算：订单完成后，收款方全额退还，或按损耗 / 逾期等原因扣除部分后退还余额。
 * 扣除时须填写原因并可附图佐证，供承租方查看。
 */
export type DepositSettlement = {
  kind: "全额退还" | "扣除后退还";
  /** 扣除金额（全额退还为 0） */
  deductAmount: number;
  /** 实际退还金额 */
  refundAmount: number;
  /** 扣除原因（文字说明） */
  reason?: string;
  /** 扣除依据附图 */
  attachments?: Attachment[];
  /** 退款方式 / 账户 */
  refundVia?: string;
  at: string;
  by: string;
};

/** 租赁物一次出场形成一张发货单；大宗周转材料常分多批出场 */
export type RentShipment = {
  no: string;
  /** 第几批 */
  seq: number;
  mode: ShipMode;
  /** 运费类型（来自上架运费设置，发货时确认） */
  freightType?: FreightType;
  /** 本批运费金额 */
  freightAmount?: number;
  /** 物流公司 / 车辆 / 提货仓库 */
  company: string;
  /** 物流单号 / 车牌 / 提货单号 */
  logisticsNo: string;
  shippedAt: string;
  /** 预计到场日期 */
  arriveAt: string;
  contact?: string;
  phone?: string;
  /** 本批出场数量 */
  quantity: number;
  note?: string;
  state: ShipmentState;
  createdAt: string;
  /** 承租方签收记录（state 为「已签收」时存在） */
  receipt?: RentReceipt;
};

/** 承租方对某一批次的签收 / 验收记录：记录本批实收数量 */
export type RentReceipt = ShipmentReceipt & { quantity: number };

/** 已累计出场数量 */
export function rentShippedQty(o: RentOrder) {
  return (o.shipments ?? []).reduce((sum, s) => sum + s.quantity, 0);
}

/** 承租方已签收的批次 */
export function rentReceivedShipments(o: RentOrder) {
  return (o.shipments ?? []).filter((s) => s.state === "已签收");
}

/** 在途（待承租方签收）的批次 */
export function rentInTransitShipments(o: RentOrder) {
  return (o.shipments ?? []).filter((s) => s.state === "运输中");
}

/** 已累计签收（实收）数量 */
export function rentReceivedQty(o: RentOrder) {
  return rentReceivedShipments(o).reduce(
    (sum, s) => sum + (s.receipt?.quantity ?? s.quantity),
    0,
  );
}

/** 尚未出场数量 */
export function rentRemainingQty(o: RentOrder) {
  return Math.max(0, o.quantity - rentShippedQty(o));
}

/** 押金环节状态：显式字段优先，否则按订单所处阶段推断 */
export function depositStateOf(o: RentOrder): DepositState | undefined {
  if (o.depositState) return o.depositState;
  if (o.status === "cancelled") return undefined;
  if (o.status === "negotiating" || o.status === "toDeposit") return "待缴纳";
  if (o.status === "done")
    return o.depositSettlement?.kind === "扣除后退还" ? "已扣除" : "已退还";
  return "已收讫";
}

/**
 * 押金与租金的收款方：委托租赁（有服务商参与）由服务商收款并确认，
 * 自营租赁由商家收款并确认。
 */
export function collectorRole(o: { provider?: string }): OrderRole {
  return o.provider ? "provider" : "seller";
}

export function collectorName(o: { seller: string; provider?: string }) {
  return o.provider ?? o.seller;
}

/** 押金确认收讫后进入执行中：发货、对账、付款并行，起始原始状态为待发货 */
export function afterDeposit(_o: RentOrder): RentStatus {
  return "toShip";
}

export type SaleStatus =
  | "negotiating"
  | "toReconcile"
  | "unpaid"
  | "toShip"
  | "shipped"
  | "done"
  | "afterSale"
  | "cancelled";
/**
 * 支付方式仅两种：在线支付（网银 / 微信 / 支付宝，即时到账自动确认）
 * 与线下支付（对公转账 / 承兑等，需上传支付凭证，由收款方确认到账）。
 */
export type PayMethod = "在线支付" | "线下支付";
export type InvoiceState = "已开票" | "待开票" | "不开票";

/** 上传的附件（图片 / PDF），原型中 url 为本地文件地址 */
export type Attachment = {
  name: string;
  url: string;
  /** 文件大小（字节） */
  size?: number;
  uploadedAt?: string;
};

/** 线下支付上传的凭证（银行回单 / 转账截图 / 承兑汇票扫描件） */
export type PaymentVoucher = Attachment;

/** 一笔支付记录 */
export type RentPayPlan = "全部支付" | "分期支付";

export type Payment = {
  no: string;
  amount: number;
  method: PayMethod;
  /** 支付 / 到账时间 */
  at: string;
  /** 流水号 / 凭证号 */
  ref?: string;
  /** 线下支付凭证 */
  voucher?: PaymentVoucher;
  /** 对应对账单号 */
  statementNo?: string;
  state: "待确认" | "已到账";
};

export type BargainAction = "出价" | "还价" | "接受" | "拒绝";
/** 议价过程中的一次报价或处理 */
export type Bargain = {
  at: string;
  by: Actor;
  action: BargainAction;
  /** 本次报价单价；接受 / 拒绝时为成交价或被拒价格 */
  price: number;
  note?: string;
  /** 针对的规格编码；为空表示整单议价 */
  code?: string;
  /** 议价对象：单价（销售价 / 租金）或押金（仅租赁） */
  target?: "单价" | "押金";
};

/** 租赁订单的明细行（无 lines 时以订单主商品作为唯一一行） */
export function rentOrderLines(o: RentOrder): OrderLine[] {
  return (
    o.lines ?? [
      { ...o.goods, quantity: o.quantity, unitPrice: o.unitPrice, deposit: o.deposit },
    ]
  );
}

/**
 * 委托方（商家）↔ 服务商 结算单状态：
 * 商家发起结算单 → 服务商确认（或提出异议）→ 服务商支付货款。
 */
export type SellerSettleState = "待服务商确认" | "有异议" | "待付款" | "已结算";

/**
 * 委托商家向服务商发起的结算单。
 * 买方按成交价付款给服务商；服务商按商家底价 + 代付运费支付商家货款，差额为服务费。
 */
export type SellerSettlement = {
  no: string;
  state: SellerSettleState;
  /** 商家在结算单上的说明 */
  sellerNote?: string;
  /** 服务商确认 / 异议时的回复 */
  reply?: string;
  /** 按商家底价计算的货款 */
  goodsAmount: number;
  /** 转付商家的运费 */
  freight: number;
  /** 服务商留存的服务费 */
  serviceFee: number;
  /** 应付商家合计 = goodsAmount + freight */
  payable: number;
  contact?: string;
  phone?: string;
  settleDue?: string;
  note?: string;
  createdAt: string;
  confirmedAt?: string;
  settledAt?: string;
  method?: PayMethod;
  ref?: string;
};

/** 买/租方向收款方提交的开票申请 */
export type InvoiceRequest = {
  type: "增值税专用发票" | "增值税普通发票" | "电子普通发票";
  title: string;
  taxId: string;
  /** 申请开票金额（默认取已付款 / 已确认对账金额） */
  amount: number;
  email?: string;
  note?: string;
  at: string;
  by: Actor;
  /** 对应的对账单号（基于对账单申请时） */
  statementNo?: string;
};

/**
 * 服务费对账单状态：服务商发起 → 委托方确认（或异议）→ 委托方一次性支付 → 服务商确认到账。
 */
export type ServiceFeeSettleState = "待委托方确认" | "有异议" | "待付款" | "已结算";

/**
 * 服务费模式下，服务商按「成交金额 × 服务费率」向委托商家收取服务费。
 * 服务费不从应付商家的货款中扣收，而是由服务商单独发起服务费对账单，委托方确认后一次性支付；服务费支持开票。
 */
export type ServiceFeeSettlement = {
  no: string;
  state: ServiceFeeSettleState;
  /** 计费基数：成交货款 */
  dealAmount: number;
  /** 服务费率（%） */
  rate: number;
  /** 服务费金额 = dealAmount × rate */
  amount: number;
  note?: string;
  /** 委托方确认 / 异议回复 */
  reply?: string;
  settleDue?: string;
  createdAt: string;
  confirmedAt?: string;
  paidAt?: string;
  method?: PayMethod;
  ref?: string;
  /** 服务费发票：委托方确认后可申请，服务商开具 */
  invoice?: "待开票" | "已申请" | "已开票";
  invoiceRequestedAt?: string;
  invoiceNo?: string;
  invoicedAt?: string;
};

export type SaleOrder = OrderBase & {
  kind: "sale";
  status: SaleStatus;
  freight: number;
  address: string;
  /** 商家所属店铺 */
  shop: string;
  /** 物流单号 */
  logistics?: string;
  /** 自提时的提货单号 */
  pickupNo?: string;
  /** 买方议价出价 */
  bidPrice?: number;
  /** 多商品订单的明细行；为空时以 goods / quantity / unitPrice 作为唯一一行 */
  lines?: OrderLine[];
  /** 历史对账单（按创建时间升序） */
  statements?: Statement[];
  /** 合同签署方式 */
  contractSign?: "线上" | "线下";
  /** 合同签署方式 / 状态 */
  contractState?: "待签署" | "已签署";
  /** 物流公司 / 车辆 */
  shipCompany?: string;
  /** 发货单（按发货时间升序，支持分批发货） */
  shipments?: Shipment[];
  payMethod: PayMethod;
  invoice: InvoiceState;
  invoiceNo?: string;
  /** 支付记录（按时间升序） */
  payments?: Payment[];
  /** 服务商代销订单：与委托商家的结算单（买方付款后由商家发起） */
  sellerSettle?: SellerSettlement;
  /** 议价记录（按时间升序） */
  bargains?: Bargain[];
  /** 售后管理：买方申请全部退货 */
  afterSale?: AfterRequest;
};

/** 售后申请（退租 / 退货）的处理状态 */
export type AfterRequestState = "待受理" | "处理中" | "已完成" | "已拒绝" | "已撤销";

/** 售后申请：租赁订单为全部退租，销售订单为全部退货 */
/** 退货明细：某规格申请退回的数量与应退金额 */
export type AfterRequestLine = {
  code: string;
  quantity: number;
  unitPrice: number;
};

export type AfterRequest = {
  no: string;
  state: AfterRequestState;
  /** 申请原因 */
  reason: string;
  /** 申请数量（各规格合计） */
  quantity: number;
  /** 退货明细（销售订单按规格退货；退租为全部退租，不填） */
  lines?: AfterRequestLine[];
  /** 涉及金额：退租为应退押金，退货为应退货款 */
  amount: number;
  appliedAt: string;
  /** 受理方处理人 */
  handler?: string;
  /** 处理说明 / 拒绝原因 */
  note?: string;
  /** 退货 / 退租归还物流 */
  returnLogistics?: string;
  doneAt?: string;
};

/* ---------- 状态与类型字典 ---------- */

type Meta = { label: string; className: string };

const amber = "bg-amber-50 text-amber-700 ring-amber-200";
const blue = "bg-[#1890ff]/10 text-[#1890ff] ring-[#1890ff]/30";
const sky = "bg-sky-50 text-sky-700 ring-sky-200";
const green = "bg-emerald-50 text-emerald-700 ring-emerald-200";
const violet = "bg-violet-50 text-violet-700 ring-violet-200";
const orange = "bg-orange-50 text-orange-700 ring-orange-200";
const gray = "bg-muted text-muted-foreground ring-border";
const red = "bg-red-50 text-red-700 ring-red-200";
const rose = "bg-rose-50 text-rose-700 ring-rose-200";

const teal = "bg-teal-50 text-teal-700 ring-teal-200";

export const payTermOptions: PayTerm[] = ["先款后货", "货到付款"];

export const rentStatusOrder: RentStatus[] = [
  "negotiating",
  "toDeposit",
  "toReconcile",
  "unpaid",
  "toShip",
  "shipped",
  "renting",
  "returning",
  "done",
  "cancelled",
];
export const rentStatusMeta: Record<RentStatus, Meta> = {
  negotiating: { label: "议价中", className: violet },
  toDeposit: { label: "待缴押金", className: orange },
  toReconcile: { label: "待对账", className: teal },
  unpaid: { label: "待付款", className: amber },
  toShip: { label: "待发货", className: blue },
  shipped: { label: "待收货", className: sky },
  renting: { label: "租赁中", className: green },
  returning: { label: "归还中", className: violet },
  checking: { label: "待验收", className: orange },
  done: { label: "已完成", className: gray },
  cancelled: { label: "已取消", className: gray },
};

export const saleStatusOrder: SaleStatus[] = [
  "negotiating",
  "toReconcile",
  "unpaid",
  "toShip",
  "shipped",
  "done",
  "afterSale",
  "cancelled",
];
export const saleStatusMeta: Record<SaleStatus, Meta> = {
  negotiating: {
    label: "议价中",
    className: "bg-violet-50 text-violet-700 ring-violet-200",
  },
  toReconcile: { label: "待对账", className: teal },
  unpaid: { label: "待付款", className: amber },
  toShip: { label: "待发货", className: blue },
  shipped: { label: "待收货", className: sky },
  done: { label: "已完成", className: green },
  afterSale: { label: "售后中", className: rose },
  cancelled: { label: "已取消", className: gray },
};

/* ---------- 列表合并状态 ---------- */

/**
 * 订单列表以订单视角展示时的合并状态：
 * 待对账 + 待付款 → 待对账/付款；待发货 + 待收货 → 待发货/收货。
 * 订单详情与操作仍使用原始状态，列表页签 / 状态列按合并状态展示。
 */
/**
 * 「执行中」：待对账 / 待付款 / 待发货 / 待收货（租赁另含租赁中）合并为一个列表状态。
 * 货与款并行，订单在执行中阶段的对账、付款、发货互不前置；
 * 具体可做的操作由对账单、支付记录与发货单的进度决定（见 saleProgress / rentProgress）。
 */
export const RENT_EXECUTING: RentStatus[] = ["toReconcile", "unpaid", "toShip", "shipped", "renting"];
export const SALE_EXECUTING: SaleStatus[] = ["toReconcile", "unpaid", "toShip", "shipped"];

export function isRentExecuting(o: Pick<RentOrder, "status">) {
  return RENT_EXECUTING.includes(o.status);
}
export function isSaleExecuting(o: Pick<SaleOrder, "status">) {
  return SALE_EXECUTING.includes(o.status);
}

export type RentListStatus =
  | "negotiating"
  | "toDeposit"
  | "executing"
  | "returning"
  | "checking"
  | "done"
  | "cancelled";

export function rentListStatusOf(s: RentStatus): RentListStatus {
  if (RENT_EXECUTING.includes(s)) return "executing";
  return s as RentListStatus;
}

export const rentListStatusOrder: RentListStatus[] = [
  "negotiating",
  "toDeposit",
  "executing",
  "returning",
  "done",
  "cancelled",
];

export const rentListStatusMeta: Record<RentListStatus, Meta> = {
  negotiating: rentStatusMeta.negotiating,
  toDeposit: rentStatusMeta.toDeposit,
  executing: { label: "执行中", className: blue },
  returning: rentStatusMeta.returning,
  checking: rentStatusMeta.checking,
  done: rentStatusMeta.done,
  cancelled: rentStatusMeta.cancelled,
};

export type SaleListStatus =
  | "negotiating"
  | "executing"
  | "done"
  | "afterSale"
  | "cancelled";

export function saleListStatusOf(s: SaleStatus): SaleListStatus {
  if (SALE_EXECUTING.includes(s)) return "executing";
  return s as SaleListStatus;
}

export const saleListStatusOrder: SaleListStatus[] = [
  "negotiating",
  "executing",
  "done",
  "afterSale",
  "cancelled",
];

export const saleListStatusMeta: Record<SaleListStatus, Meta> = {
  negotiating: saleStatusMeta.negotiating,
  executing: { label: "执行中", className: blue },
  done: saleStatusMeta.done,
  afterSale: saleStatusMeta.afterSale,
  cancelled: saleStatusMeta.cancelled,
};

/** 订单明细按商品名称归并后的商品个数（一个商品可含多个规格行） */
export function orderGoodsCount(lines: { name: string }[]) {
  return new Set(lines.map((l) => l.name)).size;
}

/* ---------- 计算工具 ---------- */

const DAY = 86_400_000;

export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY);
}

/** 计费租期：已归还按实际归还日，否则按约定到期日 */
export function rentDays(o: RentOrder) {
  return Math.max(1, daysBetween(o.startDate, o.returnDate ?? o.dueDate));
}

/** 规格租期：规格未单独设置时沿用订单起止日期 */
export function lineTerm(o: RentOrder, l: OrderLine) {
  const start = l.startDate ?? o.startDate;
  const end = l.endDate ?? o.returnDate ?? o.dueDate;
  return { start, end, days: Math.max(1, daysBetween(start, end)) };
}

/** 总租金：各规格 日租金 × 数量 × 该规格租期天数 之和 */
export function rentAmount(o: RentOrder) {
  return rentOrderLines(o).reduce((s, l) => s + l.unitPrice * l.quantity * lineTerm(o, l).days, 0);
}

/** 总押金：各规格 押金单价 × 数量 之和 */
export function depositTotal(o: RentOrder) {
  return rentOrderLines(o).reduce((s, l) => s + (l.deposit ?? o.deposit) * l.quantity, 0);
}

/** 租赁订单全部商品明细的原值合计：单件原值 × 数量，未登记原值时按市场参考单价估算 */
export function rentOriginalValue(o: RentOrder) {
  return rentOrderLines(o).reduce(
    (s, l) => s + (l.originalValue ?? l.marketPrice ?? 0) * l.quantity,
    0,
  );
}

/** 逾期天数：租赁中 / 归还中且已过约定到期日 */
export function overdueDays(o: RentOrder) {
  if (o.status !== "renting" && o.status !== "returning") return 0;
  return Math.max(0, daysBetween(o.dueDate, TODAY));
}

/** 订单商品明细：多商品订单返回 lines，否则以主商品构造唯一一行 */
export function orderLines(o: SaleOrder): OrderLine[] {
  return (
    o.lines ?? [{ ...o.goods, quantity: o.quantity, unitPrice: o.unitPrice }]
  );
}

/** 某商品已发货数量（累计所有发货单） */
export function shippedQty(o: SaleOrder, code: string) {
  return (o.shipments ?? []).reduce(
    (s, sh) =>
      s + (sh.lines.find((l) => l.code === code)?.quantity ?? 0),
    0,
  );
}

/**
 * 订单详情「物流信息」行：有发货单时按批次列出承运方与单号及状态，
 * 老数据没有发货单时回退到订单上的物流字段；尚未发货时返回空数组。
 */
export function logisticsSummary(o: SaleOrder | RentOrder): { label: string; detail: string; state?: string }[] {
  const shipments = (o.shipments ?? []) as { seq: number; mode: ShipMode; company: string; logisticsNo: string; shippedAt: string; state: string }[];
  if (shipments.length > 0) {
    const multi = shipments.length > 1;
    return shipments.map((s) => ({
      label: multi ? `第 ${s.seq} 批` : s.mode,
      detail: `${s.company} ${s.logisticsNo} · ${s.shippedAt}`,
      state: s.state,
    }));
  }
  if (o.kind === "sale") {
    if (o.pickupNo) return [{ label: "买方自提", detail: `提货单 ${o.pickupNo}` }];
    if (o.shipCompany || o.logistics) return [{ label: "物流配送", detail: [o.shipCompany, o.logistics].filter(Boolean).join(" ") }];
    return [];
  }
  if (o.shipCompany || o.logistics) return [{ label: "物流配送", detail: [o.shipCompany, o.logistics].filter(Boolean).join(" ") }];
  return [];
}

/** 在途（买方待签收）的发货单 */
export function inTransitShipments(o: SaleOrder) {
  return (o.shipments ?? []).filter((s) => s.state === "运输中");
}

/** 已签收的发货单 */
export function receivedShipments(o: SaleOrder) {
  return (o.shipments ?? []).filter((s) => s.state === "已签收");
}

/** 某商品本次待签收（在途发货单合计）数量 */
export function inTransitQty(o: SaleOrder, code: string) {
  return inTransitShipments(o).reduce(
    (s, sh) => s + (sh.lines.find((l) => l.code === code)?.quantity ?? 0),
    0,
  );
}

/** 某商品已签收（实收）数量 */
export function receivedQty(o: SaleOrder, code: string) {
  return receivedShipments(o).reduce(
    (s, sh) =>
      s +
      ((sh.receipt?.lines ?? sh.lines).find((l) => l.code === code)?.quantity ?? 0),
    0,
  );
}

/** 订单是否已全部发货 */
export function fullyShipped(o: SaleOrder) {
  return orderLines(o).every((l) => shippedQty(o, l.code) >= l.quantity);
}

/** 货款中的税额合计（按各商品上架单税率价税分离） */
export function goodsTax(o: SaleOrder) {
  return orderLines(o).reduce(
    (s, l) => s + taxOf(l.unitPrice * l.quantity, l.taxRate),
    0,
  );
}

/** 订单涉及的税率去重（如「13%」「不含税」） */
export function taxRatesOf(o: SaleOrder) {
  return [...new Set(orderLines(o).map((l) => l.taxRate ?? "不含税"))];
}

/** 数量低于上架单起订量的明细行 */
export function belowMinOrderLines(o: SaleOrder) {
  return orderLines(o).filter((l) => l.minOrder && l.quantity < l.minOrder);
}

/** 商品货款合计（不含运费） */
export function goodsAmount(o: SaleOrder) {
  return orderLines(o).reduce((s, l) => s + l.unitPrice * l.quantity, 0);
}

/** 某商品在已确认 / 待确认对账单中累计对账数量 */
export function reconciledQty(o: SaleOrder, code: string) {
  return (o.statements ?? [])
    .filter((s) => s.state !== "有异议")
    .reduce(
      (n, s) => n + (s.lines?.find((l) => l.code === code)?.quantity ?? 0),
      0,
    );
}

export function saleAmount(o: SaleOrder) {
  return goodsAmount(o) + o.freight;
}

/** 服务商收益方式（与委托单约定一致） */
export type ProviderFeeMode = "markup" | "serviceFee";

/** 是否为服务费模式的代理订单 */
export function isServiceFeeOrder(o: Pick<RentOrder | SaleOrder, "feeMode">) {
  return o.feeMode === "serviceFee";
}

/** 代理订单的成交货款（不含运费）：出售为成交价 × 数量，出租为成交价 × 数量 × 租期 */
export function dealGoodsAmount(o: RentOrder | SaleOrder) {
  return o.kind === "rent"
    ? o.unitPrice * o.quantity * rentDays(o)
    : o.unitPrice * o.quantity;
}

/** 代理订单按底价计的货款汇总（服务费模式底价即成交价） */
export function baseGoodsAmount(o: RentOrder | SaleOrder) {
  const base = o.basePrice ?? o.unitPrice;
  return o.kind === "rent"
    ? base * o.quantity * rentDays(o)
    : base * o.quantity;
}

/** 服务商实际费率（%）：服务费模式取约定费率，加价模式按加价幅度折算 */
export function providerFeeRate(o: RentOrder | SaleOrder) {
  if (isServiceFeeOrder(o)) return o.serviceFeeRate ?? 0;
  const base = o.basePrice ?? o.unitPrice;
  if (!base) return 0;
  return Math.round(((o.unitPrice - base) / base) * 1000) / 10;
}

/**
 * 服务商代理收益：
 * 加价模式 = (对外价 − 底价) × 数量 (× 租期)；
 * 服务费模式 = 成交货款 × 服务费率。
 */
export function providerGain(o: RentOrder | SaleOrder) {
  if (!o.provider && !o.basePrice) return 0;
  if (isServiceFeeOrder(o)) {
    return Math.round(dealGoodsAmount(o) * (o.serviceFeeRate ?? 0)) / 100;
  }
  if (!o.basePrice) return 0;
  const diff = o.unitPrice - o.basePrice;
  return o.kind === "rent"
    ? diff * o.quantity * rentDays(o)
    : diff * o.quantity;
}

/**
 * 服务商结算给委托商家的货款：加价模式按底价计；
 * 服务费模式按成交货款全额结算，服务费不从货款中扣收，由服务商另行发起服务费对账（见 serviceFeeSettle）。
 */
export function sellerGoodsAmount(o: SaleOrder) {
  if (isServiceFeeOrder(o)) return dealGoodsAmount(o);
  return (o.basePrice ?? o.unitPrice) * o.quantity;
}

/** 服务费模式代理订单应收服务费 = 成交货款 × 服务费率 */
export function serviceFeeAmount(o: RentOrder | SaleOrder) {
  if (!isServiceFeeOrder(o)) return 0;
  return Math.round(dealGoodsAmount(o) * (o.serviceFeeRate ?? 0)) / 100;
}

/** 列表 / 详情中「底价」位置的说明：服务费模式显示费率而非底价 */
export function providerBaseLabel(o: RentOrder | SaleOrder, fmt: (n: number) => string) {
  return isServiceFeeOrder(o)
    ? `原价上架 · 服务费 ${o.serviceFeeRate ?? 0}%`
    : `底价 ${fmt(o.basePrice ?? 0)}`;
}

/** 服务商应付委托商家合计 = 底价货款 + 转付运费 */
export function sellerPayable(o: SaleOrder) {
  return sellerGoodsAmount(o) + o.freight;
}

/** 买方已到账金额 */
export function buyerPaidAmount(o: SaleOrder) {
  return (o.payments ?? [])
    .filter((p) => p.state === "已到账")
    .reduce((s, p) => s + p.amount, 0);
}

/** 买方应付合计（已对账按对账金额，否则按订单金额） */
export function buyerDueAmount(o: SaleOrder) {
  return o.statementAmount ?? saleAmount(o);
}

export type ProviderSettleSide = {
  label: string;
  tone: "default" | "warn" | "good" | "info";
  sub?: string;
};

/**
 * 服务商视角的双向结算概览：
 * 买方侧 = 对账 / 收款进度；商家侧 = 与委托商家的结算进度。
 */
export function providerSettleView(o: SaleOrder): {
  buyer: ProviderSettleSide;
  seller: ProviderSettleSide;
  buyerPaid: boolean;
} {
  const paid = buyerPaidAmount(o);
  const due = buyerDueAmount(o);
  const buyerPaid = paid > 0 && paid >= due;
  const latest = o.statements?.[o.statements.length - 1];

  let buyer: ProviderSettleSide;
  if (o.status === "cancelled") buyer = { label: "已取消", tone: "default" };
  else if (buyerPaid)
    buyer = { label: "已收款", tone: "good", sub: fmtMoney(paid) };
  else if (paid > 0)
    buyer = {
      label: "部分收款",
      tone: "warn",
      sub: `${fmtMoney(paid)} / ${fmtMoney(due)}`,
    };
  else if (o.reconcile === "已对账")
    buyer = { label: "待收款", tone: "warn", sub: fmtMoney(due) };
  else if (latest?.state === "待确认")
    buyer = { label: "待买方确认", tone: "info", sub: latest.no };
  else if (latest?.state === "有异议")
    buyer = { label: "对账有异议", tone: "warn", sub: latest.no };
  else if (o.reconcile === "待对账")
    buyer = { label: "待对账", tone: "warn" };
  else if (o.reconcile === "免对账")
    buyer = { label: "免对账", tone: "default", sub: "待收款" };
  else buyer = { label: "未开始", tone: "default" };

  let seller: ProviderSettleSide;
  const ss = o.sellerSettle;
  if (o.status === "cancelled") seller = { label: "—", tone: "default" };
  else if (ss?.state === "已结算")
    seller = { label: "已付款", tone: "good", sub: fmtMoney(ss.payable) };
  else if (ss?.state === "待付款")
    seller = { label: "待付款", tone: "warn", sub: fmtMoney(ss.payable) };
  else if (ss?.state === "待服务商确认")
    seller = { label: "待我方确认", tone: "warn", sub: ss.no };
  else if (ss?.state === "有异议")
    seller = { label: "对账有异议", tone: "warn", sub: ss.no };
  else if (buyerPaid)
    seller = { label: "待商家对账", tone: "info", sub: fmtMoney(sellerPayable(o)) };
  else seller = { label: "待买方付款", tone: "default" };

  return { buyer, seller, buyerPaid };
}

/** 应结算总额：租赁为租金 + 押金 − 损耗；销售为货款 + 运费 */
/** 租金应结金额（押金于签约后单独缴纳，不计入） */
export function settleAmount(o: RentOrder | SaleOrder) {
  if (o.kind === "sale") return saleAmount(o);
  return rentAmount(o) - (o.deduction ?? 0);
}

/** 租赁全租期应付总额：全租期租金 + 进场运费（押金单独缴纳，不计入） */
export function rentPrepaidTotal(o: RentOrder) {
  return rentAmount(o) + o.freight;
}

/** 租金支付记录合计（含待确认），押金另行记录于 depositPayment */
export function rentPaidAmount(o: RentOrder, includePending = true) {
  return (o.payments ?? [])
    .filter((p) => includePending || p.state === "已到账")
    .reduce((s, p) => s + p.amount, 0);
}

/** 租赁全租期尚未支付的租金（含运费） */
export function rentPrepaidRemaining(o: RentOrder) {
  return Math.max(0, Math.round((rentPrepaidTotal(o) - rentPaidAmount(o)) * 100) / 100);
}

/* ---------- 货款并行：执行中进度 ---------- */

/** 对账进度（销售 / 租赁共用） */
export type ReconcileProgress = "未对账" | "待确认" | "有异议" | "已对账";

export function reconcileProgressOf(o: { statements?: Statement[] }): ReconcileProgress {
  const list = o.statements ?? [];
  if (list.length === 0) return "未对账";
  const latest = list[list.length - 1];
  if (latest.state === "待确认") return "待确认";
  if (latest.state === "有异议") return "有异议";
  return "已对账";
}

/** 已确认但尚未登记付款的对账单（按期对账时可能多张） */
export function unpaidConfirmedStatements(o: { statements?: Statement[]; payments?: Payment[] }) {
  return (o.statements ?? []).filter(
    (s) => s.state === "已确认" && !(o.payments ?? []).some((p) => p.statementNo === s.no),
  );
}

export type SaleProgress = {
  reconcile: ReconcileProgress;
  statementCount: number;
  confirmedCount: number;
  /** 已到账金额 / 应付金额 */
  paid: number;
  due: number;
  paidFull: boolean;
  /** 买方已登记、待收款方确认的付款 */
  pendingPayment?: Payment;
  /** 已确认且未付款的对账单 */
  dueStatements: Statement[];
  totalQty: number;
  shippedQty: number;
  receivedQty: number;
  inTransit: number;
  shippedFull: boolean;
  receivedFull: boolean;
  /** 货与款均已完成 */
  fulfilled: boolean;
};

/** 销售订单执行中进度：对账 / 付款 / 发货 / 收货四条线各自独立 */
export function saleProgress(o: SaleOrder): SaleProgress {
  const lines = orderLines(o);
  const totalQty = lines.reduce((s, l) => s + l.quantity, 0);
  const shipped = lines.reduce((s, l) => s + shippedQty(o, l.code), 0);
  const received = lines.reduce((s, l) => s + receivedQty(o, l.code), 0);
  const inTransit = inTransitShipments(o).length;
  const paid = buyerPaidAmount(o);
  const due = buyerDueAmount(o);
  const statements = o.statements ?? [];
  return {
    reconcile: reconcileProgressOf(o),
    statementCount: statements.length,
    confirmedCount: statements.filter((s) => s.state === "已确认").length,
    paid,
    due,
    paidFull: paid > 0 && paid + 0.005 >= due,
    pendingPayment: pendingPayment(o),
    dueStatements: unpaidConfirmedStatements(o),
    totalQty,
    shippedQty: shipped,
    receivedQty: received,
    inTransit,
    shippedFull: lines.every((l) => shippedQty(o, l.code) >= l.quantity),
    receivedFull: lines.every((l) => receivedQty(o, l.code) >= l.quantity),
    fulfilled: paid > 0 && paid + 0.005 >= due && lines.every((l) => receivedQty(o, l.code) >= l.quantity),
  };
}

/**
 * 销售订单执行中的原始状态：货款并行后原始状态仅作为「当前主要待办」的提示，
 * 货到齐且款结清 → 已完成；货未到齐 → 待发货 / 待收货；货已到齐款未清 → 待对账 / 待付款。
 */
export function nextSaleStatus(o: SaleOrder): SaleStatus {
  if (!isSaleExecuting(o)) return o.status;
  const p = saleProgress(o);
  if (p.fulfilled) return "done";
  if (!p.receivedFull) return p.inTransit > 0 ? "shipped" : "toShip";
  return p.reconcile === "已对账" || p.paid > 0 ? "unpaid" : "toReconcile";
}

export type RentProgress = {
  reconcile: ReconcileProgress;
  statementCount: number;
  confirmedCount: number;
  /** 租金已到账（含待确认） / 全租期应付 */
  paid: number;
  due: number;
  pendingPayment?: Payment;
  dueStatements: Statement[];
  totalQty: number;
  shippedQty: number;
  receivedQty: number;
  inTransit: number;
  shippedFull: boolean;
  receivedFull: boolean;
};

/** 租赁订单执行中进度：对账 / 付款 / 出场 / 签收各自独立，付款须基于已确认对账单 */
export function rentProgress(o: RentOrder): RentProgress {
  const statements = o.statements ?? [];
  return {
    reconcile: reconcileProgressOf(o),
    statementCount: statements.length,
    confirmedCount: statements.filter((s) => s.state === "已确认").length,
    paid: rentPaidAmount(o, false),
    due: rentPrepaidTotal(o) - (o.deduction ?? 0),
    pendingPayment: pendingPayment(o),
    dueStatements: unpaidConfirmedStatements(o),
    totalQty: o.quantity,
    shippedQty: rentShippedQty(o),
    receivedQty: rentReceivedQty(o),
    inTransit: rentInTransitShipments(o).length,
    shippedFull: rentShippedQty(o) >= o.quantity,
    receivedFull: rentReceivedQty(o) >= o.quantity,
  };
}

/** 租赁租金是否已结清：到账租金 ≥ 全租期应付（扣除验收损耗后） */
export function rentSettled(o: RentOrder) {
  return rentPaidAmount(o, false) + 0.005 >= rentPrepaidTotal(o) - (o.deduction ?? 0);
}

/**
 * 租赁订单执行中的原始状态：
 * 已归还验收 → 租金结清即完成，否则待对账 / 待付款（尾款）；
 * 未归还 → 货到齐进入租赁中，否则按出场进度为待发货 / 待收货；付款不改变状态。
 */
export function nextRentStatus(o: RentOrder): RentStatus {
  if (!isRentExecuting(o)) return o.status;
  const p = rentProgress(o);
  if (o.returnDate) {
    if (rentSettled(o)) return "done";
    return p.dueStatements.length > 0 || p.reconcile === "已对账" ? "unpaid" : "toReconcile";
  }
  if (p.receivedFull) return "renting";
  return p.inTransit > 0 ? "shipped" : "toShip";
}

/** 付款完成后的状态：销售按货款并行进度推进，租赁保持原状态 */
export function afterPaid<T extends RentOrder | SaleOrder>(o: T): T["status"] {
  if (o.kind === "sale") return nextSaleStatus(o as SaleOrder);
  return nextRentStatus(o as RentOrder);
}

/** 交付(验收)完成后的状态：款已结清则完成，否则继续执行中（待对账 / 待付款） */
export function afterDelivered<T extends RentOrder | SaleOrder>(
  o: T,
): T["status"] {
  if (o.kind === "sale") return nextSaleStatus(o as SaleOrder);
  return nextRentStatus(o as RentOrder);
}

/** 执行中进度摘要文案：列表「进度」列与详情顶部共用 */
export function saleProgressText(o: SaleOrder) {
  const p = saleProgress(o);
  const parts: string[] = [];
  parts.push(
    p.reconcile === "未对账"
      ? "未对账"
      : p.reconcile === "已对账"
        ? `已对账 ${p.confirmedCount}/${p.statementCount} 期`
        : `对账${p.reconcile}`,
  );
  parts.push(
    p.paidFull ? "款已结清" : p.pendingPayment ? "付款待确认" : p.paid > 0 ? `已付 ${fmtMoney(p.paid)}` : "未付款",
  );
  parts.push(
    p.receivedFull
      ? "货已收齐"
      : p.inTransit > 0
        ? `在途 ${p.inTransit} 批`
        : p.shippedQty > 0
          ? `已发 ${p.shippedQty}/${p.totalQty}`
          : "未发货",
  );
  return parts;
}

export function rentProgressText(o: RentOrder) {
  const p = rentProgress(o);
  const parts: string[] = [];
  parts.push(
    p.reconcile === "未对账"
      ? "未对账"
      : p.reconcile === "已对账"
        ? `已对账 ${p.confirmedCount}/${p.statementCount} 期`
        : `对账${p.reconcile}`,
  );
  parts.push(
    p.dueStatements.length > 0
      ? `${p.dueStatements.length} 期待付款`
      : p.pendingPayment
        ? "付款待确认"
        : p.paid > 0
          ? `已付 ${fmtMoney(p.paid)}`
          : "未付款",
  );
  parts.push(
    o.status === "renting"
      ? "租赁中"
      : p.receivedFull
        ? "货已收齐"
        : p.inTransit > 0
          ? `在途 ${p.inTransit} 批`
          : p.shippedQty > 0
            ? `已出场 ${p.shippedQty}/${p.totalQty}`
            : "未发货",
  );
  return parts;
}

/** 买/租方是否可申请开票：销售在付款后或确认对账单后；租赁在确认对账单后；已申请 / 已开票 / 不开票不再申请 */
export function canRequestInvoice(o: RentOrder | SaleOrder) {
  if (o.invoice !== "待开票" || o.invoiceRequest || o.closed) return false;
  if (o.status === "cancelled" || o.status === "negotiating") return false;
  const confirmed = (o.statements ?? []).some((s) => s.state === "已确认");
  if (o.kind === "rent") return confirmed;
  return confirmed || buyerPaidAmount(o as SaleOrder) > 0;
}

export function fmtMoney(n: number) {
  return `¥ ${n.toLocaleString("zh-CN", { maximumFractionDigits: 2 })}`;
}

export function ownsOrder(
  o: { seller: string; buyer: string; provider?: string },
  role: OrderRole,
) {
  if (role === "seller") return o.seller === DEMO.seller;
  if (role === "buyer") return o.buyer === DEMO.buyer;
  return o.provider === DEMO.provider;
}

/* ---------- 示例商品 ---------- */

const G = {
  support: {
    code: "G2024010001",
    name: "钢支撑",
    spec: "Q235B / 6m 标准节",
    unit: "吨",
    listingNo: "S240115001",
    taxRate: "13%",
    minOrder: 5,
    marketPrice: 4650,
    marketRent: 11.8,
    originalValue: 4200,
  },
  hBeam: {
    code: "G2024020002",
    name: "H 型钢",
    spec: "Q355B / 12m",
    unit: "吨",
    listingNo: "S240220003",
    taxRate: "13%",
    minOrder: 10,
    marketPrice: 4350,
    marketRent: 9.6,
    originalValue: 3900,
  },
  scaffold: {
    code: "G2024040003",
    name: "盘扣式脚手架",
    spec: "Q355 / 热镀锌",
    unit: "根",
    listingNo: "S240412002",
    taxRate: "13%",
    minOrder: 500,
    marketPrice: 25,
    marketRent: 0.03,
    originalValue: 22,
  },
  fence: {
    code: "G2024060004",
    name: "装配式围挡",
    spec: "彩钢板 / 含立柱",
    unit: "片",
    listingNo: "S240608001",
    taxRate: "9%",
    minOrder: 50,
    marketPrice: 350,
    marketRent: 0.9,
    originalValue: 320,
  },
  box: {
    code: "G2024070006",
    name: "打包箱式活动房",
    spec: "标准箱 / 含门窗",
    unit: "个",
    listingNo: "S240703004",
    taxRate: "不含税",
    minOrder: 2,
    marketPrice: 15200,
    marketRent: 34,
    originalValue: 14000,
  },
  formwork: {
    code: "G2024080105",
    name: "组合式钢模板",
    spec: "Q235 / 5mm 面板",
    unit: "块",
    listingNo: "S240812006",
    taxRate: "13%",
    minOrder: 200,
    marketPrice: 180,
    marketRent: 0.4,
    originalValue: 160,
  },
  hoist: {
    code: "G2024090011",
    name: "施工升降机",
    spec: "双笼 / 2t×2",
    unit: "台",
    listingNo: "S240905002",
    taxRate: "13%",
    minOrder: 1,
    marketPrice: 275000,
    marketRent: 860,
    originalValue: 250000,
  },
} satisfies Record<string, OrderGoods>;

const P = {
  crec12: "中铁十二局集团华东建设有限公司",
  scg4: "上海建工四建集团有限公司",
  cscec8: "中建八局第二建设有限公司",
  hengchang: "苏州恒昌建筑器材租赁有限公司",
  dingli: "南京鼎立模块化建筑有限公司",
  zhongxin: "浙江中欣机械租赁有限公司",
};

const ADDR = {
  shanghai: "上海市浦东新区临港新片区 两港大道 1588 号 项目部",
  suzhou: "江苏省苏州市工业园区 星湖街 328 号 施工现场",
  hangzhou: "浙江省杭州市萧山区 机场高速 K12 项目部",
  nanjing: "江苏省南京市江北新区 浦珠北路 商业综合体工地",
};

/* ---------- 租赁订单 ---------- */

export const rentOrdersData: RentOrder[] = [
  // 买/租方视角：归还中（已申请归还，物流在途）
  {
    kind: "rent",
    id: "RO2024082019",
    shop: "杭州分公司脚手架专营店",
    status: "returning",
    payTerm: "货到付款",
    reconcile: "已对账",
    goods: G.scaffold,
    quantity: 8000,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 0.025,
    deposit: 6,
    freight: 2600,
    startDate: "2024-08-23",
    dueDate: "2024-10-22",
    address: ADDR.hangzhou,
    shipCompany: "德邦物流",
    logistics: "DB20240821016",
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "HT-2024-0820-19",
    contractSign: "线上",
    contractState: "已签署",
    statementAmount: 6000,
    depositPayment: {
      no: "YJ2024082019",
      amount: 48000,
      method: "在线支付",
      at: "2024-08-21 09:10",
      ref: "CMB20240821000319",
      state: "已到账",
    },
    shipments: [
      {
        no: "FH2024082019-01",
        seq: 1,
        mode: "物流配送",
        company: "德邦物流",
        logisticsNo: "DB20240821016",
        shippedAt: "2024-08-21 14:00",
        arriveAt: "2024-08-23",
        contact: "周仓管",
        phone: "139****6610",
        quantity: 8000,
        state: "已签收",
        createdAt: "2024-08-21 14:00",
        receipt: {
          receiver: "刘材料员",
          phone: "138****2207",
          receivedAt: "2024-08-23 10:30",
          intact: true,
          quantity: 8000,
        },
      },
    ],
    statements: [
      {
        no: "DZ2024082019-01",
        seq: 1,
        amount: 8600,
        cycle: "按月",
        period: "第 1 期 2024-08-23 ~ 2024-09-23（含进场运费）",
        periodStart: "2024-08-23",
        periodEnd: "2024-09-23",
        lines: [{ code: G.scaffold.code, quantity: 8000 }],
        settleDue: "2024-09-30",
        note: "租金 ¥6,000 + 进场运费 ¥2,600",
        state: "已确认",
        createdAt: "2024-09-23 09:00",
        repliedAt: "2024-09-23 11:20",
      },
      {
        no: "DZ2024082019-02",
        seq: 2,
        amount: 6000,
        cycle: "按月",
        period: "第 2 期 2024-09-23 ~ 2024-10-23",
        periodStart: "2024-09-23",
        periodEnd: "2024-10-23",
        lines: [{ code: G.scaffold.code, quantity: 8000 }],
        settleDue: "2024-10-30",
        state: "已确认",
        createdAt: "2024-10-23 09:00",
        repliedAt: "2024-10-23 15:40",
      },
    ],
    payments: [
      {
        no: "PAY2024082019-01",
        amount: 8600,
        method: "线下支付",
        at: "2024-09-28 10:00",
        ref: "CMB20240928000406",
        statementNo: "DZ2024082019-01",
        state: "已到账",
      },
      {
        no: "PAY2024082019-02",
        amount: 6000,
        method: "线下支付",
        at: "2024-10-28 10:00",
        ref: "CMB20241028000512",
        statementNo: "DZ2024082019-02",
        state: "已到账",
      },
    ],
    createdAt: "2024-08-20 15:00",
    updatedAt: "2024-10-30 09:20",
    timeline: [
      { at: "2024-08-20 15:00", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-08-20 16:10",
        label: "商家发起线上合同，双方签署完成",
        by: "商家",
        note: "HT-2024-0820-19",
      },
      { at: "2024-08-21 09:10", label: "买/租方在线缴纳押金 ¥48,000，自动确认到账", by: "买/租方" },
      { at: "2024-08-21 14:00", label: "商家发货（德邦物流 DB20240821016）", by: "商家" },
      { at: "2024-08-23 10:30", label: "买/租方确认收货，开始计租", by: "买/租方" },
      { at: "2024-09-23 09:00", label: "商家发送第 1 期对账单 ¥8,600（按月）", by: "商家" },
      { at: "2024-09-28 10:00", label: "买/租方支付第 1 期租金 ¥8,600", by: "买/租方" },
      { at: "2024-10-23 09:00", label: "商家发送第 2 期对账单 ¥6,000（按月）", by: "商家" },
      { at: "2024-10-28 10:00", label: "买/租方支付第 2 期租金 ¥6,000", by: "买/租方" },
      {
        at: "2024-10-30 09:20",
        label: "买/租方申请归还",
        by: "买/租方",
        note: "德邦物流 DB20241030021，预计 11-02 送达杭州仓",
      },
    ],
  },
  // 买/租方视角：归还中（租赁物已送回，等待出租方确认收回后退还押金）
  {
    kind: "rent",
    id: "RO2024071520",
    shop: "苏州分公司模板租赁店",
    status: "returning",
    payTerm: "货到付款",
    reconcile: "已对账",
    goods: G.formwork,
    quantity: 1200,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 0.38,
    deposit: 150,
    freight: 3200,
    startDate: "2024-07-19",
    dueDate: "2024-10-17",
    returnDate: "2024-10-19",
    address: ADDR.suzhou,
    shipCompany: "自有车队",
    logistics: "苏E·K7720 / 马师傅 137****5509",
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "HT-2024-0715-20",
    contractSign: "线上",
    contractState: "已签署",
    statementAmount: 13680,
    depositPayment: {
      no: "YJ2024071520",
      amount: 180000,
      method: "在线支付",
      at: "2024-07-16 10:00",
      ref: "CMB20240716000208",
      state: "已到账",
    },
    shipments: [
      {
        no: "FH2024071520-01",
        seq: 1,
        mode: "物流配送",
        company: "自有车队",
        logisticsNo: "苏E·K7720",
        shippedAt: "2024-07-18 08:00",
        arriveAt: "2024-07-19",
        contact: "马师傅",
        phone: "137****5509",
        quantity: 1200,
        state: "已签收",
        createdAt: "2024-07-18 08:00",
        receipt: {
          receiver: "刘材料员",
          phone: "138****2207",
          receivedAt: "2024-07-19 09:40",
          intact: true,
          quantity: 1200,
        },
      },
    ],
    statements: [
      {
        no: "DZ2024071520-01",
        seq: 1,
        amount: 44240,
        cycle: "按季度",
        period: "第 1 期 2024-07-19 ~ 2024-10-17（含进场运费）",
        periodStart: "2024-07-19",
        periodEnd: "2024-10-17",
        lines: [{ code: G.formwork.code, quantity: 1200 }],
        settleDue: "2024-10-24",
        note: "租金 ¥41,040 + 进场运费 ¥3,200",
        state: "已确认",
        createdAt: "2024-10-17 09:00",
        repliedAt: "2024-10-17 14:30",
      },
    ],
    payments: [
      {
        no: "PAY2024071520-01",
        amount: 44240,
        method: "线下支付",
        at: "2024-10-22 10:30",
        ref: "CMB20241022000633",
        statementNo: "DZ2024071520-01",
        state: "已到账",
      },
    ],
    createdAt: "2024-07-15 11:00",
    updatedAt: "2024-10-19 16:00",
    timeline: [
      { at: "2024-07-15 11:00", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-07-15 14:00",
        label: "商家发起线上合同，双方签署完成",
        by: "商家",
        note: "HT-2024-0715-20",
      },
      { at: "2024-07-16 10:00", label: "买/租方在线缴纳押金 ¥180,000，自动确认到账", by: "买/租方" },
      { at: "2024-07-18 08:00", label: "商家发货（自有车队 苏E·K7720）", by: "商家" },
      { at: "2024-07-19 09:40", label: "买/租方确认收货，开始计租", by: "买/租方" },
      { at: "2024-10-17 09:00", label: "商家发送第 1 期对账单 ¥44,240（按季度）", by: "商家" },
      { at: "2024-10-17 14:30", label: "买/租方确认对账", by: "买/租方" },
      { at: "2024-10-18 08:30", label: "买/租方申请归还", by: "买/租方", note: "自有车队两车送回苏州仓" },
      { at: "2024-10-19 16:00", label: "商家确认收回，进入清点验收", by: "商家" },
      { at: "2024-10-22 10:30", label: "买/租方支付第 1 期租金 ¥44,240", by: "买/租方" },
    ],
  },
  // 已完成且押金全额退还：结算管理「已退还」状态示例
  {
    kind: "rent",
    id: "RO2024060118",
    shop: "杭州分公司脚手架专营店",
    status: "done",
    payTerm: "先款后货",
    reconcile: "已对账",
    goods: G.fence,
    quantity: 200,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 0.65,
    deposit: 150,
    freight: 2200,
    startDate: "2024-06-05",
    dueDate: "2024-09-02",
    returnDate: "2024-09-01",
    deduction: 0,
    deductionNote: "围挡与配件清点无误，无损耗",
    depositRefundedAt: "2024-09-03 15:30",
    depositPayment: {
      no: "YJ2024060118",
      amount: 30000,
      method: "在线支付",
      at: "2024-06-02 10:20",
      ref: "CMB20240602000118",
      state: "已到账",
    },
    depositSettlement: {
      kind: "全额退还",
      deductAmount: 0,
      refundAmount: 30000,
      refundVia: "原路退回 · 招行 6225****3302",
      at: "2024-09-03 15:30",
      by: "商家",
    },
    address: ADDR.hangzhou,
    shipCompany: "德邦物流",
    logistics: "DB20240603007",
    payMethod: "线下支付",
    invoice: "已开票",
    invoiceNo: "03300024090000660118",
    contractNo: "HT-2024-0601-18",
    contractSign: "线上",
    contractState: "已签署",
    statementAmount: 13900,
    statements: [
      {
        no: "DZ2024060118-01",
        seq: 1,
        amount: 13900,
        cycle: "一次性",
        period: "全租期 2024-06-05 ~ 2024-09-02（含进场运费）",
        periodStart: "2024-06-05",
        periodEnd: "2024-09-02",
        lines: [{ code: G.fence.code, quantity: 200 }],
        settleDue: "2024-06-04",
        note: "租金 ¥11,700 + 进场运费 ¥2,200",
        state: "已确认",
        createdAt: "2024-06-01 10:00",
        repliedAt: "2024-06-01 14:00",
      },
    ],
    payments: [
      {
        no: "PAY2024060118-01",
        amount: 13900,
        method: "线下支付",
        at: "2024-06-02 10:20",
        ref: "CMB20240602000119",
        statementNo: "DZ2024060118-01",
        state: "已到账",
      },
    ],
    createdAt: "2024-06-01 09:00",
    updatedAt: "2024-09-03 15:30",
    timeline: [
      { at: "2024-06-01 09:00", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-06-01 09:40",
        label: "商家发起线上合同，双方签署完成",
        by: "商家",
        note: "HT-2024-0601-18",
      },
      { at: "2024-06-01 10:00", label: "商家发送对账单 ¥13,900", by: "商家" },
      { at: "2024-06-01 14:00", label: "买/租方确认对账", by: "买/租方" },
      {
        at: "2024-06-02 10:20",
        label: "买/租方支付租金 ¥13,900 与押金 ¥30,000，商家确认收款",
        by: "买/租方",
      },
      { at: "2024-06-03 08:30", label: "商家发货（德邦物流 DB20240603007）", by: "商家" },
      { at: "2024-06-05 10:00", label: "买/租方确认收货，开始计租", by: "买/租方" },
      { at: "2024-09-01 15:00", label: "商家确认收回", by: "商家" },
      {
        at: "2024-09-03 15:30",
        label: "验收完成，无损耗，全额退还押金 ¥30,000",
        by: "商家",
      },
    ],
  },
  // 服务商代理 · 预付 · 议价中：承租方出价低于底价上浮区间，服务商已还价一次，承租方再次出价待服务商处理
  {
    kind: "rent",
    id: "RO2024110203",
    shop: "苏州分公司模板租赁店",
    status: "negotiating",
    payTerm: "先款后货",
    goods: G.formwork,
    quantity: 2400,
    seller: DEMO.seller,
    provider: DEMO.provider,
    providerShopId: "SPS20240315001",
    buyer: P.scg4,
    basePrice: 0.16,
    unitPrice: 0.2,
    bidPrice: 0.175,
    deposit: 45,
    lines: [
      { ...G.formwork, quantity: 1600, unitPrice: 0.2, deposit: 45, startDate: "2024-11-18", endDate: "2025-02-15" },
      {
        ...G.formwork,
        code: "G2024030005-2",
        spec: "915×1830×18mm 覆膜板",
        quantity: 800,
        unitPrice: 0.23,
        deposit: 52,
        startDate: "2024-12-01",
        endDate: "2025-01-30",
      },
    ],
    freight: 3800,
    startDate: "2024-11-18",
    dueDate: "2025-02-15",
    address: ADDR.shanghai,
    payMethod: "线下支付",
    invoice: "待开票",
    remark: "地下室底板、侧墙模板，租期 3 个月，希望含一次免费配送",
    createdAt: "2024-11-02 10:05",
    updatedAt: "2024-11-02 16:40",
    bargains: [
      {
        at: "2024-11-02 10:05",
        by: "买/租方",
        action: "出价",
        price: 0.165,
        note: "2400 块租 3 个月，按 ¥0.165/块/天 并免进场运费",
      },
      {
        at: "2024-11-02 14:20",
        by: "服务商",
        action: "还价",
        price: 0.19,
        note: "¥0.19/块/天，运费 ¥3,800 由承租方承担；租期满 3 个月后续租可按 ¥0.18 执行",
      },
      {
        at: "2024-11-02 16:40",
        by: "买/租方",
        action: "出价",
        price: 0.175,
        note: "¥0.175/块/天 可接受运费自理，请再考虑",
      },
    ],
    timeline: [
      {
        at: "2024-11-02 10:05",
        label: "买/租方提交订单并出价 ¥0.165/块/天",
        by: "买/租方",
        note: "挂牌价 ¥0.2/块/天 · 商家底价 ¥0.16/块/天",
      },
      {
        at: "2024-11-02 14:20",
        label: "服务商还价 ¥0.19/块/天",
        by: "服务商",
        note: "运费 ¥3,800 由承租方承担",
      },
      {
        at: "2024-11-02 16:40",
        label: "买/租方再次出价 ¥0.175/块/天，待服务商处理",
        by: "买/租方",
      },
    ],
  },
  // 服务商代理 · 预付 · 待对账：押金已由服务商确认收讫，待服务商向承租方发起首期对账
  {
    kind: "rent",
    id: "RO2024102815",
    shop: "苏州分公司模板租赁店",
    status: "toReconcile",
    depositState: "已收讫",
    payTerm: "先款后货",
    reconcile: "待对账",
    goods: G.fence,
    quantity: 400,
    seller: DEMO.seller,
    provider: DEMO.provider,
    providerShopId: "SPS20240315001",
    buyer: P.dingli,
    basePrice: 1.5,
    feeMode: "serviceFee",
    serviceFeeRate: 10,
    unitPrice: 1.5,
    deposit: 180,
    freight: 6500,
    startDate: "2024-11-05",
    dueDate: "2025-05-04",
    address: ADDR.nanjing,
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "HT-2024-1028-15",
    contractSign: "线上",
    contractState: "已签署",
    depositPayment: {
      no: "YJ2024102815-01",
      amount: 72000,
      method: "在线支付",
      at: "2024-10-30 10:40",
      ref: "ICBC20241030004471",
      voucher: {
        name: "工行电子回单_20241030.png",
        url: "/vouchers/bank-receipt-sample.png",
        size: 512_800,
        uploadedAt: "2024-10-30 10:45",
      },
      state: "已到账",
    },
    createdAt: "2024-10-28 09:10",
    updatedAt: "2024-10-30 15:20",
    timeline: [
      { at: "2024-10-28 09:10", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-10-28 10:00",
        label: "服务商接受出价 ¥1.5/片/天，订单成交",
        by: "服务商",
        note: "按委托价原价上架 ¥1.5/片/天，服务费率 10%",
      },
      {
        at: "2024-10-28 11:30",
        label: "服务商发起线上合同，双方签署完成",
        by: "服务商",
        note: "HT-2024-1028-15",
      },
      {
        at: "2024-10-30 10:40",
        label: "买/租方在线缴纳押金 ¥72,000，自动确认到账",
        by: "买/租方",
      },
      {
        at: "2024-10-30 15:20",
        label: "押金收讫，服务商待发起首期对账",
        by: "服务商",
        note: "YJ2024102815-01 · 按月对账，首期含进场运费",
      },
    ],
  },
  // 服务商代理 · 后付 · 待对账（尾款）：验收完成，商家已按底价发起结算单，待服务商确认；同时待服务商与承租方做尾款对账
  {
    kind: "rent",
    id: "RO2024070916",
    shop: "苏州分公司模板租赁店",
    status: "toReconcile",
    depositState: "已收讫",
    payTerm: "货到付款",
    reconcile: "待对账",
    goods: G.hBeam,
    quantity: 80,
    seller: DEMO.seller,
    provider: DEMO.provider,
    providerShopId: "SPS20240608002",
    buyer: P.crec12,
    basePrice: 8,
    unitPrice: 9.5,
    deposit: 2500,
    freight: 7200,
    startDate: "2024-07-15",
    dueDate: "2024-10-13",
    returnDate: "2024-10-13",
    deduction: 0,
    deductionNote: "按期归还，清点 80 根无损耗",
    address: ADDR.suzhou,
    shipCompany: "德邦物流",
    logistics: "DB20240712220931 / 赵师傅 150****3327",
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "HT-2024-0709-16",
    contractSign: "线上",
    contractState: "已签署",
    depositPayment: {
      no: "YJ2024070916-01",
      amount: 200000,
      method: "在线支付",
      at: "2024-07-10 09:30",
      ref: "ALI2024071009300187",
      state: "已到账",
    },
    shipments: [
      {
        no: "FH2024070916-01",
        seq: 1,
        mode: "物流配送",
        company: "德邦物流",
        logisticsNo: "DB20240712220931",
        shippedAt: "2024-07-12",
        arriveAt: "2024-07-15",
        contact: "赵师傅",
        phone: "150****3327",
        quantity: 80,
        state: "已签收",
        createdAt: "2024-07-12 08:30",
      },
    ],
    sellerSettle: {
      no: "JS2024070916-01",
      state: "待服务商确认",
      sellerNote: "租期 90 天按期归还、无损耗，按底价 ¥8/吨/天 结算租金，进场运费 ¥7,200 实报转付",
      goodsAmount: 57600,
      freight: 7200,
      serviceFee: 10800,
      payable: 64800,
      contact: "周出纳",
      phone: "136****5520",
      settleDue: "2024-11-15",
      createdAt: "2024-10-30 11:20",
    },
    createdAt: "2024-07-09 09:00",
    updatedAt: "2024-10-30 11:20",
    timeline: [
      { at: "2024-07-09 09:00", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-07-09 10:20",
        label: "服务商确认订单，货到付款，租期结束后结算",
        by: "服务商",
        note: "成交价 ¥9.5/吨/天 · 商家底价 ¥8/吨/天",
      },
      {
        at: "2024-07-09 15:00",
        label: "服务商发起线上合同，双方签署完成",
        by: "服务商",
        note: "HT-2024-0709-16",
      },
      {
        at: "2024-07-10 09:30",
        label: "买/租方在线缴纳押金 ¥200,000，服务商确认收讫",
        by: "买/租方",
      },
      {
        at: "2024-07-12 08:30",
        label: "商家发货",
        by: "商家",
        note: "FH2024070916-01 · 德邦物流 DB20240712220931",
      },
      {
        at: "2024-07-15 10:00",
        label: "买/租方确认收货，开始计租",
        by: "买/租方",
      },
      {
        at: "2024-10-13 16:30",
        label: "买/租方按期归还，商家验收无损耗",
        by: "商家",
        note: "80 吨清点完毕，进入尾款对账",
      },
      {
        at: "2024-10-30 11:20",
        label: "商家向服务商发起租金结算单 ¥64,800，待服务商确认",
        by: "商家",
        note: "JS2024070916-01 · 底价租金 ¥57,600 + 转付运费 ¥7,200",
      },
    ],
  },
  // 商家自营 · 预付 · 议价中：承租方两轮出价，商家已还价，待承租方回应
  {
    kind: "rent",
    id: "RO2024110201",
    shop: "苏州分公司模板租赁店",
    status: "negotiating",
    payTerm: "先款后货",
    goods: G.scaffold,
    quantity: 3000,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 0.052,
    bidPrice: 0.045,
    deposit: 18,
    // 多规格议价：立杆对租金两轮出价待商家处理；横杆租金已成交；斜拉杆对押金发起议价待商家处理
    lines: [
      { ...G.scaffold, spec: "Q355 / 热镀锌 立杆 2.0m", quantity: 3000, unitPrice: 0.052, deposit: 18 },
      {
        ...G.scaffold,
        code: "G2024040003-2",
        spec: "Q355 / 热镀锌 横杆 1.2m",
        quantity: 4800,
        unitPrice: 0.028,
        deposit: 10,
        marketRent: 0.032,
        originalValue: 12,
      },
      {
        ...G.scaffold,
        code: "G2024040003-3",
        spec: "Q355 / 热镀锌 斜拉杆 1.7m",
        quantity: 1200,
        unitPrice: 0.035,
        deposit: 14,
        marketRent: 0.036,
        originalValue: 16,
      },
    ],
    freight: 4200,
    startDate: "2024-11-15",
    dueDate: "2025-05-14",
    address: ADDR.shanghai,
    payMethod: "线下支付",
    invoice: "待开票",
    remark: "主体结构施工期 6 个月，希望按整半年租期给予优惠",
    createdAt: "2024-11-02 09:20",
    updatedAt: "2024-11-02 15:05",
    bargains: [
      {
        at: "2024-11-02 09:20",
        by: "买/租方",
        action: "出价",
        price: 0.042,
        code: "G2024040003",
        target: "单价",
        note: "立杆 3000 根租满 6 个月，希望按 ¥0.042/根/天 成交",
      },
      {
        at: "2024-11-02 09:22",
        by: "买/租方",
        action: "出价",
        price: 0.028,
        code: "G2024040003-2",
        target: "单价",
        note: "横杆租金按 ¥0.028/根/天",
      },
      {
        at: "2024-11-02 09:25",
        by: "买/租方",
        action: "出价",
        price: 10,
        code: "G2024040003-3",
        target: "押金",
        note: "斜拉杆押金希望降至 ¥10/根",
      },
      {
        at: "2024-11-02 11:10",
        by: "商家",
        action: "还价",
        price: 0.048,
        code: "G2024040003",
        target: "单价",
        note: "半年期立杆可让至 ¥0.048/根/天，运费不变",
      },
      {
        at: "2024-11-02 11:12",
        by: "商家",
        action: "接受",
        price: 0.028,
        code: "G2024040003-2",
        target: "单价",
        note: "横杆按 ¥0.028/根/天 成交",
      },
      {
        at: "2024-11-02 15:05",
        by: "买/租方",
        action: "出价",
        price: 0.045,
        code: "G2024040003",
        target: "单价",
        note: "后续二期项目可继续合作，希望立杆再让一点",
      },
    ],
    timeline: [
      { at: "2024-11-02 09:20", label: "承租方提交订单并对立杆、横杆租金及斜拉杆押金分别发起议价", by: "买/租方" },
      {
        at: "2024-11-02 11:10",
        label: "商家对立杆租金还价 ¥0.048/根/天，接受横杆租金 ¥0.028/根/天",
        by: "商家",
      },
      {
        at: "2024-11-02 15:05",
        label: "承租方对立杆租金再次出价 ¥0.045/根/天，待商家处理",
        by: "买/租方",
      },
    ],
  },
  // 服务商代理（委托租赁）· 预付 · 待对账：合同已签署，承租方已在线缴纳押金并自动确认到账，待服务商发起首期对账
  {
    kind: "rent",
    id: "RO2024110102",
    shop: "苏州分公司模板租赁店",
    status: "toReconcile",
    reconcile: "待对账",
    payTerm: "先款后货",
    goods: G.support,
    quantity: 40,
    seller: DEMO.seller,
    provider: DEMO.provider,
    providerShopId: "SPS20240315001",
    buyer: DEMO.buyer,
    basePrice: 10,
    unitPrice: 11.2,
    deposit: 3000,
    freight: 4800,
    startDate: "2024-11-12",
    dueDate: "2025-03-11",
    address: ADDR.nanjing,
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "HT-2024-1101-02",
    contractSign: "线上",
    contractState: "已签署",
    depositState: "已收讫",
    depositPayment: {
      no: "YJ2024110102-01",
      amount: 120000,
      method: "在线支付",
      at: "2024-11-02 10:30",
      ref: "ICBC2024110200087",
      state: "已到账",
    },
    remark: "基坑支护工程，需在 11 月 12 日前进场",
    createdAt: "2024-11-01 09:40",
    updatedAt: "2024-11-02 10:30",
    timeline: [
      { at: "2024-11-01 09:40", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-11-01 11:00",
        label: "服务商发起线上租赁合同，待承租方电子签署",
        by: "服务商",
        note: "HT-2024-1101-02",
      },
      {
        at: "2024-11-01 16:20",
        label: "承租方完成电子签署，租赁合同生效，待缴纳押金",
        by: "买/租方",
      },
      {
        at: "2024-11-02 10:30",
        label: "承租方在线缴纳押金 ¥120,000（企业网银），自动确认到账，订单转待对账",
        by: "买/租方",
        note: "ICBC2024110200087",
      },
    ],
  },
  // 商家自营 · 后付 · 待缴押金：线下合同已确认，承租方尚未缴纳押金
  {
    kind: "rent",
    id: "RO2024103103",
    shop: "苏州分公司模板租赁店",
    status: "toDeposit",
    payTerm: "货到付款",
    goods: G.scaffold,
    quantity: 1500,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 0.05,
    deposit: 18,
    freight: 2600,
    startDate: "2024-11-10",
    dueDate: "2025-02-08",
    address: ADDR.hangzhou,
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "HT-2024-1031-03",
    contractSign: "线下",
    contractState: "已签署",
    depositState: "待缴纳",
    createdAt: "2024-10-31 14:10",
    updatedAt: "2024-11-01 09:15",
    timeline: [
      { at: "2024-10-31 14:10", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-10-31 17:30",
        label: "商家登记线下签署的租赁合同，待承租方确认",
        by: "商家",
        note: "HT-2024-1031-03",
      },
      {
        at: "2024-11-01 09:15",
        label: "承租方确认线下租赁合同，合同归档生效，待缴纳押金",
        by: "买/租方",
      },
    ],
  },
  // 服务商代理 · 预付 · 租赁中，第 2 期（按月）对账单待承租方确认
  {
    kind: "rent",
    id: "RO2024102101",
    shop: "苏州分公司模板租赁店",
    status: "renting",
    payTerm: "先款后货",
    reconcile: "已对账",
    goods: G.support,
    quantity: 60,
    seller: DEMO.seller,
    provider: DEMO.provider,
    providerShopId: "SPS20240315001",
    buyer: P.crec12,
    basePrice: 10,
    unitPrice: 11.5,
    deposit: 3000,
    freight: 6000,
    startDate: "2024-09-25",
    dueDate: "2025-03-23",
    address: ADDR.suzhou,
    shipCompany: "自有车队",
    logistics: "沪A·D1286 / 王师傅 138****2210",
    payMethod: "线下支付",
    invoice: "已开票",
    invoiceNo: "03100024110000123456",
    contractNo: "HT-2024-0920-01",
    contractSign: "线上",
    contractState: "已签署",
    statementAmount: 21390,
    statements: [
      {
        no: "DZ2024102101-01",
        seq: 1,
        amount: 206700,
        cycle: "按月",
        period: "首期 2024-09-25 ~ 2024-10-25（含押金、进场运费）",
        periodStart: "2024-09-25",
        periodEnd: "2024-10-25",
        lines: [{ code: G.support.code, quantity: 60 }],
        contact: "周会计",
        phone: "139****6610",
        settleDue: "2024-09-23",
        note: "首期租金 ¥20,700 + 押金 ¥180,000 + 进场运费 ¥6,000",
        state: "已确认",
        createdAt: "2024-09-20 11:00",
        repliedAt: "2024-09-20 14:20",
      },
      {
        no: "DZ2024102101-02",
        seq: 2,
        amount: 21390,
        cycle: "按月",
        period: "第 2 期 2024-10-25 ~ 2024-11-25",
        periodStart: "2024-10-25",
        periodEnd: "2024-11-25",
        lines: [{ code: G.support.code, quantity: 60 }],
        contact: "周会计",
        phone: "139****6610",
        settleDue: "2024-11-05",
        state: "待确认",
        createdAt: "2024-10-25 09:30",
      },
    ],
    payments: [
      {
        no: "PAY2024102101-01",
        amount: 206700,
        method: "线下支付",
        at: "2024-09-20 16:40",
        ref: "ICBC20240920003311",
        statementNo: "DZ2024102101-01",
        state: "已到账",
      },
    ],
    createdAt: "2024-09-20 10:12",
    updatedAt: "2024-10-25 09:30",
    timeline: [
      { at: "2024-09-20 10:12", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-09-20 10:40",
        label: "服务商发起线上合同，双方签署完成",
        by: "服务商",
        note: "HT-2024-0920-01",
      },
      {
        at: "2024-09-20 11:00",
        label: "服务商发送首期对账单 ¥206,700",
        by: "服务商",
        note: "首期租金 + 押金 + 进场运费",
      },
      { at: "2024-09-20 14:20", label: "买/租方确认对账", by: "买/租方" },
      {
        at: "2024-09-20 16:40",
        label: "买/租方支付首期租金与押金 ¥206,700",
        by: "买/租方",
      },
      { at: "2024-09-22 09:05", label: "服务商通知商家发货", by: "服务商" },
      {
        at: "2024-09-23 08:30",
        label: "商家发货",
        by: "商家",
        note: "沪A·D1286，2 车",
      },
      {
        at: "2024-09-25 15:30",
        label: "买/租方确认收货，开始计租",
        by: "买/租方",
      },
      {
        at: "2024-10-25 09:30",
        label: "服务商发送第 2 期对账单 ¥21,390",
        by: "服务商",
      },
    ],
  },
  // 自营 · 预付 · 租赁中，约定到期 2024-10-18 已过仍未发起归还（运营端「租期逾期」预警样例）
  {
    kind: "rent",
    id: "RO2024071817",
    shop: "华东建设工程有限公司周转材料店",
    status: "renting",
    payTerm: "先款后货",
    reconcile: "已对账",
    goods: G.hBeam,
    quantity: 40,
    seller: DEMO.seller,
    buyer: P.cscec8,
    unitPrice: 9.2,
    deposit: 2000,
    freight: 4800,
    startDate: "2024-07-20",
    dueDate: "2024-10-18",
    address: ADDR.nanjing,
    shipCompany: "自有车队",
    logistics: "沪A·F3307 / 刘师傅 137****5120",
    payMethod: "线下支付",
    invoice: "已开票",
    invoiceNo: "03100024080000118866",
    contractNo: "HT-2024-0718-02",
    contractSign: "线上",
    contractState: "已签署",
    statementAmount: 11040,
    statements: [
      {
        no: "DZ2024071817-01",
        seq: 1,
        amount: 95840,
        cycle: "按月",
        period: "首期 2024-07-20 ~ 2024-08-20（含押金、进场运费）",
        periodStart: "2024-07-20",
        periodEnd: "2024-08-20",
        lines: [{ code: G.hBeam.code, quantity: 40 }],
        contact: "赵会计",
        phone: "138****2277",
        settleDue: "2024-07-18",
        note: "首期租金 ¥11,040 + 押金 ¥80,000 + 进场运费 ¥4,800",
        state: "已确认",
        createdAt: "2024-07-16 10:30",
        repliedAt: "2024-07-16 15:10",
      },
      {
        no: "DZ2024071817-02",
        seq: 2,
        amount: 11040,
        cycle: "按月",
        period: "第 2 期 2024-08-20 ~ 2024-09-20",
        periodStart: "2024-08-20",
        periodEnd: "2024-09-20",
        lines: [{ code: G.hBeam.code, quantity: 40 }],
        contact: "赵会计",
        phone: "138****2277",
        settleDue: "2024-08-30",
        state: "已确认",
        createdAt: "2024-08-20 09:20",
        repliedAt: "2024-08-21 10:05",
      },
      {
        no: "DZ2024071817-03",
        seq: 3,
        amount: 11040,
        cycle: "按月",
        period: "第 3 期 2024-09-20 ~ 2024-10-18",
        periodStart: "2024-09-20",
        periodEnd: "2024-10-18",
        lines: [{ code: G.hBeam.code, quantity: 40 }],
        contact: "赵会计",
        phone: "138****2277",
        settleDue: "2024-09-30",
        state: "已确认",
        createdAt: "2024-09-20 09:15",
        repliedAt: "2024-09-20 16:40",
      },
    ],
    payments: [
      {
        no: "PAY2024071817-01",
        amount: 95840,
        method: "线下支付",
        at: "2024-07-17 14:20",
        ref: "ICBC20240717008812",
        statementNo: "DZ2024071817-01",
        state: "已到账",
      },
      {
        no: "PAY2024071817-02",
        amount: 11040,
        method: "线下支付",
        at: "2024-08-28 11:05",
        ref: "ICBC20240828002190",
        statementNo: "DZ2024071817-02",
        state: "已到账",
      },
      {
        no: "PAY2024071817-03",
        amount: 11040,
        method: "线下支付",
        at: "2024-09-27 16:30",
        ref: "ICBC20240927005533",
        statementNo: "DZ2024071817-03",
        state: "已到账",
      },
    ],
    createdAt: "2024-07-16 09:40",
    updatedAt: "2024-10-11 10:20",
    timeline: [
      { at: "2024-07-16 09:40", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-07-16 10:10",
        label: "商家发起线上合同，双方签署完成",
        by: "商家",
        note: "HT-2024-0718-02，约定租期 2024-07-20 ~ 2024-10-18",
      },
      { at: "2024-07-16 10:30", label: "商家发送首期对账单 ¥95,840", by: "商家" },
      { at: "2024-07-16 15:10", label: "买/租方确认对账", by: "买/租方" },
      { at: "2024-07-17 14:20", label: "买/租方支付首期租金与押金 ¥95,840", by: "买/租方" },
      { at: "2024-07-19 08:30", label: "商家发货", by: "商家", note: "沪A·F3307，3 车" },
      { at: "2024-07-20 14:00", label: "买/租方确认收货，开始计租", by: "买/租方" },
      { at: "2024-08-28 11:05", label: "买/租方支付第 2 期租金 ¥11,040", by: "买/租方" },
      { at: "2024-09-27 16:30", label: "买/租方支付第 3 期租金 ¥11,040", by: "买/租方" },
      {
        at: "2024-10-11 10:20",
        label: "商家提醒：租期将于 2024-10-18 到期，请安排归还或续租",
        by: "商家",
      },
    ],
  },
  // 服务商代理 · 预付 · 免对账直接付款，待商家发货
  {
    kind: "rent",
    id: "RO2024102302",
    shop: "华东建设工程有限公司周转材料店",
    status: "toShip",
    payTerm: "先款后货",
    reconcile: "已对账",
    goods: G.scaffold,
    quantity: 8000,
    seller: P.hengchang,
    provider: DEMO.provider,
    providerShopId: "SPS20240608002",
    buyer: DEMO.buyer,
    basePrice: 0.02,
    unitPrice: 0.024,
    deposit: 25,
    freight: 3200,
    startDate: "2024-10-30",
    dueDate: "2025-04-27",
    address: ADDR.shanghai,
    payMethod: "在线支付",
    invoice: "待开票",
    contractNo: "HT-2024-1023-07",
    contractSign: "线上",
    contractState: "已签署",
    statementAmount: 237568,
    statements: [
      {
        no: "DZ2024102302-01",
        seq: 1,
        amount: 237568,
        cycle: "一次性",
        period: "全租期 2024-10-30 ~ 2025-04-27（含押金、进场运费）",
        periodStart: "2024-10-30",
        periodEnd: "2025-04-27",
        lines: [{ code: G.scaffold.code, quantity: 8000 }],
        contact: "周出纳",
        phone: "138****2302",
        settleDue: "2024-10-28",
        note: "租金 ¥34,368 + 押金 ¥200,000 + 进场运费 ¥3,200",
        state: "已确认",
        createdAt: "2024-10-23 17:00",
        repliedAt: "2024-10-24 08:50",
      },
    ],
    payments: [
      {
        no: "PAY2024102302-01",
        amount: 237568,
        method: "在线支付",
        at: "2024-10-24 09:10",
        ref: "ALI2024102409100087",
        statementNo: "DZ2024102302-01",
        state: "已到账",
      },
    ],
    createdAt: "2024-10-23 14:20",
    updatedAt: "2024-10-24 09:10",
    timeline: [
      { at: "2024-10-23 14:20", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-10-23 16:00",
        label: "服务商发起线上合同，双方签署完成",
        by: "服务商",
        note: "HT-2024-1023-07",
      },
      {
        at: "2024-10-24 09:10",
        label: "买/租方确认一次性对账单后在线支付 ¥237,568",
        by: "买/租方",
        note: "租金 ¥34,368 + 押金 ¥200,000 + 运费 ¥3,200",
      },
    ],
  },
  // 商家自营 · 预付 · 待发货：已分两批出场 70 吨，剩余 50 吨待发（分批发货示例）
  {
    kind: "rent",
    id: "RO2024102011",
    shop: "苏州分公司模板租赁店",
    status: "toShip",
    payTerm: "先款后货",
    reconcile: "已对账",
    goods: G.support,
    quantity: 120,
    seller: DEMO.seller,
    buyer: P.cscec8,
    unitPrice: 9.5,
    deposit: 3000,
    freight: 9000,
    startDate: "2024-10-28",
    dueDate: "2025-01-26",
    address: ADDR.suzhou,
    shipCompany: "自有车队",
    logistics: "苏E·G7721 / 李师傅 139****6610",
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "HT-2024-1020-11",
    contractSign: "线上",
    contractState: "已签署",
    statementAmount: 471600,
    statements: [
      {
        no: "DZ2024102011-01",
        seq: 1,
        amount: 471600,
        cycle: "一次性",
        period: "全租期 2024-10-28 ~ 2025-01-26（含押金、进场运费）",
        periodStart: "2024-10-28",
        periodEnd: "2025-01-26",
        lines: [{ code: G.support.code, quantity: 120 }],
        contact: "周出纳",
        phone: "136****5520",
        settleDue: "2024-10-25",
        note: "租金 ¥102,600 + 押金 ¥360,000 + 进场运费 ¥9,000",
        state: "已确认",
        createdAt: "2024-10-21 09:30",
        repliedAt: "2024-10-21 14:10",
      },
    ],
    payments: [
      {
        no: "PAY2024102011-01",
        amount: 471600,
        method: "线下支付",
        at: "2024-10-22 10:20",
        ref: "CCB20241022000518",
        voucher: {
          name: "建行电子回单_20241022.png",
          url: "/vouchers/bank-receipt-sample.png",
          size: 498_300,
          uploadedAt: "2024-10-22 10:25",
        },
        statementNo: "DZ2024102011-01",
        state: "已到账",
      },
    ],
    shipments: [
      {
        no: "FH2024102011-01",
        seq: 1,
        mode: "物流配送",
        freightType: "按距离计费",
        freightAmount: 5400,
        company: "自有车队",
        logisticsNo: "苏E·G7721",
        shippedAt: "2024-10-26",
        arriveAt: "2024-10-27",
        contact: "李师傅",
        phone: "139****6610",
        quantity: 40,
        note: "首批 40 吨，含 6m 标准节 180 根",
        state: "已签收",
        createdAt: "2024-10-26 07:40",
        receipt: {
          receiver: "王材料员",
          phone: "138****2207",
          receivedAt: "2024-10-27",
          quantity: 40,
          intact: true,
        },
      },
      {
        no: "FH2024102011-02",
        seq: 2,
        mode: "物流配送",
        freightType: "按距离计费",
        freightAmount: 3600,
        company: "自有车队",
        logisticsNo: "苏E·G7721 / 苏E·H3306",
        shippedAt: "2024-10-29",
        arriveAt: "2024-10-29",
        contact: "李师傅",
        phone: "139****6610",
        quantity: 30,
        note: "第二批 30 吨，两车同发",
        state: "运输中",
        createdAt: "2024-10-29 06:50",
      },
    ],
    createdAt: "2024-10-20 11:00",
    updatedAt: "2024-10-29 06:50",
    timeline: [
      { at: "2024-10-20 11:00", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-10-20 16:30",
        label: "商家发起线上合同，双方签署完成",
        by: "商家",
        note: "HT-2024-1020-11",
      },
      { at: "2024-10-21 09:30", label: "商家发送对账单 ¥471,600", by: "商家" },
      { at: "2024-10-21 14:10", label: "买/租方确认对账", by: "买/租方" },
      {
        at: "2024-10-22 10:20",
        label: "买/租方线下支付租金与押金 ¥471,600，商家确认收款",
        by: "买/租方",
      },
      {
        at: "2024-10-26 07:40",
        label: "商家发货（第 1 批 40 吨）",
        by: "商家",
        note: "FH2024102011-01 · 自有车队 苏E·G7721 · 预计 2024-10-27 到场",
      },
      {
        at: "2024-10-27 15:10",
        label: "买/租方签收第 1 批 40 吨",
        by: "买/租方",
      },
      {
        at: "2024-10-29 06:50",
        label: "商家发货（第 2 批 30 吨，累计 70 / 120 吨）",
        by: "商家",
        note: "FH2024102011-02 · 自有车队 苏E·G7721 / 苏E·H3306 · 预计 2024-10-29 到场",
      },
    ],
  },
  // 商家自营 · 后付 · 已发货：分三批出场，前两批承租方已签收（第 2 批短少 40 根），第 3 批在途待签收（有历史收货记录示例）
  {
    kind: "rent",
    id: "RO2024101706",
    shop: "苏州分公司模板租赁店",
    status: "shipped",
    depositState: "已收讫",
    payTerm: "货到付款",
    goods: G.scaffold,
    quantity: 6000,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 0.02,
    deposit: 12,
    freight: 7800,
    startDate: "2024-10-25",
    dueDate: "2025-01-23",
    address: ADDR.shanghai,
    shipCompany: "自有车队",
    logistics: "沪B·M2283 / 孙师傅 137****9012",
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "HT-2024-1017-06",
    contractSign: "线上",
    contractState: "已签署",
    depositPayment: {
      no: "YJ2024101706-01",
      amount: 72000,
      method: "在线支付",
      at: "2024-10-18 10:15",
      ref: "ALI2024101810150366",
      state: "已到账",
    },
    shipments: [
      {
        no: "FH2024101706-01",
        seq: 1,
        mode: "物流配送",
        company: "自有车队",
        logisticsNo: "沪B·M2283",
        shippedAt: "2024-10-23",
        arriveAt: "2024-10-24",
        contact: "孙师傅",
        phone: "137****9012",
        quantity: 2400,
        note: "首批 2400 根，随车附出库清单",
        state: "已签收",
        createdAt: "2024-10-23 07:30",
        receipt: {
          receiver: "刘材料员",
          phone: "139****4410",
          receivedAt: "2024-10-24",
          quantity: 2400,
          intact: true,
        },
      },
      {
        no: "FH2024101706-02",
        seq: 2,
        mode: "物流配送",
        company: "自有车队",
        logisticsNo: "沪B·M2283 / 沪B·N0571",
        shippedAt: "2024-10-25",
        arriveAt: "2024-10-25",
        contact: "孙师傅",
        phone: "137****9012",
        quantity: 2400,
        note: "第二批 2400 根，两车同发",
        state: "已签收",
        createdAt: "2024-10-25 06:50",
        receipt: {
          receiver: "刘材料员",
          phone: "139****4410",
          receivedAt: "2024-10-25",
          quantity: 2360,
          intact: false,
          note: "清点短少 40 根，另有 12 根横杆端头变形，已拍照留存，待商家补发",
          attachments: [
            {
              name: "第2批-卸车清点.jpg",
              url: "/vouchers/bank-receipt-sample.png",
              size: 412_300,
              uploadedAt: "2024-10-25 16:02",
            },
            {
              name: "第2批-端头变形.jpg",
              url: "/vouchers/bank-receipt-sample.png",
              size: 388_900,
              uploadedAt: "2024-10-25 16:03",
            },
          ],
        },
      },
      {
        no: "FH2024101706-03",
        seq: 3,
        mode: "物流配送",
        company: "自有车队",
        logisticsNo: "沪B·M2283",
        shippedAt: "2024-10-28",
        arriveAt: "2024-10-28",
        contact: "孙师傅",
        phone: "137****9012",
        quantity: 1200,
        note: "末批 1200 根，含上批补发 40 根",
        state: "运输中",
        createdAt: "2024-10-28 06:40",
      },
    ],
    createdAt: "2024-10-17 10:20",
    updatedAt: "2024-10-28 06:40",
    timeline: [
      { at: "2024-10-17 10:20", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-10-17 15:40",
        label: "商家发起线上合同，双方签署完成",
        by: "商家",
        note: "HT-2024-1017-06",
      },
      {
        at: "2024-10-18 10:15",
        label: "买/租方在线缴纳押金 ¥72,000，押金收讫，订单转待发货",
        by: "买/租方",
      },
      {
        at: "2024-10-23 07:30",
        label: "商家发货（第 1 批 2,400 根，累计 2,400 / 6,000 根）",
        by: "商家",
        note: "FH2024101706-01 · 自有车队 沪B·M2283 · 预计 2024-10-24 到场",
      },
      {
        at: "2024-10-24 11:20",
        label: "买/租方签收第 1 批，实收 2,400 根，货物完好",
        by: "买/租方",
        note: "FH2024101706-01 · 收货人 刘材料员",
      },
      {
        at: "2024-10-25 06:50",
        label: "商家发货（第 2 批 2,400 根，累计 4,800 / 6,000 根）",
        by: "商家",
        note: "FH2024101706-02 · 自有车队 沪B·M2283 / 沪B·N0571 · 预计 2024-10-25 到场",
      },
      {
        at: "2024-10-25 16:05",
        label: "买/租方签收第 2 批，实收 2,360 根，存在差异 / 破损",
        by: "买/租方",
        note: "FH2024101706-02 · 收货人 刘材料员 · 短少 40 根，12 根端头变形，待商家补发",
      },
      {
        at: "2024-10-28 06:40",
        label: "商家发货（第 3 批 1,200 根，累计 6,000 / 6,000 根）",
        by: "商家",
        note: "FH2024101706-03 · 自有车队 沪B·M2283 · 预计 2024-10-28 到场 · 含上批补发 40 根",
      },
    ],
  },
  // 商家自营 · 预付 · 已发货待承租方收货起租
  {
    kind: "rent",
    id: "RO2024101803",
    shop: "苏州分公司模板租赁店",
    status: "shipped",
    payTerm: "先款后货",
    reconcile: "已对账",
    goods: G.hBeam,
    quantity: 40,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 9,
    deposit: 2500,
    freight: 4500,
    startDate: "2024-10-30",
    dueDate: "2025-01-27",
    address: ADDR.shanghai,
    shipCompany: "自有车队",
    logistics: "沪B·K7721 / 李师傅 139****0876",
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "HT-2024-1018-03",
    contractSign: "线下",
    contractState: "已签署",
    statementAmount: 136540,
    statements: [
      {
        no: "DZ2024101803-01",
        seq: 1,
        amount: 136540,
        cycle: "一次性",
        period: "全租期 2024-10-30 ~ 2025-01-27（含押金、进场运费）",
        periodStart: "2024-10-30",
        periodEnd: "2025-01-27",
        lines: [{ code: G.hBeam.code, quantity: 40 }],
        contact: "陈出纳",
        phone: "137****0021",
        settleDue: "2024-10-22",
        note: "租金 ¥32,040 + 押金 ¥100,000 + 进场运费 ¥4,500",
        state: "已确认",
        createdAt: "2024-10-18 15:00",
        repliedAt: "2024-10-19 09:10",
      },
    ],
    payments: [
      {
        no: "PAY2024101803-01",
        amount: 136540,
        method: "线下支付",
        at: "2024-10-19 10:00",
        ref: "CMB20241019002201",
        statementNo: "DZ2024101803-01",
        state: "已到账",
      },
    ],
    createdAt: "2024-10-18 11:05",
    updatedAt: "2024-10-27 17:20",
    timeline: [
      { at: "2024-10-18 11:05", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-10-18 14:00",
        label: "商家登记线下合同，买方确认后生效",
        by: "商家",
        note: "HT-2024-1018-03",
      },
      {
        at: "2024-10-18 15:00",
        label: "商家发送对账单 ¥136,540（一次性）",
        by: "商家",
      },
      { at: "2024-10-19 09:10", label: "买/租方确认对账", by: "买/租方" },
      {
        at: "2024-10-19 10:00",
        label: "买/租方支付租金与押金 ¥136,540",
        by: "买/租方",
      },
      { at: "2024-10-19 11:30", label: "商家确认收款", by: "商家" },
      {
        at: "2024-10-27 17:20",
        label: "商家发货",
        by: "商家",
        note: "沪B·K7721，预计 10-30 到场",
      },
    ],
  },
  // 其他商家 · 预付 · 免对账 · 租赁中
  {
    kind: "rent",
    id: "RO2024092004",
    shop: "南京鼎立模块化建筑旗舰店",
    status: "renting",
    payTerm: "先款后货",
    reconcile: "免对账",
    goods: G.box,
    quantity: 12,
    seller: P.dingli,
    buyer: DEMO.buyer,
    unitPrice: 32,
    deposit: 5000,
    freight: 9600,
    startDate: "2024-09-22",
    dueDate: "2025-03-21",
    address: ADDR.nanjing,
    shipCompany: "南京大件运输",
    logistics: "苏A·T5520 / 赵师傅 150****3302",
    payMethod: "在线支付",
    invoice: "已开票",
    invoiceNo: "03200024090000556677",
    contractNo: "HT-2024-0920-11",
    contractSign: "线上",
    contractState: "已签署",
    payments: [
      {
        no: "PAY2024092004-01",
        amount: 138720,
        method: "在线支付",
        at: "2024-09-16 15:00",
        ref: "WX2024091615000912",
        state: "已到账",
      },
    ],
    createdAt: "2024-09-15 09:40",
    updatedAt: "2024-09-22 11:00",
    timeline: [
      { at: "2024-09-15 09:40", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-09-15 11:20",
        label: "商家发起线上合同，双方签署完成",
        by: "商家",
        note: "HT-2024-0920-11",
      },
      {
        at: "2024-09-16 15:00",
        label: "买/租方在线支付全租期租金与押金 ¥138,720（未对账）",
        by: "买/租方",
      },
      { at: "2024-09-20 08:00", label: "商家发货", by: "商家" },
      {
        at: "2024-09-22 11:00",
        label: "买/租方确认收货，开始计租",
        by: "买/租方",
      },
    ],
  },
  // 商家自营 · 预付 · 租赁中 · 售后：承租方申请全部退租，待商家受理（商家受理 → 承租方归还 → 商家验收退押金）
  {
    kind: "rent",
    id: "RO2024100906",
    shop: "杭州分公司脚手架专营店",
    status: "renting",
    payTerm: "先款后货",
    reconcile: "已对账",
    goods: G.formwork,
    quantity: 400,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 0.42,
    deposit: 60,
    freight: 1200,
    startDate: "2024-10-15",
    dueDate: "2025-01-14",
    address: ADDR.hangzhou,
    shipCompany: "杭州专线货运",
    logistics: "浙A·F2218 / 王师傅 137****6650",
    payMethod: "在线支付",
    invoice: "待开票",
    contractNo: "HT-2024-1009-06",
    contractSign: "线上",
    contractState: "已签署",
    depositState: "已收讫",
    depositPayment: {
      no: "YJ2024100906-01",
      amount: 24000,
      method: "在线支付",
      at: "2024-10-10 10:20",
      ref: "ZFB2024101010200451",
      state: "已到账",
    },
    statementAmount: 16320,
    statements: [
      {
        no: "DZ2024100906-01",
        seq: 1,
        amount: 16320,
        cycle: "按月",
        period: "第 1 期 2024-10-15 ~ 2024-11-14（含进场运费）",
        periodStart: "2024-10-15",
        periodEnd: "2024-11-14",
        lines: [{ code: G.formwork.code, quantity: 400 }],
        settleDue: "2024-10-14",
        note: "租金 ¥5,040（预收 1 个月）+ 押金 ¥24,000 另计 + 进场运费 ¥1,200",
        state: "已确认",
        createdAt: "2024-10-11 09:00",
        repliedAt: "2024-10-11 10:30",
      },
    ],
    payments: [
      {
        no: "PAY2024100906-01",
        amount: 16320,
        method: "在线支付",
        at: "2024-10-11 11:05",
        ref: "ZFB2024101111050873",
        state: "已到账",
        statementNo: "DZ2024100906-01",
      },
    ],
    afterSale: {
      no: "TZ2024100906-01",
      state: "待受理",
      reason: "项目主体结构提前封顶，剩余模板无继续使用需求，申请全部退租并退还押金",
      quantity: 400,
      amount: 24000,
      appliedAt: "2024-11-02 16:40",
    },
    createdAt: "2024-10-09 14:30",
    updatedAt: "2024-11-02 16:40",
    timeline: [
      { at: "2024-10-09 14:30", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-10-09 16:00",
        label: "商家发起线上合同，双方签署完成",
        by: "商家",
        note: "HT-2024-1009-06",
      },
      { at: "2024-10-10 10:20", label: "买/租方在线缴纳押金 ¥24,000，自动确认到账", by: "买/租方" },
      {
        at: "2024-10-11 09:00",
        label: "商家发起第 1 期对账单（预收首月租金 + 进场运费）",
        by: "商家",
        note: "DZ2024100906-01",
      },
      { at: "2024-10-11 10:30", label: "买/租方确认对账单", by: "买/租方" },
      { at: "2024-10-11 11:05", label: "买/租方在线支付 ¥16,320", by: "买/租方" },
      { at: "2024-10-13 08:30", label: "商家发货", by: "商家" },
      { at: "2024-10-15 09:10", label: "买/租方确认收货，开始计租", by: "买/租方" },
      {
        at: "2024-11-02 16:40",
        label: "承租方申请全部退租，待商家受理",
        by: "买/租方",
        note: "TZ2024100906-01 · 项目主体结构提前封顶，剩余模板无继续使用需求",
      },
    ],
  },
  // 商家自营 · 后付 · 按月对账 · 逾期归还中
  {
    kind: "rent",
    id: "RO2024081505",
    shop: "杭州分公司脚手架专营店",
    status: "returning",
    payTerm: "货到付款",
    reconcile: "已对账",
    goods: G.fence,
    quantity: 300,
    seller: DEMO.seller,
    buyer: P.scg4,
    unitPrice: 0.6,
    deposit: 150,
    freight: 1800,
    startDate: "2024-08-18",
    dueDate: "2024-10-17",
    address: ADDR.hangzhou,
    shipCompany: "德邦物流",
    logistics: "DB20240816009",
    payMethod: "线下支付",
    invoice: "已开票",
    invoiceNo: "03300024090000778899",
    contractNo: "HT-2024-0815-02",
    contractSign: "线下",
    contractState: "已签署",
    statementAmount: 5400,
    statements: [
      {
        no: "DZ2024081505-01",
        seq: 1,
        amount: 7380,
        cycle: "按月",
        period: "第 1 期 2024-08-18 ~ 2024-09-18（含进场运费）",
        periodStart: "2024-08-18",
        periodEnd: "2024-09-18",
        lines: [{ code: G.fence.code, quantity: 300 }],
        settleDue: "2024-09-25",
        note: "租金 ¥5,580 + 进场运费 ¥1,800",
        state: "已确认",
        createdAt: "2024-09-18 09:00",
        repliedAt: "2024-09-18 14:00",
      },
      {
        no: "DZ2024081505-02",
        seq: 2,
        amount: 5400,
        cycle: "按月",
        period: "第 2 期 2024-09-18 ~ 2024-10-18",
        periodStart: "2024-09-18",
        periodEnd: "2024-10-18",
        lines: [{ code: G.fence.code, quantity: 300 }],
        settleDue: "2024-10-25",
        state: "已确认",
        createdAt: "2024-10-18 09:00",
        repliedAt: "2024-10-18 16:30",
      },
    ],
    payments: [
      {
        no: "PAY2024081505-01",
        amount: 7380,
        method: "线下支付",
        at: "2024-09-25 10:00",
        statementNo: "DZ2024081505-01",
        state: "已到账",
      },
      {
        no: "PAY2024081505-02",
        amount: 5400,
        method: "线下支付",
        at: "2024-10-25 10:00",
        statementNo: "DZ2024081505-02",
        state: "已到账",
      },
    ],
    createdAt: "2024-08-15 16:30",
    updatedAt: "2024-10-26 10:40",
    timeline: [
      { at: "2024-08-15 16:30", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-08-15 17:30",
        label: "商家登记线下合同，买方确认后生效",
        by: "商家",
        note: "HT-2024-0815-02",
      },
      { at: "2024-08-16 09:00", label: "商家发货", by: "商家" },
      {
        at: "2024-08-18 10:20",
        label: "买/租方确认收货，开始计租",
        by: "买/租方",
      },
      {
        at: "2024-09-18 09:00",
        label: "商家发送第 1 期对账单 ¥7,380（按月）",
        by: "商家",
      },
      {
        at: "2024-10-18 09:00",
        label: "商家发送第 2 期对账单 ¥5,400（按月）",
        by: "商家",
      },
      { at: "2024-10-17 00:00", label: "超过约定到期日，进入逾期", by: "系统" },
      {
        at: "2024-10-26 10:40",
        label: "买/租方申请归还",
        by: "买/租方",
        note: "预计 10-30 分两车送回",
      },
    ],
  },
  // 服务商代理 · 后付 · 按季度对账 · 归还中，待服务商确认收回
  {
    kind: "rent",
    id: "RO2024070106",
    shop: "苏州分公司模板租赁店",
    status: "returning",
    payTerm: "货到付款",
    reconcile: "已对账",
    goods: G.formwork,
    quantity: 600,
    seller: DEMO.seller,
    provider: DEMO.provider,
    providerShopId: "SPS20240315001",
    buyer: P.cscec8,
    basePrice: 0.35,
    unitPrice: 0.42,
    deposit: 150,
    freight: 2400,
    startDate: "2024-07-05",
    dueDate: "2024-10-03",
    returnDate: "2024-10-04",
    address: ADDR.nanjing,
    shipCompany: "自有车队",
    logistics: "苏E·M3309 / 孙师傅 136****7781",
    payMethod: "线下支付",
    invoice: "已开票",
    invoiceNo: "03200024100000112233",
    contractNo: "HT-2024-0701-05",
    contractSign: "线上",
    contractState: "已签署",
    statementAmount: 25584,
    statements: [
      {
        no: "DZ2024070106-01",
        seq: 1,
        amount: 25584,
        cycle: "按季度",
        period: "第 1 期 2024-07-05 ~ 2024-10-05（含进场运费）",
        periodStart: "2024-07-05",
        periodEnd: "2024-10-05",
        lines: [{ code: G.formwork.code, quantity: 600 }],
        contact: "周会计",
        phone: "139****6610",
        settleDue: "2024-10-12",
        note: "租金 ¥23,184 + 进场运费 ¥2,400",
        state: "已确认",
        createdAt: "2024-10-05 10:00",
        repliedAt: "2024-10-06 09:00",
      },
    ],
    payments: [
      {
        no: "PAY2024070106-01",
        amount: 25584,
        method: "线下支付",
        at: "2024-10-10 11:00",
        ref: "BOC20241010008802",
        statementNo: "DZ2024070106-01",
        state: "已到账",
      },
    ],
    createdAt: "2024-07-01 10:00",
    updatedAt: "2024-10-10 11:00",
    timeline: [
      { at: "2024-07-01 10:00", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-07-01 15:00",
        label: "服务商发起线上合同，双方签署完成",
        by: "服务商",
        note: "HT-2024-0701-05",
      },
      { at: "2024-07-03 08:00", label: "商家发货", by: "商家" },
      {
        at: "2024-07-05 14:00",
        label: "买/租方确认收货，开始计租",
        by: "买/租方",
      },
      { at: "2024-10-01 09:00", label: "买/租方申请归还", by: "买/租方" },
      { at: "2024-10-05 09:30", label: "承租方已送回，待服务商确认收回", by: "服务商" },
      {
        at: "2024-10-05 10:00",
        label: "服务商发送第 1 期对账单 ¥25,584（按季度）",
        by: "服务商",
      },
      { at: "2024-10-06 09:00", label: "买/租方确认对账", by: "买/租方" },
      {
        at: "2024-10-10 11:00",
        label: "买/租方支付租金 ¥25,584，服务商确认到账",
        by: "买/租方",
      },
    ],
  },
  // 商家自营 · 预付 · 已完成：租金结清、验收完成，押金待商家退还 / 扣除
  {
    kind: "rent",
    id: "RO2024070112",
    shop: "苏州分公司模板租赁店",
    status: "done",
    depositState: "已收讫",
    payTerm: "先款后货",
    reconcile: "已对账",
    goods: G.hBeam,
    quantity: 60,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 9.2,
    deposit: 2500,
    freight: 4000,
    startDate: "2024-07-05",
    dueDate: "2024-10-02",
    returnDate: "2024-10-30",
    deductionNote: "逾期归还 28 天；清点发现 4 根 H 型钢端部切割、2 根弯曲变形，不可再租",
    address: ADDR.shanghai,
    shipCompany: "德邦物流",
    logistics: "DB20240703118820 / 赵师傅 150****3327",
    payMethod: "在线支付",
    invoice: "已开票",
    invoiceNo: "03100024070000112233",
    contractNo: "HT-2024-0701-12",
    contractSign: "线上",
    contractState: "已签署",
    statementAmount: 203200,
    statements: [
      {
        no: "DZ2024070112-01",
        seq: 1,
        amount: 203200,
        cycle: "一次性",
        period: "全租期 2024-07-05 ~ 2024-10-02（含押金、进场运费）",
        periodStart: "2024-07-05",
        periodEnd: "2024-10-02",
        lines: [{ code: G.hBeam.code, quantity: 60 }],
        contact: "陈出纳",
        phone: "137****0021",
        settleDue: "2024-07-04",
        note: "租金 ¥49,200 + 押金 ¥150,000 + 进场运费 ¥4,000",
        state: "已确认",
        createdAt: "2024-07-01 10:00",
        repliedAt: "2024-07-01 15:20",
      },
      {
        no: "DZ2024070112-02",
        seq: 2,
        amount: 15456,
        cycle: "一次性",
        period: "逾期租金 2024-10-03 ~ 2024-10-30（28 天）",
        periodStart: "2024-10-03",
        periodEnd: "2024-10-30",
        lines: [{ code: G.hBeam.code, quantity: 60 }],
        contact: "陈出纳",
        phone: "137****0021",
        settleDue: "2024-11-01",
        note: "逾期租金 60 × ¥9.2 × 28 天",
        state: "已确认",
        createdAt: "2024-10-30 17:00",
        repliedAt: "2024-10-31 09:10",
      },
    ],
    depositPayment: {
      no: "YJ2024070112-01",
      amount: 150000,
      method: "在线支付",
      at: "2024-07-02 09:30",
      ref: "ALI2024070209300211",
      state: "已到账",
    },
    payments: [
      {
        no: "PAY2024070112-01",
        amount: 203200,
        method: "在线支付",
        at: "2024-07-02 09:30",
        ref: "ALI2024070209300211",
        statementNo: "DZ2024070112-01",
        state: "已到账",
      },
      {
        no: "PAY2024070112-02",
        amount: 15456,
        method: "在线支付",
        at: "2024-10-31 09:15",
        ref: "ALI2024103109150044",
        statementNo: "DZ2024070112-02",
        state: "已到账",
      },
    ],
    shipments: [
      {
        no: "FH2024070112-01",
        seq: 1,
        mode: "物流配送",
        company: "德邦物流",
        logisticsNo: "DB20240703118820",
        shippedAt: "2024-07-03",
        arriveAt: "2024-07-05",
        contact: "赵师傅",
        phone: "150****3327",
        quantity: 60,
        state: "已签收",
        createdAt: "2024-07-03 08:00",
      },
    ],
    createdAt: "2024-07-01 09:00",
    updatedAt: "2024-10-31 09:15",
    timeline: [
      { at: "2024-07-01 09:00", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-07-01 09:40",
        label: "商家发起线上合同，双方签署完成",
        by: "商家",
        note: "HT-2024-0701-12",
      },
      { at: "2024-07-01 10:00", label: "商家发送对账单 ¥203,200", by: "商家" },
      { at: "2024-07-01 15:20", label: "买/租方确认对账", by: "买/租方" },
      {
        at: "2024-07-02 09:30",
        label: "买/租方在线支付租金与押金 ¥203,200",
        by: "买/租方",
      },
      {
        at: "2024-07-03 08:00",
        label: "商家发货",
        by: "商家",
        note: "FH2024070112-01 · 德邦物流 DB20240703118820",
      },
      {
        at: "2024-07-05 10:30",
        label: "买/租方确认收货，开始计租",
        by: "买/租方",
      },
      {
        at: "2024-10-02 09:00",
        label: "租期到期，商家提醒归还",
        by: "商家",
      },
      {
        at: "2024-10-30 15:00",
        label: "商家确认收回并验收",
        by: "商家",
        note: "逾期 28 天；4 根端部切割、2 根弯曲变形",
      },
      {
        at: "2024-10-30 17:00",
        label: "商家发送逾期租金对账单 ¥15,456",
        by: "商家",
      },
      {
        at: "2024-10-31 09:15",
        label: "买/租方支付逾期租金 ¥15,456，租金结清，订单完成",
        by: "买/租方",
        note: "押金 ¥150,000 待商家退还 / 扣除",
      },
    ],
  },
  // 商家自营 · 预付 · 已完成（验收扣损耗后退押金）
  {
    kind: "rent",
    id: "RO2024050107",
    shop: "苏州分公司模板租赁店",
    status: "done",
    payTerm: "先款后货",
    reconcile: "已对账",
    goods: G.support,
    quantity: 30,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 9.5,
    deposit: 3000,
    freight: 3000,
    startDate: "2024-05-06",
    dueDate: "2024-08-04",
    returnDate: "2024-08-03",
    deduction: 4500,
    deductionNote: "3 根标准节法兰变形，按合同约定折价赔偿",
    depositRefundedAt: "2024-08-06 16:00",
    depositSettlement: {
      kind: "扣除后退还",
      deductAmount: 4500,
      refundAmount: 85500,
      reason: "3 根 6m 标准节法兰变形无法复用，按合同第 9.2 条折价 ¥1,500/根 赔偿",
      attachments: [
        {
          name: "验收照片_法兰变形.png",
          url: "/vouchers/damage-evidence-sample.png",
          size: 612_400,
          uploadedAt: "2024-08-06 15:40",
        },
      ],
      refundVia: "原路退回 · 工行 6222****1100",
      at: "2024-08-06 16:00",
      by: "商家",
    },
    address: ADDR.shanghai,
    shipCompany: "自有车队",
    logistics: "沪A·D1286 / 王师傅 138****2210",
    payMethod: "线下支付",
    invoice: "已开票",
    invoiceNo: "03100024050000998877",
    contractNo: "HT-2024-0501-09",
    contractSign: "线上",
    contractState: "已签署",
    statementAmount: 118365,
    statements: [
      {
        no: "DZ2024050107-01",
        seq: 1,
        amount: 118365,
        cycle: "一次性",
        period: "全租期 2024-05-06 ~ 2024-08-04（含押金、进场运费）",
        periodStart: "2024-05-06",
        periodEnd: "2024-08-04",
        lines: [{ code: G.support.code, quantity: 30 }],
        contact: "陈出纳",
        phone: "137****0021",
        settleDue: "2024-05-05",
        note: "租金 ¥25,650 + 押金 ¥90,000 + 进场运费 ¥3,000",
        state: "已确认",
        createdAt: "2024-05-01 10:00",
        repliedAt: "2024-05-01 15:00",
      },
    ],
    payments: [
      {
        no: "PAY2024050107-01",
        amount: 118365,
        method: "线下支付",
        at: "2024-05-02 09:30",
        ref: "ICBC20240502001100",
        statementNo: "DZ2024050107-01",
        state: "已到账",
      },
    ],
    createdAt: "2024-05-01 09:20",
    updatedAt: "2024-08-06 16:00",
    timeline: [
      { at: "2024-05-01 09:20", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-05-01 09:50",
        label: "商家发起线上合同，双方签署完成",
        by: "商家",
        note: "HT-2024-0501-09",
      },
      { at: "2024-05-01 10:00", label: "商家发送对账单 ¥118,365", by: "商家" },
      { at: "2024-05-01 15:00", label: "买/租方确认对账", by: "买/租方" },
      {
        at: "2024-05-02 09:30",
        label: "买/租方支付租金与押金 ¥118,365，商家确认收款",
        by: "买/租方",
      },
      { at: "2024-05-04 08:00", label: "商家发货", by: "商家" },
      {
        at: "2024-05-06 10:30",
        label: "买/租方确认收货，开始计租",
        by: "买/租方",
      },
      { at: "2024-08-03 15:00", label: "商家确认收回", by: "商家" },
      {
        at: "2024-08-06 16:00",
        label: "验收完成，扣除损耗 ¥4,500 后退还押金 ¥85,500",
        by: "商家",
        note: "3 根标准节法兰变形，按合同约定折价赔偿",
      },
    ],
  },
  // 其他商家 · 预付 · 待出租方发起合同与对账（承租方视角等待）
  {
    kind: "rent",
    id: "RO2024102708",
    shop: "浙江中欣机械设备店",
    status: "toReconcile",
    payTerm: "先款后货",
    reconcile: "待对账",
    goods: G.hoist,
    quantity: 2,
    seller: P.zhongxin,
    buyer: DEMO.buyer,
    unitPrice: 850,
    deposit: 80000,
    freight: 12000,
    startDate: "2024-11-05",
    dueDate: "2025-05-04",
    address: ADDR.shanghai,
    payMethod: "线下支付",
    invoice: "待开票",
    createdAt: "2024-10-27 15:45",
    updatedAt: "2024-10-27 15:45",
    timeline: [
      {
        at: "2024-10-27 15:45",
        label: "买/租方提交订单，待出租方发起合同与对账",
        by: "买/租方",
      },
    ],
  },
  // 服务商代理 · 已取消
  {
    kind: "rent",
    id: "RO2024101009",
    shop: "杭州分公司脚手架专营店",
    status: "cancelled",
    payTerm: "先款后货",
    goods: G.hBeam,
    quantity: 25,
    seller: DEMO.seller,
    provider: DEMO.provider,
    providerShopId: "SPS20240315001",
    buyer: P.scg4,
    basePrice: 8.5,
    unitPrice: 9.8,
    deposit: 2500,
    freight: 0,
    startDate: "2024-10-12",
    dueDate: "2025-01-10",
    address: ADDR.hangzhou,
    payMethod: "线下支付",
    invoice: "不开票",
    createdAt: "2024-10-10 09:00",
    updatedAt: "2024-10-11 18:00",
    timeline: [
      { at: "2024-10-10 09:00", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-10-11 18:00",
        label: "买/租方取消订单",
        by: "买/租方",
        note: "项目延期",
      },
    ],
  },
  // 商家自营 · 后付 · 合同已签待发货
  {
    kind: "rent",
    id: "RO2024102610",
    shop: "杭州分公司脚手架专营店",
    status: "toShip",
    payTerm: "货到付款",
    goods: G.scaffold,
    quantity: 5000,
    seller: DEMO.seller,
    buyer: P.crec12,
    unitPrice: 0.022,
    deposit: 25,
    freight: 2000,
    startDate: "2024-11-01",
    dueDate: "2025-02-28",
    address: ADDR.suzhou,
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "HT-2024-1026-12",
    contractSign: "线上",
    contractState: "已签署",
    createdAt: "2024-10-26 13:10",
    updatedAt: "2024-10-26 18:30",
    timeline: [
      { at: "2024-10-26 13:10", label: "买/租方提交订单", by: "买/租方" },
      { at: "2024-10-26 17:45", label: "商家确认订单，货到付款", by: "商家" },
      {
        at: "2024-10-26 18:30",
        label: "商家发起线上合同，双方签署完成",
        by: "商家",
        note: "HT-2024-1026-12",
      },
    ],
  },
  // 商家自营 · 预付 · 待商家发起合同 / 发起对账
  {
    kind: "rent",
    id: "RO2024102711",
    shop: "苏州分公司模板租赁店",
    status: "toReconcile",
    payTerm: "先款后货",
    reconcile: "待对账",
    goods: G.hBeam,
    quantity: 60,
    seller: DEMO.seller,
    buyer: P.crec12,
    unitPrice: 9.2,
    deposit: 2500,
    freight: 5000,
    startDate: "2024-11-05",
    dueDate: "2025-02-03",
    address: ADDR.suzhou,
    payMethod: "线下支付",
    invoice: "待开票",
    createdAt: "2024-10-27 10:20",
    updatedAt: "2024-10-27 11:00",
    timeline: [
      { at: "2024-10-27 10:20", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-10-27 11:00",
        label: "商家确认订单，先款后货，待发起合同与对账",
        by: "商家",
        note: "日租金 ¥9.2/吨，押金 ¥2,500/吨",
      },
    ],
  },
  // 商家自营 · 预付 · 线下纸质合同已签章并上传扫描件，待承租方在线确认
  {
    kind: "rent",
    id: "RO2024102814",
    shop: "苏州分公司模板租赁店",
    status: "toDeposit",
    payTerm: "先款后货",
    reconcile: "待对账",
    goods: G.scaffold,
    quantity: 6000,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 0.08,
    deposit: 25,
    freight: 5200,
    startDate: "2024-11-12",
    dueDate: "2025-03-11",
    address: ADDR.shanghai,
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "HT-2024-1028-14",
    contractSign: "线下",
    contractState: "待签署",
    contractSignedAt: "2024-10-28",
    contractFile: {
      name: "HT-2024-1028-14_周转材料租赁合同_盖章扫描件.png",
      url: "/vouchers/contract-scan-sample.png",
      size: 1_284_600,
      uploadedAt: "2024-10-28 17:20",
    },
    createdAt: "2024-10-26 09:40",
    updatedAt: "2024-10-28 17:20",
    timeline: [
      { at: "2024-10-26 09:40", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-10-26 10:30",
        label: "商家确认订单，先款后货，约定线下签署纸质合同",
        by: "商家",
        note: "日租金 ¥0.08/根，押金 ¥25/根",
      },
      {
        at: "2024-10-28 17:20",
        label: "商家登记线下签署的租赁合同，待承租方确认",
        by: "商家",
        note: "HT-2024-1028-14 · 周转材料租赁合同（预付） · 签署日期 2024-10-28 · 已上传盖章扫描件",
      },
    ],
  },
  // 商家自营 · 预付 · 合同待承租方签署，首期对账单待确认
  {
    kind: "rent",
    id: "RO2024102712",
    shop: "苏州分公司模板租赁店",
    status: "toReconcile",
    payTerm: "先款后货",
    reconcile: "待对账",
    goods: G.support,
    quantity: 48,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 11,
    deposit: 3000,
    freight: 4800,
    startDate: "2024-11-08",
    dueDate: "2025-05-07",
    address: ADDR.shanghai,
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "HT-2024-1027-12",
    contractSign: "线上",
    contractState: "待签署",
    statementAmount: 20640,
    statements: [
      {
        no: "DZ2024102712-01",
        seq: 1,
        amount: 20640,
        cycle: "按月",
        period: "首期 2024-11-08 ~ 2024-12-08（含进场运费）",
        periodStart: "2024-11-08",
        periodEnd: "2024-12-08",
        lines: [{ code: G.support.code, quantity: 48 }],
        contact: "陈出纳",
        phone: "137****0021",
        settleDue: "2024-11-05",
        note: "首期租金 ¥15,840 + 进场运费 ¥4,800（押金 ¥144,000 已单独缴纳）",
        state: "待确认",
        createdAt: "2024-10-27 16:30",
      },
    ],
    createdAt: "2024-10-27 14:00",
    updatedAt: "2024-10-27 16:30",
    timeline: [
      { at: "2024-10-27 14:00", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-10-27 15:10",
        label: "商家发起线上合同，待 张工 电子签署",
        by: "商家",
        note: "HT-2024-1027-12 · 周转材料租赁合同（预付）",
      },
      {
        at: "2024-10-27 16:30",
        label: "商家发送首期对账单 ¥20,640（按月）",
        by: "商家",
        note: "首期租金 + 押金 + 进场运费",
      },
    ],
  },
  // 商家自营 · 预付 · 承租方已线下支付，待商家确认收款
  {
    kind: "rent",
    id: "RO2024102513",
    shop: "苏州分公司模板租赁店",
    status: "unpaid",
    payTerm: "先款后货",
    reconcile: "已对账",
    goods: G.formwork,
    quantity: 1200,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 0.45,
    deposit: 150,
    freight: 3600,
    startDate: "2024-11-01",
    dueDate: "2025-01-30",
    address: ADDR.shanghai,
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "HT-2024-1025-13",
    contractSign: "线上",
    contractState: "已签署",
    statementAmount: 52200,
    statements: [
      {
        no: "DZ2024102513-01",
        seq: 1,
        amount: 52200,
        cycle: "一次性",
        period: "全租期 2024-11-01 ~ 2025-01-30（含进场运费）",
        periodStart: "2024-11-01",
        periodEnd: "2025-01-30",
        lines: [{ code: G.formwork.code, quantity: 1200 }],
        contact: "陈出纳",
        phone: "137****0021",
        settleDue: "2024-10-30",
        note: "租金 ¥48,600 + 进场运费 ¥3,600（押金 ¥180,000 已单独缴纳）",
        state: "已确认",
        createdAt: "2024-10-25 11:00",
        repliedAt: "2024-10-25 15:40",
      },
    ],
    payments: [
      {
        no: "PAY2024102513-01",
        amount: 52200,
        method: "线下支付",
        at: "2024-10-26 10:15",
        ref: "CMB20241026000731",
        voucher: {
          name: "招行转账回单_20241026.png",
          url: "/vouchers/bank-receipt-sample.png",
          size: 512_480,
          uploadedAt: "2024-10-26 11:05",
        },
        statementNo: "DZ2024102513-01",
        state: "待确认",
      },
    ],
    createdAt: "2024-10-25 09:30",
    updatedAt: "2024-10-26 10:15",
    timeline: [
      { at: "2024-10-25 09:30", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-10-25 10:20",
        label: "商家发起线上合同，双方签署完成",
        by: "商家",
        note: "HT-2024-1025-13",
      },
      {
        at: "2024-10-25 11:00",
        label: "商家发送对账单 ¥52,200（一次性）",
        by: "商家",
      },
      {
        at: "2024-10-25 15:40",
        label: "买/租方确认对账 ¥52,200，订单转待付款",
        by: "买/租方",
      },
      {
        at: "2024-10-26 10:15",
        label: "买/租方线下支付 ¥52,200，等待商家确认到账",
        by: "买/租方",
        note: "CMB20241026000731",
      },
    ],
  },
  // 服务商代理 · 预付 · 对账已确认待承租方付款
  {
    kind: "rent",
    id: "RO2024102414",
    shop: "上海临港重型设备专营店",
    status: "unpaid",
    payTerm: "先款后货",
    reconcile: "已对账",
    goods: G.box,
    quantity: 8,
    seller: DEMO.seller,
    provider: DEMO.provider,
    providerShopId: "SPS20240608002",
    buyer: P.scg4,
    basePrice: 30,
    unitPrice: 35,
    deposit: 5000,
    freight: 6400,
    startDate: "2024-11-03",
    dueDate: "2025-05-02",
    address: ADDR.hangzhou,
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "HT-2024-1024-14",
    contractSign: "线上",
    contractState: "已签署",
    statementAmount: 14800,
    statements: [
      {
        no: "DZ2024102414-01",
        seq: 1,
        amount: 14800,
        cycle: "按月",
        period: "首期 2024-11-03 ~ 2024-12-03（含进场运费）",
        periodStart: "2024-11-03",
        periodEnd: "2024-12-03",
        lines: [{ code: G.box.code, quantity: 8 }],
        contact: "周会计",
        phone: "139****6610",
        settleDue: "2024-10-31",
        note: "首期租金 ¥8,400 + 进场运费 ¥6,400（押金 ¥40,000 已单独缴纳）",
        state: "已确认",
        createdAt: "2024-10-24 14:00",
        repliedAt: "2024-10-25 09:20",
      },
    ],
    createdAt: "2024-10-24 10:00",
    updatedAt: "2024-10-25 09:20",
    timeline: [
      { at: "2024-10-24 10:00", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-10-24 11:30",
        label: "服务商发起线上合同，双方签署完成",
        by: "服务商",
        note: "HT-2024-1024-14",
      },
      {
        at: "2024-10-24 14:00",
        label: "服务商发送首期对账单 ¥14,800（按月）",
        by: "服务商",
      },
      {
        at: "2024-10-25 09:20",
        label: "买/租方确认对账 ¥14,800，订单转待付款",
        by: "买/租方",
      },
    ],
  },
  // 服务商代理 · 预付 · 待服务商发起合同 / 发起对账
  {
    kind: "rent",
    id: "RO2024102915",
    shop: "华东建设工程有限公司周转材料店",
    status: "toReconcile",
    payTerm: "先款后货",
    reconcile: "待对账",
    goods: G.scaffold,
    quantity: 12000,
    seller: P.hengchang,
    provider: DEMO.provider,
    providerShopId: "SPS20240315001",
    buyer: P.cscec8,
    basePrice: 0.021,
    unitPrice: 0.025,
    deposit: 25,
    freight: 4800,
    startDate: "2024-11-10",
    dueDate: "2025-05-09",
    address: ADDR.nanjing,
    payMethod: "线下支付",
    invoice: "待开票",
    createdAt: "2024-10-29 09:40",
    updatedAt: "2024-10-29 10:30",
    timeline: [
      { at: "2024-10-29 09:40", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-10-29 10:30",
        label: "服务商确认订单，先款后货，待发起合同与对账",
        by: "服务商",
        note: "日租金 ¥0.025/根，商家底价 ¥0.021/根",
      },
    ],
  },
  // 服务商代理 · 预付 · 承租方待付款（承租方视角去支付）
  {
    kind: "rent",
    id: "RO2024102616",
    shop: "南京鼎立模块化建筑旗舰店",
    status: "unpaid",
    payTerm: "先款后货",
    reconcile: "已对账",
    goods: G.box,
    quantity: 10,
    seller: P.dingli,
    provider: DEMO.provider,
    providerShopId: "SPS20240315001",
    buyer: DEMO.buyer,
    basePrice: 29,
    unitPrice: 33,
    deposit: 5000,
    freight: 8000,
    startDate: "2024-11-06",
    dueDate: "2025-05-05",
    address: ADDR.shanghai,
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "HT-2024-1026-16",
    contractSign: "线上",
    contractState: "已签署",
    statementAmount: 38360,
    statements: [
      {
        no: "DZ2024102616-01",
        seq: 1,
        amount: 38360,
        cycle: "按季度",
        period: "首期 2024-11-06 ~ 2025-02-06（含进场运费）",
        periodStart: "2024-11-06",
        periodEnd: "2025-02-06",
        lines: [{ code: G.box.code, quantity: 10 }],
        contact: "周会计",
        phone: "139****6610",
        settleDue: "2024-11-04",
        note: "首期租金 ¥30,360 + 进场运费 ¥8,000（押金 ¥50,000 已单独缴纳）",
        state: "已确认",
        createdAt: "2024-10-26 15:00",
        repliedAt: "2024-10-27 09:00",
      },
    ],
    createdAt: "2024-10-26 11:20",
    updatedAt: "2024-10-27 09:00",
    timeline: [
      { at: "2024-10-26 11:20", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-10-26 14:00",
        label: "服务商发起线上合同，双方签署完成",
        by: "服务商",
        note: "HT-2024-1026-16",
      },
      {
        at: "2024-10-26 15:00",
        label: "服务商发送首期对账单 ¥38,360（按季度）",
        by: "服务商",
      },
      {
        at: "2024-10-27 09:00",
        label: "买/租方确认对账 ¥38,360，订单转待付款",
        by: "买/租方",
      },
    ],
  },
  // 服务商代理 · 预付 · 线上合同已发起，待承租方电子签署
  {
    kind: "rent",
    id: "RO2024110105",
    shop: "上海临港重型设备专营店",
    status: "toDeposit",
    payTerm: "先款后货",
    reconcile: "待对账",
    goods: G.hBeam,
    quantity: 120,
    seller: P.zhongxin,
    provider: DEMO.provider,
    providerShopId: "SPS20240608002",
    buyer: DEMO.buyer,
    basePrice: 2.2,
    unitPrice: 2.6,
    deposit: 800,
    freight: 7600,
    startDate: "2024-11-10",
    dueDate: "2025-02-08",
    address: ADDR.nanjing,
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "HT-2024-1101-05",
    contractSign: "线上",
    contractState: "待签署",
    createdAt: "2024-11-01 09:10",
    updatedAt: "2024-11-01 15:40",
    timeline: [
      { at: "2024-11-01 09:10", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-11-01 11:00",
        label: "服务商确认代理订单，先款后货",
        by: "服务商",
        note: "日租金 ¥2.6/吨，押金 ¥800/吨",
      },
      {
        at: "2024-11-01 15:40",
        label: "服务商发起线上租赁合同，待 王经理 电子签署",
        by: "服务商",
        note: "HT-2024-1101-05 · 周转材料租赁合同（预付）",
      },
    ],
  },
  // 服务商代理 · 线下合同已登记并上传扫描件，待承租方确认
  {
    kind: "rent",
    id: "RO2024103107",
    shop: "上海临港重型设备专营店",
    status: "toDeposit",
    payTerm: "先款后货",
    reconcile: "待对账",
    goods: G.fence,
    quantity: 300,
    seller: P.hengchang,
    provider: DEMO.provider,
    providerShopId: "SPS20240315001",
    buyer: P.crec12,
    basePrice: 0.9,
    unitPrice: 1.1,
    deposit: 120,
    freight: 2400,
    startDate: "2024-11-08",
    dueDate: "2025-01-07",
    address: ADDR.suzhou,
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "HT-2024-1031-07",
    contractSign: "线下",
    contractState: "待签署",
    contractSignedAt: "2024-10-31",
    contractFile: {
      name: "HT-2024-1031-07_周转材料租赁合同_盖章扫描件.png",
      url: "/vouchers/contract-scan-sample.png",
      size: 1_120_300,
      uploadedAt: "2024-10-31 16:30",
    },
    createdAt: "2024-10-30 10:20",
    updatedAt: "2024-10-31 16:30",
    timeline: [
      { at: "2024-10-30 10:20", label: "买/租方提交订单", by: "买/租方" },
      {
        at: "2024-10-30 14:00",
        label: "服务商确认代理订单，约定线下签署纸质合同",
        by: "服务商",
        note: "日租金 ¥1.1/片，押金 ¥120/片",
      },
      {
        at: "2024-10-31 16:30",
        label: "服务商登记线下签署的租赁合同，待承租方确认",
        by: "服务商",
        note: "HT-2024-1031-07 · 周转材料租赁合同（预付） · 签署日期 2024-10-31 · 已上传盖章扫描件",
      },
    ],
  },
  ...buildMultiRentOrders(),
];

/* ---------- 销售订单 ---------- */

export const saleOrdersData: SaleOrder[] = [
  // 买/租方视角：执行中（待发货），商家尚未发起合同 / 对账 / 发货 / 收款，买方仍可发起议价
  {
    kind: "sale",
    id: "SO2024110402",
    shop: "华东建设工程有限公司周转材料店",
    status: "toShip",
    payTerm: "货到付款",
    reconcile: "待对账",
    goods: G.hBeam,
    quantity: 30,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 4200,
    freight: 1200,
    address: ADDR.shanghai,
    payMethod: "线下支付",
    invoice: "待开票",
    createdAt: "2024-11-04 09:20",
    updatedAt: "2024-11-04 09:20",
    timeline: [
      {
        at: "2024-11-04 09:20",
        label: "买方按挂牌价提交订单，订单进入执行中",
        by: "买/租方",
      },
    ],
  },
  // 买/租方视角：已完成的销售订单（货款已结清、发票已开）
  {
    kind: "sale",
    id: "SO2024100318",
    shop: "华东建设工程有限公司周转材料店",
    status: "done",
    payTerm: "货到付款",
    reconcile: "已对账",
    goods: G.hBeam,
    quantity: 40,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 4200,
    freight: 1500,
    address: ADDR.shanghai,
    logistics: "SF20241004001",
    payMethod: "线下支付",
    invoice: "已开票",
    invoiceNo: "03100024100000318001",
    contractNo: "MM-2024-1003-18",
    statementAmount: 169500,
    shipments: [
      {
        no: "FH2024100318-01",
        seq: 1,
        mode: "物流配送",
        company: "顺丰大件",
        logisticsNo: "SF20241004001",
        shippedAt: "2024-10-04 09:00",
        contact: "周仓管",
        phone: "139****6610",
        lines: [{ code: G.hBeam.code, quantity: 40 }],
        state: "已签收",
        createdAt: "2024-10-04 09:00",
        receipt: {
          receiver: "刘材料员",
          phone: "138****2207",
          receivedAt: "2024-10-06 10:20",
          intact: true,
          lines: [{ code: G.hBeam.code, quantity: 40 }],
        },
      },
    ],
    statements: [
      {
        no: "DZ2024100318-01",
        seq: 1,
        amount: 169500,
        cycle: "一次性",
        period: "全部货款（含运费）",
        lines: [{ code: G.hBeam.code, quantity: 40 }],
        contact: "陈出纳",
        phone: "137****0021",
        settleDue: "2024-10-15",
        note: "货款 ¥168,000 + 运费 ¥1,500",
        state: "已确认",
        createdAt: "2024-10-06 14:00",
        repliedAt: "2024-10-07 09:30",
      },
    ],
    payments: [
      {
        no: "PAY2024100318-01",
        amount: 169500,
        method: "线下支付",
        at: "2024-10-12 10:00",
        ref: "CMB20241012000318",
        statementNo: "DZ2024100318-01",
        state: "已到账",
      },
    ],
    createdAt: "2024-10-03 10:00",
    updatedAt: "2024-10-14 11:00",
    timeline: [
      { at: "2024-10-03 10:00", label: "买方提交订单（线下支付）", by: "买/租方" },
      {
        at: "2024-10-03 11:30",
        label: "商家发起线上合同，双方签署完成",
        by: "商家",
        note: "MM-2024-1003-18",
      },
      { at: "2024-10-04 09:00", label: "商家发货（顺丰大件 SF20241004001）", by: "商家" },
      { at: "2024-10-06 10:20", label: "买方确认收货", by: "买/租方" },
      { at: "2024-10-06 14:00", label: "商家发送对账单 ¥169,500", by: "商家" },
      { at: "2024-10-07 09:30", label: "买方确认对账", by: "买/租方" },
      { at: "2024-10-12 10:00", label: "买方支付货款 ¥169,500，商家确认收款", by: "买/租方" },
      { at: "2024-10-14 11:00", label: "商家开具发票 ¥169,500", by: "商家", note: "03100024100000318001" },
    ],
  },
  // 对账单有异议：结算管理「有异议」状态示例
  {
    kind: "sale",
    id: "SO2024100919",
    shop: "华东建设工程有限公司周转材料店",
    status: "toReconcile",
    payTerm: "货到付款",
    reconcile: "待对账",
    goods: G.support,
    quantity: 25,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 4450,
    freight: 2000,
    address: ADDR.suzhou,
    logistics: "DB20241010022",
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "MM-2024-1009-19",
    statementAmount: 113250,
    shipments: [
      {
        no: "FH2024100919-01",
        seq: 1,
        mode: "物流配送",
        company: "德邦物流",
        logisticsNo: "DB20241010022",
        shippedAt: "2024-10-10 08:30",
        contact: "周仓管",
        phone: "139****6610",
        lines: [{ code: G.support.code, quantity: 25 }],
        state: "已签收",
        createdAt: "2024-10-10 08:30",
        receipt: {
          receiver: "刘材料员",
          phone: "138****2207",
          receivedAt: "2024-10-12 15:00",
          intact: false,
          note: "过磅实收 24.6 吨，较订单数量少 0.4 吨",
          lines: [{ code: G.support.code, quantity: 24.6 }],
        },
      },
    ],
    statements: [
      {
        no: "DZ2024100919-01",
        seq: 1,
        amount: 113250,
        cycle: "一次性",
        period: "全部货款（含运费）",
        lines: [{ code: G.support.code, quantity: 25 }],
        contact: "陈出纳",
        phone: "137****0021",
        settleDue: "2024-10-25",
        note: "货款 ¥111,250 + 运费 ¥2,000",
        state: "有异议",
        createdAt: "2024-10-13 09:00",
        repliedAt: "2024-10-14 10:20",
        reply: "过磅实收 24.6 吨，对账数量应按实收计，请按 24.6 吨 × ¥4,450 重新出具对账单",
      },
    ],
    createdAt: "2024-10-09 14:00",
    updatedAt: "2024-10-14 10:20",
    timeline: [
      { at: "2024-10-09 14:00", label: "买方提交订单（线下支付）", by: "买/租方" },
      {
        at: "2024-10-09 15:20",
        label: "商家发起线上合同，双方签署完成",
        by: "商家",
        note: "MM-2024-1009-19",
      },
      { at: "2024-10-10 08:30", label: "商家发货（德邦物流 DB20241010022）", by: "商家" },
      {
        at: "2024-10-12 15:00",
        label: "买方确认收货",
        by: "买/租方",
        note: "过磅实收 24.6 吨，较订单数量少 0.4 吨",
      },
      { at: "2024-10-13 09:00", label: "商家发送对账单 ¥113,250", by: "商家" },
      {
        at: "2024-10-14 10:20",
        label: "买方对对账单提出异议",
        by: "买/租方",
        note: "请按实收 24.6 吨重新出具对账单",
      },
    ],
  },
  // 货到付款 · 待对账：买方已验收签收，尚未发送对账单，商家可发起对账
  {
    kind: "sale",
    id: "SO2024102917",
    shop: "华东建设工程有限公司周转材料店",
    status: "toReconcile",
    payTerm: "货到付款",
    reconcile: "待对账",
    goods: G.hBeam,
    quantity: 40,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 4180,
    freight: 3200,
    address: ADDR.shanghai,
    logistics: "SF20241030088",
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "MM-2024-1029-17",
    contractSign: "线上",
    contractState: "已签署",
    shipments: [
      {
        no: "FH2024102917-01",
        seq: 1,
        mode: "物流配送",
        company: "顺丰快运",
        logisticsNo: "SF20241030088",
        shippedAt: "2024-10-30 09:00",
        contact: "周仓管",
        phone: "139****6610",
        lines: [{ code: G.hBeam.code, quantity: 40 }],
        state: "已签收",
        createdAt: "2024-10-30 09:00",
        receipt: {
          receiver: "刘材料员",
          phone: "138****2207",
          receivedAt: "2024-11-01 14:20",
          intact: true,
          lines: [{ code: G.hBeam.code, quantity: 40 }],
        },
      },
    ],
    createdAt: "2024-10-29 10:30",
    updatedAt: "2024-11-01 14:20",
    timeline: [
      { at: "2024-10-29 10:30", label: "买方提交订单（货到付款 · 线下支付）", by: "买/租方" },
      {
        at: "2024-10-29 11:40",
        label: "商家发起线上合同，双方签署完成",
        by: "商家",
        note: "MM-2024-1029-17",
      },
      { at: "2024-10-30 09:00", label: "商家发货（顺丰快运 SF20241030088）", by: "商家" },
      {
        at: "2024-11-01 14:20",
        label: "买方确认收货，验收合格，订单转待对账",
        by: "买/租方",
        note: "实收 40 吨，与订单一致",
      },
    ],
  },
  // 对账单部分到账：结算管理「部分到账」状态示例
  {
    kind: "sale",
    id: "SO2024092520",
    shop: "华东建设工程有限公司周转材料店",
    status: "unpaid",
    payTerm: "先款后货",
    reconcile: "已对账",
    goods: G.box,
    quantity: 6,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 14800,
    freight: 3600,
    address: ADDR.nanjing,
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "MM-2024-0925-20",
    statementAmount: 92400,
    statements: [
      {
        no: "DZ2024092520-01",
        seq: 1,
        amount: 92400,
        cycle: "一次性",
        period: "全部货款（含运费）",
        lines: [{ code: G.box.code, quantity: 6 }],
        contact: "陈出纳",
        phone: "137****0021",
        settleDue: "2024-10-10",
        note: "货款 ¥88,800 + 运费 ¥3,600，可分两笔支付",
        state: "已确认",
        createdAt: "2024-09-25 16:00",
        repliedAt: "2024-09-26 09:10",
      },
    ],
    payments: [
      {
        no: "PAY2024092520-01",
        amount: 50000,
        method: "线下支付",
        at: "2024-09-28 11:00",
        ref: "CMB20240928000520",
        statementNo: "DZ2024092520-01",
        state: "已到账",
      },
    ],
    createdAt: "2024-09-25 10:00",
    updatedAt: "2024-09-28 14:30",
    timeline: [
      { at: "2024-09-25 10:00", label: "买方提交订单（线下支付）", by: "买/租方" },
      {
        at: "2024-09-25 11:00",
        label: "商家发起线上合同，双方签署完成",
        by: "商家",
        note: "MM-2024-0925-20",
      },
      { at: "2024-09-25 16:00", label: "商家发送对账单 ¥92,400", by: "商家" },
      { at: "2024-09-26 09:10", label: "买方确认对账", by: "买/租方" },
      {
        at: "2024-09-28 11:00",
        label: "买方支付首笔货款 ¥50,000",
        by: "买/租方",
        note: "余款 ¥42,400 约定 10-10 前付清",
      },
      { at: "2024-09-28 14:30", label: "商家确认首笔款项到账 ¥50,000", by: "商家" },
    ],
  },
  {
    kind: "sale",
    id: "SO2024102809",
    status: "negotiating",
    payTerm: "货到付款",
    shop: "苏州分公司模板租赁店",
    goods: G.formwork,
    quantity: 600,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 186,
    bidPrice: 172,
    // 多规格议价：平模规格买方两轮出价待商家处理；阴角模规格商家已还价待买方回应；连接件按挂牌价未议价
    lines: [
      { ...G.formwork, quantity: 600, unitPrice: 186 },
      {
        ...G.formwork,
        code: "G2024080105-2",
        spec: "Q235 / 5mm 阴角模 150×150",
        quantity: 120,
        unitPrice: 215,
        marketPrice: 210,
      },
      {
        ...G.formwork,
        code: "G2024080105-3",
        spec: "U 型卡 / 对拉螺栓 连接件",
        unit: "套",
        quantity: 2000,
        unitPrice: 3.2,
        marketPrice: 3.5,
        minOrder: 500,
      },
    ],
    freight: 1800,
    address: ADDR.shanghai,
    payMethod: "线下支付",
    invoice: "待开票",
    createdAt: "2024-10-28 10:12",
    updatedAt: "2024-10-28 15:40",
    bargains: [
      {
        at: "2024-10-28 10:12",
        by: "买/租方",
        action: "出价",
        price: 165,
        code: "G2024080105",
        target: "单价",
        note: "批量采购 600 块平模，希望按 ¥165/块 成交",
      },
      {
        at: "2024-10-28 10:15",
        by: "买/租方",
        action: "出价",
        price: 200,
        code: "G2024080105-2",
        target: "单价",
        note: "阴角模 120 块按 ¥200/块",
      },
      {
        at: "2024-10-28 11:30",
        by: "商家",
        action: "还价",
        price: 180,
        code: "G2024080105",
        target: "单价",
        note: "近期钢材上涨，平模最低 ¥180/块，含标准配件",
      },
      {
        at: "2024-10-28 11:32",
        by: "商家",
        action: "还价",
        price: 208,
        code: "G2024080105-2",
        target: "单价",
        note: "阴角模可让至 ¥208/块",
      },
      {
        at: "2024-10-28 15:40",
        by: "买/租方",
        action: "出价",
        price: 172,
        code: "G2024080105",
        target: "单价",
        note: "平模 ¥172/块 可接受，运费按原报价",
      },
    ],
    timeline: [
      {
        at: "2024-10-28 10:12",
        label: "买方提交订单并对平模、阴角模分别出价",
        by: "买/租方",
      },
      { at: "2024-10-28 11:30", label: "商家对平模、阴角模分别还价", by: "商家" },
      { at: "2024-10-28 15:40", label: "买方对平模再次出价 ¥172/块", by: "买/租方" },
    ],
  },
  // 商家自营 · 货到付款 · 分两批发货：第 1 批买方已签收（平模短少 4 块），第 2 批在途待签收（有历史收货记录示例）
  {
    kind: "sale",
    id: "SO2024102601",
    lines: [
      { ...G.formwork, quantity: 600, unitPrice: 188 },
      { ...G.scaffold, quantity: 3000, unitPrice: 24 },
    ],
    shop: "华东建设工程有限公司周转材料店",
    status: "shipped",
    payTerm: "货到付款",
    goods: G.formwork,
    quantity: 600,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 188,
    freight: 3600,
    address: ADDR.shanghai,
    shipCompany: "自有车队",
    logistics: "沪B·M2283 / 沪B·N0571",
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "MM-2024-1026-01",
    contractSign: "线上",
    contractState: "已签署",
    createdAt: "2024-10-26 09:10",
    updatedAt: "2024-10-31 08:20",
    shipments: [
      {
        no: "FH2024102601-01",
        seq: 1,
        mode: "物流配送",
        freightType: "按数量计费",
        freightAmount: 1800,
        company: "自有车队",
        logisticsNo: "沪B·M2283",
        shippedAt: "2024-10-28",
        contact: "孙师傅",
        phone: "137 0000 9012",
        lines: [
          { code: G.formwork.code, quantity: 300 },
          { code: G.scaffold.code, quantity: 1500 },
        ],
        note: "首批平模 300 块 + 横杆 1500 根，随车附送货单",
        state: "已签收",
        createdAt: "2024-10-28 07:30",
        receipt: {
          receiver: "刘材料员",
          phone: "139 0000 4410",
          receivedAt: "2024-10-29",
          intact: false,
          lines: [
            { code: G.formwork.code, quantity: 296 },
            { code: G.scaffold.code, quantity: 1500 },
          ],
          note: "平模清点短少 4 块，横杆数量一致；短少部分随第 2 批补发",
          attachments: [
            {
              name: "第1批-送货单签字.jpg",
              url: "/vouchers/bank-receipt-sample.png",
              size: 356_200,
              uploadedAt: "2024-10-29 11:24",
            },
          ],
        },
      },
      {
        no: "FH2024102601-02",
        seq: 2,
        mode: "物流配送",
        freightType: "按数量计费",
        freightAmount: 1200,
        company: "自有车队",
        logisticsNo: "沪B·N0571",
        shippedAt: "2024-10-30",
        contact: "孙师傅",
        phone: "137 0000 9012",
        lines: [
          { code: G.formwork.code, quantity: 204 },
          { code: G.scaffold.code, quantity: 1000 },
        ],
        note: "第 2 批平模 204 块（含补发 4 块）+ 横杆 1000 根",
        state: "已签收",
        createdAt: "2024-10-30 07:50",
        receipt: {
          receiver: "刘材料员",
          phone: "139 0000 4410",
          receivedAt: "2024-10-30",
          intact: true,
          lines: [
            { code: G.formwork.code, quantity: 204 },
            { code: G.scaffold.code, quantity: 1000 },
          ],
          note: "数量一致，补发 4 块已到",
        },
      },
      {
        no: "FH2024102601-03",
        seq: 3,
        mode: "物流配送",
        freightType: "按数量计费",
        freightAmount: 600,
        company: "自有车队",
        logisticsNo: "沪B·K8830",
        shippedAt: "2024-10-31",
        contact: "孙师傅",
        phone: "137 0000 9012",
        lines: [
          { code: G.formwork.code, quantity: 100 },
          { code: G.scaffold.code, quantity: 500 },
        ],
        note: "末批平模 100 块 + 横杆 500 根",
        state: "运输中",
        createdAt: "2024-10-31 08:20",
      },
    ],
    timeline: [
      { at: "2024-10-26 09:10", label: "买方提交订单", by: "买/租方" },
      {
        at: "2024-10-26 15:30",
        label: "商家发起线上合同，双方签署完成",
        by: "商家",
        note: "MM-2024-1026-01",
      },
      {
        at: "2024-10-27 09:00",
        label: "商家确认订单，货到付款",
        by: "商家",
      },
      {
        at: "2024-10-28 07:30",
        label: "商家发货（第 1 批）",
        by: "商家",
        note: "FH2024102601-01 · 自有车队 沪B·M2283 · 平模 300 块、横杆 1,500 根",
      },
      {
        at: "2024-10-29 11:24",
        label: "买方签收第 1 批，实收平模 296 块、横杆 1,500 根，存在差异",
        by: "买/租方",
        note: "收货人 刘材料员 · 平模短少 4 块，随第 2 批补发",
      },
      {
        at: "2024-10-30 07:50",
        label: "商家发货（第 2 批）",
        by: "商家",
        note: "FH2024102601-02 · 自有车队 沪B·N0571 · 平模 204 块（含补发 4 块）、横杆 1,000 根",
      },
      {
        at: "2024-10-30 17:05",
        label: "买方签收第 2 批，实收平模 204 块、横杆 1,000 根，数量一致",
        by: "买/租方",
        note: "收货人 刘材料员",
      },
      {
        at: "2024-10-31 08:20",
        label: "商家发货（第 3 批，全部发货完成）",
        by: "商家",
        note: "FH2024102601-03 · 自有车队 沪B·K8830 · 平模 100 块、横杆 500 根",
      },
    ],
  },
  {
    kind: "sale",
    id: "SO2024102201",
    shop: "华东建设工程有限公司周转材料店",
    status: "shipped",
    payTerm: "货到付款",
    goods: G.formwork,
    quantity: 400,
    seller: P.hengchang,
    provider: DEMO.provider,
    providerShopId: "SPS20240315001",
    buyer: DEMO.buyer,
    basePrice: 175,
    unitPrice: 196,
    freight: 1800,
    address: ADDR.shanghai,
    shipCompany: "德邦物流",
    logistics: "DP88120935",
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "MM-2024-1022-04",
    contractSign: "线上",
    contractState: "已签署",
    createdAt: "2024-10-22 10:30",
    updatedAt: "2024-10-25 14:00",
    shipments: [
      {
        no: "FH2024102201",
        seq: 1,
        mode: "物流配送",
        company: "德邦物流",
        logisticsNo: "DP88120935",
        shippedAt: "2024-10-25",
        contact: "周成",
        phone: "137 7788 2201",
        lines: [{ code: G.formwork.code, quantity: 400 }],
        note: "整车直发临港项目部，到场请提前 2 小时联系司机",
        state: "运输中",
        createdAt: "2024-10-25 14:00",
      },
    ],
    timeline: [
      { at: "2024-10-22 10:30", label: "买方提交订单", by: "买/租方" },
      {
        at: "2024-10-23 09:20",
        label: "服务商确认订单，货到付款",
        by: "服务商",
      },
      {
        at: "2024-10-25 14:00",
        label: "商家发货",
        by: "商家",
        note: "德邦物流 DP88120935",
      },
    ],
  },
  // 自营 · 先款后货 · 合同已签、对账已确认，等待买方付款后发货（商家端「待付款」样例）
  {
    kind: "sale",
    id: "SO2024102816",
    shop: "华东建设工程有限公司周转材料店",
    status: "unpaid",
    payTerm: "先款后货",
    reconcile: "已对账",
    statementAmount: 371600,
    goods: G.hBeam,
    quantity: 80,
    seller: DEMO.seller,
    buyer: P.cscec8,
    unitPrice: 4600,
    freight: 3600,
    address: ADDR.nanjing,
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "MM-2024-1028-16",
    contractSign: "线上",
    contractState: "已签署",
    createdAt: "2024-10-28 10:10",
    updatedAt: "2024-10-28 16:40",
    statements: [
      {
        no: "DZ2024102816-01",
        seq: 1,
        amount: 371600,
        cycle: "一次性",
        period: "全部数量一次性对账（发货前结清）",
        lines: [{ code: G.hBeam.code, quantity: 80 }],
        contact: "赵会计",
        phone: "138****2277",
        settleDue: "2024-10-31",
        note: "货款 ¥368,000 + 运费 ¥3,600，款到后 2 个工作日内发货",
        state: "已确认",
        createdAt: "2024-10-28 14:20",
        repliedAt: "2024-10-28 16:40",
        reply: "金额无误，财务走付款流程",
      },
    ],
    timeline: [
      { at: "2024-10-28 10:10", label: "买方提交订单", by: "买/租方" },
      { at: "2024-10-28 10:35", label: "商家确认订单，先款后货", by: "商家" },
      {
        at: "2024-10-28 11:20",
        label: "商家发起线上合同，双方签署完成",
        by: "商家",
        note: "MM-2024-1028-16 · 建筑材料买卖合同（标准版）",
      },
      { at: "2024-10-28 14:20", label: "商家发送对账单 ¥ 371,600（第 1 期）", by: "商家" },
      {
        at: "2024-10-28 16:40",
        label: "买方确认对账 ¥ 371,600，订单转待付款",
        by: "买/租方",
        note: "金额无误，财务走付款流程",
      },
    ],
  },
  {
    kind: "sale",
    id: "SO2024102812",
    lines: [
      { ...G.scaffold, quantity: 3000, unitPrice: 28 },
      { ...G.fence, quantity: 60, unitPrice: 330 },
    ],
    shop: "苏州分公司模板租赁店",
    status: "toShip",
    payTerm: "货到付款",
    goods: G.scaffold,
    quantity: 3000,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 28,
    freight: 900,
    address: ADDR.suzhou,
    shipCompany: "自有车队",
    logistics: "苏E·D6210",
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "MM-2024-1028-12",
    contractSign: "线上",
    contractState: "已签署",
    createdAt: "2024-10-28 09:40",
    updatedAt: "2024-10-30 16:20",
    shipments: [
      {
        no: "FH2024102812-01",
        seq: 1,
        mode: "物流配送",
        freightType: "按数量计费",
        freightAmount: 540,
        company: "自有车队",
        logisticsNo: "苏E·D6210",
        shippedAt: "2024-10-29",
        contact: "孙师傅",
        phone: "137 0000 9012",
        lines: [
          { code: G.scaffold.code, quantity: 1800 },
          { code: G.fence.code, quantity: 60 },
        ],
        note: "首批横杆 1800 根 + 围挡 60 片，围挡随车整批送达",
        state: "已签收",
        createdAt: "2024-10-29 07:40",
        receipt: {
          receiver: "刘材料员",
          phone: "139 0000 4410",
          receivedAt: "2024-10-30",
          intact: true,
          lines: [
            { code: G.scaffold.code, quantity: 1800 },
            { code: G.fence.code, quantity: 60 },
          ],
          note: "数量一致，余下横杆 1200 根待第 2 批发出",
        },
      },
    ],
    timeline: [
      { at: "2024-10-28 09:40", label: "买方提交订单", by: "买/租方" },
      { at: "2024-10-28 10:20", label: "商家确认订单，货到付款", by: "商家" },
      {
        at: "2024-10-28 11:05",
        label: "商家发起线上合同，双方签署完成",
        by: "商家",
        note: "MM-2024-1028-12 · 建筑材料买卖合同（标准版）",
      },
      {
        at: "2024-10-29 07:40",
        label: "商家第 1 批发货（部分发货，共 1,860）",
        by: "商家",
        note: "FH2024102812-01 · 自有车队 苏E·D6210 · 横杆 1,800 根、围挡 60 片",
      },
      {
        at: "2024-10-30 16:20",
        label: "买方签收第 1 批，实收横杆 1,800 根、围挡 60 片",
        by: "买/租方",
        note: "收货人 刘材料员 · 余下横杆 1,200 根待发",
      },
    ],
  },
  {
    kind: "sale",
    id: "SO2024102711",
    shop: "杭州分公司脚手架专营店",
    status: "toShip",
    payTerm: "货到付款",
    goods: G.support,
    quantity: 20,
    seller: P.dingli,
    buyer: DEMO.buyer,
    unitPrice: 4300,
    freight: 2400,
    address: ADDR.shanghai,
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "MM-2024-1027-11",
    contractSign: "线下",
    contractState: "待签署",
    createdAt: "2024-10-27 09:15",
    updatedAt: "2024-10-28 10:40",
    timeline: [
      { at: "2024-10-27 09:15", label: "买方提交订单", by: "买/租方" },
      { at: "2024-10-27 11:00", label: "商家确认订单，货到付款", by: "商家" },
      {
        at: "2024-10-28 10:40",
        label: "商家登记线下签署合同，上传盖章扫描件，待买方确认",
        by: "商家",
        note: "MM-2024-1027-11 · 建筑材料买卖合同（货到付款版） · 签署日期 2024-10-27 · MM-2024-1027-11-盖章扫描件.pdf",
      },
    ],
  },
  {
    kind: "sale",
    id: "SO2024102813",
    shop: "南京鼎立模块化建筑旗舰店",
    status: "negotiating",
    payTerm: "先款后货",
    goods: G.box,
    quantity: 12,
    seller: P.dingli,
    provider: DEMO.provider,
    providerShopId: "SPS20240315001",
    buyer: P.crec12,
    basePrice: 9200,
    unitPrice: 9800,
    bidPrice: 9400,
    freight: 3600,
    address: ADDR.hangzhou,
    payMethod: "线下支付",
    invoice: "待开票",
    createdAt: "2024-10-28 14:30",
    updatedAt: "2024-10-28 16:10",
    bargains: [
      {
        at: "2024-10-28 14:30",
        by: "买/租方",
        action: "出价",
        price: 9400,
        note: "项目部临建 12 个，希望按 ¥9,400/个 成交",
      },
    ],
    timeline: [
      {
        at: "2024-10-28 14:30",
        label: "买方提交订单并出价 ¥9,400/个",
        by: "买/租方",
      },
      {
        at: "2024-10-28 16:10",
        label: "服务商收到议价，待处理（商家底价 ¥9,200/个）",
        by: "服务商",
      },
    ],
  },
  {
    kind: "sale",
    id: "SO2024102614",
    shop: "华东建设工程有限公司周转材料店",
    status: "toShip",
    payTerm: "先款后货",
    reconcile: "已对账",
    goods: G.scaffold,
    quantity: 5000,
    seller: P.hengchang,
    provider: DEMO.provider,
    providerShopId: "SPS20240315001",
    buyer: P.scg4,
    basePrice: 24,
    unitPrice: 27,
    freight: 1500,
    address: ADDR.shanghai,
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "MM-2024-1026-14",
    contractSign: "线上",
    contractState: "已签署",
    createdAt: "2024-10-26 09:10",
    updatedAt: "2024-10-28 15:30",
    statements: [
      {
        no: "DZ2024102614-01",
        seq: 1,
        amount: 136500,
        cycle: "一次性",
        period: "全部数量一次性对账",
        lines: [{ code: G.scaffold.code, quantity: 5000 }],
        contact: "赵磊",
        phone: "139 1122 6614",
        settleDue: "2024-11-05",
        state: "已确认",
        createdAt: "2024-10-27 10:00",
        repliedAt: "2024-10-27 16:40",
      },
    ],
    payments: [
      {
        no: "PAY2024102614-01",
        amount: 136500,
        method: "线下支付",
        at: "2024-10-28 15:30",
        ref: "ICBC20241028006721",
        statementNo: "DZ2024102614-01",
        state: "已到账",
      },
    ],
    sellerSettle: {
      no: "JS2024102614-01",
      state: "待付款",
      goodsAmount: 120000,
      freight: 1500,
      serviceFee: 15000,
      payable: 121500,
      contact: "华东建设 · 结算部 王敏",
      phone: "138 1788 0614",
      settleDue: "2024-11-05",
      sellerNote: "按底价 ¥24/片 × 5,000 片，运费 ¥1,500 由服务商转付",
      createdAt: "2024-10-28 16:00",
      confirmedAt: "2024-10-28 17:30",
    },
    timeline: [
      { at: "2024-10-26 09:10", label: "买方提交订单", by: "买/租方" },
      { at: "2024-10-26 11:00", label: "服务商确认订单，先款后货", by: "服务商" },
      {
        at: "2024-10-27 10:00",
        label: "服务商发送对账单 ¥ 136,500（第 1 期）",
        by: "服务商",
      },
      { at: "2024-10-27 16:40", label: "买方确认对账", by: "买/租方" },
      {
        at: "2024-10-28 15:30",
        label: "买方线下支付付款 ¥ 136,500",
        by: "买/租方",
        note: "ICBC20241028006721",
      },
      {
        at: "2024-10-28 16:00",
        label: "商家向服务商发起结算单 ¥ 121,500",
        by: "商家",
        note: "JS2024102614-01 · 按底价结算 · 结算期限 2024-11-05",
      },
      {
        at: "2024-10-28 17:30",
        label: "服务商确认商家结算单，待支付货款",
        by: "服务商",
        note: "服务费 ¥ 15,000",
      },
    ],
  },
  {
    kind: "sale",
    id: "SO2024102415",
    shop: "浙江中欣机械设备店",
    status: "unpaid",
    payTerm: "货到付款",
    reconcile: "已对账",
    statementAmount: 464200,
    goods: G.support,
    quantity: 40,
    seller: P.zhongxin,
    provider: DEMO.provider,
    providerShopId: "SPS20240315001",
    buyer: P.cscec8,
    basePrice: 10800,
    unitPrice: 11500,
    freight: 4200,
    address: ADDR.nanjing,
    shipCompany: "安能物流",
    logistics: "AN20241026113",
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "MM-2024-1024-15",
    contractSign: "线下",
    contractState: "已签署",
    createdAt: "2024-10-24 10:00",
    updatedAt: "2024-10-29 10:15",
    shipments: [
      {
        no: "FH2024102415",
        seq: 1,
        mode: "物流配送",
        company: "安能物流",
        logisticsNo: "AN20241026113",
        shippedAt: "2024-10-26",
        lines: [{ code: G.support.code, quantity: 40 }],
        state: "已签收",
        createdAt: "2024-10-26 08:30",
      },
    ],
    statements: [
      {
        no: "DZ2024102415-01",
        seq: 1,
        amount: 464200,
        cycle: "一次性",
        period: "全部数量一次性对账",
        lines: [{ code: G.support.code, quantity: 40 }],
        contact: "赵磊",
        phone: "139 1122 6614",
        settleDue: "2024-11-12",
        note: "含运费 ¥4,200，到场验收无误",
        state: "已确认",
        createdAt: "2024-10-28 09:30",
        repliedAt: "2024-10-29 10:15",
        reply: "数量与到场验收单一致",
      },
    ],
    timeline: [
      { at: "2024-10-24 10:00", label: "买方提交订单", by: "买/租方" },
      { at: "2024-10-24 14:20", label: "服务商确认订单，货到付款", by: "服务商" },
      {
        at: "2024-10-26 08:30",
        label: "商家发货",
        by: "商家",
        note: "安能物流 AN20241026113",
      },
      { at: "2024-10-27 16:00", label: "买方确认收货", by: "买/租方" },
      {
        at: "2024-10-28 09:30",
        label: "服务商发送对账单 ¥ 464,200（第 1 期）",
        by: "服务商",
      },
      {
        at: "2024-10-29 10:15",
        label: "买方确认对账 ¥ 464,200，订单转待付款",
        by: "买/租方",
        note: "数量与到场验收单一致",
      },
    ],
  },
  // 服务商待发起对账：货到付款，买方已签收，尚未出具对账单
  {
    kind: "sale",
    id: "SO2024103002",
    shop: "杭州分公司脚手架专营店",
    status: "toReconcile",
    payTerm: "货到付款",
    reconcile: "待对账",
    goods: G.scaffold,
    quantity: 6000,
    seller: P.hengchang,
    provider: DEMO.provider,
    providerShopId: "SPS20240315001",
    buyer: P.scg4,
    basePrice: 21,
    feeMode: "serviceFee",
    serviceFeeRate: 8,
    unitPrice: 21,
    freight: 2800,
    address: ADDR.hangzhou,
    shipCompany: "德邦物流",
    logistics: "DB20241101026",
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "MM-2024-1030-02",
    contractSign: "线上",
    contractState: "已签署",
    createdAt: "2024-10-30 09:20",
    updatedAt: "2024-11-02 10:40",
    shipments: [
      {
        no: "FH2024103002",
        seq: 1,
        mode: "物流配送",
        company: "德邦物流",
        logisticsNo: "DB20241101026",
        shippedAt: "2024-11-01",
        lines: [{ code: G.scaffold.code, quantity: 6000 }],
        state: "已签收",
        createdAt: "2024-11-01 07:50",
      },
    ],
    timeline: [
      { at: "2024-10-30 09:20", label: "买方提交订单", by: "买/租方" },
      {
        at: "2024-10-30 11:00",
        label: "服务商确认订单，货到付款",
        by: "服务商",
        note: "按委托价原价上架成交 ¥21/根，服务费率 8%",
      },
      {
        at: "2024-10-30 15:30",
        label: "服务商发起线上合同，双方签署完成",
        by: "服务商",
        note: "MM-2024-1030-02",
      },
      {
        at: "2024-11-01 07:50",
        label: "商家发货",
        by: "商家",
        note: "德邦物流 DB20241101026",
      },
      {
        at: "2024-11-02 10:40",
        label: "买方确认收货，等待服务商发起对账",
        by: "买/租方",
        note: "到场清点 6,000 根，无破损",
      },
    ],
  },
  // 服务商待发起合同：议价已成交，先款后货，尚未签订合同
  {
    kind: "sale",
    id: "SO2024110108",
    shop: "南京鼎立模块化建筑旗舰店",
    status: "unpaid",
    payTerm: "先款后货",
    reconcile: "免对账",
    goods: G.box,
    quantity: 12,
    seller: P.dingli,
    provider: DEMO.provider,
    providerShopId: "SPS20240315001",
    buyer: P.crec12,
    basePrice: 16800,
    unitPrice: 17900,
    freight: 6000,
    address: ADDR.nanjing,
    payMethod: "线下支付",
    invoice: "待开票",
    createdAt: "2024-11-01 14:10",
    updatedAt: "2024-11-02 09:05",
    timeline: [
      { at: "2024-11-01 14:10", label: "买方提交订单并发起议价", by: "买/租方" },
      {
        at: "2024-11-01 16:40",
        label: "服务商还价 ¥17,900/个",
        by: "服务商",
        note: "商家底价 ¥16,800/个，运费 ¥6,000 由买方承担",
      },
      {
        at: "2024-11-02 09:05",
        label: "买方接受还价，议价成交，等待服务商发起合同",
        by: "买/租方",
      },
    ],
  },
  {
    kind: "sale",
    id: "SO2024101916",
    shop: "华东建设工程有限公司周转材料店",
    status: "unpaid",
    payTerm: "货到付款",
    reconcile: "已对账",
    goods: G.fence,
    quantity: 300,
    seller: P.hengchang,
    provider: DEMO.provider,
    providerShopId: "SPS20240315001",
    buyer: P.crec12,
    basePrice: 320,
    unitPrice: 360,
    freight: 1500,
    address: ADDR.hangzhou,
    shipCompany: "德邦物流",
    logistics: "DP88121916",
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "MM-2024-1019-16",
    contractSign: "线上",
    contractState: "已签署",
    statementAmount: 109500,
    createdAt: "2024-10-19 11:20",
    updatedAt: "2024-10-27 10:15",
    statements: [
      {
        no: "DZ2024101916-01",
        seq: 1,
        amount: 109500,
        cycle: "一次性",
        period: "全部数量一次性对账",
        lines: [{ code: G.fence.code, quantity: 300 }],
        contact: "赵磊",
        phone: "139 1122 6614",
        settleDue: "2024-11-10",
        state: "已确认",
        createdAt: "2024-10-26 09:00",
        repliedAt: "2024-10-27 10:15",
        reply: "买方已确认对账",
      },
    ],
    timeline: [
      { at: "2024-10-19 11:20", label: "买方提交订单", by: "买/租方" },
      { at: "2024-10-21 09:00", label: "商家发货", by: "商家", note: "德邦物流 DP88121916" },
      { at: "2024-10-24 15:30", label: "买方确认收货", by: "买/租方" },
      {
        at: "2024-10-26 09:00",
        label: "服务商发送对账单 ¥ 109,500（第 1 期）",
        by: "服务商",
      },
      { at: "2024-10-27 10:15", label: "买方确认对账，订单转待付款", by: "买/租方" },
    ],
  },
  {
    kind: "sale",
    id: "SO2024100117",
    shop: "南京鼎立模块化建筑旗舰店",
    status: "cancelled",
    payTerm: "先款后货",
    goods: G.box,
    quantity: 6,
    seller: P.dingli,
    provider: DEMO.provider,
    providerShopId: "SPS20240315001",
    buyer: P.scg4,
    basePrice: 9200,
    unitPrice: 9800,
    freight: 1800,
    address: ADDR.shanghai,
    payMethod: "线下支付",
    invoice: "不开票",
    createdAt: "2024-10-01 09:30",
    updatedAt: "2024-10-03 14:00",
    timeline: [
      { at: "2024-10-01 09:30", label: "买方提交订单", by: "买/租方" },
      { at: "2024-10-02 10:00", label: "服务商确认订单", by: "服务商" },
      {
        at: "2024-10-03 14:00",
        label: "买方取消订单",
        by: "买/租方",
        note: "项目临建方案调整，改为租赁",
      },
    ],
  },
  {
    kind: "sale",
    id: "SO2024102502",
    shop: "苏州分公司模板租赁店",
    status: "toShip",
    payTerm: "先款后货",
    reconcile: "已对账",
    goods: G.hBeam,
    quantity: 20,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 4100,
    freight: 0,
    address: "买方自提 · 上海市宝山区 月罗公路 仓库",
    payMethod: "在线支付",
    invoice: "待开票",
    contractNo: "MM-2024-1025-02",
    createdAt: "2024-10-25 16:10",
    updatedAt: "2024-10-25 16:15",
    payments: [
      {
        no: "PAY2024102502",
        amount: 82000,
        method: "在线支付",
        at: "2024-10-25 16:15",
        ref: "2024102516150823457",
        state: "已到账",
      },
    ],
    timeline: [
      { at: "2024-10-25 16:10", label: "买方提交订单", by: "买/租方" },
      { at: "2024-10-25 16:15", label: "在线支付成功", by: "买/租方" },
    ],
  },
  {
    kind: "sale",
    id: "SO2024092003",
    shop: "华东建设工程有限公司周转材料店",
    status: "done",
    payTerm: "货到付款",
    reconcile: "已对账",
    goods: G.fence,
    quantity: 200,
    seller: DEMO.seller,
    provider: DEMO.provider,
    providerShopId: "SPS20240315001",
    buyer: P.cscec8,
    basePrice: 320,
    unitPrice: 365,
    freight: 1200,
    address: ADDR.nanjing,
    shipCompany: "安能物流",
    logistics: "AN20240921887",
    payMethod: "线下支付",
    invoice: "已开票",
    invoiceNo: "FP2024092003",
    contractNo: "MM-2024-0920-06",
    createdAt: "2024-09-20 09:00",
    updatedAt: "2024-09-26 11:30",
    payments: [
      {
        no: "PAY2024092501",
        amount: 74200,
        method: "线下支付",
        at: "2024-09-25 14:20",
        ref: "CMB20240925001873",
        statementNo: "DZ2024092003-01",
        state: "已到账",
      },
    ],
    sellerSettle: {
      no: "JS2024092003-01",
      state: "待服务商确认",
      goodsAmount: 64000,
      freight: 1200,
      serviceFee: 9000,
      payable: 65200,
      contact: "华东建设 · 结算部 王敏",
      phone: "138 1788 0614",
      settleDue: "2024-10-10",
      sellerNote: "围挡 200 片按底价 ¥320/片 结算，运费 ¥1,200 实报实销",
      createdAt: "2024-09-27 09:30",
    },
    timeline: [
      { at: "2024-09-20 09:00", label: "买方提交订单", by: "买/租方" },
      {
        at: "2024-09-21 10:00",
        label: "服务商确认订单，货到付款",
        by: "服务商",
      },
      { at: "2024-09-21 15:30", label: "商家发货", by: "商家" },
      { at: "2024-09-24 10:00", label: "买方确认收货", by: "买/租方" },
      { at: "2024-09-25 14:20", label: "买方线下支付付款", by: "买/租方" },
      { at: "2024-09-26 11:30", label: "商家开具发票", by: "商家" },
      {
        at: "2024-09-27 09:30",
        label: "商家向服务商发起结算单 ¥ 65,200，待服务商确认",
        by: "商家",
        note: "JS2024092003-01 · 结算期限 2024-10-10",
      },
    ],
  },
  {
    kind: "sale",
    id: "SO2024091518",
    shop: "浙江中欣机械设备店",
    status: "done",
    payTerm: "先款后货",
    reconcile: "已对账",
    goods: G.formwork,
    quantity: 600,
    seller: P.zhongxin,
    provider: DEMO.provider,
    providerShopId: "SPS20240315001",
    buyer: P.scg4,
    basePrice: 118,
    unitPrice: 128,
    freight: 2600,
    address: ADDR.shanghai,
    shipCompany: "德邦物流",
    logistics: "DP88091518",
    payMethod: "线下支付",
    invoice: "已开票",
    invoiceNo: "FP2024091518",
    contractNo: "MM-2024-0915-18",
    contractSign: "线上",
    contractState: "已签署",
    createdAt: "2024-09-15 09:30",
    updatedAt: "2024-09-30 10:20",
    statements: [
      {
        no: "DZ2024091518-01",
        seq: 1,
        amount: 79400,
        cycle: "一次性",
        period: "全部数量一次性对账",
        lines: [{ code: G.formwork.code, quantity: 600 }],
        contact: "赵磊",
        phone: "139 1122 6614",
        settleDue: "2024-09-25",
        state: "已确认",
        createdAt: "2024-09-16 10:00",
        repliedAt: "2024-09-16 15:20",
      },
    ],
    payments: [
      {
        no: "PAY2024091518-01",
        amount: 79400,
        method: "线下支付",
        at: "2024-09-17 11:10",
        ref: "SPDB20240917002231",
        statementNo: "DZ2024091518-01",
        state: "已到账",
      },
    ],
    sellerSettle: {
      no: "JS2024091518-01",
      state: "已结算",
      goodsAmount: 70800,
      freight: 2600,
      serviceFee: 6000,
      payable: 73400,
      contact: "中欣机械 · 财务 陈丽",
      phone: "137 5566 1518",
      settleDue: "2024-10-05",
      sellerNote: "模板 600 张按底价 ¥118/张 结算",
      createdAt: "2024-09-26 09:00",
      confirmedAt: "2024-09-26 14:00",
      settledAt: "2024-09-30 10:20",
      method: "线下支付",
      ref: "CMB20240930004419",
    },
    timeline: [
      { at: "2024-09-15 09:30", label: "买方提交订单", by: "买/租方" },
      { at: "2024-09-16 10:00", label: "服务商发送对账单 ¥ 79,400（第 1 期）", by: "服务商" },
      { at: "2024-09-16 15:20", label: "买方确认对账", by: "买/租方" },
      { at: "2024-09-17 11:10", label: "买方线下支付付款 ¥ 79,400", by: "买/租方" },
      { at: "2024-09-18 08:40", label: "商家发货", by: "商家", note: "德邦物流 DP88091518" },
      { at: "2024-09-24 16:30", label: "买方确认收货", by: "买/租方" },
      {
        at: "2024-09-26 09:00",
        label: "商家向服务商发起结算单 ¥ 73,400",
        by: "商家",
        note: "JS2024091518-01 · 结算期限 2024-10-05",
      },
      {
        at: "2024-09-26 14:00",
        label: "服务商确认商家结算单",
        by: "服务商",
        note: "服务费 ¥ 6,000",
      },
      {
        at: "2024-09-30 10:20",
        label: "服务商支付商家货款 ¥ 73,400",
        by: "服务商",
        note: "CMB20240930004419",
      },
    ],
  },
  {
    kind: "sale",
    id: "SO2024102704",
    shop: "杭州分公司脚手架专营店",
    status: "unpaid",
    payTerm: "先款后货",
    reconcile: "免对账",
    goods: G.box,
    quantity: 4,
    seller: P.dingli,
    buyer: DEMO.buyer,
    unitPrice: 15800,
    freight: 3200,
    address: ADDR.shanghai,
    payMethod: "线下支付",
    invoice: "待开票",
    createdAt: "2024-10-27 11:20",
    updatedAt: "2024-10-27 11:20",
    timeline: [
      { at: "2024-10-27 11:20", label: "买方提交订单，待付款", by: "买/租方" },
    ],
  },
  {
    kind: "sale",
    id: "SO2024101505",
    shop: "华东建设工程有限公司周转材料店",
    status: "done",
    payTerm: "货到付款",
    reconcile: "已对账",
    goods: G.support,
    quantity: 15,
    seller: DEMO.seller,
    buyer: P.crec12,
    unitPrice: 4300,
    freight: 0,
    address: ADDR.suzhou,
    pickupNo: "TH20241016001",
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "MM-2024-1015-01",
    createdAt: "2024-10-15 10:00",
    updatedAt: "2024-10-19 09:30",
    timeline: [
      {
        at: "2024-10-15 10:00",
        label: "买方提交订单（线下支付）",
        by: "买/租方",
      },
      { at: "2024-10-16 08:30", label: "商家发货", by: "商家" },
      { at: "2024-10-19 09:30", label: "买方确认收货", by: "买/租方" },
    ],
  },
  // 商家自营 · 售后中：买方签收后申请全部退货，待商家受理（商家受理 → 买方寄回 → 商家验收退款）
  {
    kind: "sale",
    id: "SO2024101509",
    shop: "华东建设工程有限公司周转材料店",
    status: "afterSale",
    payTerm: "先款后货",
    reconcile: "已对账",
    statementAmount: 60400,
    goods: G.formwork,
    quantity: 300,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 196,
    freight: 1600,
    address: ADDR.shanghai,
    shipCompany: "自有车队",
    logistics: "沪B·M2283",
    payMethod: "在线支付",
    invoice: "待开票",
    contractNo: "MM-2024-1015-02",
    contractSign: "线上",
    contractState: "已签署",
    payments: [
      {
        no: "PAY2024101509-01",
        amount: 60400,
        method: "在线支付",
        state: "已到账",
        at: "2024-10-16 10:20",
        ref: "ALI20241016102011",
      },
    ],
    shipments: [
      {
        no: "FH2024101509-01",
        seq: 1,
        mode: "物流配送",
        company: "自有车队",
        logisticsNo: "沪B·M2283",
        shippedAt: "2024-10-17",
        contact: "孙师傅",
        phone: "137 0000 9012",
        lines: [{ code: G.formwork.code, quantity: 300 }],
        state: "已签收",
        createdAt: "2024-10-17 08:00",
        receipt: {
          receiver: "刘材料员",
          phone: "139 0000 4410",
          receivedAt: "2024-10-18",
          intact: true,
          lines: [{ code: G.formwork.code, quantity: 300 }],
          note: "数量清点一致，外观完好",
        },
      },
    ],
    afterSale: {
      no: "TH2024101509-01",
      state: "待受理",
      reason:
        "进场后按图纸复核，1830×915 规格与实际模板支设方案不匹配，无法使用，申请全部退货退款。",
      quantity: 300,
      lines: [{ code: G.formwork.code, quantity: 300, unitPrice: 196 }],
      amount: 60400,
      appliedAt: "2024-10-27 10:30",
    },
    createdAt: "2024-10-15 09:20",
    updatedAt: "2024-10-27 10:30",
    timeline: [
      { at: "2024-10-15 09:20", label: "买方提交订单", by: "买/租方" },
      {
        at: "2024-10-15 14:00",
        label: "商家发起线上合同，双方签署完成",
        by: "商家",
        note: "MM-2024-1015-02",
      },
      {
        at: "2024-10-16 10:20",
        label: "买方在线支付货款 ¥60,400",
        by: "买/租方",
        note: "PAY2024101509-01 · ALI20241016102011",
      },
      {
        at: "2024-10-17 08:00",
        label: "商家发货",
        by: "商家",
        note: "FH2024101509-01 · 自有车队 沪B·M2283 · 平模 300 块",
      },
      {
        at: "2024-10-18 11:00",
        label: "买方确认收货，实收 300 块，货物完好",
        by: "买/租方",
        note: "收货人 刘材料员",
      },
      {
        at: "2024-10-27 10:30",
        label: "买方申请全部退货，待商家受理",
        by: "买/租方",
        note: "TH2024101509-01 · 300 块 · 应退货款 ¥60,400",
      },
    ],
  },
  {
    kind: "sale",
    id: "SO2024100806",
    shop: "苏州分公司模板租赁店",
    status: "afterSale",
    payTerm: "先款后货",
    reconcile: "已对账",
    goods: G.scaffold,
    quantity: 12000,
    seller: DEMO.seller,
    provider: DEMO.provider,
    providerShopId: "SPS20240315001",
    buyer: P.scg4,
    basePrice: 6.8,
    unitPrice: 7.5,
    freight: 2600,
    address: ADDR.hangzhou,
    shipCompany: "跨越速运",
    logistics: "KY1008223",
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "MM-2024-1008-03",
    afterSale: {
      no: "TH2024100806-01",
      state: "待受理",
      reason:
        "到货后抽检发现横杆焊缝开裂，不符合 Q355 验收标准，申请全部退货退款。",
      quantity: 12000,
      lines: [{ code: G.scaffold.code, quantity: 12000, unitPrice: 7.5 }],
      amount: 92600,
      appliedAt: "2024-10-26 15:00",
    },
    createdAt: "2024-10-08 09:30",
    updatedAt: "2024-10-26 15:00",
    timeline: [
      { at: "2024-10-08 09:30", label: "买方提交订单", by: "买/租方" },
      { at: "2024-10-09 10:00", label: "商家确认订单，货到付款", by: "商家" },
      { at: "2024-10-10 14:00", label: "商家发货", by: "商家" },
      { at: "2024-10-14 09:00", label: "买方确认收货", by: "买/租方" },
      {
        at: "2024-10-26 15:00",
        label: "买方申请全部退货，待服务商受理",
        by: "买/租方",
        note: "TH2024100806-01 · 12,000 根 · 应退货款 ¥92,600",
      },
    ],
  },
  {
    kind: "sale",
    id: "SO2024102807",
    lines: [
      { ...G.formwork, quantity: 600, unitPrice: 186 },
      { ...G.support, quantity: 45, unitPrice: 11500 },
      { ...G.scaffold, quantity: 3000, unitPrice: 24 },
    ],
    statements: [
      {
        no: "DZ2024102807-01",
        seq: 1,
        amount: 176200,
        cycle: "按月",
        period: "2024-08 月度对账",
        periodStart: "2024-08-01",
        periodEnd: "2024-08-31",
        lines: [
          { code: G.formwork.code, quantity: 200 },
          { code: G.support.code, quantity: 10 },
          { code: G.scaffold.code, quantity: 1000 },
        ],
        contact: "王敏",
        phone: "138 0011 2233",
        settleDue: "2024-09-17",
        note: "8 月到货部分，按合同单价结算",
        state: "已确认",
        createdAt: "2024-09-02 10:00",
        repliedAt: "2024-09-03 09:40",
        reply: "买方已确认对账",
      },
    ],
    shop: "华东建设工程有限公司周转材料店",
    status: "toReconcile",
    payTerm: "先款后货",
    reconcile: "待对账",
    goods: G.formwork,
    quantity: 600,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 186,
    freight: 600,
    address: ADDR.shanghai,
    payMethod: "在线支付",
    invoice: "待开票",
    createdAt: "2024-08-05 08:30",
    updatedAt: "2024-09-03 09:40",
    statementAmount: 176200,
    timeline: [
      {
        at: "2024-08-05 08:30",
        label: "买方提交订单，按月分期对账",
        by: "买/租方",
      },
      {
        at: "2024-09-02 10:00",
        label: "商家发送对账单 ¥176,200.00（第 1 期）",
        by: "商家",
        note: "8 月到货部分，按合同单价结算",
      },
      {
        at: "2024-09-03 09:40",
        label: "买/租方确认对账 ¥176,200.00",
        by: "买/租方",
      },
    ],
  },
  {
    kind: "sale",
    id: "SO2024102311",
    lines: [
      { ...G.hoist, quantity: 2, unitPrice: 286000 },
      { ...G.support, quantity: 36, unitPrice: 11500 },
      { ...G.fence, quantity: 260, unitPrice: 330 },
    ],
    shop: "上海临港重型设备专营店",
    status: "toReconcile",
    payTerm: "先款后货",
    reconcile: "待对账",
    goods: G.hoist,
    quantity: 2,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 286000,
    freight: 6800,
    address: ADDR.shanghai,
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "HT-2024-1023-11",
    createdAt: "2024-10-23 10:30",
    updatedAt: "2024-10-27 17:45",
    timeline: [
      { at: "2024-10-23 10:30", label: "买方提交订单，约定设备到场验收后一次性对账", by: "买/租方" },
      { at: "2024-10-25 09:00", label: "商家确认订单，安排设备发运", by: "商家" },
      { at: "2024-10-27 17:45", label: "设备到场验收完成，等待商家发起对账", by: "买/租方" },
    ],
  },
  {
    kind: "sale",
    id: "SO2024041509",
    lines: [
      { ...G.hBeam, quantity: 320, unitPrice: 4680 },
      { ...G.box, quantity: 24, unitPrice: 9800 },
    ],
    statements: [
      {
        no: "DZ2024041509-01",
        seq: 1,
        amount: 594600,
        cycle: "按季度",
        period: "2024 年第 2 季度对账",
        periodStart: "2024-04-01",
        periodEnd: "2024-06-30",
        lines: [
          { code: G.hBeam.code, quantity: 110 },
          { code: G.box.code, quantity: 8 },
        ],
        contact: "王敏",
        phone: "138 0011 2233",
        settleDue: "2024-07-18",
        note: "二季度到货部分，含首批运费",
        state: "已确认",
        createdAt: "2024-07-03 09:20",
        repliedAt: "2024-07-04 15:10",
        reply: "买方已确认对账",
      },
    ],
    shop: "华东建设工程有限公司周转材料店",
    status: "toReconcile",
    payTerm: "先款后货",
    reconcile: "待对账",
    goods: G.hBeam,
    quantity: 320,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 4680,
    freight: 1400,
    address: ADDR.nanjing,
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "HT-2024-0415-09",
    createdAt: "2024-04-15 09:00",
    updatedAt: "2024-07-04 15:10",
    statementAmount: 594600,
    timeline: [
      {
        at: "2024-04-15 09:00",
        label: "买方提交订单，按季度分期对账",
        by: "买/租方",
      },
      {
        at: "2024-07-03 09:20",
        label: "商家发送对账单 ¥594,600.00（第 1 期 · 2024 Q2）",
        by: "商家",
        note: "二季度到货部分，含首批运费",
      },
      {
        at: "2024-07-04 15:10",
        label: "买/租方确认对账 ¥594,600.00",
        by: "买/租方",
      },
    ],
  },
  {
    kind: "sale",
    id: "SO2024070110",
    lines: [
      { ...G.scaffold, quantity: 8000, unitPrice: 24 },
      { ...G.fence, quantity: 400, unitPrice: 330 },
      { ...G.formwork, quantity: 900, unitPrice: 186 },
    ],
    statements: [
      {
        no: "DZ2024070110-01",
        seq: 1,
        amount: 158900,
        cycle: "自定义",
        period: "2024-07-01 ~ 2024-08-15",
        periodStart: "2024-07-01",
        periodEnd: "2024-08-15",
        lines: [
          { code: G.scaffold.code, quantity: 3000 },
          { code: G.fence.code, quantity: 120 },
          { code: G.formwork.code, quantity: 250 },
        ],
        contact: "王敏",
        phone: "138 0011 2233",
        settleDue: "2024-08-31",
        note: "一期主体施工到货，按进场签收单对账",
        state: "已确认",
        createdAt: "2024-08-16 09:00",
        repliedAt: "2024-08-17 10:20",
        reply: "买方已确认对账",
      },
    ],
    shop: "杭州分公司脚手架专营店",
    status: "toReconcile",
    payTerm: "先款后货",
    reconcile: "待对账",
    goods: G.scaffold,
    quantity: 8000,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 24,
    freight: 800,
    address: ADDR.hangzhou,
    payMethod: "在线支付",
    invoice: "待开票",
    createdAt: "2024-07-01 08:40",
    updatedAt: "2024-08-17 10:20",
    statementAmount: 158900,
    timeline: [
      {
        at: "2024-07-01 08:40",
        label: "买方提交订单，按施工节点自定义对账",
        by: "买/租方",
      },
      {
        at: "2024-08-16 09:00",
        label: "商家发送对账单 ¥158,900.00（第 1 期 · 07-01 ~ 08-15）",
        by: "商家",
        note: "一期主体施工到货，按进场签收单对账",
      },
      {
        at: "2024-08-17 10:20",
        label: "买/租方确认对账 ¥158,900.00",
        by: "买/租方",
      },
    ],
  },
  {
    kind: "sale",
    id: "SO2024093008",
    shop: "杭州分公司脚手架专营店",
    status: "cancelled",
    payTerm: "先款后货",
    goods: G.fence,
    quantity: 80,
    seller: DEMO.seller,
    buyer: DEMO.buyer,
    unitPrice: 330,
    freight: 500,
    address: ADDR.shanghai,
    payMethod: "线下支付",
    invoice: "不开票",
    createdAt: "2024-09-30 10:00",
    updatedAt: "2024-10-02 09:00",
    timeline: [
      { at: "2024-09-30 10:00", label: "买方提交订单", by: "买/租方" },
      {
        at: "2024-10-02 09:00",
        label: "买方取消订单",
        by: "买/租方",
        note: "改为租赁",
      },
    ],
  },
  // 服务商代理 · 先款后货 · 线上买卖合同已发起，待买方电子签署
  {
    kind: "sale",
    id: "SO2024110104",
    shop: "华东建设工程有限公司周转材料店",
    status: "toReconcile",
    payTerm: "先款后货",
    goods: G.support,
    quantity: 40,
    seller: P.dingli,
    provider: DEMO.provider,
    providerShopId: "SPS20240315001",
    buyer: DEMO.buyer,
    basePrice: 4400,
    unitPrice: 4580,
    freight: 3600,
    address: ADDR.shanghai,
    payMethod: "线下支付",
    invoice: "待开票",
    contractNo: "MM-2024-1101-04",
    contractSign: "线上",
    contractState: "待签署",
    createdAt: "2024-11-01 10:00",
    updatedAt: "2024-11-01 16:20",
    timeline: [
      { at: "2024-11-01 10:00", label: "买方提交订单", by: "买/租方" },
      {
        at: "2024-11-01 13:30",
        label: "服务商确认代理订单，先款后货",
        by: "服务商",
        note: "单价 ¥4,580/吨，含税 13%",
      },
      {
        at: "2024-11-01 16:20",
        label: "服务商发起线上合同，待 王经理 电子签署",
        by: "服务商",
        note: "MM-2024-1101-04 · 周转材料购销合同（预付）",
      },
    ],
  },
  ...buildMultiSaleOrders(),
];
