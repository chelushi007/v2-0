'use client'

import { createContext, useContext } from 'react'

/** 订单详情只读模式：运营工作台复用用户端订单详情时开启，隐藏议价 / 售后等业务操作 */
const OrderReadOnlyContext = createContext(false)

export function OrderReadOnlyProvider({ value, children }: { value: boolean; children: React.ReactNode }) {
  return <OrderReadOnlyContext.Provider value={value}>{children}</OrderReadOnlyContext.Provider>
}

export function useOrderReadOnly() {
  return useContext(OrderReadOnlyContext)
}
