<template>
  <div
    v-if="awsStore.loading"
    class="loading-overlay"
  >
    <LoadingSpinner />
  </div>
  <template v-else-if="awsStore.events && awsStore.events.length > 0">
    <div class="page-shell">
      <h1 class="page-title">
        {{ t('dashboard.title') }}
      </h1>
      <div
        class="p-4 widgets-card"
        @click.capture="onWidgetsAreaClick"
      >
        <InfoWidgets :metrics="awsStore.metrics" />
      </div>

      <div class="charts-column">
        <VaCard class="chart-card">
          <div class="time-range-field">
            <label style="color: var(--va-plain-text)">
              {{ t('dashboard.selectTimeRange') }}
            </label>
            <VaSelect
              v-model="timeRange"
              :options="options"
              text-by="label"
              value-by="value"
              background="textInput"
              color="primary"
              class="date-select"
            />
          </div>
          <VaCardTitle style="color: var(--va-chart-title)">
            {{ t('dashboard.servicesUsed') }}
          </VaCardTitle>
          <Chart
            :chart-data="awsStore.chartDataServices"
            :x-axis="t('common.services')"
            :y-axis="t('common.times')"
            @barClick="handleBarClick"
          />
          <VaCardTitle style="color: var(--va-chart-title)">
            {{ t('dashboard.usersUsedServices') }}
          </VaCardTitle>
          <Chart
            :chart-data="awsStore.chartDataUsers"
            :x-axis="t('common.users')"
            :y-axis="t('common.times')"
            @barClick="handleBarClick"
          />
          <VaButton
            color="buttonColor"
            class="mb-4 details-button"
            @click="display = !display"
          >
            {{ t('common.details') }}
          </VaButton>
          <Transition
            name="expand"
            @afterEnter="handleAfterEnter"
          >
            <div
              v-if="!display"
              ref="tableContainerRef"
            >
              <Table
                ref="eventsTable"
                v-model:filter="searchQuery"
                :items="awsStore.formattedEvents"
                :columns="eventColumns"
                :loading="awsStore.loading"
                :enable-event-link="true"
              />
            </div>
          </Transition>
        </VaCard>
      </div>
    </div>
  </template>
</template>

<script setup lang="ts">
import { VaCard, VaSelect } from 'vuestic-ui'
import InfoWidgets from '../../components/InfoWidgets.vue'
import LoadingSpinner from '../../components/LoadingSpinner.vue'
import { useAwsStore } from '../../stores/aws'
import { ref, computed, onMounted, watch, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import Chart from '../../components/Chart.vue'
import Table from '../../components/Table.vue'
const { t } = useI18n()
const eventColumns = computed(() => [
  { key: 'id', label: '#', sortable: true },
  { key: 'user', label: t('common.user'), sortable: true },
  { key: 'eventName', label: t('common.event'), sortable: true },
  { key: 'formatedTime', label: t('common.timestamp'), sortable: true },
])

const options = computed(() => [
  { value: 'last hour', label: t('dashboard.lastHour') },
  { value: 'last six hours', label: t('dashboard.lastSixHours') },
  { value: 'last day', label: t('dashboard.lastDay') },
  { value: 'last week', label: t('dashboard.lastWeek') },
])
const timeRange = ref('last hour')
const display = ref(true)

const awsStore = useAwsStore()
watch(timeRange, (newValue) => {
  awsStore.fetchDashboardData(newValue)
})
onMounted(() => {
  awsStore.fetchDashboardData(timeRange.value)
})

const eventsTable = ref<InstanceType<typeof Table> | null>(null)
const tableContainerRef = ref<HTMLElement | null>(null)

const searchQuery = ref('')
const widgetEventFilterMap: Record<string, string> = {
  runInstances: 'RunInstances',
  createDBInstance: 'CreateDBInstance',
  createFunction: 'CreateFunction',
  createLoadBalancer: 'CreateLoadBalancer',
}

function onWidgetsAreaClick(event: MouseEvent) {
  const card = (event.target as HTMLElement).closest('.metric-card')
  if (!card) return

  const storeKey = card.getAttribute('data-store-key')
  const eventName = storeKey ? widgetEventFilterMap[storeKey] : undefined
  if (!eventName) return

  searchQuery.value = searchQuery.value === eventName ? '' : eventName
  display.value = false

  nextTick(() => {
    eventsTable.value?.scrollToTable?.()
  })
}

const handleBarClick = (label: string) => {
  if (searchQuery.value === label) {
    searchQuery.value = ''
  } else {
    searchQuery.value = label
  }
  display.value = false
  nextTick(() => tableContainerRef.value?.scrollIntoView({ behavior: 'smooth', block: 'end' }))
}

const handleAfterEnter = () => {
  eventsTable.value?.scrollToTable()
}
</script>

<style scoped src="./Dashboard.css" />
