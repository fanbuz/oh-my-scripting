import {
  Button,
  Circle,
  ColorPicker,
  HStack,
  Image,
  NavigationLink,
  Path,
  Picker,
  RoundedRectangle,
  Slider,
  Spacer,
  Text,
  Toggle,
  VStack,
  Widget,
  useState,
} from "scripting"
import type { Color } from "scripting"
import { About } from "../about"
import { clearLoonCache, sampleLoon } from "../loon"
import { clearPlanHistory, samplePlans } from "../plans"
import {
  chunk,
  CUSTOM_ACCENT_SWATCHES,
  CUSTOM_BG_SWATCHES,
  exportConfigProfile,
  Family,
  FAMILY_LABELS,
  getApiSecret,
  getWidgetDefaults,
  importConfigProfile,
  Look,
  setWidgetDefault,
  ThemeId,
} from "../settings"
import { gradientFill, resolveTheme, THEME_LIST, THEME_PRESETS } from "../theme"
import {
  ActionRow,
  AppPage,
  BentoGrid,
  CardGroup,
  IconBadge,
  NavRow,
  PickerRow,
  SectionBlock,
  StatusPill,
  SurfaceCard,
  ToggleRow,
} from "../kit"
import { paramForStyle, resolveWidgetStyle, StyleDef, stylesForFamily } from "../widgets/registry"
import { ConnectionPage } from "./connection"
import { SharedApp, WidgetPreviewBox } from "./shared"

const BACKDROP_DIR = () => Path.join(FileManager.appGroupDocumentsDirectory, "loon-panel-plus")
const BACKDROP_FILE = () => Path.join(BACKDROP_DIR(), "backdrop.jpg")

export function StudioPage({ app }: { app: SharedApp }) {
  const { loon, plans, prefs, look } = app
  const theme = resolveTheme(look, false)
  const [stageFamily, setStageFamily] = useState<Family>("systemMedium")
  const [useDemo, setUseDemo] = useState(false)
  const [, setDefaultsTick] = useState(0)

  const defaults = getWidgetDefaults()
  const activeStyle = resolveWidgetStyle(defaults[stageFamily], stageFamily, prefs.style)
  const previewLoon = useDemo ? sampleLoon() : loon
  const previewPlans = useDemo ? samplePlans() : plans
  const themeName = look.theme === "custom" ? (look.bgType === "image" ? "自定义壁纸" : "自定义配色") : THEME_PRESETS[look.theme].name

  async function handleExportProfile() {
    const json = exportConfigProfile()
    await Pasteboard.setString(json)
    HapticFeedback.notificationSuccess()
    app.notify("已复制无密钥配置档到剪贴板")
  }

  async function handleImportProfile() {
    try {
      const text = await Pasteboard.getString()
      if (!text?.trim()) throw new Error("剪贴板为空")
      const ok = await Dialog.confirm({
        title: "恢复偏好与布局",
        message: "将从剪贴板恢复主题、小组件默认样式、常用策略组与刷新设置。不会修改密钥和订阅链接。",
        confirmLabel: "导入",
        cancelLabel: "取消",
      })
      if (!ok) return
      const restored = importConfigProfile(text)
      app.updatePrefs(restored.prefs)
      app.updateLook(restored.look)
      setDefaultsTick((n) => n + 1)
      Widget.reloadAll()
      HapticFeedback.notificationSuccess()
      app.notify("配置偏好已恢复")
    } catch (e) {
      app.notify(e instanceof Error ? e.message : "导入失败")
    }
  }

  async function handleAddWidgetGuide() {
    await Dialog.alert({
      title: "添加到桌面或锁屏",
      message:
        "长按主屏幕 → 添加小组件 → Scripting → 选择「Loon 面板 Plus」。\n\n小组件参数留空将自动使用你在「样式画廊」中为该尺寸设定的默认样式；也可填写参数（如「中·策略矩阵」或 cockpit）在同一尺寸下摆放多个不同功能小组件。",
    })
  }

  const connStatus = loon && !loon.stale ? `已连接 · ${loon.groups.length} 组` : getApiSecret() ? "已填密钥 · 待连接" : "未配置"

  return (
    <AppPage
      title="工坊"
      large
      toolbar={{ cancellationAction: app.closeButton }}
      toast={app.toast}
      onToastDismiss={app.clearToast}
    >
      {/* Live Widget Preview Stage */}
      <SectionBlock
        title={`实时预览 · ${activeStyle.name}`}
        trailing={
          <Button
            title={useDemo ? "演示数据 ✓" : "切换演示"}
            font={12}
            buttonStyle="borderless"
            action={() => {
              HapticFeedback.selection()
              setUseDemo(!useDemo)
            }}
          />
        }
      >
        <VStack spacing={10} frame={{ maxWidth: "infinity" }}>
          <VStack frame={{ maxWidth: "infinity" }} padding={{ vertical: 4 }}>
            <WidgetPreviewBox
              style={activeStyle}
              family={stageFamily}
              loon={previewLoon}
              plans={previewPlans}
              look={look}
              prefs={prefs}
              scale={stageFamily === "systemLarge" ? 0.88 : 1}
            />
          </VStack>
          <Picker
            title="预览尺寸"
            pickerStyle="segmented"
            labelsHidden
            value={stageFamily}
            onChanged={(f: string) => {
              HapticFeedback.selection()
              setStageFamily(f as Family)
            }}
          >
            <Text tag="systemSmall">小号</Text>
            <Text tag="systemMedium">中号</Text>
            <Text tag="systemLarge">大号</Text>
            <Text tag="accessoryRectangular">锁屏</Text>
          </Picker>
        </VStack>
      </SectionBlock>

      {/* Hero Studio Entry Tiles */}
      <BentoGrid columns={2} spacing={10}>
        <NavigationLink
          destination={
            <StyleGalleryPage
              app={app}
              onDefaultChanged={() => setDefaultsTick((n) => n + 1)}
            />
          }
          buttonStyle="plain"
        >
          <SurfaceCard padding={14} minHeight={98}>
            <VStack alignment="leading" spacing={6} frame={{ maxWidth: "infinity", alignment: "leading" }}>
              <HStack>
                <IconBadge icon="square.grid.2x2.fill" color="#0B6BCB" size={32} />
                <Spacer />
                <Image systemName="chevron.right" font={12} foregroundStyle="tertiaryLabel" />
              </HStack>
              <Text font={15} fontWeight="semibold" foregroundStyle="label">
                样式画廊
              </Text>
              <Text font={11.5} foregroundStyle="secondaryLabel" lineLimit={1}>
                18 款桌面与锁屏视图
              </Text>
            </VStack>
          </SurfaceCard>
        </NavigationLink>

        <NavigationLink destination={<ThemeStudioPage app={app} />} buttonStyle="plain">
          <SurfaceCard padding={14} minHeight={98}>
            <VStack alignment="leading" spacing={6} frame={{ maxWidth: "infinity", alignment: "leading" }}>
              <HStack>
                <IconBadge icon="paintpalette.fill" color="#5B46E8" size={32} />
                <Spacer />
                <Image systemName="chevron.right" font={12} foregroundStyle="tertiaryLabel" />
              </HStack>
              <Text font={15} fontWeight="semibold" foregroundStyle="label">
                主题与外观
              </Text>
              <Text font={11.5} foregroundStyle="secondaryLabel" lineLimit={1}>
                {`${themeName} · ${look.surface === "glass" ? "玻璃" : "极简"}`}
              </Text>
            </VStack>
          </SurfaceCard>
        </NavigationLink>
      </BentoGrid>

      {/* Connection & Behavior */}
      <CardGroup title="连接与交互">
        <NavRow
          icon="bolt.horizontal.circle.fill"
          color="#097A70"
          title="本机 MCP 连接与权限"
          subtitle={prefs.monitor ? `端口 ${prefs.port} · 关注 ${prefs.monitor}` : `端口 ${prefs.port}`}
          value={connStatus}
          valueColor={loon && !loon.stale ? theme.ok : "secondaryLabel"}
          destination={<ConnectionPage app={app} />}
        />
        <PickerRow
          icon="clock.arrow.circlepath"
          color="#0B6BCB"
          title="小组件期望刷新间隔"
          subtitle="实际调度节奏由 iOS 系统决定"
          value={prefs.refresh}
          options={[
            [15, "15 分钟"],
            [30, "30 分钟"],
            [60, "60 分钟"],
            [120, "120 分钟"],
          ]}
          onChanged={(refresh) => {
            HapticFeedback.selection()
            app.updatePrefs({ refresh })
          }}
        />
        <ToggleRow
          icon="checkmark.shield.fill"
          color="#5B46E8"
          title="切换模式或节点前确认"
          subtitle="开启后在 App 内切换会弹出二次确认框"
          value={prefs.confirmSwitch}
          onChanged={(confirmSwitch) => {
            HapticFeedback.selection()
            app.updatePrefs({ confirmSwitch })
          }}
        />
        <ActionRow
          icon="plus.square.on.square"
          color="#B85318"
          title="添加桌面小组件说明"
          chevron
          action={() => void handleAddWidgetGuide()}
        />
      </CardGroup>

      {/* Usage Notification Alerts */}
      <CardGroup title="订阅用量提醒" note="在小组件刷新或同步订阅时检查，每项条件达成后仅通知一次，直至状态解除。">
        <ToggleRow
          icon="chart.pie.fill"
          color="#D96B27"
          title="已用达 80% / 90%"
          value={prefs.alerts.usage}
          onChanged={(usage) => app.updatePrefs({ alerts: { ...prefs.alerts, usage } })}
        />
        <ToggleRow
          icon="hourglass"
          color="#C62839"
          title="预计 3 天内耗尽"
          value={prefs.alerts.runout}
          onChanged={(runout) => app.updatePrefs({ alerts: { ...prefs.alerts, runout } })}
        />
        <ToggleRow
          icon="calendar.badge.exclamationmark"
          color="#5B46E8"
          title="距到期不足 3 天"
          value={prefs.alerts.expire}
          onChanged={(expire) => app.updatePrefs({ alerts: { ...prefs.alerts, expire } })}
        />
      </CardGroup>

      {/* Profile Migration & Backup */}
      <CardGroup
        title="配置档备份与迁移"
        note="仅导出主题外观、默认样式、置顶策略组与偏好设置。MCP 密钥与订阅链接绝不会出现在导出内容中。"
      >
        <ActionRow
          icon="square.and.arrow.up"
          color="#0B6BCB"
          title="导出布局与偏好 (JSON)"
          subtitle="复制无密钥配置档到剪贴板"
          action={() => void handleExportProfile()}
        />
        <ActionRow
          icon="square.and.arrow.down"
          color="#097A70"
          title="从剪贴板恢复配置档"
          subtitle="跨设备快速同步你的小组件风格与策略置顶"
          action={() => void handleImportProfile()}
        />
      </CardGroup>

      {/* Cache & About */}
      <CardGroup title="数据与关于">
        <ActionRow
          icon="arrow.counterclockwise"
          color="#69819E"
          title="清除 Loon 状态与测速缓存"
          action={() => {
            clearLoonCache()
            Widget.reloadAll()
            app.notify("已清除本地状态与测速缓存")
          }}
        />
        <ActionRow
          icon="trash"
          color="#C62839"
          title="清除全部订阅趋势历史"
          action={async () => {
            const ok = await Dialog.confirm({
              title: "清除趋势历史？",
              message: "订阅链接与当前用量会保留，仅重置历史图表记录。",
              confirmLabel: "清除",
              cancelLabel: "取消",
            })
            if (!ok) return
            clearPlanHistory()
            app.refreshPlansState()
            Widget.reloadAll()
            app.notify("趋势历史已清除")
          }}
        />
        <NavRow
          icon="doc.text.fill"
          color="#5B46E8"
          title="致谢与开源许可"
          subtitle="Stash Panel 设计致谢 · MIT 许可"
          destination={<About />}
        />
      </CardGroup>
    </AppPage>
  )
}

// ────────────────────────────────────────────────────────────
// Style Gallery & Inspector
// ────────────────────────────────────────────────────────────
function StyleGalleryPage({ app, onDefaultChanged }: { app: SharedApp; onDefaultChanged: () => void }) {
  const [family, setFamily] = useState<Family>("systemMedium")
  const [useDemo, setUseDemo] = useState(false)
  const [, setTick] = useState(0)

  const defaults = getWidgetDefaults()
  const list = stylesForFamily(family)
  const previewLoon = useDemo ? sampleLoon() : app.loon
  const previewPlans = useDemo ? samplePlans() : app.plans
  const twoCol = family === "systemSmall" || family.startsWith("accessory")
  const theme = resolveTheme(app.look, false)

  return (
    <AppPage title="样式画廊" toast={app.toast} onToastDismiss={app.clearToast}>
      <SurfaceCard padding={12}>
        <VStack spacing={10} frame={{ maxWidth: "infinity" }}>
          <HStack>
            <Text font={14} fontWeight="medium">
              目标尺寸
            </Text>
            <Spacer />
            <Picker
              title="目标尺寸"
              labelsHidden
              pickerStyle="menu"
              value={family}
              onChanged={(v: string) => {
                HapticFeedback.selection()
                setFamily(v as Family)
              }}
            >
              {(Object.keys(FAMILY_LABELS) as Family[]).map((f) => (
                <Text key={f} tag={f}>
                  {FAMILY_LABELS[f]}
                </Text>
              ))}
            </Picker>
          </HStack>
          <Toggle
            title="使用演示数据预览"
            value={useDemo}
            onChanged={(v: boolean) => {
              HapticFeedback.selection()
              setUseDemo(v)
            }}
          />
        </VStack>
      </SurfaceCard>

      <SectionBlock
        title={`${FAMILY_LABELS[family]} · ${list.length} 款样式`}
        note="轻点任意预览卡片查看说明、设为该尺寸默认样式或复制专属小组件参数。"
      >
        <VStack spacing={16} frame={{ maxWidth: "infinity" }}>
          {chunk(list, twoCol ? 2 : 1).map((row, rIdx) => (
            <HStack key={rIdx} spacing={12} alignment="top" frame={{ maxWidth: "infinity" }}>
              {row.map((style) => {
                const isDef = defaults[family] === style.id
                return (
                  <NavigationLink
                    key={style.id}
                    destination={
                      <StyleInspectorPage
                        app={app}
                        style={style}
                        family={family}
                        useDemo={useDemo}
                        onSelected={() => {
                          setTick((n) => n + 1)
                          onDefaultChanged()
                        }}
                      />
                    }
                    buttonStyle="plain"
                    frame={{ maxWidth: "infinity" }}
                  >
                    <VStack spacing={7} frame={{ maxWidth: "infinity" }}>
                      <WidgetPreviewBox
                        style={style}
                        family={family}
                        loon={previewLoon}
                        plans={previewPlans}
                        look={app.look}
                        prefs={app.prefs}
                        scale={family === "systemLarge" ? 0.88 : 1}
                      />
                      <HStack spacing={5}>
                        <Text font={13} fontWeight="semibold" foregroundStyle="label">
                          {style.name}
                        </Text>
                        {isDef ? <StatusPill text="默认" fg={theme.accent} bg={theme.accentSoft} font={9.5} /> : null}
                      </HStack>
                    </VStack>
                  </NavigationLink>
                )
              })}
              {twoCol && row.length < 2 ? <VStack frame={{ maxWidth: "infinity" }} /> : null}
            </HStack>
          ))}
        </VStack>
      </SectionBlock>
    </AppPage>
  )
}

function StyleInspectorPage({
  app,
  style,
  family,
  useDemo,
  onSelected,
}: {
  app: SharedApp
  style: StyleDef
  family: Family
  useDemo: boolean
  onSelected: () => void
}) {
  const [demo, setDemo] = useState(useDemo)
  const [isDefault, setIsDefault] = useState(() => getWidgetDefaults()[family] === style.id)
  const param = paramForStyle(style, family)

  async function applyAsDefault() {
    setWidgetDefault(family, style.id)
    setIsDefault(true)
    await Pasteboard.setString(param)
    Widget.reloadAll()
    onSelected()
    HapticFeedback.notificationSuccess()
    app.notify(`已设为${FAMILY_LABELS[family]}默认，参数已复制`)
  }

  async function copyParamOnly() {
    await Pasteboard.setString(param)
    HapticFeedback.notificationSuccess()
    app.notify(`已复制参数：${param}`)
  }

  return (
    <AppPage title={style.name} toast={app.toast} onToastDismiss={app.clearToast}>
      <VStack spacing={12} frame={{ maxWidth: "infinity" }} padding={{ vertical: 4 }}>
        <WidgetPreviewBox
          style={style}
          family={family}
          loon={demo ? sampleLoon() : app.loon}
          plans={demo ? samplePlans() : app.plans}
          look={app.look}
          prefs={app.prefs}
          scale={family === "systemLarge" ? 0.9 : 1}
        />
      </VStack>

      <SurfaceCard padding={15}>
        <VStack alignment="leading" spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <HStack spacing={8}>
            <IconBadge icon={style.icon} color="#0B6BCB" size={30} />
            <VStack alignment="leading" spacing={1}>
              <Text font={16} fontWeight="bold" foregroundStyle="label">
                {`${FAMILY_LABELS[family]} · ${style.name}`}
              </Text>
              <Text font={12} foregroundStyle="secondaryLabel" fontDesign="monospaced">
                {`参数：${param}  或  ${style.id}`}
              </Text>
            </VStack>
          </HStack>

          <Text font={13.5} foregroundStyle="secondaryLabel">
            {style.desc}
          </Text>

          <Toggle title="演示数据预览" value={demo} onChanged={setDemo} />

          <Button
            title={isDefault ? "当前默认样式 · 再次复制参数" : `设为${FAMILY_LABELS[family]}默认并复制参数`}
            systemImage="checkmark.circle.fill"
            buttonStyle="borderedProminent"
            frame={{ maxWidth: "infinity" }}
            action={() => void applyAsDefault()}
          />
          <Button
            title={`仅复制参数「${param}」`}
            systemImage="doc.on.doc"
            buttonStyle="bordered"
            frame={{ maxWidth: "infinity" }}
            action={() => void copyParamOnly()}
          />
        </VStack>
      </SurfaceCard>
    </AppPage>
  )
}

// ────────────────────────────────────────────────────────────
// Theme & Appearance Studio
// ────────────────────────────────────────────────────────────
function ThemeStudioPage({ app }: { app: SharedApp }) {
  const [family, setFamily] = useState<Family>("systemMedium")
  const [useDemo, setUseDemo] = useState(!app.loon)
  const [photoNote, setPhotoNote] = useState("")
  const look = app.look
  const style = resolveWidgetStyle(getWidgetDefaults()[family], family, app.prefs.style)
  const theme = resolveTheme(look, false)

  function setLookPatch(patch: Partial<Look>) {
    HapticFeedback.selection()
    app.updateLook(patch)
  }

  async function pickWallpaper() {
    try {
      const [img] = await Photos.pickPhotos(1)
      if (!img) return
      const ratio = Math.min(1, 1200 / Math.max(img.width, img.height))
      const thumb = img.preparingThumbnail({ width: Math.round(img.width * ratio), height: Math.round(img.height * ratio) }) ?? img
      const jpeg = thumb.toJPEGData(0.84)
      if (!jpeg) throw new Error("图片编码失败")
      await FileManager.createDirectory(BACKDROP_DIR(), true)
      await FileManager.writeAsData(BACKDROP_FILE(), jpeg)
      setLookPatch({ theme: "custom", bgType: "image", image: BACKDROP_FILE() })
      setPhotoNote("已保存到 App Group，桌面小组件可直接渲染")
    } catch {
      setPhotoNote("未能读取相册图片，请检查 Scripting 的相册权限")
    }
  }

  return (
    <AppPage title="主题与外观" toast={app.toast} onToastDismiss={app.clearToast}>
      {/* Live Stage */}
      <VStack spacing={10} frame={{ maxWidth: "infinity" }}>
        <WidgetPreviewBox
          style={style}
          family={family}
          loon={useDemo ? sampleLoon() : app.loon}
          plans={useDemo ? samplePlans() : app.plans}
          look={look}
          prefs={app.prefs}
          scale={family === "systemLarge" ? 0.86 : 1}
        />
        <HStack spacing={8}>
          <Picker
            title="尺寸"
            pickerStyle="segmented"
            labelsHidden
            value={family}
            onChanged={(v: string) => setFamily(v as Family)}
          >
            <Text tag="systemSmall">小号</Text>
            <Text tag="systemMedium">中号</Text>
            <Text tag="systemLarge">大号</Text>
          </Picker>
          <Button
            title={useDemo ? "演示" : "真实"}
            buttonStyle="bordered"
            controlSize="small"
            action={() => setUseDemo(!useDemo)}
          />
        </HStack>
      </VStack>

      {/* Curated Atmospheric Theme Cards */}
      <SectionBlock
        title="精选主题氛围"
        note="所有主题均针对浅色与深色模式单独校对文字对比度；在 iOS 透明/着色小组件模式下自动适配系统通透渲染。"
      >
        <BentoGrid columns={2} spacing={10}>
          {THEME_LIST.map((preset) => {
            const active = look.theme === preset.id
            return (
              <Button
                key={preset.id}
                buttonStyle="plain"
                action={() => setLookPatch({ theme: preset.id as ThemeId })}
              >
                <SurfaceCard
                  padding={12}
                  border={active ? theme.accent : undefined}
                >
                  <HStack spacing={10} contentShape="rect">
                    <RoundedRectangle
                      cornerRadius={10}
                      style="continuous"
                      fill={gradientFill(preset.from, preset.to)}
                      frame={{ width: 34, height: 34 }}
                      overlay={
                        <Circle fill={preset.swatch} frame={{ width: 12, height: 12 }} />
                      }
                    />
                    <VStack alignment="leading" spacing={2}>
                      <HStack spacing={4}>
                        <Text font={14} fontWeight="semibold" foregroundStyle="label">
                          {preset.name}
                        </Text>
                        {active ? <Image systemName="checkmark.circle.fill" font={12} foregroundStyle={theme.accent} /> : null}
                      </HStack>
                      <Text font={10.5} foregroundStyle="secondaryLabel" lineLimit={1}>
                        {preset.tagline}
                      </Text>
                    </VStack>
                  </HStack>
                </SurfaceCard>
              </Button>
            )
          })}
        </BentoGrid>
      </SectionBlock>

      {/* Surface Texture */}
      <SectionBlock title="卡片质感">
        <SurfaceCard padding={12}>
          <Picker
            title="卡片质感"
            pickerStyle="segmented"
            labelsHidden
            value={look.surface}
            onChanged={(v: string) => setLookPatch({ surface: v as "glass" | "minimal" })}
          >
            <Text tag="glass">通透玻璃</Text>
            <Text tag="minimal">极简描边</Text>
          </Picker>
        </SurfaceCard>
      </SectionBlock>

      {/* Custom Color / Photo Studio */}
      <SectionBlock
        title="自定义纯色与壁纸"
        note={photoNote || "切换到「自定义」后可自由挑选背景色、相册壁纸模糊暗化与专属强调色。"}
      >
        <SurfaceCard padding={14}>
          <VStack alignment="leading" spacing={12} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <Toggle
              title="启用自定义背景与强调色"
              value={look.theme === "custom"}
              onChanged={(on: boolean) => setLookPatch({ theme: on ? "custom" : "glacier" })}
            />

            {look.theme === "custom" ? (
              <VStack alignment="leading" spacing={14} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                <Picker
                  title="背景类型"
                  pickerStyle="segmented"
                  labelsHidden
                  value={look.bgType}
                  onChanged={(v: string) => setLookPatch({ bgType: v as "color" | "image" })}
                >
                  <Text tag="color">纯色底板</Text>
                  <Text tag="image">相册壁纸</Text>
                </Picker>

                {look.bgType === "color" ? (
                  <VStack alignment="leading" spacing={10}>
                    <SwatchRow
                      colors={CUSTOM_BG_SWATCHES}
                      value={look.color}
                      onPick={(color) => setLookPatch({ color })}
                    />
                    <ColorPicker
                      title="自选背景色"
                      value={look.color}
                      supportsOpacity={false}
                      onChanged={(color: Color) => setLookPatch({ color })}
                    />
                  </VStack>
                ) : (
                  <VStack alignment="leading" spacing={8}>
                    <Button title="从相册选取背景图" systemImage="photo.on.rectangle" buttonStyle="bordered" action={() => void pickWallpaper()} />
                    <Text font={12} foregroundStyle="secondaryLabel">
                      {`背景模糊：${Math.round(look.blur)}`}
                    </Text>
                    <Slider min={0} max={24} value={look.blur} onChanged={(blur: number) => setLookPatch({ blur })} />
                    <Text font={12} foregroundStyle="secondaryLabel">
                      {`压暗遮罩：${Math.round(look.dim * 100)}%`}
                    </Text>
                    <Slider min={0} max={0.75} value={look.dim} onChanged={(dim: number) => setLookPatch({ dim })} />
                  </VStack>
                )}

                <VStack alignment="leading" spacing={8}>
                  <Text font={12.5} fontWeight="semibold" foregroundStyle="secondaryLabel">
                    强调色
                  </Text>
                  <SwatchRow
                    colors={CUSTOM_ACCENT_SWATCHES}
                    value={look.accent}
                    onPick={(accent) => setLookPatch({ accent })}
                  />
                  <ColorPicker
                    title="自选强调色"
                    value={look.accent}
                    supportsOpacity={false}
                    onChanged={(accent: Color) => setLookPatch({ accent })}
                  />
                </VStack>

                <VStack alignment="leading" spacing={6}>
                  <Text font={12.5} fontWeight="semibold" foregroundStyle="secondaryLabel">
                    文字极性
                  </Text>
                  <Picker
                    title="文字极性"
                    pickerStyle="segmented"
                    labelsHidden
                    value={look.text}
                    onChanged={(v: string) => setLookPatch({ text: v as "auto" | "light" | "dark" })}
                  >
                    <Text tag="auto">自动判断</Text>
                    <Text tag="light">浅色文字</Text>
                    <Text tag="dark">深色文字</Text>
                  </Picker>
                </VStack>
              </VStack>
            ) : null}
          </VStack>
        </SurfaceCard>
      </SectionBlock>
    </AppPage>
  )
}

function SwatchRow({ colors, value, onPick }: { colors: Color[]; value: Color; onPick: (c: Color) => void }) {
  return (
    <HStack spacing={8}>
      {colors.map((c) => {
        const selected = c.toLowerCase() === String(value).toLowerCase()
        return (
          <Button key={c} buttonStyle="plain" action={() => onPick(c)}>
            <Circle
              fill={c}
              frame={{ width: 26, height: 26 }}
              overlay={
                <Circle
                  stroke={{
                    shapeStyle: selected ? "accentColor" : "separator",
                    strokeStyle: { lineWidth: selected ? 2.5 : 1 },
                  }}
                />
              }
            />
          </Button>
        )
      })}
    </HStack>
  )
}
