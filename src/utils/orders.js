export const ORDERS_STORAGE_KEY = 'printguard.orders.v1'
export const ORDER_STATUS_PENDING = '待处理'
export const ORDER_STATUS_PRINTING = '打印中'
export const ORDER_STATUS_COMPLETED = '已完成'
export const ORDER_STATUS_OPTIONS = [
  ORDER_STATUS_PENDING,
  ORDER_STATUS_PRINTING,
  ORDER_STATUS_COMPLETED,
]

const ORDER_STATUS_TRANSITIONS = {
  [ORDER_STATUS_PENDING]: ORDER_STATUS_PRINTING,
  [ORDER_STATUS_PRINTING]: ORDER_STATUS_COMPLETED,
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function isValidOrder(order) {
  if (!isPlainObject(order)) {
    return false
  }
  if (typeof order.orderNo !== 'string' || order.orderNo.trim() === '') {
    return false
  }
  if (!ORDER_STATUS_OPTIONS.includes(order.status)) {
    return false
  }
  if (
    typeof order.createdAt !== 'string' ||
    Number.isNaN(new Date(order.createdAt).getTime())
  ) {
    return false
  }
  if (!isPlainObject(order.file)) {
    return false
  }
  if (typeof order.file.name !== 'string' || order.file.name.trim() === '') {
    return false
  }
  if (!Number.isFinite(order.file.size) || order.file.size < 0) {
    return false
  }
  if (!Number.isInteger(order.file.pages) || order.file.pages < 1) {
    return false
  }
  if (!isPlainObject(order.print)) {
    return false
  }
  for (const field of ['paper', 'color', 'sides', 'binding']) {
    if (typeof order.print[field] !== 'string' || order.print[field].trim() === '') {
      return false
    }
  }
  if (!Number.isInteger(order.print.copies) || order.print.copies < 1) {
    return false
  }
  if (order.check !== undefined) {
    if (!isPlainObject(order.check)) {
      return false
    }
    if (
      order.check.warnings !== undefined &&
      (!Array.isArray(order.check.warnings) ||
        !order.check.warnings.every((item) => typeof item === 'string'))
    ) {
      return false
    }
  }
  return true
}

function getStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return {
        storage: null,
        error: '当前浏览器不支持本地存储，无法保存或查询订单。',
      }
    }

    return { storage: window.localStorage, error: null }
  } catch {
    return {
      storage: null,
      error: '无法使用浏览器本地存储，请检查浏览器是否禁用了存储权限。',
    }
  }
}

function readOrdersFromStorage() {
  const { storage, error } = getStorage()
  if (!storage) {
    return { ok: false, error }
  }

  try {
    const raw = storage.getItem(ORDERS_STORAGE_KEY)
    if (raw === null) {
      return { ok: true, orders: [] }
    }

    let parsed
    try {
      parsed = JSON.parse(raw)
    } catch {
      return {
        ok: false,
        error: '订单数据读取失败：本地保存的数据格式异常，无法解析。',
      }
    }

    if (!Array.isArray(parsed) || !parsed.every(isValidOrder)) {
      return {
        ok: false,
        error: '订单数据读取失败：本地保存的数据不完整或已损坏。',
      }
    }

    return { ok: true, orders: parsed }
  } catch {
    return {
      ok: false,
      error: '订单数据读取失败，请检查浏览器存储权限后重试。',
    }
  }
}

function writeOrdersToStorage(orders) {
  const { storage, error } = getStorage()
  if (!storage) {
    return { ok: false, error }
  }

  try {
    storage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders))
    return { ok: true }
  } catch (writeError) {
    const name = writeError?.name
    if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED') {
      return {
        ok: false,
        error: '订单保存失败：浏览器本地存储空间不足，请清理浏览器数据后重试。',
      }
    }

    return {
      ok: false,
      error: '订单保存失败，请检查浏览器是否允许本地存储后重试。',
    }
  }
}

export function normalizeOrderNo(value) {
  return String(value ?? '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]/g, '')
}

export function getNextOrderStatus(status) {
  return ORDER_STATUS_TRANSITIONS[status] ?? null
}

export function getOrderStatusTone(status) {
  if (status === ORDER_STATUS_PENDING) {
    return 'pending'
  }
  if (status === ORDER_STATUS_PRINTING) {
    return 'printing'
  }
  if (status === ORDER_STATUS_COMPLETED) {
    return 'completed'
  }
  return 'unknown'
}

function getDatePart(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}${month}${day}`
}

function randomDigits(length) {
  const max = 10 ** length
  let value

  try {
    if (globalThis.crypto?.getRandomValues) {
      const buffer = new Uint32Array(1)
      globalThis.crypto.getRandomValues(buffer)
      value = buffer[0] % max
    } else {
      value = Math.floor(Math.random() * max)
    }
  } catch {
    value = Math.floor(Math.random() * max)
  }

  return String(value).padStart(length, '0')
}

export function generateOrderNo(existingOrders = [], date = new Date()) {
  const datePart = getDatePart(date)
  const existing = new Set(existingOrders.map((order) => normalizeOrderNo(order.orderNo)))

  for (let attempt = 0; attempt < 50; attempt += 1) {
    const candidate = `PG${datePart}-${randomDigits(6)}`
    if (!existing.has(normalizeOrderNo(candidate))) {
      return candidate
    }
  }

  return null
}

export function formatOrderTime(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return '—'
  }

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  const seconds = String(date.getSeconds()).padStart(2, '0')
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`
}

export function readOrders() {
  return readOrdersFromStorage()
}

export function findOrderByNo(orderNo) {
  const target = normalizeOrderNo(orderNo)
  if (!target) {
    return { ok: true, order: null }
  }

  const readResult = readOrdersFromStorage()
  if (!readResult.ok) {
    return readResult
  }

  const order = readResult.orders.find(
    (item) => normalizeOrderNo(item.orderNo) === target,
  )
  return { ok: true, order: order ?? null }
}

export function createOrder(payload) {
  if (
    !isPlainObject(payload) ||
    !isPlainObject(payload.file) ||
    !isPlainObject(payload.print)
  ) {
    return { ok: false, error: '订单信息不完整，无法提交订单。' }
  }

  const { file, print, check, createdAt } = payload
  if (typeof file.name !== 'string' || file.name.trim() === '') {
    return { ok: false, error: '缺少 PDF 文件名，无法提交订单。' }
  }
  if (!Number.isFinite(file.size) || file.size < 0) {
    return { ok: false, error: '文件大小无效，无法提交订单。' }
  }
  if (!Number.isInteger(file.pages) || file.pages < 1) {
    return { ok: false, error: 'PDF 页数无效，无法提交订单。' }
  }
  for (const field of ['paper', 'color', 'sides', 'binding']) {
    if (typeof print[field] !== 'string' || print[field].trim() === '') {
      return { ok: false, error: '打印参数不完整，无法提交订单。' }
    }
  }
  if (!Number.isInteger(print.copies) || print.copies < 1 || print.copies > 99) {
    return { ok: false, error: '打印份数无效，需为 1–99 之间的整数。' }
  }

  const readResult = readOrdersFromStorage()
  if (!readResult.ok) {
    return readResult
  }

  const createdDate = createdAt ? new Date(createdAt) : new Date()
  const safeDate = Number.isNaN(createdDate.getTime()) ? new Date() : createdDate
  const orderNo = generateOrderNo(readResult.orders, safeDate)
  if (!orderNo) {
    return { ok: false, error: '订单编号生成失败，请稍后重试。' }
  }

  const order = {
    orderNo,
    status: ORDER_STATUS_PENDING,
    createdAt: safeDate.toISOString(),
    file: {
      name: file.name,
      size: file.size,
      pages: file.pages,
    },
    print: {
      paper: print.paper,
      color: print.color,
      sides: print.sides,
      copies: print.copies,
      binding: print.binding,
    },
    check: {
      overall: check?.overall ?? 'pass',
      riskAcknowledged: Boolean(check?.riskAcknowledged),
      warnings: Array.isArray(check?.warnings) ? check.warnings : [],
    },
  }

  const writeResult = writeOrdersToStorage([order, ...readResult.orders])
  if (!writeResult.ok) {
    return writeResult
  }

  return { ok: true, order }
}

export function updateOrderStatus(orderNo, nextStatus) {
  const target = normalizeOrderNo(orderNo)
  if (!target) {
    return { ok: false, error: '缺少订单编号，无法修改订单状态。' }
  }
  if (!ORDER_STATUS_OPTIONS.includes(nextStatus)) {
    return { ok: false, error: '订单状态无效，无法修改。' }
  }

  const readResult = readOrdersFromStorage()
  if (!readResult.ok) {
    return readResult
  }

  const index = readResult.orders.findIndex(
    (order) => normalizeOrderNo(order.orderNo) === target,
  )
  if (index === -1) {
    return { ok: false, error: '未找到该订单，无法修改订单状态。' }
  }

  const currentOrder = readResult.orders[index]
  const allowedNext = getNextOrderStatus(currentOrder.status)
  if (!allowedNext || nextStatus !== allowedNext) {
    return {
      ok: false,
      error: '订单状态只能按“待处理 → 打印中 → 已完成”的顺序修改。',
    }
  }

  const updatedOrder = { ...currentOrder, status: nextStatus }
  const updatedOrders = readResult.orders.map((order, orderIndex) =>
    orderIndex === index ? updatedOrder : order,
  )

  const writeResult = writeOrdersToStorage(updatedOrders)
  if (!writeResult.ok) {
    return writeResult
  }

  return { ok: true, order: updatedOrder, orders: updatedOrders }
}
