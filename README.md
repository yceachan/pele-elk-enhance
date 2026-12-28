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
