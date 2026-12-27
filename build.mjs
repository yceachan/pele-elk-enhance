import { copyFileSync } from "node:fs";
copyFileSync("node_modules/elkjs/lib/elk-worker.min.js", "dist/elk-worker.js");
copyFileSync("node_modules/elkjs/LICENSE.md", "dist/ELK-LICENSE.md");
