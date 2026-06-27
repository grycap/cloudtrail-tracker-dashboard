import dayjs from 'dayjs'
import JSZip from 'jszip'
import { saveAs } from 'file-saver'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import {
  Chart,
  Title,
  Tooltip,
  Legend,
  BarElement,
  LineElement,
  CategoryScale,
  LinearScale,
  PointElement,
  Filler,
} from 'chart.js'
import ChartDataLabels from 'chartjs-plugin-datalabels'
import type { ChartData, ChartOptions } from 'chart.js'
import type { Context as DataLabelsContext } from 'chartjs-plugin-datalabels'
import type { PDFFont, PDFPage } from 'pdf-lib'

import { REFERDATA } from '../../data/evenprac'
import { calculateFinalGrade } from './SearchByGroup.utils'
import type { StudentProgress } from '../../stores/interfaces/studentProgress'

Chart.register(Title, Tooltip, Legend, BarElement, LineElement, CategoryScale, LinearScale, PointElement, Filler, ChartDataLabels)

const CHART_WIDTH = 900
const CHART_HEIGHT = 420
const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const PAGE_MARGIN = 42
const PDF_CHART_WIDTH = PAGE_WIDTH - PAGE_MARGIN * 2
const PDF_CHART_HEIGHT = 220
const PLATFORM_URL = 'https://dashboard.cursocloudaws.net'

const PDF_COLORS = {
  primary: rgb(0.20, 0.60, 0.42),
  primaryDark: rgb(0.08, 0.25, 0.18),
  primaryPale: rgb(0.91, 0.97, 0.94),
  text: rgb(0.10, 0.15, 0.13),
  muted: rgb(0.38, 0.44, 0.41),
  border: rgb(0.83, 0.87, 0.85),
  surface: rgb(0.96, 0.97, 0.97),
  white: rgb(1, 1, 1),
}

const colorPalette = [
  'rgba(66, 133, 244, 1)',
  'rgba(15, 157, 88, 1)',
  'rgba(244, 180, 0, 1)',
  'rgba(219, 68, 55, 1)',
  'rgba(171, 71, 188, 1)',
  'rgba(0, 172, 193, 1)',
  'rgba(124, 179, 66, 1)',
  'rgba(251, 140, 0, 1)',
  'rgba(84, 110, 122, 1)',
]

const waitForPaint = () => new Promise<void>((resolve) => {
  if (typeof requestAnimationFrame !== 'undefined') {
    requestAnimationFrame(() => resolve())
  } else {
    setTimeout(resolve, 100)
  }
})

const canvasToBytes = (canvas: HTMLCanvasElement): Promise<ArrayBuffer> =>
  new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => blob
        ? blob.arrayBuffer().then(resolve).catch(reject)
        : reject(new Error('Unable to render chart image')),
      'image/png',
    )
  })

type ReportChartType = 'bar' | 'line'
type ReportChartData = ChartData<ReportChartType, number[], string>
type ReportChartOptions = ChartOptions<ReportChartType>

const createChartImage = async (
  type: ReportChartType,
  data: ReportChartData,
  options: ReportChartOptions,
): Promise<ArrayBuffer> => {
  const canvas = document.createElement('canvas')
  canvas.width = CHART_WIDTH
  canvas.height = CHART_HEIGHT
  canvas.style.display = 'none'
  document.body.appendChild(canvas)

  try {
    const chart = new Chart(canvas, {
      type,
      data,
      options: {
        responsive: false,
        animation: false,
        ...options,
      },
    })

    await waitForPaint()
    const bytes = await canvasToBytes(canvas)
    chart.destroy()
    return bytes
  } finally {
    document.body.removeChild(canvas)
  }
}

// Darkens an rgba color by reducing each channel by the given factor (0-1)
const darkenColor = (rgba: string, factor = 0.6): string => {
  const match = rgba.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
  if (!match) return rgba
  const [r, g, b] = match.slice(1).map((v) => Math.round(Number(v) * factor))
  return `rgba(${r}, ${g}, ${b}, 1)`
}

const getReferenceData = (courseLabel: string) => {
  if (courseLabel === 'MUCNAP-ICP' || courseLabel === 'MUCC-DDS') {
    return REFERDATA.REFERDATA1
  }

  return REFERDATA.REFERDATA
}


const buildCompletionTimeline = (rows: StudentProgress[], subjects: string[], courseLabel: string) => {
  const referenceData = getReferenceData(courseLabel) as Record<string, Record<string, number>>
  const allDays = new Set<string>()
  const subjectToDayProgress: Record<string, Record<string, number>> = {}

  for (const subject of subjects) {
    const row = rows.find((item) => item.subject === subject)
    const allowedEvents = (referenceData[subject] || {}) as Record<string, number>
    const events = [...(row?.events || [])].sort((a, b) => new Date(a.eventTime).getTime() - new Date(b.eventTime).getTime())

    if (!events.length || !Object.keys(allowedEvents).length) {
      subjectToDayProgress[subject] = {}
      continue
    }

    const totals = { ...allowedEvents }

    const totalRequired = Object.values(totals).reduce((sum, value) => sum + value, 0)
    if (!totalRequired) {
      subjectToDayProgress[subject] = {}
      continue
    }

    const firstDay = dayjs(events[0].eventTime).format('YYYY-MM-DD')
    const dayProgress: Record<string, number> = {
      [dayjs(firstDay).subtract(1, 'day').format('YYYY-MM-DD')]: 0,
    }

    let completed = 0
    for (const event of events) {
      if (!totals[event.eventName]) continue

      totals[event.eventName] -= 1
      completed += 1

      const day = dayjs(event.eventTime).format('YYYY-MM-DD')
      const percent = Number(((completed / totalRequired) * 100).toFixed(2))
      dayProgress[day] = percent
      allDays.add(day)
    }

    subjectToDayProgress[subject] = dayProgress
  }

  return {
    allDays: Array.from(allDays).sort((a, b) => new Date(a).getTime() - new Date(b).getTime()),
    subjectToDayProgress,
  }
}

type PdfTranslations = {
  title: string
  subject: string
  dateRange: string
  generatedAt: string
  studentId: string
  grade: string
  progressLabel: string
  progressByLab: string
  timeProgression: string
  missingEvents: string
  lab: string
  event: string
  missingCount: string
  noMissingEvents: string
  page: string
  unknownStudent: string
  reportFileSuffix: string
}

type MissingEventRow = {
  lab: string
  eventName: string
  missing: number
}

const buildProgressChartData = (rows: StudentProgress[], translations: PdfTranslations) => {
  const labels = Array.from(new Set(rows.map((row) => row.subject)))
  const progressMap = new Map(rows.map((row) => [row.subject, row.progress]))
  const data = labels.map((label) => Number((progressMap.get(label) ?? 0).toFixed(2)))

  return {
    labels,
    datasets: [
      {
        label: translations.progressLabel,
        data,
        backgroundColor: data.map((value) => (
          value >= 80 ? 'rgba(80, 160, 105, 0.86)' : value > 40 ? 'rgba(225, 169, 70, 0.86)' : 'rgba(210, 92, 92, 0.86)'
        )),
        borderColor: data.map((value) => (
          value >= 80 ? 'rgba(58, 125, 80, 1)' : value > 40 ? 'rgba(183, 128, 37, 1)' : 'rgba(170, 66, 66, 1)'
        )),
        borderWidth: 0,
        borderRadius: 10,
        maxBarThickness: 46,
      },
    ],
  }
}

const buildTimelineChartData = (rows: StudentProgress[], subjects: string[], courseLabel: string) => {
  const { allDays, subjectToDayProgress } = buildCompletionTimeline(rows, subjects, courseLabel)

  return {
    labels: allDays.map((day) => dayjs(day).format('DD/MM/YYYY')),
    datasets: subjects.map((subject, index) => {
      const dayProgress = subjectToDayProgress[subject] || {}
      let lastPercent = 0

      return {
        label: subject,
        data: allDays.map((day) => {
          if (dayProgress[day] !== undefined) {
            lastPercent = dayProgress[day]
          }

          return lastPercent
        }),
        fill: false,
        borderColor: colorPalette[index % colorPalette.length],
        backgroundColor: colorPalette[index % colorPalette.length],
        borderWidth: 2,
        tension: 0.25,
        pointRadius: 2,
        pointHoverRadius: 3,
      }
    }),
  }
}

const baseScales = {
  x: {
    grid: { display: false },
    ticks: {
      color: '#4b5563',
      font: { size: 11, family: 'Helvetica' },
      maxRotation: 35,
      minRotation: 0,
      autoSkip: true,
      maxTicksLimit: 10,
    },
  },
  y: {
    beginAtZero: true,
    min: 0,
    max: 100,
    grid: { color: 'rgba(15, 23, 42, 0.08)' },
    border: { display: false },
    ticks: {
      color: '#6b7280',
      font: { size: 11, family: 'Helvetica' },
      stepSize: 20,
    },
  },
}

const drawPageBackground = (page: PDFPage) => {
  page.drawRectangle({ x: 0, y: 0, width: PAGE_WIDTH, height: PAGE_HEIGHT, color: PDF_COLORS.white })
}

const drawBrand = (page: PDFPage, boldFont: PDFFont) => {
  const iconX = PAGE_MARGIN
  const iconY = PAGE_HEIGHT - 58

  page.drawRectangle({ x: iconX, y: iconY, width: 30, height: 30, color: PDF_COLORS.primary })
  page.drawEllipse({ x: iconX + 15, y: iconY + 15, xScale: 8, yScale: 5, color: PDF_COLORS.white })
  page.drawEllipse({ x: iconX + 11, y: iconY + 17, xScale: 4, yScale: 4, color: PDF_COLORS.white })
  page.drawEllipse({ x: iconX + 18, y: iconY + 18, xScale: 5, yScale: 5, color: PDF_COLORS.white })
  page.drawText('CloudTrail-Tracker', {
    x: iconX + 40,
    y: iconY + 9,
    size: 14,
    font: boldFont,
    color: PDF_COLORS.primaryDark,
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
    start: { x: PAGE_MARGIN, y: y + 14 },
    end: { x: PAGE_WIDTH - PAGE_MARGIN, y: y + 14 },
    thickness: 0.6,
    color: PDF_COLORS.border,
  })
  page.drawText(PLATFORM_URL, { x: PAGE_MARGIN, y, size: 8, font: boldFont, color: PDF_COLORS.primary })
  const pageText = `${pageLabel} ${pageNumber}`
  page.drawText(pageText, {
    x: PAGE_WIDTH - PAGE_MARGIN - font.widthOfTextAtSize(pageText, 8),
    y,
    size: 8,
    font,
    color: PDF_COLORS.muted,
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
    color: PDF_COLORS.surface,
    borderColor: PDF_COLORS.border,
    borderWidth: 0.6,
  })
  page.drawText(label.toUpperCase(), { x: x + 12, y: y + 30, size: 7, font: boldFont, color: PDF_COLORS.muted })
  page.drawText(value || '-', { x: x + 12, y: y + 13, size: 10, font, color: PDF_COLORS.text })
}

const drawSectionTitle = (page: PDFPage, font: PDFFont, text: string, y: number) => {
  page.drawText(text, {
    x: PAGE_MARGIN,
    y,
    size: 13,
    font,
    color: PDF_COLORS.text,
  })
}

const splitText = (text: string, font: PDFFont, size: number, maxWidth: number) => {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let line = ''

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      line = candidate
    } else {
      if (line) lines.push(line)
      line = word
    }
  }

  if (line) lines.push(line)
  return lines.length ? lines : ['']
}

const buildMissingEvents = (
  rows: StudentProgress[],
  subjects: string[],
  courseLabel: string,
): MissingEventRow[] => {
  const referenceData = getReferenceData(courseLabel) as Record<string, Record<string, number>>
  const counts: Record<string, number> = {}

  for (const row of rows) {
    for (const event of row.events || []) {
      counts[event.eventName] = (counts[event.eventName] || 0) + 1
    }
  }

  const remaining = { ...counts }
  const missingRows: MissingEventRow[] = []

  for (const subject of Object.keys(referenceData)) {
    if (!subjects.includes(subject)) continue

    for (const [eventName, requiredValue] of Object.entries(referenceData[subject] || {})) {
      if (eventName === 'totalref') continue
      const required = Number(requiredValue)
      const available = remaining[eventName] || 0

      if (available >= required) {
        remaining[eventName] = available - required
      } else {
        remaining[eventName] = 0
        missingRows.push({ lab: subject, eventName, missing: required - available })
      }
    }
  }

  return missingRows.filter((row) => row.missing > 0)
}

const drawTableHeader = (
  page: PDFPage,
  boldFont: PDFFont,
  y: number,
  translations: PdfTranslations,
) => {
  const rowHeight = 26
  const labWidth = 112
  const eventWidth = 325

  page.drawRectangle({
    x: PAGE_MARGIN,
    y: y - rowHeight,
    width: PDF_CHART_WIDTH,
    height: rowHeight,
    color: PDF_COLORS.primaryDark,
  })
  page.drawText(translations.lab, { x: PAGE_MARGIN + 9, y: y - 17, size: 8, font: boldFont, color: PDF_COLORS.white })
  page.drawText(translations.event, { x: PAGE_MARGIN + labWidth + 9, y: y - 17, size: 8, font: boldFont, color: PDF_COLORS.white })
  page.drawText(translations.missingCount, {
    x: PAGE_MARGIN + labWidth + eventWidth + 9,
    y: y - 17,
    size: 8,
    font: boldFont,
    color: PDF_COLORS.white,
  })
  return y - rowHeight
}

const drawMissingEventsPages = (
  pdfDoc: PDFDocument,
  rows: MissingEventRow[],
  font: PDFFont,
  boldFont: PDFFont,
  translations: PdfTranslations,
) => {
  let pageNumber = 2
  let page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT])
  drawPageBackground(page)
  drawBrand(page, boldFont)
  page.drawText(translations.missingEvents, {
    x: PAGE_MARGIN,
    y: PAGE_HEIGHT - 92,
    size: 15,
    font: boldFont,
    color: PDF_COLORS.text,
  })
  let y = drawTableHeader(page, boldFont, PAGE_HEIGHT - 112, translations)
  const labWidth = 112
  const eventWidth = 325
  const countWidth = PDF_CHART_WIDTH - labWidth - eventWidth

  const addPage = () => {
    drawFooter(page, font, boldFont, pageNumber, translations.page)
    pageNumber += 1
    page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT])
    drawPageBackground(page)
    drawBrand(page, boldFont)
    page.drawText(translations.missingEvents, {
      x: PAGE_MARGIN,
      y: PAGE_HEIGHT - 92,
      size: 15,
      font: boldFont,
      color: PDF_COLORS.text,
    })
    y = drawTableHeader(page, boldFont, PAGE_HEIGHT - 112, translations)
  }

  if (!rows.length) {
    page.drawRectangle({ x: PAGE_MARGIN, y: y - 42, width: PDF_CHART_WIDTH, height: 42, color: PDF_COLORS.primaryPale })
    page.drawText(translations.noMissingEvents, {
      x: PAGE_MARGIN + 12,
      y: y - 25,
      size: 9,
      font,
      color: PDF_COLORS.primaryDark,
    })
    drawFooter(page, font, boldFont, pageNumber, translations.page)
    return
  }

  for (const [index, row] of rows.entries()) {
    const labLines = splitText(row.lab, font, 8, labWidth - 18)
    const eventLines = splitText(row.eventName, font, 8, eventWidth - 18)
    const rowHeight = Math.max(28, Math.max(labLines.length, eventLines.length) * 11 + 12)

    if (y - rowHeight < 55) addPage()

    page.drawRectangle({
      x: PAGE_MARGIN,
      y: y - rowHeight,
      width: PDF_CHART_WIDTH,
      height: rowHeight,
      color: index % 2 === 0 ? PDF_COLORS.white : PDF_COLORS.surface,
      borderColor: PDF_COLORS.border,
      borderWidth: 0.4,
    })
    page.drawLine({
      start: { x: PAGE_MARGIN + labWidth, y },
      end: { x: PAGE_MARGIN + labWidth, y: y - rowHeight },
      thickness: 0.4,
      color: PDF_COLORS.border,
    })
    page.drawLine({
      start: { x: PAGE_MARGIN + labWidth + eventWidth, y },
      end: { x: PAGE_MARGIN + labWidth + eventWidth, y: y - rowHeight },
      thickness: 0.4,
      color: PDF_COLORS.border,
    })

    labLines.forEach((line, lineIndex) => {
      page.drawText(line, { x: PAGE_MARGIN + 9, y: y - 17 - lineIndex * 11, size: 8, font, color: PDF_COLORS.text })
    })
    eventLines.forEach((line, lineIndex) => {
      page.drawText(line, { x: PAGE_MARGIN + labWidth + 9, y: y - 17 - lineIndex * 11, size: 8, font, color: PDF_COLORS.text })
    })

    const count = String(row.missing)
    page.drawText(count, {
      x: PAGE_MARGIN + labWidth + eventWidth + (countWidth - boldFont.widthOfTextAtSize(count, 9)) / 2,
      y: y - 18,
      size: 9,
      font: boldFont,
      color: PDF_COLORS.primaryDark,
    })
    y -= rowHeight
  }

  drawFooter(page, font, boldFont, pageNumber, translations.page)
}


const buildPdfForStudent = async (
  courseLabel: string,
  studentRows: StudentProgress[],
  subjects: string[],
  dateRangeLabel: string,
  generatedAtLabel: string,
  translations: PdfTranslations,
): Promise<Uint8Array> => {
  const barImageBytes = await createChartImage('bar', buildProgressChartData(studentRows, translations), {
    layout: { padding: { top: 22, right: 12, bottom: 4, left: 4 } },
    scales: baseScales,
    datasets: {
      bar: {
        barPercentage: 0.58,
        categoryPercentage: 0.78,
      },
    },
    plugins: {
      legend: { display: false },
      datalabels: {
        align: 'end',
        anchor: 'end',
        offset: 4,
        color: '#374151',
        font: { size: 11, weight: 'bold' },
        formatter: (value: number) => Math.round(value),
      },
    },
  })

  const timelineData = buildTimelineChartData(studentRows, subjects, courseLabel)

  // Pre-compute the exact dataIndex where each dataset first reaches >= 80
  // so display order doesn't depend on chartjs internal call order
  const firstAbove80 = new Map(
    timelineData.datasets.map((ds, i) => {
      const idx = (ds.data as number[]).findIndex((v) => v >= 80)
      return [i, idx] // -1 if never reaches 80
    })
  )

  const timelineImageBytes = await createChartImage('line', timelineData, {
    spanGaps: true,
    layout: {
      padding: { top: 26, right: 12, bottom: 0, left: 4 },
    },
    scales: {
      ...baseScales,
      x: {
        ...baseScales.x,
        ticks: {
          ...baseScales.x.ticks,
          maxTicksLimit: 8,
          maxRotation: 30,
        },
      },
    },
    plugins: {
      legend: {
        position: 'bottom',
        align: 'start',
        labels: {
          color: '#4b5563',
          boxWidth: 10,
          boxHeight: 10,
          padding: 10,
          usePointStyle: true,
          pointStyle: 'line',
          font: { size: 10 },
        },
      },
      datalabels: {
        display: (context: DataLabelsContext) => {
          const idx = firstAbove80.get(context.datasetIndex)
          return idx !== undefined && idx !== -1 && idx === context.dataIndex
        },
        formatter: (value: number) => `${value}%`,
        anchor: 'end',
        align: 'top',
        offset: 3,
        font: { size: 9, weight: 'bold' },
        color: (context: DataLabelsContext) => darkenColor(colorPalette[context.datasetIndex % colorPalette.length], 0.6),
      },
    },
  })

  return createStudentProgressReport({
    barImageBytes,
    timelineImageBytes,
    courseLabel,
    studentRows,
    subjects,
    dateRangeLabel,
    generatedAtLabel,
    translations,
  })
}

export const createStudentProgressReport = async ({
  barImageBytes,
  timelineImageBytes,
  courseLabel,
  studentRows,
  subjects,
  dateRangeLabel,
  generatedAtLabel,
  translations,
}: {
  barImageBytes: ArrayBuffer
  timelineImageBytes: ArrayBuffer
  courseLabel: string
  studentRows: StudentProgress[]
  subjects: string[]
  dateRangeLabel: string
  generatedAtLabel: string
  translations: PdfTranslations
}): Promise<Uint8Array> => {
  const pdfDoc = await PDFDocument.create()
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
  const studentName = studentRows[0]?.studentName ?? translations.unknownStudent
  const barImage = await pdfDoc.embedPng(barImageBytes)
  const lineImage = await pdfDoc.embedPng(timelineImageBytes)
  const page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT])
  drawPageBackground(page)

  const progressBySubject = Object.fromEntries(studentRows.map((r) => [r.subject, r.progress]))
  const mark = subjects.length ? calculateFinalGrade(subjects, progressBySubject).toFixed(1) : '0.0'
  const missingEvents = buildMissingEvents(studentRows, subjects, courseLabel)

  pdfDoc.setTitle(translations.title)
  pdfDoc.setSubject(`${courseLabel} - ${studentName}`)
  pdfDoc.setAuthor('CloudTrail-Tracker')
  pdfDoc.setCreator('CloudTrail-Tracker Dashboard')

  drawBrand(page, boldFont)
  page.drawText(translations.title, {
    x: PAGE_MARGIN,
    y: PAGE_HEIGHT - 100,
    size: 21,
    font: boldFont,
    color: PDF_COLORS.text,
  })
  page.drawRectangle({ x: PAGE_MARGIN, y: PAGE_HEIGHT - 111, width: 48, height: 3, color: PDF_COLORS.primary })

  const metadataY = PAGE_HEIGHT - 176
  const cellWidth = PDF_CHART_WIDTH / 2
  drawMetadataCell(page, font, boldFont, PAGE_MARGIN, metadataY, cellWidth, translations.subject, courseLabel)
  drawMetadataCell(page, font, boldFont, PAGE_MARGIN + cellWidth, metadataY, cellWidth, translations.dateRange, dateRangeLabel)
  drawMetadataCell(page, font, boldFont, PAGE_MARGIN, metadataY - 48, cellWidth, translations.studentId, studentName)
  drawMetadataCell(page, font, boldFont, PAGE_MARGIN + cellWidth, metadataY - 48, cellWidth, translations.generatedAt, generatedAtLabel)

  drawSectionTitle(page, boldFont, translations.progressByLab, metadataY - 82)
  const gradeText = `${translations.grade}  ${mark}/10`
  const gradeWidth = boldFont.widthOfTextAtSize(gradeText, 10) + 24
  page.drawRectangle({
    x: PAGE_WIDTH - PAGE_MARGIN - gradeWidth,
    y: metadataY - 92,
    width: gradeWidth,
    height: 26,
    color: PDF_COLORS.primaryPale,
  })
  page.drawText(gradeText, {
    x: PAGE_WIDTH - PAGE_MARGIN - gradeWidth + 12,
    y: metadataY - 83,
    size: 10,
    font: boldFont,
    color: PDF_COLORS.primaryDark,
  })

  page.drawImage(barImage, {
    x: PAGE_MARGIN,
    y: metadataY - 318,
    width: PDF_CHART_WIDTH,
    height: PDF_CHART_HEIGHT,
  })

  drawSectionTitle(page, boldFont, translations.timeProgression, metadataY - 348)
  page.drawImage(lineImage, {
    x: PAGE_MARGIN,
    y: metadataY - 584,
    width: PDF_CHART_WIDTH,
    height: PDF_CHART_HEIGHT,
  })

  drawFooter(page, font, boldFont, 1, translations.page)
  drawMissingEventsPages(pdfDoc, missingEvents, font, boldFont, translations)

  return pdfDoc.save()
}

export async function downloadStudentProgressReports(
  rows: StudentProgress[],
  courseLabel: string,
  subjects: string[],
  from: number,
  to: number,
  dateRangeLabel: string,
  generatedAtLabel: string,
  translations: PdfTranslations,
) {
  const groupedRows = rows.reduce<Record<string, StudentProgress[]>>((acc, row) => {
    if (!acc[row.studentName]) acc[row.studentName] = []
    acc[row.studentName].push(row)
    return acc
  }, {})

  const students = Object.keys(groupedRows)

  if (!students.length) return

  const pdfsByStudent = await Promise.all(
    students.map(async (studentName) => [
      studentName,
      await buildPdfForStudent(
        courseLabel,
        groupedRows[studentName],
        subjects,
        dateRangeLabel,
        generatedAtLabel,
        translations,
      ),
    ] as const),
  )

  if (pdfsByStudent.length > 1) {
    const zip = new JSZip()
    for (const [studentName, pdfBytes] of pdfsByStudent) {
      zip.file(`${courseLabel}-${studentName}-${translations.reportFileSuffix}.pdf`, pdfBytes)
    }

    const blob = await zip.generateAsync({ type: 'blob' })
    saveAs(blob, `${courseLabel}:${from}-${to}.zip`)
    return
  }

  const [studentName, pdfBytes] = pdfsByStudent[0]
  const blob = new Blob([pdfBytes as unknown as Uint8Array<ArrayBuffer>], { type: 'application/pdf' })
  saveAs(blob, `${courseLabel}-${studentName}-${translations.reportFileSuffix}.pdf`)
}
