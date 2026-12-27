import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { test } from "node:test";

/**
 * O funcție exportată dintr-un fișier „use client” nu poate fi chemată pe server:
 * TypeScript și `next build` nu văd nimic, dar pagina cade când ajunge la ea (așa au
 * căzut Clienți și Furnizori). Pornim din paginile și acțiunile de server, urmăm
 * importurile până la primul „use client” și cerem să vină de acolo doar componente.
 */
const sources = new Map(
  readdirSync("src", { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file) && !/generated|__tests__/.test(file))
    .map((file) => [join("src", file), readFileSync(join("src", file), "utf8")]),
);
const isClient = (file: string) => /^\s*["']use client["']/m.test(sources.get(file)!.slice(0, 400));

function resolve(from: string, spec: string) {
  if (!/^(@\/|\.)/.test(spec)) return null;
  const base = spec.startsWith("@/") ? join("src", spec.slice(2)) : normalize(join(dirname(from), spec));
  const file = [`${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")].find((path) => existsSync(path));
  return file && sources.has(file) ? file : null;
}

test("serverul nu cheamă funcții din fișiere „use client”", () => {
  const queue = [...sources.keys()].filter(
    (file) => !isClient(file) && /\/(page|layout|route|loading|not-found|default|actions|document-actions)\.tsx?$/.test(file),
  );
  const seen = new Set<string>();
  const wrong: string[] = [];
  for (let file = queue.pop(); file; file = queue.pop()) {
    if (seen.has(file)) continue;
    seen.add(file);
    const source = sources.get(file)!;
    for (const [, names, spec] of source.matchAll(/import\s+(?!type\s)([^;]*?)\s+from\s+["']([^"']+)["']/g)) {
      const target = resolve(file, spec);
      if (!target) continue;
      if (!isClient(target)) {
        queue.push(target);
        continue;
      }
      for (const name of names.replace(/type\s+\w+/g, "").match(/\b[a-z]\w*\b/g) ?? []) {
        if (name !== "as" && new RegExp(`\\b${name}\\s*\\(`).test(source)) wrong.push(`${file}: ${name}() din ${target}`);
      }
    }
  }
  assert.ok(seen.size > 100, "scanarea trebuie să ajungă la paginile CRM-ului");
  assert.deepEqual(wrong, []);
});
