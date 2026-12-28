"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Search,
  Store,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Select } from "@/components/shop-form-fields";
import { ListRow, listMinWidth } from "@/components/list-row";
import {
  DepositReminderDialog,
  depositUnpaid,
} from "@/components/shop-deposit-reminder";
import {
  ActionLink,
  DescItem,
  DetailHeader,
  DetailSection,
  DialogField,
  DialogInput,
  GroupCode,
  GroupName,
  Modal,
  PRIMARY_BTN,
  StatCard,
  StatusSummary,
  Tag,
  bizMeta,
  fmtPrice,
  round2,
  type BizType,
  type SpecGroup,
} from "@/components/goods-list";
import {
  feeModeMeta,
  feeTermsText,
  updateEntrust,
  useEntrusts,
  type EntrustFeeMode,
  type EntrustRecord,
} from "@/lib/entrust-store";
import {
  acceptableProviderShops,
  defaultProviderShop,
  providerShopName,
  shopCanAccept,
  useProviderShops,
  type ProviderShop,
  providerShopById,
} from "@/lib/provider-shop-store";
import {
  listingRulesDetail,
  type ListingRules,
} from "@/components/goods-publish";

/** 受托商品状态：待受理 / 已受理待上架 / 运营中 / 已下架 / 已退回 */
type EntrustStatus = "pending" | "accepted" | "listed" | "off" | "returned";

type MarkupMode = "percent" | "fixed";

type ApprovalStatus = "pending" | "approved";

/**
 * 服务商上架记录：加价模式下在委托价基础上加价对外销售 / 出租；服务费模式下按委托价原价上架、按成交额收取服务费。
 * 提交后需平台审批，审批通过前可编辑。
 */
type ProviderListing = {
  id: string;
  /** 收益方式：受理委托时选定，上架单沿用 */
  feeMode: EntrustFeeMode;
  /** 服务费模式下的服务费率（%） */
  serviceFeeRate?: number;
  /** 上架单号：同一次上架的多个规格共用 */
  batch: string;
  /** 上架店铺：由受理店铺带入，不可单独修改 */
  shopId?: string;
  approval: ApprovalStatus;
  type: BizType;
  status: "on" | "off";
  basePrice: number;
  markupMode: MarkupMode;
  markupValue: number;
  /** 市场参考单价（含税） */
  marketPrice?: number;
  /** 对外销售 / 租金单价（含税） */
  price: number;
  period?: "天" | "月";
  deposit?: number;
  minDays?: number;
  rentStart?: string;
  rentEnd?: string;
  minOrder?: number;
  quantity: number;
  used: number;
  listedAt: string;
  /** 上架单共用的区域禁售与运费规则；历史记录缺省时沿用委托方商品设置 */
  rules?: ListingRules;
};

function nowStamp() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** 受托商品：一条记录只对应一种委托方式（出售或出租），同一商品同时委托租售时拆为两条 */
type EntrustedGoods = {
  id: string;
  code: string;
  name: string;
  spec: string;
  subCategory: string;
  unit: string;
  seller: string;
  type: BizType;
  quantity: number;
  /** 商家底价：出售按单位计，出租按单位 / 天计 */
  basePrice: number;
  /** 出租押金（仅出租） */
  deposit?: number;
  /** 出租单件原值（仅出租，自商家商品设置带出） */
  originalValue?: number;
  /** 出租押金比例（%，仅出租，自商家商品设置带出） */
  depositRatio?: number;
  /** 商家商品的区域禁售设置 */
  banAreas?: string[];
  /** 发货方式，随委托商品带入 */
  delivery?: "商家发货" | "买家自提";
  /** 商家商品的运费方式 */
  freight?: string;
  /** 委托方选择的税率，受理 / 上架原样带入，不可修改 */
  taxRate?: string;
  /** 商家发起委托的时间 */
  entrustedAt: string;
  /** 服务商受理的时间，未受理 / 已退回时为空 */
  acceptedAt?: string;
  /** 受理店铺：受理时选择，受托商品在该店铺下上架；未受理时为空 */
  shopId?: string;
  /** 委托方允许的收益方式 */
  feeModes: EntrustFeeMode[];
  /** 允许加价时的加价幅度上限（%） */
  markupLimit?: number;
  /** 允许收取服务费时的服务费率（%） */
  serviceFeeRate?: number;
  /** 受理时选定的收益方式（主方式，上架单默认沿用）；未受理时为空 */
  feeMode?: EntrustFeeMode;
  /** 受理时勾选的全部收益方式；上架时可在其中选择 */
  acceptedFeeModes?: EntrustFeeMode[];
  status: EntrustStatus;
  statusNote?: string;
  listings: ProviderListing[];
  updatedAt: string;
  /** 来源于商家侧实时发起的委托单时记录其单号，受理 / 退回需回写 */
  recordId?: string;
};

/** 当前登录的服务商 */
const CURRENT_PROVIDER = "华建周转材料服务有限公司";

/** 将商家侧发起的委托单拆为受托商品行：每种委托方式 × 每个规格一行 */
function rowsFromRecord(r: EntrustRecord): EntrustedGoods[] {
  return r.types.flatMap((type) =>
    r.lines.map((l) => ({
      id: `${r.id}-${type}-${l.code}`,
      recordId: r.id,
      code: l.code,
      name: r.goodsName,
      spec: l.spec,
      subCategory: r.subCategory,
      unit: r.unit,
      seller: r.shop,
      type,
      quantity: l.quantity,
      basePrice: (type === "sale" ? l.salePrice : l.rentPrice) ?? 0,
      deposit: type === "rent" ? l.rentDeposit : undefined,
      originalValue: type === "rent" ? l.originalValue : undefined,
      depositRatio: type === "rent" ? r.depositRatio : undefined,
      banAreas: r.banAreas,
      delivery: r.delivery,
      freight: r.freight,
      taxRate: r.taxRate,
      entrustedAt: `${r.createdAt} 00:00`,
      acceptedAt: r.acceptedAt,
      feeModes: r.feeModes,
      markupLimit: r.markupLimit,
      serviceFeeRate: r.serviceFeeRate,
      feeMode: r.acceptedFeeMode,
      acceptedFeeModes: r.acceptedFeeModes,
      status: r.status,
      statusNote: r.statusNote,
      listings: [],
      updatedAt: r.acceptedAt ?? `${r.createdAt} 00:00`,
    })),
  );
}

/** 合并本地状态与委托单：受理 / 退回以委托单为准，上架后的运营状态以本地为准 */
function mergeRows(local: EntrustedGoods[], records: EntrustRecord[]) {
  const derived = records
    .filter((r) => !r.seeded && r.provider === CURRENT_PROVIDER)
    .flatMap(rowsFromRecord);
  const localMap = new Map(local.map((g) => [g.id, g]));
  const merged = derived.map((d) => {
    const l = localMap.get(d.id);
    if (!l) return d;
    const keepLocal =
      d.status === "accepted" && (l.status === "listed" || l.status === "off");
    return {
      ...l,
      quantity: d.quantity,
      basePrice: d.basePrice,
      deposit: d.deposit,
      originalValue: d.originalValue,
      depositRatio: d.depositRatio,
      banAreas: d.banAreas,
      delivery: d.delivery,
      freight: d.freight,
      feeModes: d.feeModes,
      markupLimit: d.markupLimit,
      serviceFeeRate: d.serviceFeeRate,
      feeMode: d.feeMode ?? l.feeMode,
      acceptedFeeModes: d.acceptedFeeModes ?? l.acceptedFeeModes,
      status: keepLocal ? l.status : d.status,
      statusNote: keepLocal ? l.statusNote : d.statusNote,
      acceptedAt: d.acceptedAt ?? l.acceptedAt,
      shopId: l.shopId,
    };
  });
  return [...merged, ...local.filter((g) => !g.recordId)];
}

function statsOf(rows: EntrustedGoods[]) {
  return {
    pending: rows.filter((g) => g.status === "pending").length,
    listed: rows.filter((g) => g.status === "listed").length,
    accepted: rows.filter((g) => g.status === "accepted" || g.status === "listed" || g.status === "off").length,
  };
}

/** 工作台用：当前服务商的受托商品概况（与商品管理页同一份数据） */
export function providerGoodsStats(records: EntrustRecord[]) {
  return statsOf(mergeRows(seed, records));
}

/** 店铺管理用：某家服务商店铺下的受托商品概况；待受理委托尚未归属店铺，仅在默认受理店铺上提示 */
export function providerShopGoodsStats(records: EntrustRecord[], shopId: string) {
  const rows = mergeRows(seed, records);
  const def = defaultProviderShop();
  const base = statsOf(rows.filter((g) => g.shopId === shopId));
  return { ...base, pending: def?.id === shopId ? statsOf(rows).pending : 0 };
}

/** 订单 / 工作台用：按受托商品编码查其受理店铺 */
export function providerShopOfGoods(code: string) {
  return seed.find((g) => g.code === code && g.shopId)?.shopId;
}

const seed: EntrustedGoods[] = [
  {
    id: "E2024090001",
    feeModes: ["markup"],
    markupLimit: 20,
    feeMode: "markup",
    shopId: "SPS20240315001",
    code: "G2024040003",
    name: "钢支撑",
    spec: "9m 标准节",
    subCategory: "支护类",
    unit: "吨",
    seller: "上海松江周转材料有限公司",
    type: "rent",
    quantity: 120,
    basePrice: 10,
    deposit: 3000,
    originalValue: 10000,
    depositRatio: 30,
    entrustedAt: "2024-09-18",
    acceptedAt: "2024-09-19 09:40",
    status: "listed",
    listings: [
      {
        id: "PL240920001",

        batch: "PL240920001",
        shopId: "SPS20240315001",

        approval: "approved",
        listedAt: "2024-09-20 10:30",
        type: "rent",
        status: "on",
        basePrice: 10,
        feeMode: "markup",
        markupMode: "percent",
        markupValue: 15,
        price: 11.5,
        period: "天",
        deposit: 3000,
        rentStart: "2025-01-01",
        rentEnd: "2026-12-31",
        quantity: 100,
        used: 62,
      },
    ],
    updatedAt: "2024-10-21 14:30",
  },
  {
    id: "E2024090011",
    feeModes: ["markup"],
    markupLimit: 20,
    feeMode: "markup",
    shopId: "SPS20240608002",
    code: "G2024040010",
    name: "钢支撑",
    spec: "12m 标准节",
    subCategory: "支护类",
    unit: "吨",
    seller: "上海松江周转材料有限公司",
    type: "rent",
    quantity: 80,
    basePrice: 10,
    deposit: 3000,
    originalValue: 10000,
    depositRatio: 30,
    entrustedAt: "2024-09-18",
    acceptedAt: "2024-09-19 09:40",
    status: "listed",
    listings: [
      {
        id: "PL240920002",

        batch: "PL240920002",
        shopId: "SPS20240608002",

        approval: "approved",
        listedAt: "2024-09-20 10:35",
        type: "rent",
        status: "on",
        basePrice: 10,
        feeMode: "markup",
        markupMode: "percent",
        markupValue: 15,
        price: 11.5,
        period: "天",
        deposit: 3000,
        rentStart: "2025-01-01",
        rentEnd: "2026-12-31",
        quantity: 80,
        used: 40,
      },
    ],
    updatedAt: "2024-10-21 14:30",
  },
  {
    id: "E2024090012",
    feeModes: ["markup"],
    markupLimit: 20,
    feeMode: "markup",
    shopId: "SPS20240315001",
    code: "G2024040011",
    name: "钢支撑",
    spec: "6m 调节节",
    subCategory: "支护类",
    unit: "吨",
    seller: "上海松江周转材料有限公司",
    type: "rent",
    quantity: 30,
    basePrice: 10,
    deposit: 3000,
    originalValue: 10000,
    depositRatio: 30,
    entrustedAt: "2024-09-18",
    acceptedAt: "2024-09-19 09:40",
    status: "accepted",
    listings: [],
    updatedAt: "2024-10-12 09:20",
  },
  {
    id: "E2024090002",
    feeModes: ["markup"],
    markupLimit: 15,
    serviceFeeRate: 8,
    feeMode: "markup",
    shopId: "SPS20240315001",
    code: "G2024080105",
    name: "组合式钢模板",
    spec: "Q235 / 5mm 面板",
    subCategory: "模板类",
    unit: "块",
    seller: "苏州恒昌建筑器材租赁",
    type: "sale",
    quantity: 1500,
    basePrice: 175,
    entrustedAt: "2024-09-25",
    acceptedAt: "2024-09-26 11:00",
    status: "listed",
    listings: [
      {
        id: "PL240928001",

        batch: "PL240928001",
        shopId: "SPS20240315001",

        approval: "pending",
        listedAt: "2024-09-28 14:05",
        type: "sale",
        status: "on",
        basePrice: 175,
        feeMode: "markup",
        markupMode: "percent",
        markupValue: 12,
        price: 196,
        minOrder: 50,
        quantity: 1200,
        used: 340,
      },
    ],
    updatedAt: "2024-10-22 11:20",
  },
  {
    id: "E2024100002",
    feeModes: ["markup"],
    markupLimit: 10,
    serviceFeeRate: 6,
    code: "G2024070006",
    name: "H 型钢",
    spec: "Q235B / 12m",
    subCategory: "型材类",
    unit: "吨",
    seller: "上海松江周转材料有限公司",
    type: "sale",
    quantity: 80,
    basePrice: 4100,
    banAreas: ["西藏自治区", "青海省"],
    freight: "按吨计费：¥ 280 / 吨，起运 5 吨；订单满 ¥ 100,000 包邮",
    entrustedAt: "2024-10-26",
    status: "pending",
    listings: [],
    updatedAt: "2024-10-26 10:12",
  },
  {
    id: "E2024110101",
    feeModes: ["serviceFee"],
    serviceFeeRate: 5,
    taxRate: "13%",
    code: "G2024110601",
    name: "盘扣式脚手架立杆",
    spec: "Φ60×3.2 / 2.0m",
    subCategory: "脚手架类",
    unit: "根",
    seller: "沪上循环物资租售旗舰店",
    type: "sale",
    quantity: 3000,
    basePrice: 68,
    banAreas: [],
    freight: "按件计费：首 500 根 ¥ 800，每续 500 根加收 ¥ 300；订单满 ¥ 30,000 包邮",
    entrustedAt: "2024-11-08 10:20",
    status: "pending",
    listings: [],
    updatedAt: "2024-11-08 10:20",
  },
  {
    id: "E2024100003",
    feeModes: ["serviceFee"],
    markupLimit: 10,
    serviceFeeRate: 6,
    taxRate: "13%",
    code: "G2024070006",
    name: "H 型钢",
    spec: "Q235B / 12m",
    subCategory: "型材类",
    unit: "吨",
    seller: "上海松江周转材料有限公司",
    type: "rent",
    quantity: 80,
    basePrice: 8.5,
    deposit: 2500,
    originalValue: 5000,
    depositRatio: 50,
    banAreas: ["西藏自治区", "青海省"],
    freight: "按吨计费：¥ 280 / 吨，起运 5 吨；订单满 ¥ 100,000 包邮",
    entrustedAt: "2024-10-26",
    status: "pending",
    listings: [],
    updatedAt: "2024-10-26 10:12",
  },
  {
    id: "E2024110006",
    feeModes: ["markup"],
    markupLimit: 15,
    feeMode: "markup",
    shopId: "SPS20241105004",
    code: "G2024110201",
    name: "覆膜竹胶板",
    spec: "12mm / 整张",
    subCategory: "模板类",
    unit: "张",
    seller: "无锡锡山建材租赁有限公司",
    type: "sale",
    quantity: 3000,
    basePrice: 86,
    entrustedAt: "2024-11-06",
    acceptedAt: "2024-11-07 10:15",
    status: "accepted",
    listings: [],
    updatedAt: "2024-11-07 10:15",
  },
  {
    id: "E2024100004",
    feeModes: ["serviceFee"],
    serviceFeeRate: 8,
    feeMode: "serviceFee",
    shopId: "SPS20240608002",
    code: "G2024090101",
    name: "盘扣式脚手架",
    spec: "Q355 / 热镀锌",
    subCategory: "脚手架类",
    unit: "根",
    seller: "苏州恒昌建筑器材租赁",
    type: "rent",
    quantity: 20000,
    basePrice: 0.02,
    deposit: 25,
    originalValue: 125,
    depositRatio: 20,
    entrustedAt: "2024-10-24",
    acceptedAt: "2024-10-25 09:05",
    status: "accepted",
    listings: [],
    updatedAt: "2024-10-25 09:05",
  },
  {
    id: "E2024080005",
    feeModes: ["markup"],
    markupLimit: 20,
    feeMode: "markup",
    shopId: "SPS20240315001",
    code: "G2024060201",
    name: "装配式围挡",
    spec: "2.5m×2.0m / 片",
    subCategory: "拼装类",
    unit: "片",
    seller: "杭州城建临设科技有限公司",
    type: "sale",
    quantity: 600,
    basePrice: 320,
    entrustedAt: "2024-08-02",
    acceptedAt: "2024-08-03 15:20",
    status: "off",
    statusNote: "商家调整供货价，暂停销售",
    listings: [
      {
        id: "PL240805001",

        batch: "PL240805001",
        shopId: "SPS20240315001",

        approval: "approved",
        listedAt: "2024-08-05 09:15",
        type: "sale",
        status: "off",
        basePrice: 320,
        feeMode: "markup",
        markupMode: "fixed",
        markupValue: 45,
        price: 365,
        minOrder: 20,
        quantity: 600,
        used: 210,
      },
    ],
    updatedAt: "2024-10-02 08:50",
  },
  {
    id: "E2024070006",
    feeModes: ["markup"],
    markupLimit: 12,
    code: "G2024050301",
    name: "打包箱式活动房",
    spec: "含门窗 / 不含电",
    subCategory: "房屋建筑类",
    unit: "个",
    seller: "南京鼎立集成房屋有限公司",
    type: "sale",
    quantity: 30,
    basePrice: 15800,
    entrustedAt: "2024-07-15",
    status: "returned",
    statusNote: "商家底价高于市场价，暂无法代理",
    listings: [],
    updatedAt: "2024-07-16 15:40",
  },
  {
    id: "E2024070007",
    feeModes: ["markup"],
    markupLimit: 15,
    serviceFeeRate: 10,
    code: "G2024050301",
    name: "打包箱式活动房",
    spec: "含门窗 / 不含电",
    subCategory: "房屋建筑类",
    unit: "个",
    seller: "南京鼎立集成房屋有限公司",
    type: "rent",
    quantity: 30,
    basePrice: 30,
    deposit: 5000,
    originalValue: 16667,
    depositRatio: 30,
    entrustedAt: "2024-07-15",
    status: "returned",
    statusNote: "商家底价高于市场价，暂无法代理",
    listings: [],
    updatedAt: "2024-07-16 15:40",
  },
  {
    id: "E2024110102",
    feeModes: ["markup"],
    markupLimit: 15,
    taxRate: "13%",
    code: "G2024110701",
    name: "钢支撑",
    spec: "Φ609×16 / 6m",
    subCategory: "支撑类",
    unit: "根",
    seller: "苏州恒昌建筑器材租赁",
    type: "rent",
    quantity: 400,
    basePrice: 12,
    deposit: 1800,
    originalValue: 6000,
    depositRatio: 30,
    banAreas: [],
    freight: "按件计费：首 50 根 ¥ 1,200，每续 50 根加收 ¥ 500",
    entrustedAt: "2024-11-09 14:30",
    status: "pending",
    listings: [],
    updatedAt: "2024-11-09 14:30",
  },
  {
    id: "E2024090008",
    feeModes: ["markup"],
    markupLimit: 10,
    feeMode: "markup",
    shopId: "SPS20240315001",
    code: "G2024080401",
    name: "铝合金模板",
    spec: "6061-T6 / 400×1200",
    subCategory: "模板类",
    unit: "块",
    seller: "杭州城建临设科技有限公司",
    type: "sale",
    quantity: 800,
    basePrice: 420,
    entrustedAt: "2024-09-10",
    acceptedAt: "2024-09-11 10:30",
    status: "returned",
    statusNote: "委托方库存调拨，申请终止委托",
    listings: [],
    updatedAt: "2024-10-18 16:20",
  },
];

const statusOrder: EntrustStatus[] = [
  "pending",
  "accepted",
  "listed",
  "off",
  "returned",
];

const statusMeta: Record<
  EntrustStatus,
  { label: string; className: string; countClass: string }
> = {
  pending: {
    label: "待受理",
    className: "bg-amber-50 text-amber-700 ring-amber-200",
    countClass: "text-amber-700",
  },
  accepted: {
    label: "待上架",
    className: "bg-[#1890ff]/10 text-[#1890ff] ring-[#1890ff]/30",
    countClass: "text-[#1890ff]",
  },
  listed: {
    label: "运营中",
    className: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    countClass: "text-emerald-700",
  },
  off: {
    label: "已下架",
    className: "bg-gray-100 text-gray-600 ring-gray-200",
    countClass: "text-gray-600",
  },
  returned: {
    label: "已退回",
    className: "bg-red-50 text-red-600 ring-red-200",
    countClass: "text-red-600",
  },
};

/** 委托单分组：同一商品的出售 / 出租分别成组，组内为各规格 */
type OrderGroup = SpecGroup<EntrustedGoods> & { key: string; type: BizType };
function orderKey(g: Pick<EntrustedGoods, "name" | "type">) {
  return `${g.name}__${g.type}`;
}
function groupOrders(list: EntrustedGoods[]): OrderGroup[] {
  const groups: OrderGroup[] = [];
  for (const item of list) {
    const key = orderKey(item);
    const g = groups.find((x) => x.key === key);
    if (g) g.items.push(item);
    else groups.push({ key, name: item.name, type: item.type, items: [item] });
  }
  return groups;
}

/** 受理状态：待受理 / 已退回 视为未受理，其余均为已受理 */
function isAccepted(g: EntrustedGoods) {
  return g.status === "accepted" || g.status === "listed" || g.status === "off";
}

/** 受理情况展示：受理后再被退回的委托仍记为「已受理」 */
function wasAccepted(g: EntrustedGoods) {
  return isAccepted(g) || (g.status === "returned" && !!g.acceptedAt);
}

const acceptMeta = {
  accepted: {
    label: "已受理",
    className: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
  pending: {
    label: "未受理",
    className: "bg-amber-50 text-amber-700 ring-amber-200",
  },
};

/** 运营状态：仅已上架过的商品有运营状态（运营中 / 已下架），待上架不单独标识 */
function operationMeta(g: EntrustedGoods) {
  if (g.status === "listed") return statusMeta.listed;
  if (g.status === "off") return statusMeta.off;
  return null;
}

/** 上架中记录占用的受托数量 */
function lockedQty(g: EntrustedGoods) {
  return g.listings
    .filter((l) => l.status === "on")
    .reduce((s, l) => s + l.quantity, 0);
}

function priceSuffix(g: EntrustedGoods) {
  return g.type === "sale" ? `/ ${g.unit}` : `/ ${g.unit} / 天`;
}


/** 加价换算成相对委托价的百分比，用于与委托方设定的加价幅度上限比较 */
function markupPercent(base: number, mode: MarkupMode, value: number) {
  if (mode === "percent") return value;
  return base > 0 ? (value / base) * 100 : 0;
}

/** 是否超出委托方允许的加价幅度 */
function markupExceeds(g: EntrustedGoods, mode: MarkupMode, value: number) {
  if (g.markupLimit === undefined) return false;
  return markupPercent(g.basePrice, mode, value) > g.markupLimit + 1e-9;
}

/** 服务费模式下每单位的服务费（按委托价 × 费率） */
function unitServiceFee(g: EntrustedGoods) {
  return (g.basePrice * (g.serviceFeeRate ?? 0)) / 100;
}

/** 收益方式约定 / 已选方式的简短说明 */
function feeModeText(g: EntrustedGoods) {
  if (!g.feeMode) return `${feeTermsText(g)}（受理时选择）`;
  return acceptedModesOf(g)
    .map((m) =>
      m === "markup"
        ? `加价销售 · 加价上限 ${g.markupLimit ?? 0}%`
        : `按原价上架 · 服务费率 ${g.serviceFeeRate ?? 0}%`,
    )
    .join("；");
}

/** 受理时勾选的收益方式；老数据只有单一 feeMode 时退化为单项 */
function acceptedModesOf(g: EntrustedGoods): EntrustFeeMode[] {
  if (g.acceptedFeeModes && g.acceptedFeeModes.length > 0) return g.acceptedFeeModes;
  return g.feeMode ? [g.feeMode] : [];
}

const FEE_MODE_OPTION: Record<EntrustFeeMode, (g: EntrustedGoods) => { title: string; desc: string }> = {
  markup: (g) => ({
    title: "加价销售",
    desc: `加价不超过委托价的 ${g.markupLimit ?? 0}%，差价为服务收益`,
  }),
  serviceFee: (g) => ({
    title: "按原价上架、收取服务费",
    desc: `按委托价原价上架，按成交额 × ${g.serviceFeeRate ?? 0}% 收取服务费`,
  }),
};

/** 收益方式标签 */
function FeeModeTag({ mode }: { mode?: EntrustFeeMode }) {
  if (!mode) return null;
  return (
    <Tag
      className={
        mode === "markup"
          ? "border-[#1890ff]/30 bg-[#1890ff]/10 text-[#1890ff]"
          : "border-emerald-200 bg-emerald-50 text-emerald-700"
      }
    >
      {feeModeMeta[mode].short}
    </Tag>
  );
}

function GoodsSummary({ goods }: { goods: EntrustedGoods }) {
  return (
    <div className="flex items-center gap-3 rounded bg-muted/40 px-3 py-2 text-sm">
      <span className="min-w-0 flex-1 truncate font-medium" title={goods.name}>
        {goods.name}
      </span>
      <span className="shrink-0 truncate text-xs text-muted-foreground" title={goods.seller}>
        委托方：{goods.seller}
      </span>
      <Tag className={bizMeta[goods.type].className}>
        {bizMeta[goods.type].label}
      </Tag>
      <span className="shrink-0 text-xs text-muted-foreground">
        受托{" "}
        <span className="tabular-nums text-foreground">
          {goods.quantity.toLocaleString()}
        </span>{" "}
        {goods.unit}
      </span>
    </div>
  );
}

/** 委托价行：展示商家给出的委托价，服务商不可修改 */
function BasePriceRow({ goods }: { goods: EntrustedGoods }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 rounded border border-dashed border-border px-3 py-2 text-xs">
      <span>
        <span className="text-muted-foreground">
          {bizMeta[goods.type].label}委托价{" "}
        </span>
        <span className="tabular-nums">
          ¥ {fmtPrice(goods.basePrice)} {priceSuffix(goods)}
        </span>
      </span>
      {goods.type === "rent" && (
        <span>
          <span className="text-muted-foreground">押金 </span>
          <span className="tabular-nums">
            ¥ {fmtPrice(goods.deposit ?? 0)} / {goods.unit}
          </span>
        </span>
      )}
      <span className="flex items-center gap-1.5">
        <span className="text-muted-foreground">收益方式 </span>
        {acceptedModesOf(goods).map((m) => (
          <FeeModeTag key={m} mode={m} />
        ))}
        <span>{feeModeText(goods)}</span>
      </span>
    </div>
  );
}

/** 委托明细：同一委托单下的各规格数量、委托价；出租时同步显示商家商品设置中的原值、押金比例与汇总 */
function EntrustLinesPanel({
  goods,
  siblings,
}: {
  goods: EntrustedGoods;
  siblings: EntrustedGoods[];
}) {
  const rows = siblings.length > 0 ? siblings : [goods];
  const isRent = goods.type === "rent";
  const depositRatio = rows.map((r) => r.depositRatio).find((r) => r !== undefined);
  const totals = rows.reduce(
    (s, r) => ({
      qty: s.qty + r.quantity,
      originalValue: s.originalValue + (r.originalValue ?? 0) * r.quantity,
      deposit: s.deposit + (r.deposit ?? 0) * r.quantity,
    }),
    { qty: 0, originalValue: 0, deposit: 0 },
  );
  const cols = isRent
    ? "minmax(140px,1fr) 90px 120px 110px 110px"
    : "minmax(140px,1fr) 90px 120px";
  return (
    <DialogField label="委托明细">
      <div className="overflow-x-auto rounded border border-border">
        <div
          className="grid items-center gap-3 border-b border-border bg-muted/40 px-3 py-2 text-xs font-medium text-muted-foreground"
          style={{ gridTemplateColumns: cols }}
        >
          <span>规格型号</span>
          <span>受托数量</span>
          <span>{isRent ? "出租委托价" : "出售委托价"}</span>
          {isRent && (
            <>
              <span>单件原值</span>
              <span>押金{depositRatio !== undefined ? `（${depositRatio}%）` : ""}</span>
            </>
          )}
        </div>
        {rows.map((r) => (
          <div
            key={r.id}
            className="grid items-center gap-3 border-b border-border px-3 py-2 text-sm last:border-0"
            style={{ gridTemplateColumns: cols }}
          >
            <span className="truncate font-medium" title={r.spec}>
              {r.spec}
            </span>
            <span className="text-xs tabular-nums">
              {r.quantity.toLocaleString()} {r.unit}
            </span>
            <span className="text-xs tabular-nums">
              ¥ {fmtPrice(r.basePrice)} {priceSuffix(r)}
            </span>
            {isRent && (
              <>
                <span className="text-xs tabular-nums">
                  {r.originalValue !== undefined ? `¥ ${fmtPrice(r.originalValue)}` : "—"}
                </span>
                <span className="text-xs tabular-nums">¥ {fmtPrice(r.deposit ?? 0)}</span>
              </>
            )}
          </div>
        ))}
        {isRent && (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-border bg-muted/30 px-3 py-2 text-xs">
            <span className="text-muted-foreground">出租汇总</span>
            <span>
              <span className="text-muted-foreground">押金比例 </span>
              <span className="tabular-nums">{depositRatio !== undefined ? `${depositRatio}%` : "—"}</span>
            </span>
            <span>
              <span className="text-muted-foreground">原值合计 </span>
              <span className="tabular-nums">¥ {fmtPrice(totals.originalValue)}</span>
            </span>
            <span>
              <span className="text-muted-foreground">押金合计 </span>
              <span className="tabular-nums">¥ {fmtPrice(totals.deposit)}</span>
            </span>
            <span className="text-muted-foreground">
              共 {totals.qty.toLocaleString()} {goods.unit}
            </span>
          </div>
        )}
      </div>
    </DialogField>
  );
}

/** 委托方商品的区域禁售与运费方式：受理时同步显示，服务商上架需遵守 */
function GoodsRulesPanel({ goods }: { goods: EntrustedGoods }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <DialogField label="区域禁售">
        <div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded border border-dashed border-border px-3 py-2 text-xs">
          {goods.banAreas && goods.banAreas.length > 0 ? (
            goods.banAreas.map((a) => (
              <span key={a} className="rounded bg-muted px-1.5 py-0.5">
                {a}
              </span>
            ))
          ) : (
            <span className="text-muted-foreground">无禁售区域，全国可售 / 可租</span>
          )}
        </div>
      </DialogField>
      <DialogField label="发货方式">
        <div className="flex min-h-9 items-center rounded border border-dashed border-border px-3 py-2 text-xs leading-5">
          {goods.delivery ?? "商家发货"}
        </div>
      </DialogField>
      <DialogField label="税率" hint="由委托方选择，受理 / 上架带入，不可修改">
        <div className="flex min-h-9 items-center rounded border border-dashed border-border px-3 py-2 text-xs leading-5">
          {goods.taxRate ? (goods.taxRate === "不含税" ? "不含税报价" : `含税 ${goods.taxRate}`) : <span className="text-muted-foreground">委托方未设置</span>}
        </div>
      </DialogField>
      <DialogField label="运费方式">
        <div className="flex min-h-9 items-center rounded border border-dashed border-border px-3 py-2 text-xs leading-5">
          {goods.delivery === "买家自提" ? (
            "买家自提，不产生运费"
          ) : goods.freight ? (
            goods.freight
          ) : (
            <span className="text-muted-foreground">委托方未设置运费方式</span>
          )}
        </div>
      </DialogField>
    </div>
  );
}

/** 受理店铺标签：列表、详情、上架弹窗共用 */
function ShopChip({ shopId, muted }: { shopId?: string; muted?: boolean }) {
  if (!shopId) return <span className="text-xs text-muted-foreground">—</span>;
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1 text-xs",
        muted ? "text-muted-foreground" : "text-foreground",
      )}
      title={providerShopName(shopId)}
    >
      <Store className="size-3 shrink-0 text-muted-foreground" aria-hidden />
      <span className="truncate">{providerShopName(shopId)}</span>
    </span>
  );
}

/** 受理店铺单选：仅运营中店铺可选；服务方式 / 类目不匹配的店铺禁用并说明原因 */
function ShopPicker({
  goods,
  shops,
  value,
  onChange,
}: {
  goods: EntrustedGoods;
  shops: ProviderShop[];
  value: string;
  onChange: (id: string) => void;
}) {
  const open = acceptableProviderShops(shops);
  if (open.length === 0) {
    return (
      <div className="flex items-start gap-2 rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800">
        <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span>
          暂无运营中的店铺，无法受理委托。请先在「店铺管理」中新增店铺并提交开店审核，审核通过后再受理。
        </span>
      </div>
    );
  }
  const needMode = goods.type === "sale" ? "代售" : "代租";
  const describe = (s: ProviderShop) => {
    const okMode = s.services.includes(needMode);
    const okCat = s.categories.length === 0 || s.categories.includes(goods.subCategory);
    const reason = !okMode
      ? `未开通${needMode}服务`
      : !okCat
        ? `受理类目不含「${goods.subCategory}」`
        : "";
    return { ok: okMode && okCat, reason };
  };
  const selected = open.find((s) => s.id === value);
  const selectable = open.filter((s) => describe(s).ok).length;
  return (
    <div className="flex flex-col gap-2">
      <select
        aria-label="受理店铺"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "h-9 w-full rounded border border-border bg-background px-2 text-sm sm:max-w-md",
          !value && "text-muted-foreground",
        )}
      >
        <option value="">请选择受理店铺</option>
        {open.map((s) => {
          const { ok, reason } = describe(s);
          return (
            <option key={s.id} value={s.id} disabled={!ok}>
              {s.name}
              {s.isDefault ? "（默认）" : ""}
              {ok ? ` · ${s.services.join(" / ")}` : ` · 不可受理：${reason}`}
            </option>
          );
        })}
      </select>
      {selected ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded border border-dashed border-border px-3 py-2 text-xs">
          <span className="flex items-center gap-1.5">
            <Store className="size-3 text-muted-foreground" aria-hidden />
            <span className="font-medium">{selected.name}</span>
            {selected.isDefault && (
              <span className="rounded bg-amber-50 px-1 text-[10px] leading-4 text-amber-700 ring-1 ring-inset ring-amber-200">
                默认
              </span>
            )}
          </span>
          {selected.services.map((m) => (
            <Tag
              key={m}
              className={
                m === "代售"
                  ? "bg-sky-50 text-sky-700 ring-sky-200"
                  : "bg-violet-50 text-violet-700 ring-violet-200"
              }
            >
              {m}
            </Tag>
          ))}
          <span className="text-muted-foreground">
            {selected.serviceAreas.length ? selected.serviceAreas.join("、") : "全国"} ·{" "}
            {selected.categories.length ? selected.categories.join("、") : "不限类目"}
          </span>
        </div>
      ) : (
        <span className="text-xs text-muted-foreground">
          {selectable > 0
            ? `共 ${open.length} 家运营中店铺，其中 ${selectable} 家可受理本委托`
            : "运营中店铺均不满足服务方式 / 类目要求，可在店铺管理中调整后再受理"}
        </span>
      )}
    </div>
  );
}

/** 受理：以页面形式在商品管理内打开，选择受理店铺与收益方式 */
function AcceptDialog({
  goods,
  siblings,
  shops,
  backLabel,
  onClose,
  onConfirm,
}: {
  goods: EntrustedGoods;
  /** 同一委托单下的全部规格行，用于展示明细与出租汇总 */
  siblings: EntrustedGoods[];
  shops: ProviderShop[];
  backLabel?: string;
  onClose: () => void;
  onConfirm: (shopId: string, feeModes: EntrustFeeMode[]) => void;
}) {
  // 收益方式由商家在委托单中约定（单选），受理时直接带入，不再由服务商选择
  const feeModes: EntrustFeeMode[] = goods.feeModes.length > 0 ? [goods.feeModes[0]] : ["markup"];
  const [shopId, setShopId] = useState(() => {
    const def = defaultProviderShop(shops);
    if (def && shopCanAccept(def, goods.type, goods.subCategory)) return def.id;
    return (
      acceptableProviderShops(shops).find((s) =>
        shopCanAccept(s, goods.type, goods.subCategory),
      )?.id ?? ""
    );
  });
  return (
    <Modal
      title="受理委托"
      titleId="accept-dialog-title"
      mode="page"
      backLabel={backLabel}
      onClose={onClose}
      footer={
        <>
          <span className="mr-auto text-xs text-muted-foreground">
            {!shopId
              ? "请选择受理店铺"
              : `受理后将在「${providerShopName(shopId)}」下按「${feeModeMeta[feeModes[0]].label}」方式上架`}
          </span>
          <Button variant="outline" size="sm" onClick={onClose}>
            取消
          </Button>
          <Button
            size="sm"
            className={PRIMARY_BTN}
            disabled={!shopId}
            onClick={() => onConfirm(shopId, feeModes)}
          >
            确认受理
          </Button>
        </>
      }
    >
      <GoodsSummary goods={goods} />
      <BasePriceRow goods={goods} />
      <EntrustLinesPanel goods={goods} siblings={siblings} />
      <GoodsRulesPanel goods={goods} />
      <DialogField label="受理店铺" required>
        <ShopPicker goods={goods} shops={shops} value={shopId} onChange={setShopId} />
      </DialogField>
      <DialogField label="收益方式" hint="由委托方在委托单中约定，受理时带入，不可更改">
        <div className="grid gap-2 sm:grid-cols-2">
          {feeModes.map((m) => {
            const { title, desc } = FEE_MODE_OPTION[m](goods);
            return (
              <div key={m} className="flex items-start gap-2.5 rounded border border-[#1890ff] bg-[#1890ff]/5 px-3 py-2 text-left">
                <CheckCircle2 className="mt-1 size-4 shrink-0 text-[#1890ff]" aria-hidden />
                <span className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium text-[#1890ff]">{title}</span>
                  <span className="text-xs leading-4 text-muted-foreground">{desc}</span>
                </span>
              </div>
            );
          })}
        </div>
      </DialogField>
    </Modal>
  );
}

const RETURN_REASONS = [
  "底价高于市场价",
  "品类不在服务范围",
  "仓储 / 运力不足",
  "资料不全",
  "其他",
];

/** 待受理阶段的「退回」即拒绝受理，委托不生效；受理后（含下架后）为「退回委托」，终止委托关系 */
function ReturnDialog({
  goods,
  onClose,
  onConfirm,
}: {
  goods: EntrustedGoods;
  onClose: () => void;
  onConfirm: (note: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const reject = goods.status === "pending";
  const reasonLabel = "退回原因";
  return (
    <Modal
      title={reject ? "退回" : "退回委托"}
      titleId="return-dialog-title"
      width="max-w-[460px]"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose}>
            取消
          </Button>
          <Button
            size="sm"
            className="bg-red-600 text-white hover:bg-red-600/90"
            disabled={!reason}
            onClick={() => onConfirm(note ? `${reason}：${note}` : reason)}
          >
            确认退回
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-600">
          <AlertTriangle className="size-4" aria-hidden />
        </span>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {reject ? (
            <>
              该委托尚未受理，退回即视为拒绝受理：「{goods.name}」的委托不会生效，委托方{" "}
              {goods.seller} 将收到退回原因，可调整后重新发起委托。
            </>
          ) : (
            <>
              退回后「{goods.name}」的委托关系终止，委托方 {goods.seller}{" "}
              将收到退回原因。已上架记录将同步下架。
            </>
          )}
        </p>
      </div>
      <DialogField label={reasonLabel} required>
        <Select
          label={reasonLabel}
          placeholder="请选择原因"
          value={reason}
          options={RETURN_REASONS}
          onChange={setReason}
        />
      </DialogField>
      <DialogField label="补充说明">
        <DialogInput
          label="补充说明"
          value={note}
          onChange={setNote}
          placeholder="选填，将同步给委托方"
        />
      </DialogField>
    </Modal>
  );
}

type ListDraftLine = {
  on: boolean;
  marketPrice: string;
  markupValue: string;
  quantity: string;
  minOrder: string;
  rentStart: string;
  rentEnd: string;
};

function isoDate(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function defaultRentTerm(g: EntrustedGoods) {
  const last = [...g.listings].reverse().find((l) => l.rentStart && l.rentEnd);
  if (last?.rentStart && last.rentEnd) return { rentStart: last.rentStart, rentEnd: last.rentEnd };
  const start = new Date();
  const end = new Date(start);
  end.setFullYear(end.getFullYear() + 1);
  end.setDate(end.getDate() - 1);
  return { rentStart: isoDate(start), rentEnd: isoDate(end) };
}

function rentTermOk(start: string, end: string) {
  return Boolean(start && end && start <= end);
}

function markupPrice(base: number, mode: MarkupMode, v: string) {
  const n = Number(v);
  if (v === "" || n < 0) return base;
  return round2(mode === "percent" ? base * (1 + n / 100) : base + n);
}

/** 上架：以整个受托商品为单位生成一张上架单，引用委托明细按规格分别加价、定量；提交后待平台审批 */
function ListDialog({
  items,
  backLabel,
  onClose,
  onConfirm,
}: {
  items: EntrustedGoods[];
  backLabel?: string;
  onClose: () => void;
  onConfirm: (created: { id: string; listing: ProviderListing }[]) => void;
}) {
  const head = items[0];
  const type = head.type;
  const relist = items.every((g) => g.status === "off");
  const acceptedModes = acceptedModesOf(head);
  const [feeMode, setFeeMode] = useState<EntrustFeeMode>(head.feeMode ?? acceptedModes[0] ?? "markup");
  const byFee = feeMode === "serviceFee";
  const [markupMode, setMarkupMode] = useState<MarkupMode>("percent");
  const [lines, setLines] = useState<Record<string, ListDraftLine>>(() =>
    Object.fromEntries(
      items.map((g) => {
        const available = g.quantity - lockedQty(g);
        return [
          g.id,
          {
            on: available > 0,
            marketPrice: "",
            markupValue: "",
            quantity: available > 0 ? String(available) : "",
            minOrder: "",
            ...defaultRentTerm(g),
          },
        ];
      }),
    ),
  );
  const setLine = (id: string, patch: Partial<ListDraftLine>) =>
    setLines((m) => ({ ...m, [id]: { ...m[id], ...patch } }));
  const allOn = items.every((g) => lines[g.id].on);
  const toggleAll = () =>
    setLines((m) =>
      Object.fromEntries(
        Object.entries(m).map(([c, d]) => [c, { ...d, on: !allOn }]),
      ),
    );

  const lineState = items.map((g) => {
    const d = lines[g.id];
    const available = g.quantity - lockedQty(g);
    const qty = Number(d.quantity);
    const qtyOk =
      !d.on ||
      (d.quantity !== "" && Number.isInteger(qty) && qty > 0 && qty <= available);
    const exceeds =
      !byFee && d.markupValue !== "" && markupExceeds(g, markupMode, Number(d.markupValue));
    const markupOk =
      byFee || !d.on || (d.markupValue !== "" && Number(d.markupValue) >= 0 && !exceeds);
    const price = byFee ? g.basePrice : markupPrice(g.basePrice, markupMode, d.markupValue);
    const profit = byFee ? unitServiceFee(g) : round2(price - g.basePrice);
    const termOk = !d.on || type === "sale" || rentTermOk(d.rentStart, d.rentEnd);
    return { g, d, available, qty, qtyOk, markupOk, exceeds, price, profit, termOk };
  });
  const included = lineState.filter((x) => x.d.on);
  // 区域禁售与运费随委托商品带入，服务商上架时不可修改
  const banText =
    head?.banAreas && head.banAreas.length > 0 ? head.banAreas.join("、") : "无禁售区域，全国可售 / 可租";
  const deliveryText = head?.delivery ?? "商家发货";
  const freightText = deliveryText === "买家自提" ? "买家自提，不产生运费" : (head?.freight ?? "委托方未设置运费方式");
  const taxText = head?.taxRate ? (head.taxRate === "不含税" ? "不含税报价" : `含税 ${head.taxRate}`) : "委托方未设置";
  const ok =
    included.length > 0 &&
    lineState.every((x) => x.qtyOk && x.markupOk && x.termOk);
  const totalQty = included.reduce((s, x) => s + x.qty, 0);
  const totalProfit = included.reduce((s, x) => s + x.profit * x.qty, 0);
  const totalBase = included.reduce((s, x) => s + x.g.basePrice * x.qty, 0);
  const totalPrice = included.reduce((s, x) => s + x.price * x.qty, 0);
  const totalDeposit = included.reduce((s, x) => s + (x.g.deposit ?? 0) * x.qty, 0);

  const submit = () => {
    if (!ok) return;
    const stamp = new Date().toISOString().slice(2, 10).replace(/-/g, "");
    const batches = new Set(items.flatMap((g) => g.listings.map((l) => l.batch)));
    const batch = `PS${stamp}${String(batches.size + 1).padStart(3, "0")}`;
    onConfirm(
      included.map(({ g, d, qty, price }, i) => {
        const common = {
          id: `PL${stamp}${String(batches.size + 1).padStart(3, "0")}${String(i + 1).padStart(2, "0")}`,
          batch,
          approval: "pending" as const,
          listedAt: nowStamp(),
          type,
          status: "on" as const,
          shopId: g.shopId,
          basePrice: g.basePrice,
          feeMode,
          serviceFeeRate: byFee ? g.serviceFeeRate : undefined,
          markupMode,
          markupValue: byFee ? 0 : Number(d.markupValue),
          marketPrice: d.marketPrice ? Number(d.marketPrice) : undefined,
          price,
          quantity: qty,
          used: 0,
        };
        const listing: ProviderListing =
          type === "sale"
            ? { ...common, minOrder: d.minOrder ? Number(d.minOrder) : undefined }
            : {
                ...common,
                period: "天",
                deposit: g.deposit,
                rentStart: d.rentStart,
                rentEnd: d.rentEnd,
                minOrder: d.minOrder ? Number(d.minOrder) : undefined,
              };
        return { id: g.id, listing };
      }),
    );
  };

  const unitSuffix = priceSuffix(head);
  const cols = `24px minmax(130px,1fr) 72px 72px 90px${type === "rent" ? " 96px 72px" : ""} 110px 110px minmax(140px,1fr) 110px 100px${type === "rent" ? " 272px" : ""}`;

  return (
    <Modal
      title={relist ? "重新上架" : byFee ? "按原价上架" : "加价上架"}
      titleId="provider-list-dialog-title"
      mode="page"
      backLabel={backLabel}
      onClose={onClose}
      footer={
        <>
          <span className="mr-auto text-xs text-muted-foreground">
            {included.length > 0
              ? `将在「${providerShopName(head.shopId)}」生成 1 张上架单：${included.length} 个规格共 ${totalQty.toLocaleString()} ${head.unit}，${byFee ? "全部售出预计服务费" : "预计服务收益"} ¥ ${fmtPrice(round2(totalProfit))}；提交后待平台审批`
              : byFee
                ? "服务费模式：按委托价原价上架，不可加价；上架店铺由受理店铺带入"
                : "上架以整个受托商品为单位，按规格分别加价、定量；上架店铺由受理店铺带入"}
          </span>
          <Button variant="outline" size="sm" onClick={onClose}>
            取消
          </Button>
          <Button
            size="sm"
            className={PRIMARY_BTN}
            disabled={!ok}
            onClick={submit}
          >
            提交上架
          </Button>
        </>
      }
    >
      <div className="grid gap-3 rounded bg-muted/40 px-3 py-2 text-xs sm:grid-cols-6">
        <span className="flex min-w-0 flex-col gap-0.5 sm:col-span-2">
          <span className="text-muted-foreground">商品</span>
          <span className="truncate font-medium" title={head.name}>
            {head.name}
          </span>
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-muted-foreground">委托方</span>
          <span className="truncate" title={head.seller}>
            {head.seller}
          </span>
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-muted-foreground">上架店铺</span>
          <ShopChip shopId={head.shopId} />
        </span>
        <span className="flex flex-col items-start gap-0.5">
          <span className="text-muted-foreground">租售方式</span>
          <Tag className={bizMeta[type].className}>{bizMeta[type].label}</Tag>
        </span>
        <span className="flex flex-col gap-0.5">
          <span className="text-muted-foreground">规格 / 单位</span>
          <span>
            {items.length} 个 · {head.unit}
          </span>
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {acceptedModes.length > 1 && (
          <DialogField
            label="收益方式"
            required
            hint="受理时勾选了多种收益方式，本张上架单选择其一；切换后下方明细按所选方式重新计算"
          >
            <div role="radiogroup" aria-label="收益方式" className="flex h-9 items-center gap-4 text-sm">
              {acceptedModes.map((m) => (
                <label key={m} className="flex items-center gap-1.5">
                  <input
                    type="radio"
                    name="listing-fee-mode"
                    checked={feeMode === m}
                    onChange={() => setFeeMode(m)}
                    className="accent-[#1890ff]"
                  />
                  {FEE_MODE_OPTION[m](head).title}
                </label>
              ))}
            </div>
          </DialogField>
        )}
        {byFee ? (
          <DialogField
            label={acceptedModes.length > 1 ? "服务费" : "收益方式"}
            hint="服务费模式：对外价 = 委托价，成交后按成交金额 × 费率向委托方收取服务费"
          >
            <div className="flex h-9 items-center gap-2 rounded border border-emerald-200 bg-emerald-50 px-3 text-sm text-emerald-700">
              <FeeModeTag mode="serviceFee" />
              按原价上架 · 服务费率 {head.serviceFeeRate ?? 0}%
            </div>
          </DialogField>
        ) : (
          <DialogField
            label="加价方式"
            required
            hint={`上架单内全部规格采用同一加价方式；委托方约定加价不超过委托价的 ${head.markupLimit ?? 0}%`}
          >
            <div
              role="radiogroup"
              aria-label="加价方式"
              className="flex h-9 items-center gap-4 text-sm"
            >
              {(
                [
                  ["percent", "按比例"],
                  ["fixed", "固定金额"],
                ] as [MarkupMode, string][]
              ).map(([m, label]) => (
                <label key={m} className="flex items-center gap-1.5">
                  <input
                    type="radio"
                    name="markup-mode"
                    checked={markupMode === m}
                    onChange={() => setMarkupMode(m)}
                    className="accent-[#1890ff]"
                  />
                  {label}
                </label>
              ))}
              <FeeModeTag mode="markup" />
            </div>
          </DialogField>
        )}
      </div>

      <DialogField
        label="上架明细"
        required
        hint={
          byFee
            ? `引用委托明细，勾选需要上架的规格并填写数量；对外价按委托价原价锁定，服务费 = 成交额 × ${head.serviceFeeRate ?? 0}%。已选 ${included.length} / ${items.length} 个规格`
            : `引用委托明细，勾选需要上架的规格并分别填写加价与数量；对外价 = 委托价 + 加价（加价 ≤ ${head.markupLimit ?? 0}%），差额为服务收益。已选 ${included.length} / ${items.length} 个规格`
        }
      >
        <div className="overflow-x-auto rounded border border-border">
          <div
            className="grid items-center gap-3 border-b border-border bg-muted/40 px-3 py-2 text-xs font-medium text-muted-foreground"
            style={{ gridTemplateColumns: cols }}
          >
            <input
              type="checkbox"
              aria-label={allOn ? "取消全选规格" : "全选规格"}
              checked={allOn}
              onChange={toggleAll}
              className="accent-[#1890ff]"
            />
            <span>规格型号</span>
            <span>库存</span>
            <span>可上架数量</span>
            <span>委托价</span>
            {type === "rent" && <span>单件原值</span>}
            {type === "rent" && <span>押金比例</span>}
            <span>市场单价</span>
            <span>{byFee ? "服务费率" : markupMode === "percent" ? "加价比例" : "加价金额"}</span>
            <span>{type === "sale" ? "销售单价（含税）" : "租金单价（含税）"}</span>
            <span>上架数量</span>
            <span>起订量</span>
            {type === "rent" && <span>租期（开始 - 结束）</span>}
          </div>
          {lineState.map(({ g, d, available, qtyOk, markupOk, exceeds, price, profit, termOk }) => (
            <div
              key={g.id}
              className={cn(
                "grid items-center gap-3 border-b border-border px-3 py-2 text-sm last:border-0",
                !d.on && "text-muted-foreground",
              )}
              style={{ gridTemplateColumns: cols }}
            >
              <input
                type="checkbox"
                aria-label={`上架 ${g.spec}`}
                checked={d.on}
                onChange={(e) => setLine(g.id, { on: e.target.checked })}
                className="accent-[#1890ff]"
              />
              <span className="truncate font-medium" title={g.spec}>
                {g.spec}
              </span>
              <span className="text-xs tabular-nums">
                {g.quantity.toLocaleString()} {g.unit}
              </span>
              <span
                className={cn("text-xs tabular-nums", available <= 0 && "text-[#fa8c16]")}
                title={available <= 0 ? "数量已全部被在架 / 审核中的上架单占用，需先下架或撤回后再上架" : undefined}
              >
                {available.toLocaleString()} {g.unit}
              </span>
              <span className="flex flex-col text-xs leading-4 tabular-nums">
                <span>¥ {fmtPrice(g.basePrice)}</span>
                <span className="text-[11px] text-muted-foreground">{unitSuffix}</span>
              </span>
              {type === "rent" && (
                <span className="flex flex-col text-xs leading-4 tabular-nums">
                  <span>{g.originalValue !== undefined ? `¥ ${fmtPrice(g.originalValue)}` : "—"}</span>
                  <span className="text-[11px] text-muted-foreground">/ {g.unit}</span>
                </span>
              )}
              {type === "rent" && (
                <span className="text-xs tabular-nums">
                  {g.depositRatio !== undefined ? `${g.depositRatio}%` : "—"}
                </span>
              )}
              <DialogInput
                label={`${g.spec} 市场单价`}
                type="number"
                value={d.marketPrice}
                onChange={(v) => setLine(g.id, { marketPrice: v })}
                placeholder="参考价"
                prefix="¥"
                disabled={!d.on}
              />
              {byFee ? (
                <span className="flex h-9 items-center text-xs tabular-nums text-muted-foreground">
                  {g.serviceFeeRate ?? 0}%
                </span>
              ) : (
                <span className="flex flex-col gap-0.5">
                  <DialogInput
                    label={`${g.spec} 加价`}
                    type="number"
                    value={d.markupValue}
                    onChange={(v) => setLine(g.id, { markupValue: v })}
                    placeholder="0"
                    prefix={markupMode === "fixed" ? "+ ¥" : "+"}
                    suffix={markupMode === "percent" ? "%" : undefined}
                    invalid={!markupOk}
                    disabled={!d.on}
                  />
                  {exceeds && d.on && (
                    <span className="text-[11px] leading-4 text-red-600">
                      超出上限 {g.markupLimit}%
                    </span>
                  )}
                </span>
              )}
              <span
                className={cn(
                  "flex h-9 flex-col justify-center rounded border px-2 text-xs leading-4 tabular-nums",
                  d.on
                    ? byFee
                      ? "border-emerald-200 bg-emerald-50"
                      : "border-[#1890ff]/40 bg-[#1890ff]/5"
                    : "border-border bg-muted/40",
                )}
              >
                <span
                  className={cn(
                    "text-sm font-medium",
                    d.on && (byFee ? "text-emerald-700" : "text-[#1890ff]"),
                  )}
                >
                  ¥ {fmtPrice(price)}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {byFee ? "服务费" : "收益"} ¥ {fmtPrice(round2(profit * 1000) / 1000)} {unitSuffix}
                </span>
              </span>
              <DialogInput
                label={`${g.spec} 上架数量`}
                type="number"
                value={d.quantity}
                onChange={(v) => setLine(g.id, { quantity: v })}
                placeholder="0"
                suffix={g.unit}
                invalid={!qtyOk}
                disabled={!d.on}
              />
              <DialogInput
                label={`${g.spec} 起订量`}
                type="number"
                value={d.minOrder}
                onChange={(v) => setLine(g.id, { minOrder: v })}
                placeholder="不限"
                suffix={g.unit}
                disabled={!d.on}
              />
              {type === "rent" && (
                <span className="flex flex-col gap-0.5">
                  <span className="flex items-center gap-1.5">
                    <input
                      type="date"
                      aria-label={`${g.spec} 租期开始`}
                      value={d.rentStart}
                      max={d.rentEnd || undefined}
                      onChange={(e) => setLine(g.id, { rentStart: e.target.value })}
                      disabled={!d.on}
                      aria-invalid={!termOk}
                      className={cn(
                        "h-9 w-full min-w-0 rounded border bg-background px-2 text-sm tabular-nums outline-none focus:border-[#1890ff] disabled:opacity-50",
                        !termOk && "border-[#ff4d4f]",
                      )}
                    />
                    <span className="text-muted-foreground">-</span>
                    <input
                      type="date"
                      aria-label={`${g.spec} 租期结束`}
                      value={d.rentEnd}
                      min={d.rentStart || undefined}
                      onChange={(e) => setLine(g.id, { rentEnd: e.target.value })}
                      disabled={!d.on}
                      aria-invalid={!termOk}
                      className={cn(
                        "h-9 w-full min-w-0 rounded border bg-background px-2 text-sm tabular-nums outline-none focus:border-[#1890ff] disabled:opacity-50",
                        !termOk && "border-[#ff4d4f]",
                      )}
                    />
                  </span>
                  {!termOk && (
                    <span className="text-[11px] leading-4 text-[#ff4d4f]">
                      请填写租期，结束日期不可早于开始日期
                    </span>
                  )}
                </span>
              )}
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-border bg-muted/30 px-3 py-2 text-xs">
            <span className="text-muted-foreground">上架汇总</span>
            <span>
              <span className="text-muted-foreground">已选规格 </span>
              <span className="tabular-nums">
                {included.length} / {items.length}
              </span>
            </span>
            <span>
              <span className="text-muted-foreground">上架数量合计 </span>
              <span className="tabular-nums">
                {totalQty.toLocaleString()} {head.unit}
              </span>
            </span>
            <span>
              <span className="text-muted-foreground">委托价合计 </span>
              <span className="tabular-nums">¥ {fmtPrice(round2(totalBase))}</span>
            </span>
            <span>
              <span className="text-muted-foreground">{type === "sale" ? "对外销售额合计 " : "对外日租金合计 "}</span>
              <span className="tabular-nums">¥ {fmtPrice(round2(totalPrice))}</span>
            </span>
            <span>
              <span className="text-muted-foreground">{byFee ? "预计服务费 " : "预计服务收益 "}</span>
              <span className={cn("tabular-nums font-medium", byFee ? "text-emerald-700" : "text-[#1890ff]")}>
                ¥ {fmtPrice(round2(totalProfit))}
              </span>
            </span>
            {type === "rent" && (
              <span>
                <span className="text-muted-foreground">押金合计 </span>
                <span className="tabular-nums">¥ {fmtPrice(round2(totalDeposit))}</span>
              </span>
            )}
          </div>
        </div>
      </DialogField>

      <DialogField label="税率与区域禁售、运费" hint="随委托单带入，由委托方设定，服务商上架不可修改">
        <dl className="grid gap-x-6 gap-y-2 rounded border border-border bg-muted/30 px-3 py-3 text-sm sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <dt className="text-xs text-muted-foreground">税率</dt>
            <dd className="min-w-0 break-words leading-5">{taxText}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-xs text-muted-foreground">区域禁售</dt>
            <dd className="min-w-0 break-words leading-5">{banText}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-xs text-muted-foreground">发货方式</dt>
            <dd className="min-w-0 break-words leading-5">{deliveryText}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-xs text-muted-foreground">运费方式</dt>
            <dd className="min-w-0 break-words leading-5">{freightText}</dd>
          </div>
        </dl>
      </DialogField>
    </Modal>
  );
}

type ListingEditPatch = Pick<
  ProviderListing,
  "markupMode" | "markupValue" | "price" | "quantity" | "minOrder" | "rentStart" | "rentEnd"
>;

/** 编辑上架记录：仅上架单待审批时可编辑，带入商品与委托信息（不可改），调整该规格记录的加价、交易条件与上架数量 */
function EditDialog({
  goods,
  listing,
  onClose,
  onConfirm,
}: {
  goods: EntrustedGoods;
  listing: ProviderListing;
  onClose: () => void;
  onConfirm: (listingId: string, patch: ListingEditPatch) => void;
}) {
  const type = goods.type;
  const base = goods.basePrice;
  const unitSuffix = priceSuffix(goods);
  const byFee = listing.feeMode === "serviceFee";
  const [markupMode, setMarkupMode] = useState<MarkupMode>(
    listing?.markupMode ?? "percent",
  );
  const [markupValue, setMarkupValue] = useState(
    listing ? String(listing.markupValue) : "",
  );
  const [quantity, setQuantity] = useState(
    listing ? String(listing.quantity) : "",
  );
  const [minOrder, setMinOrder] = useState(
    listing?.minOrder ? String(listing.minOrder) : "",
  );
  const [rentStart, setRentStart] = useState(listing.rentStart ?? "");
  const [rentEnd, setRentEnd] = useState(listing.rentEnd ?? "");

  const otherLocked = lockedQty(goods) - (listing.status === "on" ? listing.quantity : 0);
  const available = goods.quantity - otherLocked;
  const markup = byFee ? 0 : Number(markupValue);
  const exceeds = !byFee && markupValue !== "" && markupExceeds(goods, markupMode, markup);
  const markupOk = byFee || (markupValue !== "" && markup >= 0 && !exceeds);
  const price = byFee
    ? base
    : markupOk
      ? round2(markupMode === "percent" ? base * (1 + markup / 100) : base + markup)
      : base;
  const profit = byFee ? unitServiceFee(goods) : round2(price - base);
  const profitRate = base > 0 ? round2((profit / base) * 100) : 0;
  const qty = Number(quantity);
  const qtyOk =
    Number.isInteger(qty) && qty > 0 && qty <= available && qty >= listing.used;
  const qtyHint =
    quantity && !qtyOk
      ? qty > available
        ? `受托 ${goods.quantity.toLocaleString()} ${goods.unit}，其他上架中记录占用 ${otherLocked.toLocaleString()} ${goods.unit}，本条最多 ${available.toLocaleString()} ${goods.unit}`
        : qty < listing.used
          ? `本条已成交 ${listing.used.toLocaleString()} ${goods.unit}，上架数量不可低于该值`
          : "请输入大于 0 的整数"
      : `已成交 ${listing.used.toLocaleString()} ${goods.unit} · 本条最多可上架 ${available.toLocaleString()} ${goods.unit}`;
  const nextMinOrder = minOrder ? Number(minOrder) : undefined;
  const termOk = type === "sale" || rentTermOk(rentStart, rentEnd);
  const changed =
    markupMode !== listing.markupMode ||
    markup !== listing.markupValue ||
    qty !== listing.quantity ||
    nextMinOrder !== listing.minOrder ||
    (type === "rent" && (rentStart !== listing.rentStart || rentEnd !== listing.rentEnd));
  const ok = markupOk && qtyOk && termOk && changed;

  return (
    <Modal
      title={`编辑上架记录 ${listing.id}`}
      titleId="provider-edit-dialog-title"
      width="max-w-[600px]"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose}>
            取消
          </Button>
          <Button
            size="sm"
            className={PRIMARY_BTN}
            disabled={!ok}
            onClick={() =>
              onConfirm(listing.id, {
                markupMode,
                markupValue: markup,
                price,
                quantity: qty,
                minOrder: nextMinOrder,
                rentStart: type === "rent" ? rentStart : listing.rentStart,
                rentEnd: type === "rent" ? rentEnd : listing.rentEnd,
              })
            }
          >
            保存修改
          </Button>
        </>
      }
    >
      <GoodsSummary goods={goods} />
      <div className="grid gap-3 rounded border border-dashed border-border px-3 py-2 text-xs sm:grid-cols-3">
        <span className="flex flex-col gap-0.5">
          <span className="text-muted-foreground">上架单号</span>
          <span className="font-mono">{listing.id}</span>
        </span>
        <span className="flex flex-col gap-0.5">
          <span className="text-muted-foreground">
            {bizMeta[type].label}委托价
          </span>
          <span className="tabular-nums">
            ¥ {fmtPrice(base)} {unitSuffix}
          </span>
        </span>
        <span className="flex flex-col gap-0.5">
          <span className="text-muted-foreground">
            {type === "rent" ? "押金" : "上架时间"}
          </span>
          <span className="tabular-nums">
            {type === "rent"
              ? `¥ ${fmtPrice(goods.deposit ?? 0)} / ${goods.unit}`
              : listing.listedAt}
          </span>
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {byFee ? (
          <DialogField
            label="收益方式"
            hint="服务费模式：对外价按委托价原价锁定，不可加价"
          >
            <div className="flex h-9 items-center gap-2 rounded border border-emerald-200 bg-emerald-50 px-3 text-sm text-emerald-700">
              <FeeModeTag mode="serviceFee" />
              按原价上架 · 服务费率 {listing.serviceFeeRate ?? goods.serviceFeeRate ?? 0}%
            </div>
          </DialogField>
        ) : (
          <>
            <DialogField label="加价方式" required>
              <div
                role="radiogroup"
                aria-label="加价方式"
                className="flex h-9 items-center gap-4 text-sm"
              >
                {(
                  [
                    ["percent", "按比例"],
                    ["fixed", "固定金额"],
                  ] as [MarkupMode, string][]
                ).map(([m, label]) => (
                  <label key={m} className="flex items-center gap-1.5">
                    <input
                      type="radio"
                      name="edit-markup-mode"
                      checked={markupMode === m}
                      onChange={() => setMarkupMode(m)}
                      className="accent-[#1890ff]"
                    />
                    {label}
                  </label>
                ))}
              </div>
            </DialogField>
            <DialogField
              label={markupMode === "percent" ? "加价比例" : "加价金额"}
              required
              hint={
                exceeds
                  ? `超出委托方允许的加价幅度上限 ${goods.markupLimit}%`
                  : `委托价由委托方给定，加价不超过委托价的 ${goods.markupLimit ?? 0}%`
              }
            >
              <DialogInput
                label="加价"
                type="number"
                value={markupValue}
                onChange={setMarkupValue}
                placeholder="0"
                prefix={markupMode === "fixed" ? "+ ¥" : "+"}
                suffix={markupMode === "percent" ? "%" : unitSuffix}
                invalid={markupValue !== "" && !markupOk}
              />
            </DialogField>
          </>
        )}
        <DialogField label={type === "sale" ? "对外售价" : "对外租金"}>
          <div
            className={cn(
              "flex h-9 items-center justify-between rounded border px-3 text-sm tabular-nums",
              byFee ? "border-emerald-200 bg-emerald-50" : "border-[#1890ff]/40 bg-[#1890ff]/5",
            )}
          >
            <span className={cn("font-medium", byFee ? "text-emerald-700" : "text-[#1890ff]")}>
              ¥ {fmtPrice(price)}{" "}
              <span className="text-xs font-normal text-muted-foreground">
                {unitSuffix}
              </span>
            </span>
            <span className="text-xs text-muted-foreground">
              {byFee ? "服务费" : "收益"} ¥ {fmtPrice(round2(profit * 1000) / 1000)}（{profitRate}%）
            </span>
          </div>
        </DialogField>
        <DialogField label="起订量">
          <DialogInput
            label="起订量"
            type="number"
            value={minOrder}
            onChange={setMinOrder}
            placeholder="不限"
            suffix={goods.unit}
          />
        </DialogField>
        {type === "rent" && (
          <DialogField
            label="租期"
            required
            hint={termOk ? "该规格可出租的起止日期" : "请填写租期，结束日期不可早于开始日期"}
          >
            <span className="flex items-center gap-1.5">
              <input
                type="date"
                aria-label="租期开始"
                value={rentStart}
                max={rentEnd || undefined}
                onChange={(e) => setRentStart(e.target.value)}
                aria-invalid={!termOk}
                className={cn(
                  "h-9 w-full min-w-0 rounded border bg-background px-2 text-sm tabular-nums outline-none focus:border-[#1890ff]",
                  !termOk && "border-[#ff4d4f]",
                )}
              />
              <span className="text-muted-foreground">-</span>
              <input
                type="date"
                aria-label="租期结束"
                value={rentEnd}
                min={rentStart || undefined}
                onChange={(e) => setRentEnd(e.target.value)}
                aria-invalid={!termOk}
                className={cn(
                  "h-9 w-full min-w-0 rounded border bg-background px-2 text-sm tabular-nums outline-none focus:border-[#1890ff]",
                  !termOk && "border-[#ff4d4f]",
                )}
              />
            </span>
          </DialogField>
        )}
        <div className="sm:col-span-2">
          <DialogField label="上架数量" required hint={qtyHint}>
            <DialogInput
              label="上架数量"
              type="number"
              value={quantity}
              onChange={setQuantity}
              placeholder="0"
              suffix={goods.unit}
            />
          </DialogField>
        </div>
      </div>
    </Modal>
  );
}

const OFF_REASONS = [
  "商家调整底价",
  "库存不足",
  "暂停代理",
  "委托即将到期",
  "其他",
];

function OffDialog({
  goods,
  onClose,
  onConfirm,
}: {
  goods: EntrustedGoods;
  onClose: () => void;
  onConfirm: (note: string) => void;
}) {
  const [reason, setReason] = useState("");
  const onCount = goods.listings.filter((l) => l.status === "on").length;
  return (
    <Modal
      title="确认下架？"
      titleId="provider-off-dialog-title"
      width="max-w-[440px]"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose}>
            取消
          </Button>
          <Button
            size="sm"
            className="bg-red-600 text-white hover:bg-red-600/90"
            disabled={!reason}
            onClick={() => onConfirm(reason)}
          >
            确认下架
          </Button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-muted-foreground">
        「{goods.name}」的 {onCount}{" "}
        条上架中记录将同步下架，买/租方无法浏览和下单；委托关系保留，可随时重新上架。
      </p>
      <DialogField label="下架原因" required>
        <Select
          label="下架原因"
          placeholder="请选择原因"
          value={reason}
          options={OFF_REASONS}
          onChange={setReason}
        />
      </DialogField>
    </Modal>
  );
}

type Action = "detail" | "edit" | "accept" | "return" | "list" | "off";

/** 商品级操作：受理 / 退回 / 上架以整个受托商品为单位；编辑在上架记录中进行（待审批时）；下架按规格 */
function Actions({
  items,
  onAction,
}: {
  items: EntrustedGoods[];
  onAction: (a: Action) => void;
}) {
  const head = items[0];
  const single = items.length === 1;
  const detailLink = <ActionLink onClick={() => onAction("detail")}>详情</ActionLink>;
  const returnLink = (
    <ActionLink tone="danger" onClick={() => onAction("return")}>
      退回
    </ActionLink>
  );
  const canList = items.some(
    (g) => isAccepted(g) && g.quantity - lockedQty(g) > 0,
  );
  const map: Record<EntrustStatus, React.ReactNode> = {
    pending: (
      <>
        {detailLink}
        <ActionLink onClick={() => onAction("accept")}>受理</ActionLink>
          <ActionLink tone="danger" onClick={() => onAction("return")}>
            退回
        </ActionLink>
      </>
    ),
    accepted: (
      <>
        {detailLink}
        {canList && <ActionLink onClick={() => onAction("list")}>上架</ActionLink>}
        {returnLink}
      </>
    ),
    listed: (
      <>
        {detailLink}
        {canList && <ActionLink onClick={() => onAction("list")}>上架</ActionLink>}
        {single && (
          <ActionLink tone="danger" onClick={() => onAction("off")}>
            下架
          </ActionLink>
        )}
      </>
    ),
    off: (
      <>
        {detailLink}
        {canList && <ActionLink onClick={() => onAction("list")}>重新上架</ActionLink>}
        {returnLink}
      </>
    ),
    returned: detailLink,
  };
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {map[head.status]}
    </span>
  );
}

const columns =
  "100px minmax(170px,1.4fr) minmax(110px,1fr) minmax(120px,1fr) 72px 92px 92px 90px 90px 88px 100px";
const ACTION_WIDTH = "160px";
const specSummaryColumns =
  "108px minmax(150px,1.2fr) 64px 130px 100px 100px 100px 110px";
const listingColumns = (rent: boolean) =>
  `minmax(130px,1fr) minmax(150px,1.1fr)${rent ? " 110px 110px" : ""} 100px${rent ? " 120px" : ""} minmax(160px,1fr) 96px 120px`;

function rentTermText(l: { rentStart?: string; rentEnd?: string }) {
  return l.rentStart && l.rentEnd ? `${l.rentStart} 至 ${l.rentEnd}` : "—";
}

const approvalMeta: Record<ApprovalStatus, { label: string; className: string }> = {
  pending: {
    label: "待审批",
    className: "bg-amber-50 text-amber-700 ring-amber-200",
  },
  approved: {
    label: "已审批",
    className: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
};

/** 上架单的区域禁售 / 运费说明：优先取上架时填写的规则，历史记录沿用委托方商品设置 */
function listingRulesText(l: ProviderListing, g: EntrustedGoods) {
  if (l.rules) return listingRulesDetail(l.rules);
  const delivery = g.delivery ?? "商家发货";
  return {
    ban: g.banAreas && g.banAreas.length > 0 ? g.banAreas.join("、") : "无禁售区域，全国可售 / 可租",
    delivery,
    freight: delivery === "买家自提" ? "买家自提，不产生运费" : (g.freight ?? "沿用委托方运费方式"),
  };
}

/**
 * 一组同名受托商品的全部上架记录：按上架单分组，单头展示上架时间、审批状态与区域禁售 / 运费；
 * 单内按规格逐条列出上架明细（出租时含单件原值），待审批记录可编辑；readonly 时仅查看
 */
function GroupListingTable({
  items,
  readonly,
  onEdit,
  onOff,
  onRelist,
}: {
  items: EntrustedGoods[];
  readonly?: boolean;
  onEdit?: (goodsId: string, listingId: string) => void;
  onOff?: (goodsId: string, listingId: string) => void;
  onRelist?: () => void;
}) {
  const rows = items.flatMap((g) => g.listings.map((l) => ({ g, l })));
  const batches = Array.from(new Set(rows.map((r) => r.l.batch)))
    .map((batch) => {
      const lines = rows
        .filter((r) => r.l.batch === batch)
        .sort((a, b) => a.g.spec.localeCompare(b.g.spec, "zh-CN"));
      return { batch, lines, head: lines[0] };
    })
    .sort((a, b) => b.head.l.listedAt.localeCompare(a.head.l.listedAt));
  if (rows.length === 0)
    return (
      <div className="rounded border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
        尚未上架，受理后可在操作列点击「上架」按约定的收益方式上架
      </div>
    );
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-muted-foreground">
        共 {batches.length} 张上架单 · {rows.length} 条规格记录
        {!readonly && rows.some((r) => r.l.approval === "pending") ? " · 待审批记录可编辑" : ""}
      </p>
      {batches.map(({ batch, lines, head }) => {
        const type = head.l.type;
        const rent = type === "rent";
        const cols = listingColumns(rent);
        const unit = head.g.unit;
        const ap = approvalMeta[head.l.approval];
        const rules = listingRulesText(head.l, head.g);
        const allOff = lines.every((r) => r.l.status === "off");
        return (
          <div key={batch} className="overflow-hidden rounded border border-border bg-card">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border bg-muted/30 px-3 py-2 text-xs">
              <span className="font-mono font-medium">{batch}</span>
              <Tag className={bizMeta[type].className}>{bizMeta[type].label}</Tag>
              <Tag className={ap.className}>{ap.label}</Tag>
              {allOff && <Tag className="bg-muted text-muted-foreground ring-border">已下架</Tag>}
              <span className="font-mono text-muted-foreground">{head.l.listedAt}</span>
              <span className="text-muted-foreground">
                {head.l.feeMode === "serviceFee"
                  ? `原价上架 · 服务费率 ${head.l.serviceFeeRate ?? 0}%`
                  : head.l.markupMode === "percent"
                    ? "按比例加价"
                    : "按固定金额加价"}
              </span>
              <span className="ml-auto text-muted-foreground">
                {lines.length} 个规格 · 上架{" "}
                {lines.reduce((s, r) => s + r.l.quantity, 0).toLocaleString()} {unit}
              </span>
            </div>
            <div
              className="grid items-center gap-3 border-b border-border bg-muted/40 px-3 py-2 text-xs font-medium text-muted-foreground"
              style={{ gridTemplateColumns: cols }}
            >
              <span>规格型号</span>
              <span>{rent ? "对外租金" : "对外售价"}</span>
              {rent && <span>单件原值</span>}
              {rent && <span>押金</span>}
              <span>起订量</span>
              {rent && <span>租期</span>}
              <span>{rent ? "已租 / 上架" : "已售 / 上架"}</span>
              <span>状态</span>
              <span>{readonly ? "审批" : "操作"}</span>
            </div>
            {lines.map(({ g, l }) => {
              const suffix = l.type === "sale" ? `/ ${g.unit}` : `/ ${g.unit} / ${l.period}`;
              const lineAp = approvalMeta[l.approval];
              return (
                <div
                  key={l.id}
                  className="grid items-center gap-3 border-b border-border px-3 py-2 text-sm last:border-0"
                  style={{ gridTemplateColumns: cols }}
                >
                  <span className="flex min-w-0 flex-col leading-4">
                    <span className="truncate text-xs font-medium" title={g.spec}>
                      {g.spec}
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">{l.id}</span>
                  </span>
                  <span className="flex flex-col leading-tight">
                    <span className="tabular-nums">
                      ¥ {fmtPrice(l.price)} {suffix}
                    </span>
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      委托价 ¥ {fmtPrice(l.basePrice)} ·{" "}
                      {l.feeMode === "serviceFee"
                        ? `服务费率 ${l.serviceFeeRate ?? 0}%`
                        : l.markupMode === "percent"
                          ? `加价 ${l.markupValue}%`
                          : `加价 ¥ ${fmtPrice(l.markupValue)}`}
                      {l.marketPrice !== undefined ? ` · 市场价 ¥ ${fmtPrice(l.marketPrice)}` : ""}
                    </span>
                  </span>
                  {rent && (
                    <span className="flex flex-col text-xs leading-4 tabular-nums">
                      <span>{g.originalValue !== undefined ? `¥ ${fmtPrice(g.originalValue)}` : "—"}</span>
                      <span className="text-[11px] text-muted-foreground">
                        {g.depositRatio !== undefined ? `押金比例 ${g.depositRatio}%` : `/ ${g.unit}`}
                      </span>
                    </span>
                  )}
                  {rent && (
                    <span className="text-xs tabular-nums">
                      ¥ {fmtPrice(l.deposit ?? 0)} / {g.unit}
                    </span>
                  )}
                  <span className="text-xs tabular-nums">
                    {l.minOrder ? `${l.minOrder.toLocaleString()} ${g.unit} 起订` : "不限"}
                  </span>
                  {rent && (
                    <span className="flex flex-col text-xs leading-4 tabular-nums">
                      <span>{l.rentStart ?? "—"}</span>
                      <span className="text-muted-foreground">至 {l.rentEnd ?? "—"}</span>
                    </span>
                  )}
                  <span className="tabular-nums">
                    {l.used.toLocaleString()} / {l.quantity.toLocaleString()} {g.unit}
                  </span>
                  <span className="flex flex-wrap gap-1">
                    <Tag
                      className={
                        l.status === "on"
                          ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                          : "bg-muted text-muted-foreground ring-border"
                      }
                    >
                      {l.status === "on" ? "上架中" : "已下架"}
                    </Tag>
                  </span>
                  {readonly ? (
                    <span className="flex">
                      <Tag className={lineAp.className}>{lineAp.label}</Tag>
                    </span>
                  ) : (
                    <span className="flex items-center gap-3">
                      {l.status === "on" && l.approval === "pending" && (
                        <ActionLink onClick={() => onEdit?.(g.id, l.id)}>编辑</ActionLink>
                      )}
                      {l.status === "on" ? (
                        <ActionLink tone="danger" onClick={() => onOff?.(g.id, l.id)}>
                          下架
                        </ActionLink>
                      ) : (
                        <ActionLink onClick={onRelist}>重新上架</ActionLink>
                      )}
                    </span>
                  )}
                </div>
              );
            })}
            <dl className="grid gap-x-6 gap-y-1 border-t border-border bg-muted/20 px-3 py-2 text-xs sm:grid-cols-2">
              <div className="flex gap-2">
                <dt className="shrink-0 text-muted-foreground">区域禁售</dt>
                <dd className="min-w-0 break-words">{rules.ban}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="shrink-0 text-muted-foreground">发货方式</dt>
                <dd className="min-w-0 break-words">{rules.delivery}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="shrink-0 text-muted-foreground">运费方式</dt>
                <dd className="min-w-0 break-words">{rules.freight}</dd>
              </div>
            </dl>
          </div>
        );
      })}
    </div>
  );
}


/** status 仅由列表上方的状态页签控制，不再出现在条件区 */
type Filters = {
  keyword: string;
  seller: string;
  shopId: string;
  type: BizType | "";
  status: EntrustStatus | "";
  from: string;
  to: string;
};
const emptyFilters: Filters = {
  keyword: "",
  seller: "",
  shopId: "",
  type: "",
  status: "",
  from: "",
  to: "",
};

function matches(g: EntrustedGoods, f: Filters) {
  const kw = f.keyword.trim().toLowerCase();
  if (
    kw &&
    !g.name.toLowerCase().includes(kw) &&
    !g.code.toLowerCase().includes(kw)
  )
    return false;
  if (f.seller && g.seller !== f.seller) return false;
  if (f.shopId && g.shopId !== f.shopId) return false;
  if (f.type && g.type !== f.type) return false;
  if (f.status && g.status !== f.status) return false;
  if (f.from && g.entrustedAt < f.from) return false;
  if (f.to && g.entrustedAt > f.to) return false;
  return true;
}

const DATE_INPUT =
  "h-9 min-w-0 flex-1 rounded border border-border bg-background px-2 text-sm text-foreground";

function FilterRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="w-16 shrink-0 text-right">{label}</span>
      {children}
    </div>
  );
}

/** 受托商品详情页：只读——委托信息、委托明细（各规格委托价 / 数量 / 运营状态）与全部上架记录；受理 / 退回 / 上架 / 下架等业务操作在列表与上架记录中进行 */
function EntrustDetail({
  group,
  onBack,
  onEditListing,
  onOffListing,
  onRelist,
}: {
  group: SpecGroup<EntrustedGoods>;
  onBack: () => void;
  onEditListing: (goodsId: string, listingId: string) => void;
  onOffListing: (goodsId: string, listingId: string) => void;
  onRelist: () => void;
}) {
  const items = group.items;
  const head = items[0];
  const single = items.length === 1;
  const allListings = items.flatMap((g) => g.listings);
  const totalQty = items.reduce((s, g) => s + g.quantity, 0);
  const listedQty = items.reduce((s, g) => s + lockedQty(g), 0);
  const onListings = allListings.filter((l) => l.status === "on");
  const used = allListings.reduce((s, l) => s + l.used, 0);
  const accepted = isAccepted(head);
  const accept = wasAccepted(head) ? acceptMeta.accepted : acceptMeta.pending;
  const types = Array.from(new Set(items.map((g) => g.type)));
  const entrustedAt = items.map((g) => g.entrustedAt).sort()[0];
  const acceptedAt = items
    .map((g) => g.acceptedAt)
    .filter(Boolean)
    .sort()[0];
  const updatedAt = items
    .map((g) => g.updatedAt)
    .sort()
    .at(-1);
  const operation = operationMeta(head);

  return (
    <div className="flex flex-col gap-4">
      <DetailHeader
        title={group.name}
        onBack={onBack}
        tags={
          <>
            {!single && (
              <Tag className="bg-[#1890ff]/10 text-[#1890ff] ring-[#1890ff]/20">
                {items.length} 规格
              </Tag>
            )}
            {types.map((t) => (
              <Tag key={t} className={bizMeta[t].className}>
                委托{bizMeta[t].label}
              </Tag>
            ))}
            <Tag className={accept.className}>{accept.label}</Tag>
            {head.status === "returned" && (
              <Tag className={statusMeta.returned.className}>已退回</Tag>
            )}
          </>
        }
        subtitle={
          <span className="flex flex-wrap gap-x-3 gap-y-1">
            <span className="font-mono">委托单 {head.id}</span>
            <span>委托方：{head.seller}</span>
            {head.shopId && (
              <span className="inline-flex items-center gap-1">
                受理店铺：
                <ShopChip shopId={head.shopId} />
              </span>
            )}
            <span>{head.subCategory}</span>
            <span>计量单位：{head.unit}</span>
          </span>
        }
        actions={
          <span className="text-xs text-muted-foreground">
            受理 / 退回 / 整单上架请回到列表操作；待审批的上架记录可在下方「上架记录」中编辑或按规格下架
          </span>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="委托数量"
          value={totalQty}
          unit={head.unit}
          hint={
            single
              ? `可上架 ${(totalQty - listedQty).toLocaleString()} ${head.unit}`
              : `${items.length} 个规格合计 · 可上架 ${(totalQty - listedQty).toLocaleString()} ${head.unit}`
          }
        />
        <StatCard
          label="上架数量"
          value={listedQty}
          unit={head.unit}
          hint={`${onListings.length} 条上架中记录 · 共 ${allListings.length} 条`}
        />
        <StatCard
          label="累计成交"
          value={used}
          unit={head.unit}
          hint="已售出 / 已租出合计"
        />
        <StatCard
          label="受理情况"
          value={accept.label}
          hint={
            head.status === "returned"
              ? `已退回 · ${head.statusNote ?? ""}`
              : acceptedAt
                ? `受理于 ${acceptedAt}${head.shopId ? ` · ${providerShopName(head.shopId)}` : ""}`
                : "委托单整体受理，受理时选择受理店铺"
          }
        />
      </div>

      <DetailSection title="委托信息">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <DescItem label="委托单号">
            <span className="font-mono text-xs">{head.id}</span>
          </DescItem>
          <DescItem label="商品名称">{group.name}</DescItem>
          {single && <DescItem label="规格型号">{head.spec}</DescItem>}
          <DescItem label="商品编码">
            <span className="font-mono text-xs">
              {Array.from(new Set(items.map((g) => g.code))).join("、")}
            </span>
          </DescItem>
          <DescItem label="委托方">{head.seller}</DescItem>
          <DescItem label="品类">{head.subCategory}</DescItem>
          <DescItem label="计量单位">{head.unit}</DescItem>
          <DescItem label="委托方式">
            {types.map((t) => bizMeta[t].label).join(" / ")}
          </DescItem>
          {single && (
            <DescItem label="委托价">
              <span className="tabular-nums">
                ¥ {fmtPrice(head.basePrice)} {priceSuffix(head)}
                {head.type === "rent" && head.deposit !== undefined
                  ? ` · 押金 ¥ ${fmtPrice(head.deposit)} / ${head.unit}`
                  : ""}
              </span>
            </DescItem>
          )}
          {single && operation && (
            <DescItem label="运营状态">
              <Tag className={operation.className}>{operation.label}</Tag>
            </DescItem>
          )}
          <DescItem label="委托时间">
            <span className="font-mono text-xs">{entrustedAt}</span>
          </DescItem>
          <DescItem label="受托时间">
            <span className="font-mono text-xs">{acceptedAt ?? "—"}</span>
          </DescItem>
          <DescItem label="最近更新">
            <span className="font-mono text-xs">{updatedAt}</span>
          </DescItem>
        </div>
      </DetailSection>

      <DetailSection
        title="委托明细"
        extra={`${items.length} 个规格 · 受托 ${totalQty.toLocaleString()} ${head.unit}；上架以整个商品为单位引用明细，按规格分别加价、定量`}
        flush
      >
          <div
            className="grid items-center gap-3 border-b border-border bg-muted/40 px-4 py-2 text-xs font-medium text-muted-foreground"
            style={{ gridTemplateColumns: specSummaryColumns }}
          >
            <span>规格编码</span>
            <span>规格型号</span>
            <span>方式</span>
            <span>委托价</span>
            <span>受托数量</span>
            <span>上架数量</span>
            <span>可上架</span>
            <span>运营状态</span>
          </div>
          {items.map((g) => {
            const op = operationMeta(g);
            return (
              <div
                key={g.id}
                className="grid items-center gap-3 border-b border-border px-4 py-2.5 text-sm last:border-0"
                style={{ gridTemplateColumns: specSummaryColumns }}
              >
                <span className="font-mono text-xs text-muted-foreground">
                  {g.code}
                </span>
                <span className="truncate font-medium" title={g.spec}>
                  {g.spec}
                </span>
                <span className="flex">
                  <Tag className={bizMeta[g.type].className}>
                    {bizMeta[g.type].label}
                  </Tag>
                </span>
                <span className="flex flex-col text-xs tabular-nums">
                  <span>
                    ¥ {fmtPrice(g.basePrice)} {priceSuffix(g)}
                  </span>
                  {g.type === "rent" && g.deposit !== undefined && (
                    <span className="text-[11px] text-muted-foreground">
                      押金 ¥ {fmtPrice(g.deposit)}
                    </span>
                  )}
                </span>
                <span className="tabular-nums">
                  {g.quantity.toLocaleString()} {g.unit}
                </span>
                <span className="tabular-nums">
                  {lockedQty(g).toLocaleString()} {g.unit}
                </span>
                <span className="tabular-nums">
                  {(g.quantity - lockedQty(g)).toLocaleString()} {g.unit}
                </span>
                <span className="flex min-w-0 flex-col items-start gap-1">
                  {op ? (
                    <Tag className={op.className}>{op.label}</Tag>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      {g.status === "returned"
                        ? "已退回"
                        : g.status === "pending"
                          ? "待受理"
                          : "待上架"}
                    </span>
                  )}
                </span>
              </div>
            );
          })}
        </DetailSection>

      <DetailSection
        title="上架记录"
        extra="按上架单展示上架明细（出租含单件原值）与该单的区域禁售、运费规则；加价模式差额为服务收益，服务费模式按成交额收取服务费。提交后待平台审批，审批通过前可编辑"
        flush
      >
        <div className="p-3">
          <GroupListingTable
            items={items}
            onEdit={onEditListing}
            onOff={onOffListing}
            onRelist={onRelist}
          />
        </div>
      </DetailSection>
    </div>
  );
}

export function ProviderGoods({
  onTitleChange,
  onGoShop,
}: {
  /** 页内打开上架时同步页面标题 */
  onTitleChange?: (title: string | null) => void;
  /** 上架被保证金拦截时跳转店铺管理缴纳 */
  onGoShop?: () => void;
}) {
  const [local, setGoods] = useState<EntrustedGoods[]>(seed);
  /** 待运营商品上架前校验：受理店铺未缴纳开店保证金时弹窗提醒，不进入上架页 */
  const [depositReminder, setDepositReminder] = useState<EntrustedGoods | null>(null);
  const records = useEntrusts();
  const goods = mergeRows(local, records);
  const [draft, setDraft] = useState<Filters>(emptyFilters);
  const [applied, setApplied] = useState<Filters>(emptyFilters);
  const [dialog, setDialog] = useState<{
    action: Exclude<Action, "detail">;
    id: string;
    listingId?: string;
  } | null>(null);
  /** 同一委托单下的全部规格：受理 / 退回按委托单整体生效 */
  const orderIds = (g: EntrustedGoods) =>
    goods
      .filter(
        (x) =>
          x.name === g.name && x.seller === g.seller && x.type === g.type,
      )
      .map((x) => x.id);
  const [detailKey, setDetailKey] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const sellers = Array.from(new Set(goods.map((g) => g.seller)));
  const providerShops = useProviderShops();
  const dialogGoods = dialog
    ? goods.find((g) => g.id === dialog.id)
    : undefined;
  const dialogItems = dialogGoods
    ? goods.filter((g) => orderKey(g) === orderKey(dialogGoods))
    : [];
  const dialogListing =
    dialogGoods && dialog?.listingId
      ? dialogGoods.listings.find((l) => l.id === dialog.listingId)
      : undefined;

  const update = (
    id: string | string[],
    patch: (g: EntrustedGoods) => EntrustedGoods,
    message: string,
  ) => {
    const ids = Array.isArray(id) ? id : [id];
    const stamp = nowStamp();
    const next = new Map<string, EntrustedGoods>();
    for (const g of goods) {
      if (ids.includes(g.id)) next.set(g.id, { ...patch(g), updatedAt: stamp });
    }
    setGoods((list) => {
      const touched = new Set(list.map((g) => g.id));
      const updated = list.map((g) => next.get(g.id) ?? g);
      const added = [...next.values()].filter((g) => !touched.has(g.id));
      return [...added, ...updated];
    });
    // 商家侧实时发起的委托单：受理 / 退回结果回写，商家列表同步变化
    const synced = new Set<string>();
    for (const g of next.values()) {
      if (!g.recordId || synced.has(g.recordId)) continue;
      if (g.status !== "accepted" && g.status !== "returned") continue;
      synced.add(g.recordId);
      const status = g.status;
      updateEntrust(g.recordId, (r) =>
        r.status === status
          ? r
          : {
              ...r,
              status,
              statusNote: status === "returned" ? g.statusNote : undefined,
              acceptedAt: status === "accepted" ? stamp : r.acceptedAt,
              providerShop:
                status === "accepted" && g.shopId ? providerShopName(g.shopId) : r.providerShop,
              acceptedFeeMode: status === "accepted" ? g.feeMode : r.acceptedFeeMode,
              acceptedFeeModes: status === "accepted" ? acceptedModesOf(g) : r.acceptedFeeModes,
            },
      );
    }
    setDialog(null);
    setToast(message);
    window.setTimeout(() => setToast(null), 2500);
  };

  const visible = goods.filter((g) => matches(g, applied));
  const base = goods.filter((g) => matches(g, { ...applied, status: "" }));
  const countOf = (s: EntrustStatus | "") =>
    s ? base.filter((g) => g.status === s).length : base.length;
  const selectStatus = (s: EntrustStatus | "") => {
    setDraft((d) => ({ ...d, status: s }));
    setApplied((a) => ({ ...a, status: s }));
  };
  const handleAction = (g: EntrustedGoods, action: Action) => {
    if (action === "detail") setDetailKey(orderKey(g));
    // 仅「已受理待上架」（待运营）商品上架时校验保证金；运营中 / 已下架等曾上架成功的商品不再拦截
    else if (
      action === "list" &&
      g.status === "accepted" &&
      depositUnpaid(providerShopById(g.shopId)?.deposit)
    )
      setDepositReminder(g);
    else setDialog({ action, id: g.id });
  };
  const editListing = (goodsId: string, listingId: string) =>
    setDialog({ action: "edit", id: goodsId, listingId });
  /** 按规格下架单条上架记录；该规格无上架中记录时运营状态转为已下架 */
  const offListing = (goodsId: string, listingId: string) => {
    const g = goods.find((x) => x.id === goodsId);
    if (!g) return;
    update(
      goodsId,
      (x) => {
        const listings = x.listings.map((l) =>
          l.id === listingId ? { ...l, status: "off" as const } : l,
        );
        const anyOn = listings.some((l) => l.status === "on");
        return {
          ...x,
          listings,
          status: anyOn ? x.status : "off",
          statusNote: anyOn ? x.statusNote : "服务商按规格下架",
        };
      },
      `已下架上架记录 ${listingId}：${g.name}（${g.spec}）`,
    );
  };

  const typeLabel = draft.type ? bizMeta[draft.type].label : "";
  const groups = groupOrders(visible);
  const detailGroup = detailKey
    ? groupOrders(goods.filter((g) => orderKey(g) === detailKey))[0]
    : undefined;

  const listItems =
    dialog?.action === "list" && dialogGoods
      ? dialogItems.filter((g) => isAccepted(g))
      : [];
  const listPage = dialogGoods && listItems.length > 0;
  const acceptPage = dialog?.action === "accept" && dialogGoods;
  const pageTitle = listPage
    ? listItems.every((g) => g.status === "off")
      ? "重新上架"
      : listItems[0].feeMode === "serviceFee"
        ? "按原价上架"
        : "加价上架"
    : acceptPage
      ? "受理委托"
      : null;
  useEffect(() => {
    onTitleChange?.(pageTitle);
  }, [pageTitle, onTitleChange]);

  return (
    <div className="flex flex-col gap-4">
      {listPage ? (
        <ListDialog
          key={orderKey(dialogGoods)}
          items={listItems}
          backLabel={detailGroup ? "返回委托详情" : "返回商品列表"}
          onClose={() => setDialog(null)}
          onConfirm={(created) => {
            const byId = new Map(created.map((c) => [c.id, c.listing]));
            const qty = created.reduce((s, c) => s + c.listing.quantity, 0);
            update(
              created.map((c) => c.id),
              (g) => {
                const l = byId.get(g.id);
                return l
                  ? {
                      ...g,
                      status: "listed",
                      statusNote: undefined,
                      listings: [l, ...g.listings],
                    }
                  : g;
              },
              `已提交上架单 ${created[0].listing.batch}：${dialogGoods.name}（${bizMeta[dialogGoods.type].label} ${created.length} 个规格共 ${qty.toLocaleString()} ${dialogGoods.unit}，待平台审批）`,
            );
          }}
        />
      ) : acceptPage ? (
        <AcceptDialog
          key={orderKey(dialogGoods)}
          goods={dialogGoods}
          siblings={goods.filter((g) => orderKey(g) === orderKey(dialogGoods))}
          shops={providerShops}
          backLabel={detailGroup ? "返回委托详情" : "返回商品列表"}
          onClose={() => setDialog(null)}
          onConfirm={(shopId, feeModes) =>
            update(
              orderIds(dialogGoods),
              (g) => ({
                ...g,
                status: "accepted",
                acceptedAt: nowStamp(),
                shopId,
                feeMode: feeModes[0],
                acceptedFeeModes: feeModes,
                statusNote: undefined,
              }),
              `已受理委托单 ${dialogGoods.id}：${dialogGoods.name}，归属「${providerShopName(shopId)}」，收益方式：${feeModes
                .map((m) => (m === "markup" ? "可加价上架" : "可按原价上架、按成交额收取服务费"))
                .join("；")}`,
            )
          }
        />
      ) : detailGroup ? (
        <EntrustDetail
          group={detailGroup}
          onBack={() => setDetailKey(null)}
          onEditListing={editListing}
          onOffListing={offListing}
          onRelist={() => handleAction(detailGroup.items[0], "list")}
        />
      ) : (
        <>
          <div className="flex flex-col gap-4 rounded-md bg-card p-5">
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <FilterRow label="商品">
                <input
                  aria-label="商品名称或编码"
                  value={draft.keyword}
                  placeholder="名称 / 编码"
                  onChange={(e) =>
                    setDraft({ ...draft, keyword: e.target.value })
                  }
                  className="h-9 flex-1 rounded border border-border bg-background px-3 text-sm placeholder:text-xs placeholder:text-muted-foreground/60"
                />
              </FilterRow>
              <FilterRow label="委托方">
                <Select
                  label="委托方"
                  placeholder="全部委托方"
                  value={draft.seller}
                  options={sellers}
                  onChange={(seller) => setDraft({ ...draft, seller })}
                />
              </FilterRow>
              <FilterRow label="受理店铺">
                <Select
                  label="受理店铺"
                  placeholder="全部店铺"
                  value={providerShopName(draft.shopId) === "—" ? "" : providerShopName(draft.shopId)}
                  options={providerShops.map((s) => s.name)}
                  onChange={(name) =>
                    setDraft({
                      ...draft,
                      shopId: providerShops.find((s) => s.name === name)?.id ?? "",
                    })
                  }
                />
              </FilterRow>
              <FilterRow label="委托方式">
                <Select
                  label="委托方式"
                  placeholder="全部"
                  value={typeLabel}
                  options={["出售", "出租"]}
                  onChange={(l) =>
                    setDraft({
                      ...draft,
                      type: l === "出售" ? "sale" : l === "出租" ? "rent" : "",
                    })
                  }
                />
              </FilterRow>
              <FilterRow label="委托时间">
                <input
                  type="date"
                  aria-label="委托开始日期"
                  value={draft.from}
                  max={draft.to || undefined}
                  onChange={(e) => setDraft({ ...draft, from: e.target.value })}
                  className={DATE_INPUT}
                />
                <span className="text-xs text-muted-foreground">至</span>
                <input
                  type="date"
                  aria-label="委托结束日期"
                  value={draft.to}
                  min={draft.from || undefined}
                  onChange={(e) => setDraft({ ...draft, to: e.target.value })}
                  className={DATE_INPUT}
                />
              </FilterRow>
            </div>
            <div className="flex items-center gap-2">
              <Button className={PRIMARY_BTN} onClick={() => setApplied(draft)}>
                <Search data-icon="inline-start" />
                查询
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setDraft(emptyFilters);
                  setApplied(emptyFilters);
                }}
              >
                重置
              </Button>
            </div>
          </div>

          <div className="overflow-hidden rounded-md border border-border bg-card">
            <div
              className="flex items-center gap-1 border-b border-border px-2 text-xs"
              role="tablist"
              aria-label="受托状态"
            >
              {(["", ...statusOrder] as (EntrustStatus | "")[]).map((s) => {
                const active = applied.status === s;
                return (
                  <button
                    key={s || "all"}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => selectStatus(s)}
                    className={cn(
                      "relative flex h-10 items-center gap-1.5 px-3 hover:text-foreground",
                      active
                        ? "font-medium text-[#1890ff]"
                        : "text-muted-foreground",
                    )}
                  >
                    {s ? statusMeta[s].label : "全部"}
                    <span
                      className={cn(
                        "tabular-nums",
                        active
                          ? "text-[#1890ff]"
                          : s
                            ? statusMeta[s].countClass
                            : "",
                      )}
                    >
                      {countOf(s)}
                    </span>
                    {active && (
                      <span
                        className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-[#1890ff]"
                        aria-hidden
                      />
                    )}
                  </button>
                );
              })}
              <span className="ml-auto pr-2 text-muted-foreground">
                同一委托单的多个规格归为一行，上架明细与区域禁售 / 运费在商品详情中查看；待审批的上架记录可在详情中编辑
              </span>
            </div>

            <div className="overflow-x-auto">
              <div style={{ minWidth: listMinWidth(columns, ACTION_WIDTH, "1360px") }}>
                <ListRow template={columns} index="header" action="操作" actionWidth={ACTION_WIDTH} header>
                  <span>商品编码</span>
                  <span>商品名称</span>
                  <span>委托方</span>
                  <span>受理店铺</span>
                  <span>委托方式</span>
                  <span>委托时间</span>
                  <span>受托时间</span>
                  <span>受托数量</span>
                  <span>上架数量</span>
                  <span>受理情况</span>
                  <span>运营状态</span>
                </ListRow>

                {visible.length === 0 && (
                  <p className="px-4 py-12 text-center text-sm text-muted-foreground">
                    没有符合筛选条件的受托商品
                  </p>
                )}

                {groups.map((grp, gi) => {
                  const items = grp.items;
                  const head = items[0];
                  const entrustedAt = items.map((g) => g.entrustedAt).sort()[0];
                  const acceptedAt = items
                    .map((g) => g.acceptedAt)
                    .filter(Boolean)
                    .sort()
                    .at(-1);
          const accept = wasAccepted(head)
            ? acceptMeta.accepted
                    : acceptMeta.pending;
                  return (
                    <ListRow
                      key={grp.key}
                      template={columns}
                      index={gi + 1}
                      actionWidth={ACTION_WIDTH}
                      action={
                        <Actions
                          items={items}
                          onAction={(action) => handleAction(head, action)}
                        />
                      }
                    >
                        <GroupCode codes={items.map((g) => g.code)} />
                        <GroupName name={grp.name} size={items.length} />
                        <span className="truncate text-xs" title={head.seller}>
                          {head.seller}
                        </span>
                        {head.shopId ? (
                          <ShopChip shopId={head.shopId} />
                        ) : (
                          <span
                            className="text-xs text-muted-foreground"
                            title="受理时选择受理店铺"
                          >
                            {head.status === "pending" ? "受理时选择" : "—"}
                          </span>
                        )}
                        <span className="flex">
                          <Tag className={bizMeta[grp.type].className}>
                            {bizMeta[grp.type].label}
                          </Tag>
                        </span>
                        <span className="font-mono text-xs text-muted-foreground">
                          {entrustedAt}
                        </span>
                        <span className="font-mono text-xs text-muted-foreground">
                          {acceptedAt ? (
                            <span className="flex flex-col leading-4">
                              <span>{acceptedAt.slice(0, 10)}</span>
                              <span className="text-[11px]">
                                {acceptedAt.slice(11)}
                              </span>
                            </span>
                          ) : (
                            "—"
                          )}
                        </span>
                        <span className="tabular-nums">
                          {items
                            .reduce((n, g) => n + g.quantity, 0)
                            .toLocaleString()}{" "}
                          {head.unit}
                        </span>
                        <span className="tabular-nums">
                          {items
                            .reduce((n, g) => n + lockedQty(g), 0)
                            .toLocaleString()}{" "}
                          {head.unit}
                        </span>
                        <span className="flex">
                          <Tag className={accept.className}>{accept.label}</Tag>
                        </span>
                        <span className="flex min-w-0 flex-col items-start gap-1">
                          <StatusSummary
                            statuses={items
                              .map((g) => g.status)
                              .filter((st) => st === "listed" || st === "off")}
                            order={statusOrder}
                            meta={statusMeta}
                          />
                        </span>
                    </ListRow>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between px-4 py-3 text-xs text-muted-foreground">
              <span>
                共 {groups.length} 个商品 · {visible.length} 个规格
              </span>
              <span>最近更新：{visible[0]?.updatedAt ?? "—"}</span>
            </div>
          </div>
        </>
      )}

      {dialog?.action === "return" && dialogGoods && (
        <ReturnDialog
          goods={dialogGoods}
          onClose={() => setDialog(null)}
          onConfirm={(note) =>
            update(
              orderIds(dialogGoods),
              (g) => ({
                ...g,
                status: "returned",
                statusNote: note,
                listings: g.listings.map((l) => ({
                  ...l,
                  status: "off" as const,
                })),
              }),
              `已退回委托单 ${dialogGoods.id}：${dialogGoods.name}`,
            )
          }
        />
      )}
      {dialog?.action === "edit" && dialogGoods && dialogListing && (
        <EditDialog
          key={dialogListing.id}
          goods={dialogGoods}
          listing={dialogListing}
          onClose={() => setDialog(null)}
          onConfirm={(listingId, patch) =>
            update(
              dialogGoods.id,
              (g) => ({
                ...g,
                listings: g.listings.map((l) =>
                  l.id === listingId ? { ...l, ...patch } : l,
                ),
              }),
              `已保存：${dialogGoods.name}（对外价 ¥ ${fmtPrice(patch.price)}）`,
            )
          }
        />
      )}
      {dialog?.action === "off" && dialogGoods && (
        <OffDialog
          goods={dialogGoods}
          onClose={() => setDialog(null)}
          onConfirm={(note) =>
            update(
              dialogGoods.id,
              (g) => ({
                ...g,
                status: "off",
                statusNote: note,
                listings: g.listings.map((l) => ({
                  ...l,
                  status: "off" as const,
                })),
              }),
              `已下架：${dialogGoods.name}`,
            )
          }
        />
      )}

      {depositReminder && (
        <DepositReminderDialog
          shopName={providerShopName(depositReminder.shopId)}
          deposit={providerShopById(depositReminder.shopId)?.deposit}
          goodsName={depositReminder.name}
          onClose={() => setDepositReminder(null)}
          onGoPay={
            onGoShop
              ? () => {
                  setDepositReminder(null);
                  onGoShop();
                }
              : undefined
          }
        />
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-md bg-foreground px-4 py-2 text-sm text-background shadow-lg"
        >
          <CheckCircle2 className="size-4 text-emerald-400" aria-hidden />
          {toast}
        </div>
      )}
    </div>
  );
}
