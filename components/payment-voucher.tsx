"use client";

import { useId, useRef, useState } from "react";
import { FileImage, FileText, Trash2, Upload, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { nowStamp } from "@/components/orders-shared";
import type { PaymentVoucher } from "@/lib/orders-data";

const ACCEPT = "image/png,image/jpeg,image/webp,application/pdf";
const MAX_SIZE = 10 * 1024 * 1024;

export function fmtFileSize(bytes?: number) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const isImage = (v: PaymentVoucher) => !/\.pdf$/i.test(v.name);

/** 线下支付凭证上传：银行回单 / 转账截图 / 承兑汇票扫描件 */
export function VoucherUpload({
  value,
  onChange,
  hint = "支持 JPG / PNG / PDF，单个文件不超过 10MB；请上传清晰完整的银行回单或转账截图。",
}: {
  value: PaymentVoucher | null;
  onChange: (v: PaymentVoucher | null) => void;
  hint?: string;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const accept = (file: File | undefined) => {
    if (!file) return;
    if (!ACCEPT.split(",").includes(file.type)) {
      setError("仅支持 JPG、PNG、WEBP 图片或 PDF 文件");
      return;
    }
    if (file.size > MAX_SIZE) {
      setError("文件超过 10MB，请压缩后重新上传");
      return;
    }
    setError(null);
    if (value) URL.revokeObjectURL(value.url);
    onChange({
      name: file.name,
      url: URL.createObjectURL(file),
      size: file.size,
      uploadedAt: nowStamp(),
    });
  };

  const clear = () => {
    if (value?.url.startsWith("blob:")) URL.revokeObjectURL(value.url);
    onChange(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={ACCEPT}
        className="sr-only"
        onChange={(e) => accept(e.target.files?.[0])}
      />
      {value ? (
        <div className="flex items-center gap-3 rounded-md border border-border bg-card p-3">
          <VoucherThumb voucher={value} className="size-16" />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="truncate text-sm font-medium">{value.name}</span>
            <span className="text-xs text-muted-foreground">
              {[fmtFileSize(value.size), value.uploadedAt && `上传于 ${value.uploadedAt}`]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <label
              htmlFor={inputId}
              className="cursor-pointer rounded px-2 py-1 text-xs text-[#1890ff] hover:bg-[#1890ff]/10"
            >
              重新上传
            </label>
            <button
              type="button"
              onClick={clear}
              aria-label="删除凭证"
              className="rounded p-1.5 text-muted-foreground hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      ) : (
        <label
          htmlFor={inputId}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            accept(e.dataTransfer.files?.[0]);
          }}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed px-4 py-6 text-center transition-colors",
            dragging
              ? "border-[#1890ff] bg-[#1890ff]/5"
              : "border-border bg-muted/30 hover:border-[#1890ff] hover:bg-[#1890ff]/5",
          )}
        >
          <span className="flex size-9 items-center justify-center rounded-full bg-[#1890ff]/10 text-[#1890ff]">
            <Upload className="size-4" aria-hidden />
          </span>
          <span className="text-sm">
            点击上传支付凭证，或将文件拖拽到此处
          </span>
          <span className="text-xs text-muted-foreground">{hint}</span>
        </label>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

export function VoucherThumb({
  voucher,
  className,
}: {
  voucher: PaymentVoucher;
  className?: string;
}) {
  return isImage(voucher) ? (
    // eslint-disable-next-line @next/next/no-img-element -- 凭证为用户上传的本地 blob / 静态文件
    <img
      src={voucher.url}
      alt={`支付凭证 ${voucher.name}`}
      className={cn("shrink-0 rounded border border-border object-cover", className)}
    />
  ) : (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded border border-border bg-muted text-muted-foreground",
        className,
      )}
      aria-label="PDF 凭证"
    >
      <FileText className="size-6" aria-hidden />
    </span>
  );
}

/** 只读展示：收款方核对 / 详情页查看 */
export function VoucherPreview({
  voucher,
  size = "md",
}: {
  voucher?: PaymentVoucher;
  size?: "sm" | "md";
}) {
  if (!voucher)
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-amber-700">
        <FileImage className="size-3.5" aria-hidden />
        未上传凭证
      </span>
    );
  if (size === "sm")
    return (
      <a
        href={voucher.url}
        target="_blank"
        rel="noreferrer"
        className="inline-flex max-w-full items-center gap-1.5 text-xs text-[#1890ff] hover:underline"
      >
        <VoucherThumb voucher={voucher} className="size-6" />
        <span className="truncate">{voucher.name}</span>
      </a>
    );
  return (
    <div className="flex items-start gap-3">
      <a href={voucher.url} target="_blank" rel="noreferrer" aria-label="查看大图">
        <VoucherThumb voucher={voucher} className="size-28 object-contain bg-muted/40" />
      </a>
      <div className="flex min-w-0 flex-col gap-1 text-xs">
        <span className="truncate text-sm font-medium">{voucher.name}</span>
        <span className="text-muted-foreground">
          {[fmtFileSize(voucher.size), voucher.uploadedAt && `上传于 ${voucher.uploadedAt}`]
            .filter(Boolean)
            .join(" · ")}
        </span>
        <a
          href={voucher.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex w-fit items-center gap-1 text-[#1890ff] hover:underline"
        >
          <ExternalLink className="size-3.5" aria-hidden />
          查看原件
        </a>
      </div>
    </div>
  );
}
