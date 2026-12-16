'use client'

import { useState } from 'react'
import { Modal } from '@/components/goods-list'
import type { PortalAddress } from '@/lib/portal-data'
import {
  REGION_TREE,
  addAddress,
  normalizePhone,
  splitRegion,
  updateAddress,
  validateAddress,
  type AddressInput,
} from '@/lib/portal-address-store'

const FIELD =
  'h-9 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-[#1890ff] focus:outline-none'

/** 新增 / 编辑收货地址 */
export function AddressDialog({
  address,
  onClose,
  onSaved,
}: {
  address?: PortalAddress
  onClose: () => void
  onSaved: (a: PortalAddress) => void
}) {
  const [p0, c0, d0] = address ? splitRegion(address.region) : ['', '', '']
  const [name, setName] = useState(address?.name ?? '')
  const [phone, setPhone] = useState(address ? normalizePhone(address.phone) : '')
  const [prov, setProv] = useState(p0)
  const [city, setCity] = useState(c0)
  const [dist, setDist] = useState(d0)
  const [detail, setDetail] = useState(address?.detail ?? '')
  const [tag, setTag] = useState(address?.tag ?? '')
  const [isDefault, setIsDefault] = useState(Boolean(address?.isDefault))
  const [error, setError] = useState<string | null>(null)

  const cities = prov ? Object.keys(REGION_TREE[prov] ?? {}) : []
  const dists = prov && city ? (REGION_TREE[prov]?.[city] ?? []) : []

  const save = () => {
    const input: AddressInput = { name, phone, region: [prov, city, dist].join(' / '), detail, tag, isDefault }
    const err = validateAddress(input)
    if (err) {
      setError(err)
      return
    }
    if (address) {
      updateAddress(address.id, input)
      onSaved({ ...address, id: address.id })
    } else {
      onSaved(addAddress(input))
    }
  }

  return (
    <Modal
      title={address ? '编辑收货地址' : '新增收货地址'}
      titleId="address-dialog-title"
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className="h-9 rounded-md border border-border px-4 text-sm hover:border-[#1890ff] hover:text-[#1890ff]">
            取消
          </button>
          <button type="button" onClick={save} className="h-9 rounded-md bg-[#1890ff] px-4 text-sm text-[#ffffff] hover:bg-[#1890ff]/90">
            保存
          </button>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="收货人" required htmlFor="addr-name">
            <input id="addr-name" value={name} maxLength={20} onChange={(e) => setName(e.target.value)} placeholder="请输入收货人姓名" className={FIELD} />
          </Field>
          <Field label="手机号" required htmlFor="addr-phone">
            <input
              id="addr-phone"
              value={phone}
              inputMode="numeric"
              maxLength={13}
              onChange={(e) => setPhone(e.target.value.replace(/[^\d\s]/g, ''))}
              placeholder="11 位手机号"
              className={FIELD}
            />
          </Field>
        </div>
        <Field label="所在地区" required>
          <div className="grid grid-cols-3 gap-2">
            <select
              aria-label="省份"
              value={prov}
              onChange={(e) => {
                setProv(e.target.value)
                setCity('')
                setDist('')
              }}
              className={FIELD}
            >
              <option value="">省份</option>
              {Object.keys(REGION_TREE).map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
            <select
              aria-label="城市"
              value={city}
              disabled={!prov}
              onChange={(e) => {
                setCity(e.target.value)
                setDist('')
              }}
              className={FIELD}
            >
              <option value="">城市</option>
              {cities.map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
            <select aria-label="区县" value={dist} disabled={!city} onChange={(e) => setDist(e.target.value)} className={FIELD}>
              <option value="">区县</option>
              {dists.map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
          </div>
        </Field>
        <Field label="详细地址" required htmlFor="addr-detail">
          <textarea
            id="addr-detail"
            value={detail}
            maxLength={100}
            rows={2}
            onChange={(e) => setDetail(e.target.value)}
            placeholder="街道、门牌号、项目部 / 堆场名称等"
            className={`${FIELD} h-auto py-2 leading-relaxed`}
          />
        </Field>
        <Field label="地址标签" htmlFor="addr-tag">
          <input id="addr-tag" value={tag} maxLength={6} onChange={(e) => setTag(e.target.value)} placeholder="选填，如项目部、工地、仓库" className={FIELD} />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} className="size-4 accent-[#1890ff]" />
          设为默认收货地址
        </label>
        {error && (
          <p role="alert" className="text-sm text-[#e84749]">
            {error}
          </p>
        )}
        <button type="submit" className="sr-only">
          保存
        </button>
      </form>
    </Modal>
  )
}

function Field({ label, required, htmlFor, children }: { label: string; required?: boolean; htmlFor?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm">
        {required && <span className="mr-0.5 text-[#e84749]">*</span>}
        {label}
      </label>
      {children}
    </div>
  )
}
