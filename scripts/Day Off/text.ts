import { Device } from "scripting"
import { addDays, Day, daysBetween, Holiday, nextBreak, Pattern, Specials, toDate } from "./days"

const isChinese = Device.systemLanguageCode === "zh"
const locale = isChinese ? "zh-CN" : "en-US"

const zh = {
  title: "上班吗",
  close: "关闭",
  retry: "重试",
  failedTitle: "放假安排加载失败",
  failedMessage: "请检查网络连接。",
  today: "今天",
  tomorrow: "明天",
  work: "上班",
  off: "休息",
  workBadge: "班",
  offBadge: "休",
  weekend: "周末",
  workday: "普通工作日",
  holiday: (name: string) => `${name}放假`,
  makeup: (name: string) => `${name}调休补班`,
  untilBreak: (workdays: number, length: number) => `再上 ${workdays} 天，休 ${length} 天`,
  breakUntil: (date: string) => `休到${date}`,
  nextWeeks: "近四周",
  holidays: "放假安排",
  consecutive: (days: number) => `连休 ${days} 天`,
  oneDay: "休 1 天",
  makeupOn: (dates: string) => `${dates}补班`,
  daysLeft: (days: number) => `还有 ${days} 天`,
  now: "放假中",
  notPublished: "之后的放假安排还没有公布，公布后会自动更新。",
  source: "放假安排来自苹果日历，适用于中国大陆。",
  settings: "我的安排",
  rest: "平时休息",
  restOptions: { double: "双休", single: "单休（周日）", alternate: "大小周" },
  thisSaturday: "本周六",
  remind: "补班提醒",
  remindNote: "补班前一晚 8 点提醒您，记得定闹钟。",
  remindFailed: "无法开启提醒，请在系统设置中允许 Scripting 发送通知。",
  remindTitle: "明天要上班",
  remindBody: (date: string, name: string) => `${date}是${name}调休补班，记得定闹钟。`,
  widgetEmpty: "打开脚本即可显示",
  separator: "、",
}

const en: typeof zh = {
  title: "Day Off",
  close: "Close",
  retry: "Retry",
  failedTitle: "Couldn't Load Holidays",
  failedMessage: "Check your internet connection.",
  today: "Today",
  tomorrow: "Tomorrow",
  work: "Workday",
  off: "Day off",
  workBadge: "Work",
  offBadge: "Off",
  weekend: "Weekend",
  workday: "Regular workday",
  holiday: (name) => name,
  makeup: (name) => `Make-up day for ${name}`,
  untilBreak: (workdays, length) => `${workdays} workday${workdays === 1 ? "" : "s"}, then ${length} off`,
  breakUntil: (date) => `Off until ${date}`,
  nextWeeks: "Next Four Weeks",
  holidays: "Holidays",
  consecutive: (days) => `${days} days off`,
  oneDay: "1 day off",
  makeupOn: (dates) => `Make-up: ${dates}`,
  daysLeft: (days) => `In ${days} day${days === 1 ? "" : "s"}`,
  now: "Now",
  notPublished: "Later holidays haven't been announced yet. They will appear here automatically.",
  source: "Holidays come from Apple's calendar and apply to China mainland.",
  settings: "My Schedule",
  rest: "Days off",
  restOptions: { double: "Sat and Sun", single: "Sunday only", alternate: "Every other Saturday" },
  thisSaturday: "This Saturday",
  remind: "Make-up day reminder",
  remindNote: "Get a reminder at 8 PM the evening before a make-up workday.",
  remindFailed: "Couldn't turn on reminders. Allow notifications for Scripting in Settings.",
  remindTitle: "You Work Tomorrow",
  remindBody: (date, name) => `${date} is a make-up day for ${name}. Remember to set an alarm.`,
  widgetEmpty: "Open the script once to show this",
  separator: ", ",
}

export const t = isChinese ? zh : en

const ENGLISH_NAMES: Record<string, string> = {
  元旦: "New Year's Day",
  春节: "Spring Festival",
  清明: "Qingming Festival",
  清明节: "Qingming Festival",
  劳动节: "Labor Day",
  端午节: "Dragon Boat Festival",
  中秋节: "Mid-Autumn Festival",
  国庆节: "National Day",
}

export const holidayName = (name: string) => (isChinese ? name : ENGLISH_NAMES[name] ?? name)
export const formatDate = (date: string) => toDate(date).toLocaleDateString(locale, { month: isChinese ? "long" : "short", day: "numeric" })
export const formatWeekday = (date: string) => toDate(date).toLocaleDateString(locale, { weekday: "short" })
export const formatFull = (date: string) => (isChinese ? `${formatDate(date)}（${formatWeekday(date)}）` : `${formatWeekday(date)}, ${formatDate(date)}`)

export function formatRange({ start, end }: Holiday): string {
  if (start === end) return formatFull(start)
  const sameMonth = start.slice(0, 7) === end.slice(0, 7)
  return `${formatDate(start)}–${sameMonth ? `${toDate(end).getDate()}${isChinese ? "日" : ""}` : formatDate(end)}`
}

export function relativeDay(date: string, today: string): string {
  return date === today ? t.today : date === addDays(today, 1) ? t.tomorrow : formatDate(date)
}

export function answer(day: Day, today: string): string {
  return [relativeDay(day.date, today), day.off ? t.off : t.work].join(isChinese ? "" : ": ")
}

export function reason({ kind, name }: Day): string {
  if (kind === "holiday") return t.holiday(holidayName(name!))
  if (kind === "makeup") return t.makeup(holidayName(name!))
  return kind === "weekend" ? t.weekend : t.workday
}

// What comes after `day`: how long until a break, or how long the current one lasts.
export function outlook(day: Day, specials: Specials, pattern: Pattern): string {
  const { workdays, end, length } = nextBreak(day.date, specials, pattern)
  return day.off ? t.breakUntil(formatFull(end)) : t.untilBreak(workdays, length)
}

export function countdown(holiday: Holiday, today: string): string {
  const days = daysBetween(today, holiday.start)
  return days > 0 ? t.daysLeft(days) : t.now
}
