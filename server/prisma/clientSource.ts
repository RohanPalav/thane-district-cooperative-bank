/**
 * Reads the website's built-in content straight from its source files for the one-time import,
 * so nothing has to be retyped. Constants are exposed by appending an export statement and
 * bundling the file with every non-data import replaced by an inert stub.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

export const clientRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../client");
const ASSET = /\.(png|jpe?g|webp|svg)$/i;

export async function readConstants<T = Record<string, any>>(file: string, names: string[]): Promise<T> {
  const full = path.join(clientRoot, "src", file);
  const source = readFileSync(full, "utf8");
  const hidden = names.filter((n) => !new RegExp(`export (const|function) ${n}\\b`).test(source));
  const result = await build({
    stdin: {
      contents: `${source}\nexport { ${hidden.join(", ")} };`,
      resolveDir: path.dirname(full),
      loader: "jsx",
    },
    bundle: true,
    write: false,
    format: "cjs",
    jsx: "transform",
    logLevel: "silent",
    plugins: [
      {
        name: "stubs",
        setup(b) {
          b.onResolve({ filter: /.*/ }, (args) => {
            if (ASSET.test(args.path)) return { path: path.resolve(args.resolveDir, args.path), namespace: "asset" };
            return { path: args.path, namespace: "stub" };
          });
          b.onLoad({ filter: /.*/, namespace: "asset" }, (args) => ({ contents: `module.exports = ${JSON.stringify(args.path)}`, loader: "js" }));
          b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({
            contents: "const stub = () => ({}); module.exports = new Proxy({ __esModule: false }, { get: (t, k) => (k in t ? t[k] : stub) });",
            loader: "js",
          }));
        },
      },
    ],
  });
  const module = { exports: {} as T };
  new Function("module", "exports", "React", result.outputFiles[0].text)(module, module.exports, { createElement: () => ({}), Fragment: null });
  return module.exports;
}
