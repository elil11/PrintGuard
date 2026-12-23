import { formatFileSize } from '../utils/pdf.js'
import { formatOrderTime, getOrderStatusTone } from '../utils/orders.js'

function OrderDetails({ order, showOrderNo = true }) {
  return (
    <>
      <div className="order-status-row">
        <span>当前状态</span>
        <span className={`order-status-badge is-${getOrderStatusTone(order.status)}`}>
          {order.status}
        </span>
      </div>

      <dl className="order-detail-list">
        {showOrderNo && (
          <div>
            <dt>订单编号</dt>
            <dd className="order-detail-no">{order.orderNo}</dd>
          </div>
        )}
        <div>
          <dt>文件名称</dt>
          <dd>{order.file.name}</dd>
        </div>
        <div>
          <dt>PDF 页数</dt>
          <dd>共 {order.file.pages} 页</dd>
        </div>
        <div>
          <dt>文件大小</dt>
          <dd>{formatFileSize(order.file.size)}</dd>
        </div>
        <div>
          <dt>纸张规格</dt>
          <dd>{order.print.paper}</dd>
        </div>
        <div>
          <dt>打印颜色</dt>
          <dd>{order.print.color}</dd>
        </div>
        <div>
          <dt>打印方式</dt>
          <dd>{order.print.sides}</dd>
        </div>
        <div>
          <dt>打印份数</dt>
          <dd>{order.print.copies} 份</dd>
        </div>
        <div>
          <dt>装订方式</dt>
          <dd>{order.print.binding}</dd>
        </div>
        <div>
          <dt>创建时间</dt>
          <dd>{formatOrderTime(order.createdAt)}</dd>
        </div>
      </dl>
    </>
  )
}

export default OrderDetails
