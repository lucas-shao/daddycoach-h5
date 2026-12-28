export type ReleaseNote = {
  version: string
  date: string
  title: string
  content: string
  author: string
}

export const RELEASE_NOTES: ReleaseNote[] = [
  {
    version: 'v0.1.0',
    date: '2026-12-28',
    title: 'DaddyCoach v0.1.0 发布日志',
    author: '卢卡斯少',
    content: `# DaddyCoach v0.1.0 Release Notes

**2026-12-28 · v0.1.0**

大家好，我是卢卡斯少，一个四年级女孩的爸爸。

做 DaddyCoach 的初衷很简单。我希望女儿能慢慢学会安排自己的时间，也希望自己能少问几句「今天做完了吗」，多说几句「爸爸看到你的努力了」。

于是，我给她做了一个小工具。她在 iPad 上记录自己的每一天，我在手机上看看她的进度，给她留几句话。

今天，DaddyCoach 的第一个版本正式发布。

## iPad 孩子端

### 自己安排，自己打卡

- **今日计划**：查看今天要做的事，完成一项，勾选一项。没完成也可以写下原因。
- **我的项目**：预设项目和自定义项目都可以新增、编辑、删除。删除项目后，过去的打卡记录和个人最佳依然保留。
- **我的周计划**：在一张列表里，按天勾选每个项目的执行日期，安排好自己的一周。
- **记录页**：简洁的指标栏，让今天的完成情况一目了然。

### 看见自己的成长

- **成长记录**：在打卡日历里回顾每一天，也能看到自己创造的个人最佳。
- **微信分享图**：一键生成打卡分享图，把今天的小成就分享给家人和朋友。

### 爸爸的陪伴

- **每日一诗**：每天读一首诗，给忙碌的日子留一点诗意。
- **爸爸今天想对你说**：打开 iPad，就能看到爸爸当天留下的话。
- **爸爸的鼓励**：有爸爸的漫画头像，还有配着背景音乐的鼓励语音。

## H5 家长端

在手机上打开 [daddycoach.me](https://daddycoach.me)，就能看看孩子的每一天。

- **查看今日记录**：了解孩子完成了哪些事，也能看到未完成的原因。
- **写下鼓励**：按天给孩子留一句纯文字鼓励，告诉她，今天的努力爸爸看到了。
- **查看周计划**：按天查看这一周的项目和完成情况。
- **学习设备管理**：查看已配对的设备，生成有效期为 10 分钟的配对码，也可以撤销设备。

## 性能与体验

- 图片采用 WebP 压缩并优化缓存，减少重复加载。
- 优化后端接口和 iPad 端的加载速度，让每天打开和使用更顺畅。

希望有一天，当女儿回头翻看这些记录时，能发现自己已经坚持了这么久，也能记得，爸爸一直在陪着她。

—— 卢卡斯少
`,
  },
]

function versionParts(version: string): number[] {
  return version
    .replace(/^v/i, '')
    .split('.')
    .map((part) => {
      const value = Number.parseInt(part, 10)
      return Number.isFinite(value) ? value : 0
    })
}

export function compareReleaseNotes(a: ReleaseNote, b: ReleaseNote): number {
  if (a.date !== b.date) return b.date.localeCompare(a.date)
  const left = versionParts(a.version)
  const right = versionParts(b.version)
  const length = Math.max(left.length, right.length)
  for (let index = 0; index < length; index += 1) {
    const delta = (right[index] ?? 0) - (left[index] ?? 0)
    if (delta !== 0) return delta
  }
  return 0
}

export function sortReleaseNotes(notes: readonly ReleaseNote[]): ReleaseNote[] {
  return [...notes].sort(compareReleaseNotes)
}

export function latestReleaseVersion(notes: readonly ReleaseNote[] = RELEASE_NOTES): string {
  return sortReleaseNotes(notes)[0]?.version ?? 'v0.1.0'
}
