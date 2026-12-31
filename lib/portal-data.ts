/** 门户首页与商品详情使用的展示数据（与工作台订单 / 上架单中的商品编码保持一致） */

export type PortalBiz = "rent" | "sale";

/** 商品规格（SKU） */
export type PortalSpec = {
  /** 规格编码，全站唯一 */
  code: string;
  spec: string;
  price: number;
  marketPrice?: number;
  stock: number;
  deposit?: number;
};

export type PortalGoods = {
  id: string;
  /** 物料编码（主数据） */
  materialCode: string;
  /** 所属分类编码（对应 portalCategories.code） */
  category: string;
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
  /** 出售起订量（出租不设最短租期，起订量见 minRentQty） */
  minQty: number;
  /** 出租押金（元/单位） */
  deposit?: number;
  /** 出租起订量（单位数量） */
  minRentQty?: number;
  /** 多规格商品：各规格独立定价与库存；未设置时商品本身即唯一规格 */
  specs?: PortalSpec[];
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
    materialCode: "0000390905",
    category: "0000390905",
    biz: "rent",
    name: "铝合金模板系统",
    spec: "65 系列 · 标准板 / 非标板 / 阴角模",
    unit: "㎡",
    image: "/images/goods-aluminum-formwork.png",
    price: 1.6,
    marketPrice: 1.9,
    stock: 18000,
    minQty: 90,
    deposit: 60,
    minRentQty: 500,
    specs: [
      { code: "G-R-001-01", spec: "65 系列 · 标准板 400×1200", price: 1.6, marketPrice: 1.9, stock: 12000, deposit: 60 },
      { code: "G-R-001-02", spec: "65 系列 · 非标板 300×1200", price: 1.8, marketPrice: 2.1, stock: 4200, deposit: 66 },
      { code: "G-R-001-03", spec: "65 系列 · 阴角模 150×150×1200", price: 2.2, marketPrice: 2.6, stock: 1800, deposit: 80 },
    ],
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
      "多规格可组合下单，租期在进货单中按规格分别设置，到期可续租；归还时按合同约定验收损耗。",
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
    materialCode: "0000410101",
    category: "0000410101",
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
    minRentQty: 5,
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
    materialCode: "0000410102",
    category: "0000410101",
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
    minRentQty: 20,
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
    materialCode: "0000390911",
    category: "0000390905",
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
    materialCode: "0000120311",
    category: "0000120311",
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
    materialCode: "0000210101",
    category: "0000210101",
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
  /** 店铺封面图 */
  image: string;
  /** 所属公司 */
  company: string;
  contact: string;
  phone: string;
  /** 开店时间 */
  since: string;
  /** 已缴纳的店铺保证金（元），未缴纳 / 未公示时为空 */
  deposit?: number;
  intro: string;
  /** 服务承诺 */
  promises: string[];
};

export const portalShops: PortalShop[] = [
  {
    name: "中建三局华东物资租赁店",
    kind: "自营",
    location: "上海",
    goodsCount: 42,
    dealCount: 1280,
    rating: 4.9,
    main: "铝模 · 钢支撑 · 爬架",
    image: "/images/shop-aluminum-yard.png",
    company: "中建三局集团有限公司华东物资分公司",
    contact: "王建国",
    phone: "021-6688 1234",
    since: "2021-03",
    deposit: 50000,
    intro: "依托集团华东区域项目周转物资池，提供铝合金模板、钢支撑、爬架等周转材料的租赁与回收服务，库存集中在上海、苏州、嘉兴三个物资基地，支持区域内 48 小时到场。",
    promises: ["平台托管押金", "48 小时到场", "退场免费清点", "在线签约"],
  },
  {
    name: "华东建材直销店",
    kind: "自营",
    location: "浙江嘉兴",
    goodsCount: 68,
    dealCount: 2360,
    rating: 4.8,
    main: "模板 · 安全防护用品",
    image: "/images/shop-materials-warehouse.png",
    company: "华东建材供应链有限公司",
    contact: "李敏",
    phone: "0573-8266 5588",
    since: "2020-11",
    deposit: 50000,
    intro: "专注建筑模板与安全防护用品直销，厂家直供、批量议价，为施工单位提供一站式耗材配送。",
    promises: ["厂家直供", "批量议价", "含税开票", "次日发货"],
  },
  {
    name: "苏州分公司模板租赁店",
    kind: "委托",
    location: "江苏苏州",
    goodsCount: 23,
    dealCount: 410,
    rating: 4.7,
    main: "盘扣架 · 木模板",
    image: "/images/shop-scaffold-yard.png",
    company: "中建三局集团有限公司苏州分公司",
    contact: "张磊",
    phone: "0512-6523 7788",
    since: "2022-06",
    deposit: 100000,
    intro: "分公司退场周转材料委托平台代运营，盘扣脚手架与木模板现货充足，支持按吨 / 按套灵活起租。",
    promises: ["平台代运营", "现货充足", "灵活起租"],
  },
  {
    name: "南京周转材料处置店",
    kind: "委托",
    location: "江苏南京",
    goodsCount: 15,
    dealCount: 96,
    rating: 4.6,
    main: "退场物资处置",
    image: "/images/shop-recycle-yard.png",
    company: "中建三局集团有限公司南京分公司",
    contact: "赵婷",
    phone: "025-8466 9900",
    since: "2023-02",
    deposit: 100000,
    intro: "项目退场周转材料集中处置，钢管、扣件、方木等按批次打包出售，支持现场看货。",
    promises: ["现场看货", "按批次出售", "价格透明"],
  },
  {
    name: "武汉钢材型材供应店",
    kind: "自营",
    location: "湖北武汉",
    goodsCount: 57,
    dealCount: 1740,
    rating: 4.8,
    main: "H型钢 · 槽钢 · 螺纹钢",
    image: "/images/shop-steel-depot.png",
    company: "中建三局钢材供应链有限公司",
    contact: "陈强",
    phone: "027-8755 3366",
    since: "2021-09",
    intro: "型钢、螺纹钢等建筑钢材现货供应，与武钢、鄂钢建立长期直供渠道，支持加工配送。",
    promises: ["钢厂直供", "加工配送", "质保书随货"],
  },
  {
    name: "合肥临建板房租赁店",
    kind: "委托",
    location: "安徽合肥",
    goodsCount: 19,
    dealCount: 320,
    rating: 4.7,
    main: "箱式房 · 岗亭 · 围挡",
    image: "/images/shop-modular-house.png",
    company: "合肥临建设施租赁有限公司",
    contact: "周海",
    phone: "0551-6288 1177",
    since: "2022-10",
    deposit: 100000,
    intro: "箱式房、岗亭、围挡等临建设施租赁，含运输、吊装与安装，适配各类项目驻地建设需求。",
    promises: ["含运输吊装", "安装到位", "按月计租"],
  },
];

export const portalCategories = [
  { code: "0000390905", name: "模板体系", count: 128 },
  { code: "0000410101", name: "脚手架 · 支撑", count: 96 },
  { code: "0000120311", name: "钢材 · 型材", count: 74 },
  { code: "0000210101", name: "安全防护", count: 52 },
  { code: "0000130501", name: "机械设备", count: 31 },
  { code: "0000410110", name: "临建 · 板房", count: 18 },
];

/** 起止日期之间的天数（含首尾），无效时返回 0 */
export function rentDaysBetween(start?: string, end?: string): number {
  if (!start || !end) return 0;
  const d = Math.round((new Date(end).getTime() - new Date(start).getTime()) / 86400000) + 1;
  return d > 0 ? d : 0;
}

/** 租期是否有效：起止日期均已填写且结束不早于开始 */
export function validRentTerm(start?: string, end?: string): boolean {
  return Boolean(start && end && start <= end);
}

/** 由起租日期与天数推算到期日期（含首尾） */
export function rentEndFrom(start: string, days: number): string {
  const t = new Date(start);
  t.setDate(t.getDate() + Math.max(1, days) - 1);
  return t.toISOString().slice(0, 10);
}

/** 商品的全部规格；单规格商品返回商品自身 */
export function goodsSpecs(g: PortalGoods): PortalSpec[] {
  return g.specs?.length
    ? g.specs
    : [{ code: g.id, spec: g.spec, price: g.price, marketPrice: g.marketPrice, stock: g.stock, deposit: g.deposit }];
}

/** 进货单条目的唯一键（规格编码优先） */
export const purchaseKey = (it: Pick<PurchaseItem, "goodsId" | "specCode">) => it.specCode ?? it.goodsId;

/** 进货单条目（买/租方在门户挑选、尚未下单的商品） */
export type PurchaseItem = {
  goodsId: string;
  /** 多规格商品所选规格编码 */
  specCode?: string;
  qty: number;
  /** 出租：租期天数（与起止日期联动，可单独修改） */
  days?: number;
  /** 出租：起租日期 */
  start?: string;
  /** 出租：到期日期 */
  end?: string;
  addedAt: string;
};

export const initialPurchaseList: PurchaseItem[] = [
  { goodsId: "G-S-001", qty: 800, addedAt: "2024-11-04 09:05" },
  { goodsId: "G-S-003", qty: 400, addedAt: "2024-11-04 09:12" },
  { goodsId: "G-S-002", qty: 20, addedAt: "2024-11-04 10:30" },
  { goodsId: "G-R-003", qty: 6000, days: 120, start: "2027-01-05", end: "2027-05-04", addedAt: "2024-11-03 15:20" },
  { goodsId: "G-R-001", specCode: "G-R-001-01", qty: 1200, days: 90, start: "2027-01-05", end: "2027-04-04", addedAt: "2024-11-03 16:02" },
  { goodsId: "G-R-001", specCode: "G-R-001-03", qty: 600, days: 45, start: "2027-01-10", end: "2027-02-23", addedAt: "2024-11-03 16:05" },
  { goodsId: "G-R-002", qty: 8, days: 60, start: "2027-01-05", end: "2027-03-05", addedAt: "2024-11-03 16:40" },
];

/** 收货地址（买/租方地址簿） */
export type PortalAddress = {
  id: string;
  name: string;
  phone: string;
  region: string;
  detail: string;
  tag?: string;
  isDefault?: boolean;
};

export const portalAddresses: PortalAddress[] = [
  {
    id: "ADDR-01",
    name: "王建国",
    phone: "138 0013 8000",
    region: "上海市 / 市辖区 / 浦东新区",
    detail: "张江镇科苑路 88 号 · 张江科学城 A3 地块项目部 3 号门",
    tag: "项目部",
    isDefault: true,
  },
  {
    id: "ADDR-02",
    name: "李明",
    phone: "139 1234 5678",
    region: "江苏省 / 苏州市 / 工业园区",
    detail: "星湖街 328 号 · 苏州地铁 6 号线 3 标段材料堆场",
    tag: "工地",
  },
  {
    id: "ADDR-03",
    name: "赵磊",
    phone: "136 5566 7788",
    region: "北京市 / 市辖区 / 东城区",
    detail: "东直门南大街 9 号 · 城市更新配套项目 2 号库房",
  },
  {
    id: "ADDR-04",
    name: "陈晓",
    phone: "137 2468 1357",
    region: "浙江省 / 杭州市 / 西湖区",
    detail: "文三路 199 号 · 西溪综合体项目东侧临时仓库",
  },
];

/** 当前登录的买方 / 承租方主体 */
export const portalBuyer = {
  company: "中建三局第一建设工程有限责任公司",
  creditCode: "91420100177684032X",
  project: "上海浦东张江科学城 A3 地块项目",
  contact: "王建国",
  phone: "138 0013 8000",
};

export const portalStats = {
  shops: 312,
  goods: 4860,
  deals: 18600,
  gmv: "6.2 亿",
};

export function fmtCny(n: number) {
  return n.toLocaleString("zh-CN", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
}

/* ---------------- 首页分类楼层 ---------------- */

export type FloorItem = {
  id: string;
  name: string;
  /** 所属子类 */
  sub: string;
  biz: PortalBiz;
  shop: string;
  price: number;
  unit: string;
  image: string;
};

export type PortalFloor = {
  code: string;
  title: string;
  /** 左侧导航背景图 */
  image: string;
  subs: string[];
  items: FloorItem[];
};

export const portalFloors: PortalFloor[] = [
  {
    code: "shoring",
    title: "支护类",
    image: "/images/floor-shoring-bg.png",
    subs: ["钢板桩", "钢支撑", "格构柱", "钢围檩", "钢护筒", "边支梁", "加固梁", "内棱发护板"],
    items: [
      { id: "F-SH-01", name: "U型钢板桩", sub: "钢板桩", biz: "sale", shop: "武汉钢材型材供应店", price: 130, unit: "米", image: "/images/floor-sheet-pile.png" },
      { id: "F-SH-02", name: "格构柱", sub: "格构柱", biz: "sale", shop: "武汉钢材型材供应店", price: 7.5, unit: "吨", image: "/images/floor-lattice-column.png" },
      { id: "F-SH-03", name: "螺旋钢管桩", sub: "钢护筒", biz: "sale", shop: "华东建材直销店", price: 1.2, unit: "根", image: "/images/floor-screw-pile.png" },
      { id: "F-SH-04", name: "贝雷支架", sub: "边支梁", biz: "sale", shop: "南京周转材料处置店", price: 130, unit: "片", image: "/images/floor-bailey-frame.png" },
      { id: "F-SH-05", name: "钢支撑", sub: "钢支撑", biz: "sale", shop: "武汉钢材型材供应店", price: 7.5, unit: "吨", image: "/images/goods-steel-strut.png" },
      { id: "F-SH-06", name: "钢围檩", sub: "钢围檩", biz: "sale", shop: "武汉钢材型材供应店", price: 1.2, unit: "米", image: "/images/floor-steel-waler.png" },
      { id: "F-SH-11", name: "U型钢板桩（租）", sub: "钢板桩", biz: "rent", shop: "中建三局华东物资租赁店", price: 0.65, unit: "米/天", image: "/images/floor-sheet-pile.png" },
      { id: "F-SH-12", name: "钢支撑", sub: "钢支撑", biz: "rent", shop: "中建三局华东物资租赁店", price: 0.08, unit: "根/天", image: "/images/goods-steel-strut.png" },
      { id: "F-SH-13", name: "格构柱（租）", sub: "格构柱", biz: "rent", shop: "苏州分公司模板租赁店", price: 0.12, unit: "吨/天", image: "/images/floor-lattice-column.png" },
      { id: "F-SH-14", name: "贝雷支架（租）", sub: "边支梁", biz: "rent", shop: "南京周转材料处置店", price: 1.8, unit: "片/天", image: "/images/floor-bailey-frame.png" },
      { id: "F-SH-15", name: "钢围檩（租）", sub: "钢围檩", biz: "rent", shop: "中建三局华东物资租赁店", price: 0.06, unit: "米/天", image: "/images/floor-steel-waler.png" },
      { id: "F-SH-16", name: "螺旋钢管桩（租）", sub: "钢护筒", biz: "rent", shop: "合肥临建板房租赁店", price: 0.3, unit: "根/天", image: "/images/floor-screw-pile.png" },
    ],
  },
];

export function priceUnit(g: PortalGoods) {
  return g.biz === "rent" ? `元/${g.unit}/天` : `元/${g.unit}`;
}
