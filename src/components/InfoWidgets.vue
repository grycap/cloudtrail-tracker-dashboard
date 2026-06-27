<template>
  <div class="metrics-row">
    <VaCard
      v-for="item in metricItems"
      :key="item.key"
      class="compact-metric-card metric-card"
      :data-store-key="item.storeKey"
      :class="{ 'card-zero': item.value === 0 }"
    >
      <VaCardContent :class="['card-content-compact', { 'card-clickable': item.value > 0 }]">
        <!-- Icon container -->
        <div
          class="icon-container"
          :class="item.storeKey"
        >
          <VaIcon
            :name="getServiceIcon(item.storeKey)"
            size="24px"
          />
        </div>

        <!-- Text content: title above, value below -->
        <div class="text-container">
          <div class="stats-label">
            {{ item.displayLabel ?? item.key }}
          </div>
          <div class="value-row">
            <span class="stats-number">{{ item.value }}</span>
            <!-- Price statistics section -->
            <span
              v-if="item.price !== null && !isNaN(Number(item.price))"
              class="stats-price"
            >
              - {{ Number(item.price).toFixed(4) }} <span class="currency">$/h</span>
            </span>
          </div>
        </div>
      </VaCardContent>
    </VaCard>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

type MetricValues = Record<string, number>
type PriceValues = Record<string, number | null>

const props = withDefaults(defineProps<{
  source?: 'aws' | 'oteador'
  metrics: MetricValues
  prices?: PriceValues
}>(), {
  source: 'aws',
  prices: () => ({}),
})

const metricTranslationKeys: Record<string, string> = {
  ec2: 'metrics.ec2Running',
  rds: 'metrics.rdsRunning',
  autoscaling: 'metrics.autoScalingGroups',
  elb: 'metrics.elb',
  elasticIP: 'metrics.unattachedElasticIp',
  lambda: 'metrics.lambdaFunctions',
  runInstances: 'metrics.ec2Instances',
  createDBInstance: 'metrics.rdsInstances',
  createFunction: 'metrics.lambdaFunctions',
  createLoadBalancer: 'metrics.loadBalancers',
}

const displayData = computed(() => {
  if (props.source === 'oteador') {
    return Object.keys(props.metrics).map((storeKey) => {
      const label = metricTranslationKeys[storeKey] ? t(metricTranslationKeys[storeKey]) : storeKey
      const price = props.prices[storeKey]
      return {
        storeKey,
        label,
        displayLabel: label,
        value: Number(props.metrics[storeKey] ?? 0),
        price: price != null && !Number.isNaN(Number(price)) ? Number(price) : null,
      }
    })
  }

  return Object.entries(props.metrics).map(([key, value]) => ({
    storeKey: key,
    label: key,
    displayLabel: metricTranslationKeys[key] ? t(metricTranslationKeys[key]) : key,
    value,
    price: null,
  }))
})

const metricItems = computed(() =>
  displayData.value.map((item) => ({
    key: item.label,
    storeKey: item.storeKey,
    displayLabel: item.displayLabel,
    value: Number(item.value ?? 0),
    price: item.price,
  })),
)

const getServiceIcon = (serviceKey: string) => {
  const iconMap: Record<string, string> = {
    ec2: 'material-icons-monitor',
    rds: 'material-icons-storage',
    autoscaling: 'material-icons-unfold_more',
    elb: 'material-icons-checklist',
    elasticIP: 'material-icons-device_hub',
    lambda: 'material-icons-folder',
    runInstances: 'material-icons-monitor',
    createDBInstance: 'material-icons-storage',
    createFunction: 'material-icons-content_paste',
    createLoadBalancer: 'material-icons-unfold_more',
  }
  return iconMap[serviceKey] || 'material-icons-help'
}
</script>
<style scoped>
.metrics-row {
  display: flex;
  flex-wrap: wrap; 
  gap: 1rem;
  justify-content: flex-start;
}

.compact-metric-card {
  flex: 0 1 calc(25% - 1rem); 
  min-width: min(250px, 100%);
  border-radius: 8px; 
  transition: all 0.3s ease;
}

@media (max-width: 1403px) {
  .compact-metric-card {
    flex: 0 1 calc(50% - 1rem); 
  }
}

@media (min-width: 1600px) {
  .compact-metric-card {
    flex: 1 1 calc(16.66% - 1rem);
  }
}

@media (max-width: 600px) {
  .compact-metric-card {
    flex: 0 1 100%;
  }
}

.card-content-compact {
  display: flex;
  align-items: center; 
  gap: 1rem; 
  padding: 1rem 1.25rem;
  cursor: default;
}

.card-content-compact.card-clickable { 
  cursor: pointer; 
}

.icon-container {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--va-background-element); 
  color: var(--va-primary);
}

.card-content-compact.card-clickable .icon-container,
.card-content-compact.card-clickable .text-container,
.card-content-compact.card-clickable .stats-label,
.card-content-compact.card-clickable .stats-number,
.card-content-compact.card-clickable .stats-price,
.card-content-compact.card-clickable .currency {
  cursor: pointer;
}

.icon-container.ec2 { background-color: #ffbeb2; color: #f51d00; }
.icon-container.rds  { background-color: #fbf7bb; color: #978b1e; }
.icon-container.autoscaling { background-color: #c5e7be; color: #328a17; }
.icon-container.elb { background-color: #bee1e7; color: #1f58a2; }
.icon-container.elasticIP { background-color: #ffd8f2; color: #da11a7; }
.icon-container.lambda { background-color: #e1bee7; color: #7b1fa2; }
.icon-container.runInstances  { background-color: #ffbeb2; color: #f51d00; }
.icon-container.createDBInstance { background-color: #fbf7bb; color: #978b1e; }
.icon-container.createFunction { background-color: #c5e7be; color: #328a17; }
.icon-container.createLoadBalancer { background-color: #bee1e7; color: #1f58a2; }

.text-container {
  display: flex;
  flex-direction: column;
}

.stats-label {
  font-size: 0.85rem;
  color: var(--va-text-secondary);
  font-weight: 500;  
  text-transform: capitalize;
}

.value-row {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
}

.stats-number {
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--va-text-primary);
}

.stats-price {
  font-size: 0.8rem;
  color: var(--va-text-secondary);
  font-family: monospace;
}

.currency {
  font-size: 0.7rem;
}
</style>
