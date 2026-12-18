// Runs Next.js. On Windows, Application Control on this machine blocks the
// native compiler (.node file), so there we point Next at its WebAssembly build
// and use webpack. Everywhere else (Vercel, Linux, Mac) Next runs normally.
// Usage: node scripts/next.mjs dev|build|start
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const win = process.platform === "win32";
const env = { ...process.env };
const args = process.argv.slice(2);
if (win) {
  env.NEXT_TEST_WASM_DIR = path.join(root, "node_modules/@next/swc-wasm-nodejs");
  if (args[0] === "dev" || args[0] === "build") args.push("--webpack");
}

const child = spawn(process.execPath, [path.join(root, "node_modules/next/dist/bin/next"), ...args], { stdio: "inherit", env, cwd: root });
child.on("exit", (code) => process.exit(code ?? 0));
