import { chromium } from "playwright";
import { build } from "esbuild";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import assert from "node:assert/strict";
const entry = await build({
  entryPoints: ["dist/index.js"],
  format: "esm",
  bundle: true,
  write: false,
});
const server = createServer((req, res) => {
  res.setHeader(
    "Content-Type",
    req.url === "/" ? "text/html" : "text/javascript",
  );
  res.end(
    req.url === "/"
      ? '<meta charset=utf-8><div id="a"></div><div id="b"></div>'
      : req.url === "/elk-worker.js"
        ? readFileSync("dist/elk-worker.js")
        : entry.outputFiles[0].contents,
  );
}).listen(0, "127.0.0.1");
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 310, height: 680 } });
  await page.goto("http://127.0.0.1:" + server.address().port);
  const pageFault = readFileSync("tests/page-fault.mmd", "utf8");
  const result = await page.evaluate(async (pageFault) => {
    const { mount, render } = await import("/index.js");
    const a = document.querySelector("#a"),
      b = document.querySelector("#b");
    let error;
    const cycle =
      "flowchart TD\ninput-->compile\nparams-->compile\ncompile-->ir\nir-->check\nparams-->check\nclock-->check\nir-->route\nroute-->delay\ndelay-->check\ncheck-->fix\nfix-->compile\nfix-->route";
    const first = mount(a, cycle, { onError: (e) => (error = e) });
    const second = mount(b, 'graph LR\nA["bad');
    const results = [];
    results.push(await first.ready, !(await second.ready), !!b.dataset.error);
    for (const source of [
      cycle,
      cycle.replace("delay-->check\n", "") + "\ndelay-->check",
    ]) {
      results.push(await first.update(source));
      const rect = (n) =>
        a.querySelector('[data-node="' + n + '"]').getBoundingClientRect();
      const wires = [...a.querySelectorAll("[data-feedback=true]")];
      results.push(
        rect("check").top > rect("delay").bottom,
        wires.length === 2,
        wires.every((w) => w.dataset.from === "fix"),
        a.querySelectorAll("[data-edge]").length === 12,
      );
    }
    const svg = a.querySelector("svg");
    results.push(
      !(await first.update("graph TD\nA[")),
      !!error,
      svg === a.querySelector("svg"),
    );
    const old = first.update("graph LR\nA-->B");
    const newer = first.update("graph LR\nX-->Y-->Z-->X");
    results.push(
      !(await old),
      await newer,
      !error,
      !!a.querySelector("[data-node=X]"),
    );
    first.setZoom(2);
    results.push(a.firstChild.scrollWidth > a.clientWidth);
    for (const dir of ["LR", "RL", "TD", "BT"]) {
      const r = await render(
        "flowchart " + dir + "\nA[Start] -->|go| B{Gate}\nB <--> C\nC -.-> A",
      );
      b.innerHTML = r.svg;
      const [x, y] = ["A", "B"].map((k) =>
        b.querySelector("[data-node=" + k + "]").getBoundingClientRect(),
      );
      results.push(
        {
          LR: x.right < y.left,
          RL: y.right < x.left,
          TD: x.bottom < y.top,
          BT: y.bottom < x.top,
        }[dir],
        !!b.querySelector("[marker-start]"),
      );
    }
    const group = await render(
      "graph TD\nsubgraph outer\nsubgraph inner\nA --> B\nend\nend\nB -->|bridge| C\nC --> A",
    );
    b.innerHTML = group.svg;
    results.push(
      b.querySelectorAll("[data-group]").length === 2,
      [...b.querySelectorAll("polyline")].every((e) =>
        [...e.points].every(
          (p, i) =>
            !i ||
            Math.abs(p.x - e.points[i - 1].x) < 0.01 ||
            Math.abs(p.y - e.points[i - 1].y) < 0.01,
        ),
      ),
    );
    const memory = await render(pageFault);
    b.innerHTML = memory.svg;
    const box = (id) => b.querySelector('[data-node="' + id + '"]').getBBox();
    const cx = (id) => box(id).x + box(id).width / 2;
    const cy = (id) => box(id).y + box(id).height / 2;
    const route = (from, to) => [
      ...b.querySelector('[data-from="' + from + '"][data-to="' + to + '"]')
        .points,
    ];
    const path = ["PF", "PT", "MMU", "RAM"];
    const back = route("MMU", "PF");
    const middle = b.querySelector("[data-group=L2]").getBBox();
    const wire = back.find((p) => p.x > middle.x + middle.width);
    results.push(
      cy("PF") === cy("VMA") && cx("PF") < cx("VMA"),
      cy("CTX") === cy("MMU") && cx("CTX") < cx("MMU"),
      path.every((id) => cx(id) === cx("PF")),
      path
        .slice(1)
        .every(
          (id, i) => route(path[i], id).length === 2 && cy(id) > cy(path[i]),
        ),
      !!wire &&
        back[0].y === box("MMU").y &&
        back.at(-1).y === box("PF").y + box("PF").height,
      b.querySelectorAll("[data-label]").length === 5,
      [...b.querySelectorAll("[data-group] > text")]
        .slice(1)
        .every((t) => t.getBBox().x + t.getBBox().width < cx("PF")),
      b.querySelector("[data-node=MMU]").textContent ===
        "MMU 查表翻译与 TLB 缓存",
      // Keep the compact version below the old 733 x 790 at the same font size.
      memory.height < 650 && memory.width < 733,
    );
    const paint = (selector) => getComputedStyle(b.querySelector(selector));
    const loop = "[data-feedback=true]";
    results.push(
      paint(loop).stroke === "rgb(172, 86, 31)",
      paint(".pele-feedback[data-label] text").fill === "rgb(36, 57, 70)",
    );
    b.style.setProperty("--pele-feedback", "#a45d47");
    b.style.setProperty("--pele-feedback-dash", "none");
    const accent = "rgb(164, 93, 71)";
    results.push(
      paint(".pele-flowchart [data-node=MMU].pele-feedback > g").stroke ===
        accent,
      paint(loop).stroke === accent,
      paint(loop).strokeDasharray === "none",
      paint("marker.pele-feedback").fill === accent,
      paint(".pele-feedback[data-label] text").fill === accent,
      paint("[data-label]:not(.pele-feedback) text").fill !== accent,
    );
    b.innerHTML = (
      await render(
        `graph LR
A --> B
B -.->|retry| A
classDef custom stroke:#123456
class B custom
style B fill:#abcdef
linkStyle 1 stroke:#007788,color:#224466,stroke-dasharray:2 3`,
        { theme: "dark" },
      )
    ).svg;
    results.push(
      paint("[data-node=B] > g").stroke === "rgb(18, 52, 86)",
      paint("[data-node=B] > g").fill === "rgb(171, 205, 239)",
      paint(loop).stroke === "rgb(0, 119, 136)",
      paint(loop).strokeDasharray === "2px, 3px",
      paint("marker.pele-feedback").fill === "rgb(0, 119, 136)",
      paint(".pele-feedback[data-label] text").fill === "rgb(34, 68, 102)",
    );
    // Screen order differs from both declaration order and arrow direction.
    // The middle group also has distinct entry and exit nodes.
    for (const dir of ["RL", "LR", "BT"]) {
      const horizontal = dir !== "BT";
      const source = `flowchart ${dir}
subgraph last
direction ${horizontal ? "TD" : "LR"}
C --> Z
end
subgraph middle
B --> D
end
subgraph first
A
end
A -->|send| B
D --> C
C -.->|retry| A`;
      b.innerHTML = (await render(source)).svg;
      const axis = horizontal ? cy : cx,
        along = horizontal ? cx : cy;
      const ids = ["A", "B", "D", "C"];
      const ret = route("C", "A");
      const attr = horizontal ? "x" : "y";
      results.push(
        ids.every((id) => axis(id) === axis("A")),
        ids
          .slice(1)
          .every((id, i) =>
            dir === "LR"
              ? along(id) > along(ids[i])
              : along(id) < along(ids[i]),
          ),
        along("Z") === along("C") && axis("Z") > axis("C"),
        Math.abs(ret[0][attr] - along("C")) <
          Math.abs(ret[0][attr] - along("A")),
      );
    }
    const word = "W".repeat(36);
    const long = await render('graph TD\nA["' + word + '？"]');
    b.innerHTML = long.svg;
    results.push(
      b.querySelector("[data-node=A] text").textContent === word + "？",
    );
    const narrow = document.createElement("div");
    narrow.style.width = "105px";
    document.body.append(narrow);
    const fan =
      "graph TD\nRoot-->A[Left Branch]\nRoot-->B[Middle Branch]\nRoot-->C[Right Branch]";
    const wide = mount(narrow, fan);
    await wide.ready;
    const start = narrow
      .querySelector("[data-node=Root]")
      .getBoundingClientRect();
    const column = narrow.getBoundingClientRect();
    results.push(start.left >= column.left && start.right <= column.right);
    narrow.firstChild.scrollLeft = 25;
    await wide.update(fan.replace("Left", "Changed"));
    results.push(narrow.firstChild.scrollLeft === 25);
    wide.destroy();
    const hostile = await render(
      'flowchart LR\nA["<img src=x onerror=alert(1)>"] --> B\nclick A "https://example.org"',
    );
    b.innerHTML = hostile.svg;
    results.push(!b.querySelector("a,img,image,script,[onerror]"));
    const sequence =
      "sequenceDiagram\n autonumber\n A->>B: hello\n Note over B: received";
    for (const theme of ["light", "dark"]) {
      results.push(await first.update(sequence, { theme }));
      first.setZoom(1.5);
      const style = (selector) => getComputedStyle(a.querySelector(selector));
      results.push(
        style(".pele-lifeline").stroke !== "none",
        style(".pele-message path").stroke !== "none",
        style(".pele-actor rect").fill !== style(".pele-actor text").fill,
        style(".pele-note rect").fill !== style(".pele-note text").fill,
        style(".pele-sequence-number text").fill !==
          style(".pele-sequence-number rect").fill,
      );
    }
    const pending = first.update(cycle);
    first.destroy();
    second.destroy();
    results.push(!(await pending), !a.firstChild);
    return results;
  }, pageFault);
  assert.deepEqual(
    result,
    result.map(() => true),
  );
  console.log(result.length, "browser checks passed");
} finally {
  await browser.close();
  server.close();
}
