import type {
  OrderLine,
  Payment,
  RentOrder,
  RentShipment,
  RentStatus,
  SaleOrder,
  SaleStatus,
  Shipment,
  Statement,
  TimelineItem,
} from "@/lib/orders-data";

/**
 * 多商品多规格样例订单：销售 / 租赁每个状态各一条，
 * 每单 3 个商品、每个商品 3 个规格（共 9 行明细），用于验证列表、详情与各单据的多行展示。
 */

const SELLER = "演示商户（上海）有限公司";
const SHOP = "演示商户周转材料旗舰店";
const BUYER = "演示集团股份有限公司";
const ADDRESS = "江苏省南京市江北新区 浦珠北路 商业综合体工地";
const CONTACT = { contact: "赵会计", phone: "138****2277" };

type Spec = {
  code: string;
  spec: string;
  price: number;
  rent: number;
  deposit: number;
  qty: number;
  marketPrice: number;
  marketRent: number;
};

const CATALOG: { name: string; unit: string; listingNo: string; specs: Spec[] }[] = [
  {
    name: "钢支撑",
    unit: "吨",
    listingNo: "S240115001",
    specs: [
      { code: "G2024010001-A", spec: "Q235B / 6m 标准节", price: 4600, rent: 11.8, deposit: 2000, qty: 30, marketPrice: 4650, marketRent: 12 },
      { code: "G2024010001-B", spec: "Q235B / 4m 标准节", price: 4580, rent: 11.5, deposit: 2000, qty: 20, marketPrice: 4620, marketRent: 11.8 },
      { code: "G2024010001-C", spec: "Q235B / 2m 调节节", price: 4650, rent: 12, deposit: 2000, qty: 10, marketPrice: 4700, marketRent: 12.2 },
    ],
  },
  {
    name: "盘扣式脚手架",
    unit: "根",
    listingNo: "S240412002",
    specs: [
      { code: "G2024040003-A", spec: "立杆 Q355 / 2m", price: 25, rent: 0.03, deposit: 20, qty: 1200, marketPrice: 26, marketRent: 0.032 },
      { code: "G2024040003-B", spec: "横杆 Q355 / 1.2m", price: 18, rent: 0.02, deposit: 15, qty: 2400, marketPrice: 19, marketRent: 0.022 },
      { code: "G2024040003-C", spec: "斜杆 Q355 / 1.2m", price: 16, rent: 0.02, deposit: 12, qty: 800, marketPrice: 17, marketRent: 0.021 },
    ],
  },
  {
    name: "组合式钢模板",
    unit: "块",
    listingNo: "S240812006",
    specs: [
      { code: "G2024080105-A", spec: "平模 300×1500 / 5mm", price: 180, rent: 0.4, deposit: 150, qty: 400, marketPrice: 185, marketRent: 0.42 },
      { code: "G2024080105-B", spec: "平模 600×1500 / 5mm", price: 260, rent: 0.5, deposit: 220, qty: 300, marketPrice: 268, marketRent: 0.52 },
      { code: "G2024080105-C", spec: "阴角模 150×150 / 5mm", price: 120, rent: 0.3, deposit: 100, qty: 200, marketPrice: 125, marketRent: 0.31 },
    ],
  },
];

function buildLines(kind: "sale" | "rent"): OrderLine[] {
  return CATALOG.flatMap((g) =>
    g.specs.map((s) => ({
      code: s.code,
      name: g.name,
      spec: s.spec,
      unit: g.unit,
      listingNo: g.listingNo,
      taxRate: "13%",
      marketPrice: s.marketPrice,
      marketRent: s.marketRent,
      quantity: s.qty,
      unitPrice: kind === "sale" ? s.price : s.rent,
      ...(kind === "rent" ? { deposit: s.deposit } : {}),
    })),
  );
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const sumLines = (lines: OrderLine[], f: (l: OrderLine) => number) => round2(lines.reduce((s, l) => s + f(l), 0));
const fmt = (n: number) => `¥${n.toLocaleString("zh-CN", { maximumFractionDigits: 2 })}`;
const allQty = (lines: OrderLine[]) => lines.map((l) => ({ code: l.code, quantity: l.quantity }));

/* ---------- 销售 ---------- */

const SALE_LINES = buildLines("sale");
const SALE_GOODS = sumLines(SALE_LINES, (l) => l.quantity * l.unitPrice);
const SALE_FREIGHT = 6800;

type SaleSpec = {
  id: string;
  status: SaleStatus;
  payTerm: SaleOrder["payTerm"];
  createdAt: string;
  build: (base: SaleOrder) => Partial<SaleOrder>;
};

function saleStatement(id: string, createdAt: string, confirmed: boolean): Statement {
  return {
    no: `DZ${id.slice(2)}-01`,
    seq: 1,
    amount: SALE_GOODS,
    cycle: "一次性",
    period: "全部数量一次对账",
    lines: allQty(SALE_LINES),
    ...CONTACT,
    settleDue: "2024-11-20",
    note: `货款 ${fmt(SALE_GOODS)}（运费另计，不纳入对账）`,
    state: confirmed ? "已确认" : "待确认",
    createdAt,
    ...(confirmed ? { repliedAt: createdAt.replace(/\d{2}:\d{2}$/, "16:30") } : {}),
  };
}

function salePayment(id: string, at: string): Payment {
  return {
    no: `PAY${id.slice(2)}-01`,
    amount: SALE_GOODS,
    method: "线下支付",
    at,
    ref: `ICBC${at.slice(0, 10).replaceAll("-", "")}006611`,
    statementNo: `DZ${id.slice(2)}-01`,
    state: "已到账",
  };
}

function saleShipments(id: string, shippedAt: string, received: boolean): Shipment[] {
  const no = `FH${id.slice(2)}-01`;
  return [
    {
      no,
      seq: 1,
      mode: "物流配送",
      freightType: "按数量计费",
      freightAmount: SALE_FREIGHT,
      company: "安能物流",
      logisticsNo: `AN${id.slice(2)}5566`,
      shippedAt,
      contact: "王师傅",
      phone: "139****6610",
      lines: allQty(SALE_LINES),
      note: "9 个规格一次整车发出",
      state: received ? "已签收" : "运输中",
      createdAt: shippedAt,
      ...(received
        ? {
            receipt: {
              receiver: "李工",
              phone: "150****3321",
              receivedAt: shippedAt.replace(/^(\d{4}-\d{2}-)(\d{2})/, (_, p, d) => `${p}${String(Number(d) + 2).padStart(2, "0")}`),
              intact: true,
              lines: allQty(SALE_LINES),
            },
          }
        : {}),
    },
  ];
}

const saleTimeline = (items: [string, string, TimelineItem["by"], string?][]): TimelineItem[] =>
  items.map(([at, label, by, note]) => ({ at, label, by, ...(note ? { note } : {}) }));

const SALE_SPECS: SaleSpec[] = [
  {
    id: "SO2024110501",
    status: "negotiating",
    payTerm: "先款后货",
    createdAt: "2024-11-05 09:20",
    build: () => ({
      bargains: [
        { at: "2024-11-05 09:25", by: "买/租方", action: "出价", price: 4500, code: "G2024010001-A", target: "单价", note: "6m 标准节用量大，希望按 4,500 成交" },
        { at: "2024-11-05 10:10", by: "商家", action: "还价", price: 4560, code: "G2024010001-A", target: "单价" },
      ],
      timeline: saleTimeline([
        ["2024-11-05 09:20", "买/租方提交订单（3 个商品 / 9 个规格）", "买/租方"],
        ["2024-11-05 09:25", "买/租方对「钢支撑 · 6m 标准节」发起议价", "买/租方"],
        ["2024-11-05 10:10", "商家还价 ¥4,560", "商家"],
      ]),
    }),
  },
  {
    id: "SO2024110502",
    status: "toReconcile",
    payTerm: "先款后货",
    createdAt: "2024-11-04 10:00",
    build: () => ({
      reconcile: "待对账",
      contractNo: "HT-2024-1104-07",
      contractSign: "线上",
      contractState: "已签署",
      timeline: saleTimeline([
        ["2024-11-04 10:00", "买/租方提交订单（3 个商品 / 9 个规格）", "买/租方"],
        ["2024-11-04 11:20", "商家发起线上合同，双方签署完成", "商家", "HT-2024-1104-07"],
      ]),
    }),
  },
  {
    id: "SO2024110503",
    status: "unpaid",
    payTerm: "先款后货",
    createdAt: "2024-11-03 09:00",
    build: (b) => ({
      reconcile: "已对账",
      contractNo: "HT-2024-1103-05",
      contractSign: "线上",
      contractState: "已签署",
      statementAmount: SALE_GOODS,
      statements: [saleStatement(b.id, "2024-11-03 14:00", true)],
      timeline: saleTimeline([
        ["2024-11-03 09:00", "买/租方提交订单（3 个商品 / 9 个规格）", "买/租方"],
        ["2024-11-03 10:30", "商家发起线上合同，双方签署完成", "商家"],
        ["2024-11-03 14:00", `商家发送对账单 ${fmt(SALE_GOODS)}`, "商家"],
        ["2024-11-03 16:30", "买/租方确认对账，待付款", "买/租方"],
      ]),
    }),
  },
  {
    id: "SO2024110504",
    status: "toShip",
    payTerm: "先款后货",
    createdAt: "2024-11-01 09:00",
    build: (b) => ({
      reconcile: "已对账",
      contractNo: "HT-2024-1101-03",
      contractSign: "线上",
      contractState: "已签署",
      statementAmount: SALE_GOODS,
      statements: [saleStatement(b.id, "2024-11-01 14:00", true)],
      payments: [salePayment(b.id, "2024-11-02 10:20")],
      timeline: saleTimeline([
        ["2024-11-01 09:00", "买/租方提交订单（3 个商品 / 9 个规格）", "买/租方"],
        ["2024-11-01 14:00", `商家发送对账单 ${fmt(SALE_GOODS)}`, "商家"],
        ["2024-11-01 16:30", "买/租方确认对账", "买/租方"],
        ["2024-11-02 10:20", `买/租方线下支付全款 ${fmt(SALE_GOODS)}`, "买/租方"],
        ["2024-11-02 11:00", "商家确认收款，待发货", "商家"],
      ]),
    }),
  },
  {
    id: "SO2024110505",
    status: "shipped",
    payTerm: "货到付款",
    createdAt: "2024-10-30 09:00",
    build: (b) => ({
      contractNo: "HT-2024-1030-02",
      contractSign: "线上",
      contractState: "已签署",
      shipCompany: "安能物流",
      logistics: `AN${b.id.slice(2)}5566`,
      shipments: saleShipments(b.id, "2024-11-02 08:30", false),
      timeline: saleTimeline([
        ["2024-10-30 09:00", "买/租方提交订单（3 个商品 / 9 个规格）", "买/租方"],
        ["2024-10-30 11:00", "商家发起线上合同，双方签署完成", "商家"],
        ["2024-11-02 08:30", "商家发货（第 1 批，9 个规格）", "商家", "安能物流，运费 ¥6,800"],
      ]),
    }),
  },
  {
    id: "SO2024110506",
    status: "done",
    payTerm: "货到付款",
    createdAt: "2024-10-12 09:00",
    build: (b) => ({
      reconcile: "已对账",
      contractNo: "HT-2024-1012-01",
      contractSign: "线上",
      contractState: "已签署",
      shipCompany: "安能物流",
      logistics: `AN${b.id.slice(2)}5566`,
      shipments: saleShipments(b.id, "2024-10-15 08:30", true),
      statementAmount: SALE_GOODS,
      statements: [saleStatement(b.id, "2024-10-18 10:00", true)],
      payments: [salePayment(b.id, "2024-10-22 15:40")],
      invoice: "已开票",
      invoiceNo: "03100024100000221177",
      timeline: saleTimeline([
        ["2024-10-12 09:00", "买/租方提交订单（3 个商品 / 9 个规格）", "买/租方"],
        ["2024-10-15 08:30", "商家发货（第 1 批，9 个规格）", "商家"],
        ["2024-10-17 10:00", "买/租方签收，货物完好", "买/租方"],
        ["2024-10-18 10:00", `商家发送对账单 ${fmt(SALE_GOODS)}`, "商家"],
        ["2024-10-22 15:40", "买/租方线下支付全款", "买/租方"],
        ["2024-10-23 09:10", "商家确认收款，订单完成", "商家"],
      ]),
    }),
  },
  {
    id: "SO2024110507",
    status: "afterSale",
    payTerm: "先款后货",
    createdAt: "2024-10-08 09:00",
    build: (b) => ({
      reconcile: "已对账",
      contractNo: "HT-2024-1008-04",
      contractSign: "线上",
      contractState: "已签署",
      shipCompany: "安能物流",
      logistics: `AN${b.id.slice(2)}5566`,
      statementAmount: SALE_GOODS,
      statements: [saleStatement(b.id, "2024-10-08 14:00", true)],
      payments: [salePayment(b.id, "2024-10-09 10:20")],
      shipments: saleShipments(b.id, "2024-10-11 08:30", true),
      afterSale: {
        no: `SH${b.id.slice(2)}-01`,
        state: "处理中",
        reason: "组合式钢模板 阴角模 150×150 到货后发现 40 块面板变形，申请退货",
        quantity: 40,
        lines: [{ code: "G2024080105-C", quantity: 40, unitPrice: 120 }],
        amount: 4800,
        appliedAt: "2024-10-20 11:00",
        handler: "售后 · 周工",
        note: "已同意退货，待买方寄回后退款",
      },
      timeline: saleTimeline([
        ["2024-10-08 09:00", "买/租方提交订单（3 个商品 / 9 个规格）", "买/租方"],
        ["2024-10-09 10:20", "买/租方支付全款", "买/租方"],
        ["2024-10-11 08:30", "商家发货（第 1 批，9 个规格）", "商家"],
        ["2024-10-13 10:00", "买/租方签收", "买/租方"],
        ["2024-10-20 11:00", "买/租方申请退货（阴角模 40 块）", "买/租方"],
      ]),
    }),
  },
  {
    id: "SO2024110508",
    status: "cancelled",
    payTerm: "先款后货",
    createdAt: "2024-10-28 09:00",
    build: () => ({
      remark: "项目工期调整，买方申请取消",
      timeline: saleTimeline([
        ["2024-10-28 09:00", "买/租方提交订单（3 个商品 / 9 个规格）", "买/租方"],
        ["2024-10-29 15:00", "买/租方取消订单", "买/租方", "项目工期调整"],
      ]),
    }),
  },
];

export function buildMultiSaleOrders(): SaleOrder[] {
  return SALE_SPECS.map((s) => {
    const first = SALE_LINES[0];
    const base: SaleOrder = {
      kind: "sale",
      id: s.id,
      status: s.status,
      shop: SHOP,
      goods: first,
      quantity: first.quantity,
      unitPrice: first.unitPrice,
      lines: SALE_LINES,
      seller: SELLER,
      buyer: BUYER,
      payTerm: s.payTerm,
      freight: SALE_FREIGHT,
      address: ADDRESS,
      payMethod: "线下支付",
      invoice: "待开票",
      createdAt: s.createdAt,
      updatedAt: s.createdAt,
      timeline: [],
    };
    const extra = s.build(base);
    const timeline = extra.timeline ?? base.timeline;
    return { ...base, ...extra, updatedAt: timeline.at(-1)?.at ?? s.createdAt };
  });
}

/* ---------- 租赁 ---------- */

const RENT_LINES = buildLines("rent");
const RENT_START = "2024-10-20";
const RENT_DUE = "2025-01-18";
const RENT_FREIGHT = 5200;
const RENT_DAILY = sumLines(RENT_LINES, (l) => l.quantity * l.unitPrice);
const RENT_DEPOSIT = sumLines(RENT_LINES, (l) => l.quantity * (l.deposit ?? 0));
const RENT_QTY = RENT_LINES.reduce((s, l) => s + l.quantity, 0);

type RentSpec = {
  id: string;
  status: RentStatus;
  payTerm: RentOrder["payTerm"];
  createdAt: string;
  build: (base: RentOrder) => Partial<RentOrder>;
};

function rentStatement(id: string, seq: number, start: string, end: string, days: number, createdAt: string, state: Statement["state"], cycle: Statement["cycle"] = "按月"): Statement {
  const amount = round2(RENT_DAILY * days);
  return {
    no: `DZ${id.slice(2)}-${String(seq).padStart(2, "0")}`,
    seq,
    amount,
    cycle,
    period: `${seq === 1 ? "首期" : `第 ${seq} 期`} ${start} ~ ${end}`,
    periodStart: start,
    periodEnd: end,
    lines: allQty(RENT_LINES),
    ...CONTACT,
    settleDue: end,
    note: `本期租金 ${fmt(amount)}（${days} 天，运费不纳入对账）`,
    state,
    createdAt,
    ...(state === "已确认" ? { repliedAt: createdAt.replace(/\d{2}:\d{2}$/, "17:00") } : {}),
  };
}

function rentPayment(id: string, seq: number, amount: number, at: string): Payment {
  return {
    no: `PAY${id.slice(2)}-${String(seq).padStart(2, "0")}`,
    amount,
    method: "线下支付",
    at,
    ref: `ICBC${at.slice(0, 10).replaceAll("-", "")}00${seq}881`,
    statementNo: `DZ${id.slice(2)}-${String(seq).padStart(2, "0")}`,
    state: "已到账",
  };
}

function depositPayment(id: string, at: string, state: Payment["state"] = "已到账"): Payment {
  return {
    no: `YJ${id.slice(2)}-01`,
    amount: RENT_DEPOSIT,
    method: "在线支付",
    at,
    ref: `WX${at.slice(0, 10).replaceAll("-", "")}77012`,
    state,
  };
}

function rentShipments(id: string, shippedAt: string, received: boolean): RentShipment[] {
  return [
    {
      no: `FH${id.slice(2)}-01`,
      seq: 1,
      mode: "物流配送",
      freightType: "按数量计费",
      freightAmount: RENT_FREIGHT,
      company: "自有车队",
      logisticsNo: "沪A·F3307 / 刘师傅 137****5120",
      shippedAt,
      arriveAt: shippedAt.slice(0, 10),
      contact: "刘师傅",
      phone: "137****5120",
      quantity: RENT_QTY,
      note: "3 个商品 9 个规格一次整车进场",
      state: received ? "已签收" : "运输中",
      createdAt: shippedAt,
      ...(received
        ? {
            receipt: {
              receiver: "李工",
              phone: "150****3321",
              receivedAt: `${shippedAt.slice(0, 10)} 17:30`,
              intact: true,
              quantity: RENT_QTY,
            },
          }
        : {}),
    },
  ];
}

const CONTRACT = (no: string): Partial<RentOrder> => ({ contractNo: no, contractSign: "线上", contractState: "已签署" });

const RENT_SPECS: RentSpec[] = [
  {
    id: "RO2024110601",
    status: "negotiating",
    payTerm: "先款后货",
    createdAt: "2024-11-05 09:30",
    build: () => ({
      bargains: [
        { at: "2024-11-05 09:40", by: "买/租方", action: "出价", price: 0.025, code: "G2024040003-A", target: "单价", note: "立杆用量 1,200 根，希望日租金 0.025" },
        { at: "2024-11-05 10:20", by: "商家", action: "还价", price: 0.028, code: "G2024040003-A", target: "单价" },
        { at: "2024-11-05 10:30", by: "买/租方", action: "出价", price: 1800, code: "G2024010001-A", target: "押金" },
      ],
      timeline: saleTimeline([
        ["2024-11-05 09:30", "买/租方提交租赁订单（3 个商品 / 9 个规格）", "买/租方"],
        ["2024-11-05 09:40", "买/租方对「盘扣式脚手架 · 立杆」议价租金", "买/租方"],
        ["2024-11-05 10:30", "买/租方对「钢支撑 · 6m 标准节」议价押金", "买/租方"],
      ]),
    }),
  },
  {
    id: "RO2024110602",
    status: "toDeposit",
    payTerm: "先款后货",
    createdAt: "2024-11-04 09:30",
    build: () => ({
      ...CONTRACT("HT-2024-1104-11"),
      timeline: saleTimeline([
        ["2024-11-04 09:30", "买/租方提交租赁订单（3 个商品 / 9 个规格）", "买/租方"],
        ["2024-11-04 11:00", "商家发起线上合同，双方签署完成", "商家", "HT-2024-1104-11"],
        ["2024-11-04 11:05", `待承租方缴纳押金 ${fmt(RENT_DEPOSIT)}`, "系统"],
      ]),
    }),
  },
  {
    id: "RO2024110603",
    status: "toReconcile",
    payTerm: "先款后货",
    createdAt: "2024-11-03 09:30",
    build: (b) => ({
      ...CONTRACT("HT-2024-1103-09"),
      reconcile: "待对账",
      depositState: "已收讫",
      depositPayment: depositPayment(b.id, "2024-11-03 14:00"),
      statementCycle: "按月",
      timeline: saleTimeline([
        ["2024-11-03 09:30", "买/租方提交租赁订单（3 个商品 / 9 个规格）", "买/租方"],
        ["2024-11-03 11:00", "商家发起线上合同，双方签署完成", "商家"],
        ["2024-11-03 14:00", `承租方在线缴纳押金 ${fmt(RENT_DEPOSIT)}，平台自动确认`, "买/租方"],
        ["2024-11-03 14:01", "待商家发起首期对账", "系统"],
      ]),
    }),
  },
  {
    id: "RO2024110604",
    status: "unpaid",
    payTerm: "先款后货",
    createdAt: "2024-11-02 09:30",
    build: (b) => ({
      ...CONTRACT("HT-2024-1102-08"),
      reconcile: "已对账",
      depositState: "已收讫",
      depositPayment: depositPayment(b.id, "2024-11-02 14:00"),
      statementCycle: "按月",
      statementAmount: round2(RENT_DAILY * 31),
      statements: [rentStatement(b.id, 1, RENT_START, "2024-11-20", 31, "2024-11-02 15:00", "已确认")],
      timeline: saleTimeline([
        ["2024-11-02 09:30", "买/租方提交租赁订单（3 个商品 / 9 个规格）", "买/租方"],
        ["2024-11-02 14:00", "承租方缴纳押金，平台自动确认", "买/租方"],
        ["2024-11-02 15:00", `商家发送首期对账单 ${fmt(round2(RENT_DAILY * 31))}`, "商家"],
        ["2024-11-02 17:00", "承租方确认对账，待付款", "买/租方"],
      ]),
    }),
  },
  {
    id: "RO2024110605",
    status: "toShip",
    payTerm: "先款后货",
    createdAt: "2024-10-31 09:30",
    build: (b) => {
      const first = round2(RENT_DAILY * 31);
      return {
        ...CONTRACT("HT-2024-1031-06"),
        reconcile: "已对账",
        depositState: "已收讫",
        depositPayment: depositPayment(b.id, "2024-10-31 14:00"),
        statementCycle: "按月",
        rentPayPlan: "分期支付",
        statementAmount: first,
        statements: [rentStatement(b.id, 1, RENT_START, "2024-11-20", 31, "2024-10-31 15:00", "已确认")],
        payments: [rentPayment(b.id, 1, first, "2024-11-01 10:00")],
        timeline: saleTimeline([
          ["2024-10-31 09:30", "买/租方提交租赁订单（3 个商品 / 9 个规格）", "买/租方"],
          ["2024-10-31 14:00", "承租方缴纳押金", "买/租方"],
          ["2024-10-31 15:00", `商家发送首期对账单 ${fmt(first)}`, "商家"],
          ["2024-11-01 10:00", `承租方首次支付租金 ${fmt(first)}`, "买/租方"],
          ["2024-11-01 11:00", "商家确认收款，待发货", "商家"],
        ]),
      };
    },
  },
  {
    id: "RO2024110606",
    status: "shipped",
    payTerm: "货到付款",
    createdAt: "2024-10-29 09:30",
    build: (b) => ({
      ...CONTRACT("HT-2024-1029-05"),
      depositState: "已收讫",
      depositPayment: depositPayment(b.id, "2024-10-29 14:00"),
      shipCompany: "自有车队",
      logistics: "沪A·F3307 / 刘师傅 137****5120",
      shipments: rentShipments(b.id, "2024-11-04 08:00", false),
      timeline: saleTimeline([
        ["2024-10-29 09:30", "买/租方提交租赁订单（3 个商品 / 9 个规格）", "买/租方"],
        ["2024-10-29 14:00", "承租方缴纳押金", "买/租方"],
        ["2024-11-04 08:00", "商家安排出场（第 1 批，9 个规格）", "商家", "自有车队，运费 ¥5,200"],
      ]),
    }),
  },
  {
    id: "RO2024110607",
    status: "renting",
    payTerm: "货到付款",
    createdAt: "2024-10-15 09:30",
    build: (b) => ({
      ...CONTRACT("HT-2024-1015-04"),
      depositState: "已收讫",
      depositPayment: depositPayment(b.id, "2024-10-15 14:00"),
      shipCompany: "自有车队",
      logistics: "沪A·F3307 / 刘师傅 137****5120",
      shipments: rentShipments(b.id, "2024-10-19 08:00", true),
      timeline: saleTimeline([
        ["2024-10-15 09:30", "买/租方提交租赁订单（3 个商品 / 9 个规格）", "买/租方"],
        ["2024-10-15 14:00", "承租方缴纳押金", "买/租方"],
        ["2024-10-19 08:00", "商家安排出场（第 1 批，9 个规格）", "商家"],
        ["2024-10-19 17:30", "承租方验收签收，起租", "买/租方"],
      ]),
    }),
  },
  {
    id: "RO2024110608",
    status: "returning",
    payTerm: "货到付款",
    createdAt: "2024-07-15 09:30",
    build: (b) => ({
      ...CONTRACT("HT-2024-0715-03"),
      startDate: "2024-07-20",
      dueDate: "2024-10-18",
      depositState: "已收讫",
      depositPayment: depositPayment(b.id, "2024-07-15 14:00"),
      shipCompany: "自有车队",
      logistics: "沪A·F3307 / 刘师傅 137****5120",
      shipments: rentShipments(b.id, "2024-07-19 08:00", true),
      timeline: saleTimeline([
        ["2024-07-15 09:30", "买/租方提交租赁订单（3 个商品 / 9 个规格）", "买/租方"],
        ["2024-07-19 17:30", "承租方验收签收，起租", "买/租方"],
        ["2024-10-16 10:00", "承租方申请归还，安排退场", "买/租方"],
      ]),
    }),
  },
  {
    id: "RO2024110609",
    status: "checking",
    payTerm: "货到付款",
    createdAt: "2024-07-01 09:30",
    build: (b) => ({
      ...CONTRACT("HT-2024-0701-02"),
      startDate: "2024-07-05",
      dueDate: "2024-10-03",
      returnDate: "2024-10-05",
      depositState: "已收讫",
      depositPayment: depositPayment(b.id, "2024-07-01 14:00"),
      shipCompany: "自有车队",
      logistics: "沪A·F3307 / 刘师傅 137****5120",
      shipments: rentShipments(b.id, "2024-07-04 08:00", true),
      timeline: saleTimeline([
        ["2024-07-01 09:30", "买/租方提交租赁订单（3 个商品 / 9 个规格）", "买/租方"],
        ["2024-07-04 17:30", "承租方验收签收，起租", "买/租方"],
        ["2024-10-05 16:00", "租赁物退场到库，待商家验收", "买/租方"],
      ]),
    }),
  },
  {
    // 货到付款 · 归还验收后进入对账 / 付款
    id: "RO2024110610",
    status: "toReconcile",
    payTerm: "货到付款",
    createdAt: "2024-06-10 09:30",
    build: (b) => ({
      ...CONTRACT("HT-2024-0610-01"),
      reconcile: "待对账",
      startDate: "2024-06-15",
      dueDate: "2024-09-13",
      returnDate: "2024-09-13",
      depositState: "已收讫",
      depositPayment: depositPayment(b.id, "2024-06-10 14:00"),
      shipCompany: "自有车队",
      logistics: "沪A·F3307 / 刘师傅 137****5120",
      shipments: rentShipments(b.id, "2024-06-14 08:00", true),
      deduction: 0,
      deductionNote: "退场验收合格，无损耗",
      timeline: saleTimeline([
        ["2024-06-10 09:30", "买/租方提交租赁订单（3 个商品 / 9 个规格）", "买/租方"],
        ["2024-06-14 17:30", "承租方验收签收，起租", "买/租方"],
        ["2024-09-13 16:00", "租赁物退场到库", "买/租方"],
        ["2024-09-14 10:00", "商家验收合格，无损耗，待发起对账", "商家"],
      ]),
    }),
  },
  {
    id: "RO2024110611",
    status: "done",
    payTerm: "先款后货",
    createdAt: "2024-04-10 09:30",
    build: (b) => {
      const s1 = rentStatement(b.id, 1, "2024-04-15", "2024-05-15", 30, "2024-04-10 15:00", "已确认");
      const s2 = rentStatement(b.id, 2, "2024-05-15", "2024-06-15", 31, "2024-05-15 09:00", "已确认");
      const s3 = rentStatement(b.id, 3, "2024-06-15", "2024-07-14", 29, "2024-06-15 09:00", "已确认");
      return {
        ...CONTRACT("HT-2024-0410-01"),
        reconcile: "已对账",
        startDate: "2024-04-15",
        dueDate: "2024-07-14",
        returnDate: "2024-07-14",
        depositState: "已退还",
        depositPayment: depositPayment(b.id, "2024-04-10 14:00"),
        depositRefundedAt: "2024-07-18 10:00",
        depositSettlement: { kind: "全额退还", deductAmount: 0, refundAmount: RENT_DEPOSIT, refundVia: "原路退回", at: "2024-07-18 10:00", by: "商家" },
        statementCycle: "按月",
        rentPayPlan: "分期支付",
        shipCompany: "自有车队",
        logistics: "沪A·F3307 / 刘师傅 137****5120",
        shipments: rentShipments(b.id, "2024-04-14 08:00", true),
        statementAmount: s3.amount,
        statements: [s1, s2, s3],
        payments: [rentPayment(b.id, 1, s1.amount, "2024-04-11 10:00"), rentPayment(b.id, 2, s2.amount, "2024-05-20 10:00"), rentPayment(b.id, 3, s3.amount, "2024-07-16 10:00")],
        invoice: "已开票",
        invoiceNo: "03100024070000118877",
        timeline: saleTimeline([
          ["2024-04-10 09:30", "买/租方提交租赁订单（3 个商品 / 9 个规格）", "买/租方"],
          ["2024-04-11 10:00", `承租方支付首期租金 ${fmt(s1.amount)}`, "买/租方"],
          ["2024-04-14 17:30", "承租方验收签收，起租", "买/租方"],
          ["2024-07-14 16:00", "租赁物退场到库，验收合格", "商家"],
          ["2024-07-16 10:00", `承租方支付末期租金 ${fmt(s3.amount)}`, "买/租方"],
          ["2024-07-18 10:00", `商家全额退还押金 ${fmt(RENT_DEPOSIT)}，订单完成`, "商家"],
        ]),
      };
    },
  },
  {
    id: "RO2024110612",
    status: "cancelled",
    payTerm: "先款后货",
    createdAt: "2024-10-27 09:30",
    build: () => ({
      remark: "方案变更，承租方取消",
      timeline: saleTimeline([
        ["2024-10-27 09:30", "买/租方提交租赁订单（3 个商品 / 9 个规格）", "买/租方"],
        ["2024-10-28 10:00", "买/租方取消订单", "买/租方", "方案变更"],
      ]),
    }),
  },
];

export function buildMultiRentOrders(): RentOrder[] {
  return RENT_SPECS.map((s) => {
    const first = RENT_LINES[0];
    const base: RentOrder = {
      kind: "rent",
      id: s.id,
      status: s.status,
      shop: SHOP,
      goods: first,
      quantity: first.quantity,
      unitPrice: first.unitPrice,
      deposit: first.deposit ?? 0,
      lines: RENT_LINES,
      seller: SELLER,
      buyer: BUYER,
      payTerm: s.payTerm,
      freight: RENT_FREIGHT,
      startDate: RENT_START,
      dueDate: RENT_DUE,
      address: ADDRESS,
      payMethod: "线下支付",
      invoice: "待开票",
      createdAt: s.createdAt,
      updatedAt: s.createdAt,
      timeline: [],
    };
    const extra = s.build(base);
    const timeline = extra.timeline ?? base.timeline;
    return { ...base, ...extra, updatedAt: timeline.at(-1)?.at ?? s.createdAt };
  });
}
