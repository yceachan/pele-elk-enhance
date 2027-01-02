# 流程图的宿主 CSS

[缺页处理图](../tests/page-fault.mmd)里，MMU 向下访问物理页框，向上返回内核处理异常。阅读器可以让返回路径和旁边的文字共用一个强调色，保留正常路径的黑字。把样式放在挂载容器的外部样式表里，同一份 Mermaid 源码就能跟随不同阅读器的主题。

```css
.reader .pele-flowchart {
  --pele-feedback: #a45d47;
  --pele-feedback-dash: none;
}
```

`mount()` 将 SVG 插入页面，`update()` 替换 SVG 后同一条规则仍然生效。切换颜色只需更改 CSS。用 `render()` 时，把返回的 SVG 内联到 `.reader` 中也能得到相同效果。

## 反馈路径

[布局逻辑](../src/graph.ts)按图的连接关系和边的声明顺序识别回线。Mermaid 的 `-.->` 表示虚线，主路径也可以用它。上面的 `--pele-feedback-dash` 只把回线改为实线。

[SVG 绘制逻辑](../src/flow.ts)给反馈起点、线段、箭头和标注分别加上 `.pele-feedback`。这些元素分布在不同的 SVG 分组里，单独改线段的 `stroke` 时，箭头和文字会保留原色。在它们共同的祖先 `.pele-flowchart` 上设置 `--pele-feedback`，四处会一起变色。

| 选择器 | 缺页图中的元素 | 强调色作用位置 |
| --- | --- | --- |
| `[data-node].pele-feedback` | MMU | 节点描边，文字保留正文色 |
| `[data-edge].pele-feedback` | MMU → PF | 线段 |
| `marker.pele-feedback` | 指向 PF 的箭头 | 箭头图形 |
| `[data-label].pele-feedback` | 缺页或权限冲突 → 陷入 Kernel | 标注文字 |

## 阅读器配色

下面的例子使用阅读器已有的 `--paper`、`--wash` 和 `--accent`。在分组和反馈起点上分别设置 `--pele-surface`，可以给分组铺浅色底，再给 MMU 的底色混入 12% 的强调色。

```css
.reader {
  --paper: #fdfdf7;
  --wash: #f0ebe4;
  --accent: #a45d47;
}
.reader .pele-flowchart {
  --pele-bg: var(--paper);
  --pele-fg: black;
  --pele-surface: var(--paper);
  --pele-border: #6e665e;
  --pele-line: #3e3a36;
  --pele-feedback: var(--accent);
  --pele-feedback-dash: none;
}
.reader .pele-flowchart [data-group] {
  --pele-surface: var(--wash);
  --pele-border: none;
}
.reader .pele-flowchart [data-group] rect {
  rx: 7px;
  ry: 7px;
}
.reader .pele-flowchart [data-node].pele-feedback {
  --pele-surface: color-mix(in srgb, var(--pele-feedback) 12%, var(--paper));
  --pele-node-width: 1.35;
}
.reader .pele-flowchart [data-label] {
  --pele-bg: none;
}
```

| CSS 变量 | 控制范围 |
| --- | --- |
| `--pele-bg` | 画布和边标注的底色 |
| `--pele-fg` | 标题、节点文字和普通标注 |
| `--pele-surface`、`--pele-border` | 节点和分组的填充、常规描边 |
| `--pele-node-width` | 节点描边宽度 |
| `--pele-line` | 普通连线和箭头 |
| `--pele-feedback` | 反馈起点描边、回线、箭头和标注 |
| `--pele-feedback-dash` | 回线的 `stroke-dasharray`，例如 `none` 或 `4 4` |

引擎在[排版前测量文本](../src/text.ts)。外部 CSS 改变字体或字号后，已经计算出的换行、节点尺寸和走线保持原样。

## 单图覆盖与导出

每个属性按 **Mermaid 显式样式 → 宿主 CSS 变量 → 浅色或深色主题默认值** 取值。例如下面的 `linkStyle` 单独指定了回线和箭头的颜色，标注仍跟随宿主的 `--pele-feedback`。要同时指定标注颜色，可加上 `color:#246480`。

```mermaid
flowchart LR
  A --> B
  B -.->|重试| A
  linkStyle 1 stroke:#246480
```

`style`、`classDef` 和 `linkStyle` 指定的属性直接写入 SVG。宿主用 CSS 变量提供默认值时保留这层优先级。直接写 `stroke` 或 `fill` 的样式表规则会覆盖相应的 SVG 展示属性。

独立 SVG 和 `<img>` 有自己的样式环境。导出时把主题规则写进 SVG 的 `<style>`，将宿主变量的当前值写到 SVG 根元素上。规则要能从 `.pele-flowchart` 开始匹配，去掉示例中的 `.reader` 前缀。可参考 ycant 的[主题样式表](https://github.com/yceachan/ycant/blob/main/src/flowchart.css)和[导出实现](https://github.com/yceachan/ycant/blob/main/src/output.ts)。
