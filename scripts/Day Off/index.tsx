import { Button, ContentUnavailableView, HStack, List, Navigation, NavigationStack, Picker, ProgressView, Script, Section, Spacer, Text, Toggle, useEffect, useState, VStack, Widget } from "scripting"
import { addDays, describeDay, Holiday, RestDays, Specials, toKey, upcomingHolidays, weekday } from "./days"
import { updateReminders } from "./reminders"
import { loadSettings, loadSpecials, savedSpecials, saveSettings, Settings } from "./store"
import { answer, countdown, formatFull, formatRange, holidayName, outlook, reason, t } from "./text"
import { dayColor, focusDate, MAKEUP_COLOR, WeeksCalendar } from "./views"

const REST_OPTIONS: RestDays[] = ["double", "single", "alternate"]

function App() {
  const dismiss = Navigation.useDismiss()
  const [settings, setSettings] = useState(loadSettings)
  const [specials, setSpecials] = useState<Specials | undefined>(savedSpecials)
  const [failed, setFailed] = useState(false)

  async function load(refresh = false) {
    setFailed(false)
    try {
      const loaded = await loadSpecials(refresh)
      setSpecials(loaded)
      Widget.reloadAll()
      await updateReminders(settings, loaded)
    } catch {
      setFailed(true)
    }
  }

  useEffect(() => {
    load()
  }, [])

  async function update(next: Settings) {
    saveSettings(next)
    setSettings(next)
    Widget.reloadAll()
    if (!specials || (await updateReminders(next, specials))) return
    update({ ...next, remind: false })
    Dialog.alert({ message: t.remindFailed })
  }

  const overlay = specials ? undefined : failed ? (
    <ContentUnavailableView
      label={<Text>{t.failedTitle}</Text>}
      description={<Text>{t.failedMessage}</Text>}
      actions={[<Button title={t.retry} action={() => load()} />]}
    />
  ) : (
    <ProgressView />
  )

  return (
    <NavigationStack>
      <List
        navigationTitle={t.title}
        navigationBarTitleDisplayMode="inline"
        listSectionSpacing="compact"
        refreshable={() => load(true)}
        overlay={overlay}
        toolbar={{ cancellationAction: <Button title={t.close} systemImage="xmark" action={() => dismiss()} /> }}
      >
        {specials ? sections(specials, settings, update) : null}
      </List>
    </NavigationStack>
  )
}

// A plain function rather than a component, so the list sees the sections directly.
function sections(specials: Specials, settings: Settings, onChange: (settings: Settings) => void) {
  const now = new Date()
  const today = toKey(now)
  const day = describeDay(focusDate(now, today), specials, settings)
  const holidays = upcomingHolidays(today, specials, settings)
  const saturday = addDays(today, 6 - weekday(today))
  const worksSaturday = !describeDay(saturday, {}, settings).off

  return (
    <>
      <Section>
        <VStack alignment="leading" spacing={4} padding={{ vertical: 6 }} accessibilityElement="combine">
          <Text foregroundStyle="secondaryLabel">{formatFull(day.date)}</Text>
          <Text font="largeTitle" fontWeight="bold" foregroundStyle={dayColor(day)}>
            {answer(day, today)}
          </Text>
          <Text foregroundStyle="secondaryLabel">{`${reason(day)} · ${outlook(day, specials, settings)}`}</Text>
        </VStack>
      </Section>

      <Section header={<Text>{t.nextWeeks}</Text>}>
        <WeeksCalendar today={today} weeks={4} specials={specials} pattern={settings} cellHeight={40} />
      </Section>

      <Section header={<Text>{t.holidays}</Text>} footer={<Text>{holidays.length ? t.source : t.notPublished}</Text>}>
        {holidays.map((holiday) => (
          <HolidayRow key={holiday.start} holiday={holiday} today={today} />
        ))}
      </Section>

      <Section header={<Text>{t.settings}</Text>} footer={<Text>{t.remindNote}</Text>}>
        <Picker
          title={t.rest}
          pickerStyle="menu"
          value={settings.rest}
          onChanged={(rest: string) => onChange({ ...settings, rest: rest as RestDays, workSaturday: settings.workSaturday ?? saturday })}
        >
          {REST_OPTIONS.map((rest) => (
            <Text key={rest} tag={rest}>
              {t.restOptions[rest]}
            </Text>
          ))}
        </Picker>
        {settings.rest === "alternate" ? (
          <Picker
            title={t.thisSaturday}
            pickerStyle="menu"
            value={worksSaturday ? "work" : "off"}
            onChanged={(value: string) => onChange({ ...settings, workSaturday: value === "work" ? saturday : addDays(saturday, 7) })}
          >
            <Text tag="work">{t.work}</Text>
            <Text tag="off">{t.off}</Text>
          </Picker>
        ) : null}
        <Toggle title={t.remind} value={settings.remind} onChanged={(remind: boolean) => onChange({ ...settings, remind })} />
      </Section>
    </>
  )
}

function HolidayRow({ holiday, today }: { holiday: Holiday; today: string }) {
  return (
    <HStack spacing={12} accessibilityElement="combine">
      <VStack alignment="leading" spacing={2}>
        <Text fontWeight="medium">{holidayName(holiday.name)}</Text>
        <Text font="subheadline" foregroundStyle="secondaryLabel">
          {formatRange(holiday)}
        </Text>
        {holiday.makeup.length ? (
          <Text font="subheadline" foregroundStyle={MAKEUP_COLOR}>
            {t.makeupOn(holiday.makeup.map(formatFull).join(t.separator))}
          </Text>
        ) : null}
      </VStack>
      <Spacer />
      <VStack alignment="trailing" spacing={2} layoutPriority={1}>
        <Text fontWeight="medium">{holiday.length > 1 ? t.consecutive(holiday.length) : t.oneDay}</Text>
        <Text font="subheadline" foregroundStyle="secondaryLabel" monospacedDigit>
          {countdown(holiday, today)}
        </Text>
      </VStack>
    </HStack>
  )
}

async function run() {
  await Navigation.present(<App />)
  Script.exit()
}

run()
