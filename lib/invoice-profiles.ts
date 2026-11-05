import { DEMO } from "@/lib/orders-data";

export type InvoiceProfile = {
  /** 发票抬头（企业名称） */
  title: string;
  taxId: string;
  bank: string;
  address: string;
  email: string;
};

/** 演示用的企业开票信息，按企业名称检索 */
const KNOWN: Record<string, Omit<InvoiceProfile, "title">> = {
  [DEMO.seller]: {
    taxId: "91310115MA1K3XXXX1",
    bank: "工商银行临港支行 1001 2345 6789 0123 456",
    address: "上海市浦东新区临港大道 100 号 021-6000 0001",
    email: "finance@demo-seller.cn",
  },
  [DEMO.buyer]: {
    taxId: "91320100MA2B5XXXX2",
    bank: "建设银行南京江北支行 3200 1234 5678 9012 345",
    address: "江苏省南京市江北新区星火路 8 号 025-5800 0002",
    email: "ap@demo-buyer.cn",
  },
  [DEMO.provider]: {
    taxId: "91330100MA3C7XXXX3",
    bank: "招商银行杭州滨江支行 5710 9876 5432 1098 765",
    address: "浙江省杭州市滨江区江南大道 66 号 0571-8700 0003",
    email: "bill@demo-provider.cn",
  },
};

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * 企业在平台登记的开票信息。开票时据此自动带出购买方抬头、税号等，
 * 未登记的企业按名称生成稳定的演示数据。
 */
export function invoiceProfileOf(company: string): InvoiceProfile {
  const known = KNOWN[company];
  if (known) return { title: company, ...known };
  const h = hash(company);
  const digits = String(h).padStart(10, "0").slice(0, 10);
  return {
    title: company,
    taxId: `9131${digits.slice(0, 4)}MA${digits.slice(4, 6)}X${digits.slice(6, 10)}`,
    bank: `中国银行营业部 ${digits.slice(0, 4)} ${digits.slice(4, 8)} ${digits.slice(8, 10)}00 0000`,
    address: `企业注册地址见营业执照 021-${digits.slice(0, 4)} ${digits.slice(4, 8)}`,
    email: `finance@${digits.slice(0, 6)}.example.cn`,
  };
}
