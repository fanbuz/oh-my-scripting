import { Grid, GridRow, RoundedRectangle, Text, VStack } from "scripting"
import { addDays, Day, describeDay, Pattern, Specials, toDate, weekday } from "./days"
import { formatWeekday, t } from "./text"

// System colors are too light for small text on white.
export const OFF_COLOR = { light: "#1B7F37", dark: "systemGreen" } as const
export const MAKEUP_COLOR = { light: "#B25000", dark: "systemOrange" } as const
const OFF_FILL = { light: "rgba(52, 199, 89, 0.16)", dark: "rgba(48, 209, 88, 0.24)" } as const
const MAKEUP_FILL = { light: "rgba(255, 149, 0, 0.18)", dark: "rgba(255, 159, 10, 0.28)" } as const

export function dayColor(day: Day) {
  return day.off ? OFF_COLOR : day.kind === "makeup" ? MAKEUP_COLOR : "label"
}

// Before noon people ask about today, after that about tomorrow.
export function focusDate(now: Date, today: string): string {
  return now.getHours() < 12 ? today : addDays(today, 1)
}

type CalendarProps = { today: string; weeks: number; specials: Specials; pattern: Pattern; cellHeight: number }

// Weeks start on Monday, beginning with the current week.
export function WeeksCalendar({ today, weeks, specials, pattern, cellHeight }: CalendarProps) {
  const monday = addDays(today, -((weekday(today) + 6) % 7))
  const week = (index: number) => Array.from({ length: 7 }, (_, day) => addDays(monday, index * 7 + day))
  return (
    <Grid horizontalSpacing={4} verticalSpacing={4}>
      <GridRow>
        {week(0).map((date) => (
          <Text key={date} font="caption" foregroundStyle="secondaryLabel" frame={{ maxWidth: "infinity" }} accessibilityHidden>
            {formatWeekday(date).replace("周", "")}
          </Text>
        ))}
      </GridRow>
      {Array.from({ length: weeks }, (_, index) => (
        <GridRow key={index}>
          {week(index).map((date) => (
            <DayCell key={date} day={describeDay(date, specials, pattern)} isToday={date === today} isPast={date < today} height={cellHeight} />
          ))}
        </GridRow>
      ))}
    </Grid>
  )
}

function DayCell({ day, isToday, isPast, height }: { day: Day; isToday: boolean; isPast: boolean; height: number }) {
  const isSpecial = day.kind === "holiday" || day.kind === "makeup"
  return (
    <VStack
      spacing={0}
      frame={{ maxWidth: "infinity", height }}
      background={{ style: day.off ? OFF_FILL : day.kind === "makeup" ? MAKEUP_FILL : "clear", shape: { type: "rect", cornerRadius: 8 } }}
      overlay={isToday ? <RoundedRectangle cornerRadius={8} stroke="accentColor" /> : undefined}
      opacity={isPast ? 0.35 : 1}
      accessibilityElement="combine"
    >
      <Text font="subheadline" fontWeight={isToday || isSpecial ? "semibold" : "regular"} foregroundStyle={dayColor(day)} monospacedDigit>
        {toDate(day.date).getDate()}
      </Text>
      {isSpecial ? (
        <Text font="caption2" fontWeight="semibold" foregroundStyle={dayColor(day)}>
          {day.off ? t.offBadge : t.workBadge}
        </Text>
      ) : null}
    </VStack>
  )
}
