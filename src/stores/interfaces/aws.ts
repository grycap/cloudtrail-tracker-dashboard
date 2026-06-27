export interface AwsEvent {
  id?: number
  eventName: string
  eventID: string
  eventSource: string
  user: string
  eventTime: string
  formatedTime?: string
}

export interface AwsMetrics {
  runInstances: number
  createDBInstance: number
  createFunction: number
  createLoadBalancer: number
}
