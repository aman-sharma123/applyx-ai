import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const workingDirectory = fileURLToPath(new URL("..", import.meta.url));
const environment = { ...process.env, APPLYX_E2E_TESTS: "true" };
const playwrightArgs = process.argv.slice(2);
const commands = [
  [
    fileURLToPath(import.meta.resolve("next/dist/bin/next")),
    "build",
    "--webpack",
  ],
  [
    fileURLToPath(import.meta.resolve("@playwright/test/cli")),
    "test",
    ...playwrightArgs,
  ],
];

for (const [entryPoint, ...args] of commands) {
  const result = spawnSync(process.execPath, [entryPoint, ...args], {
    cwd: workingDirectory,
    env: environment,
    stdio: "inherit",
  });

  if (result.error) {
    console.error("Could not start the browser test command.");
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}
