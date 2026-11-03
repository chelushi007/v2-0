"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Download, FileSignature, FileText, Paperclip } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Select } from "@/components/shop-form-fields";
import { ActionLink, DialogField, DialogInput, PRIMARY_BTN, Tag } from "@/components/goods-list";
import { Card, INPUT_CLS, InfoGrid, ModeOption, TEXTAREA_CLS } from "@/components/sale-page-shared";
import {
  FilterPanel,
  FilterRow,
  IdCell,
  KpiStrip,
  MoneyCell,
  OrderTable,
  PartyCell,
  Stamp,
  StatusTabs,
  Timeline,
  Toast,
  emptyBaseFilters,
  type BaseFilters,
  type Column,
  type Kpi,
} from "@/components/orders-shared";
import { TODAY, actorOf, fmtMoney, type OrderRole } from "@/lib/orders-data";
import type { AnyOrder } from "@/lib/settle-data";
import {
  contractActions,
  contractKinds,
  contractStateMeta,
  contractStateOrder,
  contractSummary,
  contractsFor,
  decideRenewal,
  meName,
  requestRenewal,
  signContract,
  terminateContract,
  uploadContractFile,
  useContractVersion,
  type Contract,
  type ContractKind,
  type ContractState,
  type SignMode,
} from "@/lib/contract-data";

type Props = {
  role: OrderRole;
  /** 进入页面时直接打开的合同（来自工作台跳转） */
  initialContractId?: string;
  onOpenOrder: (order: AnyOrder) => void;
};

const ROLE_PARTY_LABEL: Record<OrderRole, string> = {
  seller: "签约对方",
  buyer: "出租 / 出卖方",
  provider: "签约对方",
};

function matchesBase(f: BaseFilters, text: string, party: string, date: string) {
  if (f.keyword && !text.toLowerCase().includes(f.keyword.trim().toLowerCase())) return false;
  if (f.party && party !== f.party) return false;
  const d = date.slice(0, 10);
  if (f.from && d < f.from) return false;
  if (f.to && d > f.to) return false;
  return true;
}

function useToast() {
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(t);
  }, [toast]);
  return [toast, setToast] as const;
}

export function ContractStateTag({ contract: c }: { contract: Contract }) {
  const m = contractStateMeta[c.state];
  return (
    <span className="flex flex-wrap items-center gap-1">
      <Tag className={m.cls}>{m.label}</Tag>
      {c.renewal?.state === "requested" && <Tag className="bg-violet-50 text-violet-700 ring-violet-200">续租申请中</Tag>}
    </span>
  );
}

function OrderKindTag({ order }: { order: AnyOrder }) {
  return (
    <Tag className={order.kind === "rent" ? "bg-violet-50 text-violet-700 ring-violet-200" : "bg-sky-50 text-sky-700 ring-sky-200"}>
      {order.kind === "rent" ? "租赁订单" : "销售订单"}
    </Tag>
  );
}

function dueLabel(c: Contract) {
  if (!c.term) return null;
  if (c.state === "done" || c.state === "terminated") return <span className="text-xs text-muted-foreground">{c.term.end} 止</span>;
  const d = c.dueDays ?? 0;
  const cls = d < 0 ? "text-rose-600" : d <= 7 ? "text-amber-600" : "text-muted-foreground";
  const text = d < 0 ? `逾期 ${-d} 天` : d === 0 ? "今日到期" : `${d} 天后到期`;
  return <span className={cn("text-xs", cls)}>{text}</span>;
}

/* ================= 列表 ================= */

type ContractPage = { kind: "detail" | "sign" | "renew" | "decide" | "upload" | "terminate"; id: string };

export function ContractManagePage({ role, initialContractId, onOpenOrder }: Props) {
  const version = useContractVersion();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 本地操作后重新派生
  const all = useMemo(() => contractsFor(role), [role, version]);
  const [draft, setDraft] = useState<BaseFilters>(emptyBaseFilters);
  const [applied, setApplied] = useState<BaseFilters>(emptyBaseFilters);
  const [kind, setKind] = useState<ContractKind | "">("");
  const [signMode, setSignMode] = useState<SignMode | "">("");
  const [state, setState] = useState<ContractState | "">("");
  const [page, setPage] = useState<ContractPage | null>(initialContractId ? { kind: "detail", id: initialContractId } : null);
  const [toast, setToast] = useToast();
  const by = actorOf[role];
  const pageContract = page ? all.find((c) => c.id === page.id) : undefined;
  const backToDetail = (id: string) => setPage({ kind: "detail", id });

  if (page && pageContract) {
    const c = pageContract;
    if (page.kind === "sign")
      return (
        <SignContractPage
          key={c.id}
          contract={c}
          role={role}
          onBack={() => backToDetail(c.id)}
          onSubmit={(v) => {
            signContract(c, v, by);
            setToast(c.signMode === "线上" ? "电子签署完成，合同已生效" : "已确认线下合同，合同归档生效");
            backToDetail(c.id);
          }}
        />
      );
    if (page.kind === "renew")
      return (
        <RenewPage
          key={c.id}
          contract={c}
          onBack={() => backToDetail(c.id)}
          onSubmit={(v) => {
            requestRenewal(c, v, by);
            setToast("续租申请已提交，等待出租方确认");
            backToDetail(c.id);
          }}
        />
      );
    if (page.kind === "decide")
      return (
        <DecideRenewalPage
          key={c.id}
          contract={c}
          onBack={() => backToDetail(c.id)}
          onSubmit={(approve, note) => {
            decideRenewal(c, approve, note, by);
            setToast(approve ? "已同意续租，合同到期日已更新" : "已拒绝续租申请");
            backToDetail(c.id);
          }}
        />
      );
    if (page.kind === "upload")
      return (
        <UploadFilePage
          key={c.id}
          contract={c}
          onBack={() => backToDetail(c.id)}
          onSubmit={(name) => {
            uploadContractFile(c, { name, url: "#" }, by);
            setToast("合同附件已上传");
            backToDetail(c.id);
          }}
        />
      );
    if (page.kind === "terminate")
      return (
        <TerminatePage
          key={c.id}
          contract={c}
          onBack={() => backToDetail(c.id)}
          onSubmit={(reason) => {
            terminateContract(c, reason, by);
            setToast("合同已终止");
            backToDetail(c.id);
          }}
        />
      );
    return (
      <>
        <ContractDetailPage
          key={c.id}
          contract={c}
          role={role}
          onBack={() => setPage(null)}
          onOpenOrder={() => onOpenOrder(c.order)}
          onAction={(k) => setPage({ kind: k, id: c.id })}
        />
        <Toast message={toast} />
      </>
    );
  }

  const parties = [...new Set(all.map((c) => c.party))];
  const base = all.filter(
    (c) =>
      matchesBase(applied, `${c.id} ${c.order.id} ${c.order.goods.name}`, c.party, c.createdAt) &&
      (!kind || c.kind === kind) &&
      (!signMode || c.signMode === signMode),
  );
  const rows = base.filter((c) => !state || c.state === state);
  const sum = contractSummary(all);

  const kpis: Kpi[] = [
    { label: "履行中合同", value: `${sum.active} 份`, tone: "default" },
    { label: role === "buyer" ? "待我签署" : "待对方签署", value: `${sum.toSign} 份`, tone: sum.toSign > 0 ? "warn" : "default" },
    {
      label: "30 天内到期 / 已逾期",
      value: `${sum.expiring} / ${sum.overdue} 份`,
      tone: sum.overdue > 0 ? "warn" : "default",
    },
    { label: "本月新签", value: `${sum.signedThisMonth} 份`, tone: "good" },
  ];

  const columns: Column<Contract>[] = [
    {
      key: "id",
      label: "合同编号 / 类型",
      width: "minmax(170px,1.2fr)",
      render: (c) => <IdCell id={c.id} sub={`${c.kind} · ${c.signMode}签`} />,
    },
    { key: "orderKind", label: "订单类型", width: "92px", render: (c) => <OrderKindTag order={c.order} /> },
    {
      key: "order",
      label: "关联订单 / 标的",
      width: "minmax(170px,1.4fr)",
      render: (c) => (
        <span className="flex min-w-0 flex-col">
          <span className="font-mono text-xs">{c.order.id}</span>
          <span className="truncate text-xs text-muted-foreground">
            {c.order.goods.name} · {c.order.quantity.toLocaleString()} {c.order.goods.unit}
          </span>
        </span>
      ),
    },
    {
      key: "party",
      label: ROLE_PARTY_LABEL[role],
      width: "minmax(150px,1.2fr)",
      render: (c) => <PartyCell name={c.party} sub={c.order.payTerm} subTone="muted" />,
    },
    {
      key: "amount",
      label: "合同金额",
      width: "120px",
      render: (c) => <MoneyCell main={fmtMoney(c.amount)} sub={c.depositTotal ? `押金 ${fmtMoney(c.depositTotal)}` : undefined} />,
    },
    {
      key: "term",
      label: "租期 / 到期",
      width: "150px",
      render: (c) =>
        c.term ? (
          <span className="flex flex-col">
            <span className="font-mono text-xs">
              {c.term.start} ~ {c.term.end}
            </span>
            {dueLabel(c)}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">一次性交付</span>
        ),
    },
    { key: "state", label: "状态", width: "120px", render: (c) => <ContractStateTag contract={c} /> },
    {
      key: "signed",
      label: "签署时间",
      width: "110px",
      render: (c) => (c.signedAt ? <Stamp value={c.signedAt} /> : <span className="text-xs text-muted-foreground">—</span>),
    },
    {
      key: "actions",
      label: "操作",
      width: "170px",
      render: (c) => {
        const a = contractActions(c, role);
        return (
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <ActionLink onClick={() => setPage({ kind: "detail", id: c.id })}>查看</ActionLink>
            {a.canSign && <ActionLink onClick={() => setPage({ kind: "sign", id: c.id })}>{c.signMode === "线上" ? "签署" : "确认合同"}</ActionLink>}
            {a.canDecideRenewal && <ActionLink onClick={() => setPage({ kind: "decide", id: c.id })}>处理续租</ActionLink>}
            {a.canRenew && (c.state === "expiring" || c.state === "overdue") && (
              <ActionLink onClick={() => setPage({ kind: "renew", id: c.id })}>申请续租</ActionLink>
            )}
            {c.file && <ActionLink onClick={() => undefined}>下载</ActionLink>}
          </span>
        );
      },
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <KpiStrip items={kpis} />
      <FilterPanel
        draft={draft}
        onChange={setDraft}
        onSearch={() => setApplied(draft)}
        onReset={() => {
          setDraft(emptyBaseFilters);
          setApplied(emptyBaseFilters);
          setKind("");
          setSignMode("");
        }}
        keywordLabel="编号"
        keywordPlaceholder="合同编号 / 订单号 / 商品"
        partyLabel={ROLE_PARTY_LABEL[role]}
        partyOptions={parties}
        dateLabel="发起时间"
        extra={
          <>
            <FilterRow label="合同类型">
              <Select label="合同类型" placeholder="全部" value={kind} options={contractKinds} onChange={(v) => setKind(v as ContractKind | "")} />
            </FilterRow>
            <FilterRow label="签署方式">
              <Select label="签署方式" placeholder="全部" value={signMode} options={["线上", "线下"]} onChange={(v) => setSignMode(v as SignMode | "")} />
            </FilterRow>
          </>
        }
      />
      <section className="rounded-md border border-border bg-card">
        <StatusTabs
          order={contractStateOrder}
          meta={contractStateMeta}
          active={state}
          countOf={(s) => (s ? base.filter((c) => c.state === s).length : base.length)}
          onSelect={setState}
          ariaLabel="合同状态"
          right={
            <button type="button" className="inline-flex items-center gap-1 hover:text-foreground">
              <Download className="size-3.5" aria-hidden />
              导出台账
            </button>
          }
        />
        <OrderTable
          columns={columns}
          rows={rows}
          minWidth="1280px"
          emptyText="暂无符合条件的合同"
          footer={
            <span>
              共 {rows.length} 份合同 · 履行中金额合计{" "}
              <span className="font-medium tabular-nums text-foreground">{fmtMoney(sum.activeAmount)}</span>
            </span>
          }
        />
      </section>
      <Toast message={toast} />
    </div>
  );
}

/* ================= 详情（页内打开） ================= */

function ContractPageBar({ title, contract: c, onBack, extra }: { title: string; contract: Contract; onBack: () => void; extra?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft data-icon="inline-start" />
          {title === "合同详情" ? "返回合同列表" : "返回合同详情"}
        </Button>
        <span className="h-4 w-px bg-border" aria-hidden />
        <h1 className="text-base font-semibold">{title}</h1>
        <span className="font-mono text-xs text-muted-foreground">{c.id}</span>
        <ContractStateTag contract={c} />
      </div>
      {extra}
    </div>
  );
}

function clauseSummary(c: Contract): [string, string][] {
  const o = c.order;
  const goods = `${o.goods.name} · ${o.quantity.toLocaleString()} ${o.goods.unit}`;
  if (c.kind === "租赁合同" && c.term) {
    const r = o.kind === "rent" ? o : undefined;
    return [
      ["租赁标的", goods],
      ["租期", `${c.term.start} 至 ${c.term.end}，共 ${c.term.days} 天；到期前 7 日内承租方可申请续租`],
      ["租金", `${fmtMoney(o.unitPrice)} / ${o.goods.unit} / 天，按实际租用天数结算，随对账单按期支付`],
      ["押金", `${fmtMoney(r?.deposit ?? 0)} / ${o.goods.unit}，合计 ${fmtMoney(c.depositTotal ?? 0)}；归还验收合格后 3 个工作日内退还，损耗按验收单扣除`],
      ["付款条件", `${o.payTerm}；进出场运费 ${fmtMoney(r?.freight ?? 0)} 由承租方承担，随首期对账单收取`],
      ["交付与归还", `出租方按约定日期送达 ${r?.address ?? "约定地点"}；归还时由出租方验收并出具验收单`],
      ["违约责任", "逾期归还按日租金 1.5 倍计收；逾期付款按应付金额 0.05%/日计收违约金"],
    ];
  }
  return [
    ["买卖标的", goods],
    ["成交单价 / 总价", `${fmtMoney(o.unitPrice)} / ${o.goods.unit}，合计 ${fmtMoney(c.amount)}`],
    ["付款条件", `${o.payTerm}；${o.payTerm === "先款后货" ? "货款到账后 3 个工作日内发货" : "签收并确认对账后 7 日内付款"}`],
    ["交付方式", "出卖方负责送达买方指定地点，买方签收并在 48 小时内提出质量异议"],
    ["质量标准", "符合国家及行业标准，与门户商品页描述一致；周转材料按约定成色交付"],
    ["发票", "增值税专用发票，对账确认并收款后 10 个工作日内开具"],
    ["违约责任", "逾期交付或逾期付款按合同金额 0.05%/日计收违约金；累计超过 30 日对方有权解除合同"],
  ];
}

function ContractInfoCard({ contract: c }: { contract: Contract }) {
  const o = c.order;
  return (
    <Card title="合同信息">
      <InfoGrid
        rows={[
          ["合同类型", c.kind],
          ["签署方式", `${c.signMode}${c.signMode === "线上" ? "电子签" : "纸质签"}`],
          ["签署时间", c.signedAt ?? <span className="text-amber-600">待签署</span>],
          ["甲方（买/租方）", c.partyA],
          ["乙方（出卖/出租方）", c.partyB],
          ["代理方", c.agent ?? "—"],
          ["合同金额", <span key="a" className="font-medium tabular-nums">{fmtMoney(c.amount)}</span>],
          ["押金", c.depositTotal ? fmtMoney(c.depositTotal) : "—"],
          ["付款条件", o.payTerm],
          ["租期", c.term ? `${c.term.start} ~ ${c.term.end}（${c.term.days} 天）` : "—"],
          ["关联订单", <span key="o" className="font-mono text-xs">{o.id}</span>],
          ["发起时间", c.createdAt],
        ]}
      />
      {c.note && <p className="text-xs leading-relaxed text-rose-600">终止原因：{c.note}</p>}
    </Card>
  );
}

function RenewalCard({ contract: c }: { contract: Contract }) {
  const r = c.renewal;
  if (!r) return null;
  const meta =
    r.state === "requested"
      ? { label: "待出租方确认", cls: "bg-amber-50 text-amber-700 ring-amber-200" }
      : r.state === "approved"
        ? { label: "已同意", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200" }
        : { label: "未同意", cls: "bg-rose-50 text-rose-700 ring-rose-200" };
  return (
    <Card title="续租申请" extra={<Tag className={meta.cls}>{meta.label}</Tag>}>
      <InfoGrid
        rows={[
          ["原到期日", r.from],
          ["申请续租至", r.to],
          ["申请时间", r.requestedAt],
          ["申请说明", r.note ?? "—"],
          ["处理时间", r.decidedAt ?? "—"],
          ["处理意见", r.decisionNote ?? "—"],
        ]}
      />
    </Card>
  );
}

function ContractDetailPage({
  contract: c,
  role,
  onBack,
  onOpenOrder,
  onAction,
}: {
  contract: Contract;
  role: OrderRole;
  onBack: () => void;
  onOpenOrder: () => void;
  onAction: (k: Exclude<ContractPage["kind"], "detail">) => void;
}) {
  const a = contractActions(c, role);
  return (
    <div className="flex flex-col gap-4">
      <ContractPageBar
        title="合同详情"
        contract={c}
        onBack={onBack}
        extra={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={onOpenOrder}>
              查看订单
            </Button>
            {c.file && (
              <Button variant="outline" size="sm">
                <Download data-icon="inline-start" />
                下载合同
              </Button>
            )}
            {a.canUpload && (
              <Button variant="outline" size="sm" onClick={() => onAction("upload")}>
                <Paperclip data-icon="inline-start" />
                上传扫描件
              </Button>
            )}
            {a.canTerminate && (
              <Button variant="outline" size="sm" className="text-rose-600 hover:text-rose-600" onClick={() => onAction("terminate")}>
                终止合同
              </Button>
            )}
            {a.canRenew && (
              <Button size="sm" variant={c.state === "active" ? "outline" : "default"} className={c.state === "active" ? undefined : PRIMARY_BTN} onClick={() => onAction("renew")}>
                申请续租
              </Button>
            )}
            {a.canDecideRenewal && (
              <Button size="sm" className={PRIMARY_BTN} onClick={() => onAction("decide")}>
                处理续租申请
              </Button>
            )}
            {a.canSign && (
              <Button size="sm" className={PRIMARY_BTN} onClick={() => onAction("sign")}>
                <FileSignature data-icon="inline-start" />
                {c.signMode === "线上" ? "电子签署" : "确认线下合同"}
              </Button>
            )}
          </div>
        }
      />

      {c.state === "toSign" && (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-4 py-2 text-xs leading-relaxed text-amber-800">
          {a.canSign
            ? c.signMode === "线上"
              ? "合同已由对方发起，请核对条款后完成电子签署；签署后合同即时生效并自动归档。"
              : "对方已登记线下签署的纸质合同并上传盖章扫描件，请核对后在线确认，确认后合同归档生效。"
            : `合同已发起，等待${c.partyA}${c.signMode === "线上" ? "完成电子签署" : "确认线下合同"}。`}
        </p>
      )}
      {(c.state === "expiring" || c.state === "overdue") && (
        <p
          className={cn(
            "rounded-md border px-4 py-2 text-xs leading-relaxed",
            c.state === "overdue" ? "border-rose-200 bg-rose-50 text-rose-700" : "border-amber-200 bg-amber-50 text-amber-800",
          )}
        >
          {c.state === "overdue"
            ? `合同已于 ${c.term?.end} 到期，商品尚未归还；逾期部分按合同约定计收租金与违约金，请尽快安排归还或续租。`
            : `合同将于 ${c.term?.end} 到期（${c.dueDays} 天后），请提前安排归还或申请续租。`}
        </p>
      )}

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="flex flex-col gap-4 xl:col-span-2">
          <ContractInfoCard contract={c} />
          <Card title="主要条款摘要" extra={<span className="text-xs text-muted-foreground">以合同正文为准</span>}>
            <dl className="flex flex-col divide-y divide-border">
              {clauseSummary(c).map(([k, v]) => (
                <div key={k} className="grid gap-1 py-2 text-sm sm:grid-cols-[120px_1fr]">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="leading-relaxed">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <RenewalCard contract={c} />
        </div>
        <div className="flex flex-col gap-4">
          <Card title="合同文件">
            {c.file ? (
              <div className="flex items-center gap-3 rounded-md border border-border px-3 py-2">
                <FileText className="size-5 shrink-0 text-muted-foreground" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm">{c.file.name}</span>
                  <span className="text-xs text-muted-foreground">{c.file.uploadedAt ? `上传于 ${c.file.uploadedAt}` : "平台归档"}</span>
                </span>
                <button type="button" className="text-xs text-[#1890ff] hover:underline">
                  下载
                </button>
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-muted-foreground">
                {c.signMode === "线上" ? "电子合同将在双方签署完成后自动生成并归档。" : "待出租 / 出卖方上传盖章扫描件。"}
              </p>
            )}
          </Card>
          <Card title="流转记录">
            {c.events.length ? <Timeline items={c.events} /> : <p className="text-xs text-muted-foreground">暂无记录</p>}
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ================= 签署 / 确认 ================= */

function SignContractPage({
  contract: c,
  role,
  onBack,
  onSubmit,
}: {
  contract: Contract;
  role: OrderRole;
  onBack: () => void;
  onSubmit: (v: { signer: string; phone?: string; signedAt?: string; note?: string }) => void;
}) {
  const online = c.signMode === "线上";
  const [signer, setSigner] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [signedAt, setSignedAt] = useState(TODAY);
  const [note, setNote] = useState("");
  const [agreed, setAgreed] = useState(false);
  const valid = signer.trim() && agreed && (online ? phone.trim().length >= 11 && code.trim().length >= 4 : signedAt);

  return (
    <div className="flex flex-col gap-4">
      <ContractPageBar title={online ? "电子签署合同" : "确认线下合同"} contract={c} onBack={onBack} />
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="flex flex-col gap-4 xl:col-span-2">
          <Card title="签署信息">
            <p className="text-xs leading-relaxed text-muted-foreground">
              签署主体：{meName(role)}（甲方）。
              {online
                ? "验证码将发送至签署人手机号，输入后即完成电子签章。"
                : "请核对对方上传的盖章扫描件与纸质合同一致后确认；确认即视为合同归档生效。"}
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <DialogField label="签署人" required>
                <DialogInput label="签署人" value={signer} onChange={setSigner} placeholder="请输入姓名" />
              </DialogField>
              {online ? (
                <>
                  <DialogField label="签署人手机号" required>
                    <DialogInput label="签署人手机号" value={phone} onChange={setPhone} placeholder="请输入手机号" />
                  </DialogField>
                  <DialogField label="短信验证码" required>
                    <div className="flex gap-2">
                      <input aria-label="短信验证码" className={INPUT_CLS} value={code} onChange={(e) => setCode(e.target.value)} placeholder="6 位验证码" />
                      <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={() => setCode("886677")}>
                        获取验证码
                      </Button>
                    </div>
                  </DialogField>
                </>
              ) : (
                <DialogField label="纸质合同签署日期" required>
                  <input type="date" aria-label="纸质合同签署日期" className={INPUT_CLS} value={signedAt} onChange={(e) => setSignedAt(e.target.value)} />
                </DialogField>
              )}
            </div>
            <DialogField label="备注">
              <textarea aria-label="备注" className={TEXTAREA_CLS} rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="可选" />
            </DialogField>
            <label className="flex items-start gap-2 text-xs leading-relaxed">
              <input type="checkbox" className="mt-0.5" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
              <span>
                我已阅读并同意《{c.kind}》全部条款{online ? "及《电子签名服务协议》" : ""}，确认以上信息真实有效。
              </span>
            </label>
          </Card>
          <Card title="主要条款摘要">
            <dl className="flex flex-col divide-y divide-border">
              {clauseSummary(c).map(([k, v]) => (
                <div key={k} className="grid gap-1 py-2 text-sm sm:grid-cols-[120px_1fr]">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="leading-relaxed">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
        <div className="flex flex-col gap-4">
          <ContractInfoCard contract={c} />
          {!online && c.file && (
            <Card title="对方上传的扫描件">
              <div className="flex items-center gap-3 rounded-md border border-border px-3 py-2">
                <FileText className="size-5 shrink-0 text-muted-foreground" />
                <span className="truncate text-sm">{c.file.name}</span>
              </div>
            </Card>
          )}
        </div>
      </div>
      <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
        <Button variant="outline" onClick={onBack}>
          取消
        </Button>
        <Button className={PRIMARY_BTN} disabled={!valid} onClick={() => onSubmit({ signer: signer.trim(), phone, signedAt: online ? undefined : signedAt, note: note.trim() || undefined })}>
          <FileSignature data-icon="inline-start" />
          {online ? "确认签署" : "确认合同"}
        </Button>
      </div>
    </div>
  );
}

/* ================= 续租 ================= */

function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function RenewPage({ contract: c, onBack, onSubmit }: { contract: Contract; onBack: () => void; onSubmit: (v: { to: string; note?: string }) => void }) {
  const end = c.term?.end ?? TODAY;
  const base = end < TODAY ? TODAY : end;
  const [to, setTo] = useState(addDays(base, 30));
  const [note, setNote] = useState("");
  const extraDays = Math.max(0, Math.round((new Date(`${to}T00:00:00`).getTime() - new Date(`${end}T00:00:00`).getTime()) / 86400000));
  const o = c.order;
  const extraRent = o.kind === "rent" ? extraDays * o.quantity * o.unitPrice : 0;
  const valid = to > end;

  return (
    <div className="flex flex-col gap-4">
      <ContractPageBar title="申请续租" contract={c} onBack={onBack} />
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="flex flex-col gap-4 xl:col-span-2">
          <Card title="续租期限">
            <div className="flex flex-wrap gap-2">
              {[30, 60, 90].map((d) => (
                <ModeOption key={d} active={to === addDays(base, d)} icon={FileText} title={`续租 ${d} 天`} desc={`至 ${addDays(base, d)}`} onClick={() => setTo(addDays(base, d))} />
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <DialogField label="原到期日">
                <input aria-label="原到期日" className={INPUT_CLS} value={end} readOnly />
              </DialogField>
              <DialogField label="续租至" required>
                <input type="date" aria-label="续租至" className={INPUT_CLS} min={addDays(base, 1)} value={to} onChange={(e) => setTo(e.target.value)} />
              </DialogField>
            </div>
            <DialogField label="申请说明">
              <textarea aria-label="申请说明" className={TEXTAREA_CLS} rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="如工期延长原因、预计归还时间等" />
            </DialogField>
          </Card>
        </div>
        <div className="flex flex-col gap-4">
          <Card title="续租预估">
            <InfoGrid
              cols={2}
              rows={[
                ["续租天数", `${extraDays} 天`],
                ["日租金", `${fmtMoney(o.unitPrice)} / ${o.goods.unit} × ${o.quantity.toLocaleString()} ${o.goods.unit}`],
                ["新增租金（预估）", <span key="r" className="font-medium tabular-nums">{fmtMoney(extraRent)}</span>],
                ["押金", "沿用原合同押金，无需补缴"],
              ]}
            />
            <p className="text-xs leading-relaxed text-muted-foreground">续租经出租方同意后，合同到期日自动变更，租金随后续对账单按期结算。</p>
          </Card>
        </div>
      </div>
      <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
        <Button variant="outline" onClick={onBack}>
          取消
        </Button>
        <Button className={PRIMARY_BTN} disabled={!valid} onClick={() => onSubmit({ to, note: note.trim() || undefined })}>
          提交续租申请
        </Button>
      </div>
    </div>
  );
}

function DecideRenewalPage({ contract: c, onBack, onSubmit }: { contract: Contract; onBack: () => void; onSubmit: (approve: boolean, note?: string) => void }) {
  const [note, setNote] = useState("");
  const r = c.renewal!;
  const o = c.order;
  const extraDays = Math.round((new Date(`${r.to}T00:00:00`).getTime() - new Date(`${r.from}T00:00:00`).getTime()) / 86400000);
  return (
    <div className="flex flex-col gap-4">
      <ContractPageBar title="处理续租申请" contract={c} onBack={onBack} />
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="flex flex-col gap-4 xl:col-span-2">
          <RenewalCard contract={c} />
          <Card title="处理意见">
            <textarea aria-label="处理意见" className={TEXTAREA_CLS} rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="可选，如调整后的到期日、租金约定等" />
          </Card>
        </div>
        <Card title="续租影响">
          <InfoGrid
            cols={2}
            rows={[
              ["续租天数", `${extraDays} 天`],
              ["新增租金（预估）", <span key="r" className="font-medium tabular-nums">{fmtMoney(o.kind === "rent" ? extraDays * o.quantity * o.unitPrice : 0)}</span>],
              ["新到期日", r.to],
            ]}
          />
        </Card>
      </div>
      <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
        <Button variant="outline" onClick={onBack}>
          取消
        </Button>
        <Button variant="outline" className="text-rose-600 hover:text-rose-600" onClick={() => onSubmit(false, note.trim() || undefined)}>
          不同意
        </Button>
        <Button className={PRIMARY_BTN} onClick={() => onSubmit(true, note.trim() || undefined)}>
          同意续租
        </Button>
      </div>
    </div>
  );
}

/* ================= 上传扫描件 / 终止 ================= */

function UploadFilePage({ contract: c, onBack, onSubmit }: { contract: Contract; onBack: () => void; onSubmit: (name: string) => void }) {
  const [name, setName] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-4">
      <ContractPageBar title="上传合同扫描件" contract={c} onBack={onBack} />
      <Card title="合同扫描件">
        <p className="text-xs leading-relaxed text-muted-foreground">支持 PDF / JPG / PNG，需含双方盖章页；上传后将替换当前归档文件，并通知对方。</p>
        {name ? (
          <div className="flex items-center gap-3 rounded-md border border-border px-3 py-2">
            <FileText className="size-5 shrink-0 text-muted-foreground" />
            <span className="truncate text-sm">{name}</span>
            <button type="button" className="ml-auto text-xs text-muted-foreground hover:text-foreground" onClick={() => setName(null)}>
              移除
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setName(`${c.id}-盖章扫描件.pdf`)}
            className="flex h-28 w-full flex-col items-center justify-center gap-1 rounded-md border border-dashed border-border text-xs text-muted-foreground hover:border-[#1890ff]/50 hover:text-[#1890ff]"
          >
            <Paperclip className="size-5" />
            点击选择文件
          </button>
        )}
      </Card>
      <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
        <Button variant="outline" onClick={onBack}>
          取消
        </Button>
        <Button className={PRIMARY_BTN} disabled={!name} onClick={() => name && onSubmit(name)}>
          确认上传
        </Button>
      </div>
    </div>
  );
}

function TerminatePage({ contract: c, onBack, onSubmit }: { contract: Contract; onBack: () => void; onSubmit: (reason: string) => void }) {
  const [reason, setReason] = useState("");
  return (
    <div className="flex flex-col gap-4">
      <ContractPageBar title="终止合同" contract={c} onBack={onBack} />
      <Card title="终止说明">
        <p className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2 text-xs leading-relaxed text-rose-700">
          终止后合同与关联订单 {c.order.id} 将停止履行；已缴押金按合同约定退还，已发生的费用以对账为准。该操作需双方协商一致，请谨慎操作。
        </p>
        <DialogField label="终止原因" required>
          <textarea aria-label="终止原因" className={TEXTAREA_CLS} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="请说明终止原因，将同步通知对方" />
        </DialogField>
      </Card>
      <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
        <Button variant="outline" onClick={onBack}>
          取消
        </Button>
        <Button variant="destructive" disabled={!reason.trim()} onClick={() => onSubmit(reason.trim())}>
          确认终止
        </Button>
      </div>
    </div>
  );
}
