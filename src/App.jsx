import { useEffect, useState } from 'react'
import Home from './pages/Home.jsx'
import Intake from './pages/Intake.jsx'
import OrderSuccess from './pages/OrderSuccess.jsx'
import OrderQuery from './pages/OrderQuery.jsx'
import Admin from './pages/Admin.jsx'

function getInitialPage() {
  if (typeof window === 'undefined') {
    return 'home'
  }
  if (window.location.hash === '#/admin') {
    return 'admin'
  }
  if (window.location.hash === '#/query') {
    return 'query'
  }
  return 'home'
}

function App() {
  const [page, setPage] = useState(getInitialPage)
  const [lastOrder, setLastOrder] = useState(null)
  const [queryInitialOrderNo, setQueryInitialOrderNo] = useState('')
  const [sessionActive, setSessionActive] = useState(false)

  useEffect(() => {
    function onHashChange() {
      const hash = window.location.hash
      if (hash === '#/admin') {
        setPage('admin')
      } else if (hash === '#/query') {
        setPage('query')
      } else {
        setPage('home')
      }
    }

    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  function navigate(nextPage) {
    setPage(nextPage)

    let nextHash = ''
    if (nextPage === 'admin') {
      nextHash = '#/admin'
    } else if (nextPage === 'query') {
      nextHash = '#/query'
    }

    if (nextHash) {
      if (window.location.hash !== nextHash) {
        window.location.hash = nextHash
      }
    } else if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    }
  }

  function goHome() {
    setQueryInitialOrderNo('')
    setLastOrder(null)
    navigate('home')
  }

  if (page === 'intake') {
    return (
      <Intake
        onBack={goHome}
        onOrderSubmitted={(order) => {
          setLastOrder(order)
          setQueryInitialOrderNo('')
          navigate('success')
        }}
      />
    )
  }

  if (page === 'success' && lastOrder) {
    return (
      <OrderSuccess
        order={lastOrder}
        onQuery={() => {
          setQueryInitialOrderNo(lastOrder.orderNo)
          navigate('query')
        }}
        onHome={goHome}
      />
    )
  }

  if (page === 'query') {
    return <OrderQuery initialOrderNo={queryInitialOrderNo} onBack={goHome} />
  }

  if (page === 'admin') {
    return <Admin onBack={goHome} />
  }

  return (
    <Home
      sessionActive={sessionActive}
      onEndSession={() => setSessionActive(false)}
      onStartIntake={() => {
        setSessionActive(true)
        setLastOrder(null)
        setQueryInitialOrderNo('')
        navigate('intake')
      }}
      onOpenOrderQuery={() => {
        setQueryInitialOrderNo('')
        navigate('query')
      }}
      onOpenAdmin={() => {
        setLastOrder(null)
        setQueryInitialOrderNo('')
        navigate('admin')
      }}
    />
  )
}

export default App
