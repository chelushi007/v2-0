import { useSyncExternalStore } from "react";
import {
  TODAY,
  daysBetween,
  fmtMoney,
  rentOrdersData,
  rentStatusMeta,
  rentListStatusMeta,
  rentListStatusOf,
  rentProgressText,
  isRentExecuting,
  saleOrdersData,
  saleStatusMeta,
  saleListStatusMeta,
  saleListStatusOf,
  saleProgressText,
  isSaleExecuting,
  settleAmount,
  type RentOrder,
  type SaleOrder,
} from "@/lib/orders-data";

export type AnyOrder = RentOrder | SaleOrder;

/* =========================================================
 * 运营工作台数据层
 * 平台视角：不按演示账号过滤，覆盖全平台店铺 / 商品 / 订单。
 * 审核、服务费确认、系统配置的修改保存在内存 store 中，刷新后恢复初始数据。
 * ========================================================= */

/* ---------- 通用 ---------- */

export type Meta = { label: string; cls: string };

const amber = "bg-amber-50 text-amber-700 ring-amber-200";
const green = "bg-emerald-50 text-emerald-700 ring-emerald-200";
const gray = "bg-muted text-muted-foreground ring-border";
const red = "bg-red-50 text-red-700 ring-red-200";
const blue = "bg-sky-50 text-sky-700 ring-sky-200";
const violet = "bg-violet-50 text-violet-700 ring-violet-200";

const listeners = new Set<() => void>();
let version = 0;
function emit() {
  version += 1;
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}
export function useOpsVersion() {
  return useSyncExternalStore(subscribe, () => version, () => 0);
}

export function stampNow() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export const OPS_BY = "平台运营";

export type OpsLog = { at: string; label: string; by: string; note?: string };

/* ---------- 店铺 ---------- */

export type ShopStatus = "open" | "frozen" | "pending" | "closed";
export const shopStatusOrder: ShopStatus[] = ["open", "frozen", "pending", "closed"];
export const shopStatusMeta: Record<ShopStatus, Meta> = {
  open: { label: "营业中", cls: green },
  frozen: { label: "已冻结", cls: red },
  pending: { label: "待审核", cls: amber },
  closed: { label: "已关闭", cls: gray },
};

export type OwnerType = "商家" | "服务商";

export type PlatformShop = {
  id: string;
  name: string;
  owner: string;
  ownerType: OwnerType;
  unit: string;
  region: string;
  categories: string[];
  contact: string;
  phone: string;
  status: ShopStatus;
  goodsOn: number;
  orders30d: number;
  gmv30d: number;
  rating: number;
  openedAt?: string;
  createdAt: string;
  logs: OpsLog[];
  /** 以下为与商家端店铺档案对齐的补充信息，缺省时由详情页按通用口径展示 */
  address?: string;
  email?: string;
  intro?: string;
  hasLogo?: boolean;
  updatedAt?: string;
  deposit?: { required: number; paid: number; status: "unpaid" | "paid" | "reviewing"; paidAt?: string; serialNo?: string; method?: "对公转账" | "在线支付" };
};

const shopsSeed: PlatformShop[] = [
  {
    id: "SH20240115001",
    name: "演示商户上海周转材料店",
    owner: "演示商户（上海）有限公司",
    ownerType: "商家",
    unit: "上海分公司",
    region: "上海市 · 浦东新区",
    categories: ["钢支撑", "脚手架", "模板"],
    contact: "李店长",
    phone: "13911112222",
    status: "open",
    goodsOn: 36,
    orders30d: 42,
    gmv30d: 1_286_400,
    rating: 4.8,
    openedAt: "2024-01-20",
    createdAt: "2024-01-15 10:20",
    updatedAt: "2024-10-20 10:00",
    address: "上海市浦东新区川沙路 1888 号 3 号库",
    email: "shop@demo-sh.com",
    intro: "<p>深耕长三角周转材料租售 10 年，钢支撑 / 脚手架 / 模板全品类现货，支持代为运输与安装。</p>",
    hasLogo: true,
    deposit: { required: 20000, paid: 20000, status: "paid", paidAt: "2024-01-18 14:20", serialNo: "PF20240118000312", method: "对公转账" },
    logs: [{ at: "2024-01-20 09:00", label: "入驻审核通过，店铺开通", by: OPS_BY }],
  },
  {
    id: "SH20240218002",
    name: "华东建设工程有限公司周转材料店",
    owner: "华东建设工程有限公司",
    ownerType: "商家",
    unit: "华东区域公司",
    region: "江苏省 · 苏州市",
    categories: ["钢支撑", "贝雷片"],
    contact: "周经理",
    phone: "13800003333",
    status: "open",
    goodsOn: 21,
    orders30d: 18,
    gmv30d: 764_000,
    rating: 4.6,
    openedAt: "2024-02-22",
    createdAt: "2024-02-18 14:05",
    logs: [{ at: "2024-02-22 10:00", label: "入驻审核通过，店铺开通", by: OPS_BY }],
  },
  {
    id: "SH20240306003",
    name: "上海临港重型设备专营店",
    owner: "演示资产服务有限公司",
    ownerType: "服务商",
    unit: "资产运营中心",
    region: "上海市 · 浦东新区",
    categories: ["钢支撑", "围挡", "工字钢"],
    contact: "王主管",
    phone: "13700004444",
    status: "open",
    goodsOn: 58,
    orders30d: 67,
    gmv30d: 2_143_800,
    rating: 4.9,
    openedAt: "2024-03-10",
    createdAt: "2024-03-06 09:40",
    logs: [{ at: "2024-03-10 11:20", label: "入驻审核通过，店铺开通", by: OPS_BY }],
  },
  {
    id: "SH20240412004",
    name: "中建八局华北设备租赁店",
    owner: "中建八局第一建设有限公司",
    ownerType: "商家",
    unit: "华北公司",
    region: "北京市 · 通州区",
    categories: ["塔吊", "施工电梯", "脚手架"],
    contact: "赵工",
    phone: "13600005555",
    status: "open",
    goodsOn: 44,
    orders30d: 29,
    gmv30d: 1_890_000,
    rating: 4.7,
    openedAt: "2024-04-18",
    createdAt: "2024-04-12 16:30",
    logs: [{ at: "2024-04-18 10:00", label: "入驻审核通过，店铺开通", by: OPS_BY }],
  },
  {
    id: "SH20240520005",
    name: "恒昌钢模板直营店",
    owner: "恒昌模板科技有限公司",
    ownerType: "商家",
    unit: "—",
    region: "山东省 · 济南市",
    categories: ["钢模板", "铝模板"],
    contact: "孙经理",
    phone: "13500006666",
    status: "frozen",
    goodsOn: 0,
    orders30d: 3,
    gmv30d: 56_000,
    rating: 3.9,
    openedAt: "2024-05-25",
    createdAt: "2024-05-20 11:10",
    logs: [
      { at: "2024-05-25 09:30", label: "入驻审核通过，店铺开通", by: OPS_BY },
      { at: "2024-10-12 15:00", label: "因 2 起售后纠纷未处理，店铺冻结", by: OPS_BY, note: "恢复前需完成 SO2024092108、SO2024093002 售后处理" },
    ],
  },
  {
    id: "SH20240703006",
    name: "筑友设备运营服务商旗舰店",
    owner: "筑友设备运营服务商",
    ownerType: "服务商",
    unit: "—",
    region: "浙江省 · 杭州市",
    categories: ["脚手架", "盘扣", "安全网"],
    contact: "钱总",
    phone: "13400007777",
    status: "open",
    goodsOn: 73,
    orders30d: 51,
    gmv30d: 1_120_500,
    rating: 4.5,
    openedAt: "2024-07-08",
    createdAt: "2024-07-03 10:00",
    logs: [{ at: "2024-07-08 09:00", label: "入驻审核通过，店铺开通", by: OPS_BY }],
  },
  {
    id: "SH20240911007",
    name: "中铁十二局西南周转材料店",
    owner: "中铁十二局集团有限公司",
    ownerType: "商家",
    unit: "西南区域指挥部",
    region: "四川省 · 成都市",
    categories: ["工字钢", "钢板", "贝雷片"],
    contact: "吴工",
    phone: "13300008888",
    status: "closed",
    goodsOn: 0,
    orders30d: 0,
    gmv30d: 0,
    rating: 4.2,
    openedAt: "2024-09-15",
    createdAt: "2024-09-11 14:20",
    logs: [
      { at: "2024-09-15 10:00", label: "入驻审核通过，店铺开通", by: OPS_BY },
      { at: "2024-10-20 16:40", label: "商家申请关闭店铺，已结清在途订单", by: "商家" },
    ],
  },
  {
    id: "SH20241021008",
    name: "鼎立建材华南店",
    owner: "鼎立建材贸易有限公司",
    ownerType: "商家",
    unit: "—",
    region: "广东省 · 广州市",
    categories: ["钢支撑", "钢管"],
    contact: "郑经理",
    phone: "13200009999",
    status: "pending",
    goodsOn: 0,
    orders30d: 0,
    gmv30d: 0,
    rating: 0,
    createdAt: "2024-10-21 09:15",
    logs: [],
  },
  {
    id: "SH20241024009",
    name: "中建租赁服务（上海）旗舰店",
    owner: "中建租赁服务（上海）有限公司",
    ownerType: "服务商",
    unit: "—",
    region: "上海市 · 闵行区",
    categories: ["塔吊", "钢支撑", "脚手架"],
    contact: "冯经理",
    phone: "13100001010",
    status: "pending",
    goodsOn: 0,
    orders30d: 0,
    gmv30d: 0,
    rating: 0,
    createdAt: "2024-10-24 15:30",
    logs: [],
  },
  {
    id: "SH20241026010",
    name: "华建周转材料服务商杭州店",
    owner: "华建周转材料服务有限公司",
    ownerType: "服务商",
    unit: "—",
    region: "浙江省 · 杭州市",
    categories: ["模板", "方木", "脚手架"],
    contact: "何总",
    phone: "13000001111",
    status: "pending",
    goodsOn: 0,
    orders30d: 0,
    gmv30d: 0,
    rating: 0,
    createdAt: "2024-10-26 11:00",
    logs: [],
  },
];

/* ---------- 店铺审核 ---------- */

export type AuditState = "pending" | "approved" | "rejected";
export const auditStateOrder: AuditState[] = ["pending", "approved", "rejected"];
export const auditStateMeta: Record<AuditState, Meta> = {
  pending: { label: "待审核", cls: amber },
  approved: { label: "已通过", cls: green },
  rejected: { label: "已驳回", cls: red },
};

export type ShopAuditType = "入驻开店" | "资质变更" | "店铺信息变更";

export type ShopAudit = {
  id: string;
  type: ShopAuditType;
  shopId: string;
  shopName: string;
  owner: string;
  ownerType: OwnerType;
  contact: string;
  phone: string;
  region: string;
  categories: string[];
  license: { no: string; name: string; legal: string; expire: string; scope: string };
  files: string[];
  /** 变更类审核的变更内容 */
  changes?: [string, string, string][];
  state: AuditState;
  submittedAt: string;
  reviewedAt?: string;
  reviewer?: string;
  opinion?: string;
  /** 审核意见附件（驳回时上传） */
  opinionFiles?: string[];
  risk?: string;
};

const shopAuditsSeed: ShopAudit[] = [
  {
    id: "SA20241026003",
    type: "入驻开店",
    shopId: "SH20241026010",
    shopName: "华建周转材料服务商杭州店",
    owner: "华建周转材料服务有限公司",
    ownerType: "服务商",
    contact: "何总",
    phone: "13000001111",
    region: "浙江省 · 杭州市",
    categories: ["模板", "方木", "脚手架"],
    license: { no: "91330100MA2XXXX11Q", name: "华建周转材料服务有限公司", legal: "何建国", expire: "长期", scope: "建筑周转材料租赁、销售；建筑设备租赁" },
    files: ["营业执照.pdf", "法人身份证.jpg", "服务商资质承诺书.pdf"],
    state: "pending",
    submittedAt: "2024-10-26 11:00",
  },
  {
    id: "SA20241024002",
    type: "入驻开店",
    shopId: "SH20241024009",
    shopName: "中建租赁服务（上海）旗舰店",
    owner: "中建租赁服务（上海）有限公司",
    ownerType: "服务商",
    contact: "冯经理",
    phone: "13100001010",
    region: "上海市 · 闵行区",
    categories: ["塔吊", "钢支撑", "脚手架"],
    license: { no: "91310112MA1GXXXX3B", name: "中建租赁服务（上海）有限公司", legal: "王志远", expire: "2034-05-20", scope: "建筑机械设备租赁；周转材料销售" },
    files: ["营业执照.pdf", "法人身份证.jpg", "特种设备租赁备案.pdf"],
    state: "pending",
    submittedAt: "2024-10-24 15:30",
  },
  {
    id: "SA20241021001",
    type: "入驻开店",
    shopId: "SH20241021008",
    shopName: "鼎立建材华南店",
    owner: "鼎立建材贸易有限公司",
    ownerType: "商家",
    contact: "郑经理",
    phone: "13200009999",
    region: "广东省 · 广州市",
    categories: ["钢支撑", "钢管"],
    license: { no: "91440101MA5CXXXX7K", name: "鼎立建材贸易有限公司", legal: "郑立", expire: "2029-03-01", scope: "建材批发；金属材料销售" },
    files: ["营业执照.pdf", "法人身份证.jpg"],
    state: "pending",
    submittedAt: "2024-10-21 09:15",
    risk: "经营范围未包含「租赁」，仅可开通出售业务",
  },
  {
    id: "SA20241018004",
    type: "资质变更",
    shopId: "SH20240412004",
    shopName: "中建八局华北设备租赁店",
    owner: "中建八局第一建设有限公司",
    ownerType: "商家",
    contact: "赵工",
    phone: "13600005555",
    region: "北京市 · 通州区",
    categories: ["塔吊", "施工电梯", "脚手架"],
    license: { no: "91110000XXXXXXXX8L", name: "中建八局第一建设有限公司", legal: "陈建华", expire: "长期", scope: "建筑工程施工；建筑机械设备租赁" },
    files: ["营业执照（换证）.pdf", "特种设备安装许可证.pdf"],
    changes: [
      ["法定代表人", "王建国", "陈建华"],
      ["特种设备许可证有效期", "2024-11-30", "2029-11-30"],
    ],
    state: "pending",
    submittedAt: "2024-10-18 10:40",
  },
  {
    id: "SA20241015005",
    type: "店铺信息变更",
    shopId: "SH20240703006",
    shopName: "筑友设备运营服务商旗舰店",
    owner: "筑友设备运营服务商",
    ownerType: "服务商",
    contact: "钱总",
    phone: "13400007777",
    region: "浙江省 · 杭州市",
    categories: ["脚手架", "盘扣", "安全网", "模板"],
    license: { no: "91330106MA2BXXXX5D", name: "筑友设备运营服务商", legal: "钱卫东", expire: "长期", scope: "建筑设备租赁、周转材料销售" },
    files: [],
    changes: [["经营类目", "脚手架 / 盘扣 / 安全网", "脚手架 / 盘扣 / 安全网 / 模板"]],
    state: "approved",
    submittedAt: "2024-10-15 09:00",
    reviewedAt: "2024-10-15 14:20",
    reviewer: OPS_BY,
    opinion: "类目与经营范围一致，通过。",
  },
  {
    id: "SA20241009006",
    type: "入驻开店",
    shopId: "SH20241009011",
    shopName: "鑫源二手钢材店",
    owner: "鑫源物资回收站",
    ownerType: "商家",
    contact: "刘老板",
    phone: "15900002222",
    region: "河北省 · 唐山市",
    categories: ["钢材"],
    license: { no: "92130200MA0XXXXX2P", name: "鑫源物资回收站", legal: "刘鑫", expire: "2026-06-30", scope: "再生物资回收" },
    files: ["营业执照.jpg"],
    state: "rejected",
    submittedAt: "2024-10-09 16:10",
    reviewedAt: "2024-10-10 10:05",
    reviewer: OPS_BY,
    opinion: "个体工商户且经营范围不含周转材料销售 / 租赁，不符合入驻条件。",
  },
];

/* ---------- 商品与上架审核 ---------- */

export type BizType = "出售" | "出租";
export type GoodsState = "on" | "off" | "reviewing" | "forced";
export const goodsStateOrder: GoodsState[] = ["on", "reviewing", "off", "forced"];
export const goodsStateMeta: Record<GoodsState, Meta> = {
  on: { label: "已上架", cls: green },
  reviewing: { label: "审核中", cls: amber },
  off: { label: "已下架", cls: gray },
  forced: { label: "强制下架", cls: red },
};

export type PlatformGoods = {
  id: string;
  name: string;
  spec: string;
  unit: string;
  category: string;
  biz: BizType;
  shopId: string;
  shopName: string;
  ownerType: OwnerType;
  /** 出售为单价，出租为日租金 */
  price: number;
  marketPrice: number;
  taxRate: string;
  stock: number;
  listingNo: string;
  state: GoodsState;
  sold30d: number;
  updatedAt: string;
  logs: OpsLog[];
  /** 以下为与商家端商品详情对齐的补充信息 */
  subCategory?: string;
  location?: string;
  description?: string;
  createdAt?: string;
  images?: string[];
  /** 全部上架单（出售 / 出租可并存）；缺省时由主上架单推导 */
  listings?: GoodsListingRecord[];
  /** 委托服务商运营记录 */
  entrusts?: GoodsEntrustRecord[];
};

export type GoodsListingRecord = {
  no: string;
  biz: BizType;
  /** 出售为单价，出租为日租金 */
  price: number;
  qty: number;
  state: GoodsState;
  at: string;
};

export type GoodsEntrustState = "待受理" | "已受理" | "已上架" | "已撤回" | "已退回";
export type GoodsEntrustRecord = {
  id: string;
  provider: string;
  providerShop: string;
  qty: number;
  /** 加价上架 / 原价上架收服务费 */
  mode: string;
  state: GoodsEntrustState;
  at: string;
};

/** 商品的全部上架单：优先使用显式记录，否则由主上架单推导 */
export function goodsListings(g: PlatformGoods): GoodsListingRecord[] {
  return g.listings ?? [{ no: g.listingNo, biz: g.biz, price: g.price, qty: g.stock, state: g.state, at: g.updatedAt }];
}

const goodsSeed: PlatformGoods[] = [
  {
    id: "G2024010003",
    name: "盘扣式脚手架",
    spec: "Φ48×3.2 / 1.5m 立杆",
    unit: "根",
    category: "脚手架",
    subCategory: "盘扣式",
    biz: "出售",
    shopId: "SH20240115001",
    shopName: "演示商户上海周转材料店",
    ownerType: "商家",
    price: 58,
    marketPrice: 60,
    taxRate: "13%",
    stock: 20000,
    listingNo: "S240115004",
    state: "on",
    sold30d: 3200,
    createdAt: "2024-01-22 09:30",
    updatedAt: "2024-10-26 16:20",
    location: "上海市浦东新区川沙路 1888 号 3 号库",
    description: "<p>热镀锌盘扣式脚手架立杆，Q355B 材质，九成新；同一商品既可整批出售，也可按日出租，另有部分库存委托服务商代为运营。</p>",
    listings: [
      { no: "S240115004", biz: "出售", price: 58, qty: 8000, state: "on", at: "2024-09-02 10:00" },
      { no: "R240115005", biz: "出租", price: 0.05, qty: 6000, state: "on", at: "2024-09-15 14:30" },
    ],
    entrusts: [
      { id: "WT240920001", provider: "演示资产服务有限公司", providerShop: "上海临港重型设备专营店", qty: 4000, mode: "加价上架（+8%）", state: "已上架", at: "2024-09-20 11:00" },
      { id: "WT241018002", provider: "筑友设备运营服务商", providerShop: "筑友设备运营服务商旗舰店", qty: 2000, mode: "原价上架 · 服务费 5%", state: "待受理", at: "2024-10-18 09:40" },
    ],
    logs: [{ at: "2024-10-26 16:20", label: "服务商加价上架 4000 根，运营抽检价格合规", by: OPS_BY }],
  },
  { id: "G2024010001", name: "钢支撑", spec: "Q235B / 6m 标准节", unit: "吨", category: "钢支撑", biz: "出售", shopId: "SH20240115001", shopName: "演示商户上海周转材料店", ownerType: "商家", price: 4580, marketPrice: 4650, taxRate: "13%", stock: 320, listingNo: "S240115001", state: "on", sold30d: 86, updatedAt: "2024-10-20 10:00", logs: [] },
  { id: "G2024010002", name: "H 型钢", spec: "Q355B / 12m", unit: "吨", category: "工字钢", biz: "出租", shopId: "SH20240306003", shopName: "上海临港重型设备专营店", ownerType: "服务商", price: 2.6, marketPrice: 2.5, taxRate: "13%", stock: 860, listingNo: "R240306002", state: "on", sold30d: 540, updatedAt: "2024-10-25 09:30", logs: [] },
  { id: "G2024020011", name: "盘扣式脚手架立杆", spec: "Φ60×3.2 / 2m", unit: "根", category: "脚手架", biz: "出租", shopId: "SH20240703006", shopName: "筑友设备运营服务商旗舰店", ownerType: "服务商", price: 0.06, marketPrice: 0.06, taxRate: "13%", stock: 12000, listingNo: "R240703011", state: "on", sold30d: 8600, updatedAt: "2024-10-22 14:00", logs: [] },
  { id: "G2024030005", name: "贝雷片", spec: "3m × 1.5m 标准片", unit: "片", category: "贝雷片", biz: "出租", shopId: "SH20240218002", shopName: "华东建设工程有限公司周转材料店", ownerType: "商家", price: 3.8, marketPrice: 3.6, taxRate: "13%", stock: 420, listingNo: "R240218005", state: "on", sold30d: 260, updatedAt: "2024-10-18 11:20", logs: [] },
  { id: "G2024040021", name: "塔式起重机", spec: "臂长 50m / 额定起重 6t", unit: "台", category: "塔吊", biz: "出租", shopId: "SH20240412004", shopName: "中建八局华北设备租赁店", ownerType: "商家", price: 1200, marketPrice: 1150, taxRate: "13%", stock: 6, listingNo: "R240412021", state: "on", sold30d: 4, updatedAt: "2024-10-15 16:00", logs: [] },
  { id: "G2024050008", name: "组合钢模板", spec: "Q235 / 厚 5mm", unit: "块", category: "钢模板", biz: "出售", shopId: "SH20240520005", shopName: "恒昌钢模板直营店", ownerType: "商家", price: 168, marketPrice: 175, taxRate: "13%", stock: 0, listingNo: "S240520008", state: "forced", sold30d: 0, updatedAt: "2024-10-12 15:00", logs: [{ at: "2024-10-12 15:00", label: "店铺冻结，商品强制下架", by: OPS_BY }] },
  { id: "G2024060014", name: "施工围挡", spec: "彩钢板 / 含立柱", unit: "片", category: "围挡", biz: "出租", shopId: "SH20240306003", shopName: "上海临港重型设备专营店", ownerType: "服务商", price: 1.1, marketPrice: 1.0, taxRate: "13%", stock: 1500, listingNo: "R240306014", state: "on", sold30d: 900, updatedAt: "2024-10-26 09:00", logs: [] },
  { id: "G2024070019", name: "密目式安全网", spec: "1.8m × 6m / 2000 目", unit: "张", category: "安全网", biz: "出售", shopId: "SH20240703006", shopName: "筑友设备运营服务商旗舰店", ownerType: "服务商", price: 38, marketPrice: 36, taxRate: "13%", stock: 5000, listingNo: "S240703019", state: "reviewing", sold30d: 0, updatedAt: "2024-10-27 10:30", logs: [] },
  { id: "G2024080003", name: "钢管", spec: "Q235 / 6m", unit: "吨", category: "钢管", biz: "出售", shopId: "SH20240115001", shopName: "演示商户上海周转材料店", ownerType: "商家", price: 4150, marketPrice: 4100, taxRate: "13%", stock: 180, listingNo: "S240115003", state: "off", sold30d: 12, updatedAt: "2024-10-10 09:00", logs: [{ at: "2024-10-10 09:00", label: "商家主动下架", by: "商家" }] },
  { id: "G2024090007", name: "铝合金模板", spec: "6061-T6 / 厚 4mm", unit: "㎡", category: "铝模板", biz: "出租", shopId: "SH20240218002", shopName: "华东建设工程有限公司周转材料店", ownerType: "商家", price: 0.45, marketPrice: 0.42, taxRate: "13%", stock: 8000, listingNo: "R240218007", state: "reviewing", sold30d: 0, updatedAt: "2024-10-27 15:10", logs: [] },
  { id: "G2024100002", name: "施工升降机", spec: "双笼 / 2t", unit: "台", category: "施工电梯", biz: "出租", shopId: "SH20240412004", shopName: "中建八局华北设备租赁店", ownerType: "商家", price: 680, marketPrice: 650, taxRate: "13%", stock: 3, listingNo: "R240412002", state: "on", sold30d: 2, updatedAt: "2024-10-24 10:00", logs: [] },
  { id: "G2024100009", name: "钢支撑", spec: "Q235B / 9m", unit: "吨", category: "钢支撑", biz: "出租", shopId: "SH20240306003", shopName: "上海临港重型设备专营店", ownerType: "服务商", price: 3.9, marketPrice: 2.8, taxRate: "13%", stock: 260, listingNo: "R240306009", state: "reviewing", sold30d: 0, updatedAt: "2024-10-28 08:40", logs: [] },
];

export type ListingAudit = {
  id: string;
  shopId: string;
  shopName: string;
  submitter: OwnerType;
  biz: BizType;
  /** 出租规格可附租期开始 / 结束日期（不设最短租期） */
  items: { goodsId: string; name: string; spec: string; unit: string; price: number; marketPrice: number; qty: number; rentStart?: string; rentEnd?: string }[];
  taxRate: string;
  minOrder?: number;
  deposit?: number;
  description: string;
  state: AuditState;
  submittedAt: string;
  reviewedAt?: string;
  reviewer?: string;
  opinion?: string;
  /** 审核意见附件（驳回时上传） */
  opinionFiles?: string[];
  risks: string[];
};

const listingAuditsSeed: ListingAudit[] = [
  {
    id: "R240306009",
    shopId: "SH20240306003",
    shopName: "上海临港重型设备专营店",
    submitter: "服务商",
    biz: "出租",
    items: [{ goodsId: "G2024100009", name: "钢支撑", spec: "Q235B / 9m", unit: "吨", price: 3.9, marketPrice: 2.8, qty: 260, rentStart: "2027-01-01", rentEnd: "2027-12-31" }],
    taxRate: "13%",
    deposit: 900,
    description: "全新 Φ800 钢支撑，适用于深基坑支护，可代为运输与安装，全国最低价。",
    state: "pending",
    submittedAt: "2024-10-28 08:40",
    risks: ["日租金高于市场参考价 39%，超出 30% 阈值", "描述含违禁词「全国最低价」"],
  },
  {
    id: "R240218007",
    shopId: "SH20240218002",
    shopName: "华东建设工程有限公司周转材料店",
    submitter: "商家",
    biz: "出租",
    items: [{ goodsId: "G2024090007", name: "铝合金模板", spec: "6061-T6 / 厚 4mm", unit: "㎡", price: 0.45, marketPrice: 0.42, qty: 8000, rentStart: "2027-01-15", rentEnd: "2027-09-30" }],
    taxRate: "13%",
    deposit: 60,
    description: "铝模板周转次数 ≤ 50 次，配套背楞、销钉齐全，按平方米计租。",
    state: "pending",
    submittedAt: "2024-10-27 15:10",
    risks: [],
  },
  {
    id: "S240703019",
    shopId: "SH20240703006",
    shopName: "筑友设备运营服务商旗舰店",
    submitter: "服务商",
    biz: "出售",
    items: [{ goodsId: "G2024070019", name: "密目式安全网", spec: "1.8m × 6m / 2000 目", unit: "张", price: 38, marketPrice: 36, qty: 5000 }],
    taxRate: "13%",
    minOrder: 200,
    description: "阻燃密目网，符合 GB 5725 标准，附检测报告。",
    state: "pending",
    submittedAt: "2024-10-27 10:30",
    risks: [],
  },
  {
    id: "S240412031",
    shopId: "SH20240412004",
    shopName: "中建八局华北设备租赁店",
    submitter: "商家",
    biz: "出售",
    items: [
      { goodsId: "G2024100031", name: "钢跳板", spec: "热镀锌 / 3m", unit: "块", price: 62, marketPrice: 60, qty: 4000 },
      { goodsId: "G2024100032", name: "钢跳板", spec: "热镀锌 / 4m", unit: "块", price: 78, marketPrice: 76, qty: 2000 },
    ],
    taxRate: "13%",
    minOrder: 100,
    description: "热镀锌钢跳板，九成新，分规格出售。",
    state: "pending",
    submittedAt: "2024-10-26 17:20",
    risks: [],
  },
  {
    id: "R240306014",
    shopId: "SH20240306003",
    shopName: "上海临港重型设备专营店",
    submitter: "服务商",
    biz: "出租",
    items: [{ goodsId: "G2024060014", name: "施工围挡", spec: "彩钢板 / 含立柱", unit: "片", price: 1.1, marketPrice: 1.0, qty: 1500, rentStart: "2026-11-01", rentEnd: "2027-10-31" }],
    taxRate: "13%",
    deposit: 120,
    description: "彩钢围挡含立柱与底座，可按工地要求喷涂。",
    state: "approved",
    submittedAt: "2024-10-25 16:00",
    reviewedAt: "2024-10-26 09:00",
    reviewer: OPS_BY,
    opinion: "价格、押金在合理区间，通过。",
    risks: [],
  },
  {
    id: "S240520012",
    shopId: "SH20240520005",
    shopName: "恒昌钢模板直营店",
    submitter: "商家",
    biz: "出售",
    items: [{ goodsId: "G2024050012", name: "组合钢模板", spec: "Q235 / 厚 5mm", unit: "块", price: 98, marketPrice: 160, qty: 3000 }],
    taxRate: "不含税",
    minOrder: 50,
    description: "特价清仓，假一赔十。",
    state: "rejected",
    submittedAt: "2024-10-11 10:00",
    reviewedAt: "2024-10-11 14:30",
    reviewer: OPS_BY,
    opinion: "店铺处于冻结状态且描述含违禁词「假一赔十」，驳回。",
    risks: ["售价低于市场参考价 39%", "描述含违禁词「假一赔十」", "店铺已冻结"],
  },
];

/* ---------- 服务费 ---------- */

export type FeeState = "toConfirm" | "toPay" | "paid" | "waived";
export const feeStateOrder: FeeState[] = ["toConfirm", "toPay", "paid", "waived"];
export const feeStateMeta: Record<FeeState, Meta> = {
  toConfirm: { label: "待确认", cls: amber },
  toPay: { label: "待缴纳", cls: blue },
  paid: { label: "已缴纳", cls: green },
  waived: { label: "已减免", cls: violet },
};

/** 服务费收费对象：按订单角色自定义 */
export type FeePayerRole = "出租方" | "出售方" | "承租方" | "购买方" | "服务商";
export const feePayerRoles: FeePayerRole[] = ["出租方", "出售方", "承租方", "购买方", "服务商"];

/** 订单上各角色对应的主体名称；该角色在订单中不存在时返回 undefined */
export function feePayerName(o: AnyOrder, role: FeePayerRole): string | undefined {
  switch (role) {
    case "出租方":
      return o.kind === "rent" ? o.seller : undefined;
    case "出售方":
      return o.kind === "sale" ? o.seller : undefined;
    case "承租方":
      return o.kind === "rent" ? o.buyer : undefined;
    case "购买方":
      return o.kind === "sale" ? o.buyer : undefined;
    case "服务商":
      return o.provider;
  }
}

export function orderById(id: string): AnyOrder | undefined {
  return [...rentOrdersData, ...saleOrdersData].find((o) => o.id === id);
}

/** 订单可选的收费对象（只列出订单里实际存在的角色） */
export function feePayerOptions(o: AnyOrder): FeePayerRole[] {
  return feePayerRoles.filter((r) => feePayerName(o, r));
}

/** 默认收费对象：代理订单收服务商，自营按业务收出租方 / 出售方 */
export function defaultFeePayerRole(o: AnyOrder): FeePayerRole {
  if (o.provider) return "服务商";
  return o.kind === "rent" ? "出租方" : "出售方";
}

export type ServiceFee = {
  id: string;
  orderId: string;
  kind: "rent" | "sale";
  shop: string;
  /** 缴费方主体名称，由收费对象角色解析得到 */
  payer: string;
  /** 收费对象角色（可在确认时自定义） */
  payerType: FeePayerRole;
  goods: string;
  /** 计费基数：订单成交金额 */
  base: number;
  rate: number;
  fee: number;
  /** 确认时调整后的金额（减免 / 调整） */
  finalFee?: number;
  state: FeeState;
  period: string;
  createdAt: string;
  confirmedAt?: string;
  paidAt?: string;
  note?: string;
  /** 平台向缴费方开具的服务费发票（仅已缴纳的服务费可开） */
  invoice?: FeeInvoice;
  logs: OpsLog[];
};

export type FeeInvoiceType = "增值税专用发票" | "增值税普通发票";
export const feeInvoiceTypes: FeeInvoiceType[] = ["增值税专用发票", "增值税普通发票"];

export type FeeInvoice = {
  no: string;
  type: FeeInvoiceType;
  /** 购方抬头（缴费方主体） */
  title: string;
  taxNo: string;
  amount: number;
  issuedAt: string;
  by: string;
  note?: string;
};

/** 服务费开票状态：仅已缴纳服务费进入开票范围 */
export type FeeInvoiceState = "toIssue" | "issued";
export const feeInvoiceStateOrder: FeeInvoiceState[] = ["toIssue", "issued"];
export const feeInvoiceStateMeta: Record<FeeInvoiceState, Meta> = {
  toIssue: { label: "待开票", cls: amber },
  issued: { label: "已开票", cls: green },
};
export function feeInvoiceState(f: ServiceFee): FeeInvoiceState | null {
  if (f.invoice) return "issued";
  return f.state === "paid" ? "toIssue" : null;
}

/** 由主体名称推导的演示用统一社会信用代码 */
export function mockTaxNo(name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `9131${String(h % 10000).padStart(4, "0")}MA1${String(h % 1000000).padStart(6, "0")}${"XABCDEFGHJK"[h % 11]}`;
}

export type FeeRule = { biz: "出售" | "出租"; rate: number; min: number; cap?: number };

const FEE_SEED_STATES: FeeState[] = ["toConfirm", "toPay", "paid", "paid", "toConfirm", "paid", "waived", "toPay", "paid", "toConfirm"];

/** 服务费按已完成 / 进入收款阶段的订单生成 */
function buildFees(rules: FeeRule[]): ServiceFee[] {
  const billable = (o: AnyOrder) => !["negotiating", "cancelled", "toDeposit", "toReconcile"].includes(o.status);
  const all = [...rentOrdersData, ...saleOrdersData].filter(billable).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return all.map((o, i) => {
    const rule = rules.find((r) => r.biz === (o.kind === "rent" ? "出租" : "出售"))!;
    const base = Math.round(settleAmount(o));
    const raw = Math.max(rule.min, Math.round((base * rule.rate) / 100));
    const fee = rule.cap ? Math.min(raw, rule.cap) : raw;
    const state = FEE_SEED_STATES[i % FEE_SEED_STATES.length];
    const createdAt = o.updatedAt;
    const payerType = defaultFeePayerRole(o);
    const payer = feePayerName(o, payerType) ?? o.seller;
    const logs: OpsLog[] = [{ at: createdAt, label: "订单进入收款阶段，系统生成服务费单", by: "系统", note: `${fmtMoney(base)} × ${rule.rate}% · 收费对象 ${payerType}` }];
    if (state !== "toConfirm") logs.push({ at: createdAt.slice(0, 10) + " 17:30", label: state === "waived" ? "运营确认：首单减免" : "运营确认服务费金额", by: OPS_BY });
    if (state === "paid") logs.push({ at: createdAt.slice(0, 10) + " 18:10", label: "缴费方从结算余额代扣缴纳", by: "系统" });
    // 已缴纳的服务费中，隔单预置一张已开具的发票，便于演示开票查询
    const invoiced = state === "paid" && i % 4 === 2;
    const invoice: FeeInvoice | undefined = invoiced
      ? {
          no: `04400${String(2400000 + i * 137).padStart(7, "0")}`,
          type: i % 8 === 2 ? "增值税普通发票" : "增值税专用发票",
          title: payer,
          taxNo: mockTaxNo(payer),
          amount: fee,
          issuedAt: createdAt.slice(0, 10) + " 18:40",
          by: OPS_BY,
          note: "平台服务费 · 全电发票",
        }
      : undefined;
    if (invoice) logs.push({ at: invoice.issuedAt, label: `运营开具服务费发票 ${invoice.no}`, by: OPS_BY, note: `${invoice.type} · ${fmtMoney(invoice.amount)}` });
    return {
      id: `FEE${o.id.slice(2)}`,
      orderId: o.id,
      kind: o.kind,
      shop: o.shop,
      payer,
      payerType,
      goods: `${o.goods.name} × ${o.quantity}${o.goods.unit}`,
      base,
      rate: rule.rate,
      fee,
      finalFee: state === "waived" ? 0 : state === "toConfirm" ? undefined : fee,
      state,
      period: createdAt.slice(0, 7),
      createdAt,
      confirmedAt: state === "toConfirm" ? undefined : createdAt.slice(0, 10) + " 17:30",
      paidAt: state === "paid" ? createdAt.slice(0, 10) + " 18:10" : undefined,
      note: state === "waived" ? "新入驻店铺首单减免" : undefined,
      invoice,
      logs,
    };
  });
}

/* ---------- 系统管理 ---------- */

export type BannedWord = { id: string; word: string; level: "拦截" | "提示"; scope: string[]; hits30d: number; createdAt: string; enabled: boolean };

const bannedSeed: BannedWord[] = [
  { id: "BW001", word: "全国最低价", level: "拦截", scope: ["商品标题", "商品描述"], hits30d: 7, createdAt: "2024-01-10", enabled: true },
  { id: "BW002", word: "假一赔十", level: "拦截", scope: ["商品描述"], hits30d: 3, createdAt: "2024-01-10", enabled: true },
  { id: "BW003", word: "国家级", level: "拦截", scope: ["商品标题", "商品描述", "店铺简介"], hits30d: 1, createdAt: "2024-01-10", enabled: true },
  { id: "BW004", word: "免税", level: "拦截", scope: ["商品描述", "议价留言"], hits30d: 2, createdAt: "2024-03-02", enabled: true },
  { id: "BW005", word: "私下交易", level: "拦截", scope: ["议价留言", "售后留言"], hits30d: 12, createdAt: "2024-03-02", enabled: true },
  { id: "BW006", word: "微信转账", level: "提示", scope: ["议价留言", "售后留言"], hits30d: 25, createdAt: "2024-03-02", enabled: true },
  { id: "BW007", word: "二手翻新", level: "提示", scope: ["商品标题", "商品描述"], hits30d: 4, createdAt: "2024-06-15", enabled: true },
  { id: "BW008", word: "无需发票", level: "提示", scope: ["商品描述", "议价留言"], hits30d: 9, createdAt: "2024-06-15", enabled: false },
];

export type SysParam = { key: string; label: string; value: string; unit?: string; desc: string; group: "订单" | "审核" | "通知" };

const paramsSeed: SysParam[] = [
  { key: "pay_timeout", label: "待付款超时自动取消", value: "72", unit: "小时", desc: "对账确认后超时未付款的订单自动取消并释放库存", group: "订单" },
  { key: "ship_timeout", label: "待发货超时预警", value: "48", unit: "小时", desc: "付款后超时未发货，订单监控标记为超时并通知商家", group: "订单" },
  { key: "receive_auto", label: "签收超时自动确认", value: "7", unit: "天", desc: "发货后买方超时未确认收货，系统自动签收", group: "订单" },
  { key: "aftersale_window", label: "售后申请期限", value: "15", unit: "天", desc: "签收后可发起售后的期限", group: "订单" },
  { key: "price_dev", label: "价格偏离预警阈值", value: "30", unit: "%", desc: "上架价格与市场参考价偏离超过阈值时提示审核", group: "审核" },
  { key: "shop_audit_sla", label: "店铺审核时限", value: "2", unit: "工作日", desc: "超时未审核的店铺申请在概览中高亮提醒", group: "审核" },
  { key: "listing_audit_sla", label: "上架审核时限", value: "1", unit: "工作日", desc: "超时未审核的上架单在概览中高亮提醒", group: "审核" },
  { key: "notify_sms", label: "短信通知", value: "开启", desc: "合同签署、付款到账、发货等关键节点短信通知", group: "通知" },
  { key: "notify_due", label: "租期到期提醒提前天数", value: "15", unit: "天", desc: "租赁到期前向承租方与出租方推送提醒", group: "通知" },
];

export type DictItem = { code: string; name: string; items: string[] };

export const dictsSeed: DictItem[] = [
  { code: "category", name: "商品类目", items: ["钢支撑", "脚手架", "盘扣", "模板", "钢模板", "铝模板", "贝雷片", "工字钢", "钢管", "围挡", "安全网", "塔吊", "施工电梯", "方木"] },
  { code: "unit", name: "计量单位", items: ["吨", "根", "片", "块", "张", "㎡", "台", "套", "米"] },
  { code: "pay_method", name: "支付方式", items: ["在线支付", "线下支付"] },
  { code: "pay_term", name: "付款条件", items: ["货款并行"] },
  { code: "invoice_type", name: "发票类型", items: ["增值税专用发票", "增值税普通发票", "电子普通发票"] },
  { code: "contract_sign", name: "合同签署方式", items: ["线上电子签", "线下纸质签"] },
];

export type Notice = { id: string; title: string; scope: string; state: "已发布" | "草稿"; publishedAt?: string; author: string };

const noticesSeed: Notice[] = [
  { id: "N20241025", title: "11 月起平台服务费率调整为出售 1.0% / 出租 2.0%", scope: "商家 / 服务商", state: "已发布", publishedAt: "2024-10-25 10:00", author: OPS_BY },
  { id: "N20241018", title: "线上电子合同签署指引（含 CA 实名认证）", scope: "全部用户", state: "已发布", publishedAt: "2024-10-18 09:30", author: OPS_BY },
  { id: "N20241028", title: "国庆后租赁到期归还高峰，请及时安排验收", scope: "商家 / 服务商", state: "草稿", author: OPS_BY },
];

/* ---------- Store ---------- */

type OpsStore = {
  shops: PlatformShop[];
  shopAudits: ShopAudit[];
  goods: PlatformGoods[];
  listingAudits: ListingAudit[];
  fees: ServiceFee[];
  deposits: MerchantDeposit[];
  feeRules: FeeRule[];
  depositRules: DepositRule[];
  banned: BannedWord[];
  params: SysParam[];
  notices: Notice[];
};

const feeRulesSeed: FeeRule[] = [
  { biz: "出售", rate: 1.0, min: 50, cap: 20_000 },
  { biz: "出租", rate: 2.0, min: 50, cap: 20_000 },
];

/** 保证金配置：按主体类型设置入驻保证金标准（一次性缴纳）、扣罚与退还规则 */
export type DepositRule = {
  ownerType: OwnerType;
  /** 入驻应缴保证金（元） */
  amount: number;
  /** 余额低于应缴额的该比例时触发补缴通知（%） */
  warnRatio: number;
  /** 补缴期限（天），逾期店铺冻结 */
  topUpDays: number;
  /** 关店后退还审核时限（工作日） */
  refundDays: number;
  /** 允许的缴纳方式 */
  methods: ("对公转账" | "在线支付")[];
  /** 单次最高扣罚金额（元），留空不限 */
  maxDeduct?: number;
  updatedAt: string;
  updatedBy: string;
  logs: OpsLog[];
};

const depositRulesSeed: DepositRule[] = [
  {
    ownerType: "商家",
    amount: depositRequired("商家"),
    warnRatio: 80,
    topUpDays: 7,
    refundDays: 15,
    methods: ["对公转账", "在线支付"],
    maxDeduct: 20_000,
    updatedAt: "2024-01-05 10:00",
    updatedBy: OPS_BY,
    logs: [{ at: "2024-01-05 10:00", label: "平台上线初始化商家保证金标准 ¥50,000.00", by: OPS_BY }],
  },
  {
    ownerType: "服务商",
    amount: depositRequired("服务商"),
    warnRatio: 80,
    topUpDays: 7,
    refundDays: 15,
    methods: ["对公转账"],
    maxDeduct: 50_000,
    updatedAt: "2024-01-05 10:00",
    updatedBy: OPS_BY,
    logs: [{ at: "2024-01-05 10:00", label: "平台上线初始化服务商保证金标准 ¥100,000.00", by: OPS_BY }],
  },
];

const store: OpsStore = {
  shops: shopsSeed,
  shopAudits: shopAuditsSeed,
  goods: goodsSeed,
  listingAudits: listingAuditsSeed,
  fees: buildFees(feeRulesSeed),
  deposits: buildDeposits(shopsSeed),
  feeRules: feeRulesSeed,
  depositRules: depositRulesSeed,
  banned: bannedSeed,
  params: paramsSeed,
  notices: noticesSeed,
};

export const ops = {
  shops: () => store.shops,
  shopAudits: () => store.shopAudits,
  goods: () => store.goods,
  listingAudits: () => store.listingAudits,
  fees: () => store.fees,
  deposits: () => store.deposits,
  feeRules: () => store.feeRules,
  depositRules: () => store.depositRules,
  banned: () => store.banned,
  params: () => store.params,
  notices: () => store.notices,
  dicts: () => dictsSeed,
};

/* ---------- 动作 ---------- */

export function setShopStatus(id: string, status: ShopStatus, note: string) {
  store.shops = store.shops.map((s) =>
    s.id === id
      ? {
          ...s,
          status,
          goodsOn: status === "frozen" || status === "closed" ? 0 : s.goodsOn,
          logs: [...s.logs, { at: stampNow(), label: status === "frozen" ? "运营冻结店铺" : status === "open" ? "运营恢复店铺营业" : "运营关闭店铺", by: OPS_BY, note }],
        }
      : s,
  );
  if (status === "frozen" || status === "closed") {
    store.goods = store.goods.map((g) =>
      g.shopId === id && g.state === "on" ? { ...g, state: "forced", updatedAt: stampNow(), logs: [...g.logs, { at: stampNow(), label: "店铺冻结，商品强制下架", by: OPS_BY }] } : g,
    );
  }
  emit();
}

export function reviewShop(id: string, pass: boolean, opinion: string, opinionFiles: string[] = []) {
  const at = stampNow();
  store.shopAudits = store.shopAudits.map((a) => (a.id === id ? { ...a, state: pass ? "approved" : "rejected", reviewedAt: at, reviewer: OPS_BY, opinion, opinionFiles } : a));
  const audit = store.shopAudits.find((a) => a.id === id)!;
  if (audit.type === "入驻开店") {
    store.shops = store.shops.map((s) =>
      s.id === audit.shopId
        ? {
            ...s,
            status: pass ? "open" : "closed",
            openedAt: pass ? at.slice(0, 10) : undefined,
            logs: [...s.logs, { at, label: pass ? "入驻审核通过，店铺开通" : "入驻审核驳回", by: OPS_BY, note: opinion }],
          }
        : s,
    );
  } else {
    store.shops = store.shops.map((s) =>
      s.id === audit.shopId ? { ...s, logs: [...s.logs, { at, label: `${audit.type}审核${pass ? "通过" : "驳回"}`, by: OPS_BY, note: opinion }] } : s,
    );
  }
  emit();
}

export function reviewListing(id: string, pass: boolean, opinion: string, opinionFiles: string[] = []) {
  const at = stampNow();
  store.listingAudits = store.listingAudits.map((a) => (a.id === id ? { ...a, state: pass ? "approved" : "rejected", reviewedAt: at, reviewer: OPS_BY, opinion, opinionFiles } : a));
  store.goods = store.goods.map((g) =>
    g.listingNo === id && g.state === "reviewing"
      ? { ...g, state: pass ? "on" : "off", updatedAt: at, logs: [...g.logs, { at, label: pass ? "上架审核通过，商品上架" : "上架审核驳回", by: OPS_BY, note: opinion }] }
      : g,
  );
  emit();
}

export function forceOffGoods(id: string, reason: string) {
  const at = stampNow();
  store.goods = store.goods.map((g) => (g.id === id ? { ...g, state: "forced", updatedAt: at, logs: [...g.logs, { at, label: "运营强制下架", by: OPS_BY, note: reason }] } : g));
  emit();
}

export function restoreGoods(id: string) {
  const at = stampNow();
  store.goods = store.goods.map((g) => (g.id === id ? { ...g, state: "on", updatedAt: at, logs: [...g.logs, { at, label: "运营恢复上架", by: OPS_BY }] } : g));
  emit();
}

export function confirmFee(id: string, v: { finalFee: number; note: string; waive: boolean; payerRole?: FeePayerRole }) {
  const at = stampNow();
  store.fees = store.fees.map((f) => {
    if (f.id !== id) return f;
    const order = [...rentOrdersData, ...saleOrdersData].find((o) => o.id === f.orderId);
    const role = v.payerRole ?? f.payerType;
    const payer = (order && feePayerName(order, role)) ?? f.payer;
    const roleChanged = role !== f.payerType;
    return {
      ...f,
      state: v.waive ? "waived" : "toPay",
      finalFee: v.waive ? 0 : v.finalFee,
      payerType: role,
      payer,
      confirmedAt: at,
      note: v.note || undefined,
      logs: [
        ...f.logs,
        ...(roleChanged ? [{ at, label: `运营调整收费对象为${role}（${payer}）`, by: OPS_BY }] : []),
        {
          at,
          label: v.waive ? "运营确认：全额减免" : v.finalFee === f.fee ? "运营确认服务费金额" : `运营确认并调整金额为 ${fmtMoney(v.finalFee)}`,
          by: OPS_BY,
          note: v.note || undefined,
        },
      ],
    };
  });
  emit();
}

/* ---------- 保证金（商家 / 服务商入驻保证金） ---------- */

export type DepositState = "paid" | "short" | "refunding" | "refunded";
export const depositStateOrder: DepositState[] = ["paid", "short", "refunding", "refunded"];
export const depositStateMeta: Record<DepositState, Meta> = {
  paid: { label: "已缴足", cls: green },
  short: { label: "待补缴", cls: amber },
  refunding: { label: "退还审核中", cls: blue },
  refunded: { label: "已退还", cls: "bg-muted text-muted-foreground ring-border" },
};

export type MerchantDeposit = {
  id: string;
  shopId: string;
  shop: string;
  owner: string;
  ownerType: OwnerType;
  /** 应缴保证金 */
  required: number;
  /** 当前余额（扣罚后） */
  balance: number;
  state: DepositState;
  paidAt?: string;
  /** 累计扣罚 */
  deducted: number;
  logs: OpsLog[];
};

/** 入驻保证金标准（函数形式以便在 store 初始化时可用） */
export function depositRequired(ownerType: OwnerType) {
  return ownerType === "服务商" ? 100_000 : 50_000;
}

function buildDeposits(shops: PlatformShop[]): MerchantDeposit[] {
  const seedStates: DepositState[] = ["paid", "short", "paid", "refunding", "paid", "refunded", "paid", "short"];
  return shops.map((s, i) => {
    const required = depositRequired(s.ownerType);
    const state = seedStates[i % seedStates.length];
    const deducted = state === "short" ? 8_000 : 0;
    const balance = state === "refunded" ? 0 : required - deducted;
    const paidAt = s.openedAt ?? s.createdAt;
    const logs: OpsLog[] = [{ at: `${paidAt} 10:00`, label: `入驻缴纳保证金 ${fmtMoney(required)}`, by: s.ownerType }];
    if (state === "short") logs.push({ at: `${TODAY} 09:20`, label: `售后纠纷判罚，从保证金扣除 ${fmtMoney(deducted)}`, by: OPS_BY, note: "余额低于应缴额，已通知补缴" });
    if (state === "refunding") logs.push({ at: `${TODAY} 11:05`, label: "店铺申请关闭并退还保证金", by: s.ownerType });
    if (state === "refunded") logs.push({ at: `${TODAY} 15:40`, label: `审核通过，原路退还 ${fmtMoney(required)}`, by: OPS_BY });
    return { id: `BZ${s.id.slice(2)}`, shopId: s.id, shop: s.name, owner: s.owner, ownerType: s.ownerType, required, balance, state, paidAt, deducted, logs };
  });
}

export function recordDepositTopUp(id: string, amount: number, ref: string) {
  const at = stampNow();
  store.deposits = store.deposits.map((d) => {
    if (d.id !== id) return d;
    const balance = d.balance + amount;
    return { ...d, balance, state: balance >= d.required ? "paid" : "short", logs: [...d.logs, { at, label: `运营登记补缴 ${fmtMoney(amount)}`, by: OPS_BY, note: ref || undefined }] };
  });
  emit();
}

export function deductDeposit(id: string, amount: number, reason: string) {
  const at = stampNow();
  store.deposits = store.deposits.map((d) => {
    if (d.id !== id) return d;
    const balance = Math.max(0, d.balance - amount);
    return { ...d, balance, deducted: d.deducted + amount, state: balance >= d.required ? "paid" : "short", logs: [...d.logs, { at, label: `运营扣罚保证金 ${fmtMoney(amount)}`, by: OPS_BY, note: reason }] };
  });
  emit();
}

export function reviewDepositRefund(id: string, approve: boolean, note: string) {
  const at = stampNow();
  store.deposits = store.deposits.map((d) =>
    d.id === id
      ? approve
        ? { ...d, state: "refunded", balance: 0, logs: [...d.logs, { at, label: `审核通过，原路退还 ${fmtMoney(d.balance)}`, by: OPS_BY, note: note || undefined }] }
        : { ...d, state: d.balance >= d.required ? "paid" : "short", logs: [...d.logs, { at, label: "退还申请被驳回", by: OPS_BY, note: note || undefined }] }
      : d,
  );
  emit();
}

export function notifyDepositTopUp(id: string) {
  const at = stampNow();
  store.deposits = store.deposits.map((d) => (d.id === id ? { ...d, logs: [...d.logs, { at, label: "运营发送补缴通知", by: OPS_BY }] } : d));
  emit();
}

export function markFeePaid(id: string, ref: string) {
  const at = stampNow();
  store.fees = store.fees.map((f) => (f.id === id ? { ...f, state: "paid", paidAt: at, logs: [...f.logs, { at, label: "运营登记线下缴纳", by: OPS_BY, note: ref }] } : f));
  emit();
}

let invoiceSeq = 0;
/** 开具服务费发票：仅已缴纳且未开票的服务费单可开 */
export function issueFeeInvoice(id: string, v: { type: FeeInvoiceType; title: string; taxNo: string; note?: string }) {
  const at = stampNow();
  invoiceSeq += 1;
  store.fees = store.fees.map((f) => {
    if (f.id !== id || f.state !== "paid" || f.invoice) return f;
    const amount = f.finalFee ?? f.fee;
    const invoice: FeeInvoice = {
      no: `04400${at.slice(0, 10).replace(/-/g, "").slice(2)}${String(invoiceSeq).padStart(3, "0")}`,
      type: v.type,
      title: v.title,
      taxNo: v.taxNo,
      amount,
      issuedAt: at,
      by: OPS_BY,
      note: v.note || undefined,
    };
    return { ...f, invoice, logs: [...f.logs, { at, label: `运营开具服务费发票 ${invoice.no}`, by: OPS_BY, note: `${v.type} · ${fmtMoney(amount)}${v.note ? ` · ${v.note}` : ""}` }] };
  });
  emit();
}

export function updateFeeRule(biz: FeeRule["biz"], patch: Partial<FeeRule>) {
  store.feeRules = store.feeRules.map((r) => (r.biz === biz ? { ...r, ...patch } : r));
  emit();
}

/** 修改保证金配置：金额变更仅对变更后新入驻的店铺生效，已缴纳店铺的应缴额同步调整并按差额生成补缴 / 退还 */
export function updateDepositRule(ownerType: OwnerType, patch: Partial<Omit<DepositRule, "ownerType" | "logs" | "updatedAt" | "updatedBy">>, note: string) {
  const at = stampNow();
  store.depositRules = store.depositRules.map((r) => {
    if (r.ownerType !== ownerType) return r;
    const amountChanged = patch.amount !== undefined && patch.amount !== r.amount;
    const label = amountChanged ? `调整${ownerType}保证金标准 ${fmtMoney(r.amount)} → ${fmtMoney(patch.amount!)}` : `修改${ownerType}保证金规则`;
    return { ...r, ...patch, updatedAt: at, updatedBy: OPS_BY, logs: [{ at, label, by: OPS_BY, note }, ...r.logs] };
  });
  if (patch.amount !== undefined) {
    const required = patch.amount;
    store.deposits = store.deposits.map((d) => {
      if (d.ownerType !== ownerType || d.state === "refunded" || d.state === "refunding") return d;
      if (d.required === required) return d;
      const state: DepositState = d.balance >= required ? "paid" : "short";
      return { ...d, required, state, logs: [...d.logs, { at, label: `平台调整应缴保证金为 ${fmtMoney(required)}`, by: OPS_BY, note: state === "short" ? "余额低于新标准，已通知补缴" : undefined }] };
    });
  }
  emit();
}

export function addBannedWord(v: Omit<BannedWord, "id" | "hits30d" | "createdAt" | "enabled">) {
  store.banned = [{ ...v, id: `BW${String(store.banned.length + 1).padStart(3, "0")}`, hits30d: 0, createdAt: TODAY, enabled: true }, ...store.banned];
  emit();
}

export function toggleBannedWord(id: string) {
  store.banned = store.banned.map((b) => (b.id === id ? { ...b, enabled: !b.enabled } : b));
  emit();
}

export function removeBannedWord(id: string) {
  store.banned = store.banned.filter((b) => b.id !== id);
  emit();
}

export function updateParam(key: string, value: string) {
  store.params = store.params.map((p) => (p.key === key ? { ...p, value } : p));
  emit();
}

export function publishNotice(id: string) {
  store.notices = store.notices.map((n) => (n.id === id ? { ...n, state: "已发布", publishedAt: stampNow() } : n));
  emit();
}

/* ---------- 订单监控 ---------- */

export type OrderFlag = "overdue" | "stalled" | "dispute" | "highValue";
export const orderFlagMeta: Record<OrderFlag, Meta> = {
  overdue: { label: "租期逾期", cls: red },
  stalled: { label: "长时间未流转", cls: amber },
  dispute: { label: "售后纠纷", cls: "bg-rose-50 text-rose-700 ring-rose-200" },
  highValue: { label: "大额订单", cls: blue },
};

export type MonitorRow = {
  id: string;
  order: AnyOrder;
  kind: "rent" | "sale";
  statusLabel: string;
  statusCls: string;
  /** 执行中订单的对账 / 付款 / 发货进度（货款并行） */
  progress: string;
  amount: number;
  collector: string;
  source: "自营" | "服务商代理";
  flags: OrderFlag[];
  idleDays: number;
};

export function monitorRows(): MonitorRow[] {
  const stalledAfter = Number(store.params.find((p) => p.key === "ship_timeout")?.value ?? 48) / 24;
  return [...rentOrdersData, ...saleOrdersData]
    .map((o) => {
      const amount = Math.round(settleAmount(o));
      const idleDays = Math.max(0, daysBetween(o.updatedAt.slice(0, 10), TODAY));
      const flags: OrderFlag[] = [];
      if (o.kind === "rent") {
        const r = o as RentOrder;
        if (r.status === "renting" && daysBetween(TODAY, r.dueDate) < 0) flags.push("overdue");
      }
      if (o.status === "afterSale") flags.push("dispute");
      if (!["done", "cancelled", "renting", "negotiating", "afterSale"].includes(o.status) && idleDays > Math.max(3, stalledAfter)) flags.push("stalled");
      if (amount >= 500_000) flags.push("highValue");
      // 列表状态与用户工作台保持一致：待对账 / 付款 / 发货 / 收货 / 租赁中统一归为「执行中」，并展示三线进度
      const meta =
        o.kind === "rent"
          ? rentListStatusMeta[rentListStatusOf((o as RentOrder).status)]
          : saleListStatusMeta[saleListStatusOf((o as SaleOrder).status)];
      const progress =
        o.kind === "rent"
          ? isRentExecuting(o as RentOrder) ? rentProgressText(o as RentOrder).join(" · ") : ""
          : isSaleExecuting(o as SaleOrder) ? saleProgressText(o as SaleOrder).join(" · ") : "";
      return {
        id: o.id,
        order: o,
        kind: o.kind,
        statusLabel: meta.label,
        statusCls: meta.className,
        progress,
        amount,
        collector: o.provider ?? o.seller,
        source: o.provider ? "服务商代理" : "自营",
        flags,
        idleDays,
      } as MonitorRow;
    })
    .sort((a, b) => b.flags.length - a.flags.length || b.order.updatedAt.localeCompare(a.order.updatedAt));
}

/* ---------- 概览 ---------- */

export function opsOverview() {
  const rows = monitorRows();
  const active = rows.filter((r) => !["done", "cancelled"].includes(r.order.status));
  const gmv = rows.filter((r) => r.order.status !== "cancelled").reduce((s, r) => s + r.amount, 0);
  const fees = store.fees;
  const month = TODAY.slice(0, 7);
  const feeMonth = fees.filter((f) => f.period === month && f.state !== "waived").reduce((s, f) => s + (f.finalFee ?? f.fee), 0);
  return {
    gmv,
    orders: rows.length,
    activeOrders: active.length,
    abnormal: rows.filter((r) => r.flags.some((f) => f !== "highValue")).length,
    shopsOpen: store.shops.filter((s) => s.status === "open").length,
    shopsPending: store.shopAudits.filter((a) => a.state === "pending").length,
    goodsOn: store.goods.filter((g) => g.state === "on").length,
    listingsPending: store.listingAudits.filter((a) => a.state === "pending").length,
    feeMonth,
    feeToConfirm: fees.filter((f) => f.state === "toConfirm").length,
    feeToPay: fees.filter((f) => f.state === "toPay").reduce((s, f) => s + (f.finalFee ?? f.fee), 0),
    rentShare: Math.round((rows.filter((r) => r.kind === "rent").length / Math.max(1, rows.length)) * 100),
    bySource: {
      self: rows.filter((r) => r.source === "自营").length,
      agent: rows.filter((r) => r.source === "服务商代理").length,
    },
  };
}

/** 最近 8 周 GMV / 订单趋势（示意数据，以当前订单量为基准） */
export const weeklyTrend = [
  { week: "09-02", gmv: 68, orders: 21 },
  { week: "09-09", gmv: 74, orders: 24 },
  { week: "09-16", gmv: 61, orders: 19 },
  { week: "09-23", gmv: 88, orders: 27 },
  { week: "09-30", gmv: 52, orders: 15 },
  { week: "10-07", gmv: 96, orders: 31 },
  { week: "10-14", gmv: 109, orders: 35 },
  { week: "10-21", gmv: 124, orders: 38 },
];

/** 近 30 天类目成交 TOP10（万元） */
export const categoryTop = [
  { name: "钢支撑", gmv: 386, share: 31 },
  { name: "塔吊", gmv: 178, share: 14 },
  { name: "脚手架", gmv: 132, share: 11 },
  { name: "施工电梯", gmv: 84, share: 7 },
  { name: "工字钢", gmv: 82, share: 7 },
  { name: "模板", gmv: 78, share: 6 },
  { name: "贝雷片", gmv: 67, share: 5 },
  { name: "盘扣", gmv: 66, share: 5 },
  { name: "钢模板", gmv: 46, share: 4 },
  { name: "围挡", gmv: 38, share: 3 },
];
