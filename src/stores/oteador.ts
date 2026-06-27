import { defineStore } from 'pinia'
import api from '../services/api'

import { EC2Client, DescribeRegionsCommand } from '@aws-sdk/client-ec2'
import { PricingClient, GetProductsCommand } from '@aws-sdk/client-pricing'
import { fromCognitoIdentityPool } from '@aws-sdk/credential-providers'
import { fetchAuthSession } from 'aws-amplify/auth'
import { amplifyConfig } from '../amplifyConfig'
import dayjs from 'dayjs'
export type ServiceOption =
  | 'EC2 instances'
  | 'RDS instances'
  | 'Auto Scaling Groups'
  | 'Elastic IPs'
  | 'Buckets S3'
  | 'Elastic Load Balancers'
  | 'Lambda Functions'

export const SERVICE_OPTIONS: ServiceOption[] = [
  'EC2 instances', 'RDS instances', 'Auto Scaling Groups',
  'Elastic IPs', 'Buckets S3', 'Elastic Load Balancers', 'Lambda Functions',
]

type AwsResourceItem = Record<string, unknown> & {
  awsLink?: string | null
}

type SummarySection = {
  count?: number
  info?: AwsResourceItem[]
}

type OteadorSummary = Record<string, SummarySection | undefined>

const toResourceItems = (data: unknown): AwsResourceItem[] => Array.isArray(data) ? data as AwsResourceItem[] : []

// ─── Columns by service ───────────────────────────────────────────────────────

const SERVICE_COLUMNS: Record<ServiceOption, { key: string; label: string; sortable?: boolean }[]> = {
  'EC2 instances': [
    { key: 'Id',          label: 'ID',          sortable: true },
    { key: 'Owner',       label: 'Owner',        sortable: true },
    { key: 'Type',        label: 'Type',         sortable: true },
    { key: 'State',       label: 'State',        sortable: true },
    { key: 'Launch time', label: 'Launch Time',  sortable: true },
  ],
  'RDS instances': [
    { key: 'DBInstanceIdentifierId', label: 'ID',      sortable: true },
    { key: 'MasterUsername',         label: 'Owner',   sortable: true },
    { key: 'DBInstanceClass',        label: 'Type',    sortable: true },
    { key: 'DBInstanceStatus',       label: 'State',   sortable: true },
    { key: 'Intance Create Time',    label: 'Created', sortable: true },
  ],
  'Auto Scaling Groups': [
    { key: 'AutoScalingGroupName', label: 'Name',    sortable: true },
    { key: 'DesiredCapacity',      label: 'Desired', sortable: true },
    { key: 'MinSize',              label: 'Min',     sortable: true },
    { key: 'MaxSize',              label: 'Max',     sortable: true },
    { key: 'CreatedTime',          label: 'Created', sortable: true },
  ],
  'Elastic IPs': [
    { key: 'PublicIp',         label: 'Public IP',   sortable: true },
    { key: 'InstanceId',       label: 'Instance ID', sortable: true },
    { key: 'PrivateIpAddress', label: 'Private IP',  sortable: true },
  ],
  'Buckets S3': [
    { key: 'Name', label: 'Bucket Name', sortable: true },
  ],
  'Elastic Load Balancers': [
    { key: 'LoadBalancerName', label: 'Name',    sortable: true },
    { key: 'Type',             label: 'Type',    sortable: true },
    { key: 'State',            label: 'State',   sortable: true },
    { key: 'CreatedTime',      label: 'Created', sortable: true },
    { key: 'Region name',      label: 'Region',  sortable: true },
  ],
  'Lambda Functions': [
    { key: 'FunctionName', label: 'Name',          sortable: true },
    { key: 'Runtime',      label: 'Runtime',        sortable: true },
    { key: 'CodeSize',     label: 'Code Size',      sortable: true },
    { key: 'MemorySize',   label: 'Memory (MB)',    sortable: true },
    { key: 'LastModified', label: 'Last Modified',  sortable: true },
  ],
}

const ENDPOINT_MAP: Record<ServiceOption, string> = {
  'EC2 instances':          'AllInstancesEC2',
  'RDS instances':          'AllInstancesRDS',
  'Auto Scaling Groups':    'AutoScalingGroups',
  'Elastic IPs':            'ElasticIP',
  'Buckets S3':             'AllBuckets',
  'Elastic Load Balancers': 'ElasticLoadBalancing',
  'Lambda Functions':       'Lambda',
}

// Reverse map from internal service key to the UI service option.
const SERVICE_KEY_TO_OPTION: Record<string, ServiceOption> = {
  ec2:        'EC2 instances',
  rds:        'RDS instances',
  autoscaling:'Auto Scaling Groups',
  elasticIP:  'Elastic IPs',
  elb:        'Elastic Load Balancers',
  lambda:     'Lambda Functions',
}

// ─── Region code to Pricing API location conversion ───────────────────────────
// The AWS Pricing API requires the full location name ("US East (N. Virginia)").
// The backend may return either a short region code or the full location name.

const REGION_TO_LOCATION: Record<string, string> = {
  'us-east-1':      'US East (N. Virginia)',
  'us-east-2':      'US East (Ohio)',
  'us-west-1':      'US West (N. California)',
  'us-west-2':      'US West (Oregon)',
  'eu-west-1':      'EU (Ireland)',
  'eu-west-2':      'EU (London)',
  'eu-west-3':      'EU (Paris)',
  'eu-central-1':   'EU (Frankfurt)',
  'eu-north-1':     'EU (Stockholm)',
  'ap-southeast-1': 'Asia Pacific (Singapore)',
  'ap-southeast-2': 'Asia Pacific (Sydney)',
  'ap-northeast-1': 'Asia Pacific (Tokyo)',
  'ap-northeast-2': 'Asia Pacific (Seoul)',
  'ap-south-1':     'Asia Pacific (Mumbai)',
  'sa-east-1':      'South America (Sao Paulo)',
  'ca-central-1':   'Canada (Central)',
}

/**
 * Convert the backend's 'Region name' field to the full name required by the
 * Pricing API. Full names are returned unchanged; short codes are mapped.
 */
function toLocationDescription(regionName: string): string {
  if (!regionName) return ''
  if (regionName.includes('(') || regionName.includes(' ')) return regionName
  return REGION_TO_LOCATION[regionName] ?? regionName
}

function isRunningEc2(item: AwsResourceItem): boolean {
  const instanceState = item?.InstanceState
  const nestedState = instanceState && typeof instanceState === 'object'
    ? (instanceState as Record<string, unknown>).Name
    : undefined
  const state = item?.State ?? item?.state ?? nestedState
  return String(state ?? '').toLowerCase() === 'running'
}

// ─── Normalize S3 items returned as strings by the backend ────────────────────
function normalizeS3Items(items: Array<AwsResourceItem | string>): AwsResourceItem[] {
  return items.map((item): AwsResourceItem => (typeof item === 'string' ? { Name: item } : item))
}

function getAwsConsoleUrl(service: ServiceOption, item: AwsResourceItem, region: string): string | null {
  const encodedRegion = encodeURIComponent(region)

  if (service === 'EC2 instances') {
    const instanceId = String(item?.InstanceId || item?.Id || '')
    return instanceId
      ? `https://console.aws.amazon.com/ec2/v2/home?region=${encodedRegion}#Instances:search=${encodeURIComponent(instanceId)};sort=instanceId`
      : null
  }

  if (service === 'RDS instances') {
    const dbId = String(item?.DBInstanceIdentifierId || item?.DBInstanceIdentifier || '')
    return dbId
      ? `https://console.aws.amazon.com/rds/home?region=${encodedRegion}#database:id=${encodeURIComponent(dbId)};is-cluster=false`
      : null
  }

  if (service === 'Auto Scaling Groups') {
    const groupName = String(item?.AutoScalingGroupName || item?.Name || item?.AutoScalingGroupARN || '')
    return groupName
      ? `https://console.aws.amazon.com/ec2/home?region=${encodedRegion}#AutoScalingGroups:id=${encodeURIComponent(groupName)};filter=${encodeURIComponent(groupName)};view=details`
      : null
  }

  if (service === 'Elastic IPs') {
    const publicIp = String(item?.PublicIp || '')
    return publicIp
      ? `https://console.aws.amazon.com/ec2/v2/home?region=${encodedRegion}#Addresses:search=${encodeURIComponent(publicIp)}`
      : null
  }

  if (service === 'Buckets S3') {
    const bucketName = String(item?.Name || '')
    return bucketName
      ? `https://s3.console.aws.amazon.com/s3/buckets/${encodeURIComponent(bucketName)}/?region=${encodedRegion}`
      : null
  }

  if (service === 'Elastic Load Balancers') {
    const loadBalancerName = String(item?.LoadBalancerName || '')
    return loadBalancerName
      ? `https://console.aws.amazon.com/ec2/v2/home?region=${encodedRegion}#LoadBalancers:search=${encodeURIComponent(loadBalancerName)};sort=loadBalancerName`
      : null
  }

  if (service === 'Lambda Functions') {
    const functionName = String(item?.FunctionName || '')
    return functionName
      ? `https://console.aws.amazon.com/lambda/home?region=${encodedRegion}#/functions/${encodeURIComponent(functionName)}?tab=configuration`
      : null
  }

  return null
}

const DATE_KEY_REGEX = /time|date|created|modified|launch/i

function stripQuotes(val: unknown): string {
  let s = typeof val === 'string' ? val.trim() : String(val)
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))
    s = s.slice(1, -1)
  return s
}

function decorateItemsWithAwsLink(service: ServiceOption, items: AwsResourceItem[], region: string): AwsResourceItem[] {
  return items.map(orig => {
    const item: AwsResourceItem = { ...orig }

    Object.keys(item).forEach(key => {
      if (!item[key] || !DATE_KEY_REGEX.test(key.replace(/\s+/g, ''))) return
      const cleaned = stripQuotes(item[key])
      const parsed  = dayjs(cleaned)
      if (parsed.isValid()) item[key] = parsed.format('DD-MM-YYYY HH:mm:ss')
    })

    item.awsLink = getAwsConsoleUrl(service, orig, region)
    return item
  })
}

function groupByTypeAndLocation(
  info: AwsResourceItem[],
  typeField: string,
): Record<string, { location: string; count: number }> {
  const groups: Record<string, { location: string; count: number }> = {}
  for (const inst of info) {
    if (!inst?.[typeField] || !inst?.['Region name']) continue
    const location = toLocationDescription(String(inst['Region name'])).trim()
    const key      = `${String(inst[typeField])}_${location}`
    if (!groups[key]) groups[key] = { location, count: 0 }
    groups[key].count++
  }
  return groups
}

const REGIONS_CACHE_KEY = 'EC2 instances_regions'

const FALLBACK_REGIONS = [
  'us-east-1', 'us-east-2', 'us-west-1', 'us-west-2',
  'eu-west-1', 'eu-west-2', 'eu-central-1',
]

type CredentialsProvider = ReturnType<typeof fromCognitoIdentityPool>

let cachedCredentialsProvider: CredentialsProvider | null = null

async function getV3Credentials() {
  if (cachedCredentialsProvider) return cachedCredentialsProvider
  try {
    const session = await fetchAuthSession()
    const token   = session.tokens?.idToken?.toString()
    if (!token) {
      console.warn('[Oteador] No idToken found in the Amplify session')
      return undefined
    }
    const region         = amplifyConfig.Auth.Cognito.region
    const userPoolId     = amplifyConfig.Auth.Cognito.userPoolId
    const identityPoolId = amplifyConfig.Auth.Cognito.identityPoolId
    const providerName   = `cognito-idp.${region}.amazonaws.com/${userPoolId}`

    cachedCredentialsProvider = fromCognitoIdentityPool({
      identityPoolId,
      logins: { [providerName]: token },
      clientConfig: { region },
    })
    return cachedCredentialsProvider
  } catch (e) {
    console.error('[Oteador] Error fetching credentials:', e)
    return undefined
  }
}

export function clearCredentialCache() {
  cachedCredentialsProvider = null
}

// ─── Extract the USD on-demand price from a PriceList item ────────────────────

interface PricingDimension {
  beginRange?: string
  pricePerUnit?: {
    USD?: string
    usd?: string
  }
}

interface PricingOffer {
  priceDimensions?: Record<string, PricingDimension>
}

interface PricingListItem {
  terms?: { OnDemand?: Record<string, PricingOffer> }
  Terms?: { OnDemand?: Record<string, PricingOffer> }
}

function extractOnDemandPrice(priceListItem: unknown): number {
  try {
    let raw = priceListItem
    if (typeof raw !== 'string') raw = JSON.stringify(raw)
    if (typeof raw !== 'string') return 0

    let parsed = JSON.parse(raw) as PricingListItem | string
    // The v3 SDK may return the object as an escaped JSON string.
    if (typeof parsed === 'string') parsed = JSON.parse(parsed) as PricingListItem

    const terms = parsed?.terms?.OnDemand || parsed?.Terms?.OnDemand
    if (!terms) return 0

    const firstOffer = Object.values(terms)[0]
    if (!firstOffer?.priceDimensions) return 0

    // Use tier 1 to avoid applying volume pricing from higher tiers.
    const dimensions = Object.values(firstOffer.priceDimensions)
    const tier1      = dimensions.find(d => d.beginRange === '0') || dimensions[0]

    const priceStr = tier1?.pricePerUnit?.USD || tier1?.pricePerUnit?.usd || '0'
    return Number(priceStr)
  } catch (error) {
    console.error('[Oteador] Error extracting on-demand price:', error)
    return 0
  }
}

// ─── Retry 504 responses with incremental backoff ─────────────────────────────

async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 3,
  delayMs = 500,
): Promise<T> {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn()
    } catch (error) {
      const errorRecord = error && typeof error === 'object' ? error as Record<string, unknown> : {}
      const response = errorRecord.response && typeof errorRecord.response === 'object'
        ? errorRecord.response as Record<string, unknown>
        : {}
      const message = error instanceof Error ? error.message : ''
      const status = response.status ?? errorRecord.status
      const is504  = status === 504 || message.includes('504')
      if (!is504 || attempt === maxRetries) throw error
      console.warn(`[Oteador] Regional request returned 504 (attempt ${attempt}/${maxRetries}); retrying...`)
      await new Promise(resolve => setTimeout(resolve, delayMs * attempt))
    }
  }
  // Unreachable in practice, but required for TypeScript's control-flow analysis.
  throw new Error('[Oteador] withRetry: retry limit exhausted')
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const useOteadorStore = defineStore('oteador', {
  state: () => ({
    selectedService:     'EC2 instances' as ServiceOption,
    selectedRegion:      'us-east-1',
    availableRegions:    ['us-east-1'],
    items:               [] as AwsResourceItem[],
    widgetServiceFilter: '' as string,     // Service selected through a widget click.
    globalMetrics: {
      ec2: 0, rds: 0, autoscaling: 0, elb: 0, elasticIP: 0, lambda: 0,
    } as Record<string, number>,
    prices: {
      ec2: 0, rds: 0, autoscaling: 0, elb: 0, elasticIP: 0, lambda: 0,
    } as Record<string, number | null>,
    loadingService: false,
    loadingInitial: true,
  }),

  getters: {
    chartData: (state) => {
      const counts = state.items.reduce((acc: Record<string, number>, item) => {
        let key: string
        if (state.selectedService === 'Elastic Load Balancers') {
          key = String(item.Type || 'unknown')
        } else if (state.selectedService === 'Lambda Functions') {
          key = String(item.Runtime || 'unknown')
        } else if (['Auto Scaling Groups', 'Elastic IPs', 'Buckets S3'].includes(state.selectedService)) {
          key = 'Number'
        } else {
          key = String(item.State || 'unknown')
        }
        acc[key] = (acc[key] || 0) + 1
        return acc
      }, {})
      return {
        labels: Object.keys(counts),
        datasets: [{
          label: '#Services',
          data: Object.values(counts),
          borderWidth: 1,
        }],
      }
    },

    chartXAxis: (state) => {
      if (state.selectedService === 'Elastic Load Balancers') return 'Types'
      if (state.selectedService === 'Lambda Functions') return 'Runtimes'
      if (['Auto Scaling Groups', 'Elastic IPs', 'Buckets S3'].includes(state.selectedService)) return 'Number'
      return 'States'
    },

    currentColumns: (state) => SERVICE_COLUMNS[state.selectedService] ?? [],
  },

  actions: {
    setLoadingService(v: boolean)       { this.loadingService      = v   },
    setLoadingInitial(v: boolean)       { this.loadingInitial      = v   },
    setWidgetServiceFilter(key: string) { this.widgetServiceFilter = key },

    // ── fetchRegions ───────────────────────────────────────────────────────

    async fetchRegions() {
      const cached = window.localStorage.getItem(REGIONS_CACHE_KEY)
      if (cached) {
        this.availableRegions = JSON.parse(cached)
        return
      }
      const credentials = await getV3Credentials()
      if (!credentials) {
        console.warn('[Oteador] fetchRegions: credentials unavailable; using fallback regions')
        this.availableRegions = FALLBACK_REGIONS
        return
      }
      try {
        const client   = new EC2Client({ region: 'us-east-1', credentials })
        const response = await client.send(new DescribeRegionsCommand({}))
        const regions  = (response.Regions ?? [])
          .map(r => r.RegionName!)
          .filter(Boolean)
          .sort()
        this.availableRegions = regions
        window.localStorage.setItem(REGIONS_CACHE_KEY, JSON.stringify(regions))
      } catch (error) {
        console.error('[Oteador] fetchRegions error:', error)
        this.availableRegions = FALLBACK_REGIONS
      }
    },

    // ── calculatePrices ────────────────────────────────────────────────────

    async calculatePrices(summary: OteadorSummary) {
      const credentials = await getV3Credentials()
      if (!credentials) {
        console.warn('[Oteador] calculatePrices: credentials unavailable; prices remain zero')
        return
      }

      const client    = new PricingClient({ region: 'us-east-1', credentials })
      const newPrices: Record<string, number | null> = {
        ec2: 0, rds: 0, autoscaling: null, elb: 0, elasticIP: null, lambda: 0,
      }

      const cacheGet = (key: string): number | null => {
        const v = window.localStorage.getItem(key)
        if (!v) return null
        const price = JSON.parse(v).price as number
        return price > 0 ? price : null
      }
      const cacheSet = (key: string, price: number) => {
        if (price > 0) window.localStorage.setItem(key, JSON.stringify({ price }))
      }

      const promises: Promise<{ service: string; price: number }>[] = []

      // ── EC2 ──────────────────────────────────────────────────────────────
      const ec2Info = (summary.ec2?.info ?? []).filter(isRunningEc2)
      const ec2Groups = groupByTypeAndLocation(ec2Info, 'Type')
      for (const [key, { location, count }] of Object.entries(ec2Groups)) {
        const instanceType = key.split('_')[0]
        const cacheKey     = `ec2price_${key}`
        const cached       = cacheGet(cacheKey)
        if (cached !== null) {
          promises.push(Promise.resolve({ service: 'ec2', price: cached * count }))
        } else {
          promises.push(
            client.send(new GetProductsCommand({
              ServiceCode: 'AmazonEC2', FormatVersion: 'aws_v1', MaxResults: 1,
              Filters: [
                { Type: 'TERM_MATCH', Field: 'instanceType',    Value: instanceType },
                { Type: 'TERM_MATCH', Field: 'location',        Value: location },
                { Type: 'TERM_MATCH', Field: 'operatingSystem', Value: 'Linux' },
                { Type: 'TERM_MATCH', Field: 'tenancy',         Value: 'Shared' },
                { Type: 'TERM_MATCH', Field: 'capacitystatus',  Value: 'Used' },
                { Type: 'TERM_MATCH', Field: 'preInstalledSw',  Value: 'NA' },
              ],
            })).then(res => {
              const price = extractOnDemandPrice(res.PriceList?.[0])
              cacheSet(cacheKey, price)
              return { service: 'ec2', price: price * count }
            }).catch(err => {
              console.error(`[Oteador] EC2 pricing error (${instanceType} @ ${location}):`, err)
              return { service: 'ec2', price: 0 }
            }),
          )
        }
      }

      // ── RDS ──────────────────────────────────────────────────────────────
      const rdsGroups = groupByTypeAndLocation(summary.rds?.info ?? [], 'DBInstanceClass')
      for (const [key, { location, count }] of Object.entries(rdsGroups)) {
        const instanceType = key.split('_')[0]
        const cacheKey     = `rdsprice_${key}`
        const cached       = cacheGet(cacheKey)
        if (cached !== null) {
          promises.push(Promise.resolve({ service: 'rds', price: cached * count }))
        } else {
          promises.push(
            client.send(new GetProductsCommand({
              ServiceCode: 'AmazonRDS', FormatVersion: 'aws_v1', MaxResults: 1,
              Filters: [
                { Type: 'TERM_MATCH', Field: 'instanceType',   Value: instanceType },
                { Type: 'TERM_MATCH', Field: 'location',       Value: location },
                { Type: 'TERM_MATCH', Field: 'databaseEngine', Value: 'MySQL' },
              ],
            })).then(res => {
              const price = extractOnDemandPrice(res.PriceList?.[0])
              cacheSet(cacheKey, price)
              return { service: 'rds', price: price * count }
            }).catch(err => {
              console.error(`[Oteador] RDS pricing error (${instanceType} @ ${location}):`, err)
              return { service: 'rds', price: 0 }
            }),
          )
        }
      }

      // ── ELB ──────────────────────────────────────────────────────────────
      const elbOperationMap: Record<string, string> = {
        classic:     'LoadBalancing',
        application: 'LoadBalancing:Application',
        network:     'LoadBalancing:Network',
      }
      const elbGroups = groupByTypeAndLocation(summary.elb?.info ?? [], 'Type') as Record<
        string,
        { location: string; type?: string; count: number }
      >

      // Add the type field, which groupByTypeAndLocation intentionally omits.
      for (const inst of (summary.elb?.info ?? [])) {
        const type = String(inst['Type'] || '')
        const location = toLocationDescription(String(inst['Region name'] || '')).trim()
        const key      = `${type}_${location}`
        if (elbGroups[key] && !elbGroups[key].type) {
          elbGroups[key].type = type
        }
      }

      for (const [key, { location, count }] of Object.entries(elbGroups)) {
        const type      = elbGroups[key].type || ''
        const cacheKey  = `elbprice_${key}`
        const cached    = cacheGet(cacheKey)
        const operation = elbOperationMap[type?.toLowerCase()] ?? 'LoadBalancing'
        if (cached !== null) {
          promises.push(Promise.resolve({ service: 'elb', price: cached * count }))
        } else {
          promises.push(
            client.send(new GetProductsCommand({
              ServiceCode: 'AWSELB', FormatVersion: 'aws_v1', MaxResults: 1,
              Filters: [
                { Type: 'TERM_MATCH', Field: 'location',  Value: location },
                { Type: 'TERM_MATCH', Field: 'usagetype', Value: 'LoadBalancerUsage' },
                { Type: 'TERM_MATCH', Field: 'operation', Value: operation },
              ],
            })).then(res => {
              const price = extractOnDemandPrice(res.PriceList?.[0])
              cacheSet(cacheKey, price)
              return { service: 'elb', price: price * count }
            }).catch(err => {
              console.error(`[Oteador] ELB pricing error (${type} @ ${location}):`, err)
              return { service: 'elb', price: 0 }
            }),
          )
        }
      }

      // ── Lambda ────────────────────────────────────────────────────────────
      const lambdaInfo = summary.lamb?.info ?? []
      const lambdaGroups: Record<string, { location: string; memorySize: number; count: number }> = {}
      for (const inst of lambdaInfo) {
        const memorySize = Number(inst['MemorySize'] || 0)
        const location = toLocationDescription(String(inst['Region name'] || '')).trim()
        const key      = `${memorySize}_${location}`
        if (!lambdaGroups[key]) lambdaGroups[key] = { location, memorySize, count: 0 }
        lambdaGroups[key].count++
      }
      for (const [key, { location, memorySize, count }] of Object.entries(lambdaGroups)) {
        const cacheKey = `lambdaprice_${key}`
        const cached   = cacheGet(cacheKey)
        if (cached !== null) {
          promises.push(Promise.resolve({ service: 'lambda', price: cached * count }))
        } else {
          promises.push(
            client.send(new GetProductsCommand({
              ServiceCode: 'AWSLambda', FormatVersion: 'aws_v1', MaxResults: 1,
              Filters: [
                { Type: 'TERM_MATCH', Field: 'location',  Value: location },
                { Type: 'TERM_MATCH', Field: 'usagetype', Value: 'Lambda-GB-Second' },
              ],
            })).then(res => {
              const pricePerUnit = extractOnDemandPrice(res.PriceList?.[0])
              const price        = (memorySize / 1024) * pricePerUnit
              cacheSet(cacheKey, price)
              return { service: 'lambda', price: price * count }
            }).catch(() => {
              return { service: 'lambda', price: 0 }
            }),
          )
        }
      }

      // Accumulate pricing results.
      const results = await Promise.allSettled(promises)
      results.forEach(res => {
        if (res.status === 'fulfilled') {
          const currentPrice = newPrices[res.value.service]
          if (typeof currentPrice === 'number') {
            newPrices[res.value.service] = currentPrice + res.value.price
          }
        }
      })
      this.prices = newPrices
    },

    // ── fetchGlobalData ────────────────────────────────────────────────────
    // Load the selected region, update widgets, and refresh the active service table.

    async fetchGlobalData(options: { refreshPrices?: boolean; showLoading?: boolean } = {}) {
      const { refreshPrices = true, showLoading = true } = options
      if (showLoading) this.setLoadingService(true)
      try {
        const { data: summary } = await withRetry(() =>
          api.oteadorClient.get(`services/region/${this.selectedRegion}`)
        )

        // The backend may return null for regions without resources. Use || to
        // normalize both null and undefined to zero.
        this.globalMetrics = {
          ec2:         Number(summary?.ec2?.number         || 0),
          rds:         Number(summary?.rds?.number         || 0),
          autoscaling: Number(summary?.autoscaling?.number || 0),
          elb:         Number(summary?.elb?.number         || 0),
          elasticIP:   Number(summary?.elasticIP?.number   || 0),
          lambda:      Number(summary?.lamb?.number        || 0),
        }

        if (refreshPrices) await this.calculatePrices(summary ?? {})
        await this.fetchTableData({ showLoading })

      } catch (error) {
        console.error('[Oteador] fetchGlobalData error:', error)
      } finally {
        if (showLoading) this.setLoadingService(false)
        this.setLoadingInitial(false)
      }
    },

    // ── fetchTableData ─────────────────────────────────────────────────────
    // Load table items for the selected region when the region or service changes.

    async fetchTableData(options: { showLoading?: boolean } = {}) {
      const { showLoading = true } = options
      if (showLoading) this.setLoadingService(true)
      try {
        this.setWidgetServiceFilter('')  // Reset widget mode after changing region or service.
        const endpoint         = ENDPOINT_MAP[this.selectedService]
        const { data: detail } = await withRetry(() =>
          api.oteadorClient.get(`services/${endpoint}/region/${this.selectedRegion}`)
        )
        const normalized = this.selectedService === 'Buckets S3'
          ? normalizeS3Items(toResourceItems(detail))
          : toResourceItems(detail)
        this.items = decorateItemsWithAwsLink(this.selectedService, normalized, this.selectedRegion)
      } catch (error) {
        console.error('[Oteador] fetchTableData error:', error)
      } finally {
        if (showLoading) this.setLoadingService(false)
      }
    },

    // ── fetchAllRegionItems ────────────────────────────────────────────────
    // Load the clicked widget's service for the selected region and display it.

    async fetchAllRegionItems(serviceKey: string) {
      const service = SERVICE_KEY_TO_OPTION[serviceKey]
      if (!service) return

      this.setLoadingService(true)
      this.setWidgetServiceFilter(serviceKey)
      this.selectedService = service

      try {
        const endpoint         = ENDPOINT_MAP[service]
        const { data: detail } = await withRetry(() =>
          api.oteadorClient.get(`services/${endpoint}/region/${this.selectedRegion}`)
        )
        const normalized = service === 'Buckets S3'
          ? normalizeS3Items(toResourceItems(detail))
          : toResourceItems(detail)

        this.items = decorateItemsWithAwsLink(service, normalized, this.selectedRegion)
      } catch (error) {
        console.error('[Oteador] fetchAllRegionItems error:', error)
      } finally {
        this.setLoadingService(false)
      }
    },
  },
})
