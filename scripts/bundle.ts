/**
 * Bundles scripts/createRuntimeEnv.ts → createRuntimeEnv.cjs
 * Used in Docker build to produce a self-contained Node.js script.
 *
 * Run: pnpm bundle:runtime-env-script
 */
import { build } from "esbuild";
import path from "node:path";

const __dirname = import.meta.dirname;

await build({
  entryPoints: [path.resolve(__dirname, "./createRuntimeEnv.ts")],
  bundle: true,
  platform: "node",
  format: "cjs",
  outfile: path.resolve(__dirname, "../createRuntimeEnv.cjs"),
  external: [],
  logLevel: "info",
});

console.log("[bundle] createRuntimeEnv.cjs written");
