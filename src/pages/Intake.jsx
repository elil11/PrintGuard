import { useEffect, useRef, useState } from 'react'
import PrintCheckPanel from '../components/PrintCheckPanel.jsx'
import { formatFileSize, isPdfFile, readPdfPageCount } from '../utils/pdf.js'
import {
  CHECK_STATUS,
  MAX_COPIES,
  MIN_COPIES,
  isCheckResultCurrent,
  runPrintCheck,
} from '../utils/printCheck.js'
import { createOrder, formatOrderTime } from '../utils/orders.js'
import '../styles/Intake.css'

const PAPER_OPTIONS = [
  { value: 'A4', label: 'A4', hint: '210 × 297 mm' },
  { value: 'A3', label: 'A3', hint: '297 × 420 mm' },
]

const COLOR_OPTIONS = [
  { value: '黑白', label: '黑白', hint: '经济实惠' },
  { value: '彩色', label: '彩色', hint: '图文更清晰' },
]

const SIDES_OPTIONS = [
  { value: '单面', label: '单面', hint: '每张纸印一面' },
  { value: '双面', label: '双面', hint: '正反面都打印' },
]

const BINDING_OPTIONS = [
  { value: '无装订', label: '无装订', hint: '散页交付' },
  { value: '普通装订', label: '普通装订', hint: '装订成册' },
]

function getCopiesError(rawCopies) {
  const text = String(rawCopies ?? '').trim()
  if (text === '') {
    return '请输入打印份数（1–99 的整数）。'
  }
  if (!/^\d+$/.test(text)) {
    return '打印份数必须是整数，不能输入负数、小数或文字。'
  }
  const value = Number(text)
  if (value < MIN_COPIES) {
    return '打印份数必须大于等于 1 份。'
  }
  if (value > MAX_COPIES) {
    return '打印份数不能超过 99 份。'
  }
  return ''
}

function Intake({ onBack, onOrderSubmitted }) {
  const [pdfFile, setPdfFile] = useState(null)
  const [fileStatus, setFileStatus] = useState('idle')
  const [fileError, setFileError] = useState('')
  const [fileErrorCode, setFileErrorCode] = useState(null)
  const [isDragging, setIsDragging] = useState(false)

  const [paper, setPaper] = useState('A4')
  const [color, setColor] = useState('黑白')
  const [sides, setSides] = useState('单面')
  const [binding, setBinding] = useState('无装订')
  const [copies, setCopies] = useState('1')

  const [checkResult, setCheckResult] = useState(null)
  const [checkStale, setCheckStale] = useState(false)
  const [riskAcknowledged, setRiskAcknowledged] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [confirmCreatedAt, setConfirmCreatedAt] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')

  const inputRef = useRef(null)
  const requestIdRef = useRef(0)
  const hasCheckedRef = useRef(false)
  const cancelButtonRef = useRef(null)
  const submittingRef = useRef(false)

  useEffect(() => {
    return () => {
      requestIdRef.current += 1
    }
  }, [])

  const copiesNumber = Number(copies)
  const copiesError = getCopiesError(copies)
  const isCopiesValid = copiesError === ''

  const checkInput = {
    fileStatus,
    fileErrorCode,
    pdfFile,
    paper,
    color,
    sides,
    binding,
    copies,
  }
  const validCheckResult =
    checkResult && isCheckResultCurrent(checkResult, checkInput) ? checkResult : null
  const isCheckStale = checkStale || (Boolean(checkResult) && !validCheckResult)
  const checkOverall = validCheckResult ? validCheckResult.summary.overall : null
  const canProceed =
    Boolean(validCheckResult) &&
    checkOverall !== CHECK_STATUS.ERROR &&
    (checkOverall !== CHECK_STATUS.WARNING || riskAcknowledged)

  let checkStatusTone = 'idle'
  let checkStatusText = '尚未检查'
  let summaryNote = '请先完成智能检查。'

  if (validCheckResult) {
    if (checkOverall === CHECK_STATUS.ERROR) {
      checkStatusTone = 'error'
      checkStatusText = '存在必须修正的问题'
      summaryNote = '存在必须修正的问题，请按检查建议修改后重新检查。'
    } else if (checkOverall === CHECK_STATUS.WARNING) {
      checkStatusTone = riskAcknowledged ? 'pass' : 'warning'
      checkStatusText = riskAcknowledged ? '风险已确认' : '有风险待确认'
      summaryNote = riskAcknowledged
        ? '风险已确认，可以进入订单确认环节。'
        : '请先勾选“我已阅读并确认以上风险”。'
    } else {
      checkStatusTone = 'pass'
      checkStatusText = '通过'
      summaryNote = '检查已通过，可以进入订单确认环节。'
    }
  } else if (isCheckStale) {
    checkStatusTone = 'warning'
    checkStatusText = '已失效，需重新检查'
    summaryNote = '文件或打印参数已修改，请重新检查后再提交。'
  } else if (!isCopiesValid) {
    checkStatusTone = 'error'
    checkStatusText = '打印份数无效'
    summaryNote = copiesError
  }

  useEffect(() => {
    if (!confirmOpen) {
      return undefined
    }

    cancelButtonRef.current?.focus()

    function onKeyDown(event) {
      if (event.key === 'Escape' && !isSubmitting) {
        setConfirmOpen(false)
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [confirmOpen, isSubmitting])

  function invalidateCheck() {
    setCheckResult(null)
    setRiskAcknowledged(false)
    setConfirmOpen(false)
    setSubmitError('')
    setIsSubmitting(false)
    submittingRef.current = false
    if (hasCheckedRef.current) {
      setCheckStale(true)
    }
  }

  function resetFileInput() {
    if (inputRef.current) {
      inputRef.current.value = ''
    }
  }

  function openFilePicker() {
    const input = inputRef.current
    if (!input) {
      return
    }
    input.value = ''
    input.click()
  }

  async function handleFile(file) {
    if (!file) {
      return
    }

    const requestId = requestIdRef.current + 1
    requestIdRef.current = requestId
    invalidateCheck()
    setFileError('')
    setFileErrorCode(null)

    const baseFile = {
      name: file.name,
      size: file.size,
      type: file.type,
      lastModified: file.lastModified,
    }

    if (!isPdfFile(file)) {
      setPdfFile({ ...baseFile, pages: null, pagesSource: null })
      setFileStatus('error')
      setFileErrorCode('NOT_PDF')
      setFileError('仅支持上传 PDF 文件，请重新选择。')
      resetFileInput()
      return
    }

    setPdfFile({ ...baseFile, pages: null, pagesSource: null })
    setFileStatus('reading')

    try {
      const pages = await readPdfPageCount(file)
      if (requestIdRef.current !== requestId) {
        return
      }
      invalidateCheck()
      setPdfFile({ ...baseFile, pages, pagesSource: 'pdfjs-dist' })
      setFileStatus('ready')
    } catch (error) {
      if (requestIdRef.current !== requestId) {
        return
      }
      invalidateCheck()
      const code =
        error?.message === 'PDF_PASSWORD'
          ? 'PASSWORD'
          : error?.message === 'PDF_EMPTY'
            ? 'EMPTY'
            : 'INVALID'
      const message =
        code === 'PASSWORD'
          ? '该 PDF 已设置密码，暂时无法读取页数。请取消密码保护后重新上传。'
          : code === 'EMPTY'
            ? '文件内容为空（0 字节），无法读取页数。请重新上传有效的 PDF 文件。'
            : '无法识别该文件。请确认它是完整、未损坏的 PDF 文件后重新上传。'
      setPdfFile({ ...baseFile, pages: null, pagesSource: null })
      setFileStatus('error')
      setFileErrorCode(code)
      setFileError(message)
      resetFileInput()
    }
  }

  function handleInputChange(event) {
    const file = event.target.files?.[0]
    handleFile(file)
  }

  function clearFile() {
    requestIdRef.current += 1
    invalidateCheck()
    setPdfFile(null)
    setFileStatus('idle')
    setFileError('')
    setFileErrorCode(null)
    resetFileInput()
  }

  function handleDrop(event) {
    event.preventDefault()
    setIsDragging(false)
    const file = event.dataTransfer.files?.[0]
    if (file) {
      handleFile(file)
    }
  }

  function chooseOption(setter, currentValue, nextValue) {
    if (currentValue === nextValue) {
      return
    }
    setter(nextValue)
    invalidateCheck()
  }

  function handleCopiesInput(event) {
    const next = event.target.value
    if (next !== copies) {
      setCopies(next)
      invalidateCheck()
    }
  }

  function handleCopiesBlur() {
    const next = isCopiesValid ? String(copiesNumber) : copies.trim()
    if (next !== copies) {
      setCopies(next)
      invalidateCheck()
    }
  }

  function stepCopies(delta) {
    const current = isCopiesValid ? copiesNumber : 0
    const next = String(Math.min(MAX_COPIES, Math.max(MIN_COPIES, current + delta)))
    if (next !== copies) {
      setCopies(next)
      invalidateCheck()
    }
  }

  function runCheck() {
    const result = runPrintCheck(checkInput)
    hasCheckedRef.current = true
    setCheckResult(result)
    setCheckStale(false)
    setRiskAcknowledged(false)
    setConfirmOpen(false)
    setSubmitError('')
    setIsSubmitting(false)
    submittingRef.current = false
  }

  function handleRiskAcknowledgedChange(checked) {
    setRiskAcknowledged(checked)
    setSubmitError('')
    if (!checked) {
      setConfirmOpen(false)
    }
  }

  function openOrderConfirm() {
    if (!canProceed || isSubmitting) {
      return
    }
    if (!validCheckResult || !isCheckResultCurrent(validCheckResult, checkInput)) {
      invalidateCheck()
      return
    }
    setConfirmCreatedAt(new Date().toISOString())
    setSubmitError('')
    setConfirmOpen(true)
  }

  function confirmOrder() {
    if (submittingRef.current || !canProceed || !validCheckResult) {
      return
    }
    if (fileStatus !== 'ready' || !pdfFile) {
      return
    }
    if (!isCheckResultCurrent(validCheckResult, checkInput)) {
      invalidateCheck()
      return
    }

    submittingRef.current = true
    setIsSubmitting(true)
    setSubmitError('')

    const warnings = validCheckResult.riskChecks
      .filter((item) => item.status === CHECK_STATUS.WARNING)
      .map((item) => item.name)

    const result = createOrder({
      file: {
        name: pdfFile.name,
        size: pdfFile.size,
        pages: pdfFile.pages,
      },
      print: {
        paper,
        color,
        sides,
        copies: copiesNumber,
        binding,
      },
      check: {
        overall: checkOverall,
        riskAcknowledged: checkOverall === CHECK_STATUS.WARNING ? riskAcknowledged : false,
        warnings,
      },
      createdAt: confirmCreatedAt || new Date().toISOString(),
    })

    if (!result.ok) {
      submittingRef.current = false
      setIsSubmitting(false)
      setSubmitError(result.error)
      return
    }

    setConfirmOpen(false)
    onOrderSubmitted?.(result.order)
  }

  return (
    <div className="intake">
      <header className="intake-topbar">
        <div className="intake-topbar-inner">
          <div className="intake-brand">
            <span className="intake-brand-mark" aria-hidden="true">
              PG
            </span>
            <div>
              <strong>PrintGuard</strong>
              <span>顾客自助接单</span>
            </div>
          </div>
          <button type="button" className="back-button" onClick={onBack}>
            ← 返回首页
          </button>
        </div>
      </header>

      <main className="intake-main">
        <div className="intake-heading">
          <h1>顾客自助接单</h1>
          <p>上传 PDF 文件并设置打印参数，系统会帮你核对关键信息。</p>
        </div>

        <div className="intake-layout">
          <div className="intake-column">
            <section className="intake-card" aria-labelledby="upload-title">
              <div className="card-heading">
                <span className="step-badge" aria-hidden="true">
                  1
                </span>
                <div>
                  <h2 id="upload-title">上传打印文件</h2>
                  <p>选择需要打印的 PDF 文件，系统会自动读取真实页数。</p>
                </div>
              </div>

              <input
                ref={inputRef}
                className="visually-hidden"
                type="file"
                accept="application/pdf,.pdf"
                onChange={handleInputChange}
                tabIndex={-1}
                aria-hidden="true"
              />

              {fileStatus === 'idle' && (
                <button
                  type="button"
                  className={`upload-zone${isDragging ? ' is-dragging' : ''}`}
                  onClick={openFilePicker}
                  onDragOver={(event) => {
                    event.preventDefault()
                    setIsDragging(true)
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                >
                  <UploadIcon />
                  <span className="upload-title">点击选择 PDF 文件</span>
                  <span className="upload-hint">也可以把 PDF 文件拖到这里 · 仅支持 PDF</span>
                </button>
              )}

              {(fileStatus === 'reading' || fileStatus === 'ready') && pdfFile && (
                <div className="file-card" aria-live="polite">
                  <span className="file-icon" aria-hidden="true">
                    PDF
                  </span>
                  <div className="file-info">
                    <p className="file-name">{pdfFile.name}</p>
                    <p className="file-meta">
                      <span>{formatFileSize(pdfFile.size)}</span>
                      {fileStatus === 'reading' ? (
                        <span className="reading-badge">
                          <span className="spinner" aria-hidden="true" />
                          正在读取页数…
                        </span>
                      ) : (
                        <span className="page-badge">共 {pdfFile.pages} 页</span>
                      )}
                    </p>
                  </div>
                  <div className="file-actions">
                    {fileStatus === 'ready' && (
                      <button
                        type="button"
                        className="file-action secondary"
                        onClick={openFilePicker}
                      >
                        重新上传
                      </button>
                    )}
                    <button type="button" className="file-action danger" onClick={clearFile}>
                      {fileStatus === 'reading' ? '取消' : '删除文件'}
                    </button>
                  </div>
                </div>
              )}

              {fileStatus === 'error' && (
                <div className="file-error">
                  <span className="error-icon" aria-hidden="true">
                    !
                  </span>
                  <div className="file-error-body">
                    <p role="alert">{fileError}</p>
                    <button
                      type="button"
                      className="file-action secondary"
                      onClick={openFilePicker}
                    >
                      重新上传
                    </button>
                  </div>
                </div>
              )}
            </section>

            <section className="intake-card" aria-labelledby="settings-title">
              <div className="card-heading">
                <span className="step-badge" aria-hidden="true">
                  2
                </span>
                <div>
                  <h2 id="settings-title">设置打印参数</h2>
                  <p>按需要选择纸张、颜色、打印方式和装订方式。</p>
                </div>
              </div>

              <OptionGroup
                title="纸张规格"
                options={PAPER_OPTIONS}
                value={paper}
                onChange={(value) => chooseOption(setPaper, paper, value)}
              />

              <OptionGroup
                title="打印颜色"
                options={COLOR_OPTIONS}
                value={color}
                onChange={(value) => chooseOption(setColor, color, value)}
              />

              <OptionGroup
                title="打印方式"
                options={SIDES_OPTIONS}
                value={sides}
                onChange={(value) => chooseOption(setSides, sides, value)}
              />

              <div className="setting-group" role="group" aria-label="打印份数">
                <h3>打印份数</h3>
                <div className="copies-row">
                  <button
                    type="button"
                    className="stepper-button"
                    onClick={() => stepCopies(-1)}
                    disabled={!isCopiesValid || copiesNumber <= MIN_COPIES}
                    aria-label="减少一份"
                  >
                    −
                  </button>
                  <input
                    className={`copies-input${isCopiesValid ? '' : ' is-invalid'}`}
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={copies}
                    onChange={handleCopiesInput}
                    onBlur={handleCopiesBlur}
                    aria-label="打印份数"
                    aria-invalid={!isCopiesValid}
                    aria-describedby={isCopiesValid ? 'copies-hint' : 'copies-hint copies-error'}
                  />
                  <button
                    type="button"
                    className="stepper-button"
                    onClick={() => stepCopies(1)}
                    disabled={isCopiesValid && copiesNumber >= MAX_COPIES}
                    aria-label="增加一份"
                  >
                    +
                  </button>
                  <span className="copies-unit">份</span>
                </div>
                {!isCopiesValid && (
                  <p className="field-error" id="copies-error" role="alert">
                    {copiesError}
                  </p>
                )}
                <p className="field-hint" id="copies-hint">
                  默认 1 份，可修改为 1–99 份的整数。
                </p>
              </div>

              <OptionGroup
                title="装订方式"
                options={BINDING_OPTIONS}
                value={binding}
                onChange={(value) => chooseOption(setBinding, binding, value)}
              />
            </section>

            <PrintCheckPanel
              result={validCheckResult}
              isStale={isCheckStale}
              riskAcknowledged={riskAcknowledged}
              onRiskAcknowledgedChange={handleRiskAcknowledgedChange}
              onRunCheck={runCheck}
            />
          </div>

          <aside className="intake-card summary-card" aria-labelledby="summary-title">
            <div className="card-heading">
              <span className="step-badge" aria-hidden="true">
                4
              </span>
              <div>
                <h2 id="summary-title">接单确认</h2>
                <p>完成智能检查后进入订单确认。</p>
              </div>
            </div>

            <dl className="summary-list">
              <div className="summary-row">
                <dt>文件</dt>
                <dd>
                  {fileStatus === 'ready' && pdfFile ? (
                    <span className="summary-file">
                      <span>{pdfFile.name}</span>
                      <span className="summary-sub">
                        {formatFileSize(pdfFile.size)} · 共 {pdfFile.pages} 页
                      </span>
                    </span>
                  ) : fileStatus === 'reading' ? (
                    '正在读取页数…'
                  ) : fileStatus === 'error' ? (
                    '文件未识别，请重新上传'
                  ) : (
                    '尚未上传文件'
                  )}
                </dd>
              </div>
              <div className="summary-row">
                <dt>纸张规格</dt>
                <dd>{paper}</dd>
              </div>
              <div className="summary-row">
                <dt>打印颜色</dt>
                <dd>{color}</dd>
              </div>
              <div className="summary-row">
                <dt>打印方式</dt>
                <dd>{sides}</dd>
              </div>
              <div className="summary-row">
                <dt>打印份数</dt>
                <dd>{isCopiesValid ? `${copiesNumber} 份` : '—'}</dd>
              </div>
              <div className="summary-row">
                <dt>装订方式</dt>
                <dd>{binding}</dd>
              </div>
              <div className="summary-row">
                <dt>防错检查</dt>
                <dd>
                  <span className={`summary-check-status is-${checkStatusTone}`}>
                    {checkStatusText}
                  </span>
                </dd>
              </div>
            </dl>

            <button
              type="button"
              className="confirm-button"
              onClick={openOrderConfirm}
              disabled={!canProceed || isSubmitting}
            >
              进入订单确认
            </button>

            <p className="summary-note">{summaryNote}</p>
          </aside>
        </div>
      </main>

      {confirmOpen && validCheckResult && (
        <div
          className="intake-overlay"
          onMouseDown={() => {
            if (!isSubmitting) {
              setConfirmOpen(false)
            }
          }}
        >
          <div
            className="intake-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-confirm-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <h2 id="order-confirm-title">订单确认</h2>
            <p>请核对以下订单信息，确认无误后点击“确认提交”。</p>

            <dl className="confirm-summary">
              <div>
                <dt>文件名称</dt>
                <dd>{pdfFile?.name}</dd>
              </div>
              <div>
                <dt>PDF 页数</dt>
                <dd>共 {pdfFile?.pages} 页</dd>
              </div>
              <div>
                <dt>文件大小</dt>
                <dd>{formatFileSize(pdfFile?.size ?? 0)}</dd>
              </div>
              <div>
                <dt>纸张规格</dt>
                <dd>{paper}</dd>
              </div>
              <div>
                <dt>打印颜色</dt>
                <dd>{color}</dd>
              </div>
              <div>
                <dt>打印方式</dt>
                <dd>{sides}</dd>
              </div>
              <div>
                <dt>打印份数</dt>
                <dd>{copiesNumber} 份</dd>
              </div>
              <div>
                <dt>装订方式</dt>
                <dd>{binding}</dd>
              </div>
              <div>
                <dt>订单创建时间</dt>
                <dd>{formatOrderTime(confirmCreatedAt)}</dd>
              </div>
              <div>
                <dt>防错检查</dt>
                <dd>
                  {checkOverall === CHECK_STATUS.WARNING ? '存在已确认的风险' : '全部通过'}
                </dd>
              </div>
            </dl>

            <p className="confirm-dialog-note">
              提交后订单会保存在本机浏览器中，不会上传到服务器或数据库。
            </p>

            {submitError && (
              <p className="submit-error" role="alert">
                {submitError}
              </p>
            )}

            <div className="intake-dialog-actions">
              <button
                type="button"
                className="intake-dialog-secondary"
                ref={cancelButtonRef}
                onClick={() => {
                  if (!isSubmitting) {
                    setConfirmOpen(false)
                  }
                }}
                disabled={isSubmitting}
              >
                返回修改
              </button>
              <button
                type="button"
                className="intake-dialog-primary"
                onClick={confirmOrder}
                disabled={isSubmitting}
              >
                {isSubmitting ? '正在提交…' : '确认提交'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function OptionGroup({ title, options, value, onChange }) {
  return (
    <div className="setting-group" role="group" aria-label={title}>
      <h3>{title}</h3>
      <div className="option-grid">
        {options.map((option) => {
          const active = value === option.value
          return (
            <button
              key={option.value}
              type="button"
              className={`option-button${active ? ' is-active' : ''}`}
              aria-pressed={active}
              onClick={() => onChange(option.value)}
            >
              <span className="option-label">
                {option.label}
                <span className="option-check" aria-hidden="true" />
              </span>
              <span className="option-hint">{option.hint}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function UploadIcon() {
  return (
    <svg className="upload-icon" viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" rx="14" />
      <path d="M24 32V16" />
      <path d="m18 22 6-6 6 6" />
      <path d="M14 35h20" />
    </svg>
  )
}

export default Intake
