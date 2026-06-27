import type { AwsEvent } from '../stores/interfaces/aws'
import type { StudentProgress } from '../stores/interfaces/studentProgress'

type ReferenceData = Record<string, Record<string, number>>

export const calculateStudentProgress = (
  username: string,
  events: AwsEvent[],
  subjects: Set<string>,
  referenceData: ReferenceData,
): StudentProgress[] => {
  const remainingEventCounts = events.reduce<Record<string, number>>((counts, event) => {
    counts[event.eventName] = (counts[event.eventName] || 0) + 1
    return counts
  }, {})

  return Object.entries(referenceData).flatMap(([subject, requiredEvents]) => {
    if (!subjects.has(subject)) return []

    let completedLabs = 0
    for (const [eventName, requiredCount] of Object.entries(requiredEvents)) {
      const observedCount = remainingEventCounts[eventName] || 0
      const consumedCount = Math.min(observedCount, requiredCount)
      completedLabs += consumedCount
      remainingEventCounts[eventName] = Math.max(0, observedCount - consumedCount)
    }

    const totalLabs = Object.values(requiredEvents).reduce((sum, count) => sum + count, 0)
    const progress = totalLabs > 0 ? (completedLabs / totalLabs) * 100 : 0

    return [
      {
        studentIndex: Number.parseInt(username.replace('alucloud', ''), 10) || 0,
        studentName: username,
        subject,
        progress: Math.round(Math.min(progress, 100) * 100) / 100,
        completedLabs,
        totalLabs,
        events: events.filter((event) => event.eventName in requiredEvents),
      },
    ]
  })
}
