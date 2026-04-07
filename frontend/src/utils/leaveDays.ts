import { differenceInCalendarDays, parseISO } from 'date-fns'

/** Matches backend: single day full=1 / half=0.5; multi-day = inclusive calendar days, all full. */
export function computeLeaveTotalDays(
  start: string,
  end: string,
  isHalfDay: boolean,
): number | null {
  if (!start || !end) return null
  if (end < start) return null
  if (start === end) return isHalfDay ? 0.5 : 1
  return differenceInCalendarDays(parseISO(end), parseISO(start)) + 1
}

export function formatLeaveDaysLabel(totalDays: number): string {
  if (totalDays === 0.5) return '0.5 day (half day)'
  if (totalDays === 1) return '1 day'
  return `${totalDays} days`
}
