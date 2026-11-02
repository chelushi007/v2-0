"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CalendarRange,
  CheckCircle2,
  FileText,
  Paperclip,
  Plus,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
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
  OrderInfoCard,
  PageBar,
  TEXTAREA_CLS,
} from "@/components/sale-page-shared";
import {
  fmtMoney,
  goodsTax,
  orderLines,
  reconciledQty,
  saleAmount,
  statementCycles,
  taxLabel,
  taxOf,
  type OrderLine,
  type SaleOrder,
  type Statement,
  type StatementCycle,
  type StatementLine,
  type StatementState,
} from "@/lib/orders-data";

const TODAY = "2024-10-28";

export type StatementDraft = {
  no: string;
  amount: number;
  cycle: StatementCycle;
  period: string;
  periodStart?: string;
  periodEnd?: string;
  lines: StatementLine[];
  contact: string;
  phone: string;
  settleDue: string;
  note: string;
  attachment: string;
};

/** 结算期限快捷项：基于今天偏移天数 */
const SETTLE_DUE_PRESETS: { label: string; days: number }[] = [
  { label: "7 天后", days: 7 },
  { label: "15 天后", days: 15 },
  { label: "30 天后", days: 30 },
  { label: "60 天后", days: 60 },
];

/** 结算期限展示：ISO 日期转 yyyy/mm/dd，空值显示 — */
export const fmtSettleDue = (d?: string) =>
  d ? (/^\d{4}-\d{2}-\d{2}$/.test(d) ? d.replace(/-/g, "/") : d) : "—";

const stateTone: Record<StatementState, string> = {
  待确认: "bg-amber-50 text-amber-700 ring-amber-200",
  买方已确认: "bg-sky-50 text-sky-700 ring-sky-200",
  已确认: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  有异议: "bg-red-50 text-red-700 ring-red-200",
};

export function StatementTag({ state }: { state: StatementState }) {
  return <Tag className={stateTone[state]}>{state}</Tag>;
}

export function nextStatementNo(o: SaleOrder) {
  const seq = (o.statements?.length ?? 0) + 1;
  return { seq, no: `DZ${o.id.slice(2)}-${String(seq).padStart(2, "0")}` };
}

/* ---------- 周期 / 日期工具 ---------- */

const pad2 = (n: number) => String(n).padStart(2, "0");
const monthEnd = (y: number, m: number) => new Date(y, m, 0).getDate();
const addDays = (d: string, n: number) => {
  const [y, m, dd] = d.split("-").map(Number);
  const t = new Date(y, m - 1, dd + n);
  return `${t.getFullYear()}-${pad2(t.getMonth() + 1)}-${pad2(t.getDate())}`;
};
const fmtDate = (d: string) => d.replace(/-/g, "/");

type Quarter = { year: number; q: number };
const quarterRange = ({ year, q }: Quarter) => {
  const m1 = (q - 1) * 3 + 1;
  return {
    start: `${year}-${pad2(m1)}-01`,
    end: `${year}-${pad2(m1 + 2)}-${monthEnd(year, m1 + 2)}`,
  };
};
const quarterOf = (d: string): Quarter => {
  const [y, m] = d.split("-").map(Number);
  return { year: y, q: Math.ceil(m / 3) };
};
const nextQuarter = ({ year, q }: Quarter): Quarter =>
  q === 4 ? { year: year + 1, q: 1 } : { year, q: q + 1 };
const quarterLabel = ({ year, q }: Quarter) => `${year} 年第 ${q} 季度对账`;
const quarterKey = ({ year, q }: Quarter) => `${year}Q${q}`;

type PeriodRange = { start: string; end: string };

/** 按方式计算默认周期：按月取当月，按季度取上期之后的季度，自定义从上期结束次日到今天 */
function defaultRange(cycle: StatementCycle, latest?: Statement): PeriodRange {
  const [y, m] = TODAY.split("-").map(Number);
  if (cycle === "按月") {
    return {
      start: `${y}-${pad2(m)}-01`,
      end: `${y}-${pad2(m)}-${monthEnd(y, m)}`,
    };
  }
  if (cycle === "按季度") {
    const q = latest?.periodEnd
      ? nextQuarter(quarterOf(latest.periodEnd))
      : quarterOf(TODAY);
    return quarterRange(q);
  }
  if (cycle === "自定义") {
    return {
      start: latest?.periodEnd ? addDays(latest.periodEnd, 1) : TODAY,
      end: TODAY,
    };
  }
  return { start: TODAY, end: TODAY };
}

function periodLabel(cycle: StatementCycle, r: PeriodRange) {
  if (cycle === "按月") return `${r.start.slice(0, 7)} 月度对账`;
  if (cycle === "按季度") return quarterLabel(quarterOf(r.start));
  if (cycle === "自定义") return `${r.start} ~ ${r.end}`;
  return `${TODAY} 一次性对账`;
}

const cycleHint: Record<StatementCycle, string> = {
  一次性: "一次性对账：按订单全部未对账数量一次对账，不分期",
  按月: "按月分期：默认带入本月未对账数量，可按实际到货调整",
  按季度: "按季度分期：每季度对账一次，选择所属季度后自动带出起止日期",
  自定义: "自定义周期：自行设定起止日期，可多次对账，各期首尾相接",
};

/** 按季度：季度选择器 + 已对账季度时间轴 */
function QuarterPicker({
  value,
  history,
  orderStart,
  onChange,
}: {
  value: Quarter;
  history: Statement[];
  orderStart: string;
  onChange: (q: Quarter) => void;
}) {
  const done = new Map(
    history
      .filter((s) => s.periodStart)
      .map((s) => [quarterKey(quarterOf(s.periodStart!)), s] as const),
  );
  const current = quarterOf(TODAY);
  const years = Array.from(
    new Set([
      ...history.map((s) =>
        s.periodStart ? quarterOf(s.periodStart).year : current.year,
      ),
      current.year,
      value.year,
    ]),
  ).sort();
  return (
    <div className="flex flex-col gap-3">
      {years.map((year) => (
        <div key={year} className="flex items-center gap-2">
          <span className="w-12 shrink-0 text-xs text-muted-foreground tabular-nums">
            {year} 年
          </span>
          <div className="grid flex-1 grid-cols-4 gap-2">
            {[1, 2, 3, 4].map((q) => {
              const qt = { year, q };
              const st = done.get(quarterKey(qt));
              const selected = value.year === year && value.q === q;
              const future =
                year > current.year || (year === current.year && q > current.q);
              const ongoing = year === current.year && q === current.q;
              const beforeOrder = quarterRange(qt).end < orderStart;
              const unavailable = future || beforeOrder;
              return (
                <button
                  key={q}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={!!st || unavailable}
                  onClick={() => onChange(qt)}
                  title={
                    st
                      ? `${st.no} · ${st.state}`
                      : future
                        ? "季度尚未开始"
                        : beforeOrder
                          ? "早于订单创建时间"
                          : undefined
                  }
                  className={cn(
                    "flex h-12 flex-col items-center justify-center rounded border text-xs transition-colors",
                    selected
                      ? "border-[#1890ff] bg-[#1890ff]/5 font-medium text-[#1890ff]"
                      : st
                        ? "cursor-default border-emerald-200 bg-emerald-50 text-emerald-700"
                        : unavailable
                          ? "cursor-not-allowed border-dashed border-border text-muted-foreground/60"
                          : "border-border bg-background text-muted-foreground hover:border-[#1890ff]/50 hover:text-foreground",
                  )}
                >
                  <span className="font-medium">Q{q}</span>
                  <span className="text-[10px] leading-3">
                    {st
                      ? `第 ${st.seq} 期 · ${st.state}`
                      : beforeOrder
                        ? "订单前"
                        : selected
                          ? ongoing
                            ? "本季度 · 进行中"
                            : "本期对账"
                          : ongoing
                            ? "本季度"
                            : future
                              ? "未开始"
                              : "未对账"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/** 自定义：起止日期 + 历史周期时间轴 */
function CustomRangeEditor({
  range,
  history,
  onChange,
  error,
}: {
  range: PeriodRange;
  history: Statement[];
  onChange: (r: PeriodRange) => void;
  error?: string;
}) {
  const minStart = history.length
    ? addDays(history[history.length - 1].periodEnd ?? TODAY, 1)
    : undefined;
  const days =
    range.start && range.end && range.end >= range.start
      ? Math.round(
          (new Date(range.end).getTime() - new Date(range.start).getTime()) /
            86400000,
        ) + 1
      : 0;
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr_auto]">
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          周期开始
          <input
            type="date"
            aria-label="周期开始"
            value={range.start}
            min={minStart}
            max={TODAY}
            onChange={(e) => onChange({ ...range, start: e.target.value })}
            className={cn(INPUT_CLS, "tabular-nums", error && "border-red-400")}
          />
        </label>
        <span className="hidden items-end pb-2.5 text-muted-foreground sm:flex">
          ~
        </span>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          周期结束
          <input
            type="date"
            aria-label="周期结束"
            value={range.end}
            min={range.start || minStart}
            max={TODAY}
            onChange={(e) => onChange({ ...range, end: e.target.value })}
            className={cn(INPUT_CLS, "tabular-nums", error && "border-red-400")}
          />
        </label>
        <div className="flex items-end">
          <span className="flex h-9 items-center rounded border border-border bg-muted/40 px-3 text-xs tabular-nums text-muted-foreground">
            {days > 0 ? `共 ${days} 天` : "—"}
          </span>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted-foreground">快捷：</span>
        {[
          ["截至今天", { start: minStart ?? range.start, end: TODAY }],
          ["最近 15 天", { start: addDays(TODAY, -14), end: TODAY }],
          ["最近 30 天", { start: addDays(TODAY, -29), end: TODAY }],
          ["本月至今", { start: `${TODAY.slice(0, 7)}-01`, end: TODAY }],
        ].map(([label, r]) => {
          const rr = r as PeriodRange;
          const disabled = !!minStart && rr.start < minStart;
          return (
            <button
              key={label as string}
              type="button"
              disabled={disabled}
              onClick={() => onChange(rr)}
              className="rounded border border-border px-2 py-0.5 text-muted-foreground hover:border-[#1890ff]/50 hover:text-[#1890ff] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {label as string}
            </button>
          );
        })}
      </div>
      {error ? (
        <span className="flex items-center gap-1 text-xs text-red-600">
          <AlertTriangle className="size-3.5" />
          {error}
        </span>
      ) : (
        minStart && (
          <span className="text-xs text-muted-foreground">
            上一期截至 {history[history.length - 1].periodEnd}，本期需从{" "}
            {minStart} 起连续对账
          </span>
        )
      )}
      <PeriodTimeline history={history} current={range} />
    </div>
  );
}

/** 一次性对账：全量对账总览（商品项��、总数量、货款、运费、对账总额） */
function OneOffOverview({
  rows,
  goodsTotal,
  freight,
  total,
  contractNo,
}: {
  rows: LineRow[];
  goodsTotal: number;
  freight: number;
  total: number;
  contractNo?: string;
}) {
  const totalQty = rows.reduce((s, r) => s + r.remain, 0);
  const tiles: [string, string, string?][] = [
    ["对账商品", `${rows.length} 项`, `合计 ${totalQty} 件`],
    ["商品货款", fmtMoney(goodsTotal), "按订单单价 × 全部数量"],
    ["运费", freight ? fmtMoney(freight) : "免运费", freight ? "一并计入本次对账" : undefined],
    ["对账总额", fmtMoney(total), "发送后买方确认即进入待付款"],
  ];
  return (
    <div className="flex flex-col gap-3 rounded border border-[#1890ff]/30 bg-[#1890ff]/[0.03] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-medium">
          <CheckCircle2 className="size-4 text-[#1890ff]" />
          一次性对账 · 全量核对
        </span>
        <span className="text-xs text-muted-foreground">
          对账依据：{contractNo ? `合同 ${contractNo}` : "订单约定"} · 到场验收签收单
        </span>
      </div>
      <dl className="grid gap-2 sm:grid-cols-4">
        {tiles.map(([label, value, hint], i) => (
          <div
            key={label}
            className={cn(
              "flex flex-col gap-0.5 rounded border bg-background px-3 py-2",
              i === tiles.length - 1
                ? "border-[#1890ff]/40"
                : "border-border",
            )}
          >
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd
              className={cn(
                "text-base font-semibold tabular-nums",
                i === tiles.length - 1 && "text-[#1890ff]",
              )}
            >
              {value}
            </dd>
            {hint && (
              <dd className="text-[11px] leading-4 text-muted-foreground">
                {hint}
              </dd>
            )}
          </div>
        ))}
      </dl>
      <ol className="flex flex-wrap items-center gap-x-1 gap-y-1 text-xs text-muted-foreground">
        {["卖方发送对账单", "买方核对确认", "订单转待付款", "买方付款"].map(
          (step, i, arr) => (
            <li key={step} className="flex items-center gap-1">
              <span
                className={cn(
                  "flex size-4 items-center justify-center rounded-full text-[10px] tabular-nums",
                  i === 0
                    ? "bg-[#1890ff] text-white"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {i + 1}
              </span>
              <span className={cn(i === 0 && "text-foreground")}>{step}</span>
              {i < arr.length - 1 && <span className="px-1">→</span>}
            </li>
          ),
        )}
      </ol>
    </div>
  );
}

/** 周期时间轴：历史各期 + 本期（用于自定义 / 按季度） */
function PeriodTimeline({
  history,
  current,
}: {
  history: Statement[];
  current?: PeriodRange;
}) {
  const items = [
    ...history.map((s) => ({
      key: s.no,
      label: `第 ${s.seq} 期`,
      start: s.periodStart,
      end: s.periodEnd,
      state: s.state as StatementState | "本期",
      amount: s.amount,
    })),
    ...(current && current.start && current.end
      ? [
          {
            key: "current",
            label: `第 ${history.length + 1} 期`,
            start: current.start,
            end: current.end,
            state: "本期" as const,
            amount: undefined,
          },
        ]
      : []),
  ];
  if (items.length === 0) return null;
  return (
    <ol className="flex flex-wrap gap-2">
      {items.map((it) => (
        <li
          key={it.key}
          className={cn(
            "flex min-w-[150px] flex-1 flex-col gap-0.5 rounded border px-3 py-2 text-xs",
            it.state === "本期"
              ? "border-[#1890ff] bg-[#1890ff]/5"
              : it.state === "已确认"
                ? "border-emerald-200 bg-emerald-50/60"
                : it.state === "有异议"
                  ? "border-red-200 bg-red-50/60"
                  : "border-amber-200 bg-amber-50/60",
          )}
        >
          <span className="flex items-center justify-between gap-2">
            <span
              className={cn(
                "font-medium",
                it.state === "本期" && "text-[#1890ff]",
              )}
            >
              {it.label}
            </span>
            {it.state === "本期" ? (
              <span className="text-[#1890ff]">本期</span>
            ) : (
              <StatementTag state={it.state} />
            )}
          </span>
          <span className="flex items-center gap-1 tabular-nums text-muted-foreground">
            <CalendarRange className="size-3" />
            {it.start ? fmtDate(it.start) : "—"} ~{" "}
            {it.end ? fmtDate(it.end) : "—"}
          </span>
          {it.amount !== undefined && (
            <span className="tabular-nums">{fmtMoney(it.amount)}</span>
          )}
        </li>
      ))}
    </ol>
  );
}

type LineRow = OrderLine & { done: number; remain: number };

function StatementHistory({
  statements,
  lines,
  onViewAttachment,
}: {
  statements: Statement[];
  lines: OrderLine[];
  onViewAttachment?: (s: Statement) => void;
}) {
  if (statements.length === 0) {
    return (
      <div className="flex h-24 items-center justify-center rounded border border-dashed border-border text-sm text-muted-foreground">
        暂无对账记录，创建第一期对账单后将显示在这里
      </div>
    );
  }
  const cols =
    "56px minmax(150px,1fr) 110px minmax(150px,1.1fr) minmax(170px,1.3fr) minmax(170px,1.2fr) 128px 84px minmax(150px,1.2fr)";
  return (
    <div className="overflow-x-auto rounded border border-border">
      <div className="min-w-[1220px]">
        <div
          className="grid items-center gap-x-3 bg-muted/50 px-4 py-2 text-xs text-muted-foreground"
          style={{ gridTemplateColumns: cols }}
        >
          <span>期数</span>
          <span>对账单号</span>
          <span className="text-right">对账金额</span>
          <span>对账方式</span>
          <span>对账商品</span>
          <span>对账信息</span>
          <span>创建时间</span>
          <span>状态</span>
          <span>买方反馈</span>
        </div>
        <ul className="divide-y divide-border">
          {[...statements].reverse().map((s) => (
            <li
              key={s.no}
              className="grid items-start gap-x-3 px-4 py-3 text-sm"
              style={{ gridTemplateColumns: cols }}
            >
              <span className="tabular-nums">
                {s.cycle === "一次性" ? "一次性" : `第 ${s.seq} 期`}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-mono text-xs">{s.no}</span>
                {s.attachment && (
                  <button
                    type="button"
                    onClick={() => onViewAttachment?.(s)}
                    className="flex items-center gap-1 text-xs text-[#1890ff] hover:underline"
                  >
                    <Paperclip className="size-3" />
                    <span className="truncate">{s.attachment}</span>
                  </button>
                )}
              </span>
              <span className="text-right font-medium tabular-nums">
                {fmtMoney(s.amount)}
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="flex items-center gap-1.5">
                  {s.cycle && (
                    <Tag className="bg-muted text-muted-foreground ring-border">
                      {s.cycle}
                    </Tag>
                  )}
                  <span className="truncate text-xs">{s.period || "—"}</span>
                </span>
                {s.periodStart && s.periodEnd && s.cycle !== "自定义" && (
                  <span className="text-[11px] tabular-nums text-muted-foreground">
                    {fmtDate(s.periodStart)} ~ {fmtDate(s.periodEnd)}
                  </span>
                )}
                {s.note && (
                  <span
                    className="truncate text-xs text-muted-foreground"
                    title={s.note}
                  >
                    {s.note}
                  </span>
                )}
              </span>
              <span className="flex min-w-0 flex-col gap-0.5 text-xs">
                {s.lines?.length ? (
                  s.lines.map((l) => {
                    const line = lines.find((x) => x.code === l.code);
                    return (
                      <span
                        key={l.code}
                        className="flex items-baseline justify-between gap-2"
                      >
                        <span
                          className="truncate text-muted-foreground"
                          title={line?.name}
                        >
                          {line?.name ?? l.code}
                        </span>
                        <span className="shrink-0 tabular-nums">
                          {l.quantity.toLocaleString()} {line?.unit ?? ""}
                        </span>
                      </span>
                    );
                  })
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </span>
              <span className="flex min-w-0 flex-col gap-0.5 text-xs">
                {s.contact || s.phone ? (
                  <span className="flex items-center gap-1.5">
                    <span className="truncate">{s.contact || "—"}</span>
                    {s.phone && (
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {s.phone}
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="text-muted-foreground">未填写联系人</span>
                )}
                <span
                  className="truncate text-muted-foreground"
                  title={s.settleDue}
                >
                    {`结算期限：${fmtSettleDue(s.settleDue)}`}
                </span>
              </span>
              <span className="text-xs tabular-nums text-muted-foreground">
                {s.createdAt}
              </span>
              <span>
                <StatementTag state={s.state} />
              </span>
              <span className="flex min-w-0 flex-col text-xs">
                {s.repliedAt ? (
                  <>
                    <span
                      className={cn(
                        s.state === "有异议"
                          ? "text-red-700"
                          : "text-foreground",
                      )}
                    >
                      {s.reply ??
                        (s.state === "已确认" ? "买方已确认对账" : "—")}
                    </span>
                    <span className="text-muted-foreground">{s.repliedAt}</span>
                  </>
                ) : (
                  <span className="text-muted-foreground">等待买方确认</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** 本期对账商品�����细：展示订单总数量、已对账数量、剩余数量，本次对账数量可编辑 */
function StatementLinesEditor({
  rows,
  qty,
  onChange,
  readOnly,
}: {
  rows: LineRow[];
  qty: Record<string, string>;
  onChange: (code: string, v: string) => void;
  /** 一次性对账时数量固定为全部剩余，不可编辑 */
  readOnly?: boolean;
}) {
  const cols = "minmax(210px,1.6fr) 96px 96px 96px 132px 118px";
  const total = rows.reduce(
    (s, r) => s + (Number(qty[r.code]) || 0) * r.unitPrice,
    0,
  );
  const totalTax = rows.reduce(
    (s, r) => s + taxOf((Number(qty[r.code]) || 0) * r.unitPrice, r.taxRate),
    0,
  );
  return (
    <div className="overflow-x-auto rounded border border-border">
      <div className="min-w-[780px]">
        <div
          className="grid items-center gap-x-3 bg-muted/50 px-4 py-2 text-xs text-muted-foreground"
          style={{ gridTemplateColumns: cols }}
        >
          <span>商品</span>
          <span className="text-right">订单总数量</span>
          <span className="text-right">已对账</span>
          <span className="text-right">剩余可对账</span>
          <span className="text-right">本次对账数量</span>
          <span className="text-right">本期金额</span>
        </div>
        <ul className="divide-y divide-border">
          {rows.map((r) => {
            const n = Number(qty[r.code]) || 0;
            const over = n > r.remain;
            return (
              <li
                key={r.code}
                className="grid items-center gap-x-3 px-4 py-2.5 text-sm"
                style={{ gridTemplateColumns: cols }}
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate">{r.name}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {r.spec} · ¥{" "}
                    {r.unitPrice.toLocaleString("zh-CN", {
                      maximumFractionDigits: 2,
                    })}{" "}
                    / {r.unit} · {taxLabel(r.taxRate)}
                  </span>
                  <span className="truncate font-mono text-[11px] text-muted-foreground">
                    {r.code}
                    {r.listingNo && ` · 上架单 ${r.listingNo}`}
                  </span>
                </span>
                <span className="text-right tabular-nums">
                  {r.quantity.toLocaleString()} {r.unit}
                </span>
                <span className="text-right tabular-nums text-muted-foreground">
                  {r.done.toLocaleString()} {r.unit}
                </span>
                <span
                  className={cn(
                    "text-right tabular-nums",
                    r.remain === 0 && "text-emerald-700",
                  )}
                >
                  {r.remain.toLocaleString()} {r.unit}
                </span>
                <span className="flex items-center justify-end gap-1.5">
                  <input
                    aria-label={`${r.name} 本次对账数量`}
                    type="number"
                    min={0}
                    max={r.remain}
                    value={qty[r.code] ?? ""}
                    onChange={(e) => onChange(r.code, e.target.value)}
                    disabled={r.remain === 0 || readOnly}
                    className={cn(
                      INPUT_CLS,
                      "h-8 w-24 text-right tabular-nums disabled:bg-muted/40 disabled:text-muted-foreground",
                      readOnly && "disabled:text-foreground",
                      over && "border-red-400 focus:border-red-400",
                    )}
                  />
                  <span className="w-5 text-xs text-muted-foreground">
                    {r.unit}
                  </span>
                </span>
                <span className="flex flex-col items-end text-right tabular-nums">
                  <span>{fmtMoney(n * r.unitPrice)}</span>
                  {over && (
                    <span className="text-[11px] text-red-600">
                      超出剩余数量
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center justify-end gap-6 border-t border-border bg-muted/30 px-4 py-2 text-xs text-muted-foreground">
          <span>
            本期商品 {rows.filter((r) => (Number(qty[r.code]) || 0) > 0).length}{" "}
            / {rows.length} 项
          </span>
          {totalTax > 0 && <span>其中税额 {fmtMoney(totalTax)}</span>}
          <span>
            本期货款{" "}
            <span className="text-sm font-semibold text-foreground">
              {fmtMoney(total)}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

/** 对账进度：各商品已对账 / 总数量 */
function ProgressList({ rows }: { rows: LineRow[] }) {
  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((r) => {
        const pct = r.quantity ? Math.round((r.done / r.quantity) * 100) : 0;
        return (
          <li key={r.code} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="truncate" title={r.name}>
                {r.name}
              </span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                {r.done.toLocaleString()} / {r.quantity.toLocaleString()}{" "}
                {r.unit}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full rounded-full",
                  pct >= 100 ? "bg-emerald-500" : "bg-[#1890ff]",
                )}
                style={{ width: `${Math.min(100, pct)}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function SaleReconcilePage({
  order: o,
  onBack,
  onCreate,
}: {
  order: SaleOrder;
  onBack: () => void;
  onCreate: (draft: StatementDraft) => void;
}) {
  const history = o.statements ?? [];
  const latest = history[history.length - 1];
  const canCreate =
    o.status === "toReconcile" && (!latest || latest.state !== "待确认");
  const { seq, no } = nextStatementNo(o);
  const orderAmount = saleAmount(o);
  const lines = orderLines(o);

  const rows: LineRow[] = lines.map((l) => {
    const done = reconciledQty(o, l.code);
    return { ...l, done, remain: Math.max(0, l.quantity - done) };
  });
  const allDone = rows.every((r) => r.remain === 0);

  const [creating, setCreating] = useState(
    canCreate &&
      !allDone &&
      (!latest || latest.state === "有异议" || history.length > 0),
  );
  const initialCycle: StatementCycle = latest?.cycle ?? "一次性";
  const [cycle, setCycle] = useState<StatementCycle>(initialCycle);
  const [range, setRange] = useState<PeriodRange>(() =>
    defaultRange(initialCycle, latest),
  );
  const [periodText, setPeriodText] = useState(() =>
    periodLabel(initialCycle, defaultRange(initialCycle, latest)),
  );
  const [qty, setQty] = useState<Record<string, string>>(() =>
    Object.fromEntries(rows.map((r) => [r.code, String(r.remain)])),
  );
  const [freightIncluded, setFreightIncluded] = useState(seq === 1 || allDone);
  const oneOff = cycle === "一次性";
  const quarterly = cycle === "按季度";
  const custom = cycle === "自定义";
  /** 已发出过分期对账单后，对账方式随首期固定，不可再切换 */
  const cycleLocked = history.length > 0 && !!latest?.cycle;
  /** 按月沿用可编辑文本，其余方式由起止日期推导 */
  const period = cycle === "按月" ? periodText : periodLabel(cycle, range);
  const minCustomStart = latest?.periodEnd
    ? addDays(latest.periodEnd, 1)
    : undefined;
  const rangeError = custom
    ? !range.start || !range.end
      ? "请填写周期开始与结束日期"
      : range.end < range.start
        ? "结束日期不能早于开始日期"
        : minCustomStart && range.start < minCustomStart
          ? `开始日期不能早于上一期结束次日（${minCustomStart}）`
          : range.end > TODAY
            ? "结束日期不能晚于今天"
            : undefined
    : undefined;
  const [contact, setContact] = useState(latest?.contact ?? "");
  const [phone, setPhone] = useState(latest?.phone ?? "");
  const [settleDue, setSettleDue] = useState("");
  const [note, setNote] = useState("");
  const [attachment, setAttachment] = useState("");
  const contactOk = contact.trim().length > 0;
  const phoneOk = /^1\d{2}\s?\d{4}\s?\d{4}$/.test(phone.trim());

  const draftLines: StatementLine[] = rows
    .map((r) => ({ code: r.code, quantity: Number(qty[r.code]) || 0 }))
    .filter((l) => l.quantity > 0);
  const goodsTotal = rows.reduce(
    (s, r) => s + (Number(qty[r.code]) || 0) * r.unitPrice,
    0,
  );
  const freightPart = freightIncluded ? o.freight : 0;
  const amountNum = goodsTotal + freightPart;
  const overflow = rows.some((r) => (Number(qty[r.code]) || 0) > r.remain);
  const valid =
    draftLines.length > 0 &&
    amountNum > 0 &&
    period.trim() &&
    !overflow &&
    !rangeError &&
    contactOk &&
    phoneOk;
  const isLastPeriod = rows.every(
    (r) => (Number(qty[r.code]) || 0) >= r.remain,
  );

  const fillRemain = () =>
    setQty(Object.fromEntries(rows.map((r) => [r.code, String(r.remain)])));

  const applyCycle = (c: StatementCycle) => {
    const r = defaultRange(c, latest);
    setCycle(c);
    setRange(r);
    setPeriodText(periodLabel(c, r));
  };

  const changeCycle = (c: StatementCycle) => {
    if (cycleLocked) return;
    applyCycle(c);
    if (c === "一次性") {
      fillRemain();
      setFreightIncluded(o.freight > 0);
    }
  };

  const resetForm = () => {
    applyCycle(initialCycle);
    setQty(Object.fromEntries(rows.map((r) => [r.code, String(r.remain)])));
    setFreightIncluded(seq === 1);
    setContact(latest?.contact ?? "");
    setPhone(latest?.phone ?? "");
    setSettleDue("");
    setNote("");
    setAttachment("");
  };

  const confirmed = history.filter((s) => s.state === "已确认");
  const confirmedAmount = confirmed.reduce((s, x) => s + x.amount, 0);
  const summaryRows: [string, React.ReactNode][] = [
    ["履约方式", o.payTerm],
    ["对账状态", o.reconcile ?? "—"],
    [
      "上架单",
      <span key="ln" className="font-mono text-xs">
        {[...new Set(lines.map((l) => l.listingNo).filter(Boolean))].join(
          "、",
        ) || "—"}
      </span>,
    ],
    ["对账方式", latest?.cycle ?? (creating ? cycle : "—")],
    ...(latest?.periodStart && latest.periodEnd
      ? ([
          [
            "上期周期",
            <span key="p" className="text-xs tabular-nums">
              {fmtDate(latest.periodStart)} ~ {fmtDate(latest.periodEnd)}
            </span>,
          ],
        ] as [string, React.ReactNode][])
      : []),
    ["累计对账期数", `${history.length} 期`],
    ["买方已确认", `${confirmed.length} 期`],
    [
      "最新对账单",
      latest ? (
        <span key="n" className="font-mono text-xs">
          {latest.no}
        </span>
      ) : (
        "—"
      ),
    ],
    ["最新状态", latest ? <StatementTag key="s" state={latest.state} /> : "—"],
  ];

  return (
    <div className="flex flex-col gap-4">
      <PageBar
        title="对账"
        order={o}
        onBack={onBack}
        extra={
          !creating && canCreate && !allDone ? (
            <Button
              size="sm"
              className={PRIMARY_BTN}
              onClick={() => {
                resetForm();
                setCreating(true);
              }}
            >
              <Plus data-icon="inline-start" />
              {oneOff && seq === 1 ? "创建对账单" : `创建第 ${seq} 期对账单`}
            </Button>
          ) : null
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-4">
          <OrderInfoCard order={o} />

          {creating && (
            <Card
              title={
                oneOff ? "创建对账单 · 一次性对账" : `创建对账单 · 第 ${seq} 期`
              }
              extra={
                <span className="flex items-center gap-2 text-xs text-muted-foreground">
                  {confirmed.length > 0 && (
                    <span className="flex items-center gap-1 text-emerald-700">
                      <CheckCircle2 className="size-3.5" />前 {confirmed.length}{" "}
                      期已确认
                    </span>
                  )}
                  <span className="font-mono">{no}</span>
                </span>
              }
            >
              {latest?.state === "有异议" && (
                <div className="flex items-start gap-2 rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  <FileText className="mt-0.5 size-3.5 shrink-0" />
                  <span>
                    上一期（{latest.no}）买方提出异议：{latest.reply}
                    。请根据异议调整后重新创建对账单。
                  </span>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <DialogField
                  label="对账方式"
                  required
                  hint={
                    cycleLocked
                      ? `首期已按「${cycle}」对账，后续各期沿用该方式`
                      : cycleHint[cycle]
                  }
                >
                  <div
                    role="radiogroup"
                    aria-label="对账方式"
                    className="grid grid-cols-4 gap-2"
                  >
                    {statementCycles.map((c) => (
                      <button
                        key={c}
                        type="button"
                        role="radio"
                        aria-checked={cycle === c}
                        disabled={cycleLocked && cycle !== c}
                        onClick={() => changeCycle(c)}
                        className={cn(
                          "h-9 rounded border text-sm transition-colors",
                          cycle === c
                            ? "border-[#1890ff] bg-[#1890ff]/5 font-medium text-[#1890ff]"
                            : "border-border bg-background text-muted-foreground hover:border-[#1890ff]/50 hover:text-foreground",
                          cycleLocked &&
                            cycle !== c &&
                            "cursor-not-allowed opacity-50 hover:border-border hover:text-muted-foreground",
                        )}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </DialogField>
                {oneOff && (
                  <DialogField
                    label="对账范围"
                    hint="一次性对账覆盖订单全部商品数量，无需分期"
                  >
                    <div className="flex h-9 items-center justify-between rounded border border-border bg-muted/40 px-3 text-sm">
                      <span className="text-xs text-muted-foreground">
                        全部未对账数量
                      </span>
                      <span className="tabular-nums">{period}</span>
                    </div>
                  </DialogField>
                )}
                {cycle === "按月" && (
                  <DialogField
                    label="所属期 / 范围"
                    required
                    hint={`${fmtDate(range.start)} ~ ${fmtDate(range.end)}，可手动修改所属期名称`}
                  >
                    <DialogInput
                      label="所属期"
                      value={periodText}
                      onChange={setPeriodText}
                    />
                  </DialogField>
                )}
                {quarterly && (
                  <DialogField
                    label="所属季度"
                    required
                    hint={`${period}：${fmtDate(range.start)} ~ ${fmtDate(range.end)}`}
                  >
                    <div className="flex h-9 items-center justify-between rounded border border-border bg-muted/40 px-3 text-sm">
                      <span className="text-xs text-muted-foreground">
                        第 {seq} 期
                      </span>
                      <span className="tabular-nums">
                        {quarterOf(range.start).year} Q
                        {quarterOf(range.start).q}
                      </span>
                    </div>
                  </DialogField>
                )}
                {custom && (
                  <DialogField
                    label="对账周期"
                    required
                    hint={rangeError ? undefined : `第 ${seq} 期：${period}`}
                  >
                    <div className="flex h-9 items-center justify-between rounded border border-border bg-muted/40 px-3 text-sm">
                      <span className="text-xs text-muted-foreground">
                        自定义起止
                      </span>
                      <span className="tabular-nums">
                        {range.start && range.end
                          ? `${fmtDate(range.start)} ~ ${fmtDate(range.end)}`
                          : "—"}
                      </span>
                    </div>
                  </DialogField>
                )}
              </div>

              {quarterly && (
                <DialogField
                  label="选择季度"
                  hint="已对账的季度不可重复选择；绿色为已完成期次，当前季度可按截至目前到货对账"
                >
                  <QuarterPicker
                    value={quarterOf(range.start)}
                    history={history}
                    orderStart={o.createdAt.slice(0, 10)}
                    onChange={(q) => {
                      const r = quarterRange(q);
                      setRange(r);
                      setPeriodText(periodLabel("按季度", r));
                    }}
                  />
                </DialogField>
              )}

              {custom && (
                <DialogField label="设置周期起止">
                  <CustomRangeEditor
                    range={range}
                    history={history}
                    error={rangeError}
                    onChange={setRange}
                  />
                </DialogField>
              )}

              {oneOff && (
                <OneOffOverview
                  rows={rows}
                  goodsTotal={goodsTotal}
                  freight={o.freight}
                  total={amountNum}
                  contractNo={o.contractNo}
                />
              )}

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">
                    商品明细{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      {oneOff
                        ? `（${rows.length} 项，一次性对账按全部剩余数量）`
                        : `（${rows.length} 项，本次对账数量可编辑）`}
                    </span>
                  </span>
                  {!oneOff && (
                    <div className="flex items-center gap-3 text-xs">
                      <button
                        type="button"
                        className="text-[#1890ff] hover:underline"
                        onClick={fillRemain}
                      >
                        填入全部剩余
                      </button>
                      <button
                        type="button"
                        className="text-muted-foreground hover:text-foreground"
                        onClick={() =>
                          setQty(
                            Object.fromEntries(rows.map((r) => [r.code, "0"])),
                          )
                        }
                      >
                        清零
                      </button>
                    </div>
                  )}
                </div>
                <StatementLinesEditor
                  rows={rows}
                  qty={qty}
                  readOnly={oneOff}
                  onChange={(code, v) => setQty((q) => ({ ...q, [code]: v }))}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <DialogField
                  label="运费"
                  hint={
                    !o.freight
                      ? "本订单免运费"
                      : oneOff
                        ? "一次性对账将运费一并计入"
                        : "运费只计入一期，默认首期收取，末期可勾选补收"
                  }
                >
                  <label
                    className={cn(
                      INPUT_CLS,
                      "flex cursor-pointer items-center justify-between gap-2",
                      !o.freight &&
                        "cursor-default bg-muted/40 text-muted-foreground",
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        className="accent-[#1890ff]"
                        checked={freightIncluded && o.freight > 0}
                        disabled={!o.freight || oneOff}
                        onChange={(e) => setFreightIncluded(e.target.checked)}
                      />
                      本期计入运费
                    </span>
                    <span className="tabular-nums">
                      {o.freight ? fmtMoney(o.freight) : "¥ 0.00"}
                    </span>
                  </label>
                </DialogField>
                <DialogField
                  label={oneOff ? "对账金额" : "本期对账金额"}
                  hint={`货款 ${fmtMoney(goodsTotal)}${freightPart ? ` + 运费 ${fmtMoney(freightPart)}` : ""}`}
                >
                  <div className="flex h-9 items-center justify-between rounded border border-border bg-muted/40 px-3 text-sm">
                    <span className="text-xs text-muted-foreground">
                      自动计算
                    </span>
                    <span className="font-semibold tabular-nums">
                      {fmtMoney(amountNum)}
                    </span>
                  </div>
                </DialogField>
                <DialogField label="订单金额">
                  <div className="flex h-9 items-center justify-between rounded border border-border bg-muted/40 px-3 text-sm tabular-nums">
                    <span className="text-xs text-muted-foreground">
                      含运费
                    </span>
                    <span>{fmtMoney(orderAmount)}</span>
                  </div>
                </DialogField>
              </div>

              <div className="flex flex-col gap-3 border-t border-border pt-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-medium">对账信息</span>
                  <span className="text-xs text-muted-foreground">
                    随对账单一并发送给买方，便于买方核对与安排付款
                  </span>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <DialogField label="联系人" required>
                    <input
                      aria-label="对账联系人"
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder="负责本单对账的联系人姓名"
                      className={INPUT_CLS}
                    />
                  </DialogField>
                  <DialogField
                    label="联系电话"
                    required
                    hint={
                      phone && !phoneOk ? "请输入 11 位手机号" : undefined
                    }
                  >
                    <input
                      aria-label="对账联系电话"
                      value={phone}
                      inputMode="tel"
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="请输入手机号"
                      className={cn(
                        INPUT_CLS,
                        phone && !phoneOk && "border-red-400",
                      )}
                    />
                  </DialogField>
                  <div className="sm:col-span-2">
                    <DialogField
                      label="结算期限"
                      hint="选填。买方应于该日期前完成付款，可选快捷日期或自行选择"
                    >
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <input
                          type="date"
                          aria-label="结算期限"
                          value={settleDue}
                          min={TODAY}
                          onChange={(e) => setSettleDue(e.target.value)}
                          className={cn(INPUT_CLS, "tabular-nums sm:w-48")}
                        />
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="text-muted-foreground">快捷：</span>
                          {SETTLE_DUE_PRESETS.map((p) => {
                            const d = addDays(TODAY, p.days);
                            return (
                              <button
                                key={p.days}
                                type="button"
                                onClick={() => setSettleDue(d)}
                                className={cn(
                                  "rounded border px-2 py-1 transition-colors",
                                  settleDue === d
                                    ? "border-[#1890ff] bg-[#1890ff]/10 text-[#1890ff]"
                                    : "border-border text-muted-foreground hover:border-[#1890ff] hover:text-[#1890ff]",
                                )}
                              >
                                {p.label}
                              </button>
                            );
                          })}
                          {settleDue && (
                            <button
                              type="button"
                              onClick={() => setSettleDue("")}
                              className="text-muted-foreground hover:text-foreground"
                            >
                              清除
                            </button>
                          )}
                        </div>
                      </div>
                    </DialogField>
                  </div>
                  <DialogField
                    label="对账附件"
                    hint="对账明细表、签收单等，支持 PDF / XLSX / 图片"
                  >
                    {attachment ? (
                      <div className="flex h-9 items-center justify-between rounded border border-border bg-background px-3 text-sm">
                        <span className="flex min-w-0 items-center gap-2">
                          <Paperclip className="size-4 shrink-0 text-muted-foreground" />
                          <span className="truncate">{attachment}</span>
                        </span>
                        <button
                          type="button"
                          className="text-xs text-muted-foreground hover:text-foreground"
                          onClick={() => setAttachment("")}
                        >
                          移除
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setAttachment(`${no}-对账明细.xlsx`)}
                        className={cn(
                          INPUT_CLS,
                          "flex items-center justify-center gap-2 border-dashed text-muted-foreground hover:border-[#1890ff] hover:text-[#1890ff]",
                        )}
                      >
                        <Upload className="size-4" />
                        上传附件
                      </button>
                    )}
                  </DialogField>
                  <DialogField label="对账说明">
                    <textarea
                      aria-label="对账说明"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      rows={3}
                      placeholder="说明本期对账的计算依据、数量差异、运费承担等"
                      className={TEXTAREA_CLS}
                    />
                  </DialogField>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-border pt-4">
                <span className="text-xs text-muted-foreground">
                  {overflow ? (
                    <span className="text-red-600">
                      存在超出剩余可对账数量的商品，请调整
                    </span>
                  ) : oneOff ? (
                    "一次性对账：发送后订单商品全部对账完毕，不再分期"
                  ) : isLastPeriod ? (
                    "本期对账后订单商品将全部对账完毕"
                  ) : (
                    "本期对账后仍有剩余数量，可继续创建下一期"
                  )}
                </span>
                <span className="flex items-center gap-2">
                  {history.length > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCreating(false)}
                    >
                      取消
                    </Button>
                  )}
                  <Button
                    size="sm"
                    className={PRIMARY_BTN}
                    disabled={!valid}
                    onClick={() => {
                      onCreate({
                        no,
                        amount: amountNum,
                        cycle,
                        period: period.trim(),
                        periodStart: oneOff ? undefined : range.start,
                        periodEnd: oneOff ? undefined : range.end,
                        lines: draftLines,
                        contact: contact.trim(),
                        phone: phone.trim(),
                        settleDue: settleDue.trim(),
                        note: note.trim(),
                        attachment,
                      });
                      setCreating(false);
                    }}
                  >
                    {oneOff
                      ? "发送对账单给买方"
                      : `发送第 ${seq} 期对账单给买方`}
                  </Button>
                </span>
              </div>
            </Card>
          )}

          <Card
            title="历史对账记录"
            extra={
              <span className="text-xs text-muted-foreground">
                共 {history.length} 期 · 买方已确认 {confirmed.length} 期 ·
                已确认金额 {fmtMoney(confirmedAmount)}
              </span>
            }
          >
            <StatementHistory statements={history} lines={lines} />
          </Card>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card title="对账摘要">
            <InfoGrid cols={2} rows={summaryRows} />
            <div className="flex flex-col gap-2 border-t border-border pt-3">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-muted-foreground">订单金额</span>
                <span className="text-sm tabular-nums">
                  {fmtMoney(orderAmount)}
                </span>
              </div>
              {goodsTax(o) > 0 && (
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-muted-foreground">
                    其中税额
                  </span>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {fmtMoney(goodsTax(o))}
                  </span>
                </div>
              )}
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-muted-foreground">
                  已确认对账金额
                </span>
                <span className="text-sm tabular-nums">
                  {fmtMoney(confirmedAmount)}
                </span>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-muted-foreground">
                  {creating
                    ? oneOff
                      ? "本次对账金额"
                      : `本期（第 ${seq} 期）对账金额`
                    : "最新对账金额"}
                </span>
                <span className="text-lg font-semibold tabular-nums">
                  {fmtMoney(creating ? amountNum : (latest?.amount ?? 0))}
                </span>
              </div>
            </div>
            <div className="flex flex-col gap-2 border-t border-border pt-3">
              <span className="text-xs font-medium">商品对账进度</span>
              <ProgressList rows={rows} />
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {allDone
                ? "订单全部商品均已完成对账。"
                : canCreate
                  ? "对账单发送后买方可「确认对账」或「提出异议」。按月 / 按季度分期对账时，每期只对本期数量，买方确认后可继续创建下一期。"
                  : latest?.state === "待确认"
                    ? "最新一期对账单正等待买方确认，确认或提出异议后可继续操作。"
                    : "当前订单不在对账环节，仅可查看历史对账记录。"}
            </p>
            <Button variant="outline" onClick={onBack}>
              返回列表
            </Button>
          </Card>
        </aside>
      </div>
    </div>
  );
}
