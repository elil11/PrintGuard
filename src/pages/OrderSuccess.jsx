import OrderDetails from '../components/OrderDetails.jsx'
import '../styles/Orders.css'

function OrderSuccess({ order, onQuery, onHome }) {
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
              <span>顾客自助接单</span>
            </div>
          </div>
        </div>
      </header>

      <main className="order-main">
        <section className="order-card order-success-card" aria-labelledby="success-title">
          <div className="order-success-icon" aria-hidden="true">
            ✓
          </div>
          <h1 id="success-title">订单提交成功</h1>
          <p className="order-success-desc">请保存好订单编号，凭编号可以随时查询订单状态。</p>

          <div className="order-no-box">
            <span>订单编号</span>
            <strong>{order.orderNo}</strong>
          </div>

          <OrderDetails order={order} showOrderNo={false} />

          <div className="order-actions">
            <button type="button" className="order-button primary" onClick={onQuery}>
              查询订单
            </button>
            <button type="button" className="order-button secondary" onClick={onHome}>
              返回首页
            </button>
          </div>
        </section>
      </main>
    </div>
  )
}

export default OrderSuccess
