import { Link, List, Section, Text } from "scripting"

export function About() {
  return (
    <List navigationTitle="致谢与许可" navigationBarTitleDisplayMode="inline">
      <Section header={<Text>Stash Panel · v1.1.7</Text>}>
        <Text>
          感谢 your98k 的 Stash Panel。它将小组件样式、常用策略和订阅用量放在同一个面板中，为本项目提供了设计参考。原项目也感谢了 MaYIHEI
          的小组件设计与用量记录思路。
        </Text>
        <Link url="https://github.com/your98k/Stash-Panel">访问 Stash Panel</Link>
        <Text>上游使用声明为「仅供个人学习与自用。」该版本未标明开源许可证。这里的 MIT 许可仅适用于本项目原创内容。</Text>
        <Link url="https://github.com/your98k/Stash-Panel/blob/ddc655bc02d6a2c88ff2dc917d5746077ec66381/panels/stash-panel/README.md">
          查看所参考版本的原文
        </Link>
      </Section>
      <Section header={<Text>Loon Panel Plus · v1.0.0</Text>}>
        <Text>© 2026 Fanbuz · MIT License。独立实现，未包含 Stash Panel 的源码、图标、图片或安装包。</Text>
        <Link url="https://github.com/fanbuz/oh-my-scripting/tree/main/scripts/Loon%20Panel%20Plus">查看本项目源码</Link>
        <Link url="https://github.com/fanbuz/oh-my-scripting/blob/main/LICENSE">MIT 许可全文</Link>
      </Section>
    </List>
  )
}
