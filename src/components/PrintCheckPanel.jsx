import { CHECK_STATUS, CHECK_STATUS_LABELS } from '../utils/printCheck.js'

const OVERALL_COPY = {
  [CHECK_STATUS.PASS]: {
    title: '检查通过',
    description: '所有检查项均已通过，可以进入订单确认环节。',
  },
  [CHECK_STATUS.WARNING]: {
    title: '发现需要确认的风险',
    description: '没有必须修正的问题，但请阅读风险提示并勾选确认。',
  },
  [CHECK_STATUS.ERROR]: {
    title: '存在必须修正的问题',
    description: '请按以下建议修改文件或打印参数，然后重新检查。',
  },
}

const STATUS_ICONS = {
  [CHECK_STATUS.PASS]: '✓',
  [CHECK_STATUS.WARNING]: '!',
  [CHECK_STATUS.ERROR]: '×',
}

function PrintCheckPanel({
  result,
  isStale,
  riskAcknowledged,
  onRiskAcknowledgedChange,
  onRunCheck,
}) {
  return (
    <section className="intake-card check-card" aria-labelledby="check-title">
      <div className="card-heading">
        <span className="step-badge" aria-hidden="true">
          3
        </span>
        <div>
          <h2 id="check-title">智能防错检查</h2>
          <p>检查文件、打印参数，并提示需要顾客确认的风险。</p>
        </div>
      </div>

      {!result && !isStale && (
        <div className="check-intro">
          <p>点击下方按钮后，系统会根据当前文件和打印参数执行检查。检查结果只对当前设置有效。</p>
          <button type="button" className="check-run-button" onClick={onRunCheck}>
            开始智能检查
          </button>
        </div>
      )}

      {!result && isStale && (
        <div className="check-stale" role="status">
          <span className="check-stale-icon" aria-hidden="true">
            !
          </span>
          <div className="check-stale-body">
            <strong>检查结果已失效</strong>
            <p>文件或打印参数已修改，请重新检查后再提交订单。</p>
          </div>
          <button type="button" className="check-run-button" onClick={onRunCheck}>
            重新检查
          </button>
        </div>
      )}

      {result && (
        <>
          <div className={`check-summary is-${result.summary.overall}`} role="status">
            <span className="check-summary-icon" aria-hidden="true">
              {STATUS_ICONS[result.summary.overall]}
            </span>
            <div>
              <strong>{OVERALL_COPY[result.summary.overall].title}</strong>
              <p>{OVERALL_COPY[result.summary.overall].description}</p>
              <p className="check-counts">
                通过 {result.summary.passCount} 项 · 需要确认 {result.summary.warningCount} 项 · 必须修正{' '}
                {result.summary.errorCount} 项
              </p>
            </div>
          </div>

          <CheckGroup title="文件检查" items={result.fileChecks} />
          <CheckGroup title="打印参数检查" items={result.paramChecks} />
          <CheckGroup title="风险提醒" items={result.riskChecks} />

          {result.summary.overall === CHECK_STATUS.WARNING && (
            <label className="risk-ack">
              <input
                type="checkbox"
                checked={riskAcknowledged}
                onChange={(event) => onRiskAcknowledgedChange(event.target.checked)}
              />
              <span>我已阅读并确认以上风险</span>
            </label>
          )}

          <button type="button" className="check-rerun-button" onClick={onRunCheck}>
            重新检查
          </button>
        </>
      )}
    </section>
  )
}

function CheckGroup({ title, items }) {
  return (
    <div className="check-group">
      <h3>{title}</h3>
      <ul className="check-list">
        {items.map((item) => (
          <li key={item.id} className={`check-item is-${item.status}`}>
            <div className="check-item-head">
              <span className="check-item-icon" aria-hidden="true">
                {STATUS_ICONS[item.status]}
              </span>
              <span className="check-item-name">{item.name}</span>
              <span className="check-status-badge">{CHECK_STATUS_LABELS[item.status]}</span>
            </div>
            <p className="check-detail">
              <span>原因：</span>
              {item.reason}
            </p>
            <p className="check-detail">
              <span>建议：</span>
              {item.suggestion}
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default PrintCheckPanel
