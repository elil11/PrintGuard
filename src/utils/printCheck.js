export const CHECK_STATUS = {
  PASS: 'pass',
  WARNING: 'warning',
  ERROR: 'error',
}

export const CHECK_STATUS_LABELS = {
  pass: '通过',
  warning: '需要确认',
  error: '必须修正',
}

export const HIGH_COPIES_THRESHOLD = 20
export const MIN_COPIES = 1
export const MAX_COPIES = 99

const VALID_PAPER = ['A4', 'A3']
const VALID_COLOR = ['黑白', '彩色']
const VALID_SIDES = ['单面', '双面']
const VALID_BINDING = ['无装订', '普通装订']

function createItem(id, name, status, reason, suggestion) {
  return { id, name, status, reason, suggestion }
}

function isPdfFileMeta(file) {
  if (!file) {
    return false
  }

  const name = typeof file.name === 'string' ? file.name : ''
  const type = typeof file.type === 'string' ? file.type : ''
  return name.toLowerCase().endsWith('.pdf') || type === 'application/pdf'
}

function parseCopies(rawCopies) {
  if (rawCopies === null || rawCopies === undefined) {
    return null
  }

  const text = String(rawCopies).trim()
  if (!/^\d+$/.test(text)) {
    return null
  }

  const value = Number(text)
  if (!Number.isInteger(value) || value < MIN_COPIES || value > MAX_COPIES) {
    return null
  }

  return value
}

function getRealPageCount(input) {
  const file = input.pdfFile
  if (
    input.fileStatus === 'ready' &&
    file &&
    Number.isInteger(file.pages) &&
    file.pages >= 1 &&
    file.pagesSource === 'pdfjs-dist'
  ) {
    return file.pages
  }

  return null
}

function buildFileChecks(input) {
  const file = input.pdfFile
  const status = input.fileStatus ?? 'idle'
  const errorCode = input.fileErrorCode ?? null
  const checks = []

  if (!file || status === 'idle') {
    checks.push(
      createItem(
        'file-uploaded',
        '文件已上传',
        CHECK_STATUS.ERROR,
        '当前还没有选择需要打印的文件。',
        '请点击“点击选择 PDF 文件”上传一个 PDF 文件。',
      ),
    )
  } else {
    checks.push(
      createItem(
        'file-uploaded',
        '文件已上传',
        CHECK_STATUS.PASS,
        `已选择文件「${file.name}」。`,
        '无需操作。',
      ),
    )
  }

  if (!file || status === 'idle') {
    checks.push(
      createItem(
        'file-format',
        '文件格式为 PDF',
        CHECK_STATUS.ERROR,
        '尚未选择文件，无法判断文件格式。',
        '请先上传 PDF 文件。',
      ),
    )
  } else if (isPdfFileMeta(file)) {
    checks.push(
      createItem(
        'file-format',
        '文件格式为 PDF',
        CHECK_STATUS.PASS,
        `文件「${file.name}」的格式为 PDF。`,
        '无需操作。',
      ),
    )
  } else {
    checks.push(
      createItem(
        'file-format',
        '文件格式为 PDF',
        CHECK_STATUS.ERROR,
        `文件「${file.name}」不是 PDF 格式。`,
        '请重新上传扩展名为 .pdf 的文件。',
      ),
    )
  }

  if (!file || status === 'idle') {
    checks.push(
      createItem(
        'file-readable',
        'PDF 可以正常读取',
        CHECK_STATUS.ERROR,
        '尚未上传文件，无法读取 PDF 内容。',
        '请先上传 PDF 文件。',
      ),
    )
  } else if (status === 'reading') {
    checks.push(
      createItem(
        'file-readable',
        'PDF 可以正常读取',
        CHECK_STATUS.ERROR,
        'PDF 正在读取中，暂时无法确认文件是否能够正常读取。',
        '请等待页数读取完成后，再点击“重新检查”。',
      ),
    )
  } else if (status === 'error') {
    const readableMessages = {
      NOT_PDF: {
        reason: '所选文件不是 PDF，无法按 PDF 方式读取。',
        suggestion: '请重新上传有效的 PDF 文件。',
      },
      PASSWORD: {
        reason: 'PDF 已设置密码，系统无法读取其内容。',
        suggestion: '请取消密码保护后重新上传。',
      },
      EMPTY: {
        reason: '文件内容为空（0 字节），没有可读取的 PDF 数据。',
        suggestion: '请重新上传内容完整的 PDF 文件。',
      },
      INVALID: {
        reason: 'PDF 无法正常读取，文件可能已损坏或内容不完整。',
        suggestion: '请确认文件能在 PDF 阅读器中正常打开后重新上传。',
      },
    }
    const message = readableMessages[errorCode] ?? readableMessages.INVALID
    checks.push(
      createItem(
        'file-readable',
        'PDF 可以正常读取',
        CHECK_STATUS.ERROR,
        message.reason,
        message.suggestion,
      ),
    )
  } else if (status === 'ready') {
    checks.push(
      createItem(
        'file-readable',
        'PDF 可以正常读取',
        CHECK_STATUS.PASS,
        'PDF 已成功读取。',
        '无需操作。',
      ),
    )
  } else {
    checks.push(
      createItem(
        'file-readable',
        'PDF 可以正常读取',
        CHECK_STATUS.ERROR,
        '当前文件状态异常，无法确认 PDF 是否可读。',
        '请重新上传 PDF 文件后再检查。',
      ),
    )
  }

  if (getRealPageCount(input) !== null) {
    checks.push(
      createItem(
        'file-pages',
        'PDF 页数真实有效',
        CHECK_STATUS.PASS,
        `共 ${file.pages} 页，页数来自 PDF 实际解析结果。`,
        '无需操作。',
      ),
    )
  } else if (status === 'reading') {
    checks.push(
      createItem(
        'file-pages',
        'PDF 页数真实有效',
        CHECK_STATUS.ERROR,
        '页数尚未读取完成，目前没有可用的真实页数。',
        '请等待页数读取完成后，再点击“重新检查”。',
      ),
    )
  } else if (status === 'error') {
    checks.push(
      createItem(
        'file-pages',
        'PDF 页数真实有效',
        CHECK_STATUS.ERROR,
        '无法获取 PDF 的真实页数，系统不会估算或编造页数。',
        '请重新上传可正常读取的 PDF 文件。',
      ),
    )
  } else if (file && status === 'ready') {
    checks.push(
      createItem(
        'file-pages',
        'PDF 页数真实有效',
        CHECK_STATUS.ERROR,
        'PDF 页数不是有效的真实读取结果。',
        '请重新上传 PDF 文件后再检查。',
      ),
    )
  } else {
    checks.push(
      createItem(
        'file-pages',
        'PDF 页数真实有效',
        CHECK_STATUS.ERROR,
        '尚未上传文件，没有可用的 PDF 页数。',
        '请先上传并等待 PDF 读取完成。',
      ),
    )
  }

  return checks
}

function buildParamChecks(input) {
  const checks = []

  if (VALID_PAPER.includes(input.paper)) {
    checks.push(
      createItem(
        'param-paper',
        '纸张规格已选择',
        CHECK_STATUS.PASS,
        `已选择纸张规格：${input.paper}。`,
        '无需操作。',
      ),
    )
  } else {
    checks.push(
      createItem(
        'param-paper',
        '纸张规格已选择',
        CHECK_STATUS.ERROR,
        '尚未选择有效的纸张规格。',
        '请选择 A4 或 A3。',
      ),
    )
  }

  if (VALID_COLOR.includes(input.color)) {
    checks.push(
      createItem(
        'param-color',
        '打印颜色已选择',
        CHECK_STATUS.PASS,
        `已选择打印颜色：${input.color}。`,
        '无需操作。',
      ),
    )
  } else {
    checks.push(
      createItem(
        'param-color',
        '打印颜色已选择',
        CHECK_STATUS.ERROR,
        '尚未选择有效的打印颜色。',
        '请选择黑白或彩色。',
      ),
    )
  }

  if (VALID_SIDES.includes(input.sides)) {
    checks.push(
      createItem(
        'param-sides',
        '打印方式已选择',
        CHECK_STATUS.PASS,
        `已选择打印方式：${input.sides}。`,
        '无需操作。',
      ),
    )
  } else {
    checks.push(
      createItem(
        'param-sides',
        '打印方式已选择',
        CHECK_STATUS.ERROR,
        '尚未选择有效的打印方式。',
        '请选择单面或双面。',
      ),
    )
  }

  const copiesNumber = parseCopies(input.copies)
  if (copiesNumber !== null) {
    checks.push(
      createItem(
        'param-copies',
        '打印份数有效',
        CHECK_STATUS.PASS,
        `打印份数为 ${copiesNumber} 份，是 1–99 之间的整数。`,
        '无需操作。',
      ),
    )
  } else {
    const rawValue = String(input.copies ?? '').trim()
    const rawText = rawValue === '' ? '空' : `「${rawValue}」`
    checks.push(
      createItem(
        'param-copies',
        '打印份数有效',
        CHECK_STATUS.ERROR,
        `当前打印份数为${rawText}，不是 1–99 之间的整数。`,
        '请输入 1–99 之间的整数份数。',
      ),
    )
  }

  if (VALID_BINDING.includes(input.binding)) {
    checks.push(
      createItem(
        'param-binding',
        '装订方式已选择',
        CHECK_STATUS.PASS,
        `已选择装订方式：${input.binding}。`,
        '无需操作。',
      ),
    )
  } else {
    checks.push(
      createItem(
        'param-binding',
        '装订方式已选择',
        CHECK_STATUS.ERROR,
        '尚未选择有效的装订方式。',
        '请选择无装订或普通装订。',
      ),
    )
  }

  return checks
}

function buildRiskChecks(input) {
  const checks = []
  const pages = getRealPageCount(input)
  const copiesNumber = parseCopies(input.copies)

  if (pages !== null && input.sides === '双面') {
    if (pages === 1) {
      checks.push(
        createItem(
          'risk-single-page-double-sided',
          '单页文件选择双面打印',
          CHECK_STATUS.WARNING,
          'PDF 只有 1 页，双面打印时背面可能为空白，实际输出张数可能与预期不同。',
          '请确认是否确实需要双面打印；如不需要，可将打印方式改为「单面」并重新检查。',
        ),
      )
    } else if (pages % 2 === 1) {
      checks.push(
        createItem(
          'risk-odd-pages-double-sided',
          '奇数页文件选择双面打印',
          CHECK_STATUS.WARNING,
          `PDF 共 ${pages} 页，双面打印时最后一张纸的背面会留空。`,
          '请确认最后一张纸背面留空是否符合预期；如不需要，可改为「单面」并重新检查。',
        ),
      )
    }
  }

  if (copiesNumber !== null && copiesNumber >= HIGH_COPIES_THRESHOLD) {
    const extras = []
    if (input.paper === 'A3') {
      extras.push('A3 纸张')
    }
    if (input.color === '彩色') {
      extras.push('彩色')
    }
    const extraText = extras.length > 0 ? `（${extras.join('、')}）` : ''

    checks.push(
      createItem(
        'risk-high-copies',
        '打印份数较多',
        CHECK_STATUS.WARNING,
        `当前共 ${copiesNumber} 份${extraText}，打印数量较多，可能与实际需求不一致。`,
        '请再次核对打印份数；确认无误后勾选“我已阅读并确认以上风险”。',
      ),
    )
  }

  if (pages === 1 && input.binding === '普通装订') {
    checks.push(
      createItem(
        'risk-single-page-binding',
        '单页文件选择普通装订',
        CHECK_STATUS.WARNING,
        'PDF 只有 1 页，但选择了普通装订，单页装订后的样式可能与预期不同。',
        '请确认是否确实需要普通装订；如不需要，可改为「无装订」并重新检查。',
      ),
    )
  }

  if (checks.length === 0) {
    checks.push(
      createItem(
        'risk-none',
        '额外风险检查',
        CHECK_STATUS.PASS,
        '未发现页数、双面打印、装订或打印份数方面的额外风险。',
        '无需操作。',
      ),
    )
  }

  return checks
}

export function createCheckSignature(input) {
  const file = input.pdfFile

  return JSON.stringify({
    fileStatus: input.fileStatus ?? 'idle',
    fileErrorCode: input.fileErrorCode ?? null,
    fileName: file?.name ?? null,
    fileSize: file?.size ?? null,
    fileType: file?.type ?? null,
    fileLastModified: file?.lastModified ?? null,
    pages: file?.pages ?? null,
    pagesSource: file?.pagesSource ?? null,
    paper: input.paper ?? null,
    color: input.color ?? null,
    sides: input.sides ?? null,
    binding: input.binding ?? null,
    copies: input.copies ?? '',
  })
}

export function runPrintCheck(input) {
  const fileChecks = buildFileChecks(input)
  const paramChecks = buildParamChecks(input)
  const riskChecks = buildRiskChecks(input)
  const allItems = [...fileChecks, ...paramChecks, ...riskChecks]

  const passCount = allItems.filter((item) => item.status === CHECK_STATUS.PASS).length
  const warningCount = allItems.filter((item) => item.status === CHECK_STATUS.WARNING).length
  const errorCount = allItems.filter((item) => item.status === CHECK_STATUS.ERROR).length

  let overall = CHECK_STATUS.PASS
  if (errorCount > 0) {
    overall = CHECK_STATUS.ERROR
  } else if (warningCount > 0) {
    overall = CHECK_STATUS.WARNING
  }

  return {
    checkedAt: Date.now(),
    signature: createCheckSignature(input),
    fileChecks,
    paramChecks,
    riskChecks,
    summary: {
      passCount,
      warningCount,
      errorCount,
      overall,
    },
  }
}

export function isCheckResultCurrent(result, input) {
  return Boolean(result) && result.signature === createCheckSignature(input)
}
