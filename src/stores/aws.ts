import { REFERDATA } from '../data/evenprac'
import { defineStore } from 'pinia'
import { AwsEvent, AwsMetrics } from './interfaces/aws'
import { StudentProgress } from './interfaces/studentProgress'
import api from '../services/api'
import { resolveEventLink } from '../services/eventLinks'
import {
  calculateAwsMetrics,
  getDashboardDateRange,
  normalizeAwsEvents,
  toRawEvents,
} from '../services/awsEvents'
import { EXAMPLE_DATE_RANGE } from '../services/exampleDateRange'
import { calculateStudentProgress } from '../services/studentProgress'

export const useAwsStore = defineStore('aws', {
  state: () => ({
    events: [] as AwsEvent[],
    allUsers: [] as string[],
    filters: {
      eventName: '',
      searchQuery: '',
    },
    metrics: {
      runInstances: 0,
      createDBInstance: 0,
      createFunction: 0,
      createLoadBalancer: 0,
    } as AwsMetrics,
    loading: false,
    selectedRange: 'last hour',
    studentProgressData: [] as StudentProgress[],
  }),
  getters: {
    chartDataServices: (state) => {
      const counts = state.events.reduce((num: Record<string, number>, event) => {
        const service = event.eventSource.split('.')[0]
        num[service] = (num[service] || 0) + 1
        return num
      }, {})

      return {
        labels: Object.keys(counts),
        datasets: [
          {
            label: 'AWS Services Usage',
            data: Object.values(counts),
          },
        ],
      }
    },
    chartDataUsers: (state) => {
      const counts = state.events.reduce((num: Record<string, number>, event) => {
        const user = event.user
        num[user] = (num[user] || 0) + 1
        return num
      }, {})
      return {
        labels: Object.keys(counts),
        datasets: [
          {
            label: 'Users who have used AWS services',
            data: Object.values(counts),
          },
        ],
      }
    },
    formattedEvents: (state) => {
      return state.events.map((event) => {
        const linkConfig = resolveEventLink(event.eventName, event.eventSource)
        return {
          ...event,
          eventLink: linkConfig.url,
          displayTime: new Date(event.eventTime).toLocaleString(),
        }
      })
    },
  },
  actions: {
    async fetchDashboardData(range: string) {
      this.loading = true
      this.selectedRange = range

      try {
        const { start, end } = getDashboardDateRange()

        const eventsRes = await api.client.get('/scan', { params: { from: start, to: end } })
        const rawEvents = toRawEvents(eventsRes.data)

        this.metrics = calculateAwsMetrics(rawEvents)
        this.events = normalizeAwsEvents(rawEvents, 'date-first')
      } catch (error) {
        console.error('Error loading AWS dashboard data:', error)
      } finally {
        this.loading = false
      }
    },
    async getAllUsers(setLoading = true): Promise<string[]> {
      if (setLoading) {
        this.loading = true
      }
      try {
        const response = await api.client.get('/users')
        const rawUsers = (response.data.usernames || response.data) as string[]

        const alucloudUsers = rawUsers
          .filter((u: string) => u.startsWith('alucloud'))
          .sort((a: string, b: string) => Number(a.slice(8)) - Number(b.slice(8)))

        const otherUsers = rawUsers
          .filter((u: string) => !u.startsWith('alucloud'))
          .sort((a: string, b: string) => a.localeCompare(b))

        this.allUsers = [...alucloudUsers, ...otherUsers]

        return this.allUsers
      } catch (error) {
        console.error('Error fetching the user list:', error)
        this.allUsers = []
        return []
      } finally {
        if (setLoading) {
          this.loading = false
        }
      }
    },
    async fetchUserDashboardData(username: string) {
      this.loading = true
      try {
        const fromDate = EXAMPLE_DATE_RANGE.start
        const toDate = EXAMPLE_DATE_RANGE.end

        const [runRes, dbRes, funcRes, lbRes] = await Promise.all([
          api.client.get(`/users/${username}`, { params: { from: fromDate, to: toDate, eventName: 'RunInstances' } }),
          api.client.get(`/users/${username}`, { params: { from: fromDate, to: toDate, eventName: 'CreateDBInstance' } }),
          api.client.get(`/users/${username}`, { params: { from: fromDate, to: toDate, eventName: 'CreateFunction' } }),
          api.client.get(`/users/${username}`, { params: { from: fromDate, to: toDate, eventName: 'CreateLoadBalancer' } }),
        ])

        this.metrics = {
          runInstances: runRes.data.length,
          createDBInstance: dbRes.data.length,
          createFunction: funcRes.data.length,
          createLoadBalancer: lbRes.data.length,
        }

        const eventsRes = await api.client.get(`/users/${username}`, {
          params: { from: fromDate, to: toDate },
        })
        this.events = normalizeAwsEvents(toRawEvents(eventsRes.data), 'time-first')
      } catch (error) {
        console.error(`Error loading data for user ${username}:`, error)
      } finally {
        this.loading = false
      }
    },
    async fetchStudentProgressForUsers(usernames: string[], subjects: string[]) {
      this.loading = true
      try {
        const fromDate = EXAMPLE_DATE_RANGE.start
        const toDate = EXAMPLE_DATE_RANGE.end

        const referDataBySubject = (REFERDATA.REFERDATA || {}) as Record<string, Record<string, number>>
        const normalizedSubjectsSet = new Set(subjects.filter(Boolean))
        const progressDataList: StudentProgress[] = []

        for (const username of usernames) {
          try {
            const eventsRes = await api.client.get(`/users/${username}`, {
              params: { from: fromDate, to: toDate },
            })

            const events = toRawEvents(eventsRes.data)
            progressDataList.push(
              ...calculateStudentProgress(username, events, normalizedSubjectsSet, referDataBySubject),
            )
          } catch (error) {
            console.error(`Error fetching data for user ${username}:`, error)
          }
        }

        this.studentProgressData = progressDataList
      } catch (error) {
        console.error('Error fetching student progress for users:', error)
      } finally {
        this.loading = false
      }
    },
  },
})
