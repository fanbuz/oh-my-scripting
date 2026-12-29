import {
  Button,
  HStack,
  Image,
  List,
  Navigation,
  NavigationLink,
  NavigationStack,
  Picker,
  RoundedRectangle,
  Section,
  SecureField,
  Spacer,
  Text,
  TextField,
  VStack,
  Widget,
  useState,
} from "scripting"
import {
  addManualPlan,
  addUrlPlan,
  aggregatePlans,
  clearPlanHistory,
  DEFAULT_EVERY,
  expiryLabel,
  importBatchPlans,
  listPlanViews,
  parseSubscriptionInput,
  pinPlanPrimary,
  PlanView,
  refreshSinglePlan,
  removePlan,
  syncDuePlans,
  updatePlanMeta,
} from "../plans"
import { fmtAgo, fmtBytes } from "../settings"
import { resolveTheme, usageTone } from "../theme"
import {
  ActionRow,
  AppPage,
  ArcGauge,
  BentoGrid,
  CardGroup,
  DailyChart,
  InfoRow,
  MeterBar,
  MetricReadout,
  PickerRow,
  QuickActionPill,
  SectionBlock,
  StatBentoTile,
  StatusPill,
  SurfaceCard,
} from "../kit"
import { SharedApp } from "./shared"

export function PlansPage({ app }: { app: SharedApp }) {
  const { plans, look } = app
  const theme = resolveTheme(look, false)
  const overview = aggregatePlans(plans)
  const [showAdd, setShowAdd] = useState(false)
  const [working, setWorking] = useState(false)

  async function refreshAll() {
    if (working) return
    setWorking(true)
    try {
      await syncDuePlans(true)
      app.refreshPlansState()
      Widget.reloadAll()
      HapticFeedback.notificationSuccess()
      app.notify("已同步可刷新的订阅")
    } catch (e) {
      app.notify(e instanceof Error ? e.message : "刷新失败")
    } finally {
      setWorking(false)
    }
  }

  async function confirmClearHistory() {
    const ok = await Dialog.confirm({
      title: "清除用量趋势历史",
      message: "将重置日用量趋势与热力记录，订阅链接与当前余量不受影响。",
      confirmLabel: "清除",
      cancelLabel: "取消",
    })
    if (!ok) return
    clearPlanHistory()
    app.refreshPlansState()
    Widget.reloadAll()
    app.notify("历史记录已清空")
  }

  const toolbar = {
    cancellationAction: app.closeButton,
    primaryAction: (
      <Button
        title="添加"
        systemImage="plus"
        action={() => {
          HapticFeedback.selection()
          setShowAdd(true)
        }}
      />
    ),
  }

  return (
    <AppPage
      title="用量"
      large
      toolbar={toolbar}
      toast={app.toast}
      onToastDismiss={app.clearToast}
      refreshable={refreshAll}
      sheet={{
        isPresented: showAdd,
        onChanged: setShowAdd,
        content: (
          <AddPlanSheet
            onSaved={(msg) => {
              setShowAdd(false)
              app.refreshPlansState()
              Widget.reloadAll()
              HapticFeedback.notificationSuccess()
              app.notify(msg)
            }}
            onClose={() => setShowAdd(false)}
          />
        ),
      }}
    >
      {/* Aggregate KPI Header */}
      {plans.length > 0 ? (
        <BentoGrid columns={2} spacing={10}>
          <StatBentoTile
            icon="chart.pie.fill"
            label="总剩余额度"
            value={overview.totalQuota > 0 ? fmtBytes(overview.totalRemain) : "不限量"}
            sub={overview.totalQuota > 0 ? `总配额 ${fmtBytes(overview.totalQuota)}` : `${plans.length} 个订阅`}
            color="#0B6BCB"
          />
          <StatBentoTile
            icon="flame.fill"
            label="今日合计消耗"
            value={fmtBytes(overview.today)}
            sub={`本月累计 ${fmtBytes(overview.month.total)}`}
            color="#D96B27"
          />
        </BentoGrid>
      ) : null}

      {/* Quick Action Row */}
      <HStack spacing={8}>
        <QuickActionPill
          icon="plus.circle.fill"
          title="添加订阅"
          color="#0B6BCB"
          action={() => {
            HapticFeedback.selection()
            setShowAdd(true)
          }}
        />
        <QuickActionPill
          icon="arrow.clockwise"
          title={working ? "刷新中" : "同步用量"}
          color="#097A70"
          disabled={working || !plans.length}
          action={() => {
            HapticFeedback.selection()
            void refreshAll()
          }}
        />
        <QuickActionPill
          icon="trash"
          title="重置历史"
          color="#B85318"
          disabled={working || !plans.length}
          action={() => void confirmClearHistory()}
        />
      </HStack>

      {/* Subscription Cards */}
      <SectionBlock
        title={`订阅列表 · ${plans.length}`}
        note="HTTPS 订阅地址仅存钥匙串。小组件优先展示首位「主订阅」；默认为手动刷新，可在详情里按需开启定时读取。"
      >
        {!plans.length ? (
          <SurfaceCard padding={22}>
            <VStack spacing={10} frame={{ maxWidth: "infinity" }}>
              <Image systemName="tray.and.arrow.down.fill" font={30} foregroundStyle={theme.accent} />
              <Text font={16} fontWeight="semibold" foregroundStyle="label">
                还没有添加订阅
              </Text>
              <Text font={13} foregroundStyle="secondaryLabel" multilineTextAlignment="center">
                支持自动读取 Subscription-Userinfo、手动录入流量额度，或直接粘贴 Loon / Clash 配置批量导入。
              </Text>
              <Button
                title="添加或批量导入"
                systemImage="plus"
                buttonStyle="borderedProminent"
                action={() => setShowAdd(true)}
              />
            </VStack>
          </SurfaceCard>
        ) : (
          <VStack spacing={10}>
            {plans.map((p, index) => {
              const tone = usageTone(p.ratio, theme)
              const unlimited = p.total <= 0
              return (
                <NavigationLink key={p.id} destination={<PlanDetailPage app={app} planId={p.id} />} buttonStyle="plain">
                  <SurfaceCard padding={14}>
                    <HStack spacing={14} contentShape="rect">
                      <ArcGauge ratio={unlimited ? 0 : p.ratio} size={58} line={7} stroke={tone.paint} track={theme.track}>
                        <Text font={13} fontWeight="bold" fontDesign="rounded" monospacedDigit foregroundStyle="label">
                          {unlimited ? "∞" : `${Math.round(p.ratio * 100)}%`}
                        </Text>
                      </ArcGauge>

                      <VStack alignment="leading" spacing={3} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                        <HStack spacing={6}>
                          <Text font={16} fontWeight="semibold" foregroundStyle="label" lineLimit={1}>
                            {p.name}
                          </Text>
                          {index === 0 ? (
                            <StatusPill text="主订阅" fg={theme.accent} bg={theme.accentSoft} font={9.5} />
                          ) : null}
                          <Spacer minLength={2} />
                          <Image systemName="chevron.right" font={11} foregroundStyle="tertiaryLabel" />
                        </HStack>

                        <MetricReadout
                          value={p.t <= 0 ? "待读取" : unlimited ? `已用 ${fmtBytes(p.used)}` : `剩余 ${fmtBytes(p.remain)}`}
                          size={19}
                          color="label"
                        />

                        <Text font={12} foregroundStyle={p.err ? theme.warn : "secondaryLabel"} lineLimit={1}>
                          {p.err || `${p.forecast.text} · ${expiryLabel(p)}`}
                        </Text>

                        <Text font={11} foregroundStyle="tertiaryLabel" monospacedDigit lineLimit={1}>
                          {p.t > 0
                            ? `${p.stale ? "缓存 · " : ""}更新 ${fmtAgo(p.t)} · 今日 ${fmtBytes(p.today)}${p.every > 0 ? ` · 每 ${p.every}h` : " · 手动"}`
                            : "点开立即读取或手动填入用量"}
                        </Text>
                      </VStack>
                    </HStack>
                  </SurfaceCard>
                </NavigationLink>
              )
            })}
          </VStack>
        )}
      </SectionBlock>
    </AppPage>
  )
}

function PlanDetailPage({ app, planId }: { app: SharedApp; planId: string }) {
  const dismiss = Navigation.useDismiss()
  const theme = resolveTheme(app.look, false)
  const plan: PlanView | undefined = app.plans.find((p) => p.id === planId) ?? listPlanViews().find((p) => p.id === planId)
  const [busy, setBusy] = useState(false)
  const [showEditPlan, setShowEditPlan] = useState(false)

  if (!plan) {
    return (
      <AppPage title="订阅详情">
        <SurfaceCard padding={18}>
          <Text foregroundStyle="secondaryLabel">该订阅已被移除。</Text>
        </SurfaceCard>
      </AppPage>
    )
  }

  const tone = usageTone(plan.ratio, theme)
  const days14 = plan.daily.slice(-14)
  const known = days14.filter((v): v is number => v !== null)
  const avg = plan.forecast.avg || (known.length ? known.reduce((a, b) => a + b, 0) / known.length : 0)

  async function runAction(fn: () => Promise<void>, successMsg?: string) {
    if (busy) return
    setBusy(true)
    try {
      await fn()
      app.refreshPlansState()
      Widget.reloadAll()
      if (successMsg) {
        HapticFeedback.notificationSuccess()
        app.notify(successMsg)
      }
    } catch (e) {
      app.notify(e instanceof Error ? e.message : "操作未完成")
    } finally {
      setBusy(false)
    }
  }

  return (
    <AppPage
      title={plan.name}
      toast={app.toast}
      onToastDismiss={app.clearToast}
      sheet={{
        isPresented: showEditPlan,
        onChanged: setShowEditPlan,
        content: (
          <EditPlanSheet
            plan={plan}
            onSaved={() => {
              setShowEditPlan(false)
              app.refreshPlansState()
              Widget.reloadAll()
              HapticFeedback.notificationSuccess()
              app.notify("订阅设置已更新")
            }}
            onClose={() => setShowEditPlan(false)}
          />
        ),
      }}
    >
      {/* Hero Ring & Metrics Card */}
      <SurfaceCard padding={16}>
        <VStack alignment="leading" spacing={12} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <HStack spacing={16}>
            <ArcGauge ratio={plan.total > 0 ? plan.ratio : 0} size={76} line={9} stroke={tone.paint} track={theme.track}>
              <VStack spacing={0}>
                <MetricReadout value={plan.total > 0 ? `${Math.round(plan.ratio * 100)}%` : "∞"} size={18} color="label" />
                <Text font={10} foregroundStyle="secondaryLabel">
                  已用
                </Text>
              </VStack>
            </ArcGauge>

            <VStack alignment="leading" spacing={4} frame={{ maxWidth: "infinity", alignment: "leading" }}>
              <Text font={12} foregroundStyle="secondaryLabel">
                {plan.total > 0 ? "剩余可用" : "已累计使用"}
              </Text>
              <MetricReadout value={fmtBytes(plan.total > 0 ? plan.remain : plan.used)} size={26} color="label" />
              <Text font={12} foregroundStyle="secondaryLabel" monospacedDigit>
                {plan.total > 0 ? `已用 ${fmtBytes(plan.used)} / ${fmtBytes(plan.total)}` : `↓ ${fmtBytes(plan.down)} · ↑ ${fmtBytes(plan.up)}`}
              </Text>
              <Text font={12} fontWeight="medium" foregroundStyle={plan.forecast.kind === "runout" ? theme.warn : theme.ok}>
                {plan.forecast.text}
              </Text>
            </VStack>
          </HStack>

          {plan.total > 0 ? <MeterBar ratio={plan.ratio} fill={tone.pair} track={theme.trackPair} height={6} /> : null}

          <BentoGrid columns={2} spacing={8}>
            <VStack alignment="leading" spacing={2} padding={10} background={<RoundedRectangle cornerRadius={12} style="continuous" fill="tertiarySystemFill" />}>
              <Text font={11} foregroundStyle="secondaryLabel">
                周期状态
              </Text>
              <Text font={13} fontWeight="semibold" foregroundStyle="label" lineLimit={1}>
                {expiryLabel(plan)}
              </Text>
            </VStack>
            <VStack alignment="leading" spacing={2} padding={10} background={<RoundedRectangle cornerRadius={12} style="continuous" fill="tertiarySystemFill" />}>
              <Text font={11} foregroundStyle="secondaryLabel">
                {plan.budget ? "每日可用预算" : "今日消耗"}
              </Text>
              <Text font={13} fontWeight="semibold" monospacedDigit foregroundStyle="label" lineLimit={1}>
                {plan.budget ? `${fmtBytes(plan.budget.today)} / 天` : fmtBytes(plan.today)}
              </Text>
            </VStack>
          </BentoGrid>

          {known.length > 0 ? (
            <VStack alignment="leading" spacing={6} padding={{ top: 4 }}>
              <HStack>
                <Text font={12} fontWeight="semibold" foregroundStyle="secondaryLabel">
                  近 14 天每日用量
                </Text>
                <Spacer />
                <Text font={11.5} foregroundStyle="secondaryLabel" monospacedDigit>
                  {`今日 ${fmtBytes(plan.today)} · 日均 ${fmtBytes(avg)}`}
                </Text>
              </HStack>
              <DailyChart values={days14} theme={theme} height={66} spacing={4} avg={avg} />
            </VStack>
          ) : null}
        </VStack>
      </SurfaceCard>

      {/* Primary Actions */}
      <HStack spacing={8}>
        {plan.hasUrl ? (
          <Button
            title={busy ? "读取中…" : "立即读取用量"}
            systemImage="arrow.clockwise"
            buttonStyle="borderedProminent"
            disabled={busy}
            frame={{ maxWidth: "infinity" }}
            action={() => void runAction(async () => { await refreshSinglePlan(plan.id) }, "已读取最新用量")}
          />
        ) : null}
        <Button
          title="设为主订阅"
          systemImage="star.fill"
          buttonStyle="bordered"
          disabled={busy}
          frame={{ maxWidth: "infinity" }}
          action={() => void runAction(async () => { pinPlanPrimary(plan.id) }, "已设为桌面主订阅")}
        />
      </HStack>

      {/* Configuration Rows */}
      <CardGroup title="订阅设置" note="订阅链接仅存于钥匙串，界面不回显明文。设为「仅手动」时小组件不会向订阅服务发请求。">
        <ActionRow
          icon="slider.horizontal.3"
          color="#0B6BCB"
          title="编辑名称、链接与周期参数"
          subtitle={`${plan.hasUrl ? "钥匙串已绑定链接" : "手动模式"} · ${plan.resetDay ? `每月 ${plan.resetDay} 号重置` : "无重置日"}${plan.price > 0 ? ` · ¥${plan.price}` : ""}`}
          chevron
          disabled={busy}
          action={() => setShowEditPlan(true)}
        />
        <PickerRow
          icon="clock"
          color="#5B46E8"
          title="自动刷新间隔"
          value={plan.every}
          disabled={busy || !plan.hasUrl}
          options={[
            [0, "仅手动"],
            [6, "每 6 小时"],
            [12, "每 12 小时"],
            [24, "每 24 小时"],
          ]}
          onChanged={(every) => void runAction(async () => { updatePlanMeta(plan.id, { every }) })}
        />
        <PickerRow
          icon="person.crop.circle"
          color="#69819E"
          title="请求 User-Agent"
          value={plan.ua}
          disabled={busy || !plan.hasUrl}
          options={[
            ["Loon", "Loon"],
            ["ClashMeta", "Clash Meta"],
            ["Stash", "Stash"],
          ]}
          onChanged={(ua) => void runAction(async () => { updatePlanMeta(plan.id, { ua }) })}
        />
      </CardGroup>

      <CardGroup>
        <InfoRow icon="arrow.down.arrow.up" color="#69819E" title="下行 / 上行" value={`${fmtBytes(plan.down)} / ${fmtBytes(plan.up)}`} />
        <ActionRow
          icon="trash.fill"
          color="#C62839"
          title="删除此订阅"
          disabled={busy}
          action={() =>
            void runAction(async () => {
              const ok = await Dialog.confirm({
                title: `删除 ${plan.name}？`,
                message: "将同步移除钥匙串中的链接、本地用量与历史记录。",
                confirmLabel: "删除",
                cancelLabel: "取消",
              })
              if (!ok) return
              removePlan(plan.id)
              dismiss()
            })
          }
        />
      </CardGroup>
    </AppPage>
  )
}

function AddPlanSheet({ onSaved, onClose }: { onSaved: (msg: string) => void; onClose: () => void }) {
  const [mode, setMode] = useState<"url" | "manual" | "batch">("url")
  const [name, setName] = useState("")
  const [url, setUrl] = useState("")
  const [every, setEvery] = useState<number>(0)
  const [ua, setUa] = useState("Loon")
  const [resetDay, setResetDay] = useState("")
  const [price, setPrice] = useState("")
  const [usedGb, setUsedGb] = useState("")
  const [totalGb, setTotalGb] = useState("")
  const [expireDate, setExpireDate] = useState("")
  const [batchRaw, setBatchRaw] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [err, setErr] = useState("")

  const parsedBatch = mode === "batch" && batchRaw.trim() ? parseSubscriptionInput(batchRaw) : []

  async function pasteClipboard() {
    const clip = await Pasteboard.getString()
    if (!clip?.trim()) {
      setErr("剪贴板为空")
      return
    }
    setErr("")
    setBatchRaw(clip)
  }

  async function submit() {
    if (submitting) return
    setSubmitting(true)
    setErr("")
    try {
      const rDay = resetDay.trim() ? Math.floor(Number(resetDay.trim())) : 0
      if (resetDay.trim() && (!Number.isFinite(rDay) || rDay < 0 || rDay > 31)) throw new Error("重置日应为 0–31")
      const pr = price.trim() ? Number(price.trim()) : 0
      if (price.trim() && (!Number.isFinite(pr) || pr < 0)) throw new Error("价格必须为非负数字")

      if (mode === "url") {
        await addUrlPlan({ name, url, every, ua, resetDay: rDay, price: pr })
        onSaved(`已添加订阅「${name.trim()}」`)
      } else if (mode === "manual") {
        let expires: number | undefined
        if (expireDate.trim()) {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(expireDate.trim())) throw new Error("到期日格式为 YYYY-MM-DD")
          expires = Date.parse(`${expireDate.trim()}T23:59:59`)
          if (!Number.isFinite(expires)) throw new Error("无效的到期日期")
        }
        addManualPlan({
          name,
          usedGb: Number(usedGb.trim() || "0"),
          totalGb: Number(totalGb.trim() || "0"),
          expires,
          resetDay: rDay,
          price: pr,
        })
        onSaved(`已登记「${name.trim()}」`)
      } else {
        if (!parsedBatch.length) throw new Error("未解析到有效的 HTTPS 订阅链接")
        const res = importBatchPlans(parsedBatch, every)
        onSaved(`已导入 ${res.added.length} 个订阅${res.skipped.length ? `（跳过同名 ${res.skipped.length} 个）` : ""}`)
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "保存失败，请检查输入")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <NavigationStack presentationDetents={["large"]} presentationDragIndicator="visible">
      <List
        navigationTitle="添加订阅"
        navigationBarTitleDisplayMode="inline"
        toolbar={{
          cancellationAction: <Button title="取消" action={onClose} />,
          confirmationAction: (
            <Button
              title={submitting ? "处理中…" : mode === "batch" ? `导入 (${parsedBatch.length})` : "保存"}
              disabled={submitting || (mode === "batch" && !parsedBatch.length)}
              action={() => void submit()}
            />
          ),
        }}
      >
        <Section>
          <Picker
            title="方式"
            pickerStyle="segmented"
            labelsHidden
            value={mode}
            onChanged={(v: string) => {
              setMode(v as "url" | "manual" | "batch")
              setErr("")
            }}
          >
            <Text tag="url">订阅链接</Text>
            <Text tag="manual">手动登记</Text>
            <Text tag="batch">批量导入</Text>
          </Picker>
        </Section>

        {err ? (
          <Section>
            <Text font="footnote" foregroundStyle="systemOrange">
              {err}
            </Text>
          </Section>
        ) : null}

        {mode === "url" ? (
          <>
            <Section header={<Text>订阅来源</Text>} footer={<Text>仅接受 HTTPS 链接，不跟随跳转，地址加密保存于钥匙串。</Text>}>
              <TextField title="名称" prompt="便于辨认的简称" value={name} onChanged={setName} />
              <SecureField title="链接" prompt="https://example.com/sub" value={url} onChanged={setUrl} />
            </Section>
            <Section header={<Text>高级选项（可选）</Text>}>
              <Picker title="自动刷新" pickerStyle="menu" value={every} onChanged={(v: any) => setEvery(Number(v))}>
                <Text tag={0}>仅手动</Text>
                <Text tag={6}>每 6 小时</Text>
                <Text tag={12}>每 12 小时</Text>
                <Text tag={24}>每 24 小时</Text>
              </Picker>
              <Picker title="请求身份" pickerStyle="menu" value={ua} onChanged={setUa}>
                <Text tag="Loon">Loon</Text>
                <Text tag="ClashMeta">Clash Meta</Text>
                <Text tag="Stash">Stash</Text>
              </Picker>
              <TextField title="重置日" prompt="每月几号重置，如 1" value={resetDay} onChanged={setResetDay} />
              <TextField title="每期价格" prompt="可选，如 30" value={price} onChanged={setPrice} />
            </Section>
          </>
        ) : null}

        {mode === "manual" ? (
          <Section header={<Text>手动流量信息</Text>} footer={<Text>总流量填 0 表示不限量。适合不返回 Subscription-Userinfo 的自建或特殊套餐。</Text>}>
            <TextField title="名称" prompt="套餐简称" value={name} onChanged={setName} />
            <TextField title="已用 (GB)" prompt="例如 42.5" value={usedGb} onChanged={setUsedGb} />
            <TextField title="总量 (GB)" prompt="例如 200（0=不限）" value={totalGb} onChanged={setTotalGb} />
            <TextField title="到期日" prompt="YYYY-MM-DD（可留空）" value={expireDate} onChanged={setExpireDate} />
            <TextField title="重置日" prompt="每月几号（可留空）" value={resetDay} onChanged={setResetDay} />
            <TextField title="每期价格" prompt="可选" value={price} onChanged={setPrice} />
          </Section>
        ) : null}

        {mode === "batch" ? (
          <>
            <Section
              header={<Text>粘贴配置片段</Text>}
              footer={<Text>自动识别 Loon [Remote Proxy]、Clash/Stash proxy-providers YAML、名称 = 链接 或逐行 HTTPS 链接。导入时不主动联网请求。</Text>}
            >
              <Button title="从剪贴板读取并解析" systemImage="doc.on.clipboard" action={() => void pasteClipboard()} />
              <TextField title="配置内容" prompt="粘贴配置文本或链接" value={batchRaw} onChanged={setBatchRaw} />
              <Picker title="导入后刷新策略" pickerStyle="menu" value={every} onChanged={(v: any) => setEvery(Number(v))}>
                <Text tag={0}>仅手动刷新（推荐）</Text>
                <Text tag={DEFAULT_EVERY}>每 12 小时自动读取</Text>
                <Text tag={24}>每 24 小时自动读取</Text>
              </Picker>
            </Section>
            {parsedBatch.length > 0 ? (
              <Section header={<Text>{`已识别 ${parsedBatch.length} 项`}</Text>}>
                {parsedBatch.map((item) => (
                  <HStack key={item.name}>
                    <Image systemName="checkmark.circle.fill" foregroundStyle="systemGreen" />
                    <Text>{item.name}</Text>
                    <Spacer />
                    <Text font="caption" foregroundStyle="secondaryLabel">
                      HTTPS
                    </Text>
                  </HStack>
                ))}
              </Section>
            ) : null}
          </>
        ) : null}
      </List>
    </NavigationStack>
  )
}

function EditPlanSheet({ plan, onSaved, onClose }: { plan: PlanView; onSaved: () => void; onClose: () => void }) {
  const G = 1024 ** 3
  const [name, setName] = useState(plan.name)
  const [newUrl, setNewUrl] = useState("")
  const [clearUrl, setClearUrl] = useState(false)
  const [resetDay, setResetDay] = useState(plan.resetDay ? String(plan.resetDay) : "")
  const [price, setPrice] = useState(plan.price ? String(plan.price) : "")
  const [usedGb, setUsedGb] = useState((plan.used / G).toFixed(2))
  const [totalGb, setTotalGb] = useState((plan.total / G).toFixed(0))
  const [expireDate, setExpireDate] = useState(plan.expires ? new Date(plan.expires).toISOString().slice(0, 10) : "")
  const [err, setErr] = useState("")

  function save() {
    setErr("")
    try {
      const cleanName = name.trim()
      if (!cleanName || /https?:\/\//i.test(cleanName)) throw new Error("请填写有效的订阅名称")
      const rDay = resetDay.trim() ? Math.floor(Number(resetDay.trim())) : 0
      if (resetDay.trim() && (!Number.isFinite(rDay) || rDay < 0 || rDay > 31)) throw new Error("重置日应为 0–31 的整数")
      const pr = price.trim() ? Number(price.trim()) : 0
      if (price.trim() && (!Number.isFinite(pr) || pr < 0)) throw new Error("每期费用须为非负数字")

      const u = Number(usedGb.trim())
      const t = Number(totalGb.trim())
      if (!Number.isFinite(u) || u < 0 || !Number.isFinite(t) || t < 0) throw new Error("流量数值无效")
      let expires: number | undefined
      if (expireDate.trim()) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(expireDate.trim())) throw new Error("到期日格式应为 YYYY-MM-DD")
        expires = Date.parse(`${expireDate.trim()}T23:59:59`)
        if (!Number.isFinite(expires)) throw new Error("到期日无效")
      }
      const quotaChanged =
        Math.abs(u * G - plan.used) > 1024 * 1024 ||
        Math.abs(t * G - plan.total) > 1024 * 1024 ||
        expires !== plan.expires

      updatePlanMeta(
        plan.id,
        {
          name: cleanName,
          resetDay: rDay,
          price: pr,
          ...(quotaChanged ? { used: Math.round(u * G), total: Math.round(t * G), expires } : {}),
        },
        clearUrl ? "" : newUrl.trim() ? newUrl.trim() : undefined,
      )
      onSaved()
    } catch (e) {
      setErr(e instanceof Error ? e.message : "保存失败")
    }
  }

  return (
    <NavigationStack presentationDetents={["large"]} presentationDragIndicator="visible">
      <List
        navigationTitle="编辑订阅"
        navigationBarTitleDisplayMode="inline"
        toolbar={{
          cancellationAction: <Button title="取消" action={onClose} />,
          confirmationAction: <Button title="保存" action={save} />,
        }}
      >
        {err ? (
          <Section>
            <Text font="footnote" foregroundStyle="systemOrange">
              {err}
            </Text>
          </Section>
        ) : null}
        <Section header={<Text>基本资料</Text>}>
          <TextField title="显示名称" prompt="订阅简称" value={name} onChanged={setName} />
          <TextField title="重置日" prompt="每月 1–31，留空不重置" value={resetDay} onChanged={setResetDay} />
          <TextField title="每期费用" prompt="可选，单位元" value={price} onChanged={setPrice} />
        </Section>
        <Section header={<Text>HTTPS 订阅链接（钥匙串）</Text>} footer={<Text>留空则保持当前链接不变；仅支持 HTTPS。</Text>}>
          <SecureField
            title="新链接"
            prompt={plan.hasUrl && !clearUrl ? "已保存（输入新地址可覆盖）" : "https://example.com/sub"}
            value={newUrl}
            onChanged={(v: string) => {
              setNewUrl(v)
              if (v) setClearUrl(false)
            }}
          />
          {plan.hasUrl && !clearUrl ? (
            <Button title="解绑当前订阅链接" role="destructive" action={() => setClearUrl(true)} />
          ) : null}
        </Section>
        <Section header={<Text>手动覆盖用量与到期</Text>} footer={<Text>总流量填 0 表示不限量。</Text>}>
          <TextField title="已用 (GB)" prompt="例如 64.5" value={usedGb} onChanged={setUsedGb} />
          <TextField title="总量 (GB)" prompt="0 表示不限量" value={totalGb} onChanged={setTotalGb} />
          <TextField title="到期日" prompt="YYYY-MM-DD，留空清除" value={expireDate} onChanged={setExpireDate} />
        </Section>
      </List>
    </NavigationStack>
  )
}
