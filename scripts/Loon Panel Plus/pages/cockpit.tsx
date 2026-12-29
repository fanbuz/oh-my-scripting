import { Button, HStack, Image, NavigationLink, ProgressView, RoundedRectangle, Spacer, Text, VStack, ZStack } from "scripting"
import { activeGroup, availability, currentNode, measurable, MODE_META, modeLabel } from "../loon"
import { cleanNodeName, fmtAgo, fmtBytes, fmtTime, getWidgetDefaults } from "../settings"
import { gradientFill, heroPaletteForMode, latencyTone, resolveTheme } from "../theme"
import {
  AppPage,
  BentoGrid,
  MeterBar,
  MetricReadout,
  QuickActionPill,
  SectionBlock,
  SparkBars,
  StatBentoTile,
  StatusDot,
  StatusPill,
  SurfaceCard,
} from "../kit"
import { resolveWidgetStyle } from "../widgets/registry"
import { ConnectionPage } from "./connection"
import { SharedApp, WidgetPreviewBox } from "./shared"

export function CockpitPage({ app }: { app: SharedApp }) {
  const { loon, loonErr, plans, prefs, look, busy } = app
  const theme = resolveTheme(look, false)
  const hero = heroPaletteForMode(loon?.mode ?? -1, Boolean(!loon || loon.stale), theme)

  const active = loon ? activeGroup(loon, prefs) : undefined
  const node = loon ? currentNode(loon, prefs) : "尚未连接"
  const res = loon ? loon.nodes[node] : undefined
  const avail = availability(res)
  const tone = latencyTone(res?.ms, res?.ok, theme)
  const canTest = Boolean(loon && !loon.stale && loon.canTest && measurable(node))

  const defaultMedium = resolveWidgetStyle(getWidgetDefaults().systemMedium, "systemMedium", prefs.style)

  const toolbar = {
    cancellationAction: app.closeButton,
    primaryAction: (
      <Button
        title="刷新"
        systemImage="arrow.clockwise"
        disabled={busy}
        action={() => {
          HapticFeedback.selection()
          void app.reload({ probe: false })
        }}
      />
    ),
  }

  return (
    <AppPage
      title="Loon 面板"
      large
      toolbar={toolbar}
      toast={app.toast}
      onToastDismiss={app.clearToast}
      refreshable={() => app.reload({ probe: false })}
    >
      {/* Atmospheric Hero Status Card */}
      <ZStack
        alignment="bottomTrailing"
        frame={{ maxWidth: "infinity" }}
        background={<RoundedRectangle cornerRadius={24} style="continuous" fill={gradientFill(hero.from, hero.to)} />}
        overlay={<RoundedRectangle cornerRadius={24} style="continuous" stroke={{ shapeStyle: theme.border, strokeStyle: { lineWidth: 0.6 } }} />}
        clipped
      >
        <Image
          systemName={hero.watermark}
          resizable
          scaleToFit
          frame={{ width: 108, height: 108 }}
          foregroundStyle={hero.ink}
          opacity={0.12}
          offset={{ x: 14, y: 18 }}
          accessibilityHidden
        />
        <VStack alignment="leading" spacing={10} padding={18} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <HStack spacing={8}>
            <StatusPill
              text={!loon ? "未连接 MCP" : loon.stale ? "离线缓存" : `${modeLabel(loon.mode)}${loon.version ? ` · ${loon.version}` : ""}`}
              icon={!loon ? "bolt.slash" : loon.stale ? "clock.arrow.circlepath" : "dot.radiowaves.left.and.right"}
              fg={hero.badgeFg}
              bg={hero.badgeBg}
              font={11}
            />
            <Spacer />
            {busy ? (
              <ProgressView />
            ) : loon ? (
              <Text font={11.5} foregroundStyle={hero.muted} monospacedDigit>
                {fmtTime(loon.t, Boolean(loon.stale))}
              </Text>
            ) : null}
          </HStack>

          <VStack alignment="leading" spacing={2}>
            <Text font={12} fontWeight="medium" foregroundStyle={hero.muted}>
              {active ? `${active.name} · 当前生效出口` : loon?.mode === 0 ? "所有流量直连" : "本机回环 MCP 面板"}
            </Text>
            <Text font={26} fontWeight="bold" foregroundStyle={hero.ink} lineLimit={1} minScaleFactor={0.62}>
              {cleanNodeName(node)}
            </Text>
          </VStack>

          {loon ? (
            <HStack alignment="bottom" spacing={12}>
              <VStack alignment="leading" spacing={1}>
                <HStack alignment="lastTextBaseline" spacing={3}>
                  <MetricReadout value={res ? (res.ok ? res.ms : "超时") : "未测"} size={24} color={res ? tone.paint : hero.ink} />
                  {res?.ok ? (
                    <Text font={12} foregroundStyle={hero.muted}>
                      ms
                    </Text>
                  ) : null}
                </HStack>
                <Text font={11} foregroundStyle={hero.muted}>
                  {res ? `${avail !== null ? `可用 ${Math.round(avail * 100)}% · ` : ""}${fmtAgo(res.t)}` : "点击下方可手动测速"}
                </Text>
              </VStack>
              <Spacer />
              {res?.h?.length ? <SparkBars points={res.h} theme={theme} width={116} height={28} count={14} /> : null}
            </HStack>
          ) : (
            <VStack alignment="leading" spacing={10}>
              <Text font={13} foregroundStyle={hero.muted}>
                开启 Loon 本机 MCP 并填写密钥后，即可实时查看线路、切换策略组与桌面小组件。
              </Text>
              <NavigationLink destination={<ConnectionPage app={app} />} buttonStyle="borderedProminent">
                <HStack spacing={6}>
                  <Image systemName="key.horizontal.fill" />
                  <Text fontWeight="semibold">立即配置本机 MCP</Text>
                </HStack>
              </NavigationLink>
            </VStack>
          )}
        </VStack>
      </ZStack>

      {/* Diagnostic Alert Banner (if error or warnings) */}
      {loonErr || (loon && loon.warnings.length > 0) ? (
        <NavigationLink destination={<ConnectionPage app={app} />} buttonStyle="plain">
          <SurfaceCard padding={12}>
            <HStack spacing={10}>
              <Image systemName="exclamationmark.triangle.fill" font={16} foregroundStyle={theme.warn} />
              <VStack alignment="leading" spacing={2}>
                <Text font={13} fontWeight="semibold" foregroundStyle="label">
                  {loonErr || "部分能力未开放"}
                </Text>
                <Text font={11.5} foregroundStyle="secondaryLabel" lineLimit={2}>
                  {loon?.warnings.join(" · ") || "轻点前往本机 MCP 连接与权限诊断"}
                </Text>
              </VStack>
              <Spacer />
              <Image systemName="chevron.right" font={12} foregroundStyle="tertiaryLabel" />
            </HStack>
          </SurfaceCard>
        </NavigationLink>
      ) : null}

      {/* Interactive Mode Switcher Deck */}
      {loon ? (
        <SectionBlock
          title="运行模式"
          trailing={
            <Text font={11.5} foregroundStyle="secondaryLabel">
              {loon.canMode ? (prefs.confirmSwitch ? "切换前确认" : "轻点即切") : "只读模式"}
            </Text>
          }
        >
          <HStack spacing={8}>
            {MODE_META.map((m) => {
              const activeMode = loon.mode === m.id
              const disabled = busy || Boolean(loon.stale) || !loon.canMode || activeMode
              return (
                <Button
                  key={m.id}
                  buttonStyle="plain"
                  disabled={disabled}
                  frame={{ maxWidth: "infinity" }}
                  action={() => {
                    HapticFeedback.selection()
                    void app.switchLoonMode(m.id)
                  }}
                >
                  <VStack
                    spacing={5}
                    padding={{ vertical: 11, horizontal: 6 }}
                    frame={{ maxWidth: "infinity" }}
                    background={
                      <RoundedRectangle
                        cornerRadius={16}
                        style="continuous"
                        fill={activeMode ? theme.accent : "secondarySystemGroupedBackground"}
                      />
                    }
                    opacity={!activeMode && !loon.canMode ? 0.55 : 1}
                  >
                    <Image systemName={m.icon} font={15} fontWeight="semibold" foregroundStyle={activeMode ? "#FFFFFF" : theme.accent} />
                    <Text font={12.5} fontWeight="semibold" foregroundStyle={activeMode ? "#FFFFFF" : "label"} lineLimit={1}>
                      {m.name}
                    </Text>
                  </VStack>
                </Button>
              )
            })}
          </HStack>
        </SectionBlock>
      ) : null}

      {/* Quick Actions */}
      <HStack spacing={8}>
        <QuickActionPill
          icon="speedometer"
          title="测速节点"
          color="#0B6BCB"
          disabled={busy || !canTest}
          action={() => {
            HapticFeedback.selection()
            void app.benchmarkNode(node)
          }}
        />
        <QuickActionPill
          icon="point.3.connected.trianglepath.dotted"
          title="管理线路"
          color="#097A70"
          action={() => app.jumpTab(1)}
        />
        <QuickActionPill
          icon="paintpalette.fill"
          title="小组件工坊"
          color="#5B46E8"
          action={() => app.jumpTab(3)}
        />
        <QuickActionPill
          icon="arrow.clockwise"
          title="刷新状态"
          color="#B85318"
          disabled={busy}
          action={() => {
            HapticFeedback.selection()
            void app.reload({ probe: false })
          }}
        />
      </HStack>

      {/* Live Telemetry Bento */}
      {loon ? (
        <SectionBlock title="实时引擎遥测">
          <BentoGrid columns={2} spacing={10}>
            <StatBentoTile icon="arrow.down.circle.fill" label="累计下行" value={fmtBytes(loon.download)} sub="Loon 保留记录统计" color="#1A7F37" />
            <StatBentoTile icon="arrow.up.circle.fill" label="累计上行" value={fmtBytes(loon.upload)} sub="重启或清理后重置" color="#D96B27" />
            <SurfaceCard padding={13} minHeight={86}>
              <VStack alignment="leading" spacing={4} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                <HStack spacing={6}>
                  <Image systemName="memorychip" font={11} fontWeight="semibold" foregroundStyle="#0B6BCB" />
                  <Text font={12} foregroundStyle="secondaryLabel">
                    {loon.memoryRatio !== undefined ? `内存占用 · ${Math.round(loon.memoryRatio * 100)}%` : "内存占用"}
                  </Text>
                </HStack>
                <MetricReadout value={fmtBytes(loon.usedMemory)} size={20} color="label" />
                {loon.memoryRatio !== undefined ? (
                  <MeterBar
                    ratio={loon.memoryRatio}
                    fill={loon.memoryRatio > 0.85 ? theme.badHex : loon.memoryRatio > 0.65 ? theme.warnHex : theme.accentHex}
                    track={theme.trackPair}
                    height={5}
                  />
                ) : (
                  <Text font={11} foregroundStyle="secondaryLabel">
                    引擎实时驻留内存
                  </Text>
                )}
              </VStack>
            </SurfaceCard>
            <StatBentoTile
              icon="link"
              label="活跃连接"
              value={loon.activeConns !== undefined ? String(loon.activeConns) : "—"}
              sub={loon.domainCount !== undefined ? `已记录 ${loon.domainCount} 个域名` : `${loon.groups.length} 个策略组`}
              color="#5B46E8"
            />
          </BentoGrid>

          {prefs.monitor ? (
            <SurfaceCard padding={13}>
              <HStack spacing={10}>
                <StatusDot color={theme.accent} size={8} />
                <VStack alignment="leading" spacing={1}>
                  <Text font={13} fontWeight="semibold" foregroundStyle="label">
                    {`关注策略 · ${prefs.monitor}`}
                  </Text>
                  <Text font={11.5} foregroundStyle="secondaryLabel">
                    {loon.policy?.active !== undefined ? `当前活跃连接 ${loon.policy.active}` : "按策略名过滤的请求累计流量"}
                  </Text>
                </VStack>
                <Spacer />
                <MetricReadout value={fmtBytes(loon.policy?.bytes)} size={18} color={theme.accent} />
              </HStack>
            </SurfaceCard>
          ) : null}
        </SectionBlock>
      ) : null}

      {/* Live Widget Preview Card */}
      <SectionBlock
        title={`桌面小组件预览 · ${defaultMedium.name}`}
        trailing={
          <Button title="更换样式 ›" font={12.5} buttonStyle="borderless" action={() => app.jumpTab(3)} />
        }
        note="预览与桌面完全同源渲染。前往「工坊」可自由切换 18 款桌面/锁屏样式与 6 套主题配色。"
      >
        <VStack frame={{ maxWidth: "infinity" }} padding={{ vertical: 4 }}>
          <WidgetPreviewBox style={defaultMedium} family="systemMedium" loon={loon} plans={plans} look={look} prefs={prefs} />
        </VStack>
      </SectionBlock>
    </AppPage>
  )
}
