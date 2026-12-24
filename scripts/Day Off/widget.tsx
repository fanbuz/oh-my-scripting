import { AccessoryWidgetBackground, Divider, HStack, Script, Spacer, Text, VStack, Widget, ZStack } from "scripting"
import { addDays, Day, describeDay, Holiday, Pattern, Specials, toDate, toKey, upcomingHolidays, withCustomDays } from "./days"
import { loadCustomDays, loadSettings, loadSpecials } from "./store"
import { answer, answerLabel, countdown, formatDate, formatLength, formatRange, holidayName, outlook, reason, relativeDay, t } from "./text"
import { dayColor, focusDate, WeeksCalendar } from "./views"

type Props = { day: Day; today: string; specials: Specials; pattern: Pattern; holidays: Holiday[] }

const holidayCountdown = (holiday: Holiday, today: string) => `${holidayName(holiday.name)} · ${countdown(holiday, today)}`

const isClear = Widget.isTransparentMode || Widget.isBlurMode || Widget.isTransparentBackground

function Answer({ day, today, specials, pattern, holidays, showsHoliday = true }: Props & { showsHoliday?: boolean }) {
  return (
    <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }}>
      <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>
        {answerLabel(day, today)}
      </Text>
      <Text font="title" fontWeight="bold" foregroundStyle={dayColor(day, isClear)} lineLimit={1} minScaleFactor={0.6} widgetAccentable>
        {answer(day, today)}
      </Text>
      <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={2}>
        {reason(day)}
      </Text>
      <Spacer />
      <Text font="caption" fontWeight="medium" lineLimit={1} minScaleFactor={0.8}>
        {outlook(day, today, specials, pattern)}
      </Text>
      {showsHoliday && holidays[0] ? (
        <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1} minScaleFactor={0.8}>
          {holidayCountdown(holidays[0], today)}
        </Text>
      ) : null}
    </VStack>
  )
}

function HolidayList({ holidays, today }: Props) {
  return (
    <VStack spacing={7} frame={{ maxWidth: "infinity" }}>
      {holidays.slice(0, 3).map((holiday) => (
        <HStack key={holiday.start} spacing={6}>
          <VStack alignment="leading" spacing={0}>
            <Text font="footnote" fontWeight="semibold" lineLimit={1} minScaleFactor={0.8}>
              {holidayName(holiday.name)}
            </Text>
            <Text font="caption2" foregroundStyle="secondaryLabel" lineLimit={1} minScaleFactor={0.8}>
              {holiday.start === holiday.end ? formatDate(holiday.start) : formatRange(holiday)}
            </Text>
          </VStack>
          <Spacer />
          <VStack alignment="trailing" spacing={0} layoutPriority={1}>
            <Text font="footnote" lineLimit={1}>
              {formatLength(holiday)}
            </Text>
            <Text font="caption2" foregroundStyle="secondaryLabel" monospacedDigit lineLimit={1}>
              {countdown(holiday, today)}
            </Text>
          </VStack>
        </HStack>
      ))}
    </VStack>
  )
}

function LockScreen({ day, today, holidays }: Props) {
  if (Widget.family === "accessoryCircular") {
    return (
      <ZStack>
        <AccessoryWidgetBackground />
        <VStack spacing={0}>
          <Text font="caption2" foregroundStyle="secondaryLabel" lineLimit={1} minScaleFactor={0.6}>
            {relativeDay(day.date, today)}
          </Text>
          <Text font="headline" lineLimit={1} minScaleFactor={0.6} widgetAccentable>
            {day.off ? t.offBadge : t.workBadge}
          </Text>
        </VStack>
      </ZStack>
    )
  }
  if (Widget.family !== "accessoryRectangular") return <Text>{`${answer(day, today)} · ${reason(day)}`}</Text>
  return (
    <VStack alignment="leading" spacing={0} frame={{ maxWidth: "infinity", alignment: "leading" }}>
      <Text font="headline" lineLimit={1} minScaleFactor={0.7} widgetAccentable>
        {answer(day, today)}
      </Text>
      <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>
        {reason(day)}
      </Text>
      {holidays[0] ? (
        <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>
          {holidayCountdown(holidays[0], today)}
        </Text>
      ) : null}
    </VStack>
  )
}

function View(props: Props) {
  if (Widget.family.startsWith("accessory")) return <LockScreen {...props} />
  // Late in the year the next holidays may not be announced yet.
  if (Widget.family === "systemMedium" && props.holidays.length) {
    return (
      <HStack spacing={12} padding={14} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <Answer {...props} showsHoliday={false} />
        <Divider />
        <HolidayList {...props} />
      </HStack>
    )
  }
  if (Widget.family === "systemLarge" || Widget.family === "systemExtraLarge") {
    return (
      <VStack spacing={8} padding={14} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <Answer {...props} />
        <WeeksCalendar today={props.today} specials={props.specials} pattern={props.pattern} cellHeight={34} isClear={isClear} />
      </VStack>
    )
  }
  return (
    <VStack padding={14} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <Answer {...props} />
    </VStack>
  )
}

// The answer changes at noon and at midnight.
function nextChange(now: Date, today: string): Date {
  const noon = toDate(today)
  noon.setHours(12)
  return now < noon ? noon : toDate(addDays(today, 1))
}

async function run() {
  const now = new Date()
  const today = toKey(now)
  const reloadPolicy = { policy: "after", date: nextChange(now, today) } as const
  try {
    const specials = withCustomDays(await loadSpecials(), loadCustomDays())
    const pattern = loadSettings()
    const day = describeDay(focusDate(now, today), specials, pattern)
    Widget.present(<View day={day} today={today} specials={specials} pattern={pattern} holidays={upcomingHolidays(today, specials, pattern)} />, reloadPolicy)
  } catch {
    Widget.present(
      <Text font="caption" padding widgetURL={Script.createRunURLScheme(Script.name)}>
        {t.widgetEmpty}
      </Text>,
      { policy: "after", date: new Date(now.getTime() + 30 * 60 * 1000) },
    )
  }
}

run()
