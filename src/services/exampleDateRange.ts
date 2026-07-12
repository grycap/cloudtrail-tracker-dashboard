export const EXAMPLE_DATE_RANGE = {
  start: '2019-03-01',
  end: '2019-03-30',
} as const

export const getExampleDateRange = (): { start: Date; end: Date } => ({
  start: new Date(2019, 2, 1),
  end: new Date(2019, 2, 30),
})
