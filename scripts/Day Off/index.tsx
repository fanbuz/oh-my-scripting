import { Button, ContentUnavailableView, HStack, List, Navigation, NavigationLink, NavigationStack, Picker, ProgressView, Script, Section, Spacer, Text, Toggle, useEffect, useState, VStack, Widget } from "scripting"
import { addDays, CustomDays, describeDay, Holiday, RestDays, Specials, toKey, upcomingHolidays, weekday, withCustomDays } from "./days"
import { EditPage } from "./edit"
import { updateReminders } from "./reminders"
import { loadCustomDays, loadSettings, loadSpecials, removeCustomDays, savedSpecials, saveSettings, Settings } from "./store"
import { answer, answerLabel, countdown, formatDates, formatMonths, formatRange, holidayName, outlook, reason, t } from "./text"
import { calendarEnd, calendarStart, dayColor, focusDate, MAKEUP_COLOR, OFF_COLOR, WeeksCalendar } from "./views"
import { YearPage } from "./year"

const REST_OPTIONS: RestDays[] = ["double", "single", "alternate"]

function App() {
  const dismiss = Navigation.useDismiss()
  const [settings, setSettings] = useState(loadSettings)
  const [official, setOfficial] = useState<Specials | undefined>(savedSpecials)
  const [customDays, setCustomDays] = useState(loadCustomDays)
  const [failed, setFailed] = useState(false)

  async function load(refresh = false) {
    setFailed(false)
    try {
      const loaded = await loadSpecials(refresh)
      setOfficial(loaded)
      Widget.reloadAll()
      await updateReminders(settings, withCustomDays(loaded, customDays))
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
    if (!official || (await updateReminders(next, withCustomDays(official, customDays)))) return
    update({ ...next, remind: false })
    Dialog.alert({ message: t.remindFailed })
  }

  function changeCustomDays(next: CustomDays[]) {
    setCustomDays(next)
    Widget.reloadAll()
    if (official) updateReminders(settings, withCustomDays(official, next))
  }

  async function edit(days: Omit<CustomDays, "id"> & { id?: string }) {
    await Navigation.present(<EditPage days={days} />)
    changeCustomDays(loadCustomDays())
  }

  function remove(id: string) {
    removeCustomDays(id)
    changeCustomDays(loadCustomDays())
  }

  const overlay = official ? undefined : failed ? (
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
        contentMargins={{ edges: "top", insets: 12, placement: "scrollContent" }}
        refreshable={() => load(true)}
        overlay={overlay}
        toolbar={{ cancellationAction: <Button title={t.close} systemImage="xmark" action={() => dismiss()} /> }}
      >
        {official ? sections({ official, customDays, settings, onSettings: update, onCustomDays: changeCustomDays, onEdit: edit, onRemove: remove }) : null}
      </List>
    </NavigationStack>
  )
}

type SectionsProps = {
  official: Specials
  customDays: CustomDays[]
  settings: Settings
  onSettings: (settings: Settings) => void
  onCustomDays: (customDays: CustomDays[]) => void
  onEdit: (days: Omit<CustomDays, "id"> & { id?: string }) => void
  onRemove: (id: string) => void
}

// A plain function rather than a component, so the list sees the sections directly.
function sections({ official, customDays, settings, onSettings, onCustomDays, onEdit, onRemove }: SectionsProps) {
  const specials = withCustomDays(official, customDays)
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
          <Text foregroundStyle="secondaryLabel">{answerLabel(day, today)}</Text>
          <Text font="largeTitle" fontWeight="bold" foregroundStyle={dayColor(day)}>
            {answer(day, today)}
          </Text>
          <Text foregroundStyle="secondaryLabel">{`${reason(day)} · ${outlook(day, today, specials, settings)}`}</Text>
        </VStack>
      </Section>

      <Section header={<Text>{t.nextWeeks(formatMonths(calendarStart(today), calendarEnd(today)))}</Text>}>
        <WeeksCalendar today={today} specials={specials} pattern={settings} cellHeight={40} />
        <NavigationLink title={t.year} destination={<YearPage official={official} pattern={settings} onChange={onCustomDays} />} />
      </Section>

      <Section header={<Text>{t.holidays}</Text>} footer={<Text>{holidays.length ? t.source : t.notPublished}</Text>}>
        {holidays.map((holiday) => (
          <HolidayRow key={holiday.start} holiday={holiday} today={today} />
        ))}
      </Section>

      <Section header={<Text>{t.customDays}</Text>} footer={<Text>{t.customNote}</Text>}>
        {[...customDays]
          .sort((a, b) => (a.start < b.start ? -1 : 1))
          .map((days) => (
            <CustomDaysRow key={days.id} days={days} onEdit={() => onEdit(days)} onRemove={() => onRemove(days.id)} />
          ))}
        <Button title={t.addDays} action={() => onEdit({ start: today, end: today, off: true, name: "" })} />
      </Section>

      <Section header={<Text>{t.settings}</Text>} footer={<Text>{t.remindNote}</Text>}>
        <Picker
          title={t.rest}
          pickerStyle="menu"
          value={settings.rest}
          onChanged={(rest: string) => onSettings({ ...settings, rest: rest as RestDays, workSaturday: settings.workSaturday ?? saturday })}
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
            onChanged={(value: string) => onSettings({ ...settings, workSaturday: value === "work" ? saturday : addDays(saturday, 7) })}
          >
            <Text tag="work">{t.work}</Text>
            <Text tag="off">{t.off}</Text>
          </Picker>
        ) : null}
        <Toggle title={t.remind} value={settings.remind} onChanged={(remind: boolean) => onSettings({ ...settings, remind })} />
      </Section>
    </>
  )
}

function CustomDaysRow({ days, onEdit, onRemove }: { days: CustomDays; onEdit: () => void; onRemove: () => void }) {
  return (
    <Button buttonStyle="plain" action={onEdit} trailingSwipeActions={{ actions: [<Button title={t.remove} role="destructive" action={onRemove} />] }}>
      <HStack spacing={12} contentShape="rect" accessibilityElement="combine">
        <VStack alignment="leading" spacing={2}>
          <Text fontWeight="medium">{days.name || (days.off ? t.customOff : t.customWork)}</Text>
          <Text font="subheadline" foregroundStyle="secondaryLabel">
            {formatRange(days)}
          </Text>
        </VStack>
        <Spacer />
        <Text fontWeight="medium" foregroundStyle={days.off ? OFF_COLOR : MAKEUP_COLOR}>
          {days.off ? t.off : t.work}
        </Text>
      </HStack>
    </Button>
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
            {t.makeupOn(formatDates(holiday.makeup))}
          </Text>
        ) : null}
        {holiday.duty.length ? (
          <Text font="subheadline" foregroundStyle={MAKEUP_COLOR}>
            {t.dutyOn(formatDates(holiday.duty))}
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
