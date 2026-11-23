"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  CreditCard,
  FileSignature,
  Landmark,
  PackageCheck,
  Eye,
  FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  DialogField,
  DialogInput,
  Modal,
  PRIMARY_BTN,
  Tag,
} from "@/components/goods-list";
import {
  Card,
  INPUT_CLS,
  InfoGrid,
  ModeOption,
  OrderInfoCard,
  OrderLinesCard,
  PageBar,
  ReadonlyField,
  TEXTAREA_CLS,
} from "@/components/sale-page-shared";
import {
  AttachmentGallery,
  AttachmentUpload,
  VoucherUpload,
} from "@/components/payment-voucher";
import {
  TODAY,
  fmtMoney,
  inTransitQty,
  inTransitShipments,
  orderLines,
  receivedQty,
  receivedShipments,
  saleAmount,
  buyerPaidAmount,
  buyerDueAmount,
  type Attachment,
  type PayMethod,
  type PaymentVoucher,
  type SaleOrder,
  type Shipment,
  type ShipmentLine,
  type Statement,
  shipmentFreightLabel,
} from "@/lib/orders-data";

/* ---------- 通用 ---------- */

function Th({
  children,
  align = "left",
}: {
  children: React.ReactNode;
  align?: "left" | "right";
}) {
  return (
    <span className={cn(align === "right" && "text-right")}>{children}</span>
  );
}

function Money({ n }: { n: number }) {
  return <span className="tabular-nums">{fmtMoney(n)}</span>;
}

function sellerName(o: SaleOrder) {
  return o.provider ?? o.seller;
}

/** 结算期限：相对演示当天标注剩余 / 逾期天数 */
function fmtSettleDue(due?: string) {
  if (!due) return "—";
  const days = Math.round(
    (new Date(due).getTime() - new Date(TODAY).getTime()) / 86_400_000,
  );
  if (days < 0) return `${due}（已逾期 ${-days} 天）`;
  if (days === 0) return `${due}（今日到期）`;
  return `${due}（剩余 ${days} 天）`;
}

/* =====================================================================
 * 确认合同
 * ===================================================================== */

export type ContractConfirmSubmit = {
  /** 线上电子签：签署人；线下确认时为空 */
  signer: string;
  /** 线上电子签：联系电话；线下确认时为空 */
  phone: string;
  note: string;
};

/** 从商家登记线下合同的时间线备注中解析自定义合同编号与扫描件 */
function parseOfflineContract(note?: string) {
  const parts = (note ?? "").split(" · ").map((s) => s.trim());
  const customNo = parts
    .find((p) => p.startsWith("自定义编号"))
    ?.replace("自定义编号", "")
    .trim();
  const file = parts.find((p) => /\.(pdf|jpe?g|png)$/i.test(p));
  return { customNo, file };
}

export function SaleContractConfirmPage({
  order: o,
  onBack,
  onSubmit,
}: {
  order: SaleOrder;
  onBack: () => void;
  onSubmit: (v: ContractConfirmSubmit) => void;
}) {
  const lines = orderLines(o);
  const offline = o.contractSign === "线下";
  const [agreed, setAgreed] = useState(false);
  const initiated = [...o.timeline]
    .reverse()
    .find((t) => t.label.includes("合同"));
  const sellerContract = parseOfflineContract(initiated?.note);
  const valid = agreed;

  return (
    <div className="flex flex-col gap-4">
      <PageBar title="确认合同" order={o} onBack={onBack} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-4">
          <OrderInfoCard order={o} amountLabel="合同金额" showLines />

          <Card
            title="合同信息"
            extra={
              <Tag className="bg-amber-50 text-amber-700 ring-amber-200">
                {o.contractState ?? "待签署"}
              </Tag>
            }
          >
            <p className="text-xs leading-5 text-muted-foreground">
              {offline ? "线下 · 纸质合同盖章" : "线上 · 电子签章"} · 模板「建筑材料买卖合同（标准版）」按订单履约方式自动匹配，发起方 {sellerName(o)}（乙方），
              {offline ? "确认方" : "签署方"} {o.buyer}（甲方），{offline ? "登记" : "发起"}时间 {initiated?.at ?? o.updatedAt}
              {offline && sellerContract.customNo ? `，纸质合同编号 ${sellerContract.customNo}` : ""}
              。合同金额、标的、税率均取自订单，请重点核对下方条款。
            </p>
            {offline && (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3 rounded border border-border bg-muted/30 px-4 py-3">
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded bg-[#1890ff]/10 text-[#1890ff]">
                      <FileText className="size-4" />
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-sm font-medium">
                        {sellerContract.file ?? `${o.contractNo}-盖章扫描件.pdf`}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        商家上传的双方盖章纸质合同扫描件
                      </span>
                    </span>
                  </span>
                  <Button variant="outline" size="sm" type="button">
                    <Eye data-icon="inline-start" />
                    查看
                  </Button>
                </div>
                <p className="rounded border border-amber-200 bg-amber-50/60 px-4 py-2.5 text-xs leading-relaxed text-amber-800">
                  该合同已由双方线下签署并盖章，无需再次签署。请核对扫描件与纸质合同一致后点击「确认合同」。
                </p>
              </div>
            )}
            <label className="flex cursor-pointer items-start gap-2 border-t border-border pt-3 text-sm">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 size-4 accent-[#1890ff]"
              />
              <span>
                {offline
                  ? "我已核对商家上传的合同扫描件，与双方线下签订的纸质合同一致，确认该合同"
                  : "我已阅读并同意合同全部条款，确认以电子签章方式签署本合同"}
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
                ["签署方式", offline ? "线下盖章" : "线上电子签"],
                ...(offline
                  ? ([
                      ["自定义合同编号", sellerContract.customNo ?? "—"],
                      ["确认日期", TODAY],
                    ] as [string, React.ReactNode][])
                  : ([["签署日期", TODAY]] as [string, React.ReactNode][])),
              ]}
            />
            <div className="flex items-baseline justify-between border-t border-border pt-3">
              <span className="text-xs text-muted-foreground">合同金额</span>
              <span className="text-lg font-semibold tabular-nums">
                {fmtMoney(saleAmount(o))}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {offline
                ? "确认后合同状态变为「已签署」，商家上传的扫描件在订单详情中归档。"
                : "确认后合同即时生效，状态变为「已签署」，可在订单详情中查看合同。"}
            </p>
            <div className="flex flex-col gap-2">
              <Button
                className={PRIMARY_BTN}
                disabled={!valid}
                onClick={() =>
                  onSubmit({ signer: "", phone: "", note: "" })
                }
              >
                <FileSignature data-icon="inline-start" />
                {offline ? "确认合同" : "确认签署"}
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
 * 确认收货
 * ===================================================================== */

export type ReceiveSubmit = {
  receiver: string;
  phone: string;
  receivedAt: string;
  lines: ShipmentLine[];
  intact: boolean;
  note: string;
  /** 收货现场照片 / 签收单附图，非必填 */
  attachments: Attachment[];
};

/** 老数据没有发货单时，用订单上的物流信息合成一张 */
export function shipmentsOf(o: SaleOrder): Shipment[] {
  if (o.shipments?.length) return o.shipments;
  const no = o.logistics ?? o.pickupNo;
  if (!no) return [];
  return [
    {
      no: `FH${o.id.slice(2)}`,
      seq: 1,
      mode: o.pickupNo ? "买方自提" : "物流配送",
      company: o.shipCompany ?? "—",
      logisticsNo: no,
      shippedAt: o.updatedAt.slice(0, 10),
      lines: orderLines(o).map((l) => ({ code: l.code, quantity: l.quantity })),
      state: "运输中",
      createdAt: o.updatedAt,
    },
  ];
}

export function SaleReceivePage({
  order: o,
  onBack,
  onSubmit,
}: {
  order: SaleOrder;
  onBack: () => void;
  onSubmit: (v: ReceiveSubmit) => void;
}) {
  const allLines = orderLines(o);
  const shipments = shipmentsOf(o);
  const withAll: SaleOrder = { ...o, shipments };
  const history = receivedShipments(withAll);
  const pending = inTransitShipments(withAll);
  /** 本次待签收：在途发货单合计 */
  const shippedOf = (code: string) => inTransitQty(withAll, code);
  const receivedBefore = (code: string) => receivedQty(withAll, code);
  /** 只列出本次在途发货单涉及的商品 */
  const lines = allLines.filter((l) => shippedOf(l.code) > 0);

  const lastReceipt = history[history.length - 1]?.receipt;
  const [receiver, setReceiver] = useState(lastReceipt?.receiver ?? "");
  const [phone, setPhone] = useState(lastReceipt?.phone ?? "");
  const [receivedAt, setReceivedAt] = useState(TODAY);
  const [intact, setIntact] = useState(true);
  const [note, setNote] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [qty, setQty] = useState<Record<string, string>>(() =>
    Object.fromEntries(lines.map((l) => [l.code, String(shippedOf(l.code))])),
  );
  const qtyOf = (code: string) => {
    const n = Number(qty[code]);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
  };
  const diffs = lines.filter((l) => qtyOf(l.code) !== shippedOf(l.code));
  const overflow = lines.filter((l) => qtyOf(l.code) > shippedOf(l.code));
  const allSigned = diffs.length === 0;
  const totalReceived = lines.reduce((s, l) => s + qtyOf(l.code), 0);
  const needNote = !intact || diffs.length > 0;
  const valid =
    pending.length > 0 &&
    receiver.trim().length > 0 &&
    receivedAt.length > 0 &&
    overflow.length === 0 &&
    (!needNote || note.trim().length > 0);

  const cols = "grid-cols-[minmax(0,1.6fr)_0.8fr_0.8fr_0.8fr_140px_0.8fr]";
  const nameOf = (code: string) => allLines.find((x) => x.code === code);
  const fmtLines = (ls: ShipmentLine[]) =>
    ls
      .map((l) => {
        const g = nameOf(l.code);
        return `${g?.name ?? l.code} ${l.quantity.toLocaleString()} ${g?.unit ?? ""}`;
      })
      .join("；");

  const renderShipment = (s: Shipment) => {
        const pickup = s.mode === "买方自提";
        const r = s.receipt;
        return (
          <div
            key={s.no}
            className="flex flex-col gap-3 rounded border border-border px-4 py-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">
                发货单（第 {s.seq} 批）
                <span className="ml-2 font-mono text-xs text-muted-foreground">
                  {s.no}
                </span>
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
                ["发货方式", s.mode],
                ["运费类型", shipmentFreightLabel(s, o)],
                [pickup ? "提货仓库" : "物流公司 / 车辆", s.company],
                [
                  pickup ? "提货单号" : "物流单号",
                  <span key="ln" className="font-mono">
                    {s.logisticsNo}
                  </span>,
                ],
                ["发货日期", s.shippedAt],
                [
                  "发货联系人",
                  s.contact
                    ? `${s.contact}${s.phone ? ` · ${s.phone}` : ""}`
                    : "—",
                ],
                ["发货商品", fmtLines(s.lines)],
              ]}
            />
            {s.note && (
              <p className="text-xs text-muted-foreground">
                备注：{s.note}
              </p>
            )}
            {r && (
              <div className="flex flex-col gap-3 rounded bg-muted/40 px-3 py-3">
                <span className="flex items-center gap-1.5 text-xs font-medium">
                  <PackageCheck className="size-3.5 text-emerald-700" aria-hidden />
                  签收记录
                </span>
                <InfoGrid
                  rows={[
                    [
                      "收货人",
                      `${r.receiver}${r.phone ? ` · ${r.phone}` : ""}`,
                    ],
                    ["收货日期", r.receivedAt],
                    ["实收商品", fmtLines(r.lines)],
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
      <PageBar
        title={history.length > 0 ? `确认收货（已签收 ${history.length} 批）` : "确认收货"}
        order={o}
        onBack={onBack}
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-4">
          <OrderInfoCard order={o} />

          {history.length > 0 && (
            <Card title={`已签收发货单（${history.length} 批）`}>
              {history.map(renderShipment)}
            </Card>
          )}

          <Card
            title={
              pending.length > 0
                ? `待签收发货单与收货明细（本次签收 ${pending.map((s) => `第 ${s.seq} 批`).join("、")}）`
                : "收货明细"
            }
          >
            {pending.map(renderShipment)}
            <div className="overflow-hidden rounded border border-border">
              <div
                className={cn(
                  "grid bg-muted/50 px-4 py-2 text-xs text-muted-foreground",
                  cols,
                )}
              >
                <Th>商品 / 规格</Th>
                <Th align="right">订购数量</Th>
                <Th align="right">已签收</Th>
                <Th align="right">本次发货</Th>
                <Th align="right">实收数量</Th>
                <Th align="right">差异</Th>
              </div>
              {lines.length === 0 && (
                <p className="border-t border-border px-4 py-6 text-center text-sm text-muted-foreground">
                  当前没有在途发货单，待卖方发出下一批后再签收
                </p>
              )}
              {lines.map((l) => {
                const shipped = shippedOf(l.code);
                const before = receivedBefore(l.code);
                const got = qtyOf(l.code);
                const diff = got - shipped;
                const over = got > shipped;
                return (
                  <div
                    key={l.code}
                    className={cn(
                      "grid items-center border-t border-border px-4 py-2.5 text-sm",
                      cols,
                    )}
                  >
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-medium" title={l.name}>
                        {l.name}
                      </span>
                      <span className="truncate text-xs text-muted-foreground" title={l.spec}>
                        {l.spec}
                      </span>
                    </span>
                    <span className="text-right tabular-nums">
                      {l.quantity.toLocaleString()} {l.unit}
                    </span>
                    <span className="text-right tabular-nums text-muted-foreground">
                      {before > 0 ? before.toLocaleString() : "—"}
                    </span>
                    <span className="text-right tabular-nums">{shipped.toLocaleString()}</span>
                    <span className="flex justify-end">
                      <input
                        type="number"
                        min={0}
                        max={shipped}
                        aria-label={`${l.name} 实收数量`}
                        value={qty[l.code]}
                        onChange={(e) =>
                          setQty((q) => ({ ...q, [l.code]: e.target.value }))
                        }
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
                        diff === 0
                          ? "text-muted-foreground"
                          : over
                            ? "text-red-600"
                            : "text-amber-700",
                      )}
                    >
                      {diff === 0 ? "—" : `${diff > 0 ? "+" : ""}${diff.toLocaleString()}`}
                    </span>
                  </div>
                );
              })}
            </div>
            {overflow.length > 0 && (
              <p className="flex items-center gap-1.5 text-xs text-red-600">
                <AlertTriangle className="size-3.5" />
                实收数量不能超过本次发货数量
              </p>
            )}
          </Card>

          <Card title="收货信息">
            <div className="grid gap-4 sm:grid-cols-3">
              <DialogField label="收货人" required>
                <DialogInput
                  label="收货人"
                  value={receiver}
                  onChange={setReceiver}
                  placeholder="现场签收人"
                />
              </DialogField>
              <DialogField label="联系电话">
                <DialogInput
                  label="联系电话"
                  value={phone}
                  onChange={setPhone}
                  placeholder="选填"
                />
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
              <div
                role="radiogroup"
                aria-label="验收情况"
                className="flex flex-col gap-3 sm:flex-row"
              >
                <ModeOption
                  active={intact}
                  icon={PackageCheck}
                  title="货物完好"
                  desc="数量与发货单一致，外观无破损，验收通过。"
                  onClick={() => setIntact(true)}
                />
                <ModeOption
                  active={!intact}
                  icon={AlertTriangle}
                  tone="danger"
                  title="存在差异或破损"
                  desc="数量短缺或外观破损，请在备注中说明，便于后续对账与售后。"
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
                placeholder={
                  needNote
                    ? "请说明短缺 / 破损情况，如：3 块平模边角变形"
                    : "选填"
                }
                className={TEXTAREA_CLS}
              />
            </DialogField>
            <DialogField label="收货附件" hint="非必填，可上传送货单签字页、卸车清点或破损现场照片">
              <AttachmentUpload
                value={attachments}
                onChange={setAttachments}
                label="上传附件"
              />
            </DialogField>
          </Card>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card title="收货摘要">
            <InfoGrid
              cols={2}
              rows={[
                [
                  "本次签收",
                  pending.length ? pending.map((s) => `第 ${s.seq} 批`).join("、") : "—",
                ],
                ["历史签收", history.length ? `${history.length} 批` : "—"],
                ["收货日期", receivedAt || "—"],
                ["收货人", receiver || "—"],
                [
                  "实收数量",
                  `${lines.length} 项 · ${totalReceived.toLocaleString()}`,
                ],
                ["收货附件", attachments.length ? `${attachments.length} 张` : "无"],
                [
                  "验收结果",
                  intact && allSigned ? (
                    <span key="ok" className="text-emerald-700">
                      完好 · 全部签收
                    </span>
                  ) : (
                    <span key="warn" className="text-amber-700">
                      {diffs.length > 0 ? "数量有差异" : "存在破损"}
                    </span>
                  ),
                ],
              ]}
            />
            <p className="border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">
              {buyerPaidAmount(o) + 0.005 >= buyerDueAmount(o)
                ? "货款已付清，全部签收后订单完成。"
                : "货款并行：确认收货不影响付款进度，款项可按对账单或直接支付，货到齐且款结清后订单完成。"}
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
                    lines: lines.map((l) => ({
                      code: l.code,
                      quantity: qtyOf(l.code),
                    })),
                    intact,
                    note: note.trim(),
                    attachments,
                  })
                }
              >
                <CheckCircle2 data-icon="inline-start" />
                确认收货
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
 * 确认对账
 * ===================================================================== */

export type StatementReply =
  | { result: "confirm"; note: string }
  | { result: "dispute"; reason: string };

function StatementLinesTable({
  o,
  statement,
}: {
  o: SaleOrder;
  statement?: Statement;
}) {
  const lines = orderLines(o);
  const rows = statement?.lines?.length
    ? statement.lines.map((sl) => {
        const g = lines.find((l) => l.code === sl.code);
        return {
          code: sl.code,
          name: g?.name ?? sl.code,
          spec: g?.spec ?? "—",
          unit: g?.unit ?? "",
          unitPrice: g?.unitPrice ?? 0,
          quantity: sl.quantity,
        };
      })
    : lines.map((l) => ({ ...l }));
  const goods = rows.reduce((s, r) => s + r.unitPrice * r.quantity, 0);
  const amount = statement?.amount ?? o.statementAmount ?? saleAmount(o);
  const other = Math.max(0, amount - goods);
  const cols = "grid-cols-[minmax(0,1.6fr)_1fr_1fr_1fr]";
  return (
    <div className="overflow-hidden rounded border border-border">
      <div
        className={cn(
          "grid bg-muted/50 px-4 py-2 text-xs text-muted-foreground",
          cols,
        )}
      >
        <Th>商品 / 规格</Th>
        <Th align="right">单价</Th>
        <Th align="right">本期对账数量</Th>
        <Th align="right">金额</Th>
      </div>
      {rows.map((r) => (
        <div
          key={r.code}
          className={cn(
            "grid items-center border-t border-border px-4 py-2.5 text-sm",
            cols,
          )}
        >
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-medium" title={r.name}>
              {r.name}
            </span>
            <span className="truncate text-xs text-muted-foreground" title={r.spec}>
              {r.spec}
            </span>
          </span>
          <span className="text-right tabular-nums">
            ¥ {r.unitPrice.toLocaleString("zh-CN")}/{r.unit}
          </span>
          <span className="text-right tabular-nums">
            {r.quantity.toLocaleString()} {r.unit}
          </span>
          <span className="text-right tabular-nums">
            {fmtMoney(r.unitPrice * r.quantity)}
          </span>
        </div>
      ))}
      <div className="flex flex-col gap-1 border-t border-border bg-muted/30 px-4 py-2.5 text-xs">
        <div className="flex justify-between text-muted-foreground">
          <span>货款小计</span>
          <Money n={goods} />
        </div>
        {other > 0 && (
          <div className="flex justify-between text-muted-foreground">
            <span>其他调整（运费不纳入对账）</span>
            <Money n={other} />
          </div>
        )}
        <div className="flex justify-between pt-1 text-sm font-medium">
          <span>本期对账金额</span>
          <Money n={amount} />
        </div>
      </div>
    </div>
  );
}

export function SaleStatementConfirmPage({
  order: o,
  onBack,
  onSubmit,
}: {
  order: SaleOrder;
  onBack: () => void;
  onSubmit: (v: StatementReply) => void;
}) {
  const statement = o.statements?.[o.statements.length - 1];
  const amount = statement?.amount ?? o.statementAmount ?? saleAmount(o);
  const [result, setResult] = useState<"confirm" | "dispute">("confirm");
  const [text, setText] = useState("");
  const dispute = result === "dispute";
  const valid = !dispute || text.trim().length > 0;

  return (
    <div className="flex flex-col gap-4">
      <PageBar title="确认对账" order={o} onBack={onBack} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-4">
          <OrderInfoCard order={o} />

          <Card
            title={statement ? `对账单（第 ${statement.seq} 期）` : "对账信息"}
            extra={
              statement ? (
                <Tag className="bg-amber-50 text-amber-700 ring-amber-200">
                  {statement.state}
                </Tag>
              ) : undefined
            }
          >
            {statement ? (
              <InfoGrid
                rows={[
                  [
                    "对账单号",
                    <span key="no" className="font-mono">
                      {statement.no}
                    </span>,
                  ],
                  ["对账方式", statement.cycle ?? "一次性"],
                  ["对账周期", statement.period ?? "全部数量"],
                  ["发送方", sellerName(o)],
                  ["发送时间", statement.createdAt],
                  ["结算期限", fmtSettleDue(statement.settleDue)],
                  [
                    "对账联系人",
                    statement.contact
                      ? `${statement.contact}${statement.phone ? ` · ${statement.phone}` : ""}`
                      : "—",
                  ],
                  ["附件", statement.attachment ?? "—"],
                  ["对账说明", statement.note ?? "—"],
                ]}
              />
            ) : (
              <p className="rounded border border-dashed border-border bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
                卖方尚未发送对账单，以下按订单商品明细与订单金额进行对账确认。
              </p>
            )}
            <StatementLinesTable o={o} statement={statement} />
          </Card>

          <Card title="对账结果">
            <div
              role="radiogroup"
              aria-label="对账结果"
              className="flex flex-col gap-3 sm:flex-row"
            >
              <ModeOption
                active={!dispute}
                icon={CheckCircle2}
                title="确认无误"
                desc="核对数量、单价与金额一致，确认后订单转为「待付款」。"
                onClick={() => setResult("confirm")}
              />
              <ModeOption
                active={dispute}
                icon={AlertTriangle}
                tone="danger"
                title="有异议"
                desc="对数量或金额有疑问，退回卖方修改后重新发送对账单。"
                onClick={() => setResult("dispute")}
              />
            </div>
            <DialogField
              label={dispute ? "异议内容" : "对账说明"}
              required={dispute}
            >
              <textarea
                aria-label={dispute ? "异议内容" : "对账说明"}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={
                  dispute
                    ? "请说明异议的商品、数量或金额，如：钢支撑实收 38 吨，对账单为 40 吨"
                    : "选填，如：已与现场核对无误"
                }
                className={TEXTAREA_CLS}
              />
            </DialogField>
          </Card>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card title="对账摘要">
            <InfoGrid
              cols={2}
              rows={[
                [
                  "对账单号",
                  <span key="no" className="font-mono">
                    {statement?.no ?? "—"}
                  </span>,
                ],
                ["期数", statement ? `第 ${statement.seq} 期` : "—"],
                ["结算期限", fmtSettleDue(statement?.settleDue)],
                [
                  "对账结果",
                  dispute ? (
                    <span key="d" className="text-red-600">
                      有异议
                    </span>
                  ) : (
                    <span key="c" className="text-emerald-700">
                      确认无误
                    </span>
                  ),
                ],
              ]}
            />
            <div className="flex items-baseline justify-between border-t border-border pt-3">
              <span className="text-xs text-muted-foreground">对账金额</span>
              <span className="text-lg font-semibold tabular-nums">
                {fmtMoney(amount)}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {dispute
                ? "提交后对账单标记为「有异议」，卖方修改后将重新发送。"
                : "确认后订单转为「待付款」，可按结算期限付款。"}
            </p>
            <div className="flex flex-col gap-2">
              <Button
                className={cn(
                  !dispute && PRIMARY_BTN,
                  dispute && "bg-red-600 text-white hover:bg-red-600/90",
                )}
                disabled={!valid}
                onClick={() =>
                  onSubmit(
                    dispute
                      ? { result: "dispute", reason: text.trim() }
                      : { result: "confirm", note: text.trim() },
                  )
                }
              >
                {dispute ? "提交异议" : "确认对账"}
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
 * 付款
 * ===================================================================== */

export type PaySubmit = {
  amount: number;
  method: PayMethod;
  channel?: string;
  ref: string;
  /** 线下支付凭证（线下支付必填） */
  voucher?: PaymentVoucher;
  paidAt: string;
  note: string;
};


/** 对账单详情弹窗：付款页点击对账单编号查看，核对无误后再付款 */
function StatementDetailDialog({
  o,
  statement,
  onClose,
}: {
  o: SaleOrder;
  statement: Statement;
  onClose: () => void;
}) {
  return (
    <Modal
      title={`对账单详情 · ${statement.no}`}
      titleId="sale-pay-statement-detail"
      width="max-w-[760px]"
      onClose={onClose}
      footer={
        <Button variant="outline" size="sm" onClick={onClose}>
          关闭
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <InfoGrid
          cols={2}
          rows={[
            [
              "对账单号",
              <span key="no" className="font-mono">
                {statement.no}
              </span>,
            ],
            [
              "状态",
              <Tag
                key="st"
                className={
                  statement.state === "已确认"
                    ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                    : statement.state === "有异议"
                      ? "bg-red-50 text-red-700 ring-red-200"
                      : "bg-amber-50 text-amber-700 ring-amber-200"
                }
              >
                {statement.state}
              </Tag>,
            ],
            ["对账方式", statement.cycle ?? "一次性"],
            ["对账范围", statement.period ?? "全部商品"],
            ["发送方", sellerName(o)],
            ["发送时间", statement.createdAt],
            ["买方确认时间", statement.repliedAt ?? "—"],
            ["结算期限", fmtSettleDue(statement.settleDue)],
            [
              "对账联系人",
              statement.contact
                ? `${statement.contact}${statement.phone ? ` · ${statement.phone}` : ""}`
                : "—",
            ],
            ["附件", statement.attachment ?? "—"],
            ["对账说明", statement.note ?? "—"],
            [
              "对账金额",
              <span key="amt" className="font-semibold tabular-nums">
                {fmtMoney(statement.amount)}
              </span>,
            ],
          ]}
        />
        <StatementLinesTable o={o} statement={statement} />
      </div>
    </Modal>
  );
}

export function SalePayPage({
  order: o,
  skipReconcile = false,
  onBack,
  onSubmit,
}: {
  order: SaleOrder;
  /** 跳过对账直接付款 */
  skipReconcile?: boolean;
  onBack: () => void;
  onSubmit: (v: PaySubmit) => void;
}) {
  const statement = o.statements?.[o.statements.length - 1];
  const paid = (o.payments ?? [])
    .filter((p) => p.state === "已到账")
    .reduce((s, p) => s + p.amount, 0);
  const due = skipReconcile
    ? saleAmount(o)
    : (statement?.amount ?? o.statementAmount ?? saleAmount(o));
  // 销售订单一次性付清：已对账按对账单金额、未对账按订单金额，均一次付清全部应付款
  const payInFull = true;
  const remaining = Math.max(0, Math.round((due - paid) * 100) / 100);
  /** 按对账单付款时，须先核对对账单内容再付款 */
  const byStatement = !skipReconcile && Boolean(statement);

  const [amount] = useState(String(remaining));
  const [method, setMethod] = useState<PayMethod>(o.payMethod);
  const [voucher, setVoucher] = useState<PaymentVoucher | null>(null);
  const [paidAt, setPaidAt] = useState(TODAY);
  const [note, setNote] = useState("");
  const [statementChecked, setStatementChecked] = useState(false);
  const [showStatement, setShowStatement] = useState(false);

  const amt = Number(amount);
  const amountOk = amt === remaining && remaining > 0;
  const payments = o.payments ?? [];
  const transfer = method === "线下支付";
  const valid =
    amountOk &&
    (!transfer || voucher !== null) &&
    paidAt.length > 0 &&
    (!byStatement || statementChecked);

  return (
    <div className="flex flex-col gap-4">
      <PageBar title="付款" order={o} onBack={onBack} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-4">
          <OrderInfoCard order={o} />
          <OrderLinesCard order={o} />

          <Card title="付款信息">
            <InfoGrid
              rows={[
                ["应付金额", <Money key="due" n={due} />],
                ["已付金额", <Money key="paid" n={paid} />],
                [
                  "对应对账单",
                  skipReconcile ? (
                    <span key="s" className="text-amber-700">
                      未对账，直接付款
                    </span>
                  ) : statement ? (
                    <button
                      key="no"
                      type="button"
                      onClick={() => setShowStatement(true)}
                      className="inline-flex items-center gap-1 font-mono text-[#1890ff] hover:underline"
                    >
                      {statement.no}
                      <Eye className="size-3.5" aria-hidden />
                    </button>
                  ) : (
                    "—"
                  ),
                ],
                ["结算期限", fmtSettleDue(statement?.settleDue)],
                ["付款方", o.buyer],
                ["收款方", sellerName(o)],
                ["收款方角色", o.provider ? "服务商" : "商家"],
                ["付款规则", byStatement ? "基于已确认对账单一次性付清" : "未对账直接一次性付清，与发货互不前置"],
              ]}
            />
            {byStatement && statement && (
              <div
                className={cn(
                  "flex flex-col gap-3 rounded-md border px-4 py-3",
                  statementChecked ? "border-emerald-200 bg-emerald-50/60" : "border-amber-200 bg-amber-50/60",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-sm font-medium">
                    <FileText className="size-4 text-muted-foreground" aria-hidden />
                    付款前请先确认对账单
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowStatement(true)}
                    className="inline-flex items-center gap-1 text-xs text-[#1890ff] hover:underline"
                  >
                    <Eye className="size-3.5" aria-hidden />
                    查看对账单详情 {statement.no}
                  </button>
                </div>
                <InfoGrid
                  cols={3}
                  rows={[
                    ["对账金额", <span key="a" className="font-medium tabular-nums">{fmtMoney(statement.amount)}</span>],
                    ["买方确认时间", statement.repliedAt ?? "—"],
                    ["结算期限", fmtSettleDue(statement.settleDue)],
                  ]}
                />
                <label className="flex cursor-pointer items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={statementChecked}
                    onChange={(e) => setStatementChecked(e.target.checked)}
                    className="mt-0.5 accent-[#1890ff]"
                  />
                  <span>
                    我已核对对账单 <span className="font-mono">{statement.no}</span> 的商品数量、单价与金额，确认按对账单金额{" "}
                    <span className="font-medium tabular-nums">{fmtMoney(remaining)}</span> 一次性付款
                  </span>
                </label>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <DialogField
                label="本次付款金额"
                required
                hint={
                  byStatement
                    ? `按对账单金额一次性付清 ${fmtMoney(remaining)}，金额不可修改`
                    : `按订单金额一次性付清 ${fmtMoney(remaining)}，金额不可修改`
                }
              >
                <DialogInput
                  label="本次付款金额"
                  type="number"
                  prefix="¥"
                  value={amount}
                  onChange={() => undefined}
                  invalid={!amountOk}
                />
              </DialogField>
              <DialogField label="付款日期" required>
                <input
                  type="date"
                  aria-label="付款日期"
                  value={paidAt}
                  max={TODAY}
                  onChange={(e) => setPaidAt(e.target.value)}
                  className={cn(INPUT_CLS, "tabular-nums")}
                />
              </DialogField>
            </div>
          </Card>

          {payments.length > 0 && (
            <Card title="历史支付记录">
              <div className="overflow-x-auto rounded border border-border">
                <table className="w-full min-w-[560px] text-xs">
                  <thead className="bg-muted/40 text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-3 py-2 text-left font-medium">支付单号</th>
                      <th scope="col" className="px-3 py-2 text-left font-medium">支付时间</th>
                      <th scope="col" className="px-3 py-2 text-left font-medium">支付方式</th>
                      <th scope="col" className="px-3 py-2 text-left font-medium">对应对账单</th>
                      <th scope="col" className="px-3 py-2 text-right font-medium">金额</th>
                      <th scope="col" className="px-3 py-2 text-left font-medium">状态</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((p) => (
                      <tr key={p.no} className="border-t border-border">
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
                </table>
              </div>
            </Card>
          )}

          <Card title="支付方式">
            <InfoGrid
              cols={3}
              rows={[
                ["付款方", o.buyer],
                ["收款方", sellerName(o)],
                ["收款方角色", o.provider ? "服务商" : "商家"],
              ]}
            />
            <div
              role="radiogroup"
              aria-label="支付方式"
              className="flex flex-col gap-3 sm:flex-row"
            >
              <ModeOption
                active={method === "在线支付"}
                icon={CreditCard}
                title="在线支付"
                desc="通过企业网银 / 微信 / 支付宝即时支付，到账后订单自动流转。"
                onClick={() => setMethod("在线支付")}
              />
              <ModeOption
                active={transfer}
                icon={Landmark}
                title="线下支付"
                desc={`线下向${o.provider ? "服务商" : "商家"}付款后上传支付凭证，收款方确认到账后流转。`}
                onClick={() => setMethod("线下支付")}
              />
            </div>

            {transfer && (
              <DialogField
                label="支付凭证"
                required
                hint={`线下支付须上传银行回单或转账截图，收款方 ${sellerName(o)} 将据此核对并确认到账`}
              >
                <VoucherUpload value={voucher} onChange={setVoucher} />
              </DialogField>
            )}

            <DialogField label="付款备注">
              <textarea
                aria-label="付款备注"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="选填，如：本次为第 1 期对账款"
                className={TEXTAREA_CLS}
              />
            </DialogField>
          </Card>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card title="付款摘要">
            <InfoGrid
              cols={2}
              rows={[
                ["支付方式", transfer ? "线下支付" : "在线支付"],
                ["付款方", o.buyer],
                ["收款方", sellerName(o)],
                ["付款日期", paidAt || "—"],
                [
                  "对账单",
                  <span key="no" className="font-mono">
                    {skipReconcile ? "免对账" : (statement?.no ?? "—")}
                  </span>,
                ],
                ["到账方式", transfer ? "收款方确认到账" : "即时到账"],
              ]}
            />
            <div className="flex items-baseline justify-between border-t border-border pt-3">
              <span className="text-xs text-muted-foreground">本次付款</span>
              <span className="text-lg font-semibold tabular-nums">
                {fmtMoney(amountOk ? amt : 0)}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {byStatement && !statementChecked
                ? "请先查看并勾选确认对账单，再进行付款。"
                : "销售订单一次性付清全部货款；卖方可在付款前后任意时点发货，货到齐且款结清后订单完成。发票在「结算管理 · 发票管理」中申请。"}
            </p>
            <div className="flex flex-col gap-2">
              <Button
                className={PRIMARY_BTN}
                disabled={!valid}
                onClick={() =>
                  onSubmit({
                    amount: amt,
                    method,
                    ref: "",
                    voucher: transfer ? (voucher ?? undefined) : undefined,
                    paidAt,
                    note: note.trim(),
                  })
                }
              >
                <Banknote data-icon="inline-start" />
                确认支付 {amountOk ? fmtMoney(amt) : ""}
              </Button>
              <Button variant="outline" onClick={onBack}>
                取消
              </Button>
            </div>
          </Card>
        </aside>
      </div>
      {showStatement && statement && (
        <StatementDetailDialog o={o} statement={statement} onClose={() => setShowStatement(false)} />
      )}
    </div>
  );
}
