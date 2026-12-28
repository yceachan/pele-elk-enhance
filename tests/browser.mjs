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
  const result = await page.evaluate(async () => {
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
  });
  assert.deepEqual(
    result,
    result.map(() => true),
  );
  console.log(result.length, "browser checks passed");
} finally {
  await browser.close();
  server.close();
}
