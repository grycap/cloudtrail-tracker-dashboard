import { ref } from 'vue'
import { getExampleDateRange } from '../services/exampleDateRange'

export function useAcademicYear() {
  const calculateRange = () => getExampleDateRange()

  const range = ref(calculateRange())

  return { range, calculateRange }
}
