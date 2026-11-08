'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ActionLink, DialogField, DialogInput, Modal, PRIMARY_BTN, Tag } from '@/components/goods-list'
import { Toast } from '@/components/orders-shared'
import { Select } from '@/components/shop-form-fields'
import {
  addBannedWord,
  ops,
  publishNotice,
  removeBannedWord,
  toggleBannedWord,
  updateDepositRule,
  updateFeeRule,
  updateParam,
  useOpsVersion,
  type BannedWord,
  type DepositRule,
  type FeeRule,
  type SysParam,
} from '@/lib/ops-data'
import { OPS_INPUT, Section } from '@/components/ops-shared'

type View = 'banned' | 'fee' | 'deposit' | 'params' | 'dict' | 'notice'
const views: [View, string, string][] = [
  ['banned', '违禁词管理', '商品标题 / 描述、议价与售后留言中的敏感词拦截与提示'],
  ['fee', '服务费率', '平台服务费按业务类型设置费率、最低与封顶金额'],
  ['deposit', '保证金配置', '商家 / 服务商入驻保证金标准、补缴预警、扣罚上限与退还时限'],
  ['params', '业务参数', '订单超时、审核时限、通知等平台运行参数'],
  ['dict', '数据字典', '类目、单位、支付方式等基础枚举'],
  ['notice', '系统公告', '面向商家 / 服务商 / 买租方的公告发布'],
]

export function OpsSystemPage() {
  useOpsVersion()
  const [view, setView] = useState<View>('banned')
  const [toast, setToast] = useState<string | null>(null)
  const show = (m: string) => {
    setToast(m)
    window.setTimeout(() => setToast(null), 2400)
  }
  const current = views.find((v) => v[0] === view)!
  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
      <nav className="flex shrink-0 gap-1 overflow-x-auto rounded-md border border-border bg-card p-2 lg:w-52 lg:flex-col" aria-label="系统管理分类">
        {views.map(([v, label]) => (
          <button
            key={v}
            type="button"
            aria-current={view === v ? 'page' : undefined}
            onClick={() => setView(v)}
            className={cn('shrink-0 rounded px-3 py-2 text-left text-sm', view === v ? 'bg-[#1890ff]/10 font-medium text-[#1890ff]' : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground')}
          >
            {label}
          </button>
        ))}
      </nav>
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <p className="text-sm text-muted-foreground">{current[2]}</p>
        {view === 'banned' && <BannedWords onDone={show} />}
        {view === 'fee' && <FeeRules onDone={show} />}
        {view === 'deposit' && <DepositRules onDone={show} />}
        {view === 'params' && <Params onDone={show} />}
        {view === 'dict' && <Dicts />}
        {view === 'notice' && <Notices onDone={show} />}
      </div>
      <Toast message={toast} />
    </div>
  )
}

/* ---------- 违禁词 ---------- */

const SCOPES = ['商品标题', '商品描述', '店铺简介', '议价留言', '售后留言']

function BannedWords({ onDone }: { onDone: (m: string) => void }) {
  const list = ops.banned()
  const [keyword, setKeyword] = useState('')
  const [level, setLevel] = useState('')
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState<BannedWord | null>(null)
  const rows = list.filter((b) => (!keyword || b.word.includes(keyword)) && (!level || b.level === level))
  return (
    <Section
      title={`违禁词（${list.length}）`}
      extra={
        <Button size="sm" className={PRIMARY_BTN} onClick={() => setAdding(true)}>
          <Plus data-icon="inline-start" />
          新增违禁词
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <input aria-label="搜索违禁词" value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="搜索违禁词" className={cn(OPS_INPUT, 'max-w-60')} />
          <div className="w-40">
            <Select label="处理级别" placeholder="全部级别" value={level} options={['拦截', '提示']} onChange={setLevel} />
          </div>
          <span className="ml-auto text-xs text-muted-foreground">拦截：提交时直接阻止；提示：允许提交并标记进入人工审核</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr className="border-b border-border text-left">
                <th className="w-28 px-2 py-2 font-medium">违禁词</th>
                <th className="w-14 px-2 py-2 font-medium">级别</th>
                <th className="px-2 py-2 font-medium">适用范围</th>
                <th className="w-24 px-2 py-2 text-right font-medium">命中/30天</th>
                <th className="w-24 px-2 py-2 font-medium">添加日期</th>
                <th className="w-12 px-2 py-2 font-medium">启用</th>
                <th className="w-12 px-2 py-2 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-muted-foreground">
                    没有符合条件的违禁词
                  </td>
                </tr>
              )}
              {rows.map((b) => (
                <tr key={b.id} className={cn('border-b border-border last:border-0', !b.enabled && 'text-muted-foreground')}>
                  <td className="px-2 py-2.5 font-medium">{b.word}</td>
                  <td className="px-2 py-2.5">
                    <Tag className={b.level === '拦截' ? 'bg-red-50 text-red-700 ring-red-200' : 'bg-amber-50 text-amber-700 ring-amber-200'}>{b.level}</Tag>
                  </td>
                  <td className="px-2 py-2.5 text-xs">{b.scope.join(' / ')}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{b.hits30d}</td>
                  <td className="px-2 py-2.5 font-mono text-xs">{b.createdAt}</td>
                  <td className="px-2 py-2.5">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={b.enabled}
                      aria-label={`${b.enabled ? '停用' : '启用'} ${b.word}`}
                      onClick={() => {
                        toggleBannedWord(b.id)
                        onDone(`「${b.word}」已${b.enabled ? '停用' : '启用'}`)
                      }}
                      className={cn('relative h-5 w-9 rounded-full transition-colors', b.enabled ? 'bg-[#1890ff]' : 'bg-muted-foreground/30')}
                    >
                      <span className={cn('absolute top-0.5 size-4 rounded-full bg-white shadow transition-transform', b.enabled ? 'translate-x-4' : 'translate-x-0.5')} />
                    </button>
                  </td>
                  <td className="px-2 py-2.5">
                    <ActionLink tone="danger" onClick={() => setRemoving(b)}>
                      删除
                    </ActionLink>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {adding && (
        <AddBannedDialog
          onClose={() => setAdding(false)}
          onSubmit={(v) => {
            addBannedWord(v)
            onDone(`已添加违禁词「${v.word}」`)
            setAdding(false)
          }}
        />
      )}
      {removing && (
        <Modal
          title="删除违禁词"
          titleId="ops-banned-remove"
          onClose={() => setRemoving(null)}
          footer={
            <>
              <Button variant="outline" onClick={() => setRemoving(null)}>
                取消
              </Button>
              <Button
                className="bg-red-600 hover:bg-red-600/90"
                onClick={() => {
                  removeBannedWord(removing.id)
                  onDone(`已删除「${removing.word}」`)
                  setRemoving(null)
                }}
              >
                确认删除
              </Button>
            </>
          }
        >
          <p className="text-sm">
            确定删除违禁词「{removing.word}」？删除后历史命中记录保留，新提交内容将不再校验该词。如需暂停校验，建议改用停用。
          </p>
        </Modal>
      )}
    </Section>
  )
}

function AddBannedDialog({ onClose, onSubmit }: { onClose: () => void; onSubmit: (v: { word: string; level: '拦截' | '提示'; scope: string[] }) => void }) {
  const [word, setWord] = useState('')
  const [level, setLevel] = useState<'拦截' | '提示'>('拦截')
  const [scope, setScope] = useState<string[]>(['商品标题', '商品描述'])
  const exists = ops.banned().some((b) => b.word === word.trim())
  const toggle = (s: string) => setScope((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]))
  return (
    <Modal
      title="新增违禁词"
      titleId="ops-banned-add"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            取消
          </Button>
          <Button className={PRIMARY_BTN} disabled={!word.trim() || exists || scope.length === 0} onClick={() => onSubmit({ word: word.trim(), level, scope })}>
            保存
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 text-sm">
        <DialogField label="违禁词" required hint={exists ? '该词已存在' : undefined}>
          <DialogInput label="违禁词" value={word} onChange={setWord} placeholder="如：全国最低价" invalid={exists} />
        </DialogField>
        <DialogField label="处理级别" required>
          <div className="flex gap-2" role="radiogroup" aria-label="处理级别">
            {(['拦截', '提示'] as const).map((l) => (
              <button
                key={l}
                type="button"
                role="radio"
                aria-checked={level === l}
                onClick={() => setLevel(l)}
                className={cn('flex-1 rounded-md border px-3 py-2', level === l ? 'border-[#1890ff] bg-[#1890ff]/5 text-[#1890ff]' : 'border-border text-muted-foreground hover:bg-muted/40')}
              >
                {l}
              </button>
            ))}
          </div>
        </DialogField>
        <DialogField label="适用范围" required>
          <div className="flex flex-wrap gap-2">
            {SCOPES.map((s) => (
              <label key={s} className={cn('flex cursor-pointer items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs', scope.includes(s) ? 'border-[#1890ff] bg-[#1890ff]/5 text-[#1890ff]' : 'border-border')}>
                <input type="checkbox" checked={scope.includes(s)} onChange={() => toggle(s)} className="accent-[#1890ff]" />
                {s}
              </label>
            ))}
          </div>
        </DialogField>
      </div>
    </Modal>
  )
}

/* ---------- 服务费率 ---------- */

function FeeRules({ onDone }: { onDone: (m: string) => void }) {
  const rules = ops.feeRules()
  const [editing, setEditing] = useState<FeeRule | null>(null)
  return (
    <Section title="服务费率">
      <div className="grid gap-4 md:grid-cols-2">
        {rules.map((r) => (
          <div key={r.biz} className="flex flex-col gap-3 rounded-md border border-border p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">{r.biz}订单</span>
              <ActionLink onClick={() => setEditing(r)}>修改</ActionLink>
            </div>
            <dl className="grid grid-cols-3 gap-3 text-sm">
              <div className="flex flex-col">
                <dt className="text-xs text-muted-foreground">费率</dt>
                <dd className="text-xl font-semibold tabular-nums">{r.rate}%</dd>
              </div>
              <div className="flex flex-col">
                <dt className="text-xs text-muted-foreground">单笔最低</dt>
                <dd className="tabular-nums">¥ {r.min.toLocaleString()}</dd>
              </div>
              <div className="flex flex-col">
                <dt className="text-xs text-muted-foreground">单笔封顶</dt>
                <dd className="tabular-nums">{r.cap ? `¥ ${r.cap.toLocaleString()}` : '不封顶'}</dd>
              </div>
            </dl>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {r.biz === '出售' ? '按订单货款 + 运费计费，由收款方（自营为商家，代理为服务商）承担。' : '按订单实际租金（扣除损耗后）计费，押金不计入基数。'}
            </p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">费率变更仅对变更后新生成的服务费单生效，已生成的服务费单不受影响。</p>
      {editing && (
        <FeeRuleDialog
          rule={editing}
          onClose={() => setEditing(null)}
          onSubmit={(patch) => {
            updateFeeRule(editing.biz, patch)
            onDone(`${editing.biz}服务费率已更新`)
            setEditing(null)
          }}
        />
      )}
    </Section>
  )
}

function FeeRuleDialog({ rule, onClose, onSubmit }: { rule: FeeRule; onClose: () => void; onSubmit: (p: Partial<FeeRule>) => void }) {
  const [rate, setRate] = useState(String(rule.rate))
  const [min, setMin] = useState(String(rule.min))
  const [cap, setCap] = useState(rule.cap ? String(rule.cap) : '')
  const r = Number(rate)
  const m = Number(min)
  const c = cap ? Number(cap) : undefined
  const invalid = !Number.isFinite(r) || r < 0 || r > 20 || !Number.isFinite(m) || m < 0 || (c !== undefined && (!Number.isFinite(c) || c < m))
  return (
    <Modal
      title={`修改${rule.biz}服务费率`}
      titleId="ops-fee-rule"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            取消
          </Button>
          <Button className={PRIMARY_BTN} disabled={invalid} onClick={() => onSubmit({ rate: r, min: m, cap: c })}>
            保存
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <DialogField label="费率" required hint="0 – 20 之间">
          <DialogInput label="费率" type="number" value={rate} onChange={setRate} suffix="%" />
        </DialogField>
        <DialogField label="单笔最低" required>
          <DialogInput label="单笔最低" type="number" value={min} onChange={setMin} prefix="¥" />
        </DialogField>
        <DialogField label="单笔封顶" hint="留空表示不封顶">
          <DialogInput label="单笔封顶" type="number" value={cap} onChange={setCap} prefix="¥" placeholder="不封顶" />
        </DialogField>
      </div>
    </Modal>
  )
}

/* ---------- 保证金配置 ---------- */

const money = (n: number) => `¥ ${n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

function DepositRules({ onDone }: { onDone: (m: string) => void }) {
  const rules = ops.depositRules()
  const deposits = ops.deposits()
  const [editing, setEditing] = useState<DepositRule | null>(null)
  return (
    <Section title="保证金配置">
      <div className="grid gap-4 md:grid-cols-2">
        {rules.map((r) => {
          const mine = deposits.filter((d) => d.ownerType === r.ownerType)
          const paid = mine.filter((d) => d.state === 'paid').length
          const short = mine.filter((d) => d.state === 'short').length
          return (
            <div key={r.ownerType} className="flex flex-col gap-3 rounded-md border border-border p-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-medium">
                  {r.ownerType}保证金
                  <Tag className="bg-muted text-muted-foreground ring-border">{r.methods.join(' / ')}</Tag>
                </span>
                <ActionLink onClick={() => setEditing(r)}>修改</ActionLink>
              </div>
              <dl className="grid grid-cols-3 gap-3 text-sm">
                <div className="flex flex-col">
                  <dt className="text-xs text-muted-foreground">入驻应缴</dt>
                  <dd className="whitespace-nowrap text-lg font-semibold tabular-nums">{money(r.amount)}</dd>
                </div>
                <div className="flex flex-col">
                  <dt className="text-xs text-muted-foreground">补缴预警线</dt>
                  <dd className="tabular-nums">
                    {r.warnRatio}% <span className="text-xs text-muted-foreground">（{money((r.amount * r.warnRatio) / 100)}）</span>
                  </dd>
                </div>
                <div className="flex flex-col">
                  <dt className="text-xs text-muted-foreground">补缴期限</dt>
                  <dd className="tabular-nums">{r.topUpDays} 天</dd>
                </div>
                <div className="flex flex-col">
                  <dt className="text-xs text-muted-foreground">单次扣罚上限</dt>
                  <dd className="tabular-nums">{r.maxDeduct ? money(r.maxDeduct) : '不限'}</dd>
                </div>
                <div className="flex flex-col">
                  <dt className="text-xs text-muted-foreground">退还审核时限</dt>
                  <dd className="tabular-nums">{r.refundDays} 个工作日</dd>
                </div>
                <div className="flex flex-col">
                  <dt className="text-xs text-muted-foreground">当前店铺</dt>
                  <dd className="tabular-nums">
                    已缴足 {paid}
                    {short > 0 && <span className="text-amber-600"> · 待补缴 {short}</span>}
                  </dd>
                </div>
              </dl>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {r.ownerType === '服务商'
                  ? '服务商受托商品的仓储、交付与售后责任由其承担，保证金标准高于商家；纠纷判罚优先从保证金扣除。'
                  : '商家开店审核通过后一次性缴纳，缴纳前店铺不可上架商品；关店申请通过后原路退还余额。'}
              </p>
              <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
                <span>最近更新 {r.updatedAt} · {r.updatedBy}</span>
                <span title={r.logs[0]?.note}>{r.logs[0]?.label}</span>
              </div>
            </div>
          )
        })}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        保证金标准变更后：新入驻店铺按新标准缴纳；已缴纳店铺的应缴额同步调整，余额低于新标准的自动转为「待补缴」并发送补缴通知，高于新标准的差额在店铺申请时退还。
      </p>
      {editing && (
        <DepositRuleDialog
          rule={editing}
          onClose={() => setEditing(null)}
          onSubmit={(patch, note) => {
            updateDepositRule(editing.ownerType, patch, note)
            onDone(`${editing.ownerType}保证金配置已更新`)
            setEditing(null)
          }}
        />
      )}
    </Section>
  )
}

function DepositRuleDialog({
  rule,
  onClose,
  onSubmit,
}: {
  rule: DepositRule
  onClose: () => void
  onSubmit: (p: Partial<Omit<DepositRule, 'ownerType' | 'logs' | 'updatedAt' | 'updatedBy'>>, note: string) => void
}) {
  const [amount, setAmount] = useState(String(rule.amount))
  const [warnRatio, setWarnRatio] = useState(String(rule.warnRatio))
  const [topUpDays, setTopUpDays] = useState(String(rule.topUpDays))
  const [refundDays, setRefundDays] = useState(String(rule.refundDays))
  const [maxDeduct, setMaxDeduct] = useState(rule.maxDeduct ? String(rule.maxDeduct) : '')
  const [methods, setMethods] = useState<DepositRule['methods']>(rule.methods)
  const [note, setNote] = useState('')
  const a = Number(amount)
  const w = Number(warnRatio)
  const t = Number(topUpDays)
  const rf = Number(refundDays)
  const md = maxDeduct ? Number(maxDeduct) : undefined
  const amountChanged = a !== rule.amount
  const invalid =
    !Number.isFinite(a) ||
    a <= 0 ||
    !Number.isFinite(w) ||
    w < 0 ||
    w > 100 ||
    !Number.isInteger(t) ||
    t <= 0 ||
    !Number.isInteger(rf) ||
    rf <= 0 ||
    (md !== undefined && (!Number.isFinite(md) || md <= 0 || md > a)) ||
    methods.length === 0 ||
    (amountChanged && !note.trim())
  const toggleMethod = (m: DepositRule['methods'][number]) =>
    setMethods((list) => (list.includes(m) ? list.filter((x) => x !== m) : [...list, m]))
  return (
    <Modal
      title={`修改${rule.ownerType}保证金配置`}
      titleId="ops-deposit-rule"
      width="max-w-[640px]"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            取消
          </Button>
          <Button
            className={PRIMARY_BTN}
            disabled={invalid}
            onClick={() => onSubmit({ amount: a, warnRatio: w, topUpDays: t, refundDays: rf, maxDeduct: md, methods }, note.trim())}
          >
            保存
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <DialogField label="入驻应缴保证金" required hint={amountChanged ? `当前 ${money(rule.amount)}，变更将同步调整已缴纳店铺的应缴额` : '店铺开店审核通过后一次性缴纳'}>
          <DialogInput label="入驻应缴保证金" type="number" value={amount} onChange={setAmount} prefix="¥" />
        </DialogField>
        <DialogField label="补缴预警线" required hint="余额低于应缴额 × 预警比例时发送补缴通知">
          <DialogInput label="补缴预警线" type="number" value={warnRatio} onChange={setWarnRatio} suffix="%" />
        </DialogField>
        <DialogField label="补缴期限" required hint="通知后逾期未补缴的店铺将被冻结">
          <DialogInput label="补缴期限" type="number" value={topUpDays} onChange={setTopUpDays} suffix="天" />
        </DialogField>
        <DialogField label="退还审核时限" required hint="店铺关闭并申请退还后的审核承诺时限">
          <DialogInput label="退还审核时限" type="number" value={refundDays} onChange={setRefundDays} suffix="个工作日" />
        </DialogField>
        <DialogField label="单次扣罚上限" hint="留空表示不限；不得超过应缴保证金">
          <DialogInput label="单次扣罚上限" type="number" value={maxDeduct} onChange={setMaxDeduct} prefix="¥" placeholder="不限" />
        </DialogField>
        <DialogField label="允许的缴纳方式" required>
          <div className="flex h-9 items-center gap-4 text-sm" role="group" aria-label="允许的缴纳方式">
            {(['对公转账', '在线支付'] as const).map((m) => (
              <label key={m} className="flex items-center gap-1.5">
                <input type="checkbox" checked={methods.includes(m)} onChange={() => toggleMethod(m)} className="accent-[#1890ff]" />
                {m}
              </label>
            ))}
          </div>
        </DialogField>
      </div>
      <DialogField label="变更说明" required={amountChanged} hint={amountChanged ? '调整保证金标准必须填写说明，将记入配置变更记录' : '可选，记入配置变更记录'}>
        <textarea
          aria-label="变更说明"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          placeholder="如：根据 2026 年度平台风控评估调整"
          className={cn(OPS_INPUT, 'h-auto resize-none py-2')}
        />
      </DialogField>
      {rule.logs.length > 0 && (
        <div className="flex flex-col gap-1 rounded bg-muted/40 px-3 py-2 text-xs">
          <span className="font-medium">变更记录</span>
          {rule.logs.slice(0, 3).map((l) => (
            <span key={`${l.at}-${l.label}`} className="flex flex-wrap gap-x-2 text-muted-foreground">
              <span className="tabular-nums">{l.at}</span>
              <span className="text-foreground">{l.label}</span>
              {l.note && <span>· {l.note}</span>}
            </span>
          ))}
        </div>
      )}
    </Modal>
  )
}

/* ---------- 业务参数 ---------- */

function Params({ onDone }: { onDone: (m: string) => void }) {
  const params = ops.params()
  const [editing, setEditing] = useState<SysParam | null>(null)
  const groups: SysParam['group'][] = ['订单', '审核', '通知']
  return (
    <div className="flex flex-col gap-4">
      {groups.map((g) => (
        <Section key={g} title={`${g}参数`}>
          <ul className="flex flex-col divide-y divide-border">
            {params
              .filter((p) => p.group === g)
              .map((p) => (
                <li key={p.key} className="flex items-center justify-between gap-4 py-3 text-sm">
                  <span className="flex min-w-0 flex-col">
                    <span>{p.label}</span>
                    <span className="text-xs text-muted-foreground">{p.desc}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-4">
                    <span className="font-medium tabular-nums">
                      {p.value}
                      {p.unit && <span className="ml-1 text-xs font-normal text-muted-foreground">{p.unit}</span>}
                    </span>
                    <ActionLink onClick={() => setEditing(p)}>修改</ActionLink>
                  </span>
                </li>
              ))}
          </ul>
        </Section>
      ))}
      {editing && (
        <ParamDialog
          param={editing}
          onClose={() => setEditing(null)}
          onSubmit={(v) => {
            updateParam(editing.key, v)
            onDone(`「${editing.label}」已更新`)
            setEditing(null)
          }}
        />
      )}
    </div>
  )
}

function ParamDialog({ param, onClose, onSubmit }: { param: SysParam; onClose: () => void; onSubmit: (v: string) => void }) {
  const isSwitch = param.value === '开启' || param.value === '关闭'
  const [value, setValue] = useState(param.value)
  const invalid = !isSwitch && (!value.trim() || !Number.isFinite(Number(value)) || Number(value) < 0)
  return (
    <Modal
      title={`修改参数 · ${param.label}`}
      titleId="ops-param"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            取消
          </Button>
          <Button className={PRIMARY_BTN} disabled={invalid || value === param.value} onClick={() => onSubmit(value.trim())}>
            保存
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 text-sm">
        <p className="text-xs leading-relaxed text-muted-foreground">{param.desc}</p>
        {isSwitch ? (
          <div className="flex gap-2" role="radiogroup" aria-label={param.label}>
            {['开启', '关闭'].map((v) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={value === v}
                onClick={() => setValue(v)}
                className={cn('flex-1 rounded-md border px-3 py-2', value === v ? 'border-[#1890ff] bg-[#1890ff]/5 text-[#1890ff]' : 'border-border text-muted-foreground hover:bg-muted/40')}
              >
                {v}
              </button>
            ))}
          </div>
        ) : (
          <DialogField label={param.label} required>
            <DialogInput label={param.label} type="number" value={value} onChange={setValue} suffix={param.unit} invalid={invalid} />
          </DialogField>
        )}
      </div>
    </Modal>
  )
}

/* ---------- 数据字典 ---------- */

function Dicts() {
  const dicts = ops.dicts()
  const [active, setActive] = useState(dicts[0].code)
  const cur = dicts.find((d) => d.code === active)!
  return (
    <Section title="数据字典">
      <div className="flex flex-col gap-4 md:flex-row">
        <ul className="flex shrink-0 gap-1 overflow-x-auto md:w-44 md:flex-col" aria-label="字典列表">
          {dicts.map((d) => (
            <li key={d.code}>
              <button
                type="button"
                aria-current={active === d.code ? 'true' : undefined}
                onClick={() => setActive(d.code)}
                className={cn('flex w-full shrink-0 items-center justify-between gap-2 rounded px-3 py-2 text-left text-sm', active === d.code ? 'bg-[#1890ff]/10 font-medium text-[#1890ff]' : 'text-muted-foreground hover:bg-muted/60')}
              >
                <span className="truncate">{d.name}</span>
                <span className="text-xs tabular-nums">{d.items.length}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex items-center gap-2 text-sm">
            <span className="font-medium">{cur.name}</span>
            <span className="font-mono text-xs text-muted-foreground">{cur.code}</span>
          </div>
          <ul className="flex flex-wrap gap-2">
            {cur.items.map((it, i) => (
              <li key={it} className="flex items-center gap-2 rounded border border-border px-3 py-1.5 text-sm">
                <span className="font-mono text-[11px] text-muted-foreground">{String(i + 1).padStart(2, '0')}</span>
                {it}
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">字典项被商品、订单引用后不可删除，仅可停用；新增字典项请通过系统发布流程提交。</p>
        </div>
      </div>
    </Section>
  )
}

/* ---------- 公告 ---------- */

function Notices({ onDone }: { onDone: (m: string) => void }) {
  const notices = ops.notices()
  return (
    <Section title={`系统公告（${notices.length}）`}>
      <ul className="flex flex-col divide-y divide-border">
        {notices.map((n) => (
          <li key={n.id} className="flex items-center justify-between gap-4 py-3 text-sm">
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate">{n.title}</span>
              <span className="text-xs text-muted-foreground">
                发布范围：{n.scope} · {n.author}
                {n.publishedAt && ` · ${n.publishedAt}`}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-3">
              <Tag className={n.state === '已发布' ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-muted text-muted-foreground ring-border'}>{n.state}</Tag>
              {n.state === '草稿' && (
                <ActionLink
                  onClick={() => {
                    publishNotice(n.id)
                    onDone('公告已发布')
                  }}
                >
                  发布
                </ActionLink>
              )}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  )
}
