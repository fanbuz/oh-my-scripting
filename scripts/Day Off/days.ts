// Dates are plain "yyyy-mm-dd" strings, so time zones and daylight saving never shift a day.
// `onDuty` is the official holiday that a custom workday falls on.
export type Special = { off: boolean; name: string; custom?: boolean; onDuty?: string }
// Days that differ from the usual week, by date.
export type Specials = Record<string, Special>

export type RestDays = "double" | "single" | "alternate"
// `workSaturday` is any Saturday that is a workday, for people who work every other Saturday.
export type Pattern = { rest: RestDays; workSaturday?: string }

// Days set by the user, such as a company holiday. An empty name is allowed.
export type CustomDays = { id: string; start: string; end: string; off: boolean; name: string }

export type DayKind = "work" | "weekend" | "holiday" | "makeup"
export type Day = { date: string; kind: DayKind; off: boolean; name?: string; custom?: boolean; onDuty?: string }

export type Holiday = {
  name: string
  // First and last day off in a row, including weekends next to the holiday.
  start: string
  end: string
  length: number
  makeup: string[]
  // Days of this holiday the user works.
  duty: string[]
}

const DAY = 24 * 60 * 60 * 1000

export function toDate(date: string): Date {
  const [year, month, day] = date.split("-").map(Number)
  return new Date(year, month - 1, day)
}

export function toKey(date: Date): string {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, "0")).join("-")
}

export function addDays(date: string, days: number): string {
  const result = toDate(date)
  result.setDate(result.getDate() + days)
  return toKey(result)
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toDate(to).getTime() - toDate(from).getTime()) / DAY)
}

export const weekday = (date: string) => toDate(date).getDay()

export function describeDay(date: string, specials: Specials, pattern: Pattern): Day {
  const special = specials[date]
  if (special) return { date, kind: special.off ? "holiday" : "makeup", ...special }
  const off = isUsualRestDay(date, pattern)
  return { date, kind: off ? "weekend" : "work", off }
}

function isUsualRestDay(date: string, { rest, workSaturday }: Pattern): boolean {
  const day = weekday(date)
  if (day === 0) return true
  if (day !== 6 || rest === "single") return false
  if (rest === "double" || !workSaturday) return true
  return Math.abs(daysBetween(workSaturday, date) / 7) % 2 === 1
}

// Custom days replace the official ones. When they overlap, the one added last wins.
export function withCustomDays(specials: Specials, customDays: CustomDays[]): Specials {
  const merged = { ...specials }
  for (const { start, end, off, name } of customDays) {
    for (let date = start; date <= end; date = addDays(date, 1)) {
      // Keep the official name when both agree, such as Spring Festival inside a longer company holiday.
      const official = specials[date]
      merged[date] = official?.off === off ? official : { off, name, custom: true, ...(official?.off && { onDuty: official.name }) }
    }
  }
  return merged
}

// Workdays from `date` until the next day off, and how long that break is.
export function nextBreak(date: string, specials: Specials, pattern: Pattern) {
  const isOff = (day: string) => describeDay(day, specials, pattern).off
  let start = date
  while (!isOff(start)) start = addDays(start, 1)
  let end = start
  while (isOff(addDays(end, 1))) end = addDays(end, 1)
  return { workdays: daysBetween(date, start), start, end, length: daysBetween(start, end) + 1 }
}

// Official and custom holidays that haven't ended on `date`, in order.
export function upcomingHolidays(date: string, specials: Specials, pattern: Pattern): Holiday[] {
  const isOff = (day: string) => describeDay(day, specials, pattern).off
  const holidays: Holiday[] = []
  const dates = Object.keys(specials).sort()
  for (const day of dates) {
    const { off } = specials[day]
    const last = holidays[holidays.length - 1]
    if (!off || (last && day <= last.end)) continue
    let [start, end] = [day, day]
    while (isOff(addDays(start, -1))) start = addDays(start, -1)
    while (isOff(addDays(end, 1))) end = addDays(end, 1)
    // The official name wins when a custom holiday touches an official one.
    const included = dates.filter((date) => date >= start && date <= end).map((date) => specials[date])
    const { name } = included.find((special) => !special.custom) ?? included[0]
    holidays.push({ name, start, end, length: daysBetween(start, end) + 1, makeup: [], duty: [] })
  }
  for (const day of dates) {
    const { off, custom, onDuty } = specials[day]
    if (off || (custom && !onDuty)) continue
    const name = onDuty ?? specials[day].name
    const distance = (holiday: Holiday) => Math.abs(daysBetween(day, holiday.start))
    const nearby = holidays.filter((holiday) => holiday.name === name && distance(holiday) < 60).sort((a, b) => distance(a) - distance(b))
    if (onDuty) {
      // Duty can split a holiday in two. Listing it with the part before keeps consecutive days together.
      const before = nearby.filter((holiday) => holiday.start < day)
      ;(before[0] ?? nearby[0])?.duty.push(day)
    } else {
      nearby[0]?.makeup.push(day)
    }
  }
  return holidays.filter((holiday) => holiday.end >= date)
}

export function toRanges(dates: string[]): { start: string; end: string }[] {
  const ranges: { start: string; end: string }[] = []
  for (const date of [...dates].sort()) {
    const last = ranges[ranges.length - 1]
    if (last && addDays(last.end, 1) === date) last.end = date
    else ranges.push({ start: date, end: date })
  }
  return ranges
}

// Reads the "休" and "班" days from Apple's holiday calendar.
export function parseCalendar(text: string): Specials {
  const specials: Specials = {}
  const lines = text.replace(/\r?\n[ \t]/g, "").split(/\r?\n/)
  let event: Record<string, string> = {}
  for (const line of lines) {
    if (line === "BEGIN:VEVENT") event = {}
    else if (line === "END:VEVENT") {
      const kind = event["X-APPLE-SPECIAL-DAY"]
      if (kind !== "WORK-HOLIDAY" && kind !== "ALTERNATE-WORKDAY") continue
      const name = event.SUMMARY.replace(/[（(].*$/, "").trim()
      const start = fromCompact(event.DTSTART)
      // The end date is exclusive and left out for single days.
      const end = event.DTEND ? fromCompact(event.DTEND) : addDays(start, 1)
      for (let day = start; day < end; day = addDays(day, 1)) specials[day] = { off: kind === "WORK-HOLIDAY", name }
    } else {
      const separator = line.indexOf(":")
      if (separator > 0) event[line.slice(0, separator).split(";")[0]] = line.slice(separator + 1)
    }
  }
  return specials
}

const fromCompact = (date: string) => `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`
