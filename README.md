# pele-elk-enhance

面向工程笔记的浏览器 ESM 图表包。直接传入 Mermaid 围栏内的正文。Flowchart 使用 Pele 解析和 ELK 正交布局，其余图型按需加载 Pele。Markdown、文件读取及导航由宿主管理。

## 构建与接入

使用 Node 22，执行 `npm ci && npm run build && npm pack`。宿主用 `npm install ./pele-elk-enhance-0.1.3.tgz` 安装构建包。开发时在 Vite 的 `optimizeDeps.exclude` 中加入包名，保留相对 worker URL。部署时让打包器处理 `new URL('./elk-worker.js', import.meta.url)`，使用同源 Worker。含公式的文档加载 KaTeX 样式。

```ts
import { mount, render } from 'pele-elk-enhance'
import 'katex/dist/katex.min.css'

const block = mount(document.querySelector('figure')!, 'graph LR\nA --> B', {
  onError(error) { console.log(error?.message ?? 'ready') }
})
await block.ready
await block.update('graph LR\nA --> B --> C --> A', { theme: 'dark' })
block.setZoom(1.2)
const { svg, width, height } = await render('graph TD\nA --> B')
block.destroy()
```

每个挂载实例独立保留最近可用的图。更新成功返回 true，失败与过期返回 false。解析错误通过回调和 data-error 提供。首次错误显示纯文本，宿主负责源码编辑。窄容器首次显示时定位首行节点，后续更新保留水平滚动位置，缩放只改变显示尺寸。链接、远程图片和任意 HTML 在图中禁用。

## 布局

[graph.ts](src/graph.ts) 按声明顺序建立无环骨架，检查合并同源反馈的机会。扁平图按拓扑顺序使用 MODEL_ORDER，纵向回线走右侧，横向走底部。复合图在布局时反向提交反馈边，绘制时恢复箭头。子图边界端口自由，叶节点按方向约束端口。反馈选择属于启发式，同一环路有多种合理读法。

[text.ts](src/text.ts) 用实际字体测量换行与公式。[header.ts](src/header.ts) 按入线位置为组名选空隙。[flow.ts](src/flow.ts) 把局部坐标转换到画布，修正菱形和圆形的落点。支持常见矩形、菱形、圆、双圆、圆柱和体育场形节点，其他形状目前采用矩形。样式支持颜色、线宽与虚线，动画和任意 CSS 不执行。

## 验证

执行 `npx playwright install chromium && npm test`，覆盖方向、多环、换序、嵌套、错误恢复、隔离和窄视口。CI 仅使用合成输入。

项目代码采用 [MIT](LICENSE)。第三方组件见 [NOTICE](NOTICE)。
