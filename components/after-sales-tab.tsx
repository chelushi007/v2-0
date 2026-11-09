"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, RotateCcw, Truck, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Tag } from "@/components/goods-list";
import { nowStamp, withEvent } from "@/components/orders-shared";
import { useOrderReadOnly } from "@/components/order-read-only";
import { Card, InfoGrid, INPUT_CLS, TEXTAREA_CLS } from "@/components/sale-page-shared";
import {
  actorOf,
  depositTotal,
  fmtMoney,
  saleAmount,
  type AfterRequest,
  type AfterRequestState,
  type OrderRole,
  type RentOrder,
  type SaleOrder,
} from "@/lib/orders-data";

type AnyOrder = RentOrder | SaleOrder;

export type AfterSaleChange<T extends AnyOrder> = (next: T, message: string) => void;

const STATE_CLS: Record<AfterRequestState, string> = {
  待受理: "bg-amber-50 text-amber-700 ring-amber-200",
  处理中: "bg-[#1890ff]/10 text-[#1890ff] ring-[#1890ff]/30",
  已完成: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  已拒绝: "bg-red-50 text-red-700 ring-red-200",
  已撤销: "bg-muted text-muted-foreground ring-border",
};

const PRIMARY_BTN = "bg-[#1890ff] text-white hover:bg-[#1890ff]/90";

/** 受理方：代理订单由服务商受理，自营订单由商家受理 */
function respondentOf(o: AnyOrder): OrderRole {
  return o.provider ? "provider" : "seller";
}

function isRent(o: AnyOrder): o is RentOrder {
  return o.kind === "rent";
}

/** 申请前置条件：租赁中可申请全部退租；已完成（已签收）可申请全部退货 */
function canApply(o: AnyOrder) {
  return isRent(o) ? o.status === "renting" : o.status === "done";
}

function requestNo(o: AnyOrder) {
  const prefix = isRent(o) ? "TZ" : "TH";
  const seq = (o.timeline.filter((t) => t.label.includes("申请全部")).length + 1)
    .toString()
    .padStart(2, "0");
  return `${prefix}${o.id.replace(/^[A-Z]+/, "")}-${seq}`;
}

export function AfterSalesTab<T extends AnyOrder>({
  order: o,
  role,
  onChange,
}: {
  order: T;
  role: OrderRole;
  onChange: AfterSaleChange<T>;
}) {
  const rent = isRent(o);
  const kindLabel = rent ? "退租" : "退货";
  const req = o.afterSale;
  const respondent = respondentOf(o);
  const respondentLabel = respondent === "provider" ? "服务商" : "商家";
  const by = actorOf[role];
  const readOnly = useOrderReadOnly();
  const unit = o.goods.unit;
  const amount = rent ? depositTotal(o as RentOrder) : saleAmount(o as SaleOrder);

  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [company, setCompany] = useState("");
  const [trackingNo, setTrackingNo] = useState("");

  const patch = (next: Partial<AfterRequest>, label: string, detail?: string, status?: T["status"]) => {
    if (!req) return;
    const updated = {
      ...o,
      afterSale: { ...req, ...next },
      ...(status ? { status } : {}),
    } as T;
    onChange(withEvent(updated, label, by, detail), label);
  };

  /* ---------- 无申请 ---------- */
  if (!req) {
    const allowed = canApply(o);
    return (
      <div className="flex flex-col gap-4">
        <Card title="售后管理">
          <p className="text-sm text-muted-foreground">
            {rent
              ? "租赁订单支持承租方在租赁期内申请全部退租：受理后安排归还，验收完成结清租金并退还押金。"
              : "销售订单支持买方在签收后申请全部退货：受理后寄回货物，验收完成退还货款。"}
          </p>
          {role === "buyer" && !readOnly ? (
            allowed ? (
              <div className="flex flex-col gap-3">
                <InfoGrid
                  cols={2}
                  rows={[
                    [`${kindLabel}数量`, `全部 · ${o.quantity.toLocaleString()} ${unit}`],
                    [rent ? "应退押金" : "应退货款", fmtMoney(amount)],
                    ["受理方", `${respondentLabel} · ${o.provider ?? o.seller}`],
                  ]}
                />
                <label className="flex flex-col gap-1.5 text-sm">
                  <span>
                    {kindLabel}原因 <span className="text-red-500">*</span>
                  </span>
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    rows={3}
                    placeholder={rent ? "例如：项目提前完工，剩余租期不再需要" : "例如：到货质量不符合验收标准"}
                    className={TEXTAREA_CLS}
                  />
                </label>
                <div>
                  <Button
                    className={PRIMARY_BTN}
                    disabled={!reason.trim()}
                    onClick={() => {
                      const r: AfterRequest = {
                        no: requestNo(o),
                        state: "待受理",
                        reason: reason.trim(),
                        quantity: o.quantity,
                        amount,
                        appliedAt: nowStamp(),
                      };
                      const label = `${rent ? "承租方" : "买方"}申请全部${kindLabel}，待${respondentLabel}受理`;
                      const next = { ...o, afterSale: r, ...(rent ? {} : { status: "afterSale" }) } as T;
                      onChange(
                        withEvent(next, label, by, `${r.no} · ${o.quantity.toLocaleString()} ${unit} · ${fmtMoney(amount)}`),
                        `${kindLabel}申请已提交`,
                      );
                      setReason("");
                    }}
                  >
                    申请全部{kindLabel}
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {rent ? "仅租赁中的订单可申请退租。" : "仅已签收完成的订单可申请退货。"}
              </p>
            )
          ) : (
            <p className="text-sm text-muted-foreground">暂无售后申请。</p>
          )}
        </Card>
      </div>
    );
  }

  /* ---------- 已有申请 ---------- */
  const mine = !readOnly && role === respondent;
  const active = req.state === "待受理" || req.state === "处理中";

  return (
    <div className="flex flex-col gap-4">
      <Card
        title={`全部${kindLabel}申请 ${req.no}`}
        extra={<Tag className={STATE_CLS[req.state]}>{req.state}</Tag>}
      >
        <InfoGrid
          cols={2}
          rows={[
            [`${kindLabel}数量`, `全部 · ${req.quantity.toLocaleString()} ${unit}`],
            [rent ? "应退押金" : "应退货款", fmtMoney(req.amount)],
            ["申请时间", req.appliedAt],
            ["受理方", `${respondentLabel} · ${o.provider ?? o.seller}`],
            ["处理人", req.handler ?? "待分配"],
            [rent ? "归还物流" : "退货物流", req.returnLogistics ?? "—"],
            ["申请原因", req.reason],
            ["处理说明", req.note ?? "—"],
          ]}
        />
        <ol className="flex flex-col gap-2 border-t border-border pt-3 text-sm">
          {[
            { label: "提交申请", done: true, at: req.appliedAt },
            { label: `${respondentLabel}受理`, done: req.state !== "待受理" && req.state !== "已撤销", at: undefined },
            { label: rent ? "归还验收 · 退还押金" : "退货验收 · 退还货款", done: req.state === "已完成", at: req.doneAt },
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
        {req.state === "已拒绝" && (
          <div className="flex items-center gap-2 rounded border border-red-200 bg-red-50/60 px-3 py-2 text-sm text-red-700">
            <XCircle className="size-4" />
            申请已被{respondentLabel}拒绝{req.note ? `：${req.note}` : ""}
          </div>
        )}
      </Card>

      {/* 买/租方：撤销、填写退货物流 */}
      {role === "buyer" && !readOnly && active && (
        <Card title="我的操作">
          {req.state === "处理中" && !req.returnLogistics && (
            <div className="flex flex-col gap-3">
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Truck className="size-4" />
                {respondentLabel}已受理，请填写{rent ? "归还" : "退货"}物流信息。
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  aria-label="物流公司"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="物流公司"
                  className={INPUT_CLS}
                />
                <input
                  aria-label="运单号"
                  value={trackingNo}
                  onChange={(e) => setTrackingNo(e.target.value)}
                  placeholder="运单号"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <Button
                  className={PRIMARY_BTN}
                  disabled={!company.trim() || !trackingNo.trim()}
                  onClick={() =>
                    patch(
                      { returnLogistics: `${company.trim()} ${trackingNo.trim()}` },
                      `${rent ? "承租方" : "买方"}填写${rent ? "归还" : "退货"}物流`,
                      `${company.trim()} ${trackingNo.trim()}`,
                    )
                  }
                >
                  提交物流信息
                </Button>
              </div>
            </div>
          )}
          {req.state === "待受理" && (
            <div>
              <Button
                variant="outline"
                className="text-red-600 hover:text-red-600"
                onClick={() =>
                  patch(
                    { state: "已撤销" },
                    `${rent ? "承租方" : "买方"}撤销${kindLabel}申请`,
                    req.no,
                    (rent ? undefined : "done") as T["status"] | undefined,
                  )
                }
              >
                <RotateCcw className="size-4" />
                撤销申请
              </Button>
            </div>
          )}
        </Card>
      )}

      {/* 受理方：受理 / 拒绝 / 确认完成 */}
      {mine && active && (
        <Card title={req.state === "待受理" ? "受理申请" : `确认${kindLabel}完成`}>
          {req.state === "待受理" ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2 rounded border border-amber-200 bg-amber-50/60 px-3 py-2 text-sm text-amber-700">
                <AlertTriangle className="size-4" />
                {rent
                  ? "受理后承租方将安排归还，归还验收完成后结清实际租金并退还押金。"
                  : "受理后买方将寄回全部货物，验收完成后退还货款。"}
              </div>
              <label className="flex flex-col gap-1.5 text-sm">
                <span>处理说明（拒绝时必填）</span>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={2}
                  placeholder={rent ? "例如：同意退租，请于 3 日内归还；或拒绝原因" : "例如：同意退货，请寄回苏州仓；或拒绝原因"}
                  className={TEXTAREA_CLS}
                />
              </label>
              <div className="flex gap-2">
                <Button
                  className={PRIMARY_BTN}
                  onClick={() =>
                    patch(
                      { state: "处理中", handler: `${by} · 售后专员`, note: note.trim() || undefined },
                      `${by}受理全部${kindLabel}申请`,
                      note.trim() || req.no,
                      (rent ? "returning" : undefined) as T["status"] | undefined,
                    )
                  }
                >
                  受理
                </Button>
                <Button
                  variant="outline"
                  className="text-red-600 hover:text-red-600"
                  disabled={!note.trim()}
                  onClick={() =>
                    patch(
                      { state: "已拒绝", handler: `${by} · 售后专员`, note: note.trim() },
                      `${by}拒绝全部${kindLabel}申请`,
                      note.trim(),
                      (rent ? undefined : "done") as T["status"] | undefined,
                    )
                  }
                >
                  拒绝
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground">
                {req.returnLogistics
                  ? `${rent ? "归还" : "退货"}物流：${req.returnLogistics}。验收无误后确认完成，${rent ? "押金" : "货款"} ${fmtMoney(req.amount)} 将原路退还。`
                  : `等待${rent ? "承租方" : "买方"}填写${rent ? "归还" : "退货"}物流；货物到仓验收无误后可确认完成。`}
              </p>
              <label className="flex flex-col gap-1.5 text-sm">
                <span>验收说明</span>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={2}
                  placeholder="选填，如：清点数量无误、无损耗"
                  className={TEXTAREA_CLS}
                />
              </label>
              <div>
                <Button
                  className={PRIMARY_BTN}
                  onClick={() =>
                    patch(
                      { state: "已完成", doneAt: nowStamp(), note: note.trim() || req.note },
                      `${by}确认全部${kindLabel}完成，退还${rent ? "押金" : "货款"} ${fmtMoney(req.amount)}`,
                      note.trim() || undefined,
                      "done" as T["status"],
                    )
                  }
                >
                  确认{kindLabel}完成
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
