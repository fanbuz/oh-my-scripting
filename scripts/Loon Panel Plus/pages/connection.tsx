import { Button, Capsule, HStack, Image, RoundedRectangle, SecureField, Spacer, Text, TextField, VStack, Widget, useState } from "scripting"
import { clearLoonCache } from "../loon"
import { getApiSecret, getApiUrl, saveSecret } from "../settings"
import { resolveTheme, withAlpha } from "../theme"
import { AppPage, BentoGrid, CardGroup, InfoRow, SectionBlock, StatusPill, SurfaceCard } from "../kit"
import { SharedApp } from "./shared"

const PORT_PRESETS = [9270, 9090, 8080]

export function ConnectionPage({ app }: { app: SharedApp }) {
  const theme = resolveTheme(app.look, false)
  const [portText, setPortText] = useState(String(app.prefs.port))
  const [secretInput, setSecretInput] = useState("")
  const [hasSavedSecret, setHasSavedSecret] = useState(() => Boolean(getApiSecret()))
  const [monitorInput, setMonitorInput] = useState(app.prefs.monitor)
  const [probing, setProbing] = useState(false)
  const [statusMsg, setStatusMsg] = useState("")

  async function saveAndProbe() {
    if (probing) return
    const trimmedPort = portText.trim()
    if (!/^\d+$/.test(trimmedPort) || +trimmedPort < 1 || +trimmedPort > 65535) {
      setStatusMsg("端口号须为 1 至 65535 之间的整数")
      return
    }
    setProbing(true)
    setStatusMsg("")
    try {
      const nextPort = +trimmedPort
      if (secretInput.trim()) {
        saveSecret(secretInput.trim())
        setSecretInput("")
        setHasSavedSecret(true)
      }
      clearLoonCache()
      app.updatePrefs({ port: nextPort })
      await app.reload({ probe: true })
      HapticFeedback.notificationSuccess()
      setStatusMsg("连接探测已完成")
      app.notify("本机 MCP 配置已更新")
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : "保存失败，请检查输入")
    } finally {
      setProbing(false)
    }
  }

  async function clearSavedSecret() {
    const ok = await Dialog.confirm({
      title: "移除已保存密钥",
      message: "确定从钥匙串移除 Loon MCP 密钥？移除后需重新输入才能鉴权。",
      confirmLabel: "移除",
      cancelLabel: "取消",
    })
    if (!ok) return
    saveSecret("")
    clearLoonCache()
    setHasSavedSecret(false)
    Widget.reloadAll()
    await app.reload({ probe: true })
    app.notify("已从钥匙串移除密钥")
  }

  function applyMonitor(name: string) {
    const clean = name.trim()
    setMonitorInput(clean)
    app.updatePrefs({ monitor: clean })
    HapticFeedback.selection()
    void app.reload({ probe: false })
    app.notify(clean ? `已关注策略流量：${clean}` : "已关闭单策略流量统计")
  }

  const caps = app.loon?.capabilities
  const live = Boolean(app.loon && !app.loon.stale)
  const capTiles: { label: string; icon: string; on: boolean; hint: string }[] = [
    { label: "运行状态", icon: "waveform.path.ecg", on: Boolean(live && caps?.status), hint: "loon_status" },
    { label: "策略读取", icon: "list.bullet.rectangle", on: Boolean(live && caps?.policies), hint: "policy_list / get" },
    { label: "请求统计", icon: "arrow.up.arrow.down", on: Boolean(live && caps?.stats && app.loon?.download !== undefined), hint: "request_stats" },
    { label: "内存监控", icon: "memorychip", on: Boolean(live && caps?.memory && app.loon?.usedMemory !== undefined), hint: "loon_memory" },
    { label: "按需测速", icon: "speedometer", on: Boolean(live && caps?.benchmark), hint: "benchmark_node" },
    { label: "模式与切换", icon: "slider.horizontal.3", on: Boolean(live && (caps?.mode || caps?.select)), hint: "mode / select" },
  ]

  const suggestedPolicies = (app.loon?.groups ?? []).slice(0, 8).map((g) => g.name)

  return (
    <AppPage title="本机 MCP 连接" toast={app.toast} onToastDismiss={app.clearToast}>
      {/* Endpoint & Key Form */}
      <SectionBlock
        title="连接配置"
        note={`仅连接本机回环地址 ${getApiUrl()}。密钥写入 iOS 钥匙串，不存入普通配置或导出的备份文件。`}
      >
        <SurfaceCard padding={14}>
          <VStack alignment="leading" spacing={12} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <HStack spacing={8}>
              <Text font={13} fontWeight="semibold" foregroundStyle="secondaryLabel">
                快捷端口
              </Text>
              <Spacer />
              {PORT_PRESETS.map((p) => {
                const active = portText.trim() === String(p)
                return (
                  <Button
                    key={p}
                    buttonStyle="plain"
                    action={() => {
                      HapticFeedback.selection()
                      setPortText(String(p))
                    }}
                  >
                    <Text
                      font={12}
                      fontWeight="semibold"
                      monospacedDigit
                      foregroundStyle={active ? "#FFFFFF" : "label"}
                      padding={{ horizontal: 10, vertical: 4 }}
                      background={<Capsule fill={active ? theme.accent : "tertiarySystemFill"} />}
                    >
                      {String(p)}
                    </Text>
                  </Button>
                )
              })}
            </HStack>

            <HStack spacing={10}>
              <Text font={14} foregroundStyle="secondaryLabel" frame={{ width: 64, alignment: "leading" }}>
                端口
              </Text>
              <TextField title="端口" prompt="9270" value={portText} onChanged={setPortText} />
            </HStack>

            <HStack spacing={10}>
              <Text font={14} foregroundStyle="secondaryLabel" frame={{ width: 64, alignment: "leading" }}>
                MCP 密钥
              </Text>
              <SecureField
                title="密钥"
                prompt={hasSavedSecret ? "已保存（输入新密钥可覆盖）" : "粘贴 Loon MCP 密钥"}
                value={secretInput}
                onChanged={setSecretInput}
              />
            </HStack>

            <HStack spacing={8}>
              <StatusPill
                text={hasSavedSecret ? "钥匙串已加密保存" : "尚未保存密钥"}
                icon={hasSavedSecret ? "key.fill" : "exclamationmark.circle"}
                fg={hasSavedSecret ? theme.ok : theme.warn}
                bg={hasSavedSecret ? withAlpha(theme.okHex.light, 0.14) : withAlpha(theme.warnHex.light, 0.14)}
                font={11}
              />
              <Spacer />
              {hasSavedSecret ? (
                <Button title="移除密钥" role="destructive" buttonStyle="borderless" action={clearSavedSecret} />
              ) : null}
            </HStack>

            <Button
              title={probing ? "正在连接并探测权限…" : "保存并探测权限"}
              systemImage="bolt.horizontal.circle.fill"
              buttonStyle="borderedProminent"
              disabled={probing}
              frame={{ maxWidth: "infinity" }}
              action={saveAndProbe}
            />

            {statusMsg || app.loonErr ? (
              <Text font={12} foregroundStyle={app.loonErr ? theme.warn : theme.ok}>
                {app.loonErr || statusMsg}
              </Text>
            ) : null}
          </VStack>
        </SurfaceCard>
      </SectionBlock>

      {/* Live 6-Capability Diagnostic Matrix */}
      <SectionBlock
        title="实时权限诊断矩阵"
        note="面板绝不会自动开启 Loon 请求记录。未授权的功能在界面和小组件中自动降级为只读。"
      >
        <BentoGrid columns={2} spacing={8}>
          {capTiles.map((tile) => (
            <SurfaceCard key={tile.label} padding={12}>
              <VStack alignment="leading" spacing={4} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                <HStack spacing={6}>
                  <Image systemName={tile.icon} font={12} fontWeight="semibold" foregroundStyle={tile.on ? theme.ok : "tertiaryLabel"} />
                  <Text font={13} fontWeight="semibold" foregroundStyle="label" lineLimit={1}>
                    {tile.label}
                  </Text>
                  <Spacer />
                  <Image
                    systemName={tile.on ? "checkmark.circle.fill" : "minus.circle"}
                    font={12}
                    foregroundStyle={tile.on ? theme.ok : "tertiaryLabel"}
                  />
                </HStack>
                <Text font={11} foregroundStyle={tile.on ? theme.ok : "secondaryLabel"} lineLimit={1}>
                  {tile.on ? "已就绪" : "未开放 / 不可用"}
                </Text>
              </VStack>
            </SurfaceCard>
          ))}
        </BentoGrid>
      </SectionBlock>

      {/* Policy Traffic Monitor Configurator */}
      <SectionBlock
        title="关注单策略流量（可选）"
        note="在驾驶舱、引擎小组件与总览中单独展示指定策略的累计流量。可直接点选下方策略名，或手动输入自定义策略名称。"
      >
        <SurfaceCard padding={14}>
          <VStack alignment="leading" spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <HStack spacing={8}>
              <TextField title="策略名称" prompt="如 Proxy 或自定义策略名" value={monitorInput} onChanged={setMonitorInput} />
              <Button title="应用" buttonStyle="bordered" controlSize="small" action={() => applyMonitor(monitorInput)} />
              {app.prefs.monitor ? (
                <Button title="关闭" buttonStyle="borderless" role="destructive" controlSize="small" action={() => applyMonitor("")} />
              ) : null}
            </HStack>
            {suggestedPolicies.length ? (
              <VStack alignment="leading" spacing={6}>
                <Text font={11.5} foregroundStyle="secondaryLabel">
                  从当前 Loon 策略组快速选择：
                </Text>
                <BentoGrid columns={2} spacing={6}>
                  {suggestedPolicies.map((name) => {
                    const selected = app.prefs.monitor === name
                    return (
                      <Button key={name} buttonStyle="plain" action={() => applyMonitor(selected ? "" : name)}>
                        <HStack
                          spacing={6}
                          padding={{ horizontal: 10, vertical: 7 }}
                          frame={{ maxWidth: "infinity", alignment: "leading" }}
                          background={
                            <RoundedRectangle cornerRadius={10} style="continuous" fill={selected ? theme.accentSoft : "tertiarySystemFill"} />
                          }
                        >
                          <Image systemName={selected ? "checkmark.circle.fill" : "scope"} font={11} foregroundStyle={selected ? theme.accent : "secondaryLabel"} />
                          <Text font={12} fontWeight={selected ? "semibold" : "regular"} foregroundStyle={selected ? theme.accent : "label"} lineLimit={1}>
                            {name}
                          </Text>
                        </HStack>
                      </Button>
                    )
                  })}
                </BentoGrid>
              </VStack>
            ) : null}
          </VStack>
        </SurfaceCard>
      </SectionBlock>

      {/* Setup Checklist */}
      <CardGroup title="开启指引">
        <InfoRow icon="1.circle.fill" color="#0B6BCB" title="开启 Loon 本机 MCP" subtitle="Loon → 设置 → AI / MCP，开启本机服务并记录端口" />
        <InfoRow icon="2.circle.fill" color="#097A70" title="复制并粘贴密钥" subtitle="首次建议仅开放状态与策略读取；需要切节点再开写入权限" />
        <InfoRow icon="3.circle.fill" color="#5B46E8" title="回到总览或工坊" subtitle="定制主题与桌面小组件样式，支持真实数据实时预览" />
      </CardGroup>
    </AppPage>
  )
}
