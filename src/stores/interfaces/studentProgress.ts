import { AwsEvent } from './aws'
export interface StudentProgress {
  studentIndex: number
  studentName: string
  subject: string
  progress: number
  completedLabs: number
  totalLabs: number
  events: AwsEvent[]
}
