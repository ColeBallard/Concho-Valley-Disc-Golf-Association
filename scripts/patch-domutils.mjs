import fs from "node:fs";
import path from "node:path";

const marker = 'export { isTag, isText } from "domhandler";';

function walk(dir, found = []) {
  if (!fs.existsSync(dir)) return found;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === ".bin") continue;
      walk(full, found);
    } else if (entry.name === "package.json" && path.basename(dir) === "domutils") {
      found.push(dir);
    }
  }
  return found;
}

for (const dir of walk("node_modules")) {
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
  if (pkg.version !== "4.1.2") continue;
  const index = path.join(dir, "dist", "index.js");
  if (!fs.existsSync(index)) continue;
  const text = fs.readFileSync(index, "utf8");
  if (!text.includes(marker)) {
    fs.appendFileSync(index, "\n" + marker + "\n");
  }
  const dts = path.join(dir, "dist", "index.d.ts");
  if (fs.existsSync(dts)) {
    const types = fs.readFileSync(dts, "utf8");
    if (!types.includes(marker)) fs.appendFileSync(dts, "\n" + marker + "\n");
  }
}
