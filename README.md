# pele-elk-enhance

浏览器端 Mermaid 渲染引擎：Pele 解析 + ELKjs Web Worker 正交布局 + 实时增量挂载，带完整 TypeScript 类型。

[![v0.1.4](https://img.shields.io/badge/v0.1.4-123f43?style=flat-square)](https://github.com/yceachan/pele-elk-enhance/releases)
![ESM + Worker](https://img.shields.io/badge/ESM%20%C2%B7%20ELK%20Worker-2b5b63?style=flat-square)
[![MIT / EPL-2.0 Worker](https://img.shields.io/badge/MIT%20%2F%20EPL--2.0%20Worker-6dd9a0?style=flat-square)](LICENSE)

[Releases](https://github.com/yceachan/pele-elk-enhance/releases) · [CI](https://github.com/yceachan/pele-elk-enhance/actions/workflows/check.yml) · [宿主示例 ycant](https://github.com/yceachan/ycant)

## BG

技术文档里的流程图多带回绕闭环和多层子图。Mermaid 默认布局把回线和主线搅在一起，在单栏文章里不是横向撑爆到 1400–1700 px，就是整图缩到字看不清；放进实时编辑器敲源码，语法还没打完图块就闪白。

**pele-elk-enhance** 为编辑器与静态文档站而生（最初驱动 [ycant](https://github.com/yceachan/ycant) 与 [ea.kb.io](https://yceachan.github.io/)），核心就做四件事：

- **主线走直，回线靠边**：[Pele](https://www.npmjs.com/package/pele) 解析语法，按声明顺序拆出反馈回线，交给 Web Worker 中的 [ELKjs](https://github.com/kieler/elkjs) 做正交分层——纵向图从右绕回，横向图从下绕回，自动避让子图标题并贴合节点轮廓。
- **按真实字体测宽**：等 `document.fonts.ready` 后用 Canvas 测中英文（含标点避头尾），遇 `$$...$$` 按需用 KaTeX 真实渲染盒测宽高，不再拍脑袋估算。
- **实时编辑不闪白**：`mount()` 每块独立版本号——半截语法出错时保留上一版可用 SVG，乱序返回的旧布局直接丢弃；宽图首次定位于首行节点，重绘保留手动滚动位置。
- **默认安全 + 全图型兜底**：时序图等非流程图按需懒加载 Pele 并经 DOMPurify 清理；禁用图内 `<a>`、外部 `<image>` 与任意 HTML，围栏解析与错误 UI 留给宿主。

### 实测对比（Mermaid 11.16.1 默认 vs pele-elk-enhance 0.1.4）

四组源码取自 [ea.kb.io](https://yceachan.github.io/)，Chromium 同比例渲染，节点字号统一 `16 px`，点击标题看源码，点击图片放大。

| 案例 | 难点 | Mermaid 默认 | pele-elk-enhance | 变化 |
| --- | --- | --- | --- | --- |
| [红黑树删除修复](https://github.com/yceachan/yceachan.github.io/blob/405bad144719d2dc667165100515bd88946e9d06/docs/lang/algor/tree/rbtree.md?plain=1#L205-L217) | 横向回线 | 宽 `1439 px` | 宽 `1167 px` | **-18.9%** |
| [开发目标与方案复盘](https://github.com/yceachan/yceachan.github.io/blob/405bad144719d2dc667165100515bd88946e9d06/docs/Emb-Engineer-Kb/materials/In-Practice/Astra_一次VibeCoding中模型不对齐行为的沉淀复盘与谈心.md?plain=1#L120-L134) | 双重回线 | 高 `1046 px` | 高 `568 px` | **-45.7%** |
| [LC3 音频编码](https://github.com/yceachan/yceachan.github.io/blob/405bad144719d2dc667165100515bd88946e9d06/docs/Protocol/Bluetooth/profiles/le_audio/codec/lc3_technical_details.md?plain=1#L14-L34) | 多路汇合 | 宽 `982 px` | 宽 `550 px` | **-44.0%** |
| [Linux 同步机制](https://github.com/yceachan/yceachan.github.io/blob/405bad144719d2dc667165100515bd88946e9d06/docs/MPUthings/虚拟化/进程通信IPC/semaphore/05-userspace-vs-kernel-api.md?plain=1#L20-L59) | 跨子图连线 | 宽 `1702 px` | 宽 `748 px` | **-56.1%** |

**红黑树删除修复 · 横向回线**（Case 2 橙色回线沿主线下方绕回，`1439 px → 1167 px`）

[![红黑树删除修复](docs/comparisons/rb-delete.png)](docs/comparisons/rb-delete.png)

**开发目标与方案复盘 · 双重回线**（两条回线沿右侧分层回流，`1046 px → 568 px`）

[![开发目标与方案复盘](docs/comparisons/review-loop.png)](docs/comparisons/review-loop.png)

<details>
<summary>更多对比 · LC3 音频编码 &amp; Linux futex 跨子图</summary>

**LC3 音频编码 · 多路汇合**（三条支路从独立端口汇入熵编码，`982 px → 550 px`）

[![LC3 音频编码](docs/comparisons/lc3.png)](docs/comparisons/lc3.png)

**用户态与内核态同步机制 · 跨子图连线**（四层子图纵向贯通 `futex`，`1702 px → 748 px`）

[![Linux 同步机制](docs/comparisons/futex.png)](docs/comparisons/futex.png)

</details>

## Getting Start

### 安装与接入

从 [GitHub Releases](https://github.com/yceachan/pele-elk-enhance/releases) 直接安装带浏览器测试的 `.tgz`（以 `v0.1.4` 为例）：

```sh
npm install https://github.com/yceachan/pele-elk-enhance/releases/download/v0.1.4/pele-elk-enhance-0.1.4.tgz
```

```ts
import { mount, render } from "pele-elk-enhance";

// 1) 实时挂载（编辑器场景）
const block = mount(document.querySelector<HTMLElement>("#diagram")!, source, {
  theme: "light", // "light" | "dark"
  onError(err) {
    if (err) console.error(err.message);
  },
});
await block.ready;
await block.update(nextSource); // 成功显示新图返回 true；出错保留旧 SVG 并写 data-error
block.setZoom(1.2);
block.destroy();

// 2) 一次性输出 SVG（静态导出）
const { svg, width, height } = await render(source, { theme: "dark" });
```

- 含公式时安装 `katex` 并引入 `katex/dist/katex.min.css`。
- 打包器需保留 `new URL("./elk-worker.js", import.meta.url)` 同源 Worker。**Vite** 开发模式加以下配置（完整示例见 [ycant/vite.config.js](https://github.com/yceachan/ycant/blob/main/vite.config.js)）：

```ts
optimizeDeps: {
  exclude: ["pele-elk-enhance"],
  include: ["pele-elk-enhance > elkjs/lib/elk-api.js"],
}
```

### 本地开发与发版

Node.js 22：

```sh
npm ci
npx playwright install chromium
npm test             # tsc + 拷贝 Worker + Playwright 真实浏览器测试
npm pack --dry-run   # 检查发布产物
```

干净 `main` 分支上运行 `just release`（或 `just release minor` / 指定版本号）原子推送提交与 tag，[Release 工作流](.github/workflows/release.yml) 验测后自动打包 `.tgz` 挂到 GitHub Release。

## Layout

```text
Mermaid 源码 ──┬── flowchart ──► Pele parse ──► Canvas/KaTeX 测宽 (text.ts)
               │                   ──► 回线拆解 & ELK 建图 (graph.ts) ──► ELK Worker
               │                   ──► 标题避让 (header.ts) ──► 轮廓贴合 SVG (flow.ts)
               └── 其他图型  ──► Pele 懒加载渲染 ──► DOMPurify 清洗 (index.ts)
```

```text
.
├── src/
│   ├── index.ts              # mount / render 公共 API、图型分发、DOMPurify 与暗色变量
│   ├── graph.ts              # 按边声明顺序识别回线、共享回流通道优化、ELK 分层建图
│   ├── series.ts             # 串联子图的独立布局、跨组主轴对齐与回线布线
│   ├── flow.ts               # ELK Worker 调度、图形轮廓端点贴合与 SVG 绘制
│   ├── text.ts               # Canvas 字体测量、CJK 标点避头尾、KaTeX 公式测量
│   └── header.ts             # 子图标题与跨边碰撞检测，自适应重排（最多 3 轮）
├── tests/browser.mjs         # Playwright Chromium 布局/回线/暗色/竞态测试
├── docs/comparisons/         # 4 组与 Mermaid 默认布局的实测对比图
├── build.mjs                 # 拷贝未修改的 elk-worker.min.js 与 ELK-LICENSE.md 到 dist/
├── justfile                  # just release 原子发版入口
└── NOTICE                    # 上游来源与第三方许可声明
```

以[缺页处理图](tests/page-fault.mmd)为例，去掉回线后，四个顶层子图串成一条路径。引擎在一次 Worker 调用中按各组的 `direction` 独立排版，再把 `PF → PT → MMU → RAM` 对齐，让回线从页表组外侧绕回。横排节点和边标签可以按词换行，显式换行保持原样。

分组路径允许一条沿主线端点返回的跨组回线。遇到嵌套、跨组分叉、进出口错位或组内元素挡住连线时，ELK 联合求解各组和跨组连线。

> 边界：`graph.ts` 按边声明顺序判回线，调整顺序可能影响主线选择；`flow.ts` 原生绘制矩形、圆角、菱形、圆、双圆、圆柱、体育场形，其余暂回退矩形。

## License

[MIT](LICENSE) © 2026 [yceachan](https://github.com/yceachan).

随包分发的 `dist/elk-worker.js` 采用 EPL-2.0（`dist/ELK-LICENSE.md`），上游与依赖来源见 [NOTICE](NOTICE)。
