import { useCallback, useEffect, useRef, useState } from 'react'
import OrderDetails from '../components/OrderDetails.jsx'
import {
  ORDER_STATUS_COMPLETED,
  ORDER_STATUS_OPTIONS,
  ORDER_STATUS_PENDING,
  ORDER_STATUS_PRINTING,
  ORDERS_STORAGE_KEY,
  formatOrderTime,
  getNextOrderStatus,
  getOrderStatusTone,
  normalizeOrderNo,
  readOrders,
  updateOrderStatus,
} from '../utils/orders.js'
import '../styles/Orders.css'
import '../styles/Admin.css'

const FILTER_ALL = '全部'
const STATUS_UPDATE_LOCK_MS = 500

function Admin({ onBack }) {
  const [initialLoad] = useState(() => {
    const result = readOrders()
    if (!result.ok) {
      return {
        orders: [],
        loadState: 'error',
        loadError: result.error,
        selectedOrderNo: '',
      }
    }
    return {
      orders: result.orders,
      loadState: 'ready',
      loadError: '',
      selectedOrderNo: result.orders[0]?.orderNo ?? '',
    }
  })
  const [orders, setOrders] = useState(initialLoad.orders)
  const [loadState, setLoadState] = useState(initialLoad.loadState)
  const [loadError, setLoadError] = useState(initialLoad.loadError)
  const [filter, setFilter] = useState(FILTER_ALL)
  const [searchText, setSearchText] = useState('')
  const [selectedOrderNo, setSelectedOrderNo] = useState(initialLoad.selectedOrderNo)
  const [statusError, setStatusError] = useState('')
  const [feedback, setFeedback] = useState('')
  const [isStatusUpdating, setIsStatusUpdating] = useState(false)
  const statusLockRef = useRef(false)
  const statusTimerRef = useRef(null)

  const loadOrders = useCallback(() => {
    const result = readOrders()
    if (!result.ok) {
      setOrders([])
      setLoadState('error')
      setLoadError(result.error)
      return
    }

    setOrders(result.orders)
    setLoadState('ready')
    setLoadError('')
    setSelectedOrderNo((current) => {
      if (current && result.orders.some((order) => order.orderNo === current)) {
        return current
      }
      return result.orders[0]?.orderNo ?? ''
    })
  }, [])

  useEffect(() => {
    function handleStorage(event) {
      if (event.key === null || event.key === ORDERS_STORAGE_KEY) {
        setStatusError('')
        setFeedback('')
        loadOrders()
      }
    }

    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [loadOrders])

  useEffect(() => {
    return () => {
      if (statusTimerRef.current) {
        window.clearTimeout(statusTimerRef.current)
      }
    }
  }, [])

  const totalCount = orders.length
  const pendingCount = orders.filter((order) => order.status === ORDER_STATUS_PENDING).length
  const printingCount = orders.filter((order) => order.status === ORDER_STATUS_PRINTING).length
  const completedCount = orders.filter((order) => order.status === ORDER_STATUS_COMPLETED).length

  const stats = [
    { key: 'total', label: '订单总数', value: totalCount, tone: 'total' },
    { key: 'pending', label: '待处理', value: pendingCount, tone: 'pending' },
    { key: 'printing', label: '打印中', value: printingCount, tone: 'printing' },
    { key: 'completed', label: '已完成', value: completedCount, tone: 'completed' },
  ]

  const filterOptions = [
    { value: FILTER_ALL, label: '全部订单', count: totalCount },
    { value: ORDER_STATUS_PENDING, label: ORDER_STATUS_PENDING, count: pendingCount },
    { value: ORDER_STATUS_PRINTING, label: ORDER_STATUS_PRINTING, count: printingCount },
    { value: ORDER_STATUS_COMPLETED, label: ORDER_STATUS_COMPLETED, count: completedCount },
  ]

  const normalizedSearch = normalizeOrderNo(searchText)
  const visibleOrders = orders.filter((order) => {
    const matchesStatus = filter === FILTER_ALL || order.status === filter
    const matchesSearch =
      normalizedSearch === '' || normalizeOrderNo(order.orderNo).includes(normalizedSearch)
    return matchesStatus && matchesSearch
  })

  const activeOrder =
    visibleOrders.find((order) => order.orderNo === selectedOrderNo) ??
    visibleOrders[0] ??
    null
  const activeNextStatus = activeOrder ? getNextOrderStatus(activeOrder.status) : null

  function handleFilterChange(value) {
    setFilter(value)
    setStatusError('')
    setFeedback('')
  }

  function handleSearchInput(value) {
    setSearchText(value)
    setStatusError('')
    setFeedback('')
  }

  function handleSearchChange(event) {
    handleSearchInput(event.target.value)
  }

  function handleResetFilters() {
    setFilter(FILTER_ALL)
    setSearchText('')
    setStatusError('')
    setFeedback('')
  }

  function handleRefresh() {
    loadOrders()
    setStatusError('')
    setFeedback('')
  }

  function handleSelectOrder(orderNo) {
    setSelectedOrderNo(orderNo)
    setStatusError('')
    setFeedback('')
  }

  function handleAdvanceStatus(order) {
    if (statusLockRef.current) {
      return
    }
    const nextStatus = getNextOrderStatus(order.status)
    if (!nextStatus) {
      return
    }

    setStatusError('')
    setFeedback('')
    const result = updateOrderStatus(order.orderNo, nextStatus)
    if (!result.ok) {
      setStatusError(result.error)
      return
    }

    setOrders(result.orders)
    setSelectedOrderNo(result.order.orderNo)
    setFeedback(`订单 ${result.order.orderNo} 已更新为“${result.order.status}”。`)

    statusLockRef.current = true
    setIsStatusUpdating(true)
    statusTimerRef.current = window.setTimeout(() => {
      statusLockRef.current = false
      setIsStatusUpdating(false)
      statusTimerRef.current = null
    }, STATUS_UPDATE_LOCK_MS)
  }

  return (
    <div className="admin-page">
      <header className="admin-topbar">
        <div className="admin-topbar-inner">
          <div className="admin-brand">
            <span className="admin-brand-mark" aria-hidden="true">
              PG
            </span>
            <div>
              <strong>PrintGuard</strong>
              <span>店员管理后台</span>
            </div>
          </div>
          <button type="button" className="admin-back-button" onClick={onBack}>
            ← 返回首页
          </button>
        </div>
      </header>

      <main className="admin-main">
        <div className="admin-heading">
          <div>
            <h1>店员管理后台</h1>
            <p>查看并处理本机浏览器中保存的打印订单。</p>
          </div>
          <button type="button" className="admin-refresh-button" onClick={handleRefresh}>
            刷新订单
          </button>
        </div>

        <section className="admin-stats" aria-label="订单统计">
          {stats.map((stat) => (
            <article key={stat.key} className={`admin-stat-card is-${stat.tone}`}>
              <span className="admin-stat-label">{stat.label}</span>
              <strong className="admin-stat-value">{stat.value}</strong>
            </article>
          ))}
        </section>

        {loadState === 'loading' && (
          <div className="admin-card admin-state-card">
            <strong>正在读取订单…</strong>
            <p>请稍候。</p>
          </div>
        )}

        {loadState === 'error' && (
          <div className="admin-card admin-state-card is-error" role="alert">
            <strong>订单读取失败</strong>
            <p>{loadError}</p>
            <button type="button" className="admin-primary-button" onClick={handleRefresh}>
              重新读取
            </button>
          </div>
        )}

        {loadState === 'ready' && (
          <>
            {feedback && (
              <p className="admin-feedback" role="status">
                {feedback}
              </p>
            )}

            <section className="admin-toolbar" aria-label="订单筛选与搜索">
              <div className="admin-search">
                <label htmlFor="admin-order-search">搜索订单编号</label>
                <div className="admin-search-row">
                  <input
                    id="admin-order-search"
                    type="search"
                    value={searchText}
                    onChange={handleSearchChange}
                    placeholder="输入订单编号，例如 PG20261223-123456"
                    autoComplete="off"
                    spellCheck={false}
                  />
                  {searchText && (
                    <button
                      type="button"
                      className="admin-clear-button"
                      onClick={() => handleSearchInput('')}
                    >
                      清空
                    </button>
                  )}
                </div>
              </div>

              <div className="admin-filters" role="group" aria-label="按订单状态筛选">
                {filterOptions.map((option) => {
                  const active = filter === option.value
                  return (
                    <button
                      key={option.value}
                      type="button"
                      className={`admin-filter-button${active ? ' is-active' : ''}`}
                      aria-pressed={active}
                      onClick={() => handleFilterChange(option.value)}
                    >
                      {option.label}
                      <span className="admin-filter-count">{option.count}</span>
                    </button>
                  )
                })}
              </div>
            </section>

            <div className="admin-layout">
              <section className="admin-card admin-list-panel" aria-labelledby="admin-list-title">
                <div className="admin-panel-head">
                  <h2 id="admin-list-title">订单列表</h2>
                  <span className="admin-result-count">共 {visibleOrders.length} 笔</span>
                </div>

                {visibleOrders.length === 0 ? (
                  <div className="admin-empty">
                    <strong>{orders.length === 0 ? '暂无订单' : '没有符合条件的订单'}</strong>
                    <p>
                      {orders.length === 0
                        ? '顾客提交订单后，订单会自动出现在这里。'
                        : '请调整状态筛选或搜索关键词后再试。'}
                    </p>
                    {orders.length > 0 && (
                      <button
                        type="button"
                        className="admin-secondary-button"
                        onClick={handleResetFilters}
                      >
                        重置筛选
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="admin-order-list">
                    {visibleOrders.map((order) => {
                      const active = activeOrder?.orderNo === order.orderNo
                      return (
                        <button
                          key={order.orderNo}
                          type="button"
                          className={`admin-order-item${active ? ' is-active' : ''}`}
                          aria-pressed={active}
                          onClick={() => handleSelectOrder(order.orderNo)}
                        >
                          <span className="admin-order-item-head">
                            <span className="admin-order-no">{order.orderNo}</span>
                            <span
                              className={`admin-status-badge is-${getOrderStatusTone(order.status)}`}
                            >
                              {order.status}
                            </span>
                          </span>
                          <span className="admin-order-file">
                            {order.file.name} · 共 {order.file.pages} 页
                          </span>
                          <span className="admin-order-meta">
                            <span>{order.print.paper}</span>
                            <span>{order.print.color}</span>
                            <span>{order.print.sides}</span>
                            <span>{order.print.copies} 份</span>
                            <span>{order.print.binding}</span>
                          </span>
                          <span className="admin-order-time">
                            创建时间：{formatOrderTime(order.createdAt)}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </section>

              <aside className="admin-card admin-detail-panel" aria-labelledby="admin-detail-title">
                <div className="admin-panel-head">
                  <h2 id="admin-detail-title">订单详情</h2>
                </div>

                {activeOrder ? (
                  <>
                    <OrderDetails order={activeOrder} />

                    {Array.isArray(activeOrder.check?.warnings) &&
                      activeOrder.check.warnings.length > 0 && (
                        <div className="admin-risk-note">
                          <strong>顾客已确认的风险</strong>
                          <ul>
                            {activeOrder.check.warnings.map((warning) => (
                              <li key={warning}>{warning}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                    <div className="admin-status-editor">
                      <h3>修改订单状态</h3>
                      <div className="admin-status-steps" aria-label="订单状态进度">
                        {ORDER_STATUS_OPTIONS.map((status, index) => {
                          const currentIndex = ORDER_STATUS_OPTIONS.indexOf(activeOrder.status)
                          let stepClass = ''
                          if (index < currentIndex) {
                            stepClass = ' is-done'
                          } else if (index === currentIndex) {
                            stepClass = ' is-current'
                          }
                          return (
                            <span key={status} className={`admin-status-step${stepClass}`}>
                              {status}
                            </span>
                          )
                        })}
                      </div>

                      {activeNextStatus ? (
                        <button
                          type="button"
                          className="admin-status-button"
                          onClick={() => handleAdvanceStatus(activeOrder)}
                          disabled={isStatusUpdating}
                        >
                          {isStatusUpdating
                            ? '状态已更新…'
                            : activeOrder.status === ORDER_STATUS_PENDING
                              ? '开始打印（改为打印中）'
                              : '标记已完成（改为已完成）'}
                        </button>
                      ) : activeOrder.status === ORDER_STATUS_COMPLETED ? (
                        <p className="admin-completed-note">该订单已完成，无需继续修改状态。</p>
                      ) : (
                        <p className="admin-completed-note">当前订单状态无法继续修改。</p>
                      )}

                      {statusError && (
                        <p className="admin-inline-error" role="alert">
                          {statusError}
                        </p>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="admin-detail-empty">
                    <p>
                      {orders.length === 0
                        ? '暂无订单，顾客提交订单后可在这里查看详情。'
                        : '请选择左侧订单查看详情。'}
                    </p>
                  </div>
                )}
              </aside>
            </div>
          </>
        )}
      </main>
    </div>
  )
}

export default Admin
