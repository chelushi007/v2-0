"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  CalendarRange,
  CheckCircle2,
  CreditCard,
  FileCheck,
  FileSignature,
  FileText,
  Info,
  Landmark,
  PackageCheck,
  Paperclip,
  Store,
  Truck,
  Upload,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Select } from "@/components/shop-form-fields";
import { customNoOf } from "@/lib/contract-data";
import {
  DialogField,
  DialogInput,
  PRIMARY_BTN,
  Tag,
} from "@/components/goods-list";
import {
  Card,
  INPUT_CLS,
  InfoGrid,
  ModeOption,
  ReadonlyField,
  TEXTAREA_CLS,
} from "@/components/sale-page-shared";
import {
  AttachmentGallery,
  AttachmentUpload,
  VoucherPreview,
  VoucherUpload,
} from "@/components/payment-voucher";
import {
  TODAY,
  collectorName,
  daysBetween,
  depositStateOf,
  depositTotal,
  fmtMoney,
  pendingPayment,
  rentAmount,
  rentDays,
  rentSettled,
  rentPaidAmount,
  rentPrepaidRemaining,
  rentPrepaidTotal,
  isServiceFeeOrder,
  providerGain,
  rentInTransitShipments,
  rentReceivedQty,
  rentReceivedShipments,
  rentOrderLines,
  rentRemainingQty,
  rentShippedQty,
  rentStatusMeta,
  settleAmount,
  type Attachment,
  type DepositSettlement,
  type PayMethod,
  type PaymentVoucher,
  type PayTerm,
  type RentOrder,
  type RentShipment,
  type ShipMode,
  FREIGHT_TYPES,
  shipmentFreightType,
  shipmentFreightLabel,
  type FreightType,
  type Statement,
  type StatementCycle,
  type StatementState,
  type RentPayPlan,
} from "@/lib/orders-data";

/* =====================================================================
 * 通用：页头 / 订单信息卡 / 对账单标签
 * ===================================================================== */

const fmtRate = (n: number) =>
  `¥ ${n.toLocaleString("zh-CN", { maximumFractionDigits: 3 })}`;

/** 租赁语境下的履约方式说明 */
/** 履约方式：租赁业务统一为货款并行，不再区分预付 / 后付 */
export const rentTermLabel = (_t?: PayTerm) => "货款并行（发货、对账、付款互不前置，付款基于对账单）";

export function RentPageBar({
  title,
  order: o,
  onBack,
  extra,
}: {
  title: string;
  order: RentOrder;
  onBack: () => void;
  extra?: React.ReactNode;
}) {
  const meta = rentStatusMeta[o.status];
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft data-icon="inline-start" />
          返回租赁订单
        </Button>
        <span className="h-4 w-px bg-border" aria-hidden />
        <h1 className="text-base font-semibold">{title}</h1>
        <span className="font-mono text-xs text-muted-foreground">{o.id}</span>
        <Tag className={meta.className}>{meta.label}</Tag>
      </div>
      {extra}
    </div>
  );
}

/** 订单全部明细行的数量合计 */
export function rentTotalQty(o: RentOrder) {
  return rentOrderLines(o).reduce((sum, l) => sum + l.quantity, 0);
}

/** 数量合计的单位：各行单位一致时沿用，否则按「件」计 */
export function rentQtyUnit(o: RentOrder) {
  const units = new Set(rentOrderLines(o).map((l) => l.unit));
  return units.size === 1 ? [...units][0] : "件";
}

/** 租赁商品明细表：按商品 / 规格逐行列示数量、日租金、押金单价、租期与租金小计 */
export function RentLinesTable({
  order: o,
  amountLabel = "订单金额",
}: {
  order: RentOrder;
  amountLabel?: string;
}) {
  const days = rentDays(o);
  const rent = rentAmount(o);
  const deposit = depositTotal(o);
  const cols = "grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_0.8fr_1fr_1fr_1fr_1fr]";
  return (
    <div className="overflow-hidden rounded border border-border">
      <div
        className={cn(
          "grid bg-muted/50 px-4 py-2 text-xs text-muted-foreground",
          cols,
        )}
      >
        <span>商品</span>
        <span>规格</span>
        <span className="text-right">数量</span>
        <span className="text-right">日租金</span>
        <span className="text-right">押金单价</span>
        <span className="text-right">租期</span>
        <span className="text-right">租金小计</span>
      </div>
      {rentOrderLines(o).map((l) => (
        <div
          key={l.code}
          className={cn("grid items-center border-b border-border px-4 py-3 text-sm last:border-0", cols)}
        >
          <span className="truncate font-medium" title={l.name}>
            {l.name}
          </span>
          <span className="truncate text-muted-foreground" title={l.spec}>
            {l.spec}
          </span>
          <span className="text-right tabular-nums">
            {l.quantity.toLocaleString()} {l.unit}
          </span>
          <span className="text-right tabular-nums">
            {fmtRate(l.unitPrice)} / {l.unit} / 天
          </span>
          <span className="text-right tabular-nums">
            {fmtRate(l.deposit ?? o.deposit)} / {l.unit}
          </span>
          <span className="flex flex-col items-end tabular-nums">
            <span className="font-mono text-xs">
              {o.startDate} ~ {o.returnDate ?? o.dueDate}
            </span>
            <span className="text-[11px] text-muted-foreground">
              {days} 天{o.returnDate ? " · 已归还" : ""}
            </span>
          </span>
          <span className="text-right tabular-nums">
            {fmtMoney(l.unitPrice * l.quantity * days)}
          </span>
        </div>
      ))}
      <div className="flex flex-wrap items-center justify-end gap-x-6 gap-y-1 border-t border-border bg-muted/30 px-4 py-2 text-xs text-muted-foreground">
        <span>总租金 {fmtMoney(rent)}</span>
        <span>总押金 {fmtMoney(deposit)}</span>
        <span>进场运费 {o.freight ? fmtMoney(o.freight) : "免运费"}</span>
        {o.deduction ? <span>损耗扣款 −{fmtMoney(o.deduction)}</span> : null}
        <span>
          {amountLabel}{" "}
          <span className="text-sm font-semibold text-foreground">
            {fmtMoney(rent + deposit + o.freight)}
          </span>
        </span>
      </div>
    </div>
  );
}

/** 独立的「商品明细」模块（付款 / 确认收款等页面与订单信息分开展示） */
export function RentOrderLinesCard({
  order: o,
  amountLabel,
}: {
  order: RentOrder;
  amountLabel?: string;
}) {
  const lines = rentOrderLines(o);
  const goodsCount = new Set(lines.map((l) => l.name)).size;
  return (
    <Card
      title="商品明细"
      extra={
        <span className="text-xs text-muted-foreground">
          {goodsCount} 个商品 / {lines.length} 个规格
        </span>
      }
    >
      <RentLinesTable order={o} amountLabel={amountLabel} />
    </Card>
  );
}

export function RentOrderInfoCard({
  order: o,
  amountLabel = "订单金额",
  showLines = false,
}: {
  order: RentOrder;
  amountLabel?: string;
  /** 在订单信息内直接列出商品明细（合同类页面）；默认不展示，由页面单独的商品明细模块承载 */
  showLines?: boolean;
}) {
  const days = rentDays(o);
  const rent = rentAmount(o);
  const deposit = depositTotal(o);
  const lines = rentOrderLines(o);
  const goodsCount = new Set(lines.map((l) => l.name)).size;
  return (
    <Card title="订单信息">
      <InfoGrid
        rows={[
          [
            "订单号",
            <span key="id" className="font-mono">
              {o.id}
            </span>,
          ],
          ["商品", `${goodsCount} 个商品 / ${lines.length} 个规格`],
          ["下单时间", o.createdAt],
          ["承租方（甲方）", o.buyer],
          ["出租方（乙方）", o.seller],
          ["所属店铺", o.shop],
          ["服务商", o.provider ?? "—"],
          ["支付方式", o.payMethod],
          [
            "合同编号",
            o.contractNo ? (
              <span key="ht" className="font-mono">
                {o.contractNo}
                {o.contractState && (
                  <span className="ml-1 font-sans text-xs text-muted-foreground">
                    {o.contractState}
                  </span>
                )}
              </span>
            ) : (
              "—"
            ),
          ],
          ["使用地点", o.address],
          [
            "租期",
            `${o.startDate} ~ ${o.returnDate ?? o.dueDate}（${days} 天${o.returnDate ? " · 已归还" : ""}）`,
          ],
          [
            amountLabel,
            <span key="amt" className="font-semibold tabular-nums">
              {fmtMoney(rent + o.freight)}
              <span className="ml-1 font-normal text-xs text-muted-foreground">
                租金 {fmtMoney(rent)}
                {o.freight ? ` + 运费 ${fmtMoney(o.freight)}` : ""}
                （不含押金）
              </span>
            </span>,
          ],
          [
            "押金",
            <span key="dep" className="tabular-nums">
              {fmtMoney(deposit)}
              <span className="ml-1 text-xs text-muted-foreground">单独缴纳，退租验收后退还</span>
            </span>,
          ],
        ]}
      />
      {showLines && <RentLinesTable order={o} amountLabel={amountLabel} />}
    </Card>
  );
}

const STATEMENT_TAG: Record<StatementState, string> = {
  待确认: "bg-amber-50 text-amber-700 border-amber-200",
  已确认: "bg-emerald-50 text-emerald-700 border-emerald-200",
  有异议: "bg-red-50 text-red-700 border-red-200",
};

function StatementHistory({ list }: { list: Statement[] }) {
  if (!list.length)
    return (
      <p className="text-xs text-muted-foreground">
        尚未发送过对账单，本次为首期。
      </p>
    );
  return (
    <ul className="flex flex-col divide-y divide-border">
      {list.map((s) => (
        <li key={s.no} className="flex flex-col gap-1 py-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono">{s.no}</span>
            <Tag className={STATEMENT_TAG[s.state]}>{s.state}</Tag>
          </div>
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="truncate">{s.period ?? `第 ${s.seq} 期`}</span>
            <span className="tabular-nums text-foreground">
              {fmtMoney(s.amount)}
            </span>
          </div>
          {s.reply && s.state === "有异议" && (
            <span className="text-red-600">异议：{s.reply}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

/* =====================================================================
 * 发起合同（商家 / 服务商）
 * ===================================================================== */

type SignMode = NonNullable<RentOrder["contractSign"]>;

type RentContractTemplate = {
  id: string;
  name: string;
  desc: string;
  clauses: string[];
};

const RENT_TEMPLATES: RentContractTemplate[] = [
  {
    id: "T-RENT-PARALLEL",
    name: "周转材料租赁合同（货款并行）",
    desc: "押金签约后在线缴纳并托管；出租方按总租期与计租周期（天 / 月）出具对账单，承租方基于已确认对账单付款，发货与付款互不前置。",
    clauses: [
      "承租方在合同生效后 3 个工作日内在线缴纳押金，押金由平台托管，归还验收后退还或按损耗扣除",
      "出租方在押金到账后 5 个工作日内发货，材料到场经承租方签收之日起计租；发货不以租金到账为前提",
      "出租方按约定计租周期（按天 / 按月）出具对账单，承租方在收到对账单后 3 个工作日内确认、确认后 7 个工作日内按对账单付清",
      "归还验收后 3 个工作日内完成尾款对账，承租方付清尾款后出租方退还押金",
    ],
  },
  {
    id: "T-RENT-SIMPLE",
    name: "周转材料租赁合同（简易版）",
    desc: "适用于短租、小额业务：一次性对账，承租方确认对账单后付清全租期租金。",
    clauses: [
      "押金签约后在线缴纳并托管，到账后出租方发货",
      "全租期租金一次性对账，承租方确认后 7 个工作日内付清",
      "归还验收无损耗即退还押金",
    ],
  },
];

export type RentContractSubmit = {
  no: string;
  mode: SignMode;
  template: string;
  signer: string;
  phone: string;
  signedAt: string;
  /** 线下纸质签：双方纸质合同上的自定义合同编号（选填） */
  customNo?: string;
  file: string;
  note: string;
};

export function RentContractPage({
  order: o,
  onBack,
  onSubmit,
}: {
  order: RentOrder;
  onBack: () => void;
  onSubmit: (v: RentContractSubmit) => void;
}) {
  const matched = RENT_TEMPLATES[0];
  const [no, setNo] = useState(o.contractNo ?? `HT${o.id.slice(2)}`);
  const [mode, setMode] = useState<SignMode>("线上");
  const [templateId, setTemplateId] = useState(matched.id);
  const [customNo, setCustomNo] = useState("");
  const [file, setFile] = useState("");
  const [note, setNote] = useState("");

  const template =
    RENT_TEMPLATES.find((t) => t.id === templateId) ?? matched;
  const mismatch = false;
  const days = rentDays(o);
  const rent = rentAmount(o);
  const deposit = depositTotal(o);
  const total = rent + deposit + o.freight;

  const valid = no.trim() && (mode === "线上" || file.trim());
  const submit = () =>
    onSubmit({
      no: no.trim(),
      mode,
      template: template.name,
      signer: "",
      phone: "",
      signedAt: "",
      customNo: mode === "线下" ? customNo.trim() || undefined : undefined,
      file: mode === "线下" ? file : "",
      note,
    });

  return (
    <div className="flex flex-col gap-4">
      <RentPageBar title="发起租赁合同" order={o} onBack={onBack} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-4">
          <RentOrderInfoCard order={o} amountLabel="合同总额" showLines />

          <Card title="签署方式">
            <div
              role="radiogroup"
              aria-label="签署方式"
              className="flex flex-col gap-3 sm:flex-row"
            >
              <ModeOption
                active={mode === "线上"}
                icon={FileSignature}
                title="线上电子签"
                desc="由平台生成电子租赁合同，双方通过电子签署入口在线完成电子签章，签署完成后自动归档。"
                onClick={() => setMode("线上")}
              />
              <ModeOption
                active={mode === "线下"}
                icon={FileText}
                title="线下纸质签"
                desc="双方线下签订纸质合同，出租方上传盖章扫描件并可登记纸质合同编号，承租方在线确认后合同生效。"
                onClick={() => setMode("线下")}
              />
            </div>
            <p className="text-xs leading-5 text-muted-foreground">
              合同编号 <span className="font-mono text-foreground">{no}</span>{" "}
              由系统生成，合同模板「{template.name}」按订单类型自动匹配，租期、租金、押金等条款均取自订单，无需重复填写。
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              {mode === "线上" ? (
                <div className="sm:col-span-2">
                  <DialogField
                    label="电子签署入口"
                    hint="发起后双方签署人在电子签平台完成实名与签章，签署人信息由平台在签署时采集"
                  >
                    <div className="flex flex-col gap-3 rounded border border-dashed border-[#1890ff]/40 bg-[#1890ff]/5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <span className="flex items-start gap-2 text-sm">
                        <FileSignature className="mt-0.5 size-4 shrink-0 text-[#1890ff]" aria-hidden />
                        <span className="flex flex-col gap-0.5">
                          <span className="font-medium">电子租赁合同 {no}</span>
                          <span className="text-xs text-muted-foreground">
                            点击「发起线上签署」后，签署入口将同步推送给承租方 {o.buyer}
                          </span>
                        </span>
                      </span>
                      <Button className={PRIMARY_BTN} size="sm" disabled={!valid} onClick={submit}>
                        发起线上签署
                      </Button>
                    </div>
                  </DialogField>
                </div>
              ) : (
                <>
                  <DialogField
                    label="自定义合同编号"
                    hint="选填：双方纸质合同上的编号，便于与系统编号对照"
                  >
                    <DialogInput
                      label="自定义合同编号"
                      value={customNo}
                      onChange={setCustomNo}
                      placeholder="如 ZL-2024-1028-01"
                    />
                  </DialogField>
                  <DialogField
                    label="合同扫描件"
                    required
                    hint="支持 PDF / JPG / PNG，需含双方盖章页"
                  >
                    {file ? (
                      <div className="flex h-9 items-center justify-between rounded border border-border bg-background px-3 text-sm">
                        <span className="flex min-w-0 items-center gap-2">
                          <FileText className="size-4 shrink-0 text-muted-foreground" />
                          <span className="truncate">{file}</span>
                        </span>
                        <button
                          type="button"
                          className="text-xs text-muted-foreground hover:text-foreground"
                          onClick={() => setFile("")}
                        >
                          移除
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setFile(`${no || "合同"}-盖章扫描件.pdf`)}
                        className="flex h-9 items-center justify-center gap-2 rounded border border-dashed border-border text-sm text-muted-foreground hover:border-[#1890ff] hover:text-[#1890ff]"
                      >
                        <Upload className="size-4" />
                        上传扫描件
                      </button>
                    )}
                  </DialogField>
                </>
              )}
              <div className="sm:col-span-2">
                <DialogField label="备注">
                  <textarea
                    aria-label="备注"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={3}
                    placeholder="补充租赁约定、进出场安排、验收标准等"
                    className={TEXTAREA_CLS}
                  />
                </DialogField>
              </div>
            </div>
          </Card>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card title="合同摘要">
            <InfoGrid
              cols={2}
              rows={[
                [
                  "合同编号",
                  <span key="no" className="font-mono">
                    {no || "—"}
                  </span>,
                ],
                ["签署方式", mode === "线上" ? "线上电子签" : "线下纸质签"],
                ...(mode === "线下"
                  ? ([["自定义编号", customNo.trim() || "—"]] as [string, React.ReactNode][])
                  : []),
                ["合同模板", template.name],
                [
                  "标的",
                  `${o.goods.name} ${o.quantity.toLocaleString()} ${o.goods.unit}`,
                ],
                ["租期", `${days} 天`],
              ]}
            />
            <div className="flex flex-col gap-1 border-t border-border pt-3 text-xs text-muted-foreground">
              <div className="flex items-baseline justify-between">
                <span>合同总额</span>
                <span className="text-lg font-semibold tabular-nums text-foreground">
                  {fmtMoney(total)}
                </span>
              </div>
              <div className="flex items-baseline justify-between">
                <span>全租期租金</span>
                <span className="tabular-nums">{fmtMoney(rent)}</span>
              </div>
              <div className="flex items-baseline justify-between">
                <span>押金</span>
                <span className="tabular-nums">{fmtMoney(deposit)}</span>
              </div>
              <div className="flex items-baseline justify-between">
                <span>进场运费</span>
                <span className="tabular-nums">
                  {o.freight ? fmtMoney(o.freight) : "免运费"}
                </span>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {mode === "线上"
                ? "发起后合同状态为「待签署」，承租方完成电子签后自动变为「已签署」。"
                : "登记后合同状态为「待签署」，承租方核对扫描件并确认后变为「已签署」。"}
            </p>
            <div className="flex flex-col gap-2">
              <Button className={PRIMARY_BTN} disabled={!valid} onClick={submit}>
                {mode === "线上" ? "发起线上签署" : "登记线下合同"}
              </Button>
              <Button variant="outline" onClick={onBack}>
                取消
              </Button>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}

/* =====================================================================
 * 确认合同（承租方）
 * ===================================================================== */

export type RentContractConfirmSubmit = { signer: string; note: string };

export function RentContractConfirmPage({
  order: o,
  onBack,
  onSubmit,
}: {
  order: RentOrder;
  onBack: () => void;
  onSubmit: (v: RentContractConfirmSubmit) => void;
}) {
  const offline = o.contractSign === "线下";
  const customNo = offline
    ? customNoOf([...o.timeline].reverse().find((t) => t.label.includes("登记线下"))?.note)
    : undefined;
  const template = RENT_TEMPLATES[0];
  const [agree, setAgree] = useState(false);
  const [note, setNote] = useState("");
  const days = rentDays(o);
  const total = rentAmount(o) + depositTotal(o) + o.freight;
  const valid = agree;

  return (
    <div className="flex flex-col gap-4">
      <RentPageBar
        title={offline ? "确认线下合同" : "签署租赁合同"}
        order={o}
        onBack={onBack}
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-4">
          <RentOrderInfoCard order={o} amountLabel="合同总额" showLines />

          <Card
            title="合同内容"
            extra={
              <span className="font-mono text-xs text-muted-foreground">
                {o.contractNo}
              </span>
            }
          >
            <p className="text-xs leading-5 text-muted-foreground">
              {offline ? "线下纸质签" : "线上电子签"} · 模板「{template.name}」按订单类型自动匹配，出租方 {o.provider ?? o.seller}、承租方 {o.buyer}，租期 {o.startDate} ~ {o.dueDate}（{days} 天），合同总额 {fmtMoney(total)}
              {offline && customNo ? `，纸质合同编号 ${customNo}` : ""}
              。以上信息均取自订单，请核对后签署。
            </p>
            {offline && (
              <div className="flex flex-col gap-3 rounded border border-border p-3">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    <Paperclip className="size-4 shrink-0 text-muted-foreground" />
                    <span className="truncate">
                      {o.contractFile?.name ?? `${o.contractNo}-盖章扫描件.pdf`}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    出租方已上传{o.contractFile?.uploadedAt ? ` · ${o.contractFile.uploadedAt}` : ""}
                  </span>
                </div>
                {o.contractFile && (
                  <a
                    href={o.contractFile.url}
                    target="_blank"
                    rel="noreferrer"
                    className="group block overflow-hidden rounded border border-border bg-muted/30"
                    aria-label="查看合同盖章扫描件原图"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- 静态示例扫描件 */}
                    <img
                      src={o.contractFile.url}
                      alt="线下租赁合同签字盖章页扫描件"
                      className="mx-auto max-h-96 w-auto object-contain transition-opacity group-hover:opacity-90"
                    />
                    <span className="block border-t border-border px-3 py-1.5 text-center text-xs text-muted-foreground">
                      点击查看原图 · 请核对合同编号、双方签章与租赁条款是否与纸质合同一致
                    </span>
                  </a>
                )}
              </div>
            )}
          </Card>

          <Card title="确认信息">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <DialogField label="备注">
                  <textarea
                    aria-label="备注"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={2}
                    placeholder="如有补充说明请填写"
                    className={TEXTAREA_CLS}
                  />
                </DialogField>
              </div>
            </div>
            <label className="flex cursor-pointer items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={agree}
                onChange={(e) => setAgree(e.target.checked)}
                className="mt-0.5 size-3.5 accent-[#1890ff]"
              />
              <span>
                {offline
                  ? "我已核对盖章扫描件与线下签署的纸质合同一致，确认合同生效。"
                  : "我已阅读并同意上述租赁合同全部条款，同意使用电子签名签署本合同。"}
              </span>
            </label>
          </Card>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card title="签署摘要">
            <InfoGrid
              cols={2}
              rows={[
                [
                  "合同编号",
                  <span key="no" className="font-mono">
                    {o.contractNo}
                  </span>,
                ],
                ["合同状态", o.contractState ?? "待签署"],
                ["租期", `${days} 天`],
                ["押金", fmtMoney(depositTotal(o))],
              ]}
            />
            <div className="flex items-baseline justify-between border-t border-border pt-3">
              <span className="text-xs text-muted-foreground">合同总额</span>
              <span className="text-lg font-semibold tabular-nums">
                {fmtMoney(total)}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {offline
                ? "确认后合同归档生效，后续对账与付款以该合同为依据。"
                : "签署完成后合同自动归档生效，双方均可在订单详情中下载。"}
            </p>
            <div className="flex flex-col gap-2">
              <Button
                className={PRIMARY_BTN}
                disabled={!valid}
                onClick={() => onSubmit({ signer: o.buyer, note })}
              >
                {offline ? "确认合同生效" : "完成电子签署"}
              </Button>
              <Button variant="outline" onClick={onBack}>
                稍后处理
              </Button>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}

/* =====================================================================
 * 发起对账（商家 / 服务商）
 * ===================================================================== */

function addMonths(date: string, n: number) {
  const d = new Date(`${date}T00:00:00`);
  d.setMonth(d.getMonth() + n);
  return d.toISOString().slice(0, 10);
}

function addDays(date: string, n: number) {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 对账单商品明细：按商品 / 规格列示本期对账数量、日租金、计租天数与租金小计（发起对账 / 确认对账共用） */
export function RentStatementLinesTable({
  order: o,
  statement,
  days,
}: {
  order: RentOrder;
  /** 已生成的对账单：按其明细数量展示；为空时按订单全部商品 */
  statement?: Statement;
  /** 本期计租天数 */
  days: number;
}) {
  const all = rentOrderLines(o);
  const rows = (statement?.lines?.length ? statement.lines : all.map((l) => ({ code: l.code, quantity: l.quantity })))
    .map((sl) => {
      const line = all.find((x) => x.code === sl.code);
      return line ? { ...line, quantity: sl.quantity } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
  const total = rows.reduce((n, l) => n + l.unitPrice * l.quantity * days, 0);
  const cols = "grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_0.8fr_1fr_0.8fr_1fr]";
  return (
    <div className="overflow-hidden rounded border border-border text-sm">
      <div className={cn("grid bg-muted/50 px-4 py-2 text-xs text-muted-foreground", cols)}>
        <span>商品</span>
        <span>规格</span>
        <span className="text-right">本期数量</span>
        <span className="text-right">日租金</span>
        <span className="text-right">计租天数</span>
        <span className="text-right">租金小计</span>
      </div>
      {rows.map((l) => (
        <div key={l.code} className={cn("grid items-center border-t border-border px-4 py-2.5", cols)}>
          <span className="truncate font-medium" title={l.name}>
            {l.name}
          </span>
          <span className="truncate text-muted-foreground" title={l.spec}>
            {l.spec}
          </span>
          <span className="text-right tabular-nums">
            {l.quantity.toLocaleString()} {l.unit}
          </span>
          <span className="text-right tabular-nums">
            {fmtRate(l.unitPrice)} / {l.unit} / 天
          </span>
          <span className="text-right tabular-nums">{days} 天</span>
          <span className="text-right font-medium tabular-nums">{fmtMoney(l.unitPrice * l.quantity * days)}</span>
        </div>
      ))}
      <div className="flex items-center justify-between border-t border-border bg-muted/30 px-4 py-2 text-xs">
        <span className="text-muted-foreground">
          共 {rows.length} 个规格 · {rows.reduce((n, l) => n + l.quantity, 0).toLocaleString()} {rentQtyUnit(o)}
        </span>
        <span className="font-medium tabular-nums text-foreground">本期租金 {fmtMoney(total)}</span>
      </div>
    </div>
  );
}

export type RentStatementDraft = Omit<Statement, "seq" | "state" | "createdAt"> & {
  /** 金额构成，写入时间线说明 */
  breakdown: string;
};

export function RentReconcilePage({
  order: o,
  onBack,
  onCreate,
}: {
  order: RentOrder;
  onBack: () => void;
  onCreate: (d: RentStatementDraft) => void;
}) {
  const history = o.statements ?? [];
  const latest = history[history.length - 1];
  const redo = latest?.state === "有异议";
  const seq = redo ? latest.seq : history.length + 1;
  // 货款并行：出租方按订单约定的对账方式与计租周期（天 / 月）创建对账单，不再区分预付 / 后付
  const first = history.filter((s) => s.state === "已确认").length === 0;
  const settling = o.returnDate !== undefined;
  const defaultStart = redo
    ? (latest.periodStart ?? o.startDate)
    : (latest?.periodEnd ?? o.startDate);

  // 计租周期由订单约定带入（按天 / 按月），对账周期由出租方在控件内自定义：
  // 按天选起止日期、按月选起止月份；选满全租期即一次性对账，也可分多期对账直至租期结束
  const confirmed = history.filter((x) => x.state === "已确认");
  const cycle: StatementCycle = o.statementCycle ?? latest?.cycle ?? "自定义";
  /** 计租周期：按月 / 按季度约定以「月」计租，其余按「天」计租 */
  const periodUnit: "天" | "月" = cycle === "按月" || cycle === "按季度" ? "月" : "天";
  const termEnd = o.returnDate ?? o.dueDate;
  const termDaysTotal = Math.max(1, daysBetween(o.startDate, termEnd) || 0);
  const clampEnd = (e: string) => (settling && e > termEnd ? termEnd : e);
  /** 默认带出一个计租周期（30 天 / 1 个月），不超过归还日 */
  const rangeFor = (from: string) =>
    periodUnit === "天"
      ? { start: from, end: clampEnd(addDays(from, 30)) }
      : { start: from, end: clampEnd(addMonths(from, 1)) };
  const [start, setStart] = useState(() =>
    redo && latest.periodStart ? latest.periodStart : rangeFor(defaultStart).start,
  );
  const [end, setEnd] = useState(() =>
    redo && latest.periodEnd ? latest.periodEnd : rangeFor(defaultStart).end,
  );
  /** 月份起止：起始月取该月首日（首期取起租日），截止月取次月首日（不超过归还日） */
  const monthStartOf = (ym: string) => {
    const firstDay = `${ym}-01`;
    return firstDay < defaultStart && defaultStart.slice(0, 7) === ym ? defaultStart : firstDay;
  };
  const pickStartMonth = (ym: string) => {
    if (!ym) return;
    const from = monthStartOf(ym);
    setStart(from);
    if (end <= from) setEnd(clampEnd(addMonths(from, 1)));
  };
  const pickEndMonth = (ym: string) => {
    if (!ym) return;
    const to = clampEnd(addMonths(`${ym}-01`, 1));
    setEnd(to > start ? to : clampEnd(addMonths(start, 1)));
  };
  /** 截止月份控件显示值：截止日所在期的最后一个月 */
  const endMonthValue = addDays(end, -1).slice(0, 7);
  /** 快捷周期：按天 7 / 30 天、按月 1 / 3 个月，以及「至租期结束」一次性对账 */
  const applySpan = (n: number) => {
    const to = periodUnit === "天" ? addDays(start, n) : addMonths(start, n);
    setEnd(clampEnd(to));
  };
  const applyToTerm = () => setEnd(termEnd);
  const remainingDays = Math.max(0, daysBetween(start, termEnd) || 0);
  const quickSpans: { label: string; apply: () => void; active: boolean }[] =
    periodUnit === "天"
      ? [
          { label: "7 天", apply: () => applySpan(7), active: end === clampEnd(addDays(start, 7)) },
          { label: "30 天", apply: () => applySpan(30), active: end === clampEnd(addDays(start, 30)) },
          { label: "至租期结束（一次性）", apply: applyToTerm, active: end === termEnd },
        ]
      : [
          { label: "1 个月", apply: () => applySpan(1), active: end === clampEnd(addMonths(start, 1)) },
          { label: "3 个月", apply: () => applySpan(3), active: end === clampEnd(addMonths(start, 3)) },
          { label: "至租期结束（一次性）", apply: applyToTerm, active: end === termEnd },
        ];
  // 对账进度：已确认期次累计计租天数 / 全租期天数
  const termDays = Math.max(1, daysBetween(o.startDate, termEnd) || 0);
  const settledDays = confirmed.reduce(
    (sum, x) =>
      sum + (x.periodStart && x.periodEnd ? Math.max(0, daysBetween(x.periodStart, x.periodEnd)) : 0),
    0,
  );
  const settledPct = Math.min(100, Math.round((settledDays / termDays) * 100));
  const lastPeriod = end >= termEnd;
  /** 本期即覆盖全部剩余租期：等同一次性对账 */
  const coversRest = start <= defaultStart && end >= termEnd;
  // 押金与租金分开支付：押金在签约后单独缴纳并由平台托管，对账单只含租金（及运费 / 损耗扣款）
  const withDeposit = false;
  const [withDeduction, setWithDeduction] = useState(
    settling && (o.deduction ?? 0) > 0,
  );
  const [contact, setContact] = useState(redo ? (latest.contact ?? "") : "");
  const [phone, setPhone] = useState(redo ? (latest.phone ?? "") : "");
  // 货款并行：对账单可约定结算期限，承租方在期限内基于对账单付款
  const needSettleDue = true;
  const [settleDue, setSettleDue] = useState("");
  const [note, setNote] = useState("");
  const [attachment, setAttachment] = useState("");

  const days = Math.max(1, daysBetween(start, end) || 0);
  const stmtLines = rentOrderLines(o);
  const rent = stmtLines.reduce((s, l) => s + l.unitPrice * l.quantity, 0) * days;
  const deposit = withDeposit ? depositTotal(o) : 0;
  const deduction = withDeduction ? (o.deduction ?? 0) : 0;
  const amount = rent + deposit - deduction;
  const no = `DZ${o.id.slice(2)}-${String(seq).padStart(2, "0")}`;
  const periodLabel = coversRest && first
    ? `全租期一次性 ${start} ~ ${end}`
    : `${first ? "首期" : lastPeriod && settling ? "末期（结算）" : `第 ${seq} 期`} ${start} ~ ${end}`;
  const extras = [withDeposit && "押金", withDeduction && "损耗扣款"].filter(
    Boolean,
  ) as string[];
  const period = extras.length
    ? `${periodLabel}（含${extras.join("、")}）`
    : periodLabel;
  const breakdown = [
    `租金 ${fmtMoney(rent)}`,
    withDeposit && `押金 ${fmtMoney(deposit)}`,
    withDeduction && `损耗扣款 −${fmtMoney(deduction)}`,
  ]
    .filter(Boolean)
    .join(" + ")
    .replace("+ 损耗", "− 损耗");

  const valid = start && end && daysBetween(start, end) > 0 && amount > 0;
  const exceeds = o.returnDate ? false : end > o.dueDate;

  return (
    <div className="flex flex-col gap-4">
      <RentPageBar
        title={redo ? "重新发起对账" : "发起对账"}
        order={o}
        onBack={onBack}
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-4">
          <RentOrderInfoCard order={o} />

          {redo && latest.reply && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                承租方对 {latest.no} 提出异议：{latest.reply}
                ，请核对后重新发送对账单。
              </span>
            </div>
          )}

          <Card
            title="计租周期与对账周期"
            extra={
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Tag className="bg-[#1890ff]/10 text-[#1890ff] ring-[#1890ff]/30">按{periodUnit}计租</Tag>
                订单约定，对账周期可自定义
              </span>
            }
          >
            <InfoGrid
              cols={3}
              rows={[
                ["计租周期", `按${periodUnit}计租（下单时约定）`],
                ["对账周期", periodUnit === "月" ? "按月份自定义起止月" : "按日期自定义起止日"],
                ["全租期", `${o.startDate} ~ ${termEnd}（${termDays} 天）`],
              ]}
            />
            <div className="flex items-start gap-2 rounded border border-border bg-muted/30 px-3 py-2 text-xs leading-5 text-muted-foreground">
              <CalendarRange className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              <span>
                {periodUnit === "月"
                  ? "按月计租：在月份控件中选择本期起止月份，可一次对账多个月；选至租期结束即为一次性对账。本期起始自上期截止顺延，可多次对账直至全租期结束。"
                  : `按天计租：在日期控件中选择本期起止日期，天数自定义；如租期 ${termDaysTotal} 天，选满 ${termDaysTotal} 天即为一次性对账。本期起始自上期截止顺延，可多次对账直至全租期结束。`}
              </span>
            </div>
            {(
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    对账进度 · 已确认 {confirmed.length} 期，累计 {settledDays} 天 / 全租期 {termDays} 天
                  </span>
                  <span className="tabular-nums">{settledPct}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <div className="h-full rounded-full bg-[#1890ff]" style={{ width: `${settledPct}%` }} />
                </div>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-muted-foreground">快捷周期</span>
              {quickSpans.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={q.apply}
                  aria-pressed={q.active}
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 transition-colors",
                    q.active
                      ? "border-[#1890ff] bg-[#1890ff]/10 text-[#1890ff]"
                      : "border-border text-muted-foreground hover:border-[#1890ff]/50 hover:text-foreground",
                  )}
                >
                  {q.label}
                </button>
              ))}
              <span className="text-muted-foreground">· 剩余可对账 {remainingDays} 天</span>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {periodUnit === "月" ? (
                <>
                  <DialogField label="起始月份" required hint="首期自起租日起算，其余自月初起算">
                    <input
                      type="month"
                      aria-label="起始月份"
                      value={start.slice(0, 7)}
                      min={defaultStart.slice(0, 7)}
                      max={settling ? termEnd.slice(0, 7) : undefined}
                      onChange={(e) => pickStartMonth(e.target.value)}
                      className={cn(INPUT_CLS, "tabular-nums")}
                    />
                  </DialogField>
                  <DialogField
                    label="截止月份"
                    required
                    hint={exceeds ? "超出约定到期日，将按逾期续计租金" : "可跨多个月一次对账"}
                  >
                    <input
                      type="month"
                      aria-label="截止月份"
                      value={endMonthValue}
                      min={start.slice(0, 7)}
                      max={settling ? addDays(termEnd, -1).slice(0, 7) : undefined}
                      onChange={(e) => pickEndMonth(e.target.value)}
                      className={cn(INPUT_CLS, "tabular-nums", exceeds && "border-amber-400")}
                    />
                  </DialogField>
                </>
              ) : (
                <>
                  <DialogField label="本期起始日" required>
                    <input
                      type="date"
                      aria-label="本期起始日"
                      value={start}
                      min={defaultStart}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (!v) return;
                        setStart(v);
                        if (end <= v) setEnd(clampEnd(addDays(v, 1)));
                      }}
                      className={cn(INPUT_CLS, "tabular-nums")}
                    />
                  </DialogField>
                  <DialogField
                    label="本期截止日"
                    required
                    hint={exceeds ? "超出约定到期日，将按逾期续计租金" : "天数自定义，选至归还 / 到期日即一次性对账"}
                  >
                    <input
                      type="date"
                      aria-label="本期截止日"
                      value={end}
                      min={addDays(start, 1)}
                      onChange={(e) => e.target.value && setEnd(e.target.value)}
                      className={cn(INPUT_CLS, "tabular-nums", exceeds && "border-amber-400")}
                    />
                  </DialogField>
                </>
              )}
              <DialogField label="本期计租">
                <ReadonlyField>
                  {start} ~ {end} · {days} 天
                  <span className="ml-2 text-xs text-muted-foreground">
                    {rentTotalQty(o).toLocaleString()} {rentQtyUnit(o)} · {stmtLines.length} 个规格
                  </span>
                </ReadonlyField>
              </DialogField>
            </div>
          </Card>

          <Card title="本期商品明细" extra={<span className="text-xs text-muted-foreground">对账单随附全部商品明细，按本期计租天数计算租金</span>}>
            <RentStatementLinesTable order={o} days={days} />
          </Card>

          <Card title="本期金额">
            <div className="overflow-hidden rounded border border-border text-sm">
              <div className="flex items-center justify-between px-4 py-2.5">
                <span>
                  本期租金
                  <span className="ml-2 text-xs text-muted-foreground">
                    {stmtLines.length} 个规格 · 日租金合计 {fmtMoney(stmtLines.reduce((n, l) => n + l.unitPrice * l.quantity, 0))} × {days} 天
                  </span>
                </span>
                <span className="tabular-nums">{fmtMoney(rent)}</span>
              </div>
              <div className="flex items-center justify-between border-t border-border px-4 py-2.5 text-muted-foreground">
                <span className="flex items-center gap-2">
                  押金
                  <span className="text-xs">签约后单独缴纳并由平台托管，不随租金对账</span>
                </span>
                <span className="tabular-nums">{fmtMoney(depositTotal(o))} · 已单独缴纳</span>
              </div>
              {settling && (
                <label className="flex cursor-pointer items-center justify-between border-t border-border px-4 py-2.5">
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={withDeduction}
                      disabled={!o.deduction}
                      onChange={(e) => setWithDeduction(e.target.checked)}
                      className="size-3.5 accent-[#1890ff]"
                    />
                    扣除验收损耗
                    <span className="text-xs text-muted-foreground">
                      {o.deductionNote ?? (o.deduction ? "验收登记的损耗扣款" : "验收无损耗")}
                    </span>
                  </span>
                  <span className={cn("tabular-nums", withDeduction ? "text-red-600" : "text-muted-foreground")}>
                    −{fmtMoney(o.deduction ?? 0)}
                  </span>
                </label>
              )}
              <div className="flex items-center justify-between border-t border-border bg-muted/30 px-4 py-2.5 font-medium">
                <span>本期对账金额</span>
                <span className="text-base tabular-nums">{fmtMoney(amount)}</span>
              </div>
            </div>
          </Card>

          <Card title="对账信息">
            <div className="grid gap-4 sm:grid-cols-3">
              <DialogField label="对账单号">
                <ReadonlyField>
                  <span className="font-mono">{no}</span>
                </ReadonlyField>
              </DialogField>
              <DialogField label="对账联系人">
                <DialogInput label="对账联系人" value={contact} onChange={setContact} placeholder="姓名" />
              </DialogField>
              <DialogField label="联系电话">
                <DialogInput label="联系电话" value={phone} onChange={setPhone} placeholder="手机号" />
              </DialogField>
              {needSettleDue && (
                <DialogField label="结算期限" hint="承租方应在该日期前付清本期款项">
                  <input
                    type="date"
                    aria-label="结算期限"
                    value={settleDue}
                    onChange={(e) => setSettleDue(e.target.value)}
                    className={INPUT_CLS}
                  />
                </DialogField>
              )}
              <DialogField label="附件" hint="对账明细 / 签收单 / 验收单">
                {attachment ? (
                  <div className="flex h-9 items-center justify-between rounded border border-border px-3 text-sm">
                    <span className="flex min-w-0 items-center gap-2">
                      <Paperclip className="size-4 shrink-0 text-muted-foreground" />
                      <span className="truncate">{attachment}</span>
                    </span>
                    <button type="button" className="text-xs text-muted-foreground hover:text-foreground" onClick={() => setAttachment("")}>
                      移除
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAttachment(`${no}-对账明细.xlsx`)}
                    className="flex h-9 items-center justify-center gap-2 rounded border border-dashed border-border text-sm text-muted-foreground hover:border-[#1890ff] hover:text-[#1890ff]"
                  >
                    <Upload className="size-4" />
                    上传附件
                  </button>
                )}
              </DialogField>
              <div className="sm:col-span-3">
                <DialogField label="对账说明">
                  <textarea
                    aria-label="对账说明"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={3}
                    placeholder="说明本期计租口径、逾期天数、损耗情况等"
                    className={TEXTAREA_CLS}
                  />
                </DialogField>
              </div>
            </div>
          </Card>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card title="对账单摘要">
            <InfoGrid
              cols={2}
              rows={[
                ["对账单号", <span key="no" className="font-mono">{no}</span>],
                ["期数", redo ? `第 ${seq} 期（重发）` : coversRest && first ? "一次性对账" : `第 ${seq} 期`],
                ["计租周期", `按${periodUnit}计租`],
                ["计租天数", `${days} 天`],
                ["商品明细", `${stmtLines.length} 个规格`],
                ["对账进度", `${settledDays + days} / ${termDays} 天`],
              ]}
            />
            <p className="truncate text-xs text-muted-foreground" title={period}>
              {period}
            </p>
            <div className="flex flex-col gap-1 border-t border-border pt-3 text-xs text-muted-foreground">
              <div className="flex items-baseline justify-between">
                <span>本期金额</span>
                <span className="text-lg font-semibold tabular-nums text-foreground">
                  {fmtMoney(amount)}
                </span>
              </div>
              <div className="flex items-baseline justify-between">
                <span>租金</span>
                <span className="tabular-nums">{fmtMoney(rent)}</span>
              </div>
              {withDeposit && (
                <div className="flex items-baseline justify-between">
                  <span>押金</span>
                  <span className="tabular-nums">{fmtMoney(deposit)}</span>
                </div>
              )}
              {withDeduction && (
                <div className="flex items-baseline justify-between text-red-600">
                  <span>损耗扣款</span>
                  <span className="tabular-nums">−{fmtMoney(deduction)}</span>
                </div>
              )}
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              发送后等待承租方确认；确认后订单转「待付款」，承租方可按对账金额付款
              {needSettleDue && settleDue ? `，结算期限 ${settleDue}` : ""}。
            </p>
            <div className="flex flex-col gap-2">
              <Button
                className={PRIMARY_BTN}
                disabled={!valid}
                onClick={() =>
                  onCreate({
                    no,
                    amount,
                    cycle,
                    period,
                    periodStart: start,
                    periodEnd: end,
                    lines: stmtLines.map((l) => ({ code: l.code, quantity: l.quantity })),
                    contact: contact || undefined,
                    phone: phone || undefined,
                    settleDue: settleDue || undefined,
                    note: note || undefined,
                    attachment: attachment || undefined,
                    breakdown,
                  })
                }
              >
                {redo ? "重新发送对账单" : "发送对账单"}
              </Button>
              <Button variant="outline" onClick={onBack}>
                取消
              </Button>
            </div>
          </Card>
          <Card title={`历史对账单（${history.length}）`}>
            <StatementHistory list={history} />
          </Card>
        </aside>
      </div>
    </div>
  );
}

/* =====================================================================
 * 确认对账（承租方）
 * ===================================================================== */

export type RentStatementReply =
  | { result: "confirm"; note: string }
  | { result: "dispute"; reason: string };

export function RentStatementConfirmPage({
  order: o,
  onBack,
  onSubmit,
}: {
  order: RentOrder;
  onBack: () => void;
  onSubmit: (v: RentStatementReply) => void;
}) {
  const history = o.statements ?? [];
  const s = history[history.length - 1];
  const [result, setResult] = useState<"confirm" | "dispute">("confirm");
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");

  const amount = s?.amount ?? o.statementAmount ?? settleAmount(o);
  const days =
    s?.periodStart && s.periodEnd
      ? Math.max(1, daysBetween(s.periodStart, s.periodEnd))
      : rentDays(o);
  const rent = rentOrderLines(o).reduce((n, l) => n + l.unitPrice * l.quantity, 0) * days;
  const others = amount - rent;
  const valid = result === "confirm" || reason.trim().length > 0;
  // 对账进度：与出租方发起对账页口径一致，已确认期次累计计租天数 / 全租期天数
  const periodic = (s?.cycle ?? o.statementCycle ?? "一次性") !== "一次性";
  const termDays = Math.max(1, daysBetween(o.startDate, o.returnDate ?? o.dueDate) || 0);
  const settledDays = history
    .filter((x) => x.state === "已确认")
    .reduce(
      (sum, x) =>
        sum + (x.periodStart && x.periodEnd ? Math.max(0, daysBetween(x.periodStart, x.periodEnd)) : 0),
      0,
    );

  return (
    <div className="flex flex-col gap-4">
      <RentPageBar title="确认对账单" order={o} onBack={onBack} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-4">
          <RentOrderInfoCard order={o} />

          <Card
            title={s ? `对账单 ${s.no}` : "对账单"}
            extra={
              s && (
                <span className="text-xs text-muted-foreground">
                  {o.provider ?? o.seller} 发送于 {s.createdAt}
                </span>
              )
            }
          >
            <InfoGrid
              rows={[
                ["期数 / 方式", s ? `${periodic ? `第 ${s.seq} 期` : "全量对账"} · ${s.cycle ?? "一次性"}` : "—"],
                ["对账周期", s?.period ?? `${o.startDate} ~ ${o.dueDate}`],
                ["计租天数", `${days} 天`],
                ...(periodic
                  ? ([["对账进度", `本期确认后累计 ${settledDays + days} / ${termDays} 天`]] as [string, React.ReactNode][])
                  : []),
                ["对账联系人", s?.contact ? `${s.contact}${s.phone ? ` · ${s.phone}` : ""}` : "—"],
                ["付款期限", s?.settleDue ?? "—"],
                [
                  "附件",
                  s?.attachment ? (
                    <span key="att" className="flex items-center gap-1 text-[#1890ff]">
                      <Paperclip className="size-3.5" />
                      {s.attachment}
                    </span>
                  ) : (
                    "—"
                  ),
                ],
              ]}
            />
            <RentStatementLinesTable order={o} statement={s} days={days} />
            <div className="overflow-hidden rounded border border-border text-sm">
              <div className="flex items-center justify-between px-4 py-2.5">
                <span>
                  本期租金
                  <span className="ml-2 text-xs text-muted-foreground">按上表商品明细 × {days} 天</span>
                </span>
                <span className="tabular-nums">{fmtMoney(rent)}</span>
              </div>
              {others !== 0 && (
                <div className="flex items-center justify-between border-t border-border px-4 py-2.5">
                  <span>
                    {others > 0 ? "押金等" : "损耗扣款等"}
                    {s?.note && (
                      <span className="ml-2 text-xs text-muted-foreground">{s.note}</span>
                    )}
                  </span>
                  <span className={cn("tabular-nums", others < 0 && "text-red-600")}>
                    {others < 0 ? "−" : ""}
                    {fmtMoney(Math.abs(others))}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-border bg-muted/30 px-4 py-2.5 font-medium">
                <span>本期应付金额</span>
                <span className="text-base tabular-nums">{fmtMoney(amount)}</span>
              </div>
            </div>
          </Card>

          <Card title="对账结果">
            <div role="radiogroup" aria-label="对账结果" className="flex flex-col gap-3 sm:flex-row">
              <ModeOption
                active={result === "confirm"}
                icon={CheckCircle2}
                title="确认无误"
                desc="核对租期、数量与金额无误，确认后订单转待付款，可按本期金额付款。"
                onClick={() => setResult("confirm")}
              />
              <ModeOption
                active={result === "dispute"}
                icon={XCircle}
                tone="danger"
                title="提出异议"
                desc="租期、数量或金额存在差异，填写异议内容退回出租方修改后重新对账。"
                onClick={() => setResult("dispute")}
              />
            </div>
            {result === "confirm" ? (
              <DialogField label="备注">
                <textarea aria-label="备注" value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="可选" className={TEXTAREA_CLS} />
              </DialogField>
            ) : (
              <DialogField label="异议内容" required>
                <textarea
                  aria-label="异议内容"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={3}
                  placeholder="例如：实际起租日为 11-10，本期计租天数应为 28 天"
                  className={TEXTAREA_CLS}
                />
              </DialogField>
            )}
          </Card>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card title="确认摘要">
            <InfoGrid
              cols={2}
              rows={[
                ["对账单号", <span key="no" className="font-mono">{s?.no ?? "—"}</span>],
                ["期数", s ? (periodic ? `第 ${s.seq} 期` : "全量对账") : "—"],
                ["计租天数", `${days} 天`],
                ["处理结果", result === "confirm" ? "确认无误" : <span key="r" className="text-red-600">提出异议</span>],
              ]}
            />
            <div className="flex items-baseline justify-between border-t border-border pt-3">
              <span className="text-xs text-muted-foreground">本期应付</span>
              <span className="text-lg font-semibold tabular-nums">{fmtMoney(amount)}</span>
            </div>
            <div className="flex flex-col gap-2">
              <Button
                className={cn(result === "dispute" ? "bg-red-600 hover:bg-red-600/90" : PRIMARY_BTN)}
                disabled={!valid}
                onClick={() =>
                  onSubmit(result === "confirm" ? { result, note } : { result, reason: reason.trim() })
                }
              >
                {result === "confirm" ? "确认对账单" : "提交异议"}
              </Button>
              <Button variant="outline" onClick={onBack}>
                稍后处理
              </Button>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}

/* =====================================================================
 * 确认商家结算单（服务商 · 委托租赁）
 * ===================================================================== */

export type RentSellerSettleReply =
  | { result: "confirm"; note: string }
  | { result: "dispute"; reason: string };

/**
 * 委托租赁的双边结算：承租方按成交价付租金给服务商，服务商按商家底价结算给委托商家，
 * 差额为服务商留存的服务费。本页由服务商核对商家发起的结算单并确认 / 提出异议。
 */
export function RentSellerSettlePage({
  order: o,
  onBack,
  onSubmit,
}: {
  order: RentOrder;
  onBack: () => void;
  onSubmit: (v: RentSellerSettleReply) => void;
}) {
  const ss = o.sellerSettle;
  const days = rentDays(o);
  const byFee = isServiceFeeOrder(o);
  const base = o.basePrice ?? o.unitPrice;
  const dealRent = o.unitPrice * o.quantity * days;
  const fee = providerGain(o);
  const baseRent = dealRent - fee;
  const payableCalc = baseRent + o.freight;
  const diff = ss ? ss.payable - payableCalc : 0;
  const latest = o.statements?.[o.statements.length - 1];

  const [result, setResult] = useState<"confirm" | "dispute">("confirm");
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const valid = result === "confirm" || reason.trim().length > 0;

  return (
    <div className="flex flex-col gap-4">
      <RentPageBar title="确认商家对账" order={o} onBack={onBack} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-4">
          <RentOrderInfoCard order={o} />

          <Card
            title="双边结算总览"
            extra={
              <span className="text-xs text-muted-foreground">
                {byFee
                  ? `承租方按成交价付租金给服务商，服务商扣除 ${o.serviceFeeRate ?? 0}% 服务费后结算给委托方`
                  : "承租方按成交价付租金给服务商，服务商按商家底价结算给委托方"}
              </span>
            }
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="flex flex-col gap-1 rounded border border-sky-200 bg-sky-50/60 px-4 py-3">
                <span className="text-xs text-sky-700">承租方应收（成交价）</span>
                <span className="text-lg font-semibold tabular-nums">{fmtMoney(dealRent + o.freight)}</span>
                <span className="text-xs text-muted-foreground">
                  {o.quantity.toLocaleString()} {o.goods.unit} × {fmtRate(o.unitPrice)} × {days} 天 + 运费 {fmtMoney(o.freight)}
                </span>
                <span className="text-xs text-muted-foreground">
                  与承租方对账：{latest ? `${latest.no} · ${latest.state}` : (o.reconcile ?? "待对账")}
                </span>
              </div>
              <div className="flex flex-col gap-1 rounded border border-emerald-200 bg-emerald-50/60 px-4 py-3">
                <span className="text-xs text-emerald-700">服务商留存服务费</span>
                <span className="text-lg font-semibold tabular-nums text-emerald-700">{fmtMoney(fee)}</span>
                <span className="text-xs text-muted-foreground">
                  {byFee
                    ? `成交租金 ${fmtMoney(dealRent)} × 服务费率 ${o.serviceFeeRate ?? 0}%`
                    : "（成交价 − 底价）× 数量 × 天数"}
                </span>
              </div>
              <div className="flex flex-col gap-1 rounded border border-violet-200 bg-violet-50/60 px-4 py-3">
                <span className="text-xs text-violet-700">
                  {byFee ? "应付委托商家（扣除服务费）" : "应付委托商家（底价）"}
                </span>
                <span className="text-lg font-semibold tabular-nums">{fmtMoney(payableCalc)}</span>
                <span className="text-xs text-muted-foreground">
                  {byFee
                    ? `成交租金 ${fmtMoney(dealRent)} − 服务费 ${fmtMoney(fee)} + 转付运费 ${fmtMoney(o.freight)}`
                    : `${o.quantity.toLocaleString()} ${o.goods.unit} × ${fmtRate(base)} × ${days} 天 + 转付运费 ${fmtMoney(o.freight)}`}
                </span>
              </div>
            </div>
          </Card>

          <Card
            title={ss ? `商家结算单 ${ss.no}` : "商家结算单"}
            extra={
              ss && (
                <span className="text-xs text-muted-foreground">
                  {o.seller} 发起于 {ss.createdAt}
                </span>
              )
            }
          >
            {ss ? (
              <>
                <InfoGrid
                  rows={[
                    ["结算期限", ss.settleDue ?? "—"],
                    [
                      "商家结算联系人",
                      [ss.contact, ss.phone].filter(Boolean).join(" · ") || "—",
                    ],
                    ["结算依据", `租期 ${o.startDate} ~ ${o.returnDate ?? o.dueDate}（${days} 天）`],
                    ["商家说明", ss.sellerNote ?? "—"],
                  ]}
                />
                <div className="overflow-hidden rounded border border-border text-sm">
                  <div className="flex items-center justify-between px-4 py-2.5">
                    <span>
                      {byFee ? "扣费后租金" : "底价租金"}
                      <span className="ml-2 text-xs text-muted-foreground">
                        商家结算单 {fmtMoney(ss.goodsAmount)} · 系统核算 {fmtMoney(baseRent)}
                      </span>
                    </span>
                    <span className="tabular-nums">{fmtMoney(ss.goodsAmount)}</span>
                  </div>
                  <div className="flex items-center justify-between border-t border-border px-4 py-2.5">
                    <span>
                      转付运费
                      <span className="ml-2 text-xs text-muted-foreground">承租方承担，服务商原额转付商家</span>
                    </span>
                    <span className="tabular-nums">{fmtMoney(ss.freight)}</span>
                  </div>
                  <div className="flex items-center justify-between border-t border-border bg-muted/30 px-4 py-2.5 font-medium">
                    <span>应付商家合计</span>
                    <span className="text-base tabular-nums">{fmtMoney(ss.payable)}</span>
                  </div>
                </div>
                <div
                  className={cn(
                    "flex items-center gap-2 rounded border px-3 py-2 text-sm",
                    diff === 0
                      ? "border-emerald-200 bg-emerald-50/60 text-emerald-700"
                      : "border-amber-200 bg-amber-50/60 text-amber-700",
                  )}
                >
                  {diff === 0 ? <CheckCircle2 className="size-4" /> : <AlertTriangle className="size-4" />}
                  {diff === 0
                    ? "商家结算单金额与系统按底价核算一致"
                    : `商家结算单${diff > 0 ? "高于" : "低于"}系统核算 ${fmtMoney(Math.abs(diff))}，请核对后处理`}
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">商家尚未发起结算单。</p>
            )}
          </Card>

          <Card title="处理结果">
            <div role="radiogroup" aria-label="处理结果" className="flex flex-col gap-3 sm:flex-row">
              <ModeOption
                active={result === "confirm"}
                icon={CheckCircle2}
                title="确认无误"
                desc="认可商家结算单金额，结算单转为「待付款」，随后向商家支付底价租金。"
                onClick={() => setResult("confirm")}
              />
              <ModeOption
                active={result === "dispute"}
                icon={XCircle}
                tone="danger"
                title="提出异议"
                desc="租期、底价或运费口径有出入，反馈商家修改后重新发起结算单。"
                onClick={() => setResult("dispute")}
              />
            </div>
            {result === "confirm" ? (
              <DialogField label="确认说明">
                <textarea
                  aria-label="确认说明"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={2}
                  placeholder="选填，如：已核对底价与运费"
                  className={TEXTAREA_CLS}
                />
              </DialogField>
            ) : (
              <DialogField label="异议内容" required>
                <textarea
                  aria-label="异议内容"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={3}
                  placeholder="例如：进场运费合同约定由商家承担，不应转付"
                  className={TEXTAREA_CLS}
                />
              </DialogField>
            )}
          </Card>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card title="结算摘要">
            <InfoGrid
              cols={2}
              rows={[
                ["结算单号", <span key="no" className="font-mono">{ss?.no ?? "—"}</span>],
                ["计租天数", `${days} 天`],
                ["服务费", <span key="fee" className="text-emerald-700 tabular-nums">{fmtMoney(fee)}</span>],
                [
                  "处理结果",
                  result === "confirm" ? "确认无误" : <span key="r" className="text-red-600">提出异议</span>,
                ],
              ]}
            />
            <div className="flex items-baseline justify-between border-t border-border pt-3">
              <span className="text-xs text-muted-foreground">应付商家</span>
              <span className="text-lg font-semibold tabular-nums">{fmtMoney(ss?.payable ?? payableCalc)}</span>
            </div>
            <div className="flex flex-col gap-2">
              <Button
                className={cn(result === "dispute" ? "bg-red-600 hover:bg-red-600/90" : PRIMARY_BTN)}
                disabled={!valid || !ss}
                onClick={() =>
                  onSubmit(result === "confirm" ? { result, note } : { result, reason: reason.trim() })
                }
              >
                {result === "confirm" ? "确认商家对账" : "提交异议"}
              </Button>
              <Button variant="outline" onClick={onBack}>
                稍后处理
              </Button>
            </div>
          </Card>
          <Card title="结算流程">
            <ol className="flex flex-col gap-2 text-sm">
              {[
                { label: "商家发起结算单", done: !!ss, at: ss?.createdAt },
                { label: "服务商确认结算单", done: !!ss?.confirmedAt, at: ss?.confirmedAt },
                { label: "服务商支付商家租金", done: ss?.state === "已结算", at: ss?.settledAt },
              ].map((st) => (
                <li key={st.label} className="flex items-start gap-2">
                  <CheckCircle2
                    className={cn("mt-0.5 size-4 shrink-0", st.done ? "text-emerald-600" : "text-muted-foreground/40")}
                  />
                  <span className="flex flex-col">
                    <span className={cn(!st.done && "text-muted-foreground")}>{st.label}</span>
                    {st.at && <span className="text-xs text-muted-foreground">{st.at}</span>}
                  </span>
                </li>
              ))}
            </ol>
          </Card>
        </aside>
      </div>
    </div>
  );
}

/* =====================================================================
 * 支付（承租方）
 * ===================================================================== */

export type RentPaySubmit = {
  amount: number;
  method: PayMethod;
  /** 先款后货租金付款方案（押金不在此范围内） */
  plan?: RentPayPlan;
  channel?: string;
  payer: string;
  ref: string;
  /** 线下支付凭证（线下支付必填） */
  voucher?: PaymentVoucher;
  note: string;
};

/**
 * 押金与租金分开支付：无论先款后货还是货到付款，押金在签约后单独在线缴纳并由平台托管，
 * 租金按履约方式在不同节点另行支付。此卡片在缴纳押金 / 支付租金页面说明两笔款项的关系与当前所处节点。
 */
function DepositRentSplitCard({ order: o, stage }: { order: RentOrder; stage: "deposit" | "rent" }) {
  const prepaid = false;
  const dp = o.depositPayment;
  const depositDone = depositStateOf(o) === "已收讫" || Boolean(dp);
  const steps: { key: string; label: string; desc: string; kind: "deposit" | "rent" | "flow" }[] = prepaid
    ? [
        { key: "deposit", label: "缴纳押金", desc: `${fmtMoney(depositTotal(o))} · 在线缴纳，平台托管`, kind: "deposit" },
        { key: "statement", label: "对账首期租金", desc: "出租方发起，承租方确认", kind: "flow" },
        { key: "rent", label: "支付首期租金", desc: `${fmtMoney(settleAmount(o))} + 进场运费`, kind: "rent" },
        { key: "ship", label: "出租方发货", desc: "租金到账后安排出场", kind: "flow" },
      ]
    : [
        { key: "deposit", label: "缴纳押金", desc: `${fmtMoney(depositTotal(o))} · 在线缴纳，平台托管`, kind: "deposit" },
        { key: "ship", label: "出租方发货", desc: "押金到账后即可出场，不以租金到账为前提", kind: "flow" },
        { key: "statement", label: "按周期对账", desc: "出租方按总租期与计租周期（天 / 月）出具对账单", kind: "flow" },
        { key: "rent", label: "按对账单付款", desc: `承租方基于已确认对账单付款，全租期租金 ${fmtMoney(settleAmount(o))}`, kind: "rent" },
      ];
  const currentKey = stage === "deposit" ? "deposit" : "rent";
  const currentIdx = steps.findIndex((x) => x.key === currentKey);
  return (
    <Card title="押金与租金分开支付">
      <p className="text-xs leading-relaxed text-muted-foreground">
        {prepaid
          ? ""
          : "货款并行：押金签约后在线缴纳并托管，押金到账后出租方即可发货；租金不随押金一并支付，由出租方按计租周期出具对账单，承租方基于已确认的对账单付款，发货与付款互不前置。"}
      </p>
      <ol className="grid gap-2 sm:grid-cols-4">
        {steps.map((st, idx) => {
          const done = idx < currentIdx || (st.key === "deposit" && depositDone && stage === "rent");
          const active = idx === currentIdx;
          return (
            <li
              key={st.key}
              className={cn(
                "flex flex-col gap-1 rounded border px-3 py-2",
                active ? "border-[#1890ff] bg-[#1890ff]/5" : done ? "border-emerald-200 bg-emerald-50/50" : "border-border",
              )}
              aria-current={active ? "step" : undefined}
            >
              <span className="flex items-center gap-1.5 text-xs">
                <span
                  className={cn(
                    "flex size-4 items-center justify-center rounded-full text-[10px] font-medium",
                    active ? "bg-[#1890ff] text-white" : done ? "bg-emerald-600 text-white" : "bg-muted text-muted-foreground",
                  )}
                >
                  {idx + 1}
                </span>
                <span className={cn("font-medium", active && "text-[#1890ff]")}>{st.label}</span>
                {st.kind !== "flow" && (
                  <span
                    className={cn(
                      "ml-auto rounded px-1 py-0.5 text-[10px] ring-1",
                      st.kind === "deposit"
                        ? "bg-violet-50 text-violet-700 ring-violet-200"
                        : "bg-amber-50 text-amber-700 ring-amber-200",
                    )}
                  >
                    {st.kind === "deposit" ? "押金" : "租金"}
                  </span>
                )}
              </span>
              <span className="text-[11px] leading-4 text-muted-foreground">{st.desc}</span>
            </li>
          );
        })}
      </ol>
      {stage === "rent" && (
        <div className="rounded border border-border bg-muted/30 px-4 py-2.5">
          <InfoGrid
            rows={[
              ["押金状态", depositDone ? "已缴纳并托管，不计入本次付款" : "待缴纳"],
              ...(dp
                ? ([
                    ["押金单号", <span key="dn" className="font-mono">{dp.no}</span>],
                    ["缴纳时间", dp.at],
                    ["押金金额", fmtMoney(dp.amount)],
                  ] as [string, React.ReactNode][])
                : []),
            ]}
          />
        </div>
      )}
    </Card>
  );
}

export function RentPayPage({
  order: o,
  skipReconcile,
  deposit = false,
  onBack,
  onSubmit,
}: {
  order: RentOrder;
  /** 免对账直接付款 */
  skipReconcile?: boolean;
  /** 押金缴纳模式：签约后单独缴纳押金，金额为押金合计 */
  deposit?: boolean;
  onBack: () => void;
  onSubmit: (v: RentPaySubmit) => void;
}) {
  const s = o.statements?.[o.statements.length - 1];
  // 货款并行：租金付款必须基于已确认的对账单，不再按全租期预付拆分
  const prepaid = false;
  const history = o.payments ?? [];
  // 先款后货：带出全租期应付（租金 + 进场运费），承租方自定义本次支付金额，剩余部分后续继续支付；押金已单独缴纳，不在本页范围
  const installment = !deposit && prepaid;
  const prepaidTotal = rentPrepaidTotal(o);
  const prepaidPaid = rentPaidAmount(o);
  const prepaidRemaining = rentPrepaidRemaining(o);
  const periodAmount = skipReconcile
    ? settleAmount(o) + (prepaid ? o.freight : 0)
    : (o.statementAmount ?? s?.amount ?? settleAmount(o));
  const [customAmount, setCustomAmount] = useState(
    String(history.length === 0 ? Math.min(periodAmount, prepaidRemaining) || prepaidRemaining : prepaidRemaining),
  );
  const customAmt = Number(customAmount);
  const customOk = Number.isFinite(customAmt) && customAmt > 0 && customAmt <= prepaidRemaining;
  const amount = deposit ? depositTotal(o) : installment ? (customOk ? customAmt : 0) : periodAmount;
  const nextDue = installment ? Math.max(0, Math.round((prepaidRemaining - amount) * 100) / 100) : 0;
  /** 本次付清全部剩余租金则视为「全部支付」，否则为分期 */
  const plan: RentPayPlan | undefined = installment ? (nextDue === 0 ? "全部支付" : "分期支付") : undefined;
  // 押金仅支持在线支付：由平台托管、到账后自动确认，便于归还后原路退回
  const [method, setMethod] = useState<PayMethod>(deposit ? "在线支付" : o.payMethod);
  const [payer, setPayer] = useState(o.buyer);
  const [voucher, setVoucher] = useState<PaymentVoucher | null>(null);
  const [note, setNote] = useState("");
  const online = method === "在线支付";
  const valid = payer.trim() && (online || voucher) && (!installment || customOk);
  const collector = collectorName(o);
  const collectorTitle = o.provider ? "服务商" : "商家";
  const afterDepositLabel = "执行中（出租方可发货 / 发起对账）";

  const title = deposit
    ? "缴纳押金"
    : skipReconcile
      ? "支付租金（免对账）"
      : prepaid
        ? history.length === 0
          ? "支付租金（首次）"
          : `支付租金（第 ${history.length + 1} 次）`
        : "支付租金";

  return (
    <div className="flex flex-col gap-4">
      <RentPageBar title={title} order={o} onBack={onBack} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-4">
          <RentOrderInfoCard order={o} />
          <RentOrderLinesCard order={o} />

          <DepositRentSplitCard order={o} stage={deposit ? "deposit" : "rent"} />

          {installment && (
            <Card title="应付金额">
              <InfoGrid
                cols={2}
                rows={[
                  ["全租期租金", <span key="r" className="tabular-nums">{fmtMoney(rentAmount(o))}（{rentDays(o)} 天）</span>],
                  ["进场运费", <span key="f" className="tabular-nums">{fmtMoney(o.freight)}</span>],
                  ["应付总额", <span key="t" className="font-medium tabular-nums">{fmtMoney(prepaidTotal)}</span>],
                  ["已支付（含待确认）", <span key="p" className="tabular-nums">{fmtMoney(prepaidPaid)}</span>],
                  ["剩余应付", <span key="rm" className="font-medium tabular-nums text-amber-700">{fmtMoney(prepaidRemaining)}</span>],
                  ["本次为", history.length === 0 ? "首次支付" : `第 ${history.length + 1} 次支付`],
                ]}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <DialogField
                  label="本次支付金额"
                  required
                  hint={
                    customOk
                      ? history.length === 0
                        ? "首次支付可自定义金额，剩余部分可在发货 / 租赁期间继续支付"
                        : "可继续支付部分或全部剩余租金"
                      : `请输入 0 ~ ${fmtMoney(prepaidRemaining)} 之间的金额`
                  }
                >
                  <DialogInput
                    label="本次支付金额"
                    type="number"
                    prefix="¥"
                    value={customAmount}
                    onChange={setCustomAmount}
                    invalid={!customOk}
                  />
                </DialogField>
                <DialogField label="下次待付金额" hint={nextDue === 0 ? "本次付清后不再产生租金付款" : "本次支付后仍需支付的租金"}>
                  <div className={cn(INPUT_CLS, "flex items-center bg-muted/40 tabular-nums")}>{fmtMoney(nextDue)}</div>
                </DialogField>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                押金 {fmtMoney(depositTotal(o))} 已单独缴纳并由平台托管，不计入应付租金；首次付款到账后出租方即安排发货，归还验收后多退少补。
              </p>
            </Card>
          )}

          {installment && history.length > 0 && (
            <Card title="历史支付记录">
              <div className="overflow-x-auto rounded border border-border">
                <table className="w-full min-w-[560px] text-xs">
                  <thead className="bg-muted/40 text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-3 py-2 text-left font-medium">序号</th>
                      <th scope="col" className="px-3 py-2 text-left font-medium">付款单号</th>
                      <th scope="col" className="px-3 py-2 text-left font-medium">支付时间</th>
                      <th scope="col" className="px-3 py-2 text-left font-medium">支付方式</th>
                      <th scope="col" className="px-3 py-2 text-left font-medium">对应对账单</th>
                      <th scope="col" className="px-3 py-2 text-right font-medium">金额</th>
                      <th scope="col" className="px-3 py-2 text-left font-medium">状态</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((p, i) => (
                      <tr key={p.no} className="border-t border-border">
                        <td className="px-3 py-2 text-muted-foreground">第 {i + 1} 次</td>
                        <td className="px-3 py-2 font-mono">{p.no}</td>
                        <td className="px-3 py-2 text-muted-foreground">{p.at}</td>
                        <td className="px-3 py-2">{p.method}</td>
                        <td className="px-3 py-2 font-mono text-muted-foreground">{p.statementNo ?? "—"}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{fmtMoney(p.amount)}</td>
                        <td className={cn("px-3 py-2", p.state === "已到账" ? "text-emerald-700" : "text-amber-700")}>
                          {p.state}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-border bg-muted/20 font-medium">
                      <td className="px-3 py-2" colSpan={5}>累计已支付</td>
                      <td className="px-3 py-2 text-right tabular-nums">{fmtMoney(prepaidPaid)}</td>
                      <td className="px-3 py-2" />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </Card>
          )}

          <Card title={deposit ? "押金依据" : "付款依据"}>
            {deposit ? (
              <>
                <div className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
                  <FileCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>
                    租赁合同 <span className="font-mono">{o.contractNo}</span> 已由双方
                    {o.contractSign === "线上" ? "电子签署" : "线下签署并确认"}
                    ，请按合同约定缴纳押金。押金由{collectorTitle}代为保管，归还验收后无息退还。
                  </span>
                </div>
                <div className="overflow-hidden rounded border border-border">
                  <div className="grid grid-cols-[minmax(0,2fr)_1fr_1fr_1fr] bg-muted/50 px-4 py-2 text-xs text-muted-foreground">
                    <span>租赁物</span>
                    <span className="text-right">数量</span>
                    <span className="text-right">押金标准</span>
                    <span className="text-right">押金小计</span>
                  </div>
                  <div className="grid grid-cols-[minmax(0,2fr)_1fr_1fr_1fr] items-center px-4 py-3 text-sm">
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate">{o.goods.name}</span>
                      <span className="truncate text-xs text-muted-foreground">{o.goods.spec}</span>
                    </span>
                    <span className="text-right tabular-nums">
                      {o.quantity.toLocaleString()} {o.goods.unit}
                    </span>
                    <span className="text-right tabular-nums">
                      {fmtRate(o.deposit)} / {o.goods.unit}
                    </span>
                    <span className="text-right font-medium tabular-nums">{fmtMoney(amount)}</span>
                  </div>
                </div>
                <InfoGrid
                  rows={[
                    ["合同编号", <span key="no" className="font-mono">{o.contractNo ?? "—"}</span>],
                    ["签署方式", o.contractSign ?? "—"],
                    ["付款方", o.buyer],
                    ["收款方", collector],
                    ["收款方角色", collectorTitle],
                    ["业务类型", o.provider ? "委托租赁" : "自营租赁"],
                    ["退还约定", "归还验收后 3 个工作日内无息退还，损耗按合同折价扣除"],
                    ["缴纳后", afterDepositLabel],
                  ]}
                />
              </>
            ) : skipReconcile ? (
              <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  未经对账直接付款，金额按「全租期租金 + 进场运费」计算（押金已单独缴纳），付款后订单标记为「免对账」。
                </span>
              </div>
            ) : (
              <InfoGrid
                rows={[
                  ["对账单号", <span key="no" className="font-mono">{s?.no ?? "—"}</span>],
                  ["对账周期", s?.period ?? "—"],
                  ["确认时间", s?.repliedAt ?? "—"],
                  ["付款期限", s?.settleDue ?? "—"],
                  ["付款方", o.buyer],
                  ["收款方", collector],
                  ["收款方角色", collectorTitle],
                  ["金额构成", s?.note ?? "—"],
                ]}
              />
            )}
          </Card>

          <Card title="支付方式">
            <InfoGrid
              cols={3}
              rows={[
                ["付款方", payer.trim() || o.buyer],
                ["收款方", collector],
                ["收款方角色", collectorTitle],
              ]}
            />
            {deposit ? (
              <div className="flex items-start gap-3 rounded-md border border-primary/30 bg-primary/5 px-4 py-3">
                <CreditCard className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                <div className="flex flex-col gap-1 text-sm">
                  <span className="font-medium">在线支付（押金仅支持在线缴纳）</span>
                  <span className="text-xs leading-relaxed text-muted-foreground">
                    押金通过企业网银 / 支付宝 / 微信在线缴纳，由平台托管，到账后自动确认，无需{collectorTitle}
                    人工核对；归还验收后可原路退回，不支持线下转账。
                  </span>
                </div>
              </div>
            ) : (
              <div role="radiogroup" aria-label="支付方式" className="flex flex-col gap-3 sm:flex-row">
                <ModeOption
                  active={online}
                  icon={CreditCard}
                  title="在线支付"
                  desc="通过企业网银 / 支付宝 / 微信即时支付，到账后自动确认，订单立即进入下一环节。"
                  onClick={() => setMethod("在线支付")}
                />
                <ModeOption
                  active={!online}
                  icon={Landmark}
                  title="线下支付"
                  desc={`线下向${collectorTitle} ${collector} 付款后上传支付凭证，${collectorTitle}确认到账后订单进入下一环节。`}
                  onClick={() => setMethod("线下支付")}
                />
              </div>
            )}
            {online ? (
              <DialogField label="付款方" required>
                <DialogInput label="付款方" value={payer} onChange={setPayer} />
              </DialogField>
            ) : (
              <DialogField
                label="支付凭证"
                required
                hint={`线下支付须上传银行回单或转账截图，收款方 ${collector} 将据此核对并确认到账`}
              >
                <VoucherUpload value={voucher} onChange={setVoucher} />
              </DialogField>
            )}
            <DialogField label="付款备注">
              <textarea aria-label="付款备注" value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="可选，如开票要求" className={TEXTAREA_CLS} />
            </DialogField>
          </Card>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card title={deposit ? "押金摘要" : "付款摘要"}>
            <InfoGrid
              cols={2}
              rows={[
                ["支付方式", online ? "在线支付" : "线下支付"],
                ["付款方", payer.trim() || o.buyer],
                ["收款方", collector],
                ...(installment
                  ? ([
                      ["付款方案", plan === "全部支付" ? "本次付清" : "分期支付"],
                      ["下次待付", fmtMoney(nextDue)],
                    ] as [string, React.ReactNode][])
                  : []),
                [
                  "依据",
                  deposit
                    ? (o.contractNo ?? "租赁合同")
                    : installment && plan === "全部支付"
                      ? `${o.contractNo ?? "租赁合同"} · 全租期`
                      : skipReconcile
                        ? "免对账"
                        : (s?.no ?? "—"),
                ],
                [
                  deposit ? "缴纳后" : "付款后",
                  deposit ? afterDepositLabel : "执行中（本期租金待出租方确认到账）",
                ],
              ]}
            />
            <div className="flex items-baseline justify-between border-t border-border pt-3">
              <span className="text-xs text-muted-foreground">
                {deposit ? "应缴押金" : "应付金额"}
              </span>
              <span className="text-lg font-semibold tabular-nums">{fmtMoney(amount)}</span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {deposit
                ? `押金支付成功后自动确认到账并由平台托管，订单直接转「${afterDepositLabel}」；归还验收后原路退回。`
                : online
                  ? `支付成功后自动确认到账，无需${collectorTitle}再次确认。`
                  : `登记后状态为「待确认」，${collectorTitle}确认到账后订单进入下一环节。`}
            </p>
            <div className="flex flex-col gap-2">
              <Button
                className={PRIMARY_BTN}
                disabled={!valid}
                onClick={() =>
                  onSubmit({
                    amount,
                    method,
                    plan,
                    payer: payer.trim(),
                    ref: "",
                    voucher: online ? undefined : (voucher ?? undefined),
                    note,
                  })
                }
              >
                {online
                  ? `${deposit ? "立即缴纳" : "立即支付"} ${fmtMoney(amount)}`
                  : deposit
                    ? "登记押金转账"
                    : "登记转账信息"}
              </Button>
              <Button variant="outline" onClick={onBack}>
                取消
              </Button>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}

/* =====================================================================
 * 确认收款（商家 / 服务商）
 * ===================================================================== */

export type RentConfirmPaySubmit = {
  amount: number;
  receivedAt: string;
  ref: string;
  note: string;
};

export function RentConfirmPayPage({
  order: o,
  deposit = false,
  onBack,
  onSubmit,
}: {
  order: RentOrder;
  /** 押金确认模式：确认承租方缴纳的押金收讫 */
  deposit?: boolean;
  onBack: () => void;
  onSubmit: (v: RentConfirmPaySubmit) => void;
}) {
  const pending = deposit
    ? o.depositPayment?.state === "待确认"
      ? o.depositPayment
      : undefined
    : pendingPayment(o);
  const s = deposit ? undefined : o.statements?.[o.statements.length - 1];
  const expected = deposit
    ? depositTotal(o)
    : (o.statementAmount ?? s?.amount ?? settleAmount(o));
  const [amount, setAmount] = useState(String(pending?.amount ?? expected));
  const [receivedAt, setReceivedAt] = useState(TODAY);
  const [ref, setRef] = useState(pending?.ref ?? "");
  const [note, setNote] = useState("");
  const received = Number(amount) || 0;
  const diff = received - expected;
  const valid = received > 0 && receivedAt && (diff === 0 || note.trim());
  const collectorTitle = o.provider ? "服务商" : "商家";

  const statusAfter = deposit ? "执行中" : o.returnDate ? "已完成（尾款结清）" : "执行中";

  return (
    <div className="flex flex-col gap-4">
      <RentPageBar title={deposit ? "确认押金" : "确认收款"} order={o} onBack={onBack} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-4">
          <RentOrderInfoCard order={o} />
          <RentOrderLinesCard order={o} amountLabel="应收金额" />

          {deposit && (
            <Card title="押金依据">
              <div className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
                <FileCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  租赁合同 <span className="font-mono">{o.contractNo}</span> 已由双方签署生效，
                  {o.provider ? "本单为委托租赁，押金由服务商收取并确认；" : "本单为自营租赁，押金由商家收取并确认；"}
                  确认收讫后订单转「{statusAfter}」。
                </span>
              </div>
              <InfoGrid
                rows={[
                  ["合同编号", <span key="no" className="font-mono">{o.contractNo ?? "—"}</span>],
                  [
                    "押金标准",
                    `${fmtRate(o.deposit)} / ${o.goods.unit} × ${o.quantity.toLocaleString()} ${o.goods.unit}`,
                  ],
                  ["应收押金", fmtMoney(expected)],
                  ["收款方", `${collectorName(o)}（${collectorTitle}）`],
                ]}
              />
            </Card>
          )}

          <Card title={deposit ? "承租方缴纳信息" : "承租方付款信息"}>
            {pending ? (
              <InfoGrid
                rows={[
                  [deposit ? "押金单号" : "付款单号", <span key="no" className="font-mono">{pending.no}</span>],
                  ["付款方式", pending.method],
                  ["付款时间", pending.at],
                  [deposit ? "缴纳金额" : "付款金额", fmtMoney(pending.amount)],
                  ["转账流水号", <span key="ref" className="font-mono">{pending.ref ?? "—"}</span>],
                  ...(deposit
                    ? []
                    : ([
                        ["对应对账单", <span key="st" className="font-mono">{pending.statementNo ?? "—"}</span>],
                      ] as [string, React.ReactNode][])),
                  ...(pending.method === "线下支付"
                    ? ([["支付凭证", <VoucherPreview key="v" voucher={pending.voucher} />]] as [
                        string,
                        React.ReactNode,
                      ][])
                    : []),
                ]}
              />
            ) : (
              <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  {deposit
                    ? "承租方尚未在线登记押金缴纳。若已通过线下渠道收到押金，可在下方登记实收信息并确认收讫。"
                    : "承租方尚未在线登记付款。若已通过线下渠道收到款项，可在下方登记实收信息并确认收款。"}
                </span>
              </div>
            )}
          </Card>

          <Card title="到账登记">
            <div className="grid gap-4 sm:grid-cols-2">
              <DialogField label={deposit ? "应收押金" : "应收金额"}>
                <ReadonlyField>
                  {fmtMoney(expected)}
                  {s && <span className="ml-2 font-mono text-xs text-muted-foreground">{s.no}</span>}
                </ReadonlyField>
              </DialogField>
              <DialogField
                label="实收金额"
                required
                hint={diff !== 0 ? `与应收相差 ${diff > 0 ? "+" : "−"}${fmtMoney(Math.abs(diff))}，请在说明中注明原因` : undefined}
              >
                <DialogInput label="实收金额" type="number" prefix="¥" value={amount} onChange={setAmount} invalid={diff !== 0} />
              </DialogField>
              <DialogField label="到账日期" required>
                <input type="date" aria-label="到账日期" value={receivedAt} onChange={(e) => setReceivedAt(e.target.value)} className={INPUT_CLS} />
              </DialogField>
              <DialogField label="收款凭证 / 流水号">
                <DialogInput label="收款凭证" value={ref} onChange={setRef} placeholder="银行流水号" />
              </DialogField>
              <div className="sm:col-span-2">
                <DialogField label="收款说明" required={diff !== 0}>
                  <textarea aria-label="收款说明" value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="如金额差异原因、手续费等" className={TEXTAREA_CLS} />
                </DialogField>
              </div>
            </div>
          </Card>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card title="收款摘要">
            <InfoGrid
              cols={2}
              rows={[
                ["付款方", o.buyer],
                ["付款方式", pending?.method ?? o.payMethod],
                ["应收", fmtMoney(expected)],
                ["确认后状态", statusAfter],
              ]}
            />
            <div className="flex items-baseline justify-between border-t border-border pt-3">
              <span className="text-xs text-muted-foreground">实收金额</span>
              <span className={cn("text-lg font-semibold tabular-nums", diff !== 0 && "text-amber-700")}>
                {fmtMoney(received)}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {deposit
                ? "确认押金收讫后订单进入「执行中」，可安排租赁物出场，也可按计租周期发起对账。"
                : "确认到账后本期对账单结清；执行中的订单可继续按期对账，归还验收且尾款结清后订单完成。"}
            </p>
            <div className="flex flex-col gap-2">
              <Button
                className={PRIMARY_BTN}
                disabled={!valid}
                onClick={() => onSubmit({ amount: received, receivedAt, ref: ref.trim(), note })}
              >
                {deposit ? "确认押金收讫" : "确认收款"} {fmtMoney(received)}
              </Button>
              <Button variant="outline" onClick={onBack}>
                取消
              </Button>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}

/* =====================================================================
 * 商家：发货（租赁物出场）
 * ===================================================================== */

export type RentShipSubmit = {
  no: string;
  seq: number;
  mode: ShipMode;
  freightType: FreightType;
  freightAmount?: number;
  company: string;
  logisticsNo: string;
  shippedAt: string;
  arriveAt: string;
  contact: string;
  phone: string;
  /** 本批出场数量 */
  quantity: number;
  note: string;
};

const HISTORY_COLS =
  "grid-cols-[56px_minmax(130px,1fr)_80px_minmax(150px,1.3fr)_92px_92px_90px_minmax(150px,1.2fr)_70px]";

/** 发货历史：按批次列出已出场记录、承租方签收记录与累计进度 */
export function RentShipmentHistory({
  order: o,
  title = "发货历史",
}: {
  order: RentOrder;
  title?: string;
}) {
  const list = o.shipments ?? [];
  const shipped = rentShippedQty(o);
  const received = rentReceivedQty(o);
  const receivedBatches = rentReceivedShipments(o).length;
  const pct = o.quantity > 0 ? Math.min(100, Math.round((shipped / o.quantity) * 100)) : 0;
  return (
    <Card title={title}>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between text-xs text-muted-foreground">
          <span>
            已出场 {list.length} 批 · 累计{" "}
            <span className="font-semibold text-foreground tabular-nums">
              {shipped.toLocaleString()}
            </span>{" "}
            / {o.quantity.toLocaleString()} {o.goods.unit}
            {receivedBatches > 0 && (
              <>
                {" "}· 已签收 {receivedBatches} 批 · 实收{" "}
                <span className="font-semibold text-foreground tabular-nums">
                  {received.toLocaleString()}
                </span>{" "}
                {o.goods.unit}
              </>
            )}
          </span>
          <span className="tabular-nums">{pct}%</span>
        </div>
        <div
          role="progressbar"
          aria-label="累计出场进度"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-1.5 overflow-hidden rounded-full bg-muted"
        >
          <div className="h-full rounded-full bg-[#1890ff]" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <div className="overflow-x-auto rounded border border-border">
        <div className="min-w-[860px]">
          <div className={cn(HISTORY_COLS, "grid gap-x-3 bg-muted/50 px-3 py-2 text-xs text-muted-foreground")}>
            <span>批次</span>
            <span>发货单号</span>
            <span>方式</span>
            <span>承运 / 单号</span>
            <span>发货日期</span>
            <span>预计到场</span>
            <span className="text-right">出场数量</span>
            <span>签收记录</span>
            <span className="text-right">状态</span>
          </div>
          <ul className="divide-y divide-border">
            {list.map((s) => {
              const r = s.receipt;
              const short = r ? s.quantity - r.quantity : 0;
              return (
                <li
                  key={s.no}
                  className={cn(HISTORY_COLS, "grid items-center gap-x-3 px-3 py-2.5 text-sm")}
                >
                  <span className="tabular-nums">第 {s.seq} 批</span>
                  <span className="truncate font-mono text-xs">{s.no}</span>
                  <span className="flex min-w-0 flex-col">
                    <span className="text-xs">{s.mode === "买方自提" ? "承租方自提" : s.mode}</span>
                    <span className="truncate text-[11px] text-muted-foreground">
                      {shipmentFreightLabel(s, o)}
                    </span>
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-xs">{s.company}</span>
                    <span className="truncate font-mono text-[11px] text-muted-foreground">
                      {s.logisticsNo}
                      {s.contact ? ` · ${s.contact}` : ""}
                    </span>
                  </span>
                  <span className="text-xs tabular-nums text-muted-foreground">{s.shippedAt}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">{s.arriveAt}</span>
                  <span className="text-right tabular-nums">
                    {s.quantity.toLocaleString()} {o.goods.unit}
                  </span>
                  {r ? (
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-xs tabular-nums">
                        {r.receivedAt} · {r.receiver}
                      </span>
                      <span
                        className={cn(
                          "truncate text-[11px] tabular-nums",
                          r.intact && short === 0 ? "text-muted-foreground" : "text-amber-700",
                        )}
                      >
                        实收 {r.quantity.toLocaleString()} {o.goods.unit}
                        {short > 0 ? ` · 短少 ${short.toLocaleString()}` : ""}
                        {r.intact ? "" : " · 有破损"}
                      </span>
                    </span>
                  ) : s.state === "已签收" ? (
                    <span className="text-xs text-muted-foreground">已签收</span>
                  ) : (
                    <span className="text-xs text-muted-foreground">待签收</span>
                  )}
                  <span className="text-right">
                    <span
                      className={cn(
                        "inline-flex rounded px-1.5 py-0.5 text-[11px]",
                        s.state === "已签收"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-sky-50 text-sky-700",
                      )}
                    >
                      {s.state}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      {list.some((s) => s.note || s.receipt?.note) && (
        <ul className="flex flex-col gap-1 text-xs text-muted-foreground">
          {list
            .filter((s) => s.note)
            .map((s) => (
              <li key={`ship-${s.no}`}>
                第 {s.seq} 批发货备注：{s.note}
              </li>
            ))}
          {list
            .filter((s) => s.receipt?.note)
            .map((s) => (
              <li key={`recv-${s.no}`} className="text-amber-700">
                第 {s.seq} 批签收备注：{s.receipt?.note}
              </li>
            ))}
        </ul>
      )}
    </Card>
  );
}

export function RentShipPage({
  order: o,
  onBack,
  onSubmit,
}: {
  order: RentOrder;
  onBack: () => void;
  onSubmit: (v: RentShipSubmit) => void;
}) {
  const history = o.shipments ?? [];
  const seq = history.length + 1;
  const shipped = rentShippedQty(o);
  const remaining = rentRemainingQty(o);
  const last = history[history.length - 1];

  const [no, setNo] = useState(`FH${o.id.slice(2)}-${String(seq).padStart(2, "0")}`);
  const [mode, setMode] = useState<ShipMode>(last?.mode ?? "物流配送");
  const [freightType, setFreightType] = useState<FreightType>(() =>
    shipmentFreightType({ mode: last?.mode ?? "物流配送", freightType: last?.freightType }, o),
  );
  const [freightAmount, setFreightAmount] = useState(() =>
    seq === 1 && o.freight > 0 ? String(o.freight) : "",
  );
  const [company, setCompany] = useState(last?.company ?? o.shipCompany ?? "");
  const [logisticsNo, setLogisticsNo] = useState("");
  const [shippedAt, setShippedAt] = useState(TODAY);
  const [arriveAt, setArriveAt] = useState(seq === 1 ? o.startDate : TODAY);
  const [contact, setContact] = useState(last?.contact ?? "");
  const [phone, setPhone] = useState(last?.phone ?? "");
  const [qtyInput, setQtyInput] = useState(String(remaining));
  const [note, setNote] = useState("");

  const qty = Number(qtyInput);
  const qtyValid = Number.isFinite(qty) && qty > 0 && qty <= remaining;
  const qtyError = !qtyInput
    ? null
    : !Number.isFinite(qty) || qty <= 0
      ? "请输入大于 0 的数量"
      : qty > remaining
        ? `本次出场不能超过剩余 ${remaining.toLocaleString()} ${o.goods.unit}（累计不得超过租赁数量 ${o.quantity.toLocaleString()}）`
        : null;
  const completes = qtyValid && qty === remaining;

  const isPickup = mode === "买方自提";
  const freightHasAmount = !isPickup && freightType !== "包邮" && freightType !== "到付";
  const lateStart = seq === 1 && arriveAt > o.startDate;
  const valid =
    no.trim().length > 0 &&
    company.trim().length > 0 &&
    logisticsNo.trim().length > 0 &&
    shippedAt.length > 0 &&
    arriveAt.length > 0 &&
    qtyValid;

  return (
    <div className="flex flex-col gap-4">
      <RentPageBar title={seq > 1 ? `继续发货（第 ${seq} 批）` : "发货"} order={o} onBack={onBack} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-4">
          <RentOrderInfoCard order={o} />

          {history.length > 0 && <RentShipmentHistory order={o} />}

          <Card title={`出场明细 · 第 ${seq} 批`}>
            <div className="overflow-hidden rounded border border-border">
              <div className="grid grid-cols-[minmax(0,2fr)_1fr_1fr_1fr_1.2fr] bg-muted/50 px-4 py-2 text-xs text-muted-foreground">
                <span>租赁物</span>
                <span className="text-right">租赁数量</span>
                <span className="text-right">已出场</span>
                <span className="text-right">剩余</span>
                <span className="text-right">本次出场</span>
              </div>
              <div className="grid grid-cols-[minmax(0,2fr)_1fr_1fr_1fr_1.2fr] items-center px-4 py-3 text-sm">
                <span className="flex min-w-0 flex-col">
                  <span className="truncate">{o.goods.name}</span>
                  <span className="truncate text-xs text-muted-foreground">{o.goods.spec}</span>
                  <span className="truncate font-mono text-[11px] text-muted-foreground">
                    {o.goods.code}
                  </span>
                </span>
                <span className="text-right tabular-nums">
                  {o.quantity.toLocaleString()} {o.goods.unit}
                </span>
                <span className="text-right tabular-nums text-muted-foreground">
                  {shipped.toLocaleString()} {o.goods.unit}
                </span>
                <span className="text-right font-medium tabular-nums">
                  {remaining.toLocaleString()} {o.goods.unit}
                </span>
                <span className="flex items-center justify-end gap-1.5">
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={remaining}
                    step="any"
                    aria-label="本次出场数量"
                    aria-invalid={Boolean(qtyError)}
                    value={qtyInput}
                    onChange={(e) => setQtyInput(e.target.value)}
                    className={cn(
                      INPUT_CLS,
                      "w-24 text-right tabular-nums",
                      qtyError && "border-red-400 focus-visible:ring-red-200",
                    )}
                  />
                  <span className="text-xs text-muted-foreground">{o.goods.unit}</span>
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-border bg-muted/30 px-4 py-2 text-xs text-muted-foreground">
                <span>
                  {qtyError ? (
                    <span role="alert" className="text-red-600">
                      {qtyError}
                    </span>
                  ) : completes ? (
                    "本批出场后累计数量与租赁数量一致，订单将转为「已发货」，待承租方确认收货"
                  ) : qtyValid ? (
                    `本批出场后仍剩 ${(remaining - qty).toLocaleString()} ${o.goods.unit} 未出场，订单保持「待发货」，可继续分批发货`
                  ) : (
                    "支持分批出场，各批次累计数量不得超过租赁数量"
                  )}
                </span>
                <span className="shrink-0">
                  在押押金{" "}
                  <span className="text-sm font-semibold text-foreground">
                    {fmtMoney(depositTotal(o))}
                  </span>
                </span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                ["全部剩余", remaining],
                ["一半", Math.floor(remaining / 2)],
              ]
                .filter(([, v]) => Number(v) > 0)
                .map(([label, v]) => (
                  <button
                    key={String(label)}
                    type="button"
                    onClick={() => setQtyInput(String(v))}
                    className="rounded border border-border px-2 py-1 text-xs text-muted-foreground hover:border-[#1890ff] hover:text-[#1890ff]"
                  >
                    {label} {Number(v).toLocaleString()} {o.goods.unit}
                  </button>
                ))}
            </div>
            {lateStart && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800"
              >
                <AlertTriangle className="size-4 shrink-0" aria-hidden />
                预计到场日期晚于约定起租日 {o.startDate}，请提前与承租方确认
              </div>
            )}
          </Card>

          <Card title="物流信息">
            <div role="radiogroup" aria-label="发货方式" className="flex flex-col gap-3 sm:flex-row">
              <ModeOption
                active={mode === "物流配送"}
                icon={Truck}
                title="物流配送"
                desc="由商家委托物流公司或自有车辆送至承租方使用地点，登记车辆与运单号。"
                onClick={() => setMode("物流配送")}
              />
              <ModeOption
                active={mode === "买方自提"}
                icon={Store}
                title="承租方自提"
                desc="承租方凭提货单号到商家仓库自提，登记提货仓库与提货单号。"
                onClick={() => setMode("买方自提")}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <DialogField label="发货单号" required>
                <DialogInput label="发货单号" value={no} onChange={setNo} />
              </DialogField>
              <DialogField label="发货日期" required>
                <input
                  type="date"
                  aria-label="发货日期"
                  value={shippedAt}
                  onChange={(e) => setShippedAt(e.target.value)}
                  className={cn(INPUT_CLS, "tabular-nums")}
                />
              </DialogField>
              <DialogField label={isPickup ? "提货仓库" : "物流公司 / 车辆"} required>
                <DialogInput
                  label={isPickup ? "提货仓库" : "物流公司 / 车辆"}
                  value={company}
                  onChange={setCompany}
                  placeholder={isPickup ? "如：上海青浦仓" : "如：德邦物流 或 自有车队"}
                />
              </DialogField>
              <DialogField label={isPickup ? "提货单号" : "物流单号 / 车牌"} required>
                <DialogInput
                  label={isPickup ? "提货单号" : "物流单号 / 车牌"}
                  value={logisticsNo}
                  onChange={setLogisticsNo}
                  placeholder={isPickup ? "请输入提货单号" : "如：沪A·D1286 或 运单号"}
                />
              </DialogField>
              <DialogField label="预计到场日期" required hint="承租方据此安排卸车与验收">
                <input
                  type="date"
                  aria-label="预计到场日期"
                  value={arriveAt}
                  onChange={(e) => setArriveAt(e.target.value)}
                  className={cn(INPUT_CLS, "tabular-nums")}
                />
              </DialogField>
              {!isPickup && (
                <DialogField label="运费类型" required>
                  <Select
                    label="运费类型"
                    placeholder="选择运费类型"
                    options={FREIGHT_TYPES}
                    value={freightType}
                    onChange={(v) => setFreightType(v as FreightType)}
                  />
                </DialogField>
              )}
              {freightHasAmount && (
                <DialogField label="本批运费">
                  <DialogInput
                    label="本批运费"
                    type="number"
                    value={freightAmount}
                    onChange={setFreightAmount}
                    placeholder="0.00"
                    prefix="¥"
                  />
                </DialogField>
              )}
              <DialogField label="发货联系人">
                <DialogInput
                  label="发货联系人"
                  value={contact}
                  onChange={setContact}
                  placeholder="请输入姓名"
                />
              </DialogField>
              <DialogField label="联系电话">
                <DialogInput
                  label="联系电话"
                  value={phone}
                  onChange={setPhone}
                  placeholder="请输入手机号"
                />
              </DialogField>
              <DialogField label={isPickup ? "承租方" : "使用地点"}>
                <ReadonlyField>
                  <span className="truncate">{isPickup ? o.buyer : o.address}</span>
                </ReadonlyField>
              </DialogField>
              <div className="sm:col-span-2">
                <DialogField label="备注">
                  <textarea
                    aria-label="备注"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={3}
                    placeholder="补充装车、到场时间、卸货要求等"
                    className={TEXTAREA_CLS}
                  />
                </DialogField>
              </div>
            </div>
          </Card>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card title="发货摘要">
            <InfoGrid
              cols={2}
              rows={[
                ["发货单号", <span key="no" className="font-mono">{no || "—"}</span>],
                ["发货方式", isPickup ? "承租方自提" : "物流配送"],
                [
                  "运费",
                  isPickup
                    ? "自提 · 无运费"
                    : freightHasAmount && freightAmount
                      ? `${freightType} · ¥ ${Number(freightAmount).toLocaleString("zh-CN")}`
                      : freightType,
                ],
                ["发货日期", shippedAt || "—"],
                ["预计到场", arriveAt || "—"],
                [isPickup ? "提货仓库" : "物流公司", company || "—"],
                [
                  isPickup ? "提货单号" : "物流单号",
                  <span key="ln" className="font-mono">{logisticsNo || "—"}</span>,
                ],
                ["批次", `第 ${seq} 批`],
                [
                  "本次出场",
                  qtyValid ? `${qty.toLocaleString()} ${o.goods.unit}` : "—",
                ],
                [
                  "累计出场",
                  `${(shipped + (qtyValid ? qty : 0)).toLocaleString()} / ${o.quantity.toLocaleString()} ${o.goods.unit}`,
                ],
                ["约定起租日", o.startDate],
              ]}
            />
            <div className="flex flex-col gap-1 border-t border-border pt-3">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-muted-foreground">全租期租金</span>
                <span className="text-lg font-semibold tabular-nums">{fmtMoney(rentAmount(o))}</span>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Button
                className={PRIMARY_BTN}
                disabled={!valid}
                onClick={() =>
                  onSubmit({
                    no: no.trim(),
                    seq,
                    mode,
                    freightType: isPickup ? "包邮" : freightType,
                    freightAmount:
                      freightHasAmount && Number(freightAmount) > 0 ? Number(freightAmount) : undefined,
                    company: company.trim(),
                    logisticsNo: logisticsNo.trim(),
                    shippedAt,
                    arriveAt,
                    contact: contact.trim(),
                    phone: phone.trim(),
                    quantity: qty,
                    note: note.trim(),
                  })
                }
              >
                {seq > 1 ? `确认发出第 ${seq} 批` : "确认发货"}
              </Button>
              <Button variant="outline" onClick={onBack}>
                取消
              </Button>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}

/* =====================================================================
 * 承租方：确认收货（按批次签收，支持多批分别签收）
 * ===================================================================== */

export type RentReceiveSubmit = {
  receiver: string;
  phone: string;
  receivedAt: string;
  intact: boolean;
  note: string;
  /** 收货现场照片 / 签收单附图，非必填 */
  attachments: Attachment[];
  /** 本次签收的批次及实收数量 */
  items: { no: string; quantity: number }[];
};

/** 老数据没有发货单时，用订单上的物流信息合成一张在途发货单 */
export function rentShipmentsOf(o: RentOrder): RentShipment[] {
  if (o.shipments?.length) return o.shipments;
  if (!o.shipCompany && !o.logistics) return [];
  const [logisticsNo = "—", contact, phone] = (o.logistics ?? "").split(" / ");
  return [
    {
      no: `FH${o.id.slice(2)}-01`,
      seq: 1,
      mode: "物流配送",
      company: o.shipCompany ?? "—",
      logisticsNo,
      shippedAt: o.updatedAt.slice(0, 10),
      arriveAt: o.startDate,
      contact: contact || undefined,
      phone: phone || undefined,
      quantity: o.quantity,
      state: "运输中",
      createdAt: o.updatedAt,
    },
  ];
}

export function RentReceivePage({
  order: o,
  onBack,
  onSubmit,
}: {
  order: RentOrder;
  onBack: () => void;
  onSubmit: (v: RentReceiveSubmit) => void;
}) {
  const unit = o.goods.unit;
  const all = rentShipmentsOf(o);
  const withAll: RentOrder = { ...o, shipments: all };
  const history = rentReceivedShipments(withAll);
  const pending = rentInTransitShipments(withAll);
  const receivedBefore = rentReceivedQty(withAll);
  const shipped = rentShippedQty(withAll);
  const remainingToShip = rentRemainingQty(withAll);

  const [selected, setSelected] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(pending.map((s) => [s.no, true])),
  );
  const [qty, setQty] = useState<Record<string, string>>(() =>
    Object.fromEntries(pending.map((s) => [s.no, String(s.quantity)])),
  );
  const lastReceipt = history[history.length - 1]?.receipt;
  const [receiver, setReceiver] = useState(lastReceipt?.receiver ?? "");
  const [phone, setPhone] = useState(lastReceipt?.phone ?? "");
  const [receivedAt, setReceivedAt] = useState(TODAY);
  const [intact, setIntact] = useState(true);
  const [note, setNote] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);

  const chosen = pending.filter((s) => selected[s.no]);
  const qtyOf = (no: string) => {
    const n = Number(qty[no]);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };
  const overflow = chosen.filter((s) => qtyOf(s.no) > s.quantity);
  const diffs = chosen.filter((s) => qtyOf(s.no) !== s.quantity);
  const thisReceived = chosen.reduce((sum, s) => sum + qtyOf(s.no), 0);
  const thisShipped = chosen.reduce((sum, s) => sum + s.quantity, 0);
  const needNote = !intact || diffs.length > 0;
  const valid =
    chosen.length > 0 &&
    receiver.trim().length > 0 &&
    receivedAt.length > 0 &&
    overflow.length === 0 &&
    chosen.every((s) => qtyOf(s.no) > 0) &&
    (!needNote || note.trim().length > 0);

  /** 本次签收后所有已出场批次均签收且全部出场 → 起租 */
  const completesAll =
    chosen.length === pending.length && remainingToShip === 0 && chosen.length > 0;
  const seqLabel = (s: RentShipment) => `第 ${s.seq} 批`;

  const multiPending = pending.length > 1;
  const cols = multiPending
    ? "grid-cols-[32px_minmax(0,1.6fr)_1fr_1fr_1fr_140px_1fr]"
    : "grid-cols-[minmax(0,1.6fr)_1fr_1fr_1fr_140px_1fr]";

  const renderShipment = (s: RentShipment) => {
        const pickup = s.mode === "买方自提";
        const r = s.receipt;
        const short = r ? s.quantity - r.quantity : 0;
        return (
          <div
            key={s.no}
            className="flex flex-col gap-3 rounded border border-border px-4 py-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">
                发货单（{seqLabel(s)}）
                <span className="ml-2 font-mono text-xs text-muted-foreground">{s.no}</span>
              </span>
              <Tag
                className={
                  s.state === "已签收"
                    ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                    : "bg-amber-50 text-amber-700 ring-amber-200"
                }
              >
                {s.state}
              </Tag>
            </div>
            <InfoGrid
              rows={[
                ["发货方式", pickup ? "承租方自提" : s.mode],
                ["运费类型", shipmentFreightLabel(s, o)],
                [pickup ? "提货仓库" : "物流公司 / 车辆", s.company],
                [
                  pickup ? "提货单号" : "物流单号",
                  <span key="ln" className="font-mono">
                    {s.logisticsNo}
                  </span>,
                ],
                ["发货日期", s.shippedAt],
                ["预计到场", s.arriveAt],
                [
                  "发货联系人",
                  s.contact ? `${s.contact}${s.phone ? ` · ${s.phone}` : ""}` : "—",
                ],
                [
                  "出场数量",
                  `${o.goods.name} ${s.quantity.toLocaleString()} ${unit}`,
                ],
              ]}
            />
            {s.note && <p className="text-xs text-muted-foreground">备注：{s.note}</p>}
            {r && (
              <div className="flex flex-col gap-3 rounded bg-muted/40 px-3 py-3">
                <span className="flex items-center gap-1.5 text-xs font-medium">
                  <PackageCheck className="size-3.5 text-emerald-700" aria-hidden />
                  签收记录
                </span>
                <InfoGrid
                  rows={[
                    ["收货人", `${r.receiver}${r.phone ? ` · ${r.phone}` : ""}`],
                    ["收货日期", r.receivedAt],
                    [
                      "实收数量",
                      <span key="q" className={cn("tabular-nums", short > 0 && "text-amber-700")}>
                        {r.quantity.toLocaleString()} {unit}
                        {short > 0 ? `（短少 ${short.toLocaleString()}）` : ""}
                      </span>,
                    ],
                    [
                      "验收结果",
                      r.intact ? (
                        <span key="ok" className="text-emerald-700">
                          货物完好
                        </span>
                      ) : (
                        <span key="warn" className="text-amber-700">
                          存在差异 / 破损
                        </span>
                      ),
                    ],
                    ...(r.note ? [["收货备注", r.note] as [string, string]] : []),
                    ...(r.attachments?.length
                      ? [
                          [
                            "收货附件",
                            <AttachmentGallery key="att" items={r.attachments} />,
                          ] as [string, React.ReactNode],
                        ]
                      : []),
                  ]}
                />
              </div>
            )}
          </div>
        );
  };

  return (
    <div className="flex flex-col gap-4">
      <RentPageBar
        title={history.length > 0 ? `确认收货（已签收 ${history.length} 批）` : "确认收货"}
        order={o}
        onBack={onBack}
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-4">
          <RentOrderInfoCard order={o} />

          {history.length > 0 && (
            <Card title={`已签收发货单（${history.length} 批）`}>
              {history.map(renderShipment)}
            </Card>
          )}

          <Card
            title={
              chosen.length > 0
                ? `待签收发货单与收货明细（本次签收 ${chosen.map(seqLabel).join("、")}）`
                : "待签收发货单与收货明细"
            }
          >
            {all.length === 0 && (
              <p className="rounded border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
                商家尚未发货
              </p>
            )}
            {pending.map(renderShipment)}
            <div className="overflow-hidden rounded border border-border">
              <div className={cn("grid bg-muted/50 px-4 py-2 text-xs text-muted-foreground", cols)}>
                {multiPending && <span className="sr-only">选择</span>}
                <span>批次 / 发货单</span>
                <span className="text-right">订购数量</span>
                <span className="text-right">已签收</span>
                <span className="text-right">本批出场</span>
                <span className="text-right">实收数量</span>
                <span className="text-right">差异</span>
              </div>
              {pending.length === 0 && (
                <p className="border-t border-border px-4 py-6 text-center text-sm text-muted-foreground">
                  当前没有在途批次，待商家发出下一批后再签收
                </p>
              )}
              {pending.map((s) => {
                const on = Boolean(selected[s.no]);
                const got = qtyOf(s.no);
                const diff = got - s.quantity;
                const over = got > s.quantity;
                return (
                  <div
                    key={s.no}
                    className={cn(
                      "grid items-center border-t border-border px-4 py-2.5 text-sm",
                      cols,
                      !on && "opacity-60",
                    )}
                  >
                    {multiPending && (
                      <input
                        type="checkbox"
                        aria-label={`签收${seqLabel(s)}`}
                        checked={on}
                        onChange={(e) => setSelected((m) => ({ ...m, [s.no]: e.target.checked }))}
                        className="size-3.5 accent-[#1890ff]"
                      />
                    )}
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate">
                        {seqLabel(s)} · {o.goods.name}
                      </span>
                      <span className="truncate font-mono text-xs text-muted-foreground">{s.no}</span>
                    </span>
                    <span className="text-right tabular-nums">
                      {o.quantity.toLocaleString()} {unit}
                    </span>
                    <span className="text-right tabular-nums text-muted-foreground">
                      {receivedBefore > 0 ? `${receivedBefore.toLocaleString()} ${unit}` : "—"}
                    </span>
                    <span className="text-right tabular-nums">
                      {s.quantity.toLocaleString()} {unit}
                    </span>
                    <span className="flex justify-end">
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        max={s.quantity}
                        step="any"
                        disabled={!on}
                        aria-label={`${seqLabel(s)} 实收数量`}
                        aria-invalid={over}
                        value={qty[s.no]}
                        onChange={(e) => setQty((m) => ({ ...m, [s.no]: e.target.value }))}
                        className={cn(
                          INPUT_CLS,
                          "w-28 text-right tabular-nums",
                          over && "border-red-400 focus-visible:ring-red-300",
                        )}
                      />
                    </span>
                    <span
                      className={cn(
                        "text-right tabular-nums",
                        diff === 0 ? "text-muted-foreground" : over ? "text-red-600" : "text-amber-700",
                      )}
                    >
                      {!on || diff === 0 ? "—" : `${diff > 0 ? "+" : ""}${diff.toLocaleString()}`}
                    </span>
                  </div>
                );
              })}
            </div>
            {overflow.length > 0 ? (
              <p role="alert" className="flex items-center gap-1.5 text-xs text-red-600">
                <AlertTriangle className="size-3.5" aria-hidden />
                实收数量不能超过本批出场数量
              </p>
            ) : pending.length > 0 && chosen.length === 0 ? (
              <p className="text-xs text-muted-foreground">请至少勾选一个已到场的批次</p>
            ) : pending.length > 0 ? (
              <p className="text-xs text-muted-foreground">
                {completesAll
                  ? "本次签收后租赁物全部到场，订单转为「租赁中」并开始计租"
                  : `本次签收 ${chosen.length} 批，其余批次到场后可再次确认收货；订单在全部签收后开始计租`}
              </p>
            ) : null}
          </Card>

          <Card title="收货信息">
            <div className="grid gap-4 sm:grid-cols-3">
              <DialogField label="收货人" required>
                <DialogInput
                  label="收货人"
                  value={receiver}
                  onChange={setReceiver}
                  placeholder="现场签收 / 清点人"
                />
              </DialogField>
              <DialogField label="联系电话">
                <DialogInput label="联系电话" value={phone} onChange={setPhone} placeholder="选填" />
              </DialogField>
              <DialogField label="收货日期" required>
                <input
                  type="date"
                  aria-label="收货日期"
                  value={receivedAt}
                  max={TODAY}
                  onChange={(e) => setReceivedAt(e.target.value)}
                  className={cn(INPUT_CLS, "tabular-nums")}
                />
              </DialogField>
            </div>
            <DialogField label="验收情况" required>
              <div role="radiogroup" aria-label="验收情况" className="flex flex-col gap-3 sm:flex-row">
                <ModeOption
                  active={intact}
                  icon={PackageCheck}
                  title="货物完好"
                  desc="数量与发货单一致，外观无变形、锈蚀或破损，验收通过。"
                  onClick={() => setIntact(true)}
                />
                <ModeOption
                  active={!intact}
                  icon={AlertTriangle}
                  tone="danger"
                  title="存在差异或破损"
                  desc="数量短少或构件损坏，请在备注中说明，便于商家补发与后续押金结算。"
                  onClick={() => setIntact(false)}
                />
              </div>
            </DialogField>
            <DialogField
              label="收货备注"
              required={needNote}
              hint={needNote ? "存在差异或破损时必须说明情况" : undefined}
            >
              <textarea
                aria-label="收货备注"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                placeholder={
                  needNote ? `请说明短少 / 破损情况，如：清点短少 20 ${unit}，3 ${unit}端头变形` : "选填"
                }
                className={TEXTAREA_CLS}
              />
            </DialogField>
            <DialogField label="收货附件" hint="非必填，可上传送货单签字页、卸车清点或破损现场照片">
              <AttachmentUpload value={attachments} onChange={setAttachments} label="上传附件" />
            </DialogField>
          </Card>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card title="收货摘要">
            <InfoGrid
              cols={2}
              rows={[
                ["本次签收", chosen.length ? chosen.map(seqLabel).join("、") : "—"],
                ["历史签收", history.length ? `${history.length} 批` : "—"],
                ["收货日期", receivedAt || "—"],
                ["收货人", receiver || "—"],
                ["本次实收", chosen.length ? `${thisReceived.toLocaleString()} ${unit}` : "—"],
                ["收货附件", attachments.length ? `${attachments.length} 张` : "无"],
                [
                  "累计实收",
                  `${(receivedBefore + thisReceived).toLocaleString()} / ${o.quantity.toLocaleString()} ${unit}`,
                ],
                [
                  "累计出场",
                  `${shipped.toLocaleString()} / ${o.quantity.toLocaleString()} ${unit}`,
                ],
                [
                  "验收结果",
                  intact && diffs.length === 0 ? (
                    <span key="ok" className="text-emerald-700">
                      完好 · 全部签收
                    </span>
                  ) : (
                    <span key="warn" className="text-amber-700">
                      {diffs.length > 0 ? "数量有差异" : "存在破损"}
                    </span>
                  ),
                ],
                ["约定起租日", o.startDate],
              ]}
            />
            <div className="flex flex-col gap-1 border-t border-border pt-3">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-muted-foreground">全租期租金</span>
                <span className="text-lg font-semibold tabular-nums">{fmtMoney(rentAmount(o))}</span>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-muted-foreground">在押押金</span>
                <span className="text-sm tabular-nums">{fmtMoney(depositTotal(o))}</span>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {completesAll
                ? "全部签收后订单转为「租赁中」并开始计租，租赁期间按对账单付款。"
                : "部分批次签收后订单状态不变，签收记录保留在发货历史中；全部批次到场签收后开始计租。"}
            </p>
            <div className="flex flex-col gap-2">
              <Button
                className={PRIMARY_BTN}
                disabled={!valid}
                onClick={() =>
                  onSubmit({
                    receiver: receiver.trim(),
                    phone: phone.trim(),
                    receivedAt,
                    intact,
                    note: note.trim(),
                    attachments,
                    items: chosen.map((s) => ({ no: s.no, quantity: qtyOf(s.no) })),
                  })
                }
              >
                <CheckCircle2 data-icon="inline-start" />
                {chosen.length > 0 && !completesAll
                  ? `签收${chosen.map(seqLabel).join("、")}`
                  : "确认收货"}
              </Button>
              <Button variant="outline" onClick={onBack}>
                取消
              </Button>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}

/* =====================================================================
 * 收款方：押金结算（订单完成后退还 / 扣除押金）
 * ===================================================================== */

export type RentDepositSettleSubmit = Omit<DepositSettlement, "at" | "by">;

const DEDUCT_REASONS = ["损耗 / 损坏赔偿", "丢失 / 短少赔偿", "逾期归还违约金", "清洗 / 维修费用", "其他"] as const;

export function RentDepositSettlePage({
  order: o,
  initialMode = "全额退还",
  onBack,
  onSubmit,
}: {
  order: RentOrder;
  initialMode?: DepositSettlement["kind"];
  onBack: () => void;
  onSubmit: (v: RentDepositSettleSubmit) => void;
}) {
  const total = depositTotal(o);
  const p = o.depositPayment;
  const [kind, setKind] = useState<DepositSettlement["kind"]>(initialMode);
  const [deductInput, setDeductInput] = useState(o.deduction ? String(o.deduction) : "");
  const [reasonType, setReasonType] = useState<(typeof DEDUCT_REASONS)[number]>(
    DEDUCT_REASONS[0],
  );
  const [reason, setReason] = useState(o.deductionNote ?? "");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [refundVia, setRefundVia] = useState(
    p?.method === "在线支付" ? "原路退回（在线支付账户）" : "对公转账至承租方收款账户",
  );

  const deducting = kind === "扣除后退还";
  const deduct = deducting ? Number(deductInput) : 0;
  const deductValid = !deducting || (Number.isFinite(deduct) && deduct > 0 && deduct <= total);
  const deductError = !deducting || !deductInput
    ? null
    : !Number.isFinite(deduct) || deduct <= 0
      ? "请输入大于 0 的扣除金额"
      : deduct > total
        ? `扣除金额不能超过在押押金 ${fmtMoney(total)}`
        : null;
  const refund = Math.max(0, total - (deductValid ? deduct : 0));
  const valid =
    deductValid &&
    (!deducting || (reason.trim().length >= 4 && attachments.length > 0)) &&
    refundVia.trim().length > 0;

  return (
    <div className="flex flex-col gap-4">
      <RentPageBar title="押金结算" order={o} onBack={onBack} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-4">
          <RentOrderInfoCard order={o} />

          <Card title="押金信息">
            <InfoGrid
              cols={2}
              rows={[
                ["在押押金", <span key="t" className="font-semibold">{fmtMoney(total)}</span>],
                [
                  "押金标准",
                  `${fmtMoney(o.deposit)} / ${o.goods.unit} × ${o.quantity.toLocaleString()} ${o.goods.unit}`,
                ],
                ["缴纳方", o.buyer],
                ["缴纳方式", p?.method ?? "—"],
                ["缴纳时间", p?.at ?? "—"],
                ["押金单号", <span key="no" className="font-mono">{p?.no ?? "—"}</span>],
                ["实际归还日", o.returnDate ?? "—"],
                ["验收说明", o.deductionNote ?? "无损耗记录"],
              ]}
            />
          </Card>

          <Card title="结算方式">
            <div role="radiogroup" aria-label="押金结算方式" className="flex flex-col gap-3 sm:flex-row">
              <ModeOption
                active={kind === "全额退还"}
                icon={Banknote}
                title="全额退还"
                desc="租赁物验收无损耗、无逾期，押金一次性全额退还承租方。"
                onClick={() => setKind("全额退还")}
              />
              <ModeOption
                active={kind === "扣除后退还"}
                icon={AlertTriangle}
                title="扣除后退还"
                desc="按损耗、丢失、逾期等情况从押金中扣除，需说明原因并上传佐证照片，余额退还。"
                onClick={() => setKind("扣除后退还")}
              />
            </div>

            {deducting && (
              <div className="flex flex-col gap-4 rounded-md border border-amber-200 bg-amber-50/40 p-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <DialogField label="扣除金额" required>
                    <div className="relative">
                      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">
                        ¥
                      </span>
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        max={total}
                        step="0.01"
                        aria-label="扣除金额"
                        aria-invalid={Boolean(deductError)}
                        value={deductInput}
                        onChange={(e) => setDeductInput(e.target.value)}
                        className={cn(
                          INPUT_CLS,
                          "pl-7 tabular-nums",
                          deductError && "border-red-400 focus-visible:ring-red-200",
                        )}
                      />
                    </div>
                    {deductError && (
                      <p role="alert" className="mt-1 text-xs text-red-600">
                        {deductError}
                      </p>
                    )}
                  </DialogField>
                  <DialogField label="扣除类型" required>
                    <select
                      aria-label="扣除类型"
                      value={reasonType}
                      onChange={(e) =>
                        setReasonType(e.target.value as (typeof DEDUCT_REASONS)[number])
                      }
                      className={INPUT_CLS}
                    >
                      {DEDUCT_REASONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </DialogField>
                  <div className="sm:col-span-2">
                    <DialogField
                      label="扣除原因说明"
                      required
                      hint="将原样展示给承租方，请写明损坏数量、依据的合同条款与计价方式"
                    >
                      <textarea
                        aria-label="扣除原因说明"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        rows={3}
                        placeholder="如：3 根 6m 标准节法兰变形无法复用，按合同第 9.2 条折价 ¥1,500/根 赔偿"
                        className={TEXTAREA_CLS}
                      />
                    </DialogField>
                  </div>
                  <div className="sm:col-span-2">
                    <DialogField
                      label="佐证附图"
                      required
                      hint="至少上传 1 张损坏 / 短少 / 清点现场照片"
                    >
                      <AttachmentUpload value={attachments} onChange={setAttachments} />
                    </DialogField>
                  </div>
                </div>
              </div>
            )}

            <DialogField label="退款方式" required hint="余额退还至承租方，与押金缴纳方式一致为宜">
              <DialogInput label="退款方式" value={refundVia} onChange={setRefundVia} />
            </DialogField>
          </Card>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card title="结算摘要">
            <InfoGrid
              cols={2}
              rows={[
                ["结算方式", kind],
                ["在押押金", fmtMoney(total)],
                [
                  "扣除金额",
                  deducting ? (
                    <span key="d" className={cn("tabular-nums", deductValid && deduct > 0 && "text-red-600")}>
                      {deductValid && deduct > 0 ? `- ${fmtMoney(deduct)}` : "—"}
                    </span>
                  ) : (
                    "—"
                  ),
                ],
                ["扣除类型", deducting ? reasonType : "—"],
                ["附图", deducting ? `${attachments.length} 张` : "—"],
                ["退款方式", refundVia || "—"],
              ]}
            />
            <div className="flex flex-col gap-1 border-t border-border pt-3">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-muted-foreground">实际退还</span>
                <span className="text-lg font-semibold tabular-nums">{fmtMoney(refund)}</span>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {deducting
                ? "确认后押金状态变为「已扣除」，扣除原因与附图对承租方可见；承租方如有异议可在订单详情中发起售后。"
                : "确认后押金状态变为「已退还」，并记录退款时间与方式。"}
            </p>
            <div className="flex flex-col gap-2">
              <Button
                className={PRIMARY_BTN}
                disabled={!valid}
                onClick={() =>
                  onSubmit({
                    kind,
                    deductAmount: deducting ? deduct : 0,
                    refundAmount: refund,
                    reason: deducting ? `${reasonType}：${reason.trim()}` : undefined,
                    attachments: deducting ? attachments : undefined,
                    refundVia: refundVia.trim(),
                  })
                }
              >
                {deducting ? `扣除 ${deductValid && deduct > 0 ? fmtMoney(deduct) : ""} 并退还余额` : `全额退还 ${fmtMoney(total)}`}
              </Button>
              <Button variant="outline" onClick={onBack}>
                取消
              </Button>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}

/* =====================================================================
 * 出租方：确认收回（租赁物回库）
 * ===================================================================== */

export type RentCollectSubmit = {
  returnDate: string;
  mode: "物流回运" | "承租方送回";
  warehouse: string;
  checker: string;
  receivedQty: number;
  note: string;
};

export function RentCollectPage({
  order: o,
  onBack,
  onSubmit,
}: {
  order: RentOrder;
  onBack: () => void;
  onSubmit: (v: RentCollectSubmit) => void;
}) {
  const [returnDate, setReturnDate] = useState(o.returnDate ?? TODAY);
  const [mode, setMode] = useState<RentCollectSubmit["mode"]>("物流回运");
  const [warehouse, setWarehouse] = useState("");
  const [checker, setChecker] = useState("");
  const [receivedQty, setReceivedQty] = useState(String(rentTotalQty(o)));
  const [note, setNote] = useState("");

  // 归还验收后：租金已结清则完结并退押金，否则出具尾款对账单
  const prepay = rentSettled(o);
  const qty = Math.max(0, Math.floor(Number(receivedQty) || 0));
  const shortage = Math.max(0, rentTotalQty(o) - qty);
  const settled: RentOrder = { ...o, returnDate };
  const days = rentDays(settled);
  const rent = rentAmount(settled);
  const deposit = depositTotal(o);
  const overdue = Math.max(0, daysBetween(o.dueDate, returnDate));
  const valid =
    returnDate.length > 0 &&
    returnDate >= o.startDate &&
    qty > 0;

  return (
    <div className="flex flex-col gap-4">
      <RentPageBar title="确认收回" order={o} onBack={onBack} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-4">
          <RentOrderInfoCard order={o} />

          <Card title="归还明细">
            <div className="overflow-hidden rounded border border-border">
              <div className="grid grid-cols-[minmax(0,2fr)_1fr_1fr_1fr] bg-muted/50 px-4 py-2 text-xs text-muted-foreground">
                <span>商品 / 规格</span>
                <span className="text-right">租赁数量</span>
                <span className="text-right">实收数量</span>
                <span className="text-right">起租 / 到期</span>
              </div>
              <div className="grid grid-cols-[minmax(0,2fr)_1fr_1fr_1fr] items-center px-4 py-3 text-sm">
                <span className="flex min-w-0 flex-col gap-0.5">
                  {rentOrderLines(o).map((l) => (
                    <span key={l.code} className="truncate" title={`${l.name} · ${l.spec}`}>
                      <span className="font-medium">{l.name}</span>
                      <span className="text-muted-foreground"> · {l.spec} × {l.quantity.toLocaleString()} {l.unit}</span>
                    </span>
                  ))}
                </span>
                <span className="text-right tabular-nums">
                  {rentTotalQty(o).toLocaleString()} {rentQtyUnit(o)}
                </span>
                <span className="flex justify-end">
                  <input
                    type="number"
                    min={0}
                    max={rentTotalQty(o)}
                    step={1}
                    aria-label="实收数量"
                    value={receivedQty}
                    onChange={(e) => setReceivedQty(e.target.value)}
                    className={cn(INPUT_CLS, "w-28 text-right tabular-nums")}
                  />
                </span>
                <span className="flex flex-col items-end text-xs tabular-nums">
                  <span>{o.startDate}</span>
                  <span className="text-muted-foreground">{o.dueDate}</span>
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-border bg-muted/30 px-4 py-2 text-xs text-muted-foreground">
                <span>
                  计租至收回日 {returnDate || "—"}，共 {days} 天
                  {overdue > 0 && (
                    <span className="ml-2 text-amber-700">（逾期 {overdue} 天）</span>
                  )}
                </span>
                <span>
                  应收租金{" "}
                  <span className="text-sm font-semibold text-foreground">{fmtMoney(rent)}</span>
                </span>
              </div>
            </div>
            {shortage > 0 && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800"
              >
                <AlertTriangle className="size-4 shrink-0" aria-hidden />
                实收数量少于租赁数量 {shortage.toLocaleString()} {o.goods.unit}
                ，请在备注中说明缺失情况，后续与承租方另行结算
              </div>
            )}
          </Card>

          <Card title="收回确认">
            <p className="text-xs leading-5 text-muted-foreground">
              确认收回后订单直接转为「已完成」，回库、清点等仓储作业在出租方内部系统登记，不再作为订单节点。
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <DialogField label="收回日期" required hint="作为计租截止日">
                <input
                  type="date"
                  aria-label="收回日期"
                  min={o.startDate}
                  value={returnDate}
                  onChange={(e) => setReturnDate(e.target.value)}
                  className={cn(INPUT_CLS, "tabular-nums")}
                />
              </DialogField>
              <DialogField label="使用地点">
                <ReadonlyField>
                  <span className="truncate">{o.address}</span>
                </ReadonlyField>
              </DialogField>
              <div className="sm:col-span-2">
                <DialogField label="备注">
                  <textarea
                    aria-label="备注"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={3}
                    placeholder="补充清点情况、缺失或损坏说明等"
                    className={TEXTAREA_CLS}
                  />
                </DialogField>
              </div>
            </div>
          </Card>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card title="结算摘要">
            <InfoGrid
              cols={2}
              rows={[
                ["收回日期", returnDate || "—"],
                ["计租天数", `${days} 天`],
                ["实收数量", `${qty.toLocaleString()} ${o.goods.unit}`],
                ["应收租金", fmtMoney(rent)],
                ["在押押金", fmtMoney(deposit)],
              ]}
            />
            <div className="flex flex-col gap-1 border-t border-border pt-3">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-muted-foreground">
                  {prepay ? "应退押金" : "待对账租金"}
                </span>
                <span className="text-lg font-semibold tabular-nums">
                  {fmtMoney(prepay ? deposit : rent)}
                </span>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {prepay
                ? "租金已结清，确认后订单完结，可在订单操作中退还 / 扣除押金。"
                : "确认后订单仍为「执行中」，请按实际计租天数向承租方出具尾款对账单，尾款结清后订单完结。"}
            </p>
            <div className="flex flex-col gap-2">
              <Button
                className={PRIMARY_BTN}
                disabled={!valid}
                onClick={() =>
                  onSubmit({
                    returnDate,
                    mode,
                    warehouse: warehouse.trim(),
                    checker: checker.trim(),
                    receivedQty: qty,
                    note: note.trim(),
                  })
                }
              >
                确认收回
              </Button>
              <Button variant="outline" onClick={onBack}>
                取消
              </Button>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}

/* =====================================================================
 * 承租方：申请归还
 * ===================================================================== */

export type RentReturnSubmit = {
  mode: "出租方上门回收" | "自行送回";
  date: string;
  contact: string;
  phone: string;
  note: string;
};

export function RentReturnPage({
  order: o,
  onBack,
  onSubmit,
}: {
  order: RentOrder;
  onBack: () => void;
  onSubmit: (v: RentReturnSubmit) => void;
}) {
  const [mode, setMode] = useState<RentReturnSubmit["mode"]>("出租方上门回收");
  const [date, setDate] = useState(TODAY >= o.startDate ? TODAY : o.startDate);
  const [contact, setContact] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");

  const prepay = rentSettled(o);
  const pickup = mode === "出租方上门回收";
  const planned: RentOrder = { ...o, returnDate: date };
  const days = rentDays(planned);
  const rent = rentAmount(planned);
  const deposit = depositTotal(o);
  const early = date < o.dueDate ? daysBetween(date, o.dueDate) : 0;
  const overdue = date > o.dueDate ? daysBetween(o.dueDate, date) : 0;
  const valid =
    date.length > 0 && date >= o.startDate && contact.trim().length > 0 && phone.trim().length > 0;

  return (
    <div className="flex flex-col gap-4">
      <RentPageBar title="申请归还" order={o} onBack={onBack} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-4">
          <RentOrderInfoCard order={o} />

          <Card title="归还明细">
            <div className="overflow-hidden rounded border border-border">
              <div className="grid grid-cols-[minmax(0,2fr)_1fr_1fr_1fr] bg-muted/50 px-4 py-2 text-xs text-muted-foreground">
                <span>商品 / 规格</span>
                <span className="text-right">租赁数量</span>
                <span className="text-right">本次归还</span>
                <span className="text-right">起租 / 到期</span>
              </div>
              <div className="grid grid-cols-[minmax(0,2fr)_1fr_1fr_1fr] items-center px-4 py-3 text-sm">
                <span className="flex min-w-0 flex-col gap-0.5">
                  {rentOrderLines(o).map((l) => (
                    <span key={l.code} className="truncate" title={`${l.name} · ${l.spec}`}>
                      <span className="font-medium">{l.name}</span>
                      <span className="text-muted-foreground"> · {l.spec} × {l.quantity.toLocaleString()} {l.unit}</span>
                    </span>
                  ))}
                </span>
                <span className="text-right tabular-nums">
                  {rentTotalQty(o).toLocaleString()} {rentQtyUnit(o)}
                </span>
                <span className="text-right tabular-nums">
                  {rentTotalQty(o).toLocaleString()} {rentQtyUnit(o)}
                </span>
                <span className="flex flex-col items-end text-xs tabular-nums">
                  <span>{o.startDate}</span>
                  <span className="text-muted-foreground">{o.dueDate}</span>
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-border bg-muted/30 px-4 py-2 text-xs text-muted-foreground">
                <span>整单归还，以出租方实际清点收回日为计租截止日</span>
                <span>
                  预计租金{" "}
                  <span className="text-sm font-semibold text-foreground">{fmtMoney(rent)}</span>
                </span>
              </div>
            </div>
            {early > 0 && (
              <div className="flex items-center gap-2 rounded-md border border-border bg-muted/40 px-4 py-2.5 text-xs text-muted-foreground">
                <Info className="size-4 shrink-0" aria-hidden />
                较约定到期日 {o.dueDate} 提前 {early} 天归还，租金按实际天数结算
              </div>
            )}
            {overdue > 0 && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800"
              >
                <AlertTriangle className="size-4 shrink-0" aria-hidden />
                预计归还日已超过约定到期日 {o.dueDate}，逾期 {overdue} 天将按日租金继续计费
              </div>
            )}
          </Card>

          <Card title="归还信息">
            <p className="text-xs leading-5 text-muted-foreground">
              提交后出租方据此到使用地点回收；出租方确认收回后订单即完成，押金随后退还。
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <DialogField
                label={pickup ? "预计可装车日期" : "预计送达日期"}
                required
                hint="出租方据此安排车辆或仓库接收"
              >
                <input
                  type="date"
                  aria-label={pickup ? "预计可装车日期" : "预计送达日期"}
                  min={o.startDate}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className={cn(INPUT_CLS, "tabular-nums")}
                />
              </DialogField>
              <DialogField label={pickup ? "装车地点" : "承租方"}>
                <ReadonlyField>
                  <span className="truncate">{pickup ? o.address : o.buyer}</span>
                </ReadonlyField>
              </DialogField>
              <DialogField label="现场联系人" required>
                <DialogInput
                  label="现场联系人"
                  value={contact}
                  onChange={setContact}
                  placeholder="请输入姓名"
                />
              </DialogField>
              <DialogField label="联系电话" required>
                <DialogInput
                  label="联系电话"
                  value={phone}
                  onChange={setPhone}
                  placeholder="请输入手机号"
                />
              </DialogField>
              <div className="sm:col-span-2">
                <DialogField label="归还说明">
                  <textarea
                    aria-label="归还说明"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={3}
                    placeholder="补充码放位置、装车时段、损耗情况等"
                    className={TEXTAREA_CLS}
                  />
                </DialogField>
              </div>
            </div>
          </Card>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card title="归还摘要">
            <InfoGrid
              cols={2}
              rows={[
                [pickup ? "可装车日期" : "送达日期", date || "—"],
                ["归还数量", `${rentTotalQty(o).toLocaleString()} ${o.goods.unit}`],
                ["预计租期", `${days} 天`],
                ["预计租金", fmtMoney(rent)],
                ["在押押金", fmtMoney(deposit)],
              ]}
            />
            <div className="flex flex-col gap-1 border-t border-border pt-3">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-muted-foreground">
                  {prepay ? "预计退还押金" : "预计应付租金"}
                </span>
                <span className="text-lg font-semibold tabular-nums">
                  {fmtMoney(prepay ? deposit : rent)}
                </span>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {prepay
                ? "提交后订单进入「归还中」，租金已结清，出租方清点收回后退还押金。"
                : "提交后订单进入「归还中」，出租方清点收回后按实际天数出具尾款对账单。"}
            </p>
            <div className="flex flex-col gap-2">
              <Button
                className={PRIMARY_BTN}
                disabled={!valid}
                onClick={() =>
                  onSubmit({
                    mode,
                    date,
                    contact: contact.trim(),
                    phone: phone.trim(),
                    note: note.trim(),
                  })
                }
              >
                提交归还申请
              </Button>
              <Button variant="outline" onClick={onBack}>
                取消
              </Button>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}

/** 供列表 / 详情复用：对账单状态标签 */
export function RentStatementTag({ state }: { state: StatementState }) {
  return <Tag className={STATEMENT_TAG[state]}>{state}</Tag>;
}
