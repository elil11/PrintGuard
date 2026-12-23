import { useEffect, useState } from 'react'
import OrderDetails from '../components/OrderDetails.jsx'
import { ORDERS_STORAGE_KEY, findOrderByNo } from '../utils/orders.js'
import '../styles/Orders.css'

function lookupOrder(rawOrderNo) {
  const value = String(rawOrderNo ?? '').trim()
  if (!value) {
    return { state: 'error', message: '请输入订单编号。', order: null }
  }

  const result = findOrderByNo(value)
  if (!result.ok) {
    return { state: 'error', message: result.error, order: null }
  }

  if (!result.order) {
    return { state: 'not-found', message: '未找到该订单，请检查订单编号。', order: null }
  }

  return { state: 'found', message: '', order: result.order }
}

function OrderQuery({ initialOrderNo = '', onBack }) {
  const [orderNo, setOrderNo] = useState(initialOrderNo)
  const [queryResult, setQueryResult] = useState(() =>
    initialOrderNo
      ? lookupOrder(initialOrderNo)
      : { state: 'idle', message: '', order: null },
  )

  useEffect(() => {
    function handleStorage(event) {
      if (event.key !== null && event.key !== ORDERS_STORAGE_KEY) {
        return
      }
      setQueryResult((current) => {
        if (current.state !== 'found' || !current.order) {
          return current
        }
        return lookupOrder(current.order.orderNo)
      })
    }

    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  function handleOrderNoChange(event) {
    setOrderNo(event.target.value)
    if (queryResult.state !== 'idle') {
      setQueryResult({ state: 'idle', message: '', order: null })
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    setQueryResult(lookupOrder(orderNo))
  }

  return (
    <div className="order-page">
      <header className="order-topbar">
        <div className="order-topbar-inner">
          <div className="order-brand">
            <span className="order-brand-mark" aria-hidden="true">
              PG
            </span>
            <div>
              <strong>PrintGuard</strong>
              <span>订单查询</span>
            </div>
          </div>
          <button type="button" className="order-back-button" onClick={onBack}>
            ← 返回首页
          </button>
        </div>
      </header>

      <main className="order-main">
        <div className="order-heading">
          <h1>订单查询</h1>
          <p>输入订单编号，查询订单状态和打印信息。</p>
        </div>

        <section className="order-card" aria-labelledby="query-title">
          <h2 id="query-title" className="order-card-title">
            查询订单
          </h2>

          <form className="order-query-form" onSubmit={handleSubmit}>
            <label htmlFor="order-query-no">订单编号</label>
            <input
              id="order-query-no"
              value={orderNo}
              onChange={handleOrderNoChange}
              placeholder="例如 PG20261223-123456"
              autoComplete="off"
              spellCheck={false}
              autoFocus
            />
            <button type="submit" className="order-button primary order-query-submit">
              查询订单
            </button>
          </form>

          {queryResult.state !== 'idle' && queryResult.state !== 'found' && (
            <p className={`order-feedback is-${queryResult.state}`} role="alert">
              {queryResult.message}
            </p>
          )}

          {queryResult.state === 'found' && queryResult.order && (
            <div className="order-result" aria-live="polite">
              <h2 className="order-card-title">订单详情</h2>
              <OrderDetails order={queryResult.order} />
            </div>
          )}
        </section>
      </main>
    </div>
  )
}

export default OrderQuery
