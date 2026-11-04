/** 门户首页与商品详情使用的展示数据（与工作台订单 / 上架单中的商品编码保持一致） */

export type PortalBiz = "rent" | "sale";

export type PortalGoods = {
  id: string;
  biz: PortalBiz;
  name: string;
  spec: string;
  unit: string;
  image: string;
  /** 出售：含税单价（元/单位）；出租：含税日租金（元/单位/天） */
  price: number;
  /** 市场参考价，用于展示优惠幅度 */
  marketPrice?: number;
  /** 可售 / 可租数量 */
  stock: number;
  /** 出售起订量 / 出租最短租期（天） */
  minQty: number;
  /** 出租押金（元/单位） */
  deposit?: number;
  taxRate: string;
  shop: string;
  shopKind: "自营" | "委托";
  location: string;
  /** 是否支持议价 */
  bargainable: boolean;
  tags: string[];
  /** 累计成交 */
  dealCount: number;
  description: string[];
  /** 规格参数 */
  params: [string, string][];
};

export const portalGoods: PortalGoods[] = [
  {
    id: "G-R-001",
    biz: "rent",
    name: "铝合金模板系统",
    spec: "65 系列 · 标准板 400×1200",
    unit: "㎡",
    image: "/images/goods-aluminum-formwork.png",
    price: 1.6,
    marketPrice: 1.9,
    stock: 18000,
    minQty: 90,
    deposit: 60,
    taxRate: "13%",
    shop: "中建三局华东物资租赁店",
    shopKind: "自营",
    location: "上海 · 嘉定",
    bargainable: true,
    tags: ["整层配套", "含配模深化", "送货上门"],
    dealCount: 126,
    description: [
      "整层配套供应，含背楞、斜撑、销钉销片，支持按施工图纸配模深化。",
      "周转次数 ≥ 150 次，板面平整度 ≤ 2mm，可直接用于清水混凝土。",
      "最短租期 90 天，到期可续租；归还时按合同约定验收损耗。",
    ],
    params: [
      ["材质", "6061-T6 铝合金"],
      ["板厚", "4.0mm"],
      ["标准板规格", "400 × 1200mm"],
      ["承载能力", "60kN/㎡"],
      ["出厂年份", "2023"],
      ["成新率", "9 成新"],
    ],
  },
  {
    id: "G-R-002",
    biz: "rent",
    name: "盘扣式钢管支撑架",
    spec: "Q355 · 立杆 60×3.2 · 热镀锌",
    unit: "吨",
    image: "/images/goods-ringlock.png",
    price: 12,
    marketPrice: 14,
    stock: 860,
    minQty: 60,
    deposit: 2800,
    taxRate: "13%",
    shop: "苏州分公司模板租赁店",
    shopKind: "委托",
    location: "江苏 · 苏州",
    bargainable: true,
    tags: ["热镀锌", "带检测报告", "可提供搭设方案"],
    dealCount: 58,
    description: [
      "承插型盘扣式钢管支撑架，立杆、横杆、斜杆、可调托撑配套齐全。",
      "全部构件热镀锌处理，附第三方检测报告及产品合格证。",
      "可按工程需要提供模板支撑体系搭设方案与现场技术交底。",
    ],
    params: [
      ["材质", "Q355B"],
      ["立杆规格", "Φ60 × 3.2mm"],
      ["横杆规格", "Φ48 × 2.5mm"],
      ["表面处理", "热浸镀锌"],
      ["出厂年份", "2022"],
      ["成新率", "8.5 成新"],
    ],
  },
  {
    id: "G-R-003",
    biz: "rent",
    name: "钢支撑 · 独立可调钢支柱",
    spec: "Φ48 · 调节范围 1.8–3.5m",
    unit: "根",
    image: "/images/goods-steel-strut.png",
    price: 0.08,
    marketPrice: 0.1,
    stock: 25000,
    minQty: 30,
    deposit: 25,
    taxRate: "13%",
    shop: "中建三局华东物资租赁店",
    shopKind: "自营",
    location: "上海 · 嘉定",
    bargainable: true,
    tags: ["量大从优", "随到随租"],
    dealCount: 212,
    description: [
      "独立可调钢支柱，配套顶托与底座，适用于梁板模板支撑。",
      "承载力 ≥ 20kN，调节螺母润滑良好，无弯曲变形。",
      "单批次 5000 根以上可协商日租金。",
    ],
    params: [
      ["材质", "Q235"],
      ["外管规格", "Φ48 × 2.5mm"],
      ["调节范围", "1.8 – 3.5m"],
      ["承载力", "≥ 20kN"],
      ["成新率", "8 成新"],
    ],
  },
  {
    id: "G-S-001",
    biz: "sale",
    name: "覆膜竹胶合板模板",
    spec: "1220×2440×15mm · 黑膜",
    unit: "张",
    image: "/images/goods-bamboo-plywood.png",
    price: 128,
    marketPrice: 145,
    stock: 3200,
    minQty: 100,
    taxRate: "13%",
    shop: "华东建材直销店",
    shopKind: "自营",
    location: "浙江 · 嘉兴",
    bargainable: true,
    tags: ["全新未拆", "厂家直发", "可开专票"],
    dealCount: 340,
    description: [
      "全新覆膜竹胶合板，周转次数 ≥ 8 次，表面酚醛覆膜，脱模光洁。",
      "含水率 ≤ 12%，静曲强度 ≥ 55MPa，附质检报告。",
      "100 张起订，整车（约 800 张）发货运费另议。",
    ],
    params: [
      ["规格", "1220 × 2440 × 15mm"],
      ["面层", "黑色酚醛覆膜"],
      ["芯材", "竹帘 + 竹席"],
      ["含水率", "≤ 12%"],
      ["产地", "浙江嘉兴"],
    ],
  },
  {
    id: "G-S-002",
    biz: "sale",
    name: "脚手架钢管（二手）",
    spec: "Φ48.3×3.6 · 6m · 镀锌",
    unit: "吨",
    image: "/images/goods-scaffold-tube.png",
    price: 3650,
    marketPrice: 4100,
    stock: 420,
    minQty: 10,
    taxRate: "13%",
    shop: "南京周转材料处置店",
    shopKind: "委托",
    location: "江苏 · 南京",
    bargainable: true,
    tags: ["项目退场处置", "8 成新", "可看货"],
    dealCount: 37,
    description: [
      "项目退场周转钢管批量处置，已除锈校直，壁厚实测 ≥ 3.4mm。",
      "支持到场看货验货，按实际过磅重量结算。",
      "10 吨起售，整批（420 吨）购买价格可议。",
    ],
    params: [
      ["规格", "Φ48.3 × 3.6mm"],
      ["长度", "6m 为主，少量 3m / 4m"],
      ["表面处理", "热镀锌"],
      ["成新率", "8 成新"],
      ["存放地", "南京江宁堆场"],
    ],
  },
  {
    id: "G-S-003",
    biz: "sale",
    name: "阻燃密目安全网",
    spec: "1.8×6m · 2000 目 · 绿色",
    unit: "张",
    image: "/images/goods-safety-net.png",
    price: 23,
    marketPrice: 26,
    stock: 12000,
    minQty: 200,
    taxRate: "13%",
    shop: "华东建材直销店",
    shopKind: "自营",
    location: "浙江 · 嘉兴",
    bargainable: false,
    tags: ["阻燃 A 级", "现货"],
    dealCount: 510,
    description: [
      "高密度聚乙烯阻燃密目网，符合 GB 5725 标准，附阻燃检测报告。",
      "单张 1.8 × 6m，2000 目，绿色，抗冲击、耐老化。",
      "现货充足，200 张起订，次日发货。",
    ],
    params: [
      ["规格", "1.8 × 6m"],
      ["目数", "2000 目"],
      ["阻燃等级", "A 级"],
      ["颜色", "绿色"],
    ],
  },
];

export type PortalShop = {
  name: string;
  kind: "自营" | "委托";
  location: string;
  goodsCount: number;
  dealCount: number;
  rating: number;
  /** 主营 */
  main: string;
};

export const portalShops: PortalShop[] = [
  { name: "中建三局华东物资租赁店", kind: "自营", location: "上海", goodsCount: 42, dealCount: 1280, rating: 4.9, main: "铝模 · 钢支撑 · 爬架" },
  { name: "华东建材直销店", kind: "自营", location: "浙江嘉兴", goodsCount: 68, dealCount: 2360, rating: 4.8, main: "模板 · 安全防护用品" },
  { name: "苏州分公司模板租赁店", kind: "委托", location: "江苏苏州", goodsCount: 23, dealCount: 410, rating: 4.7, main: "盘扣架 · 木模板" },
  { name: "南京周转材料处置店", kind: "委托", location: "江苏南京", goodsCount: 15, dealCount: 96, rating: 4.6, main: "退场物资处置" },
];

/** 左侧分类导航：一级分类 + 热门子类 */
export const portalCategories = [
  { code: "0000390905", name: "模板类", subs: ["铝合金模板", "箱梁模板"], count: 128 },
  { code: "0000410102", name: "支护类", subs: ["钢板桩", "格构柱"], count: 64 },
  { code: "0000410101", name: "支架类", subs: ["抱箍", "钢管", "扣件"], count: 96 },
  { code: "0000410105", name: "贝雷类", subs: ["贝雷片", "贝雷销"], count: 22 },
  { code: "0000120401", name: "轨道类", subs: ["钢轨", "鱼尾板", "道岔"], count: 15 },
  { code: "0000120311", name: "型钢类", subs: ["工字钢", "H型钢", "C型钢"], count: 74 },
  { code: "0000130601", name: "隧道工装类", subs: ["装药台车", "二衬台"], count: 12 },
  { code: "0000130701", name: "造桥机类", subs: ["铁路智能架梁造桥机"], count: 6 },
  { code: "0000150101", name: "电力电缆类", subs: ["钢芯电缆", "铝芯"], count: 40 },
  { code: "0000410110", name: "临建类", subs: ["箱式房", "岗亭", "围挡"], count: 18 },
  { code: "0000210101", name: "其他材料", subs: ["走道板", "防护栏杆"], count: 52 },
];

/** 特色专区：限时特惠 / 专题货源，按参考布局排成 5 格 */
export const portalFeatures = [
  { id: "f1", title: "铝合金模板 · 千平项目直租专场", sub: "日租低至 ¥1.3/㎡", image: "/images/goods-aluminum-formwork.png", goodsId: "G-R-001" },
  { id: "f2", title: "盘扣脚手架 · 现货 6 万米", sub: "免租期 7 天", image: "/images/goods-ringlock.png", goodsId: "G-R-002" },
  { id: "f3", title: "钢支撑 · 基坑支护整体方案", sub: "含进出场运输", image: "/images/goods-steel-strut.png", goodsId: "G-R-003" },
  { id: "f4", title: "竹胶板 · 工厂直发", sub: "满 500 张 95 折", image: "/images/goods-bamboo-plywood.png", goodsId: "G-S-001" },
  { id: "f5", title: "安全密目网 · 消防阻燃", sub: "当日发货", image: "/images/goods-safety-net.png", goodsId: "G-S-003" },
];

/** 首屏轮播 */
export const portalBanners = [
  { id: "b1", image: "/images/portal-banner-main.png", title: "直购直租", sub: "项目周转物资集采商城" },
  { id: "b2", image: "/images/portal-banner-promo.png", title: "工程建材一站式集采", sub: "直通央企项目好货源" },
];

/** 进货单条目（买/租方在门户挑选、尚未下单的商品） */
export type PurchaseItem = {
  goodsId: string;
  qty: number;
  /** 出租：租期（天） */
  days?: number;
  addedAt: string;
};

export const initialPurchaseList: PurchaseItem[] = [
  { goodsId: "G-R-003", qty: 6000, days: 120, addedAt: "2024-11-03 15:20" },
  { goodsId: "G-S-001", qty: 800, addedAt: "2024-11-04 09:05" },
];

export const portalStats = {
  shops: 312,
  goods: 4860,
  deals: 18600,
  gmv: "6.2 亿",
};

export function fmtCny(n: number) {
  return n.toLocaleString("zh-CN", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
}

export function priceUnit(g: PortalGoods) {
  return g.biz === "rent" ? `元/${g.unit}/天` : `元/${g.unit}`;
}
