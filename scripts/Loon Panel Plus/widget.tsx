import { Widget } from "scripting"
import { cachedLoon, consumeForceRefresh, loadLoon, LoonData, readActionNote, recentLoon } from "./loon"
import { checkPlanAlerts, listPlanViews, PlanView, syncDuePlans } from "./plans"
import { Family, getLook, getPrefs } from "./settings"
import { renderWidget, resolveWidgetStyle } from "./widgets/registry"

function normalizeFamily(raw: string): Family {
  if (raw === "systemExtraLarge") return "systemLarge"
  if (
    raw === "systemSmall" ||
    raw === "systemMedium" ||
    raw === "systemLarge" ||
    raw === "accessoryCircular" ||
    raw === "accessoryRectangular" ||
    raw === "accessoryInline"
  ) {
    return raw
  }
  return "systemMedium"
}

async function run() {
  const prefs = getPrefs()
  const look = getLook()
  const family = normalizeFamily(Widget.family)
  const style = resolveWidgetStyle(Widget.parameter, family, prefs.style)
  const forced = consumeForceRefresh()

  let loon: LoonData | null = null
  let loonErr = ""
  if (style.needsLoon) {
    const freshCache = !forced ? recentLoon(55_000) : null
    if (freshCache) {
      loon = freshCache
    } else {
      const result = await Promise.race([
        loadLoon(),
        new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), 9_000)),
      ])
      loon = result ? result.data : cachedLoon()
      loonErr = result ? result.error : "读取超时"
    }
  }

  let plans: PlanView[] = listPlanViews()
  if (style.needsPlans || plans.some((p) => p.every > 0)) {
    const synced = await Promise.race([
      syncDuePlans(false).catch(() => plans),
      new Promise<PlanView[]>((resolve) => setTimeout(() => resolve(plans), 7_000)),
    ])
    plans = synced
    await checkPlanAlerts(plans, prefs.alerts).catch(() => {})
  }

  const view = renderWidget(style, family, {
    inApp: false,
    loon,
    loonErr,
    plans,
    look,
    prefs,
    note: readActionNote(),
  })

  Widget.present(view, {
    policy: "after",
    date: new Date(Date.now() + prefs.refresh * 60_000),
  })
}

run()
