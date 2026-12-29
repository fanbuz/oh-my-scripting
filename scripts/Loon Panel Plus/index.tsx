import { Button, Navigation, NavigationStack, Script, Tab, TabView, Widget, useEffect, useObservable, useState } from "scripting"
import { cachedLoon, loadLoon, LoonData, modeLabel, switchMember, switchMode, testNode } from "./loon"
import { listPlanViews, PlanView, syncDuePlans } from "./plans"
import { getLook, getPrefs, Look, patchLook, patchPrefs, Prefs } from "./settings"
import { CockpitPage } from "./pages/cockpit"
import { PlansPage } from "./pages/plans"
import { RoutesPage } from "./pages/routes"
import { SharedApp, TabKey } from "./pages/shared"
import { StudioPage } from "./pages/studio"

function initialTab(pageParam?: string, groupParam?: string): TabKey {
  if (groupParam) return 1
  const p = (pageParam || "").trim().toLowerCase()
  if (p === "routes" || p === "策略" || p === "线路") return 1
  if (p === "plans" || p === "订阅" || p === "用量") return 2
  if (p === "studio" || p === "connection" || p === "设置" || p === "工坊") return 3
  return 0
}

function App() {
  const dismiss = Navigation.useDismiss()
  const query = Script.queryParameters
  const tab = useObservable<number>(initialTab(query.page, query.group))

  const [prefs, setPrefs] = useState<Prefs>(getPrefs)
  const [look, setLook] = useState<Look>(getLook)
  const [loon, setLoon] = useState<LoonData | null>(cachedLoon)
  const [loonErr, setLoonErr] = useState("")
  const [plans, setPlans] = useState<PlanView[]>(listPlanViews)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState("")

  const notify = (msg: string) => setToast(msg)
  const clearToast = () => setToast("")

  function updatePrefs(patch: Partial<Prefs>) {
    const next = patchPrefs(patch)
    setPrefs(next)
    Widget.reloadAll()
  }

  function updateLook(patch: Partial<Look>) {
    const next = patchLook(patch)
    setLook(next)
    Widget.reloadAll()
  }

  function refreshPlansState() {
    setPlans(listPlanViews())
  }

  async function reload(opts: { group?: string; probe?: boolean; syncPlans?: boolean } = {}) {
    if (busy) return
    setBusy(true)
    try {
      const [loonRes, syncedPlans] = await Promise.all([
        loadLoon({ group: opts.group || query.group || undefined, probe: opts.probe }),
        opts.syncPlans ? syncDuePlans(false).catch(() => listPlanViews()) : Promise.resolve(listPlanViews()),
      ])
      setLoon(loonRes.data)
      setLoonErr(loonRes.error)
      setPlans(syncedPlans)
      if (!loonRes.error) Widget.reloadAll()
    } catch (e) {
      setLoonErr(e instanceof Error ? e.message : "刷新未完成")
    } finally {
      setBusy(false)
    }
  }

  async function switchLoonMode(mode: number) {
    if (busy) return
    if (prefs.confirmSwitch) {
      const ok = await Dialog.confirm({
        title: "切换 Loon 模式",
        message: `确认切换至「${modeLabel(mode)}」？`,
        confirmLabel: "切换",
        cancelLabel: "取消",
      })
      if (!ok) return
    }
    setBusy(true)
    try {
      const next = await switchMode(mode)
      setLoon(next)
      setLoonErr("")
      Widget.reloadAll()
      HapticFeedback.notificationSuccess()
      notify(`已切换至${modeLabel(mode)}`)
    } catch (e) {
      notify(e instanceof Error ? e.message : "模式切换失败")
      await reload()
    } finally {
      setBusy(false)
    }
  }

  async function switchLoonMember(group: string, node: string) {
    if (busy) return
    if (prefs.confirmSwitch) {
      const ok = await Dialog.confirm({
        title: "切换策略节点",
        message: `${group} → ${node}`,
        confirmLabel: "切换",
        cancelLabel: "取消",
      })
      if (!ok) return
    }
    setBusy(true)
    try {
      const next = await switchMember(group, node)
      setLoon(next)
      setLoonErr("")
      Widget.reloadAll()
      HapticFeedback.notificationSuccess()
      notify(`已切换：${node}`)
    } catch (e) {
      notify(e instanceof Error ? e.message : "切换节点失败")
      await reload({ group })
    } finally {
      setBusy(false)
    }
  }

  async function benchmarkNode(node: string) {
    if (busy) return
    setBusy(true)
    try {
      const next = await testNode(node)
      setLoon(next)
      setLoonErr("")
      Widget.reloadAll()
      const res = next.nodes[node]
      HapticFeedback.notificationSuccess()
      notify(res?.ok ? `${node} · ${res.ms} ms` : `${node} · 超时`)
    } catch (e) {
      notify(e instanceof Error ? e.message : "测速失败")
    } finally {
      setBusy(false)
    }
  }

  function jumpTab(target: TabKey) {
    HapticFeedback.selection()
    tab.setValue(target)
  }

  useEffect(() => {
    void reload({ group: query.group || undefined, syncPlans: true })
  }, [])

  const closeButton = <Button title="关闭" systemImage="xmark" action={() => dismiss()} />

  const shared: SharedApp = {
    loon,
    loonErr,
    plans,
    prefs,
    look,
    busy,
    toast,
    notify,
    clearToast,
    reload,
    updatePrefs,
    updateLook,
    refreshPlansState,
    switchLoonMode,
    switchLoonMember,
    benchmarkNode,
    jumpTab,
    closeButton,
  }

  return (
    <TabView selection={tab}>
      <Tab title="总览" systemImage="gauge.with.dots.needle.67percent" value={0}>
        <NavigationStack>
          <CockpitPage app={shared} />
        </NavigationStack>
      </Tab>
      <Tab title="线路" systemImage="point.3.connected.trianglepath.dotted" value={1}>
        <NavigationStack>
          <RoutesPage app={shared} initialGroup={query.group || undefined} />
        </NavigationStack>
      </Tab>
      <Tab title="用量" systemImage="chart.pie.fill" value={2}>
        <NavigationStack>
          <PlansPage app={shared} />
        </NavigationStack>
      </Tab>
      <Tab title="工坊" systemImage="paintpalette.fill" value={3}>
        <NavigationStack>
          <StudioPage app={shared} />
        </NavigationStack>
      </Tab>
    </TabView>
  )
}

async function main() {
  await Navigation.present({
    element: <App />,
    modalPresentationStyle: "fullScreen",
    swipeBackBehavior: "dismiss",
  })
  Script.exit()
}

main()
