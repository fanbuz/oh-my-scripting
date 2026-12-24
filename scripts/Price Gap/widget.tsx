import { Divider, HStack, Link, Script, Spacer, Text, VStack, Widget } from "scripting"
import { locale, regionName, t } from "./i18n"
import { SAVING_COLOR } from "./pages/components"
import { formatMoney, formatPercent } from "./pricing"
import { findRegion } from "./regions"
import { loadSettings } from "./store"
import { loadWatches, refreshWatch, shortName, updateWatch, Watch } from "./watch"

const HOUR = 60 * 60 * 1000
const MAX_AGE = 12 * HOUR
// iOS stops widgets that take too long, so show the saved prices instead.
const TIME_LIMIT = 12 * 1000

const ROWS: Record<string, number> = { systemMedium: 3, systemLarge: 6, systemExtraLarge: 6 }
const rowLimit = ROWS[Widget.family]
const isLarge = rowLimit > ROWS.systemMedium
const isLockScreen = Widget.family.startsWith("accessory")

// The dark green is meant for a white background, which these modes don't have.
const isClear = Widget.isTransparentMode || Widget.isBlurMode || Widget.isTransparentBackground
const savingColor = isClear ? "systemGreen" : SAVING_COLOR

const linkTo = (watch: Watch) => Script.createRunURLScheme(Script.name, { app: watch.app.id, item: watch.ids[0] })
const title = (watch: Watch) => watch.name || shortName(watch.app)
const subtitle = (watch: Watch) => (watch.name ? shortName(watch.app) : t.appPrice)
const price = (watch: Watch) => formatMoney(watch.lowest.converted, findRegion(watch.home)!.currency)
const lowestRegion = (watch: Watch) => regionName(findRegion(watch.lowest.code)!)
const saving = (watch: Watch) => ((watch.saving ?? 0) > 0 ? t.save(formatPercent(watch.saving!)) : undefined)

function Empty() {
  return (
    <VStack spacing={6} padding>
      <Text font="headline">{t.title}</Text>
      <Text font="caption" foregroundStyle="secondaryLabel" multilineTextAlignment="center">
        {t.widgetEmpty}
      </Text>
    </VStack>
  )
}

function LockScreen({ watch }: { watch?: Watch }) {
  if (!watch) return <Text font="caption">{t.title}</Text>
  if (Widget.family !== "accessoryRectangular") {
    return (
      <Text font="headline" lineLimit={1} minScaleFactor={0.5} widgetURL={linkTo(watch)}>
        {price(watch)}
      </Text>
    )
  }
  return (
    <VStack alignment="leading" spacing={0} frame={{ maxWidth: "infinity", alignment: "leading" }} widgetURL={linkTo(watch)}>
      <Text font="caption" lineLimit={1}>
        {title(watch)}
      </Text>
      <Text font="headline" monospacedDigit lineLimit={1} minScaleFactor={0.7} widgetAccentable>
        {price(watch)}
      </Text>
      <Text font="caption" lineLimit={1}>
        {[lowestRegion(watch), saving(watch)].filter(Boolean).join(" · ")}
      </Text>
    </VStack>
  )
}

function Single({ watch }: { watch: Watch }) {
  return (
    <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }} padding={14} widgetURL={linkTo(watch)}>
      <Text font="subheadline" fontWeight="semibold" lineLimit={2}>
        {title(watch)}
      </Text>
      <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>
        {subtitle(watch)}
      </Text>
      <Spacer />
      <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>
        {t.lowest(lowestRegion(watch))}
      </Text>
      <Text font="title2" fontWeight="bold" monospacedDigit lineLimit={1} minScaleFactor={0.6} widgetAccentable>
        {price(watch)}
      </Text>
      {saving(watch) ? (
        <Text font="caption" fontWeight="semibold" foregroundStyle={savingColor} lineLimit={1}>
          {saving(watch)}
        </Text>
      ) : null}
    </VStack>
  )
}

function Row({ watch, spacing }: { watch: Watch; spacing: number }) {
  return (
    <Link url={linkTo(watch)}>
      <HStack spacing={8} padding={{ vertical: spacing }} contentShape="rect">
        <VStack alignment="leading" spacing={1}>
          <Text font="subheadline" fontWeight="semibold" foregroundStyle="label" lineLimit={1}>
            {title(watch)}
          </Text>
          <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>
            {subtitle(watch)}
          </Text>
        </VStack>
        <Spacer />
        <VStack alignment="trailing" spacing={1} layoutPriority={1}>
          <Text font="subheadline" fontWeight="semibold" foregroundStyle="label" monospacedDigit lineLimit={1} widgetAccentable>
            {price(watch)}
          </Text>
          <Text font="caption" fontWeight="medium" foregroundStyle={saving(watch) ? savingColor : "secondaryLabel"} lineLimit={1}>
            {[lowestRegion(watch), saving(watch)].filter(Boolean).join(" · ")}
          </Text>
        </VStack>
      </HStack>
    </Link>
  )
}

function Several({ watches, total }: { watches: Watch[]; total: number }) {
  // Spacing sits inside the rows so that the height is known: three rows have to fit a medium widget.
  const spacing = !isLarge ? 3 : watches.length > 4 ? 5 : 9
  const rows = watches.flatMap((watch, index) => [index ? <Divider key={`divider-${index}`} /> : null, <Row key={index} watch={watch} spacing={spacing} />])
  return (
    <VStack spacing={0} padding={{ horizontal: 16, vertical: isLarge ? 14 : 9 }} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: isLarge ? "top" : "center" }}>
      {isLarge ? <Header watches={watches} hidden={total - watches.length} /> : null}
      {rows}
    </VStack>
  )
}

function Header({ watches, hidden }: { watches: Watch[]; hidden: number }) {
  const oldest = new Date(Math.min(...watches.map((watch) => watch.updatedAt)))
  const updated = t.updated(oldest.toLocaleDateString(locale, { month: "long", day: "numeric" }))
  return (
    <HStack font="caption" foregroundStyle="secondaryLabel" padding={{ bottom: 6 }}>
      <Text fontWeight="semibold">{`${t.title} · ${findRegion(watches[0].home)!.currency}`}</Text>
      <Spacer />
      <Text>{hidden > 0 ? t.moreItems(hidden) : updated}</Text>
    </HStack>
  )
}

// Widgets for one item show the first, unless their parameter picks another, counting from 1.
function visibleWatches(watches: Watch[]): Watch[] {
  if (rowLimit) return watches.slice(0, rowLimit)
  return [watches[Number(Widget.parameter) - 1] ?? watches[0]].filter(Boolean)
}

// Checking every region takes a while, so each update refreshes only the item that is most out of date.
async function refreshOldest(watches: Watch[]) {
  const { home } = loadSettings()
  // A price saved for another reference region is out of date right away.
  const age = (watch: Watch) => (watch.home === home ? Date.now() - watch.updatedAt : Infinity)
  const [oldest] = [...watches].sort((a, b) => age(b) - age(a) || 0)
  if (!oldest || age(oldest) < MAX_AGE) return
  const fresh = await Promise.race([refreshWatch(oldest), new Promise<undefined>((resolve) => setTimeout(resolve, TIME_LIMIT))])
  if (fresh) updateWatch(fresh)
}

async function run() {
  // Saved prices are still worth showing when an update fails.
  await refreshOldest(visibleWatches(loadWatches())).catch(console.error)
  const all = loadWatches()
  const watches = visibleWatches(all)
  const view = isLockScreen ? <LockScreen watch={watches[0]} /> : !watches.length ? <Empty /> : rowLimit ? <Several watches={watches} total={all.length} /> : <Single watch={watches[0]} />
  Widget.present(view, { policy: "after", date: new Date(Date.now() + 2 * HOUR) })
}

run()
