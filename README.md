# Pretext 中文站

[Pretext](https://github.com/chenglou/pretext) 的中文翻译与介绍站点。内容跟随上游 README 更新。

本站技术栈：Vite+（`vite-plus`）+ pnpm。

```sh
pnpm install
pnpm dev      # 本地开发
pnpm build    # 构建到 dist/
pnpm preview  # 预览构建结果
```

---

# Pretext

纯 JavaScript/TypeScript 多行文本测量与排版库。快速、精确，支持你甚至不知道存在的各种语言。可渲染到 DOM、Canvas 和 SVG。

Pretext 绕过了 DOM 测量（如 `getBoundingClientRect`、`offsetHeight`）的需求，这些操作会触发布局回流——浏览器中最昂贵的操作之一。它实现了自己的文本测量逻辑，以浏览器自身的字体引擎作为基准真值（非常适合 AI 友好的迭代方式）。

## 安装

```sh
npm install @chenglou/pretext
```

## 演示

演示是官方推荐的 API 用法范例，值得阅读。它们不随 npm 包发布，所以请克隆仓库，运行 `bun install`，然后 `bun start`，在浏览器中打开 <http://localhost:3000/demos>。Windows 上请用 `bun run start:windows`。
也可以在线查看：[chenglou.me/pretext](https://chenglou.me/pretext/)。更多演示见 [somnai-dreams.github.io/pretext-demos](https://somnai-dreams.github.io/pretext-demos/)。
要构建聊天界面或长列表？[pages/demos/markdown-chat.md](https://github.com/chenglou/pretext/blob/main/pages/demos/markdown-chat.md) 讲解了 Markdown 聊天演示的用法，以及哪些步骤可以跳过。

## API

Pretext 服务于两种使用场景：

### 1. 无需接触 DOM 即可测量段落高度

```ts
import { prepare, layout } from '@chenglou/pretext'

const prepared = prepare('AGI 春天到了. بدأت الرحلة 🚀‎', '16px Inter')
const { height, lineCount } = layout(prepared, 320, 20) // 纯算术运算，无 DOM 布局和回流！
```

`prepare()` 完成一次性工作：规范化空白字符、在断行机会处分段、用 canvas 测量分段宽度，并返回一个不透明句柄。`layout()` 是之后的低开销热路径：基于缓存宽度的纯算术运算。对于相同的文本、字体和选项，不要重复调用 `prepare()`，那会浪费它的预计算。例如在窗口调整大小时，只需重新调用 `layout()`。

要绘制文本，给一个元素设置与 `layout()` 相同的 `font`、`line-height` 和内容 `width`，再加上 `overflow-wrap: break-word`：浏览器会按相同的行来换行。多种字体或带内边距片段的文本请使用下面的富文本行内 API，并逐行绘制。

如果你需要类似 textarea 的文本效果——普通空格、`\t` 制表符和 `\n` 硬换行保持可见——请向 `prepare()` 传入 `{ whiteSpace: 'pre-wrap' }`：

```ts
const prepared = prepare(textareaValue, '16px Inter', { whiteSpace: 'pre-wrap' })
const { height } = layout(prepared, textareaWidth, 20)
// 当值为空或以 \n 结尾时，<textarea> 会比这个高度多显示一行

// 实时编辑的长文本：按段落分别 prepare，保留各自的 \n，只重新 prepare 被修改的那一段
const paragraphs = textareaValue.split(/(?<=\n)/).map(p => prepare(p, '16px Inter', { whiteSpace: 'pre-wrap' }))
const lineCount = paragraphs.reduce((n, p) => n + layout(p, textareaWidth, 20).lineCount, 0)
```

`prepare()` 的其他选项：`{ wordBreak: 'keep-all' }` 对应 CSS 的 `word-break: keep-all`；`{ letterSpacing: n }` 对应 CSS 的 `letter-spacing`（`n` 按 px 值处理）。

返回的高度是解锁 Web UI 的关键拼图：
- 无需估算和缓存的精确虚拟化/遮挡剔除
- 高级自定义布局：瀑布流、JS 驱动的类 flexbox 实现、无需 CSS hack 即可微调布局值（想象一下）等
- _开发阶段_ 验证（尤其在 AI 时代）标签文本（如按钮上的文字）不会溢出到下一行，无需浏览器
- 防止新文本加载时的布局偏移，便于重新锚定滚动位置

同一个 `prepare()` 句柄也适用于下面不返回文本的 API（`measureLineStats()`、`measureNaturalWidth()`、`walkLineRanges()`、`layoutNextLineRange()`），例如把聊天气泡收缩包裹到最宽行的宽度。

### 2. 手动排版段落行

将 `prepare` 换成 `prepareWithSegments`（需要返回行文本的 API 都要用它：`layoutWithLines()`、`layoutNextLine()`、`materializeLineRange()`），然后：

- `layoutWithLines()` 在固定宽度下返回所有行：

```ts
import { prepareWithSegments, layoutWithLines } from '@chenglou/pretext'

const prepared = prepareWithSegments('AGI 春天到了. بدأت الرحلة 🚀', '18px "Helvetica Neue"')
const { lines } = layoutWithLines(prepared, 320, 26) // 最大宽度 320px，行高 26px
for (let i = 0; i < lines.length; i++)
  ctx.fillText(lines[i].text, 0, i * 26)
```

- `measureLineStats()` 和 `walkLineRanges()` 返回行数、行宽和游标，无需构建文本字符串：

```ts
import { measureLineStats, walkLineRanges } from '@chenglou/pretext'

const { lineCount, maxLineWidth } = measureLineStats(prepared, 320)
let maxW = 0
walkLineRanges(prepared, 320, line => { if (line.width > maxW) maxW = line.width })
// maxW 现在是最宽行的宽度——能容纳文本的最紧凑容器宽度！这种多行"收缩包裹"一直是 Web 缺失的功能
```

把元素尺寸设为 `Math.ceil(maxW)`，并以传入的 `maxWidth` 为上限，就像 `/demos/bubbles` 演示那样。在精确的小数宽度下，浏览器可能把最宽行再折一次。不设上限时，元素可能比 `maxWidth` 宽出一个像素。

- `layoutNextLineRange()` 允许你逐行排版，每行可使用不同的宽度：

```ts
import { layoutNextLineRange, materializeLineRange, prepareWithSegments, type LayoutCursor } from '@chenglou/pretext'

const prepared = prepareWithSegments(article, BODY_FONT)
let cursor: LayoutCursor = { segmentIndex: 0, graphemeIndex: 0 }
let y = 0

// 文本环绕浮动图片：图片旁边的行更窄
while (true) {
  const width = y < image.bottom ? columnWidth - image.width : columnWidth
  const range = layoutNextLineRange(prepared, width, cursor)
  if (range === null) break

  const line = materializeLineRange(prepared, range)
  ctx.fillText(line.text, 0, y)
  cursor = range.end
  y += 26
}
```

更完整的例子见 `/demos/dynamic-layout` 演示；`/demos/ellipsis` 演示了把段落限制在若干行并加省略号（类似 CSS `-webkit-line-clamp`），以及在路径中间截断。

需要连字符断词时，在调用 `prepare()` 或 `prepareWithSegments()` 之前插入软连字符。它们只在断行处可见，此时行尾带一个连字符，其宽度计入行的 `width`。对于混合语言或用户生成的应用文本，优先使用保守的、按语言环境插入的方式，而不是激进的模式断词。

要排版混合字体、代码片段、@提及、徽章或图片的文本，请使用 `@chenglou/pretext/rich-inline`：

```ts
import { materializeRichInlineLineRange, prepareRichInline, walkRichInlineLineRanges } from '@chenglou/pretext/rich-inline'

const prepared = prepareRichInline([
  { text: 'Ship ', font: '500 17px Inter' },
  { text: '@maya', font: '700 12px Inter', break: 'never', extraWidth: 22 },
  { text: "'s rich-note ", font: '500 17px Inter' },
  { width: 20 }, // 自定义 emoji
])

walkRichInlineLineRanges(prepared, 320, range => {
  const line = materializeRichInlineLineRange(prepared, range)
  // 每个片段保留其来源项索引、文本切片、该切片在项文本中的位置、gapBefore 和 gapItemIndex
})
```

传入一个扁平的项目列表。行内的图片、自定义 emoji、公式或徽章请传入盒子 `{ width }`：其元素的 margin box 宽度，包含内边距和边框，以整像素或四分之一像素为单位。行可以在盒子两侧断开，如同 `<img>` 处；它的片段没有文本——盒子是没有 `text` 的项。尺寸未知时，先用占位值 prepare，尺寸到达后再 prepare 一次；对于 `max-width: 100%` 限制的图片，传入 `min(其宽度, 段落宽度)`，该值变化时再 prepare。高度由你负责：给每个盒子 `vertical-align: top`，每行的高度取段落的行高与其最高盒子中较大者。

只有当没有项目撑高行时，行数才等于高度。当行内文本保持段落字体的字号、上伸部和下伸部时，行高等于段落行高；其他字号的文本，或上伸部和下伸部不同的字体（macOS 上 Helvetica Neue 的粗体），会让该行更高。像 rich-note 演示那样给每个项目的元素设置 `line-height: 1`，行数乘以段落行高就是块的高度。inline-block 项目的垂直内边距也计入其行高：盒高接近行高的徽章会把行撑高。

段落的 `white-space: pre-wrap` 或 `word-break: keep-all` 请作为第二个参数传入 `{ whiteSpace: 'pre-wrap' }` 或 `{ wordBreak: 'keep-all' }`；它作用于每个项目。在 `pre-wrap` 下，除 `break: 'never'` 的项目外，每个项目都保留其空格、制表符和换行。
用 `white-space: pre` 绘制每一行：单独以 `pre-wrap` 绘制的行可能再次换行。这不是通用的 CSS 行内格式化引擎。

### API 词汇表

场景 1 的 API：
```ts
prepare(text: string, font: string, options?: { whiteSpace?: 'normal' | 'pre-wrap', wordBreak?: 'normal' | 'keep-all', letterSpacing?: number }): PreparedText // 一次性文本分析 + 测量过程，返回一个不透明值，传给 `layout()` 以及下面不返回文本的 API。确保 `font` 和 `letterSpacing` 与你 CSS 中对应文本的设置同步。`font` 格式与 `myCanvasContext.font = ...` 相同，例如 `16px Inter`；`letterSpacing` 是 CSS 像素值，且必须是有限数。
layout(prepared: PreparedText, maxWidth: number, lineHeight: number): { height: number, lineCount: number } // 根据最大宽度和行高计算文本高度。确保 `lineHeight` 与你 CSS 中的 `line-height` 声明同步。
```

场景 2 的 API：
```ts
prepareWithSegments(text: string, font: string, options?: { whiteSpace?: 'normal' | 'pre-wrap', wordBreak?: 'normal' | 'keep-all', letterSpacing?: number }): PreparedTextWithSegments // 与 `prepare()` 相同，但返回更丰富的结构以满足手动行排版需求
layoutWithLines(prepared: PreparedTextWithSegments, maxWidth: number, lineHeight: number): { height: number, lineCount: number, lines: LayoutLine[] } // 手动排版的高级 API。接受所有行的固定最大宽度。类似 `layout()` 的返回值，但额外返回行信息
walkLineRanges(prepared: PreparedText, maxWidth: number, onLine: (line: LayoutLineRange) => void): number // 手动排版的底层 API。接受所有行的固定最大宽度。每行调用一次 `onLine`，传入实际计算的行宽和起止游标，无需构建行文本字符串。适用于需要试探性测试多个宽高边界的场景（如通过反复调用 walkLineRanges 并检查行数及高度是否"合适"来二分搜索理想宽度。可实现文本消息的收缩包裹和平衡文本排版）。调用 walkLineRanges 后，使用满意的最大宽度调用一次 layoutWithLines 即可获取实际行信息。
measureLineStats(prepared: PreparedText, maxWidth: number): { lineCount: number, maxLineWidth: number } // 只返回该宽度下的行数和最宽行的宽度。避免行/字符串分配。
measureNaturalWidth(prepared: PreparedText): number // 返回只有显式换行生效时最宽行的宽度。
layoutNextLine(prepared: PreparedTextWithSegments, maxWidth: number, start?: LayoutCursor): LayoutLine | null // 类迭代器 API，每行可使用不同宽度！返回从 `start` 开始的 LayoutLine，段落用尽时返回 `null`。将前一行的 `end` 游标作为下一行的 `start` 传入。
layoutNextLineRange(prepared: PreparedText, maxWidth: number, start?: LayoutCursor): LayoutLineRange | null // 与 layoutNextLine() 相同，但不分配行文本字符串。适用于变宽手动排版、遮挡剔除和虚拟化测量。
materializeLineRange(prepared: PreparedTextWithSegments, line: LayoutLineRange): LayoutLine // 把 layoutNextLineRange() 或 walkLineRanges() 得到的 LayoutLineRange 变成带文本的完整行
type PreparedTextWithSegments = PreparedText & {
  readonly segments: readonly string[] // 文本分段结果，例如 ['hello', ' ', 'world']
  readonly kinds: readonly ('text' | 'space' | 'preserved-space' | 'tab' | 'zero-width-break' | 'soft-hyphen' | 'zero-width-glue' | 'hard-break' | 'control')[] // 每个分段的断行行为，例如 ['text', 'space', 'text']
  readonly widths: ArrayLike<number> // 每个分段的宽度（px），例如 [42.5, 4.4, 37.2]
}
// kinds 的含义。'space'：可折叠空格；'preserved-space'、'tab' 和 'hard-break'：`pre-wrap` 保留的空格、制表符或换行；'zero-width-break'：可在其后断行的零宽空格；'soft-hyphen'：软连字符（U+00AD）；'zero-width-glue'：浏览器不会在其后断行的零宽空格或软连字符；'control'：Safari 中的下一行字符（U+0085）
type LineStats = {
  lineCount: number // 换行后的行数，例如 3
  maxLineWidth: number // 最宽行的宽度，例如 192.5
}
type LayoutLine = {
  text: string // 此行的完整文本内容，例如 'hello world'
  width: number // 此行的测量宽度，例如 87.5，不含悬挂在行尾之外的空格和制表符
  start: LayoutCursor // 在预处理段/字素中的包含起始游标
  end: LayoutCursor // 在预处理段/字素中的排除结束游标
}
type LayoutLineRange = {
  width: number // 此行的测量宽度，例如 87.5，不含悬挂在行尾之外的空格和制表符
  start: LayoutCursor // 在预处理段/字素中的包含起始游标
  end: LayoutCursor // 在预处理段/字素中的排除结束游标
}
type LayoutCursor = {
  segmentIndex: number // `segments` 中的段索引
  graphemeIndex: number // 该段内的字素索引；在段边界处为 `0`
}
```

富文本行内流的辅助函数：
```ts
prepareRichInline(items: Array<RichInlineItem | RichInlineBox>, options?: { whiteSpace?: 'normal' | 'pre-wrap', wordBreak?: 'normal' | 'keep-all' }): PreparedRichInline // 为排版准备项目，并在 `white-space: normal` 下折叠项目之间的空格。`whiteSpace` 和 `wordBreak` 是段落的设置，与 `prepare()` 相同
layoutNextRichInlineLineRange(prepared: PreparedRichInline, maxWidth: number, start?: RichInlineCursor): RichInlineLineRange | null // 逐行流式处理富文本行内流，不构建片段文本字符串
walkRichInlineLineRanges(prepared: PreparedRichInline, maxWidth: number, onLine: (line: RichInlineLineRange) => void): number // 不生成文本的行遍历器，用于富文本行内流的收缩包裹/统计
materializeRichInlineLineRange(prepared: PreparedRichInline, line: RichInlineLineRange): RichInlineLine // 把之前算出的富文本行内行范围还原为完整片段文本
measureRichInlineStats(prepared: PreparedRichInline, maxWidth: number): { lineCount: number, maxLineWidth: number } // 只返回该宽度下的行数和最宽行的宽度。避免片段文本分配。
type RichInlineItem = {
  text: string // 原始文本，包含首尾可折叠空格
  font: string // 该项目的 canvas 字体简写
  letterSpacing?: number // 字素之间额外的水平间距，单位 CSS px
  break?: 'normal' | 'never' // `never` 让项目成为原子盒子，内部不能断行，如同 CSS `display: inline-block`。行可以在其两侧断开，无论相邻内容是什么
  extraWidth?: number // 文本周围的额外宽度，例如内边距和边框
}
type RichInlineBox = {
  width: number // 行内对象（如图片）占用的空间，单位 CSS px：其元素的 margin box。必须有限且不小于 0
}
type RichInlineCursor = {
  itemIndex: number // 游标当前所在的来源项
  segmentIndex: number // 该项在段落中所占部分的段索引
  graphemeIndex: number // 该段内的字素索引；在段边界处为 `0`
}
type RichInlineFragment = {
  itemIndex: number // 回指 prepareRichInline() 接收的项目索引
  text: string // 该片段的文本切片
  gapBefore: number // 该片段之前折叠后的空格宽度（px）；没有则为 0
  gapItemIndex: number // gapBefore 所测量的折叠空格来自哪个项目；该行此片段前没有空格时为 -1
  occupiedWidth: number // 文本宽度加 extraWidth，或盒子的宽度
  sourceStart: number // `text` 在项目 `text` 中的起始位置，UTF-16 偏移
  sourceEnd: number // 在该处的结束位置
}
type RichInlineLine = {
  fragments: RichInlineFragment[] // 该行已生成的片段
  width: number // 该行的测量宽度，包含 gapBefore/extraWidth
  end: RichInlineCursor // 用于继续下一行的排除结束游标
}
type RichInlineFragmentRange = {
  itemIndex: number // 回指 prepareRichInline() 接收的项目索引
  gapBefore: number // 该片段之前折叠后的空格宽度（px）；没有则为 0
  gapItemIndex: number // gapBefore 所测量的折叠空格来自哪个项目；该行此片段前没有空格时为 -1
  occupiedWidth: number // 文本宽度加 extraWidth，或盒子的宽度
  start: LayoutCursor // 在该项所占段落部分中的起始游标
  end: LayoutCursor // 在该项所占段落部分中的结束游标
}
type RichInlineLineRange = {
  fragments: RichInlineFragmentRange[] // 该行未生成的片段归属/范围
  width: number // 该行的测量宽度，包含 gapBefore/extraWidth
  end: RichInlineCursor // 用于继续下一行的排除结束游标
}
type RichInlineStats = {
  lineCount: number // 换行后的行数，例如 3
  maxLineWidth: number // 最宽行的宽度，例如 192.5
}
```

其他辅助函数：
```ts
clearCache(): void // 清除 Pretext 内部由 prepare()、prepareWithSegments() 和 prepareRichInline() 使用的共享缓存。当你的应用循环使用大量不同字体或文本变体时，可用于释放累积的缓存。Web 字体加载后请调用它，并重新 prepare 该字体的文本：之前测得的宽度是回退字体的宽度
setLocale(locale?: string): void // 可选（默认使用页面语言，来自 `<html lang>`）。为后续的 prepare()、prepareWithSegments() 和 prepareRichInline() 设置语言环境。内部也会调用 clearCache()。设置新语言环境不会影响已有的预处理状态（不会对其产生修改）。Worker 中没有 `<html lang>`，请在那里用页面的 `document.documentElement.lang` 调用它。在 Worker 中，macOS 上 Chrome 和 Firefox 会把小 emoji 测得过宽
```

说明：
- `LayoutCursor` 是段/字素游标，不是原始字符串偏移。
- 富文本行内把项目当作一个段落来排版，所以富文本游标、行的 `end` 或片段范围的 `start` 和 `end` 都按该项在段落中所占部分的段来计数：把它们传回 `layoutNextRichInlineLineRange()` 或 `materializeRichInlineLineRange()`，不要当作 `prepareWithSegments(item.text)` 的游标来读。已生成片段的 `sourceStart` 和 `sourceEnd` 说明其文本在项目 `text` 中的位置。
- 浏览器允许行尾空格悬挂在行外，且不计入行宽，CSS 称之为 hanging。行的 `width` 不含悬挂部分：换行处全部不含；在 `pre-wrap` 下，换行符前或文本末尾只不含超出 `maxWidth` 的部分。`measureNaturalWidth()` 仍会计入换行符前的空格，如同 CSS max-content。
- 空字符串调用 `layout()` 返回 `{ lineCount: 0, height: 0 }`，因为空块高度为 0；`pre-wrap` 文本末尾的换行不增加行。
- Pretext 不提供 bidi 层级或视觉顺序。绘制混合双向文本（如英文和阿拉伯语）时，把每个段落渲染为一个设置了方向的 DOM 元素，由浏览器为每行排序。在 `pre-wrap` 文本中每个换行都开始一个段落：在元素上设置 `unicode-bidi: plaintext`，或分别 prepare 并绘制每个段落，让各自取自己的方向。如果单独绘制行（如 Canvas `fillText()`），每行会作为独立段落排序，因此换行附近的数字或标点可能顺序不同。
- 把 `never` 项目绘制为 `display: inline-block; white-space: nowrap`。只设 `white-space: nowrap` 的 span 仍在文本流中，浏览器会把紧跟其后的 `:` 或 `'s` 留在同一行，而 Pretext 可能在其之前断行。
- 富文本片段的 `gapBefore` 是项目 `gapItemIndex` 的字体和字距下的空格：可能是片段自己的项目、前一项目的项目，或只含空白的项目（它没有片段）。请在该项目的元素内绘制这个空格，使其按该宽度绘制。原子项目自身的首尾空白不产生间隙，因为浏览器会在其 inline-block 内裁掉。
- 在 `pre-wrap` 下，富文本片段没有间隙：片段的 `text` 保留其空格，其 `occupiedWidth` 与行 `width` 一样不含行尾悬挂部分。
- 换行的富文本项目在它到达的每一行都计入完整的 `extraWidth`，如同 CSS `box-decoration-break: clone` 给 span 加内边距，而 CSS 默认只在 span 两端加。
- 把每个片段绘制为独立元素，两侧都带内边距，如同演示那样：浏览器自己换行的带内边距 span 可能在别处断开，`clone` 也一样。没有内边距的 span 也可能：项目是分开测量的，而 Chrome 和 Firefox 会在同一字体的相邻元素之间做字距调整。
- 分段宽度是用于断行的浏览器 canvas 宽度，不足以定位阿拉伯语或混合双向文本中的单个字符。它们也不总能加总为行宽：制表符的宽度为 0，段末字母后的字距不在其中，在软连字符处断行还要加上连字符。要宽度请读行的 `width`，或对整段文本调用 `measureNaturalWidth()`。

## 注意事项

Pretext 并不试图成为完整的字体渲染引擎（暂时？）。目前针对常见的文本设置：
- `white-space: normal` 和 `pre-wrap`
- `word-break: normal` 和 `keep-all`
- `overflow-wrap: break-word`，这不是 CSS 的默认值：请在你绘制的文本上设置它。放不进一行的单词、符号串或 `keep-all` 组会在字素之间断开。
- `line-break: auto`
- `letter-spacing` 以数值像素值传给 `prepare()` / `prepareWithSegments()`
- 制表符遵循浏览器默认的 `tab-size: 8`
- 在 `pre-wrap` 下，Pretext 把单独的 `\r` 当作换行，但浏览器不会。请在你渲染的文本中把 `\r` 规范化为 `\n`，而不只是用于测量的文本。
- 在 macOS 上 `system-ui` 和 `-apple-system` 对 `layout()` 精度不安全。请使用具名字体，用其英文族名（`"Hiragino Kaku Gothic ProN"`，而不是 `"ヒラギノ角ゴ ProN"` 或 `"Avenir Next Demi Bold"` 这样的字面名）。Chrome 和 Firefox 的问题见[平台问题清单](https://github.com/chenglou/pretext/blob/main/PLATFORM_BUGS.md)。
- 页面语言会改变字体和断行；没有 `lang` 时 Chrome 和 Firefox 使用浏览器或系统的语言。像 `sans-serif` 这样的通用字体，或所有具名字体都缺少的字符，可能使用与 Pretext 测量时不同的字体，弯引号也可能因语言而断行不同。在 `<html>` 上设置 `lang`，为文本用到的每种文字列出具名字体（`16px "Helvetica Neue", "PingFang SC", "Geeza Pro", sans-serif`），并在浏览器中确认绘制元素的高度与 `layout()` 一致。Pretext 不读取元素自身的 `lang`。如果改变 `<html lang>`，请重新 prepare 文本：已有句柄保留旧的宽度和断行规则。
- 在 Web 字体加载完成后再 prepare 文本：`await document.fonts.load('16px Inter', text)`，并传入文本，因为按 `unicode-range` 拆分的字族只加载该文本需要的部分，而 `document.fonts.ready` 不会等待尚未被使用的字体。在字体加载前把 `FontFace` 加入 `document.fonts`，或在加入后调用 `clearCache()`：在此之前 Safari 会保留回退字体的宽度。
- 在 macOS 上，小 emoji 的绘制宽度取决于 `devicePixelRatio`。比例变化时（如页面缩放），调用 `clearCache()` 并重新 prepare 含 emoji 的文本。
- 运行时需要 Canvas 2D 文本测量和 Unicode 属性转义（`\p{...}`），以及用于泰语、老挝语、高棉语、缅甸语和其他无空格东南亚文字的 `Intl.Segmenter`。不支持这些特性的浏览器不受支持。没有 Unicode 属性转义时 Pretext 无法加载并抛出 `SyntaxError`；没有 `Intl.Segmenter` 时 prepare 这类文本会抛错；没有 Canvas 2D 上下文时（如 Node、Bun、jsdom 或 happy-dom），prepare 任何文本都会抛错。
- 在浏览器之外，请自行提供测量：在第一次 `prepare()` 之前，定义一个全局 `OffscreenCanvas` 类，其 `getContext()` 返回一个带可写 `font` 和 `measureText(text)` 的新对象，对任意文本和字体字符串返回有限且以像素为单位的 `{ width }`。之后断行按 Chrome 的规则基于你的宽度进行：自己绘制这些行时（终端、PDF）是精确的，对浏览器或原生文本视图的排版则是估算。
- Pretext 使用 canvas 的 `font` 字符串。Canvas 无法解析的字符串（包括空字符串）会抛出 `RangeError`。`font-variant-numeric`、`font-optical-sizing`、`font-feature-settings`、`font-variation-settings` 等独立 CSS 设置不受支持。可变字体设置只有在通过该字符串表达时才生效，例如字重。
- 字体大小请用 px 传入。如果你的 CSS 用 `rem` 或 `em` 设置字号，请在应用上层解析为 px 一次（例如根字号变化时），再把该字符串传给 Pretext。Firefox 按取整后的字号测量 canvas 文本，所以 `13.33px` 这样的小数字号在那里可能断行不同；优先使用整像素字号。
- `maxWidth` 是你在元素上设置的内容宽度，单位 CSS px。请传入你设置的数字，而不是从页面读回的值，后者会被取整，并在缩放时被缩放。计算出的宽度（如列宽的一部分）请取整到整像素或四分之一像素：浏览器会把其他宽度取整到其布局单位。
- Pretext 假设默认的字距调整和词间距。用不同 `font-kerning` 或 `word-spacing`（包括从页面继承的词间距）绘制的文本可能断行不同。
- Pretext 预测浏览器的默认换行。用 `text-wrap: balance` 或 `pretty`、`hyphens: auto`、`hanging-punctuation` 或 `text-rendering: optimizeLegibility` 绘制的文本可能断行不同。
- Chrome 和 Firefox 允许用户设置最小字号。低于该值的文本按最小值绘制，而 Pretext 按你传入的字号测量。如果你的应用使用小字号，先用 `font-size: 1px; line-height: 1` 测量一次元素高度，再把较大的字号传给 Pretext。
- iPhone Safari 会放大宽于屏幕的块的文本。请在页面上设置 `-webkit-text-size-adjust: 100%`。

## 开发

演示服务器、引擎数据和发布流程见 [DEVELOPMENT.md](https://github.com/chenglou/pretext/blob/main/DEVELOPMENT.md)。

## 致谢

Sebastian Markbage 十年前通过 [text-layout](https://github.com/chenglou/text-layout) 最早播下了种子。他的设计——使用 canvas `measureText` 进行字形塑形、从 pdf.js 引入双向文本支持、流式断行——奠定了我们在此持续推进的架构基础。
