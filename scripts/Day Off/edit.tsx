import { Button, DatePicker, List, Navigation, NavigationStack, Picker, Section, Text, TextField, useState } from "scripting"
import { CustomDays, toDate, toKey } from "./days"
import { removeCustomDays, saveCustomDays } from "./store"
import { t } from "./text"

// Adds days, or edits them when they have an ID.
export function EditPage({ days }: { days: Omit<CustomDays, "id"> & { id?: string } }) {
  const dismiss = Navigation.useDismiss()
  const [name, setName] = useState(days.name)
  const [off, setOff] = useState(days.off)
  const [start, setStart] = useState(days.start)
  const [end, setEnd] = useState(days.end)

  function changeStart(date: string) {
    setStart(date)
    if (end < date) setEnd(date)
  }

  function save() {
    saveCustomDays({ id: days.id ?? String(Date.now()), start, end, off, name: name.trim() })
    dismiss()
  }

  function remove() {
    removeCustomDays(days.id!)
    dismiss()
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={days.id ? t.editDays : t.addDays}
        navigationBarTitleDisplayMode="inline"
        toolbar={{
          cancellationAction: <Button title={t.cancel} action={() => dismiss()} />,
          confirmationAction: <Button title={t.save} action={save} />,
        }}
      >
        <Section>
          <Picker title={t.customDays} pickerStyle="segmented" labelsHidden value={off ? "off" : "work"} onChanged={(value: string) => setOff(value === "off")}>
            <Text tag="off">{t.off}</Text>
            <Text tag="work">{t.work}</Text>
          </Picker>
          <DatePicker title={t.start} value={toDate(start).getTime()} displayedComponents={["date"]} onChanged={(time) => changeStart(toKey(new Date(time)))} />
          <DatePicker title={t.end} value={toDate(end).getTime()} startDate={toDate(start).getTime()} displayedComponents={["date"]} onChanged={(time) => setEnd(toKey(new Date(time)))} />
          <TextField title={t.name} prompt={off ? t.offPrompt : t.workPrompt} value={name} onChanged={setName} />
        </Section>
        {days.id ? (
          <Section>
            <Button title={t.remove} role="destructive" action={remove} />
          </Section>
        ) : null}
      </List>
    </NavigationStack>
  )
}
