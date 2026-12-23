import * as pdfjsLib from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return '—'
  }

  if (bytes < 1024) {
    return `${bytes} B`
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function isPdfFile(file) {
  if (!file) {
    return false
  }

  const hasPdfName = file.name.toLowerCase().endsWith('.pdf')
  const hasPdfType = file.type === 'application/pdf'
  return hasPdfName || hasPdfType
}

export async function readPdfPageCount(file) {
  let loadingTask = null

  try {
    const data = new Uint8Array(await file.arrayBuffer())

    if (data.byteLength === 0) {
      throw new Error('PDF_EMPTY')
    }

    loadingTask = pdfjsLib.getDocument({ data })
    const pdfDocument = await loadingTask.promise
    const pageCount = pdfDocument.numPages

    if (!Number.isInteger(pageCount) || pageCount < 1) {
      throw new Error('PDF_INVALID')
    }

    return pageCount
  } catch (error) {
    if (error?.name === 'PasswordException') {
      throw new Error('PDF_PASSWORD')
    }

    if (error?.message === 'PDF_EMPTY') {
      throw new Error('PDF_EMPTY')
    }

    throw new Error('PDF_INVALID')
  } finally {
    if (loadingTask) {
      try {
        await loadingTask.destroy()
      } catch {
        // 清理失败不影响已经读取到的页数结果
      }
    }
  }
}
