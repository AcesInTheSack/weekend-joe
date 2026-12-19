import { readdir, readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve("art-b64");

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full)));
    else if (entry.name.endsWith(".b64part")) files.push(full);
  }
  return files;
}

const parts = await walk(root);
const groups = new Map();
for (const file of parts) {
  const rel = path.relative(root, file);
  const target = rel.slice(0, rel.lastIndexOf(path.sep));
  const list = groups.get(target) ?? [];
  list.push(file);
  groups.set(target, list);
}

for (const [target, files] of groups) {
  files.sort();
  const b64 = (await Promise.all(files.map((file) => readFile(file, "utf8")))).join("");
  const out = path.resolve("public", target);
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, Buffer.from(b64, "base64"));
  console.log("wrote", path.relative(process.cwd(), out));
}
