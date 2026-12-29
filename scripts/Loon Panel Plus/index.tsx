import {
  Button,
  HStack,
  Image,
  List,
  Navigation,
  NavigationLink,
  NavigationStack,
  Picker,
  ProgressView,
  RoundedRectangle,
  Script,
  Section,
  Spacer,
  Text,
  VStack,
  Widget,
  useEffect,
  useState,
} from "scripting"
import { About } from "./about"
import { Bars, Board, ink, surface } from "./board"
import { cachedLoon, clearLoonCache, currentNode, loadLoon, LoonData, measurable, modes, switchMember, switchMode, testCurrent, testNode } from "./loon"
import { addPlan, expiry, plans, refreshPlan, removePlan } from "./plans"
import { bytes, getApiSecret, getPrefs, Prefs, savePrefs, saveSecret, Style, styles, time } from "./settings"

const pages = ["面板", "策略", "订阅", "设置"]
function Info({ label, value }: { label: string; value: string }) {
  return (
    <HStack>
      <Text>{label}</Text>
      <Spacer minLength={10} />
      <Text foregroundStyle="secondaryLabel" lineLimit={2}>
        {value}
      </Text>
    </HStack>
  )
}
function App() {
  const dismiss = Navigation.useDismiss()
  const query = Script.queryParameters
  const [page, setPage] = useState(query.group ? "策略" : pages.includes(query.page) ? query.page : "面板")
  const [group, setGroup] = useState(query.group || "")
  const [prefs, setPrefs] = useState(getPrefs)
  const [data, setData] = useState<LoonData | null>(cachedLoon)
  const [subs, setSubs] = useState(plans)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const node = data ? currentNode(data) : ""
  const delay = data?.nodes[node]
  const g = data?.groups.find((x) => x.name === group)
  const favorite = prefs.groups.includes(group)

  function change(patch: Partial<Prefs>) {
    const next = { ...prefs, ...patch }
    savePrefs(next)
    setPrefs(next)
    Widget.reloadAll()
  }
  async function run(task: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setError("")
    try {
      await task()
    } catch (e) {
      setError(e instanceof Error ? e.message : "操作未完成，请重试")
    } finally {
      setBusy(false)
    }
  }
  async function read(name = group, probe = false) {
    const result = await loadLoon({ group: name, probe })
    setData(result.data)
    setError(result.error)
    if (!result.error) Widget.reloadAll()
  }
  function perform(action: () => Promise<LoonData>, confirmation?: string) {
    return run(async () => {
      if (confirmation && !(await Dialog.confirm({ title: "确认更改 Loon", message: confirmation, confirmLabel: "切换", cancelLabel: "取消" }))) return
      try {
        setData(await action())
      } catch (e) {
        await read()
        throw e
      } finally {
        Widget.reloadAll()
      }
    })
  }
  function select(name: string) {
    setGroup(name)
    return run(() => read(name))
  }
  function configure(key: "port" | "secret" | "monitor") {
    return run(async () => {
      const result = await Dialog.prompt({
        title: key === "secret" ? "本机 MCP 密钥" : key === "port" ? "本机 MCP 端口" : "关注单个策略的流量",
        message:
          key === "secret"
            ? "只存入钥匙串。留空可移除已保存的密钥。"
            : key === "port"
              ? "请与 Loon 中的端口保持一致。"
              : "填写 Loon 实际使用的策略名。留空即关闭。",
        defaultValue: key === "secret" ? undefined : String(prefs[key]),
        obscureText: key === "secret",
      })
      if (result === null) return
      const value = result.trim()
      if (key === "port" && (!/^\d+$/.test(value) || +value < 1 || +value > 65535)) throw new Error("端口范围为 1 至 65535")
      if (key === "secret") {
        if (!value && getApiSecret() && !(await Dialog.confirm({ title: "移除密钥", message: "确定从钥匙串移除已保存的 MCP 密钥？" }))) return
        saveSecret(value)
      }
      if (key === "monitor") Storage.remove("loonplus.snapshot")
      else clearLoonCache()
      setData(null)
      if (key === "port") change({ port: +value })
      if (key === "monitor") change({ monitor: value })
      await read(group, true)
    })
  }
  function editPlans(task: () => Promise<void>) {
    return run(async () => {
      await task()
      setSubs(plans())
      Widget.reloadAll()
    })
  }
  useEffect(() => {
    if (page !== "订阅") void run(() => read())
  }, [])
  const groupOptions = Array.from(new Set([prefs.main, ...(data?.groups.map((x) => x.name) ?? [])].filter(Boolean)))

  const overview = (
    <>
      <Section header={<Text>小组件预览 · 中号</Text>} footer={<Text>{"小组件参数填 " + prefs.style + "，留空跟随此处选择。"}</Text>}>
        <VStack frame={{ height: 158 }} background={<RoundedRectangle cornerRadius={18} fill={surface} />}>
          <Board data={data} plan={subs[0]} size="medium" style={prefs.style} preview error={error} />
        </VStack>
        <Picker title="默认样式" pickerStyle="menu" value={prefs.style} onChanged={(style: string) => change({ style: style as Style })}>
          {Object.entries(styles).map(([id, title]) => (
            <Text key={id} tag={id}>
              {title}
            </Text>
          ))}
        </Picker>
      </Section>
      {data ? (
        <Section header={<Text>{"Loon " + data.version + " · " + (data.stale ? "上次成功 " : "") + time(data.t, true)}</Text>}>
          <Info label="模式" value={modes[data.mode] || "未知"} />
          <Info label="主线路" value={node} />
          <Info label="下载 / 上传" value={bytes(data.download) + " / " + bytes(data.upload)} />
          <Info label="活跃连接" value={String(data.activeConns ?? "—")} />
          <Info label="内存" value={bytes(data.usedMemory)} />
          {prefs.monitor ? <Info label={prefs.monitor} value={bytes(data.policy?.bytes)} /> : null}
          {delay ? (
            <VStack alignment="leading" spacing={8}>
              <Info label={"上次测速 · " + time(delay.t, true)} value={delay.ok ? delay.ms + " ms" : "超时"} />
              <Bars points={delay.h} />
              <Text font="caption" foregroundStyle="secondaryLabel">
                {"最近 " + delay.h.length + " 次 · 成功 " + delay.h.filter((v) => v > 0).length + " 次"}
              </Text>
            </VStack>
          ) : null}
          {data.canTest && measurable(node) ? <Button title="测速当前节点" systemImage="speedometer" action={() => perform(testCurrent)} /> : null}
          {data.canMode ? (
            <Picker
              title="切换模式"
              pickerStyle="menu"
              value={String(data.mode)}
              onChanged={(m: string) => {
                if (+m !== data.mode) void perform(() => switchMode(+m), "切换至" + modes[+m] + "？")
              }}
            >
              {modes.map((name, i) => (
                <Text key={i} tag={String(i)}>
                  {name}
                </Text>
              ))}
            </Picker>
          ) : null}
        </Section>
      ) : (
        <Section>
          <Text>请在 Loon 的 AI 设置中开启本机 MCP，再到这里的设置页填写密钥和端口。</Text>
          <Button title="连接设置" action={() => setPage("设置")} />
        </Section>
      )}
    </>
  )
  const routes = (
    <>
      <Section header={<Text>主线路</Text>} footer={<Text>自动优先读取 Loon 返回的主策略。若无法识别，请手动指定。此处只改变显示。</Text>}>
        <Picker title="主策略组" value={prefs.main} pickerStyle="menu" onChanged={(main: string) => change({ main })}>
          <Text tag="">自动识别</Text>
          {groupOptions.map((name) => (
            <Text key={name} tag={name}>
              {name}
            </Text>
          ))}
        </Picker>
      </Section>
      {g ? (
        <Section
          header={<Text>{g.name + " · " + (g.type || "策略详情")}</Text>}
          footer={
            <Text>
              {!g.subs.length ? "本机未返回成员列表。" : !data?.canSelect || !g.selectable ? "当前组只读。" : "点选成员后需确认，面板会回读切换结果。"}
            </Text>
          }
        >
          <Button title="返回全部策略" systemImage="chevron.left" action={() => setGroup("")} />
          <Info label="当前" value={g.now || "—"} />
          {g.now !== g.leaf ? <Info label="最终节点" value={g.leaf} /> : null}
          <Button
            title={favorite ? "从常用移除" : "加入常用"}
            systemImage={favorite ? "star.fill" : "star"}
            action={() => change({ groups: favorite ? prefs.groups.filter((x) => x !== group) : [...prefs.groups, group] })}
          />
          {data?.canTest && measurable(g.leaf) && !g.gone ? <Button title="测速此线路" action={() => perform(() => testNode(g.leaf))} /> : null}
          {g.subs.map((member) =>
            member !== g.now && data?.canSelect && g.selectable ? (
              <Button key={member} title={member} action={() => perform(() => switchMember(group, member), group + " → " + member)} />
            ) : (
              <Text key={member} foregroundStyle={member === g.now ? ink : "secondaryLabel"}>
                {(member === g.now ? "✓  " : "") + member}
              </Text>
            ),
          )}
        </Section>
      ) : null}
      {!g ? (
        <Section
          header={<Text>{"全部策略组 · " + (data?.groups.length ?? 0)}</Text>}
          footer={<Text>点开策略组可添加到常用。未收藏时优先显示手动组。</Text>}
        >
          {!data?.groups.length ? <Text>请检查连接和策略读取权限。</Text> : null}
          {data?.groups.map((item) => (
            <Button key={item.name} action={() => select(item.name)}>
              <HStack>
                {prefs.groups.includes(item.name) ? <Image systemName="star.fill" foregroundStyle="systemOrange" /> : null}
                <VStack alignment="leading" spacing={3}>
                  <Text foregroundStyle="label">{item.name}</Text>
                  <Text font="caption" foregroundStyle="secondaryLabel">
                    {item.leaf}
                  </Text>
                </VStack>
                <Spacer />
                <Image systemName="chevron.right" font="caption" />
              </HStack>
            </Button>
          ))}
          {prefs.groups.length ? <Button title="清空常用列表" action={() => change({ groups: [] })} /> : null}
        </Section>
      ) : null}
    </>
  )
  const subscriptions = (
    <>
      <Section footer={<Text>仅添加或手动刷新时访问您填写的 HTTPS 地址，读取 Subscription-Userinfo 响应头。小组件展示最近更新的一项。</Text>}>
        <Button
          title="添加订阅"
          systemImage="plus"
          action={() =>
            editPlans(async () => {
              const name = await Dialog.prompt({ title: "显示名称", message: "请使用便于辨认的简称，不要填入地址。" })
              if (!name?.trim()) return
              const url = await Dialog.prompt({ title: "HTTPS 订阅地址", message: "只存入钥匙串，不跟随跳转。", obscureText: true })
              if (url?.trim()) await addPlan(name.trim(), url.trim())
            })
          }
        />
      </Section>
      {subs.map((p) => (
        <Section key={p.id} header={<Text>{p.name + " · " + time(p.t, true)}</Text>}>
          <Info label="已用 / 总量" value={bytes(p.used) + " / " + bytes(p.total)} />
          <ProgressView value={Math.min(p.used, p.total)} total={p.total} progressViewStyle="linear" tint={ink} />
          <Info label={expiry(p)} value={"剩余 " + bytes(Math.max(0, p.total - p.used))} />
          {p.history.length > 1 ? (
            <VStack alignment="leading">
              <Text font="caption">历次采样的累计用量 · 每天保留最后一次</Text>
              <Bars points={p.history.map((v) => v.used)} height={42} />
            </VStack>
          ) : null}
          <Button title="刷新用量并显示在小组件" action={() => editPlans(() => refreshPlan(p))} />
          <Button
            title="移除订阅"
            role="destructive"
            action={() =>
              editPlans(async () => {
                if (await Dialog.confirm({ title: "移除 " + p.name, message: "删除本地记录和钥匙串中的地址？" })) removePlan(p.id)
              })
            }
          />
        </Section>
      ))}
    </>
  )
  const settings = (
    <>
      <Section header={<Text>本机 MCP</Text>} footer={<Text>仅连接本机。建议先授予状态与策略读取权限。请求记录由 Loon 管理，关闭时部分统计不可用。</Text>}>
        <Button title={"端口 · " + prefs.port} action={() => configure("port")} />
        <Button title={getApiSecret() ? "更改密钥 · 已保存" : "填写 MCP 密钥"} action={() => configure("secret")} />
        <Button title="重新检测连接与权限" action={() => run(() => read(group, true))} />
        {data && !data.stale ? (
          <Info
            label="可用操作"
            value={["读取", data.canTest ? "测速" : "", data.canSelect ? "选节点" : "", data.canMode ? "切模式" : ""].filter(Boolean).join(" · ")}
          />
        ) : null}
      </Section>
      <Section header={<Text>小组件</Text>} footer={<Text>实际刷新时间由 iOS 调度。请求统计范围由 Loon 的记录保留设置决定。</Text>}>
        <Button title={"关注策略流量 · " + (prefs.monitor || "关闭")} action={() => configure("monitor")} />
        <Picker title="期望刷新间隔" pickerStyle="menu" value={String(prefs.refresh)} onChanged={(v: string) => change({ refresh: +v })}>
          {[15, 30, 60, 120].map((v) => (
            <Text key={v} tag={String(v)}>
              {v + " 分钟"}
            </Text>
          ))}
        </Picker>
        {Object.entries(styles).map(([key, title]) => (
          <Info key={key} label={title} value={key} />
        ))}
        <Button
          title="清除状态与测速缓存"
          action={() => {
            clearLoonCache()
            setData(null)
            Widget.reloadAll()
          }}
        />
      </Section>
      <Section header={<Text>关于</Text>}>
        <NavigationLink title="致谢与许可 · Stash Panel" destination={<About />} />
      </Section>
    </>
  )
  return (
    <NavigationStack>
      <List
        navigationTitle="Loon 面板 Plus"
        navigationBarTitleDisplayMode="inline"
        listSectionSpacing="compact"
        toolbar={{
          cancellationAction: <Button title="关闭" systemImage="xmark" action={dismiss} />,
          primaryAction: page !== "订阅" ? <Button title="刷新" systemImage="arrow.clockwise" action={() => run(() => read())} /> : undefined,
        }}
      >
        <Picker
          title="页面"
          pickerStyle="segmented"
          value={page}
          onChanged={(p: string) => {
            setPage(p)
            setError("")
            if (p !== "订阅" && (!data || data.stale) && !busy) void run(() => read())
          }}
        >
          {pages.map((p) => (
            <Text key={p} tag={p}>
              {p}
            </Text>
          ))}
        </Picker>
        {busy ? <ProgressView /> : null}
        {error ? (
          <Text foregroundStyle="systemOrange" font="footnote">
            {error}
          </Text>
        ) : null}
        {page !== "订阅"
          ? data?.warnings.map((w) => (
              <Text key={w} font="footnote" foregroundStyle="secondaryLabel">
                {w}
              </Text>
            ))
          : null}
        {page === "面板" ? overview : page === "策略" ? routes : page === "订阅" ? subscriptions : settings}
      </List>
    </NavigationStack>
  )
}
async function main() {
  await Navigation.present(<App />)
  Script.exit()
}
main()
