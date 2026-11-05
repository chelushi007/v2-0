"use client";

import type { RefObject } from "react";
import { Download } from "lucide-react";

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * 把单据卡片的内容导出为可打印的 HTML 文件（合同 / 对账单 / 发货单等）。
 * 以卡片 DOM 的文本为内容来源，保证下载内容与页面展示一致。
 */
export function downloadDoc(title: string, no: string | undefined, el: HTMLElement | null) {
  const lines = (el?.innerText ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .filter((l) => l !== "下载");
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${escapeHtml(
    title,
  )}${no ? ` ${escapeHtml(no)}` : ""}</title><style>
body{font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;max-width:720px;margin:40px auto;padding:0 24px;color:#111}
h1{font-size:20px;margin:0 0 4px}
.no{font-family:ui-monospace,Menlo,monospace;color:#666;font-size:13px;margin-bottom:24px}
p{margin:0;padding:6px 0;border-bottom:1px solid #eee;font-size:14px;line-height:1.6}
.foot{margin-top:32px;font-size:12px;color:#999}
</style></head><body><h1>${escapeHtml(title)}</h1>${
    no ? `<div class="no">${escapeHtml(no)}</div>` : ""
  }${lines.map((l) => `<p>${escapeHtml(l)}</p>`).join("")}<div class="foot">导出时间 ${new Date().toLocaleString(
    "zh-CN",
  )}</div></body></html>`;
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${title}${no ? `-${no}` : ""}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function DocDownloadButton({
  title,
  no,
  targetRef,
}: {
  title: string;
  no?: string;
  targetRef: RefObject<HTMLElement | null>;
}) {
  return (
    <button
      type="button"
      onClick={() => downloadDoc(title, no, targetRef.current)}
      className="flex items-center gap-1 rounded px-1.5 py-1 text-xs text-[#1890ff] hover:bg-[#1890ff]/10"
      aria-label={`下载${title}${no ? ` ${no}` : ""}`}
    >
      <Download className="size-3.5" aria-hidden />
      下载
    </button>
  );
}
