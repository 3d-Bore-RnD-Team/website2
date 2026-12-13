import { readFileSync } from "node:fs";
import { join } from "node:path";

export const tokensCssPath = "src/ui/tokens/tokens.css";
export const tokensTsPath = "src/ui/tokens/tokens.ts";

interface TokenFile {
  readonly color: Readonly<Record<string, string>>;
  readonly theme?: Readonly<Record<string, string>>;
  readonly size?: Readonly<Record<string, string>>;
}

const tsKey = (name: string): string => (/^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name));

export const generateAt = (root: string): { readonly css: string; readonly ts: string } => {
  const tokens = JSON.parse(readFileSync(join(root, "design/tokens.json"), "utf8")) as TokenFile;
  const css = [":root {"];
  const ts = ["export const tokens = {"];
  for (const [name, value] of Object.entries(tokens.color)) {
    css.push(`  --color-${name}: ${value};`);
    ts.push(`  ${tsKey(name)}: "var(--color-${name})",`);
  }
  for (const [name, value] of Object.entries(tokens.theme ?? {})) {
    css.push(`  --${name}: ${value};`);
    ts.push(`  ${tsKey(name)}: "var(--${name})",`);
  }
  for (const [name, value] of Object.entries(tokens.size ?? {})) {
    css.push(`  --size-${name}: ${value};`);
    ts.push(`  ${tsKey(`size-${name}`)}: "var(--size-${name})",`);
  }
  css.push("}", "");
  ts.push("} as const;", "");
  return { css: css.join("\n"), ts: ts.join("\n") };
};
