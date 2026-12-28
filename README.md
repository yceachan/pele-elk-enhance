# pele-elk-enhance

在浏览器里把 Mermaid 源码渲染成 SVG。专为编辑器和文档站设计，提供紧凑的流程图布局、实时更新接口和 TypeScript 类型。

## Background

写一张「编译 → 检查 → 修正 → 重新编译」的流程图时，读者通常沿主线往下看，只在检查失败时沿回线返回。把所有连线挤到节点之间，图就容易撑出正文栏，缩小整张图又会让文字难读。

pele-elk-enhance 用 [Pele](https://www.npmjs.com/package/pele) 解析 Mermaid，按实际字体测量标签，再把主线和回线分开交给 [ELK](https://github.com/kieler/elkjs) 做正交布局。纵向流程图优先从右侧回绕，横向图优先从下方回绕。布局在 Web Worker 中运行。

## Features

- 流程图支持四个方向、嵌套子图、公式和多条回线。时序图等其他图型按需加载 Pele 渲染器。
- 每个图块独立更新。输入未完成时保留上一次成功的图，过期的渲染结果会被丢弃。
- 支持暗色主题、缩放和横向滚动。宽图首次显示时定位到首行节点，编辑后保留滚动位置。
- 图内禁用链接、外部图片和任意 HTML。宿主负责提取 Mermaid 围栏正文和呈现诊断。

### 流程图对比

四组示例取自 ea.kb.io 的技术笔记。每组使用同一段源码，在 Chromium 中分别用 Mermaid 11.16.1 默认配置和 pele-elk-enhance 0.1.4 渲染。两图按相同比例展示，节点字号均为 16 px。标注的宽高取自 SVG 原始尺寸，向上取整到像素。点击标题查看源码，点击图片放大。

**[红黑树删除修复](https://github.com/yceachan/yceachan.github.io/blob/405bad144719d2dc667165100515bd88946e9d06/docs/lang/algor/tree/rbtree.md?plain=1#L205-L217) · 横向回线**

沿主线从左往右读，遇到 Case 2 时需要回到起点重新判断。下半图用橙色标出这条回线，让它从主线下方绕回。图宽从 1439 px 减至 1167 px。

[![红黑树删除修复。上方为 Mermaid 默认布局，下方为 pele-elk-enhance，Case 2 的回线沿底部返回起点。](docs/comparisons/rb-delete.png)](docs/comparisons/rb-delete.png)

---

**[开发目标与方案复盘](https://github.com/yceachan/yceachan.github.io/blob/405bad144719d2dc667165100515bd88946e9d06/docs/Emb-Engineer-Kb/materials/In-Practice/Astra_一次VibeCoding中模型不对齐行为的沉淀复盘与谈心.md?plain=1#L120-L134) · 双重回线**

右图的两条橙色回线分别通向不同的起点。内侧回到「问题定义」，外侧回到「开发者的真实目标」。9 个节点和 10 条边保持不变，图高从 1046 px 降到 568 px。

[![开发复盘流程。左侧为 Mermaid 默认布局，右侧为 pele-elk-enhance，两条回线沿主线右侧分开布置。](docs/comparisons/review-loop.png)](docs/comparisons/review-loop.png)

---

<details>
<summary>更多对比 · LC3 编码的分支汇合与 Linux 同步机制的跨子图连线</summary>

**[LC3 音频编码](https://github.com/yceachan/yceachan.github.io/blob/405bad144719d2dc667165100515bd88946e9d06/docs/Protocol/Bluetooth/profiles/le_audio/codec/lc3_technical_details.md?plain=1#L14-L34) · 多路汇合**

音高分析、频谱量化和噪声估计的结果汇入熵编码。右图将三条入边分别接到绿色节点的上沿，图宽从 982 px 降到 550 px。

[![LC3 编码流程。左侧为 Mermaid 默认布局，右侧为 pele-elk-enhance，三条路径从不同端口进入熵编码节点。](docs/comparisons/lc3.png)](docs/comparisons/lc3.png)

---

**[用户态与内核态同步机制](https://github.com/yceachan/yceachan.github.io/blob/405bad144719d2dc667165100515bd88946e9d06/docs/MPUthings/虚拟化/进程通信IPC/semaphore/05-userspace-vs-kernel-api.md?plain=1#L20-L59) · 跨子图连线**

沿黄色的 `futex` 节点追踪一次有竞争的调用。上图中内核子图排在系统调用右侧，下图把用户态、运行库、系统调用和内核四个子图纵向排列，图宽从 1702 px 降到 748 px。

[![Linux 同步机制。上方为 Mermaid 默认布局，下方为 pele-elk-enhance，系统调用与内核中的 futex 节点上下相接。](docs/comparisons/futex.png)](docs/comparisons/futex.png)

</details>

---

### 浏览器接入

从 [GitHub Releases](https://github.com/yceachan/pele-elk-enhance/releases) 选择版本，将对应的 `.tgz` 附件地址交给包管理器。以 v0.1.4 为例，运行以下命令后，提交项目的 `package.json` 和锁文件即可。

```sh
npm install https://github.com/yceachan/pele-elk-enhance/releases/download/v0.1.4/pele-elk-enhance-0.1.4.tgz
```

在页面放置一个 `<figure id="diagram"></figure>`，将围栏内的源码传给 `mount`。

```ts
import { mount } from 'pele-elk-enhance'

const source = `flowchart TD
  A[编译] --> B{检查}
  B -->|通过| C[交付]
  B -->|失败| D[修正]
  D --> A`

const block = mount(document.querySelector<HTMLElement>('#diagram')!, source, {
  onError(error) {
    if (error) console.error(error.message)
  }
})
await block.ready
```

在编辑事件中调用 `await block.update(nextSource)`，成功显示新图时返回 `true`。首次解析失败会显示原文，错误信息也可从容器的 `data-error` 读取。用 `block.setZoom(1.2)` 放大图表，移除图块时调用 `block.destroy()`。一次性导出可直接导入 `render`，用 `await render(source)` 取得 `svg`、`width` 和 `height`。

打包器需保留 `new URL('./elk-worker.js', import.meta.url)` 对应的同源 Worker 资源。使用公式时安装 `katex` 并导入 `katex/dist/katex.min.css`。

在 Vite 开发模式下，把下面的配置加入 `vite.config.ts` 的配置对象。排除引擎本身可以保留 Worker 的相对路径，单独预构建 elkjs 的 CommonJS 入口可以让浏览器正确导入它。

```ts
optimizeDeps: {
  exclude: ['pele-elk-enhance'],
  include: ['pele-elk-enhance > elkjs/lib/elk-api.js'],
}
```

完整配置见 [ycant](https://github.com/yceachan/ycant/blob/main/vite.config.js)。

## Development

使用 Node.js 22，在仓库根目录运行以下命令。

```sh
npm ci
npx playwright install chromium
npm test
npm pack --dry-run
```

[公共 API](https://github.com/yceachan/pele-elk-enhance/blob/main/src/index.ts) 管理图块生命周期。[布局实现](https://github.com/yceachan/pele-elk-enhance/blob/main/src/graph.ts) 按边的声明顺序识别回线，调整声明顺序可能改变主线选择。[SVG 绘制](https://github.com/yceachan/pele-elk-enhance/blob/main/src/flow.ts) 支持矩形、菱形、圆、双圆、圆柱和体育场形，其余形状暂用矩形绘制。

维护者在干净的 `main` 分支执行 `just release`，默认递增补丁版本，也可用 `just release minor` 或指定版本。命令同步更新清单和锁文件，推送提交与版本标签。[Release 工作流](https://github.com/yceachan/pele-elk-enhance/blob/main/.github/workflows/release.yml) 通过浏览器测试后，用 `npm pack` 打包并将生成的 `.tgz` 附到对应的 GitHub Release。

## License

项目代码采用 [MIT](https://github.com/yceachan/pele-elk-enhance/blob/main/LICENSE)。随包分发的 elkjs Worker 采用 EPL-2.0，许可证位于 `dist/ELK-LICENSE.md`，来源见 [NOTICE](https://github.com/yceachan/pele-elk-enhance/blob/main/NOTICE)。
