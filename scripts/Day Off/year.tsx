import { Button, List, Navigation, Section, Text, useState } from "scripting"
import { CustomDays, Day, Pattern, Specials, toKey, withCustomDays } from "./days"
import { EditPage } from "./edit"
import { loadCustomDays } from "./store"
import { formatYearMonth, t } from "./text"
import { MonthCalendar } from "./views"

const MONTHS = 12

type Props = { official: Specials; pattern: Pattern; onChange: (customDays: CustomDays[]) => void }

export function YearPage({ official, pattern, onChange }: Props) {
  const [customDays, setCustomDays] = useState(loadCustomDays)
  const now = new Date()
  const today = toKey(now)
  const specials = withCustomDays(official, customDays)
  const months = Array.from({ length: MONTHS }, (_, index) => toKey(new Date(now.getFullYear(), now.getMonth() + index, 1)))

  async function edit(days: Omit<CustomDays, "id"> & { id?: string }) {
    await Navigation.present(<EditPage days={days} />)
    const next = loadCustomDays()
    setCustomDays(next)
    onChange(next)
  }

  // Opens the custom days on this date, or suggests the opposite of what it is now.
  function editDay({ date, off }: Day) {
    const existing = [...customDays].reverse().find(({ start, end }) => start <= date && date <= end)
    edit(existing ?? { start: date, end: date, off: !off, name: "" })
  }

  return (
    <List
      navigationTitle={t.year}
      navigationBarTitleDisplayMode="inline"
      listSectionSpacing="compact"
      contentMargins={{ edges: "top", insets: 12, placement: "scrollContent" }}
      toolbar={{ topBarTrailing: <Button title={t.addDays} systemImage="plus" action={() => edit({ start: today, end: today, off: true, name: "" })} /> }}
    >
      {months.map((month, index) => (
        <Section key={month} header={<Text>{formatYearMonth(month)}</Text>} footer={index ? undefined : <Text>{t.yearNote}</Text>}>
          <MonthCalendar month={month} today={today} specials={specials} pattern={pattern} onTap={editDay} />
        </Section>
      ))}
    </List>
  )
}
