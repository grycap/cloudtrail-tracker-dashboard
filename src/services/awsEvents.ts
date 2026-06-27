import type { AwsEvent, AwsMetrics } from '../stores/interfaces/aws'

export type RawAwsEvent = AwsEvent & {
  userIdentity_userName?: string
  [key: string]: unknown
}

type EventTimeFormat = 'date-first' | 'time-first'

const pad = (value: number) => value.toString().padStart(2, '0')

export const toRawEvents = (data: unknown): RawAwsEvent[] => (Array.isArray(data) ? (data as RawAwsEvent[]) : [])

export const formatLocalDate = (date: Date, includeTime = false): string => {
  const datePart = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

  if (!includeTime) return datePart

  return `${datePart}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}Z`
}

export const getDashboardDateRange = (range: string, now = new Date()): { start: string; end: string } => {
  if (range === 'last hour' || range === 'last six hours') {
    const startOffsetHours = range === 'last hour' ? 3 : 10
    const endDate = new Date(now.getTime() - 2 * 60 * 60 * 1000)
    const startDate = new Date(now.getTime() - startOffsetHours * 60 * 60 * 1000)

    return {
      start: formatLocalDate(startDate, true),
      end: formatLocalDate(endDate, true),
    }
  }

  const daysToSubtract = range === 'last week' ? 7 : 1
  const startDate = new Date(now.getTime() - daysToSubtract * 24 * 60 * 60 * 1000)

  return {
    start: formatLocalDate(startDate),
    end: formatLocalDate(now),
  }
}

export const calculateAwsMetrics = (events: RawAwsEvent[]): AwsMetrics => {
  const metrics: AwsMetrics = {
    runInstances: 0,
    createDBInstance: 0,
    createFunction: 0,
    createLoadBalancer: 0,
  }

  for (const event of events) {
    if (event.eventName === 'RunInstances') metrics.runInstances++
    if (event.eventName.startsWith('CreateDBInstance')) metrics.createDBInstance++
    if (event.eventName.startsWith('CreateFunction')) metrics.createFunction++
    if (event.eventName === 'CreateLoadBalancer') metrics.createLoadBalancer++
  }

  return metrics
}

export const normalizeAwsEvents = (events: RawAwsEvent[], timeFormat: EventTimeFormat): AwsEvent[] =>
  events.map((event, index) => {
    const date = new Date(event.eventTime)
    const time = `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
    const calendarDate = `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}`

    return {
      ...event,
      id: index + 1,
      formatedTime: timeFormat === 'date-first' ? `${calendarDate} ${time}` : `${time} ${calendarDate}`,
      user: event.userIdentity_userName || event.user,
    }
  })
