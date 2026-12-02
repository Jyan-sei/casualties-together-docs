import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const root = path.join(fileURLToPath(import.meta.url), "..", "..");
const dist = path.join(root, ".vitepress", "dist");
const out = path.join(root, "docs-bundle.zip");

if (!fs.existsSync(dist)) {
  console.error("Run npm run build first.");
  process.exit(1);
}

if (fs.existsSync(out)) fs.unlinkSync(out);

const isWin = process.platform === "win32";
if (isWin) {
  execSync(
    `powershell -NoProfile -Command "Compress-Archive -Path '${dist}\\*' -DestinationPath '${out}' -Force"`,
    { stdio: "inherit", cwd: root }
  );
} else {
  execSync(`zip -r -q "${out}" .`, { stdio: "inherit", cwd: dist });
}

console.log("Wrote", out);