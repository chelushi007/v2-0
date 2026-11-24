"use client";

import React, { useRef } from "react";
import { DetailTable, DocLink, Mono, StateTag, type StateTone } from "@/components/order-detail-shared";
import { InfoGrid } from "@/components/sale-page-shared";
import { DocDownloadButton } from "@/components/doc-download";
import { Tag } from "@/components/goods-list";
import {
  fmtMoney,
  type OrderRole,
  type RentOrder,
  type SaleOrder,
  type SellerSettlement,
  type Statement,
} from "@/lib/orders-data";

type AnyOrder = SaleOrder | RentOrder;

/**
 * 订单详情「对账单」页签中的一条对账记录。
 * - buyer：卖方（商家 / 服务商）与买/租方之间的对账，当前每单只有一次对账，取最新一期；
 * - seller：委托业务中商家与服务商之间的结算对账，服务商完成全部对账后会出现第二条记录。
 */
export type StatementRecord = {
  key: string;
  kind: "buyer" | "seller";
  title: string;
  no: string;
  /** 发起对账的一方 */
  issuer: string;
  /** 需要确认的一方 */
  confirmer: string;
  amount: number;
  settleDue?: string;
  createdAt: string;
  repliedAt?: string;
  replyLabel?: string;
  state: string;
  tone: StateTone;
};

export const statementStateTone = (s: Statement["state"]): StateTone =>
  s === "已确认" ? "good" : s === "有异议" ? "bad" : "warn";

const sellerSettleTone = (s: SellerSettlement["state"]): StateTone =>
  s === "已结算" ? "good" : s === "有异议" ? "bad" : s === "待付款" ? "info" : "warn";

/** 依据订单与当前角色组装对账记录：买/租方对账一条；服务商 / 商家视角下再加商家结算一条 */
export function buildStatementRecords(o: AnyOrder, role: OrderRole): StatementRecord[] {
  const isRent = o.kind === "rent";
  const buyerLabel = isRent ? "承租方" : "买方";
  const sellerLabel = o.provider ? "服务商" : "商家";
  const list = o.statements ?? [];
  const rows: StatementRecord[] = [];
  // 租赁按期对账会产生多期对账单，逐期列出；销售通常只有一期
  for (const s of list) {
    rows.push({
      key: s.no,
      kind: "buyer",
      title: list.length > 1 ? `与${buyerLabel}对账 · 第 ${s.seq} 期` : `与${buyerLabel}对账`,
      no: s.no,
      issuer: sellerLabel,
      confirmer: buyerLabel,
      amount: s.amount,
      settleDue: s.settleDue,
      createdAt: s.createdAt,
      repliedAt: s.repliedAt,
      replyLabel: s.state === "有异议" ? "异议" : "确认",
      state: s.state,
      tone: statementStateTone(s.state),
    });
  }
  const ss = o.sellerSettle;
  if (ss && o.provider && (role === "provider" || role === "seller")) {
    rows.push({
      key: ss.no,
      kind: "seller",
      title: "与商家对账",
      no: ss.no,
      issuer: "商家",
      confirmer: "服务商",
      amount: ss.payable,
      settleDue: ss.settleDue,
      createdAt: ss.createdAt,
      repliedAt: ss.settledAt ?? ss.confirmedAt,
      replyLabel: ss.settledAt ? "结清" : "确认",
      state: ss.state,
      tone: sellerSettleTone(ss.state),
    });
  }
  return rows;
}

export function StatementRecordsTable({
  rows,
  onDetail,
  actions,
  fmtDue,
}: {
  rows: StatementRecord[];
  onDetail: (r: StatementRecord) => void;
  /** 行内操作（确认 / 异议等），按记录类型返回 */
  actions: (r: StatementRecord) => React.ReactNode;
  fmtDue?: (due?: string) => string;
}) {
  const due = fmtDue ?? ((d?: string) => d ?? "—");
  return (
    <DetailTable<StatementRecord>
      rows={rows}
      rowKey={(r) => r.key}
      onDetail={onDetail}
      columns={[
        { key: "title", label: "对账单", render: (r) => <span className="font-medium">{r.title}</span> },
        { key: "no", label: "对账单号", render: (r) => <DocLink onClick={() => onDetail(r)}>{r.no}</DocLink> },
        { key: "issuer", label: "发起方", render: (r) => <span className="text-xs">{r.issuer}</span> },
        { key: "confirmer", label: "确认方", render: (r) => <span className="text-xs">{r.confirmer}</span> },
        {
          key: "amount",
          label: "对账金额",
          align: "right",
          render: (r) => <span className="font-medium tabular-nums">{fmtMoney(r.amount)}</span>,
        },
        { key: "due", label: "结算期限", render: (r) => <span className="text-xs">{due(r.settleDue)}</span> },
        {
          key: "created",
          label: "创建时间",
          render: (r) => <span className="text-xs text-muted-foreground">{r.createdAt}</span>,
        },
        {
          key: "replied",
          label: "回复时间",
          render: (r) => (
            <span className="text-xs text-muted-foreground">
              {r.repliedAt ? `${r.replyLabel ?? "确认"} ${r.repliedAt}` : "—"}
            </span>
          ),
        },
        { key: "state", label: "状态", render: (r) => <StateTag tone={r.tone}>{r.state}</StateTag> },
        { key: "ops", label: "操作", align: "right", render: (r) => actions(r) },
      ]}
    />
  );
}

/** 商家 ↔ 服务商结算对账单详情（服务商 / 商家视角） */
export function SellerSettleDetail({ o }: { o: AnyOrder }) {
  const ss = o.sellerSettle;
  const ref = useRef<HTMLElement>(null);
  if (!ss) return null;
  const title = "对账单 · 与商家对账";
  const tagCls = {
    good: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    warn: "bg-amber-50 text-amber-700 ring-amber-200",
    info: "bg-sky-50 text-sky-700 ring-sky-200",
    bad: "bg-red-50 text-red-700 ring-red-200",
    muted: "bg-muted text-muted-foreground ring-border",
  }[sellerSettleTone(ss.state)];
  return (
    <section ref={ref} className="flex flex-col gap-3 rounded-md border border-border bg-card p-4">
      <header className="flex items-center justify-between gap-3">
        <span className="flex flex-col">
          <span className="text-sm font-medium">{title}</span>
          <span className="font-mono text-xs text-muted-foreground">{ss.no}</span>
        </span>
        <span className="flex items-center gap-2">
          <DocDownloadButton title={title} no={ss.no} targetRef={ref} />
          <Tag className={tagCls}>{ss.state}</Tag>
        </span>
      </header>
      <InfoGrid
        cols={2}
        rows={[
          ["发起方", "商家"],
          ["确认方", "服务商"],
          ["底价货款", fmtMoney(ss.goodsAmount)],
          ["转付运费", fmtMoney(ss.freight)],
          ["服务商留存服务费", <span key="fee" className="text-emerald-700">{fmtMoney(ss.serviceFee)}</span>],
          ["应付商家合计", <span key="pay" className="font-medium">{fmtMoney(ss.payable)}</span>],
          ["创建时间", ss.createdAt],
          ["确认时间", ss.confirmedAt ?? "—"],
          ["结清时间", ss.settledAt ?? "—"],
          ["结算期限", ss.settleDue ?? "—"],
          [
            "对账联系人",
            ss.contact ? (
              <span key="c">
                {ss.contact}
                {ss.phone && <span className="ml-2 tabular-nums text-muted-foreground">{ss.phone}</span>}
              </span>
            ) : (
              "—"
            ),
          ],
          ["付款方式", ss.method ?? "—"],
          ["付款流水号", ss.ref ?? "—"],
          ...(ss.sellerNote ? ([["商家说明", ss.sellerNote]] as [string, React.ReactNode][]) : []),
          ...(ss.reply
            ? ([
                [
                  "服务商反馈",
                  <span key="r" className={ss.state === "有异议" ? "text-red-700" : undefined}>
                    {ss.reply}
                  </span>,
                ],
              ] as [string, React.ReactNode][])
            : []),
          ...(ss.note ? ([["备注", ss.note]] as [string, React.ReactNode][]) : []),
        ]}
      />
    </section>
  );
}
