import { saveAs } from 'file-saver'
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib'

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const MARGIN = 42
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2
const PLATFORM_URL = 'https://dashboard.cursocloudaws.net'

const COLORS = {
  primary: rgb(0.20, 0.60, 0.42),
  primaryDark: rgb(0.08, 0.25, 0.18),
  primaryPale: rgb(0.91, 0.97, 0.94),
  text: rgb(0.10, 0.15, 0.13),
  muted: rgb(0.38, 0.44, 0.41),
  border: rgb(0.83, 0.87, 0.85),
  surface: rgb(0.96, 0.97, 0.97),
  white: rgb(1, 1, 1),
}

const drawPageBackground = (page: PDFPage) => {
  page.drawRectangle({ x: 0, y: 0, width: PAGE_WIDTH, height: PAGE_HEIGHT, color: COLORS.white })
}

export interface MissingEventReportRow {
  lab: string
  eventName: string
  missing: number
}

interface ReportTranslations {
  title: string
  subject: string
  dateRange: string
  generatedAt: string
  studentId: string
  grade: string
  progressByLab: string
  missingEvents: string
  lab: string
  event: string
  missingCount: string
  noMissingEvents: string
  page: string
  fileSuffix: string
}

export interface CourseReportOptions {
  chartBytes: ArrayBuffer
  courseLabel: string
  studentName: string
  dateRangeLabel: string
  generatedAtLabel: string
  gradeLabel: string
  missingEvents: MissingEventReportRow[]
  translations: ReportTranslations
}

const canvasToBytes = async (canvas: HTMLCanvasElement): Promise<ArrayBuffer> =>
  new Promise((resolve, reject) => {
    canvas.toBlob(async (blob) => {
      if (!blob) {
        reject(new Error('Unable to export chart image'))
        return
      }

      resolve(await blob.arrayBuffer())
    }, 'image/png')
  })

const drawBrand = (page: PDFPage, boldFont: PDFFont) => {
  const iconX = MARGIN
  const iconY = PAGE_HEIGHT - 58

  page.drawRectangle({
    x: iconX,
    y: iconY,
    width: 30,
    height: 30,
    color: COLORS.primary,
  })
  page.drawEllipse({ x: iconX + 15, y: iconY + 15, xScale: 8, yScale: 5, color: COLORS.white })
  page.drawEllipse({ x: iconX + 11, y: iconY + 17, xScale: 4, yScale: 4, color: COLORS.white })
  page.drawEllipse({ x: iconX + 18, y: iconY + 18, xScale: 5, yScale: 5, color: COLORS.white })

  page.drawText('CloudTrail-Tracker', {
    x: iconX + 40,
    y: iconY + 9,
    size: 14,
    font: boldFont,
    color: COLORS.primaryDark,
  })
}

const drawFooter = (
  page: PDFPage,
  font: PDFFont,
  boldFont: PDFFont,
  pageNumber: number,
  pageLabel: string,
) => {
  const y = 25
  page.drawLine({
    start: { x: MARGIN, y: y + 14 },
    end: { x: PAGE_WIDTH - MARGIN, y: y + 14 },
    thickness: 0.6,
    color: COLORS.border,
  })
  page.drawText(PLATFORM_URL, { x: MARGIN, y, size: 8, font: boldFont, color: COLORS.primary })

  const pageText = `${pageLabel} ${pageNumber}`
  page.drawText(pageText, {
    x: PAGE_WIDTH - MARGIN - font.widthOfTextAtSize(pageText, 8),
    y,
    size: 8,
    font,
    color: COLORS.muted,
  })
}

const drawMetadataCell = (
  page: PDFPage,
  font: PDFFont,
  boldFont: PDFFont,
  x: number,
  y: number,
  width: number,
  label: string,
  value: string,
) => {
  page.drawRectangle({
    x,
    y,
    width,
    height: 48,
    color: COLORS.surface,
    borderColor: COLORS.border,
    borderWidth: 0.6,
  })
  page.drawText(label.toUpperCase(), { x: x + 12, y: y + 30, size: 7, font: boldFont, color: COLORS.muted })
  page.drawText(value || '-', { x: x + 12, y: y + 13, size: 10, font, color: COLORS.text })
}

const splitText = (text: string, font: PDFFont, size: number, maxWidth: number) => {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let line = ''

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      line = candidate
      continue
    }

    if (line) lines.push(line)
    line = word
  }

  if (line) lines.push(line)
  return lines.length ? lines : ['']
}

const drawTableHeader = (
  page: PDFPage,
  boldFont: PDFFont,
  y: number,
  translations: ReportTranslations,
) => {
  const rowHeight = 26
  const labWidth = 112
  const eventWidth = 325

  page.drawRectangle({ x: MARGIN, y: y - rowHeight, width: CONTENT_WIDTH, height: rowHeight, color: COLORS.primaryDark })
  page.drawText(translations.lab, { x: MARGIN + 9, y: y - 17, size: 8, font: boldFont, color: COLORS.white })
  page.drawText(translations.event, { x: MARGIN + labWidth + 9, y: y - 17, size: 8, font: boldFont, color: COLORS.white })
  page.drawText(translations.missingCount, {
    x: MARGIN + labWidth + eventWidth + 9,
    y: y - 17,
    size: 8,
    font: boldFont,
    color: COLORS.white,
  })

  return y - rowHeight
}

const drawMissingEventsTable = (
  pdfDoc: PDFDocument,
  firstPage: PDFPage,
  startY: number,
  rows: MissingEventReportRow[],
  font: PDFFont,
  boldFont: PDFFont,
  translations: ReportTranslations,
) => {
  let page = firstPage
  let pageNumber = 1
  let y = startY
  const labWidth = 112
  const eventWidth = 325
  const countWidth = CONTENT_WIDTH - labWidth - eventWidth

  const addPage = () => {
    drawFooter(page, font, boldFont, pageNumber, translations.page)
    page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT])
    drawPageBackground(page)
    pageNumber += 1
    drawBrand(page, boldFont)
    page.drawText(translations.missingEvents, {
      x: MARGIN,
      y: PAGE_HEIGHT - 92,
      size: 15,
      font: boldFont,
      color: COLORS.text,
    })
    y = drawTableHeader(page, boldFont, PAGE_HEIGHT - 112, translations)
  }

  if (!rows.length) {
    page.drawRectangle({ x: MARGIN, y: y - 42, width: CONTENT_WIDTH, height: 42, color: COLORS.primaryPale })
    page.drawText(translations.noMissingEvents, { x: MARGIN + 12, y: y - 25, size: 9, font, color: COLORS.primaryDark })
    drawFooter(page, font, boldFont, pageNumber, translations.page)
    return
  }

  for (const [index, row] of rows.entries()) {
    const labLines = splitText(row.lab, font, 8, labWidth - 18)
    const eventLines = splitText(row.eventName, font, 8, eventWidth - 18)
    const lineCount = Math.max(labLines.length, eventLines.length)
    const rowHeight = Math.max(28, lineCount * 11 + 12)

    if (y - rowHeight < 55) addPage()

    page.drawRectangle({
      x: MARGIN,
      y: y - rowHeight,
      width: CONTENT_WIDTH,
      height: rowHeight,
      color: index % 2 === 0 ? COLORS.white : COLORS.surface,
      borderColor: COLORS.border,
      borderWidth: 0.4,
    })
    page.drawLine({
      start: { x: MARGIN + labWidth, y },
      end: { x: MARGIN + labWidth, y: y - rowHeight },
      thickness: 0.4,
      color: COLORS.border,
    })
    page.drawLine({
      start: { x: MARGIN + labWidth + eventWidth, y },
      end: { x: MARGIN + labWidth + eventWidth, y: y - rowHeight },
      thickness: 0.4,
      color: COLORS.border,
    })

    labLines.forEach((line, lineIndex) => {
      page.drawText(line, { x: MARGIN + 9, y: y - 17 - lineIndex * 11, size: 8, font, color: COLORS.text })
    })
    eventLines.forEach((line, lineIndex) => {
      page.drawText(line, { x: MARGIN + labWidth + 9, y: y - 17 - lineIndex * 11, size: 8, font, color: COLORS.text })
    })

    const countText = String(row.missing)
    page.drawText(countText, {
      x: MARGIN + labWidth + eventWidth + (countWidth - boldFont.widthOfTextAtSize(countText, 9)) / 2,
      y: y - 18,
      size: 9,
      font: boldFont,
      color: COLORS.primaryDark,
    })
    y -= rowHeight
  }

  drawFooter(page, font, boldFont, pageNumber, translations.page)
}

export async function createCourseReport(options: CourseReportOptions) {
  const pdfDoc = await PDFDocument.create()
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
  const chartImage = await pdfDoc.embedPng(options.chartBytes)
  const page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT])
  drawPageBackground(page)

  pdfDoc.setTitle(options.translations.title)
  pdfDoc.setSubject(`${options.courseLabel} - ${options.studentName}`)
  pdfDoc.setAuthor('CloudTrail-Tracker')
  pdfDoc.setCreator('CloudTrail-Tracker Dashboard')

  drawBrand(page, boldFont)
  page.drawText(options.translations.title, {
    x: MARGIN,
    y: PAGE_HEIGHT - 100,
    size: 21,
    font: boldFont,
    color: COLORS.text,
  })
  page.drawRectangle({ x: MARGIN, y: PAGE_HEIGHT - 111, width: 48, height: 3, color: COLORS.primary })

  const metadataY = PAGE_HEIGHT - 176
  const cellWidth = CONTENT_WIDTH / 2
  drawMetadataCell(page, font, boldFont, MARGIN, metadataY, cellWidth, options.translations.subject, options.courseLabel)
  drawMetadataCell(page, font, boldFont, MARGIN + cellWidth, metadataY, cellWidth, options.translations.dateRange, options.dateRangeLabel)
  drawMetadataCell(page, font, boldFont, MARGIN, metadataY - 48, cellWidth, options.translations.studentId, options.studentName)
  drawMetadataCell(page, font, boldFont, MARGIN + cellWidth, metadataY - 48, cellWidth, options.translations.generatedAt, options.generatedAtLabel)

  page.drawText(options.translations.progressByLab, {
    x: MARGIN,
    y: metadataY - 82,
    size: 13,
    font: boldFont,
    color: COLORS.text,
  })

  const gradeText = `${options.translations.grade}  ${options.gradeLabel}`
  const gradeWidth = boldFont.widthOfTextAtSize(gradeText, 10) + 24
  page.drawRectangle({
    x: PAGE_WIDTH - MARGIN - gradeWidth,
    y: metadataY - 92,
    width: gradeWidth,
    height: 26,
    color: COLORS.primaryPale,
  })
  page.drawText(gradeText, {
    x: PAGE_WIDTH - MARGIN - gradeWidth + 12,
    y: metadataY - 83,
    size: 10,
    font: boldFont,
    color: COLORS.primaryDark,
  })

  const chartWidth = CONTENT_WIDTH
  const maxChartHeight = 250
  const proportionalHeight = chartWidth * (chartImage.height / chartImage.width)
  const chartHeight = Math.min(proportionalHeight, maxChartHeight)
  page.drawImage(chartImage, {
    x: MARGIN,
    y: metadataY - 108 - chartHeight,
    width: chartWidth,
    height: chartHeight,
  })

  const sectionTitleY = metadataY - 132 - chartHeight
  page.drawText(options.translations.missingEvents, {
    x: MARGIN,
    y: sectionTitleY,
    size: 13,
    font: boldFont,
    color: COLORS.text,
  })
  const tableY = drawTableHeader(page, boldFont, sectionTitleY - 12, options.translations)
  drawMissingEventsTable(
    pdfDoc,
    page,
    tableY,
    options.missingEvents,
    font,
    boldFont,
    options.translations,
  )

  return pdfDoc.save()
}

export async function downloadCourseChartReport({
  canvas,
  ...options
}: Omit<CourseReportOptions, 'chartBytes'> & { canvas: HTMLCanvasElement }) {
  const pdfBytes = await createCourseReport({ ...options, chartBytes: await canvasToBytes(canvas) })
  const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' })
  saveAs(blob, `${options.courseLabel}-${options.studentName}-${options.translations.fileSuffix}.pdf`)
}
