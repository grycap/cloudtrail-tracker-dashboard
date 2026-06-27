<template>
  <section class="page-shell">
    <h1 class="page-title">
      {{ t('searchByGroup.title') }}
    </h1>

    <VaCard class="page-card p-2 sm:p-4 overflow-visible">
      <RangeSelector
        :total-students="awsStore.allUsers.filter((u) => u.startsWith('alucloud')).length"
        :courses="courseOptions"
        @filterApplied="handleFilterApplied"
      />
    </VaCard>

    <div
      v-if="awsStore.loading"
      class="loading-overlay"
    >
      <LoadingSpinner />
    </div>

    <div
      v-else-if="hasSearched"
      class="mt-6 mb-4"
    >
      <template v-if="hasResults">
        <VaCard class="page-card p-2 sm:p-4 overflow-visible">
          <VaCard class="content-card">
            <div
              class="progress-stats group-stats"
              :class="{ 'single-student': singleStudentSelected }"
            >
              <div
                v-if="singleStudentSelected"
                class="stat-hero single-student-hero"
              >
                <div class="stat-item stat-item--wide">
                  <span class="stat-label plain-text">{{ t('searchByGroup.user') }}</span>
                  <span class="stat-value">alucloud{{ selectedStudentsFrom }}</span>
                </div>
                <div
                  v-if="singleStudentFinalGrade !== null"
                  class="stat-item stat-item--avg"
                >
                  <div class="doughnut-container">
                    <Doughnut
                      :number="singleStudentGradePercent"
                      color="#6DADD1"
                      number-color="white"
                    />
                  </div>
                  <span class="stat-value">{{ t('searchByGroup.grade') }} {{ singleStudentFinalGrade?.toFixed(1) }}/10</span>
                </div>
              </div>

              <div
                v-else
                class="stat-hero"
              >
                <div class="stat-item stat-item--wide">
                  <span class="stat-label plain-text">
                    {{ selectedStudentsRangeLabel }} {{ selectedCourseLabel }} {{ formattedDateRange.start }} - {{ formattedDateRange.end }}
                  </span>
                  <span class="stat-value">
                    {{ selectedUsersPreview }}
                  </span>
                </div>
                <div class="stat-item stat-item--avg">
                  <div class="doughnut-container">
                    <Doughnut
                      :number="groupAveragePercent"
                      color="#6DADD1"
                      number-color="white"
                    />
                  </div>
                  <span class="stat-value">{{ t('searchByGroup.averageLabsResolved') }}</span>
                </div>
              </div>

              <div
                v-if="!singleStudentSelected && miniStats.length"
                class="mini-stat-row"
              >
                <div
                  v-for="stat in miniStats"
                  :key="stat.id"
                  class="stat-item mini-stat"
                  :class="{
                    'mini-stat--center': !stat.hasDonut,
                    'mini-stat--clickable': stat.id === 'not-started',
                    'mini-stat--active': stat.id === 'not-started' && filterOnlyNotStartedStudents,
                  }"
                  :role="stat.id === 'not-started' ? 'button' : undefined"
                  :tabindex="stat.id === 'not-started' ? 0 : undefined"
                  @click="handleMiniStatClick(stat.id)"
                  @keydown.enter="handleMiniStatClick(stat.id)"
                  @keydown.space.prevent="handleMiniStatClick(stat.id)"
                >
                  <div
                    v-if="stat.hasDonut"
                    class="mini-donut"
                  >
                    <Doughnut
                      :number="parseFloat(stat.valueLabel)"
                      :color="stat.color"
                    />
                  </div>
                  <div
                    v-else
                    class="mini-count"
                    :class="`mini-count--${stat.tone}`"
                  >
                    <VaIcon
                      :name="stat.icon"
                      size="30px"
                    />
                    <span>{{ stat.valueLabel }}</span>
                  </div>
                  <span class="stat-label">{{ stat.label }}</span>
                  <span
                    class="stat-caption"
                    :class="`stat-caption--${stat.tone}`"
                  >{{ stat.caption }}</span>
                </div>
              </div>

              <h2 class="section-title">
                {{ t('searchByGroup.averageCompletedLabs') }}
              </h2>
              <Chart
                :chart-data="averageProgressChart"
                :x-axis="t('common.labs')"
                y-axis="%"
                title="laboratory"
                @barClick="handleBarClick"
              />

              <div
                v-if="!singleStudentSelected && learningBandChart.labels.length"
                class="learning-band-section"
              >
                <VaCardTitle class="section-title">
                  {{ t('searchByGroup.learningBandTitle') }}
                </VaCardTitle>
                <p class="learning-band-subtitle">
                  {{ t('searchByGroup.learningBandSubtitle') }}
                </p>
                <ProgressBandChart
                  :chart-data="learningBandChart"
                  :x-axis="t('searchByGroup.learningBandXAxis')"
                  :y-axis="t('searchByGroup.learningBandYAxis')"
                />
              </div>
            </div>

            <div
              v-if="heatmapData.students.length && !singleStudentSelected"
              class="heatmap-section"
            >
              <VaCardTitle class="section-title">
                {{ t('searchByGroup.heatmapTitle') }}
              </VaCardTitle>
              <HeatmapChart
                :heatmap-data="heatmapData"
                :x-axis="t('common.labs')"
                :y-axis="t('common.user')"
                class="heatmap-block"
                @studentClick="handleStudentRowClick"
              />
            </div>

            <div class="group-results-actions">
              <VaButton
                color="buttonColor"
                class="details-button"
                @click="display = !display"
              >
                <VaIcon
                  :name="display ? 'mso-expand_more' : 'mso-expand_less'"
                  size="18px"
                  aria-hidden="true"
                />
                {{ display ? t('searchByGroup.showDetails') : t('searchByGroup.hideDetails') }}
              </VaButton>

              <VaButton
                color="buttonColor"
                preset="secondary"
                class="download-report-button"
                :loading="isExportingPdf"
                :disabled="!hasResults || awsStore.loading || isExportingPdf"
                @click="handlePdfExport"
              >
                <VaIcon
                  v-if="!isExportingPdf"
                  name="mso-download"
                  size="18px"
                  aria-hidden="true"
                />
                {{ isExportingPdf ? t('searchByGroup.generatingPdf') : t('searchByGroup.downloadReport') }}
              </VaButton>
            </div>

            <Transition
              name="expand"
              @afterEnter="handleAfterEnter"
            >
              <div
                v-if="!display"
                ref="tableContainerRef"
              >
                <Table
                  v-model:filter="searchQuery"
                  :items="singleStudentSelected ? missingEventsRows : labRows"
                  :columns="singleStudentSelected ? missingEventColumns : labColumns"
                  :enable-event-link="singleStudentSelected"
                >
                  <template #search-extra>
                    <VaButton
                      v-if="filterOnlyNotStartedStudents"
                      color="danger"
                      size="small"
                      @click="filterOnlyNotStartedStudents = false"
                    >
                      {{ t('searchByGroup.clearFilter') }}
                    </VaButton>
                  </template>
                  <template #cell(completionPercent)="{ rowData }">
                    {{ rowData.completionPercent?.toFixed(2) }}%
                  </template>
                  <template #cell(lastRelatedEventDate)="{ rowData }">
                    {{ rowData.lastRelatedEventDate || '-' }}
                  </template>
                </Table>
              </div>
            </Transition>
          </VaCard>
        </VaCard>
      </template>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch, nextTick } from 'vue'
import { useColors } from 'vuestic-ui'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import dayjs from 'dayjs'
import LoadingSpinner from '../../components/LoadingSpinner.vue'
import { useAcademicYear } from '../../composables/useAcademicYear'
import { useMissingEvents } from '../../composables/useMissingEvents'
import { courseSubjectsMap, courseOptions } from '../../data/courseSubjectsMap'
import { useAuthStore } from '../../stores/auth'
import { useAwsStore } from '../../stores/aws'
import Chart from '../../components/Chart.vue'
import Doughnut from '../../components/Doughnut.vue'
import HeatmapChart from '../../components/HeatmapChart.vue'
import ProgressBandChart from '../../components/ProgressChart.vue'
import RangeSelector from '../../components/RangeSelector.vue'
import Table from '../../components/Table.vue'
import {
  buildAverageProgressChart,
  buildGroupMetrics,
  buildHeatmapData,
  buildLearningBandChart,
  buildSingleStudentFinalGrade,
  formatLabRows,
} from './SearchByGroup.utils'
type MiniStat = {
  id: string
  hasDonut: boolean
  valueLabel: string
  label: string
  caption: string
  tone: 'success' | 'danger' | 'warning'
  color?: string
  icon?: string
}


const awsStore = useAwsStore()
const authStore = useAuthStore()
const router = useRouter()
const { getColor } = useColors()
const { t } = useI18n()
const { calculateRange } = useAcademicYear()


const labColumns = computed(() => [
  { key: 'labName',              label: t('searchByGroup.labColumn'),             sortable: true },
  { key: 'user',                 label: t('searchByGroup.userColumn'),            sortable: true },
  { key: 'completionPercent',    label: t('searchByGroup.stateColumn'),           sortable: true },
  { key: 'lastRelatedEventDate', label: t('searchByGroup.timestampColumn'),       sortable: true },
])
const missingEventColumns = computed(() => [
  { key: 'lab',       label: t('searchByGroup.labColumn'),           sortable: true },
  { key: 'eventName', label: t('searchByGroup.eventColumn'),         sortable: true },
  { key: 'missing',   label: t('searchByGroup.missingEventsColumn'), sortable: true },
])

const selectedDateRange = ref<{ start: string; end: string } | null>(null)
const currentRange = ref<{ start: Date; end: Date } | null>(null)
const tableContainerRef = ref<HTMLElement | null>(null)
const filterOnlyNotStartedStudents = ref(false)
const selectedUsernames = ref<string[]>([])
const selectedCourseLabel = ref('')
const selectedStudentsFrom = ref(0)
const dateFilterEnabled = ref(true)
const isExportingPdf = ref(false)
const selectedStudentsTo = ref(0)
const hasSearched = ref(false)
const searchQuery = ref('')
const display = ref(true)
const courseSubjects = computed(() =>
  Array.from(new Set(courseSubjectsMap[selectedCourseLabel.value] || []))
)
const hasResults = computed(() => awsStore.studentProgressData.length > 0)
const singleStudentSelected = computed(() =>
  selectedStudentsFrom.value === selectedStudentsTo.value && hasResults.value
)

const selectedStudentsRangeLabel = computed(() => {
  if (selectedUsernames.value.length <= 1) return t('searchByGroup.user')
  return t('searchByGroup.usersInRange')
})

const selectedUsersPreview = computed(() => formatSelectedUsersPreview(selectedUsernames.value))

const formattedDateRange = computed(() => {
  if (!selectedDateRange.value) return { start: '', end: '' }
  return {
    start: dayjs(selectedDateRange.value.start).format('DD/MM/YYYY'),
    end: dayjs(selectedDateRange.value.end).format('DD/MM/YYYY'),
  }
})

const singleStudentFinalGrade = computed(() =>
  buildSingleStudentFinalGrade(awsStore.studentProgressData, courseSubjects.value)
)
const singleStudentGradePercent = computed(() =>
  singleStudentFinalGrade.value === null ? 0 : Math.round(singleStudentFinalGrade.value * 10)
)

const groupMetrics = computed(() => buildGroupMetrics(awsStore.studentProgressData, courseSubjects.value))
const groupAveragePercent = computed(() => {
  const labPoints = heatmapData.value.points.filter(point => point.x !== 'Nota')
  if (!labPoints.length) return 0
  const resolvedCount = labPoints.filter(point => point.v >= 80).length
  return Math.round((resolvedCount / labPoints.length) * 100)
})

const labRows = computed(() => {
  const rows = formatLabRows(awsStore.studentProgressData)
  if (filterOnlyNotStartedStudents.value) {
    const subjectsSet = new Set(courseSubjects.value)
    const startedStudents = new Set(
      awsStore.studentProgressData
        .filter((row) => subjectsSet.has(row.subject) && row.progress > 0)
        .map((row) => row.studentName)
    )
    return rows.filter((row) => !startedStudents.has(row.user))
  }
  return rows
})
const { missingEventsRows } = useMissingEvents(
  courseSubjects,
  computed(() => awsStore.studentProgressData),
  selectedCourseLabel,
)

const heatmapData = computed(() => buildHeatmapData(awsStore.studentProgressData, courseSubjects.value))

const averageProgressChart = computed(() => {
  const labels = courseSubjects.value
  return buildAverageProgressChart(awsStore.studentProgressData, labels, {
    success: getColor('heatmapSuccess'),
    warning: getColor('heatmapWarning'),
    danger: getColor('heatmapDanger'),
    empty: getColor('heatmapEmpty'),
  })
})

const learningBandChart = computed(() =>
  buildLearningBandChart(awsStore.studentProgressData, courseSubjects.value, selectedCourseLabel.value)
)

const miniStats = computed<MiniStat[]>(() => {
  const metrics = groupMetrics.value
  const successColor = getColor('heatmapSuccess')
  const dangerColor = getColor('heatmapDanger')
  const warningColor = getColor('heatmapWarning')

  return [
    {
      id: 'completed',
      hasDonut: true,
      valueLabel: `${metrics.completed.percent}%`,
      label: t('searchByGroup.completedCard', {
        subject: metrics.completed.subject,
        percent: metrics.completed.count,
      }),
      caption: metrics.completed.percent > 0 ? t('searchByGroup.goodProgress') : t('searchByGroup.noDataCompleted'),
      tone: 'success',
      color: successColor,
    },
    {
      id: 'not-started',
      hasDonut: false,
      valueLabel: `${metrics.notStarted}`,
      label: t('searchByGroup.notStartedCard', { count: metrics.notStarted }),
      caption: metrics.notStarted > 0 ? t('searchByGroup.needsAttention') : t('searchByGroup.noDataNotStarted'),
      tone: metrics.notStarted > 0 ? 'danger' : 'success',
      icon: 'material-icons-group',
      color: dangerColor,
    },
    {
      id: 'stuck',
      hasDonut: true,
      valueLabel: `${metrics.stuck.percent}%`,
      label: t('searchByGroup.stuckCard', { subject: metrics.stuck.subject, count: metrics.stuck.count }),
      caption: metrics.stuck.percent > 0 ? t('searchByGroup.reviewNeeded') : t('searchByGroup.noDataStuck'),
      tone: 'warning',
      color: warningColor,
    },
  ]
})

function formatSelectedUsersPreview(usernames: string[]) {
  if (usernames.length === 0) return ''
  if (usernames.length === 1) return usernames[0]

  type ParsedEntry = { raw: string; prefix: string; number: number; width: number }

  const parsed = usernames
    .map((username): ParsedEntry | null => {
      const match = username.match(/^(.*?)(\d+)$/)
      if (!match) return null
      return { raw: username, prefix: match[1], number: Number(match[2]), width: match[2].length }
    })

  const allParsed = parsed.every((entry): entry is ParsedEntry => entry !== null)
  if (allParsed) {
    const sorted = [...parsed].sort((a, b) => a.prefix.localeCompare(b.prefix) || a.number - b.number)
    const samePrefix = sorted.every(entry => entry.prefix === sorted[0].prefix)
    const consecutive = sorted.every((entry, index) => index === 0 || entry.number === sorted[index - 1].number + 1)

    if (samePrefix && consecutive) {
      const first = sorted[0]
      const last = sorted[sorted.length - 1]
      const pad = (value: number) => String(value).padStart(Math.max(first.width, last.width), '0')
      return `${first.prefix}${pad(first.number)} al ${last.prefix}${pad(last.number)}`
    }
  }

  if (usernames.length <= 3) return usernames.join(', ')
  return `${usernames.slice(0, 3).join(', ')}...`
}

const getDateStrings = (
  rangeFromFilter: { start: Date; end: Date } | null, 
  isEnabled: boolean
) => {
  const activeRange = isEnabled && rangeFromFilter ? rangeFromFilter : calculateRange()
  return {
    startStr: dayjs(activeRange.start).format('YYYY-MM-DD'),
    endStr:   dayjs(activeRange.end).format('YYYY-MM-DD'),
  }
}


const handleFilterApplied = async (filter: {
  usernames: string[]
  course: string
  dateRange: { start: Date; end: Date } | null
  dateFilterEnabled: boolean 
}) => {
  hasSearched.value = true
  filterOnlyNotStartedStudents.value = false
  searchQuery.value = ''
  selectedCourseLabel.value = filter.course
  dateFilterEnabled.value = filter.dateFilterEnabled
  currentRange.value = filter.dateRange

  const { startStr, endStr } = getDateStrings(filter.dateRange, filter.dateFilterEnabled)
  const subjects = Array.from(new Set(courseSubjectsMap[filter.course] || []))

  selectedDateRange.value = { start: startStr, end: endStr }

  let usernames: string[]
  if (authStore.isProfessor) {
    usernames = filter.usernames
  } else {
    usernames = [authStore.username]
  }

  selectedUsernames.value = usernames

  const allStudents = awsStore.allUsers.filter((u) => u.startsWith('alucloud'))
  const indices = usernames.map(u => allStudents.indexOf(u)).filter(i => i >= 0)
  selectedStudentsFrom.value = indices.length ? Math.min(...indices) : 0
  selectedStudentsTo.value = indices.length ? Math.max(...indices) : 0

  await awsStore.fetchStudentProgressForUsers(usernames, subjects, startStr, endStr)
}

const scrollToTable = () =>
  tableContainerRef.value?.scrollIntoView({ behavior: 'smooth', block: 'end' })

const handleAfterEnter = () => scrollToTable()

const handleBarClick = (label: string) => {
  searchQuery.value = searchQuery.value === label ? '' : label
  display.value = false
  nextTick(scrollToTable)
}

const handleMiniStatClick = (statId: string) => {
  if (statId !== 'not-started') return
  filterOnlyNotStartedStudents.value = !filterOnlyNotStartedStudents.value
  searchQuery.value = ''
  if (filterOnlyNotStartedStudents.value) {
    display.value = false
    nextTick(scrollToTable)
  }
}

const handleStudentRowClick = (student: string) => {
  if (!student) return
  router.push({ name: 'search-by-course', query: { user: student, course: selectedCourseLabel.value } })
}

const handlePdfExport = async () => {
  if (!hasResults.value || !selectedCourseLabel.value) return

  isExportingPdf.value = true
  try {
    const { downloadStudentProgressReports } = await import('./SearchByGroup.pdf')
    await downloadStudentProgressReports(
      awsStore.studentProgressData,
      selectedCourseLabel.value,
      courseSubjects.value,
      selectedStudentsFrom.value,
      selectedStudentsTo.value,
      `${formattedDateRange.value.start} - ${formattedDateRange.value.end}`,
      dayjs().format('DD/MM/YYYY HH:mm'),
      {
        title: t('pdf.studentReportTitle'),
        subject: t('pdf.subject'),
        dateRange: t('pdf.dateRange'),
        generatedAt: t('pdf.generatedAt'),
        studentId: t('pdf.studentId'),
        grade: t('common.grade'),
        progressLabel: t('common.progressPercent'),
        progressByLab: t('pdf.progressByLab'),
        timeProgression: t('pdf.timeProgression'),
        missingEvents: t('pdf.missingEvents'),
        lab: t('common.lab'),
        event: t('common.event'),
        missingCount: t('pdf.missingCount'),
        noMissingEvents: t('pdf.noMissingEvents'),
        page: t('pdf.page'),
        unknownStudent: t('pdf.unknownStudent'),
        reportFileSuffix: t('pdf.reportFileSuffix'),
      },
    )
  } catch (error) {
    console.error('Error generating PDF report:', error)
  } finally {
    isExportingPdf.value = false
  }
}

onMounted(async () => {
  if (authStore.isProfessor && awsStore.allUsers.length === 0) {
    await awsStore.getAllUsers()
  }
})

watch(singleStudentSelected, () => { 
  searchQuery.value = '' 
})

watch(searchQuery, (newVal) => {
  if (newVal !== '') {
    filterOnlyNotStartedStudents.value = false
  }
})
</script>

<style src="./SearchByGroup.css" scoped></style>
