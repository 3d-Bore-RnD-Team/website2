import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { generateAt, tokensCssPath, tokensTsPath } from "./generate.ts";

const root = process.cwd();
const generated = generateAt(root);
for (const [path, contents] of [
  [tokensCssPath, generated.css],
  [tokensTsPath, generated.ts],
] as const) {
  const full = join(root, path);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, contents);
}
