import { Button, Capsule, HStack, Image, NavigationLink, Picker, Spacer, Text, TextField, VStack, useEffect, useState } from "scripting"
import { availability, Group, measurable } from "../loon"
import { cleanNodeName, fmtAgo } from "../settings"
import { latencyTone, resolveTheme, withAlpha } from "../theme"
import { AppPage, CardGroup, InfoRow, SectionBlock, SparkBars, StatusDot, StatusPill, SurfaceCard, ToggleRow, UptimeStrip } from "../kit"
import { SharedApp } from "./shared"

type FilterKind = "all" | "manual" | "auto" | "pinned"

export function RoutesPage({ app, initialGroup }: { app: SharedApp; initialGroup?: string }) {
  const { loon, prefs, busy } = app
  const theme = resolveTheme(app.look, false)
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<FilterKind>("all")

  const groups = loon?.groups ?? []
  const groupNames = Array.from(new Set([prefs.main, ...groups.map((g) => g.name)].filter(Boolean)))
  const pinnedGroups = prefs.groups.flatMap((name) => groups.filter((g) => g.name === name))

  const term = query.trim().toLowerCase()
  const filtered = groups.filter((g) => {
    if (filter === "manual" && !g.selectable) return false
    if (filter === "auto" && g.selectable) return false
    if (filter === "pinned" && !prefs.groups.includes(g.name)) return false
    if (!term) return true
    return g.name.toLowerCase().includes(term) || g.leaf.toLowerCase().includes(term) || g.now.toLowerCase().includes(term)
  })

  function togglePin(name: string) {
    HapticFeedback.selection()
    const exists = prefs.groups.includes(name)
    app.updatePrefs({
      groups: exists ? prefs.groups.filter((x) => x !== name) : [...prefs.groups, name],
    })
  }

  function movePin(name: string, delta: -1 | 1) {
    const idx = prefs.groups.indexOf(name)
    if (idx < 0) return
    const target = idx + delta
    if (target < 0 || target >= prefs.groups.length) return
    const next = [...prefs.groups]
    ;[next[idx], next[target]] = [next[target], next[idx]]
    HapticFeedback.selection()
    app.updatePrefs({ groups: next })
  }

  const deepTarget = initialGroup ? groups.find((g) => g.name === initialGroup) : undefined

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
      title="线路"
      large
      toolbar={toolbar}
      toast={app.toast}
      onToastDismiss={app.clearToast}
      refreshable={() => app.reload({ probe: false })}
    >
      {/* Search Bar */}
      <SurfaceCard padding={{ horizontal: 12, vertical: 9 }} radius={14}>
        <HStack spacing={8}>
          <Image systemName="magnifyingglass" font={14} foregroundStyle="secondaryLabel" />
          <TextField title="搜索" prompt="搜索策略组或当前节点…" value={query} onChanged={setQuery} />
          {query ? (
            <Button buttonStyle="plain" action={() => setQuery("")}>
              <Image systemName="xmark.circle.fill" font={15} foregroundStyle="tertiaryLabel" />
            </Button>
          ) : null}
        </HStack>
      </SurfaceCard>

      {/* Deep-linked group shortcut when opened from a widget */}
      {deepTarget ? (
        <NavigationLink destination={<RouteDetailPage app={app} groupName={deepTarget.name} />} buttonStyle="plain">
          <SurfaceCard padding={13} fill={theme.accentSoft} border={theme.border}>
            <HStack spacing={10}>
              <Image systemName="arrow.turn.down.right" font={14} foregroundStyle={theme.accent} />
              <VStack alignment="leading" spacing={2}>
                <Text font={13.5} fontWeight="semibold" foregroundStyle={theme.accent}>
                  {`打开策略组：${deepTarget.name}`}
                </Text>
                <Text font={11.5} foregroundStyle="secondaryLabel">
                  {`当前节点：${cleanNodeName(deepTarget.leaf)}`}
                </Text>
              </VStack>
              <Spacer />
              <Image systemName="chevron.right" font={12} foregroundStyle={theme.accent} />
            </HStack>
          </SurfaceCard>
        </NavigationLink>
      ) : null}

      {/* Primary Group Selection */}
      <SectionBlock title="主策略设定" note="小组件的主节点展示、脉搏延迟和快捷测速均跟随主策略组。">
        <SurfaceCard padding={{ horizontal: 14, vertical: 10 }}>
          <HStack spacing={10}>
            <Image systemName="pin.fill" font={14} foregroundStyle={theme.accent} />
            <Text font={14.5} fontWeight="medium" foregroundStyle="label">
              主策略组
            </Text>
            <Spacer />
            <Picker
              title="主策略组"
              labelsHidden
              pickerStyle="menu"
              value={prefs.main}
              onChanged={(main: string) => {
                HapticFeedback.selection()
                app.updatePrefs({ main })
                void app.reload({ group: main || undefined })
              }}
            >
              <Text tag="">自动识别</Text>
              {groupNames.map((name) => (
                <Text key={name} tag={name}>
                  {name}
                </Text>
              ))}
            </Picker>
          </HStack>
        </SurfaceCard>
      </SectionBlock>

      {/* Pinned Favorites Spotlight (with reordering!) */}
      {!term && pinnedGroups.length > 0 ? (
        <SectionBlock
          title={`常用置顶 · ${pinnedGroups.length}`}
          trailing={
            <Button
              title="清空"
              font={12}
              role="destructive"
              buttonStyle="borderless"
              action={() => {
                HapticFeedback.selection()
                app.updatePrefs({ groups: [] })
              }}
            />
          }
          note="置顶顺序即桌面「策略矩阵 / 快速切组 / 全景中枢」小组件的卡片排列顺序。"
        >
          <VStack spacing={8}>
            {pinnedGroups.map((g, idx) => {
              const r = loon?.nodes[g.leaf]
              const tone = latencyTone(r?.ms, r?.ok, theme)
              return (
                <SurfaceCard key={g.name} padding={13}>
                  <VStack alignment="leading" spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                    <NavigationLink destination={<RouteDetailPage app={app} groupName={g.name} />} buttonStyle="plain">
                      <HStack spacing={10} contentShape="rect">
                        <VStack alignment="leading" spacing={2}>
                          <HStack spacing={6}>
                            <Image systemName="star.fill" font={11} foregroundStyle="#FF9F0A" />
                            <Text font={15} fontWeight="semibold" foregroundStyle="label" lineLimit={1}>
                              {g.name}
                            </Text>
                            <StatusPill
                              text={g.selectable ? "手动" : g.type || "自动"}
                              fg={g.selectable ? theme.accent : "secondaryLabel"}
                              bg={g.selectable ? theme.accentSoft : "tertiarySystemFill"}
                              font={9.5}
                            />
                          </HStack>
                          <Text font={12.5} foregroundStyle="secondaryLabel" lineLimit={1}>
                            {cleanNodeName(g.leaf)}
                          </Text>
                        </VStack>
                        <Spacer />
                        <VStack alignment="trailing" spacing={2}>
                          <Text font={14} fontWeight="bold" fontDesign="rounded" monospacedDigit foregroundStyle={r ? tone.paint : "secondaryLabel"}>
                            {r ? (r.ok ? `${r.ms} ms` : "超时") : "未测"}
                          </Text>
                          <Image systemName="chevron.right" font={11} foregroundStyle="tertiaryLabel" />
                        </VStack>
                      </HStack>
                    </NavigationLink>

                    {r?.h?.length ? <UptimeStrip points={r.h} theme={theme} height={4} count={14} /> : null}

                    <HStack spacing={8}>
                      <Button
                        buttonStyle="bordered"
                        controlSize="small"
                        disabled={idx === 0}
                        action={() => movePin(g.name, -1)}
                      >
                        <Image systemName="arrow.up" font={11} />
                      </Button>
                      <Button
                        buttonStyle="bordered"
                        controlSize="small"
                        disabled={idx === pinnedGroups.length - 1}
                        action={() => movePin(g.name, 1)}
                      >
                        <Image systemName="arrow.down" font={11} />
                      </Button>
                      <Spacer />
                      {loon?.canTest && measurable(g.leaf) ? (
                        <Button
                          title="测速"
                          systemImage="speedometer"
                          buttonStyle="bordered"
                          controlSize="small"
                          disabled={busy}
                          action={() => {
                            HapticFeedback.selection()
                            void app.benchmarkNode(g.leaf)
                          }}
                        />
                      ) : null}
                      <Button title="取消置顶" buttonStyle="borderless" controlSize="small" action={() => togglePin(g.name)} />
                    </HStack>
                  </VStack>
                </SurfaceCard>
              )
            })}
          </VStack>
        </SectionBlock>
      ) : null}

      {/* Filter Pills */}
      <HStack spacing={6}>
        {(
          [
            ["all", `全部 (${groups.length})`],
            ["manual", "手动组"],
            ["auto", "自动组"],
            ["pinned", `已置顶 (${prefs.groups.length})`],
          ] as [FilterKind, string][]
        ).map(([key, label]) => {
          const on = filter === key
          return (
            <Button
              key={key}
              buttonStyle="plain"
              action={() => {
                HapticFeedback.selection()
                setFilter(key)
              }}
            >
              <Text
                font={12}
                fontWeight="semibold"
                foregroundStyle={on ? "#FFFFFF" : "secondaryLabel"}
                padding={{ horizontal: 11, vertical: 6 }}
                background={<Capsule fill={on ? theme.accent : "secondarySystemGroupedBackground"} />}
                lineLimit={1}
              >
                {label}
              </Text>
            </Button>
          )
        })}
      </HStack>

      {/* All Policy Groups List */}
      <SectionBlock title={`策略组目录 · ${filtered.length}`}>
        {!filtered.length ? (
          <SurfaceCard padding={18}>
            <VStack spacing={6} frame={{ maxWidth: "infinity" }}>
              <Image systemName="point.3.connected.trianglepath.dotted" font={24} foregroundStyle="tertiaryLabel" />
              <Text font={13} foregroundStyle="secondaryLabel" multilineTextAlignment="center">
                {!loon ? "尚未连接 Loon MCP，请先在总览或工坊中完成配置" : "没有匹配的策略组"}
              </Text>
            </VStack>
          </SurfaceCard>
        ) : (
          <VStack spacing={8}>
            {filtered.map((g) => {
              const pinned = prefs.groups.includes(g.name)
              const r = loon?.nodes[g.leaf]
              const tone = latencyTone(r?.ms, r?.ok, theme)
              return (
                <NavigationLink key={g.name} destination={<RouteDetailPage app={app} groupName={g.name} />} buttonStyle="plain">
                  <SurfaceCard padding={{ horizontal: 14, vertical: 12 }}>
                    <HStack spacing={10} contentShape="rect">
                      <StatusDot color={g.selectable ? theme.accent : "tertiaryLabel"} size={7} />
                      <VStack alignment="leading" spacing={2}>
                        <HStack spacing={5}>
                          {pinned ? <Image systemName="star.fill" font={10} foregroundStyle="#FF9F0A" /> : null}
                          <Text font={15} fontWeight="medium" foregroundStyle="label" lineLimit={1}>
                            {g.name}
                          </Text>
                        </HStack>
                        <Text font={12} foregroundStyle="secondaryLabel" lineLimit={1}>
                          {cleanNodeName(g.leaf)}
                        </Text>
                      </VStack>
                      <Spacer minLength={6} />
                      <VStack alignment="trailing" spacing={2}>
                        <Text font={13} fontWeight="semibold" fontDesign="rounded" monospacedDigit foregroundStyle={r ? tone.paint : "tertiaryLabel"}>
                          {r ? (r.ok ? `${r.ms}ms` : "超时") : g.type || "—"}
                        </Text>
                        {g.subs.length ? (
                          <Text font={10.5} foregroundStyle="tertiaryLabel">
                            {`${g.subs.length} 项`}
                          </Text>
                        ) : null}
                      </VStack>
                      <Image systemName="chevron.right" font={12} foregroundStyle="tertiaryLabel" />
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

export function RouteDetailPage({ app, groupName }: { app: SharedApp; groupName: string }) {
  const { loon, prefs, busy } = app
  const theme = resolveTheme(app.look, false)
  const [query, setQuery] = useState("")

  const g: Group | undefined = loon?.groups.find((x) => x.name === groupName)
  const pinned = prefs.groups.includes(groupName)
  const isMain = prefs.main === groupName
  const isMonitored = prefs.monitor === groupName

  useEffect(() => {
    if (g && !g.subs.length && !busy) {
      void app.reload({ group: groupName })
    }
  }, [groupName])

  const term = query.trim().toLowerCase()
  const members = (g?.subs ?? []).filter((m) => !term || m.toLowerCase().includes(term))
  const currentRes = g && loon ? loon.nodes[g.leaf] : undefined

  return (
    <AppPage
      title={groupName}
      toast={app.toast}
      onToastDismiss={app.clearToast}
      refreshable={() => app.reload({ group: groupName })}
    >
      {/* Active Status Summary */}
      <SurfaceCard padding={16}>
        <VStack alignment="leading" spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <HStack spacing={6}>
            <StatusPill
              text={g?.selectable ? "手动策略组" : g?.type || "自动策略组"}
              icon={g?.selectable ? "hand.tap.fill" : "arrow.triangle.2.circlepath"}
              fg={g?.selectable ? theme.accent : "secondaryLabel"}
              bg={g?.selectable ? theme.accentSoft : "tertiarySystemFill"}
              font={11}
            />
            <Spacer />
            {currentRes ? (
              <Text font={14} fontWeight="bold" fontDesign="rounded" monospacedDigit foregroundStyle={latencyTone(currentRes.ms, currentRes.ok, theme).paint}>
                {currentRes.ok ? `${currentRes.ms} ms` : "超时"}
              </Text>
            ) : null}
          </HStack>

          <Text font={21} fontWeight="bold" foregroundStyle="label" lineLimit={2}>
            {g?.now || "未选择"}
          </Text>
          {g && g.now !== g.leaf ? (
            <Text font={12.5} foregroundStyle="secondaryLabel">
              {`最终出口节点：${g.leaf}`}
            </Text>
          ) : null}

          {currentRes?.h?.length ? (
            <VStack alignment="leading" spacing={4} padding={{ top: 4 }}>
              <SparkBars points={currentRes.h} theme={theme} height={32} count={18} />
              <Text font={11} foregroundStyle="secondaryLabel">
                {`最近 ${currentRes.h.length} 次 · 可用 ${Math.round((availability(currentRes) ?? 0) * 100)}% · 更新 ${fmtAgo(currentRes.t)}`}
              </Text>
            </VStack>
          ) : null}

          {loon?.canTest && g && measurable(g.leaf) && !g.gone ? (
            <Button
              title="测速当前出口节点"
              systemImage="speedometer"
              buttonStyle="bordered"
              disabled={busy}
              action={() => {
                HapticFeedback.selection()
                void app.benchmarkNode(g.leaf)
              }}
            />
          ) : null}
        </VStack>
      </SurfaceCard>

      {/* Policy Group Preferences */}
      <CardGroup title="偏好设置">
        <ToggleRow
          icon="star.fill"
          color="#FF9F0A"
          title="置顶到常用策略"
          subtitle="优先展示在桌面小组件与线路页顶部"
          value={pinned}
          onChanged={(on) => {
            HapticFeedback.selection()
            app.updatePrefs({
              groups: on ? [...prefs.groups, groupName] : prefs.groups.filter((x) => x !== groupName),
            })
          }}
        />
        <ToggleRow
          icon="pin.fill"
          color="#0B6BCB"
          title="设为主策略组"
          subtitle="作为总览英雄卡片与小组件的主线路"
          value={isMain}
          onChanged={(on) => {
            HapticFeedback.selection()
            app.updatePrefs({ main: on ? groupName : "" })
          }}
        />
        <ToggleRow
          icon="scope"
          color="#097A70"
          title="追踪此策略流量"
          subtitle="在驾驶舱与总览中单独展示累计字节"
          value={isMonitored}
          onChanged={(on) => {
            HapticFeedback.selection()
            app.updatePrefs({ monitor: on ? groupName : "" })
            void app.reload({ group: groupName })
          }}
        />
      </CardGroup>

      {/* Member Search (shown when >= 6 members) */}
      {(g?.subs.length ?? 0) >= 6 ? (
        <SurfaceCard padding={{ horizontal: 12, vertical: 9 }} radius={14}>
          <HStack spacing={8}>
            <Image systemName="magnifyingglass" font={14} foregroundStyle="secondaryLabel" />
            <TextField title="筛选成员" prompt={`在 ${g!.subs.length} 个成员中搜索…`} value={query} onChanged={setQuery} />
            {query ? (
              <Button buttonStyle="plain" action={() => setQuery("")}>
                <Image systemName="xmark.circle.fill" font={15} foregroundStyle="tertiaryLabel" />
              </Button>
            ) : null}
          </HStack>
        </SurfaceCard>
      ) : null}

      {/* Member Selection List */}
      <SectionBlock
        title={`成员列表 · ${members.length}`}
        note={
          !g?.subs.length
            ? "未读取到成员列表，下拉可重试刷新。"
            : !g.selectable
              ? "此组为自动策略，仅支持查看成员与单独测速。"
              : !loon?.canSelect
                ? "Loon 未授权写入策略，当前仅支持只读查看与测速。"
                : "轻点成员名称可切换；右侧按钮仅对单节点测速，不会更改策略。"
        }
      >
        {!members.length ? (
          <CardGroup>
            <InfoRow icon="tray" color="#69819E" title="暂无成员" subtitle={term ? "试试更换搜索关键词" : "下拉刷新重新加载详情"} />
          </CardGroup>
        ) : (
          <VStack spacing={8}>
            {members.map((member) => {
              const nested = loon?.groups.find((x) => x.name === member)
              const leaf = nested?.leaf ?? member
              const r = loon?.nodes[leaf]
              const active = member === g?.now
              const tone = latencyTone(r?.ms, r?.ok, theme)
              const canSwitchHere = Boolean(g?.selectable && loon?.canSelect && !loon.stale && !active)
              const avail = availability(r)

              return (
                <SurfaceCard
                  key={member}
                  padding={12}
                  border={active ? theme.accent : undefined}
                  fill={active ? withAlpha(theme.accentHex.light, 0.08) : "secondarySystemGroupedBackground"}
                >
                  <VStack alignment="leading" spacing={6} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                    <HStack spacing={8}>
                      <Button
                        buttonStyle="plain"
                        disabled={!canSwitchHere || busy}
                        action={() => {
                          HapticFeedback.selection()
                          void app.switchLoonMember(groupName, member)
                        }}
                      >
                        <HStack spacing={6} contentShape="rect">
                          <Image
                            systemName={active ? "checkmark.circle.fill" : "circle"}
                            font={15}
                            foregroundStyle={active ? theme.accent : "tertiaryLabel"}
                          />
                          <VStack alignment="leading" spacing={1}>
                            <Text font={14.5} fontWeight={active ? "semibold" : "regular"} foregroundStyle={active ? theme.accent : "label"} lineLimit={2}>
                              {member}
                            </Text>
                            {nested ? (
                              <Text font={11.5} foregroundStyle="secondaryLabel" lineLimit={1}>
                                {`下级策略组 · 当前 ${cleanNodeName(nested.leaf)}`}
                              </Text>
                            ) : null}
                          </VStack>
                        </HStack>
                      </Button>
                      <Spacer minLength={6} />
                      {loon?.canTest && !loon.stale && measurable(leaf) ? (
                        <Button
                          title={r ? (r.ok ? `${r.ms}ms` : "超时") : "测速"}
                          buttonStyle="bordered"
                          controlSize="small"
                          disabled={busy}
                          action={() => {
                            HapticFeedback.selection()
                            void app.benchmarkNode(leaf)
                          }}
                        />
                      ) : r ? (
                        <Text font={12.5} fontWeight="semibold" fontDesign="rounded" monospacedDigit foregroundStyle={tone.paint}>
                          {r.ok ? `${r.ms}ms` : "超时"}
                        </Text>
                      ) : null}
                    </HStack>

                    {r?.h?.length ? (
                      <HStack spacing={8}>
                        <SparkBars points={r.h} theme={theme} width={88} height={14} count={10} />
                        <Text font={10.5} foregroundStyle="secondaryLabel" lineLimit={1}>
                          {`${avail !== null ? `可用 ${Math.round(avail * 100)}%` : ""} · ${fmtAgo(r.t)}`}
                        </Text>
                      </HStack>
                    ) : null}

                    {nested ? (
                      <NavigationLink destination={<RouteDetailPage app={app} groupName={nested.name} />} buttonStyle="plain">
                        <HStack spacing={4}>
                          <Text font={12} fontWeight="medium" foregroundStyle={theme.accent}>
                            进入下级策略组
                          </Text>
                          <Image systemName="chevron.right" font={10} foregroundStyle={theme.accent} />
                        </HStack>
                      </NavigationLink>
                    ) : null}
                  </VStack>
                </SurfaceCard>
              )
            })}
          </VStack>
        )}
      </SectionBlock>
    </AppPage>
  )
}
