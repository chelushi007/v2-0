import { useSyncExternalStore } from "react";

export type EntrustBizType = "sale" | "rent";
export type EntrustStatus = "pending" | "accepted" | "returned";

/**
 * 服务商收益方式：
 * - markup：服务商在委托价基础上加价对外销售 / 出租，差价为服务商收益，商家按委托价结算；
 * - serviceFee：服务商按委托方原价（委托价）上架，按成交金额 × 服务费率向商家收取服务费。
 */
export type EntrustFeeMode = "markup" | "serviceFee";

export const feeModeMeta: Record<EntrustFeeMode, { label: string; short: string; desc: string }> = {
  markup: { label: "允许加价", short: "加价", desc: "服务商在委托价基础上加价上架，差价为服务商收益" },
  serviceFee: { label: "收取服务费", short: "服务费", desc: "服务商按委托价原价上架，按成交金额 × 服务费率收取服务费" },
};

/** 委托单上与服务商收益方式相关的约定 */
export type EntrustFeeTerms = {
  /** 商家允许服务商采用的收益方式（至少一种） */
  feeModes: EntrustFeeMode[];
  /** 允许加价时的加价幅度上限（%），服务商上架加价不得超过该比例 */
  markupLimit?: number;
  /** 允许收取服务费时的服务费率（%） */
  serviceFeeRate?: number;
};

/** 收益方式约定的简短描述，列表 / 详情共用 */
export function feeTermsText(t: EntrustFeeTerms) {
  return t.feeModes
    .map((m) =>
      m === "markup"
        ? `加价 ≤ ${t.markupLimit ?? 0}%`
        : `服务费率 ${t.serviceFeeRate ?? 0}%`,
    )
    .join(" / ");
}

/** 委托单中某个规格的委托数量与委托价 */
export type EntrustLine = {
  code: string;
  spec: string;
  quantity: number;
  /** 出售委托价（按单位计） */
  salePrice?: number;
  /** 出租委托价（按单位 / 天计） */
  rentPrice?: number;
  /** 出租押金（按单位计） */
  rentDeposit?: number;
};

/** 委托单：以整个商品（含全部规格）为单位，委托给一家服务商 */
export type EntrustRecord = EntrustFeeTerms & {
  id: string;
  goodsName: string;
  shop: string;
  category: string;
  subCategory: string;
  unit: string;
  provider: string;
  types: EntrustBizType[];
  lines: EntrustLine[];
  status: EntrustStatus;
  statusNote?: string;
  createdAt: string;
  acceptedAt?: string;
  /** 服务商受理时选择的受理店铺名称；商家侧据此知道商品在哪家店上架 */
  providerShop?: string;
  /** 服务商受理时选定的收益方式（商家允许多种时由服务商选择） */
  acceptedFeeMode?: EntrustFeeMode;
  /** 演示数据：服务商侧已有对应的受托记录与上架情况，不再二次派生 */
  seeded?: boolean;
};

const seedRecords: EntrustRecord[] = [
  {
    id: "W2024091801",
    goodsName: "钢支撑 Φ609×16 基坑内支撑",
    shop: "华东建设工程有限公司周转材料店",
    category: "循环物资",
    subCategory: "支护类",
    unit: "根",
    provider: "华建周转材料服务有限公司",
    types: ["rent"],
    feeModes: ["markup"],
    markupLimit: 20,
    acceptedFeeMode: "markup",
    lines: [
      {
        code: "G2024040003",
        spec: "9m 标准节",
        quantity: 120,
        rentPrice: 10,
        rentDeposit: 3000,
      },
      {
        code: "G2024040010",
        spec: "12m 标准节",
        quantity: 60,
        rentPrice: 7,
        rentDeposit: 2000,
      },
      {
        code: "G2024040011",
        spec: "6m 调节节",
        quantity: 40,
        rentPrice: 4,
        rentDeposit: 1000,
      },
    ],
    status: "accepted",
    createdAt: "2024-09-18",
    acceptedAt: "2024-09-19 09:40",
    providerShop: "华建周转材料服务店（上海总店）",
    seeded: true,
  },
  {
    id: "W2024102701",
    goodsName: "组合式钢模板 300×1500 平模",
    shop: "苏州分公司模板租赁店",
    category: "循环物资",
    subCategory: "模板类",
    unit: "块",
    provider: "中建租赁服务（上海）有限公司",
    types: ["sale", "rent"],
    feeModes: ["markup", "serviceFee"],
    markupLimit: 15,
    serviceFeeRate: 8,
    lines: [
      {
        code: "G2024100009",
        spec: "Q235 / 5mm 面板",
        quantity: 800,
        salePrice: 175,
        rentPrice: 0.35,
        rentDeposit: 150,
      },
    ],
    status: "pending",
    createdAt: "2024-10-27",
    seeded: true,
  },
];

let records: EntrustRecord[] = seedRecords;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}
function getSnapshot() {
  return records;
}

/** 订阅全部委托单（商家与服务商共用同一份数据） */
export function useEntrusts() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function addEntrusts(next: EntrustRecord[]) {
  records = [...next, ...records];
  emit();
}

export function updateEntrust(
  id: string,
  patch: (r: EntrustRecord) => EntrustRecord,
) {
  records = records.map((r) => (r.id === id ? patch(r) : r));
  emit();
}

export function removeEntrust(id: string) {
  records = records.filter((r) => r.id !== id);
  emit();
}

let seq = 0;
export function nextEntrustId() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  seq += 1;
  return `W${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(seq)}`;
}

/** 同一次委托同时含出售 + 出租时，按委托方式拆成两张单，单号加后缀区分：-S 出售、-R 出租 */
export function entrustNoFor(r: Pick<EntrustRecord, "id" | "types">, type: EntrustBizType) {
  if (r.types.length <= 1) return r.id;
  return `${r.id}-${type === "sale" ? "S" : "R"}`;
}

export function entrustStatusLabel(s: EntrustStatus) {
  return s === "pending" ? "待受理" : s === "accepted" ? "已受理" : "已退回";
}
