"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ActionLink, DialogField, DialogInput, Modal, PRIMARY_BTN, Tag } from "@/components/goods-list";
import { OrderTable, PartyCell, Stamp, StatusTabs, Toast, type Column } from "@/components/orders-shared";
import { Grid, MetaTag, OpsFilterPanel } from "@/components/ops-shared";
import { DEMO, TODAY, fmtMoney, type OrderRole } from "@/lib/orders-data";

type InvoiceState = "toApply" | "applied" | "issued";
type InvoiceType = "增值税专用发票" | "增值税普通发票" | "电子普通发票";
type OrderKind = "销售订单" | "租赁订单";
/** issue：我方为开票方（收款方）；receive：我方为受票方（付款方） */
type Direction = "issue" | "receive";

type Invoice = {
  id: string;
  statementNo: string;
  orderId: string;
  orderKind: OrderKind;
  subject: string;
  type: InvoiceType;
  direction: Direction;
  party: string;
  partyRole: string;
  amount: number;
  state: InvoiceState;
  updatedAt: string;
  title?: string;
  taxId?: string;
  email?: string;
  invoiceNo?: string;
  appliedAt?: string;
  issuedAt?: string;
  note?: string;
};

const stateMeta: Record<InvoiceState, { label: string; cls: string }> = {
  toApply: { label: "待开票", cls: "bg-amber-50 text-amber-700 ring-amber-200" },
  applied: { label: "已申请", cls: "bg-sky-50 text-sky-700 ring-sky-200" },
  issued: { label: "已开票", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
};
const stateOrder: InvoiceState[] = ["toApply", "applied", "issued"];
const invoiceTypes: InvoiceType[] = ["增值税专用发票", "增值税普通发票", "电子普通发票"];

const TAX_ID: Record<string, string> = {
  [DEMO.seller]: "91310115MA1K4DEM01",
  [DEMO.buyer]: "91310000MA1FL2DM02",
  [DEMO.provider]: "91310104MA7B9DM03",
};
const taxOf = (name: string) => TAX_ID[name] ?? "91320500MA1N8XYZ9K";

const seed: Record<OrderRole, Invoice[]> = {
  buyer: [
    { id: "FP2024110601", statementNo: "DZ2024102601-02", orderId: "SO2024102601", orderKind: "销售订单", subject: "货款", type: "增值税专用发票", direction: "receive", party: DEMO.seller, partyRole: "商家", amount: 86400, state: "toApply", updatedAt: "2024-11-06 10:12" },
    { id: "FP2024110502", statementNo: "ZJ2024101802-01", orderId: "RO2024101802", orderKind: "租赁订单", subject: "租金", type: "增值税专用发票", direction: "receive", party: DEMO.provider, partyRole: "服务商", amount: 42600, state: "toApply", updatedAt: "2024-11-05 16:40" },
    { id: "FP2024110303", statementNo: "DZ2024102205-01", orderId: "SO2024102205", orderKind: "销售订单", subject: "货款", type: "增值税普通发票", direction: "receive", party: DEMO.seller, partyRole: "商家", amount: 23800, state: "applied", updatedAt: "2024-11-03 09:25", title: DEMO.buyer, taxId: taxOf(DEMO.buyer), email: "finance@demo-group.cn", appliedAt: "2024-11-03 09:25" },
    { id: "FP2024100804", statementNo: "DZ2024100318-01", orderId: "SO2024100318", orderKind: "销售订单", subject: "货款（含运费）", type: "增值税专用发票", direction: "receive", party: DEMO.seller, partyRole: "商家", amount: 169500, state: "issued", updatedAt: "2024-10-08 14:30", title: DEMO.buyer, taxId: taxOf(DEMO.buyer), invoiceNo: "03100024100000318001", appliedAt: "2024-10-07 11:00", issuedAt: "2024-10-08 14:30" },
    { id: "FP2024092805", statementNo: "ZJ2024090611-03", orderId: "RO2024090611", orderKind: "租赁订单", subject: "租金", type: "电子普通发票", direction: "receive", party: DEMO.provider, partyRole: "服务商", amount: 15200, state: "issued", updatedAt: "2024-09-28 17:05", title: DEMO.buyer, taxId: taxOf(DEMO.buyer), invoiceNo: "24312000000090611003", appliedAt: "2024-09-26 10:00", issuedAt: "2024-09-28 17:05" },
  ],
  seller: [
    { id: "FP2024110601", statementNo: "DZ2024102601-02", orderId: "SO2024102601", orderKind: "销售订单", subject: "货款", type: "增值税专用发票", direction: "issue", party: DEMO.buyer, partyRole: "买/租方", amount: 86400, state: "toApply", updatedAt: "2024-11-06 10:12" },
    { id: "FP2024110303", statementNo: "DZ2024102205-01", orderId: "SO2024102205", orderKind: "销售订单", subject: "货款", type: "增值税普通发票", direction: "issue", party: DEMO.buyer, partyRole: "买/租方", amount: 23800, state: "applied", updatedAt: "2024-11-03 09:25", title: DEMO.buyer, taxId: taxOf(DEMO.buyer), email: "finance@demo-group.cn", appliedAt: "2024-11-03 09:25" },
    { id: "FP2024110206", statementNo: "DL2024101509-01", orderId: "SO2024101509", orderKind: "销售订单", subject: "代理货款", type: "增值税专用发票", direction: "issue", party: DEMO.provider, partyRole: "服务商", amount: 58000, state: "applied", updatedAt: "2024-11-02 15:18", title: DEMO.provider, taxId: taxOf(DEMO.provider), appliedAt: "2024-11-02 15:18" },
    { id: "FP2024110107", statementNo: "FW2024101012-01", orderId: "RO2024101012", orderKind: "租赁订单", subject: "服务费", type: "增值税专用发票", direction: "receive", party: DEMO.provider, partyRole: "服务商", amount: 3860, state: "toApply", updatedAt: "2024-11-01 11:40" },
    { id: "FP2024100804", statementNo: "DZ2024100318-01", orderId: "SO2024100318", orderKind: "销售订单", subject: "货款（含运费）", type: "增值税专用发票", direction: "issue", party: DEMO.buyer, partyRole: "买/租方", amount: 169500, state: "issued", updatedAt: "2024-10-08 14:30", title: DEMO.buyer, taxId: taxOf(DEMO.buyer), invoiceNo: "03100024100000318001", appliedAt: "2024-10-07 11:00", issuedAt: "2024-10-08 14:30" },
  ],
  provider: [
    { id: "FP2024110502", statementNo: "ZJ2024101802-01", orderId: "RO2024101802", orderKind: "租赁订单", subject: "租金", type: "增值税专用发票", direction: "issue", party: DEMO.buyer, partyRole: "买/租方", amount: 42600, state: "applied", updatedAt: "2024-11-05 16:40", title: DEMO.buyer, taxId: taxOf(DEMO.buyer), email: "finance@demo-group.cn", appliedAt: "2024-11-05 16:40" },
    { id: "FP2024110107", statementNo: "FW2024101012-01", orderId: "RO2024101012", orderKind: "租赁订单", subject: "服务费", type: "增值税专用发票", direction: "issue", party: DEMO.seller, partyRole: "商家", amount: 3860, state: "toApply", updatedAt: "2024-11-01 11:40" },
    { id: "FP2024110206", statementNo: "DL2024101509-01", orderId: "SO2024101509", orderKind: "销售订单", subject: "代理货款", type: "增值税专用发票", direction: "receive", party: DEMO.seller, partyRole: "商家", amount: 58000, state: "applied", updatedAt: "2024-11-02 15:18", title: DEMO.provider, taxId: taxOf(DEMO.provider), appliedAt: "2024-11-02 15:18" },
    { id: "FP2024103008", statementNo: "DL2024100920-01", orderId: "SO2024100920", orderKind: "销售订单", subject: "代理货款", type: "增值税专用发票", direction: "receive", party: DEMO.seller, partyRole: "商家", amount: 31200, state: "toApply", updatedAt: "2024-10-30 09:50" },
    { id: "FP2024092805", statementNo: "ZJ2024090611-03", orderId: "RO2024090611", orderKind: "租赁订单", subject: "租金", type: "电子普通发票", direction: "issue", party: DEMO.buyer, partyRole: "买/租方", amount: 15200, state: "issued", updatedAt: "2024-09-28 17:05", title: DEMO.buyer, taxId: taxOf(DEMO.buyer), invoiceNo: "24312000000090611003", appliedAt: "2024-09-26 10:00", issuedAt: "2024-09-28 17:05" },
  ],
};

const SELF: Record<OrderRole, string> = { buyer: DEMO.buyer, seller: DEMO.seller, provider: DEMO.provider };

const nowStamp = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${TODAY} ${p(d.getHours())}:${p(d.getMinutes())}`;
};
const mockInvoiceNo = (inv: Invoice) => `2431200000${inv.id.slice(2)}`;

type Filters = { keyword: string; orderKind: string; type: string; direction: string };
const emptyFilters: Filters = { keyword: "", orderKind: "", type: "", direction: "" };
const DIR_LABEL: Record<Direction, string> = { issue: "我方开具", receive: "我方收票" };

function downloadInvoice(inv: Invoice) {
  const lines = [
    `发票号码：${inv.invoiceNo}`,
    `发票类型：${inv.type}`,
    `发票单号：${inv.id}`,
    `结算单：${inv.statementNo}`,
    `订单：${inv.orderId}（${inv.orderKind}）`,
    `开票内容：${inv.subject}`,
    `购方抬头：${inv.title ?? ""}`,
    `纳税人识别号：${inv.taxId ?? ""}`,
    `开票金额：${fmtMoney(inv.amount)}`,
    `开票时间：${inv.issuedAt ?? ""}`,
  ];
  const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `发票_${inv.invoiceNo}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * 发票管理：按结算单维度跟踪开票。
 * 收款方为开票方，付款方为受票方：受票方在「待开票」时申请开票，开票方在「已申请」时开具发票，开具后双方均可下载。
 */
export function InvoiceManagePage({ role }: { role: OrderRole }) {
  const [rows, setRows] = useState<Invoice[]>(() => seed[role]);
  const [draft, setDraft] = useState(emptyFilters);
  const [applied, setApplied] = useState(emptyFilters);
  const [state, setState] = useState<InvoiceState | "">("");
  const [detail, setDetail] = useState<Invoice | null>(null);
  const [applyDlg, setApplyDlg] = useState<Invoice | null>(null);
  const [issueDlg, setIssueDlg] = useState<Invoice | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(t);
  }, [toast]);

  const update = (id: string, patch: Partial<Invoice>) => {
    setRows((list) => list.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    setDetail((d) => (d && d.id === id ? { ...d, ...patch } : d));
  };

  const matches = (x: Invoice) => {
    const q = applied.keyword.trim();
    return (
      (!q || [x.id, x.statementNo, x.orderId, x.party, x.invoiceNo ?? ""].some((v) => v.includes(q))) &&
      (!applied.orderKind || x.orderKind === applied.orderKind) &&
      (!applied.type || x.type === applied.type) &&
      (!applied.direction || DIR_LABEL[x.direction] === applied.direction)
    );
  };
  const base = rows.filter(matches);
  const list = base.filter((x) => !state || x.state === state);

  const ops = (x: Invoice) => (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <ActionLink onClick={() => setDetail(x)}>查看</ActionLink>
      {x.direction === "receive" && x.state === "toApply" && <ActionLink onClick={() => setApplyDlg(x)}>申请开票</ActionLink>}
      {x.direction === "issue" && x.state === "applied" && <ActionLink onClick={() => setIssueDlg(x)}>开具发票</ActionLink>}
      {x.state === "issued" && (
        <ActionLink
          onClick={() => {
            downloadInvoice(x);
            setToast(`已下载发票 ${x.invoiceNo}`);
          }}
        >
          下载
        </ActionLink>
      )}
    </div>
  );

  const columns: Column<Invoice>[] = [
    { key: "seq", label: "序号", width: "56px", render: (x) => <span className="tabular-nums text-muted-foreground">{list.indexOf(x) + 1}</span> },
    { key: "id", label: "发票单号", width: "130px", render: (x) => <span className="font-mono text-xs">{x.id}</span> },
    { key: "statement", label: "结算单", width: "140px", render: (x) => <span className="flex flex-col"><span className="font-mono text-xs">{x.statementNo}</span><span className="text-[11px] text-muted-foreground">{x.subject}</span></span> },
    { key: "order", label: "订单", width: "130px", render: (x) => <span className="font-mono text-xs">{x.orderId}</span> },
    {
      key: "kind",
      label: "订单类型",
      width: "90px",
      render: (x) => <Tag className={x.orderKind === "租赁订单" ? "bg-violet-50 text-violet-700 ring-violet-200" : "bg-sky-50 text-sky-700 ring-sky-200"}>{x.orderKind}</Tag>,
    },
    { key: "type", label: "发票类型", width: "120px", render: (x) => <span className="text-xs">{x.type}</span> },
    {
      key: "party",
      label: "对方",
      width: "minmax(190px,1.4fr)",
      render: (x) => <PartyCell name={x.party} sub={`${x.partyRole} · ${x.direction === "issue" ? "向其开票" : "向我开票"}`} />,
    },
    { key: "amount", label: "开票金额", width: "110px", align: "right", render: (x) => <span className="font-medium tabular-nums">{fmtMoney(x.amount)}</span> },
    { key: "state", label: "开票状态", width: "84px", render: (x) => <MetaTag meta={stateMeta[x.state]} /> },
    { key: "updatedAt", label: "更新时间", width: "100px", render: (x) => <Stamp value={x.updatedAt} /> },
    { key: "ops", label: "操作", width: "140px", render: ops },
  ];

  return (
    <div className="flex flex-col gap-4">
      <OpsFilterPanel
        keyword={draft.keyword}
        keywordLabel="关键字"
        keywordPlaceholder="发票单号 / 结算单 / 订单号 / 对方 / 发票号码"
        onKeyword={(v) => setDraft({ ...draft, keyword: v })}
        selects={[
          { label: "订单类型", value: draft.orderKind, options: ["销售订单", "租赁订单"], onChange: (v) => setDraft({ ...draft, orderKind: v }) },
          { label: "发票类型", value: draft.type, options: [...invoiceTypes], onChange: (v) => setDraft({ ...draft, type: v }) },
          { label: "开票方向", value: draft.direction, options: Object.values(DIR_LABEL), onChange: (v) => setDraft({ ...draft, direction: v }) },
        ]}
        onSearch={() => setApplied(draft)}
        onReset={() => {
          setDraft(emptyFilters);
          setApplied(emptyFilters);
          setState("");
        }}
      />
      <div className="rounded-md border border-border bg-card">
        <StatusTabs
          order={stateOrder}
          meta={stateMeta}
          active={state}
          countOf={(s) => base.filter((x) => !s || x.state === s).length}
          onSelect={setState}
          ariaLabel="开票状态"
        />
        <OrderTable
          columns={columns}
          rows={list}
          minWidth="1320px"
          emptyText="没有符合条件的发票记录"
          footer={
            <>
              <span>共 {list.length} 条</span>
              <span>
                合计开票金额 <span className="font-medium tabular-nums text-foreground">{fmtMoney(list.reduce((s, x) => s + x.amount, 0))}</span>
              </span>
            </>
          }
        />
      </div>

      {detail && (
        <Modal
          title="发票详情"
          titleId="invoice-detail"
          width="max-w-[760px]"
          onClose={() => setDetail(null)}
          footer={
            <>
              {detail.direction === "receive" && detail.state === "toApply" && (
                <Button className={PRIMARY_BTN} onClick={() => setApplyDlg(detail)}>
                  申请开票
                </Button>
              )}
              {detail.direction === "issue" && detail.state === "applied" && (
                <Button className={PRIMARY_BTN} onClick={() => setIssueDlg(detail)}>
                  开具发票
                </Button>
              )}
              {detail.state === "issued" && (
                <Button className={PRIMARY_BTN} onClick={() => { downloadInvoice(detail); setToast(`已下载发票 ${detail.invoiceNo}`); }}>
                  下载发票
                </Button>
              )}
              <Button variant="outline" onClick={() => setDetail(null)}>
                关闭
              </Button>
            </>
          }
        >
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <span className="font-mono text-base font-medium">{detail.id}</span>
              <MetaTag meta={stateMeta[detail.state]} />
              <span className="text-xs text-muted-foreground">{DIR_LABEL[detail.direction]}</span>
            </div>
            <Grid
              rows={[
                ["结算单", <span key="s" className="font-mono text-xs">{detail.statementNo}</span>],
                ["订单", <span key="o" className="font-mono text-xs">{detail.orderId}</span>],
                ["订单类型", detail.orderKind],
                ["开票内容", detail.subject],
                ["开票方", detail.direction === "issue" ? SELF[role] : detail.party],
                ["受票方", detail.direction === "issue" ? detail.party : SELF[role]],
                ["发票类型", detail.type],
                ["开票金额", fmtMoney(detail.amount)],
                ["发票抬头", detail.title ?? "—"],
                ["纳税人识别号", detail.taxId ? <span key="t" className="font-mono text-xs">{detail.taxId}</span> : "—"],
                ["收票邮箱", detail.email ?? "—"],
                ["申请时间", detail.appliedAt ?? "—"],
                ["发票号码", detail.invoiceNo ? <span key="n" className="font-mono text-xs">{detail.invoiceNo}</span> : "未开具"],
                ["开票时间", detail.issuedAt ?? "—"],
                ["备注", detail.note ?? "—"],
              ]}
            />
            <p className="text-xs leading-relaxed text-muted-foreground">
              {detail.state === "toApply"
                ? detail.direction === "receive"
                  ? "结算单已确认，可向对方申请开票。"
                  : "等待对方提交开票申请，申请后可在此开具发票。"
                : detail.state === "applied"
                  ? detail.direction === "issue"
                    ? "对方已提交开票申请，请核对抬头与税号后开具。"
                    : "开票申请已提交，等待对方开具。"
                  : "发票已开具，可下载电子发票。"}
            </p>
          </div>
        </Modal>
      )}

      {applyDlg && (
        <ApplyDialog
          invoice={applyDlg}
          selfName={SELF[role]}
          onClose={() => setApplyDlg(null)}
          onSubmit={(v) => {
            const at = nowStamp();
            update(applyDlg.id, { ...v, state: "applied", appliedAt: at, updatedAt: at });
            setToast(`开票申请已提交，等待${applyDlg.party}开具`);
            setApplyDlg(null);
          }}
        />
      )}
      {issueDlg && (
        <IssueDialog
          invoice={issueDlg}
          onClose={() => setIssueDlg(null)}
          onSubmit={(v) => {
            const at = nowStamp();
            update(issueDlg.id, { ...v, state: "issued", issuedAt: at, updatedAt: at });
            setToast(`发票已开具，已通知${issueDlg.party}`);
            setIssueDlg(null);
          }}
        />
      )}
      <Toast message={toast} />
    </div>
  );
}

function Summary({ invoice: x }: { invoice: Invoice }) {
  return (
    <div className="flex flex-col gap-1 rounded-md bg-muted/40 px-4 py-3 text-sm">
      <span>
        {x.statementNo} · {x.orderKind} {x.orderId}
      </span>
      <span className="text-xs text-muted-foreground">
        {x.subject} · 开票金额 <span className="font-medium tabular-nums text-foreground">{fmtMoney(x.amount)}</span>（按结算单确认金额开具，不可修改）
      </span>
    </div>
  );
}

function TypePicker({ value, onChange }: { value: InvoiceType; onChange: (t: InvoiceType) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="发票类型">
      {invoiceTypes.map((t) => (
        <button
          key={t}
          type="button"
          role="radio"
          aria-checked={value === t}
          onClick={() => onChange(t)}
          className={cn(
            "rounded border px-3 py-1.5 text-sm",
            value === t ? "border-[#1890ff] bg-[#1890ff]/5 text-[#1890ff]" : "border-border text-muted-foreground hover:text-foreground",
          )}
        >
          {t}
        </button>
      ))}
    </div>
  );
}

const TAX_RE = /^[0-9A-Z]{15}$|^[0-9A-Z]{18}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function ApplyDialog({
  invoice: x,
  selfName,
  onClose,
  onSubmit,
}: {
  invoice: Invoice;
  selfName: string;
  onClose: () => void;
  onSubmit: (v: Pick<Invoice, "type" | "title" | "taxId" | "email" | "note">) => void;
}) {
  const [type, setType] = useState<InvoiceType>(x.type);
  const [title, setTitle] = useState(selfName);
  const [taxId, setTaxId] = useState(taxOf(selfName));
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const taxOk = TAX_RE.test(taxId.trim());
  const emailOk = !email.trim() || EMAIL_RE.test(email.trim());
  const ok = title.trim().length > 0 && taxOk && emailOk;
  return (
    <Modal
      title="申请开票"
      titleId="invoice-apply"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            取消
          </Button>
          <Button
            className={PRIMARY_BTN}
            disabled={!ok}
            onClick={() => onSubmit({ type, title: title.trim(), taxId: taxId.trim(), email: email.trim() || undefined, note: note.trim() || undefined })}
          >
            提交申请
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 text-sm">
        <Summary invoice={x} />
        <DialogField label="发票类型" required>
          <TypePicker value={type} onChange={setType} />
        </DialogField>
        <DialogField label="发票抬头" required hint="默认为本单位开票资料">
          <DialogInput label="发票抬头" value={title} onChange={setTitle} placeholder="单位全称" />
        </DialogField>
        <DialogField label="纳税人识别号" required hint="15 或 18 位统一社会信用代码">
          <DialogInput label="纳税人识别号" value={taxId} onChange={(v) => setTaxId(v.toUpperCase())} invalid={taxId.length > 0 && !taxOk} />
        </DialogField>
        <DialogField label="收票邮箱" hint="选填，开具后同步发送电子发票">
          <DialogInput label="收票邮箱" value={email} onChange={setEmail} placeholder="name@company.com" invalid={!emailOk} />
        </DialogField>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs text-muted-foreground">备注</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            maxLength={200}
            placeholder="选填，如需在发票备注栏注明项目名称等"
            className="rounded border border-border bg-background px-3 py-2 text-sm focus:border-[#1890ff] focus:outline-none"
          />
        </label>
        <p className="text-xs leading-relaxed text-muted-foreground">提交后由{x.party}（{x.partyRole}）开具，开具完成后可在此下载发票。</p>
      </div>
    </Modal>
  );
}

function IssueDialog({
  invoice: x,
  onClose,
  onSubmit,
}: {
  invoice: Invoice;
  onClose: () => void;
  onSubmit: (v: Pick<Invoice, "type" | "invoiceNo" | "note">) => void;
}) {
  const [type, setType] = useState<InvoiceType>(x.type);
  const [invoiceNo, setInvoiceNo] = useState(mockInvoiceNo(x));
  const [note, setNote] = useState(x.note ?? "");
  const noOk = /^\d{8,20}$/.test(invoiceNo.trim());
  return (
    <Modal
      title="开具发票"
      titleId="invoice-issue"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            取消
          </Button>
          <Button className={PRIMARY_BTN} disabled={!noOk} onClick={() => onSubmit({ type, invoiceNo: invoiceNo.trim(), note: note.trim() || undefined })}>
            确认开具
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 text-sm">
        <Summary invoice={x} />
        <Grid
          cols={2}
          rows={[
            ["发票抬头", x.title ?? x.party],
            ["纳税人识别号", <span key="t" className="font-mono text-xs">{x.taxId ?? taxOf(x.party)}</span>],
            ["收票邮箱", x.email ?? "—"],
            ["申请时间", x.appliedAt ?? "—"],
          ]}
        />
        <DialogField label="发票类型" required hint="默认按对方申请的类型开具">
          <TypePicker value={type} onChange={setType} />
        </DialogField>
        <DialogField label="发票号码" required hint="8–20 位数字，全电发票为 20 位">
          <DialogInput label="发票号码" value={invoiceNo} onChange={(v) => setInvoiceNo(v.replace(/\s/g, ""))} invalid={invoiceNo.length > 0 && !noOk} />
        </DialogField>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs text-muted-foreground">备注</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            maxLength={200}
            className="rounded border border-border bg-background px-3 py-2 text-sm focus:border-[#1890ff] focus:outline-none"
          />
        </label>
      </div>
    </Modal>
  );
}
