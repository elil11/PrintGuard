import { useEffect, useRef, useState } from 'react'
import '../styles/Home.css'

const features = [
  {
    title: '智能文件识别',
    description: '自动识别文件类型和页数，减少看错文件。',
    icon: 'file',
  },
  {
    title: '打印参数防错',
    description: '打印前核对份数、单双面和纸张，避免打错。',
    icon: 'check',
  },
  {
    title: '订单全程追踪',
    description: '从接单到取件都能查看进度，方便核对。',
    icon: 'route',
  },
]

function Home({ sessionActive = false, onEndSession, onStartIntake, onOpenOrderQuery, onOpenAdmin }) {
  const [printOpen, setPrintOpen] = useState(false)

  const confirmRef = useRef(null)

  useEffect(() => {
    if (!printOpen) {
      return undefined
    }

    function onKeyDown(event) {
      if (event.key === 'Escape') {
        setPrintOpen(false)
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [printOpen])

  useEffect(() => {
    if (printOpen) {
      confirmRef.current?.focus()
    }
  }, [printOpen])

  function openPrint() {
    setPrintOpen(true)
  }

  function openQuery() {
    setPrintOpen(false)
    onOpenOrderQuery?.()
  }

  function openAdmin() {
    setPrintOpen(false)
    onOpenAdmin?.()
  }

  function confirmPrint() {
    setPrintOpen(false)
    onStartIntake?.()
  }

  function endSession() {
    onEndSession?.()
  }

  return (
    <div className="home">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            PG
          </span>
          <div>
            <h1>PrintGuard</h1>
            <p>打印店智能防错接单终端</p>
          </div>
        </div>
      </header>

      <main className="stage">
        {sessionActive && (
          <div className="session" role="status">
            <p>本次打印接单已开始，请准备需要打印的文件。</p>
            <button type="button" className="session-end" onClick={endSession}>
              结束接单
            </button>
          </div>
        )}

        <button type="button" className="start-button" onClick={openPrint}>
          开始打印
        </button>
        <button type="button" className="query-button" onClick={openQuery}>
          订单查询
        </button>
        <button type="button" className="admin-entry-button" onClick={openAdmin}>
          店员管理后台
        </button>
      </main>

      <section className="features" aria-label="核心特点">
        {features.map((feature) => (
          <article className="feature-card" key={feature.title}>
            <FeatureIcon name={feature.icon} />
            <h2>{feature.title}</h2>
            <p>{feature.description}</p>
          </article>
        ))}
      </section>

      {printOpen && (
        <div className="overlay" onMouseDown={() => setPrintOpen(false)}>
          <div
            className="dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="print-dialog-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <h2 id="print-dialog-title">开始打印</h2>
            <p>确认后，本机会开始一次新的打印接单。请准备好需要打印的文件。</p>
            <div className="dialog-actions">
              <button type="button" className="dialog-secondary" onClick={() => setPrintOpen(false)}>
                取消
              </button>
              <button
                type="button"
                className="dialog-primary"
                ref={confirmRef}
                onClick={confirmPrint}
              >
                确认开始
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}

function FeatureIcon({ name }) {
  if (name === 'check') {
    return (
      <svg className="feature-icon" viewBox="0 0 48 48" aria-hidden="true">
        <rect width="48" height="48" rx="14" />
        <path d="M14 25.5 20.5 32 34 17" />
      </svg>
    )
  }

  if (name === 'route') {
    return (
      <svg className="feature-icon" viewBox="0 0 48 48" aria-hidden="true">
        <rect width="48" height="48" rx="14" />
        <path d="M16 34V22a6 6 0 0 1 6-6h4" />
        <circle cx="16" cy="34" r="3" />
        <circle cx="32" cy="16" r="3" />
      </svg>
    )
  }

  return (
    <svg className="feature-icon" viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" rx="14" />
      <path d="M18 14h9l7 7v13H18z" />
      <path d="M27 14v7h7" />
    </svg>
  )
}

export default Home
