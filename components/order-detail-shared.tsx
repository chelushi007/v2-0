"use client";

import { useState } from "react";
import { ArrowLeft, ChevronDown, ChevronRight, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Tag } from "@/components/goods-list";
import type { ActionDef } from "@/components/orders-shared";

/** 详情页从列表注入的操作定义与分发器：各页签按环节挑选对应操作，点击后与列表「操作」列走同一流程 */
export type DetailActionProps<T> = {
  actionDefs?: ActionDef<T>[];
  onAction?: (a: ActionDef<T>) => void;
};

export function pickActions<T>(defs: ActionDef<T>[] | undefined, ids: readonly string[]) {
  return (defs ?? []).filter((a) => ids.includes(a.id));
}

const PRIMARY = "bg-[#1890ff] text-white hover:bg-[#1890ff]/90";

export function ActionButtons<T>({
  actions,
  onAction,
  size = "sm",
  className,
}: {
  actions: ActionDef<T>[];
  onAction?: (a: ActionDef<T>) => void;
  size?: "sm" | "xs";
  className?: string;
}) {
  if (!actions.length || !onAction) return null;
  return (
    <span className={cn("flex flex-wrap items-center justify-end gap-2", className)}>
      {actions.map((a) => (
        <Button
          key={a.id}
          type="button"
          size="sm"
          variant={a.tone === "primary" ? "default" : "outline"}
          className={cn(
            size === "xs" ? "h-7 px-2 text-xs" : "h-8 text-xs",
            a.tone === "primary" && PRIMARY,
            a.tone === "danger" &&
              "border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700",
          )}
          onClick={() => onAction(a)}
        >
          {a.label}
        </Button>
      ))}
    </span>
  );
}

/** 页签内单据详情页头：返回列表 + 单据标题，详情在当前页面打开 */
export function DocPageBar({
  title,
  subtitle,
  onBack,
  children,
}: {
  title: string;
  subtitle?: React.ReactNode;
  onBack: () => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
      <div className="flex min-w-0 items-center gap-3">
        <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={onBack}>
          <ArrowLeft data-icon="inline-start" />
          返回列表
        </Button>
        <div className="flex min-w-0 flex-col">
          <span className="text-sm font-medium">{title}</span>
          {subtitle && <span className="text-xs text-muted-foreground">{subtitle}</span>}
        </div>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

/** 页签头：左侧环节名与状态摘要，右侧为当前角色可执行的操作 */
export function TabHeader({
  title,
  summary,
  children,
}: {
  title: string;
  summary?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <h3 className="text-sm font-medium">{title}</h3>
        {summary && (
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {summary}
          </span>
        )}
      </span>
      {children}
    </header>
  );
}

/** 分组标题：用于「基础信息 / 商品信息」等信息分区 */
export function GroupTitle({
  title,
  extra,
}: {
  title: string;
  extra?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h3 className="flex items-center gap-2 text-sm font-medium">
        <span aria-hidden className="h-3.5 w-0.5 rounded bg-[#1890ff]" />
        {title}
      </h3>
      {extra}
    </div>
  );
}

export type InfoItem = {
  label: string;
  value: React.ReactNode;
  /** 占满整行（如地址、备注） */
  wide?: boolean;
};

/** 基础信息网格：带浅色底、每项「标签 + 值」上下排列 */
export function InfoPanel({ items, cols = 4 }: { items: InfoItem[]; cols?: 3 | 4 }) {
  return (
    <dl
      className={cn(
        "grid gap-x-6 gap-y-4 rounded-md border border-border bg-muted/20 px-4 py-4 text-sm",
        cols === 4 ? "grid-cols-2 md:grid-cols-3 xl:grid-cols-4" : "grid-cols-2 md:grid-cols-3",
      )}
    >
      {items.map((it) => (
        <div
          key={it.label}
          className={cn("flex min-w-0 flex-col gap-1", it.wide && "col-span-2 md:col-span-3 xl:col-span-full")}
        >
          <dt className="text-xs text-muted-foreground">{it.label}</dt>
          <dd className="min-w-0 break-words" title={typeof it.value === "string" ? it.value : undefined}>
            {it.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export type DetailColumn<R> = {
  key: string;
  label: React.ReactNode;
  align?: "left" | "right" | "center";
  width?: string;
  render: (row: R, index: number) => React.ReactNode;
};

/**
 * 详情页通用表格（对账单 / 发货单 / 支付记录等）。
 * 支持展开行显示完整单据（保留原有单据卡片与下载能力），操作列由调用方渲染。
 */
export function DetailTable<R>({
  columns,
  rows,
  rowKey,
  expand,
  onDetail,
  defaultExpandedKey,
  empty,
  footer,
}: {
  columns: DetailColumn<R>[];
  rows: R[];
  rowKey: (row: R) => string;
  /** 展开行内容；提供后自动在操作列前追加「详情」切换 */
  expand?: (row: R) => React.ReactNode;
  /** 在当前页面打开单据详情（替代行内展开）；提供后操作列追加「详情」入口 */
  onDetail?: (row: R) => void;
  defaultExpandedKey?: string | null;
  empty?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const [open, setOpen] = useState<string | null>(defaultExpandedKey ?? null);
  const hasDetail = Boolean(expand || onDetail);
  const last = columns[columns.length - 1];
  const actionCol = last && last.label === "操作" ? last : undefined;
  const bodyCols = actionCol ? columns.slice(0, -1) : columns;
  const hasTrailing = Boolean(actionCol || hasDetail);
  const span = bodyCols.length + 1 + (hasTrailing ? 1 : 0);
  const stickyCls = "sticky right-0 z-[1] border-l border-border shadow-[-8px_0_12px_-10px_rgba(0,0,0,0.25)]";
  const alignCls = (a?: DetailColumn<R>["align"]) =>
    a === "right" ? "text-right" : a === "center" ? "text-center" : "text-left";
  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <table className="w-full min-w-[600px] border-collapse text-sm">
        <thead>
          <tr className="bg-muted/40 text-xs text-muted-foreground">
            <th scope="col" className="w-12 whitespace-nowrap px-3 py-2 text-center font-normal">
              序号
            </th>
            {bodyCols.map((c) => (
              <th
                key={c.key}
                scope="col"
                style={c.width ? { width: c.width } : undefined}
                className={cn("whitespace-nowrap px-3 py-2 font-normal", alignCls(c.align))}
              >
                {c.label}
              </th>
            ))}
            {hasTrailing && (
              <th
                scope="col"
                style={actionCol?.width ? { width: actionCol.width } : undefined}
                className={cn(stickyCls, "whitespace-nowrap bg-[#f5f6f8] px-3 py-2 text-right font-normal")}
              >
                操作
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={span} className="px-3 py-8 text-center text-sm text-muted-foreground">
                {empty ?? "暂无数据"}
              </td>
            </tr>
          )}
          {rows.map((r, i) => {
            const k = rowKey(r);
            const expanded = open === k;
            return (
              <FragmentRow key={k}>
                <tr className={cn("border-t border-border", expanded && "bg-muted/10")}>
                  <td className="px-3 py-2.5 text-center align-middle text-xs tabular-nums text-muted-foreground">{i + 1}</td>
                  {bodyCols.map((c) => (
                    <td key={c.key} className={cn("px-3 py-2.5 align-middle", alignCls(c.align))}>
                      {c.render(r, i)}
                    </td>
                  ))}
                  {hasTrailing && (
                    <td className={cn(stickyCls, "px-3 py-2.5 text-right align-middle", expanded ? "bg-[#f7f8fa]" : "bg-card")}>
                      <span className="inline-flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
                        {actionCol?.render(r, i)}
                        {onDetail ? (
                          <button
                            type="button"
                            onClick={() => onDetail(r)}
                            className="inline-flex items-center gap-0.5 text-xs text-[#1890ff] hover:underline"
                          >
                            详情
                            <ChevronRight className="size-3" />
                          </button>
                        ) : expand ? (
                          <button
                            type="button"
                            aria-expanded={expanded}
                            onClick={() => setOpen(expanded ? null : k)}
                            className="inline-flex items-center gap-0.5 text-xs text-[#1890ff] hover:underline"
                          >
                            {expanded ? "收起" : "详情"}
                            {expanded ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
                          </button>
                        ) : null}
                      </span>
                    </td>
                  )}
                </tr>
                {expand && expanded && (
                  <tr className="border-t border-dashed border-border bg-muted/10">
                    <td colSpan={span} className="px-3 py-3">
                      {expand(r)}
                    </td>
                  </tr>
                )}
              </FragmentRow>
            );
          })}
        </tbody>
        {footer && (
          <tfoot>
            <tr className="border-t border-border bg-muted/20 text-xs text-muted-foreground">
              <td colSpan={span} className="px-3 py-2">
                {footer}
              </td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

function FragmentRow({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

export type StateTone = "good" | "warn" | "bad" | "info" | "muted";

const toneClass: Record<StateTone, string> = {
  good: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  warn: "bg-amber-50 text-amber-700 ring-amber-200",
  bad: "bg-red-50 text-red-700 ring-red-200",
  info: "bg-sky-50 text-sky-700 ring-sky-200",
  muted: "bg-muted text-muted-foreground ring-border",
};

export function StateTag({ tone = "muted", children }: { tone?: StateTone; children: React.ReactNode }) {
  return <Tag className={cn("whitespace-nowrap", toneClass[tone])}>{children}</Tag>;
}

/** 单据编号链接：点击在当前页面打开该单据详情 */
export function DocLink({ children, onClick, className }: { children: React.ReactNode; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("font-mono text-xs text-[#1890ff] hover:underline", className)}
    >
      {children}
    </button>
  );
}

export function Mono({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("font-mono text-xs", className)}>{children}</span>;
}

/** 空态：无单据时的提示，右侧可带操作 */
export function EmptyState({ text, action }: { text: string; action?: React.ReactNode }) {
  return (
    <div className="flex h-32 flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border text-sm text-muted-foreground">
      <span>{text}</span>
      {action}
    </div>
  );
}
