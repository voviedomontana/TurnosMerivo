// Builds a synthetic copy only. No .env, private artifacts or cloud account is copied.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import path from "node:path";

const root = process.cwd();
const linux = process.argv.includes("--linux");
const production = process.argv.includes("--production");
if (
  process.argv
    .slice(2)
    .some((argument) => !["--linux", "--production"].includes(argument))
)
  throw Error("Unsupported option");
const outputRoot = path.resolve(root, "test-results", "netlify-build");
const directory = path.resolve(outputRoot, randomUUID());
if (path.dirname(directory) !== outputRoot)
  throw Error("Unsafe build directory");
mkdirSync(directory, { recursive: true });
for (const name of [
  "package.json",
  "package-lock.json",
  "next.config.ts",
  "netlify.toml",
  "tsconfig.json",
  "postcss.config.mjs",
  "src",
  "public",
  "scripts/netlify-build-guard.mjs",
]) {
  const destination = path.join(directory, name);
  mkdirSync(path.dirname(destination), { recursive: true });
  cpSync(path.join(root, name), destination, { recursive: true });
}
const env = {};
for (const name of [
  "PATH",
  "Path",
  "ComSpec",
  "SYSTEMROOT",
  "SystemRoot",
  "WINDIR",
  "TEMP",
  "TMP",
  "USERPROFILE",
  "APPDATA",
  "LOCALAPPDATA",
  "HOME",
])
  if (process.env[name]) env[name] = process.env[name];
for (const line of readFileSync(path.join(root, ".env.example"), "utf8").split(
  /\r?\n/,
)) {
  const match = /^([A-Z][A-Z0-9_]*)=/.exec(line);
  if (match) env[match[1]] = "";
}
Object.assign(env, {
  NEXT_TELEMETRY_DISABLED: "1",
  NETLIFY_TELEMETRY_DISABLED: "1",
  CI: "true",
  NETLIFY: "true",
  CONTEXT: "branch-deploy",
  BRANCH: "codex/netlify-readiness",
  PULL_REQUEST: "false",
  REVIEW_ID: "",
  SITE_ID: "79000000-0000-4000-8000-000000000001",
  NETLIFY_SITE_ID: "79000000-0000-4000-8000-000000000001",
  PUBLIC_BOOKING_NETLIFY_SITE_ID: "79000000-0000-4000-8000-000000000001",
  PUBLIC_BOOKING_ENVIRONMENT: "staging",
  PUBLIC_BOOKING_NETWORK_MODE: "netlify-direct",
  PUBLIC_BOOKING_ORIGIN:
    "https://codex-netlify-readiness--merivo-fixture.netlify.app",
  DEPLOY_PRIME_URL:
    "https://codex-netlify-readiness--merivo-fixture.netlify.app",
});
if (production)
  Object.assign(env, {
    CONTEXT: "production",
    BRANCH: "codex/production-readiness",
    PUBLIC_BOOKING_ENVIRONMENT: "production",
    PUBLIC_BOOKING_ORIGIN: "https://merivo-production-fixture.netlify.app",
    URL: "https://merivo-production-fixture.netlify.app",
    DEPLOY_PRIME_URL: "https://merivo-production-fixture.netlify.app",
    SUPABASE_PROJECT_REF: "bbbbbbbbbbbbbbbbbbbb",
    NEXT_PUBLIC_SUPABASE_URL: "https://bbbbbbbbbbbbbbbbbbbb.supabase.co",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_synthetic_build_only",
  });
// Netlify CLI supplies local URL placeholders. Restore only synthetic provider
// metadata inside the copied build command, never in shipped code.
const configPath = path.join(directory, "netlify.toml");
const config = readFileSync(configPath, "utf8");
const originalCommand = "node scripts/netlify-build-guard.mjs && npm run build";
if (!config.includes(originalCommand)) throw Error("Unexpected build command");
writeFileSync(
  configPath,
  config.replace(originalCommand, "node synthetic-build.mjs"),
);
writeFileSync(
  path.join(directory, "synthetic-build.mjs"),
  `
import { spawnSync } from "node:child_process";
const env = { ...process.env, DEPLOY_PRIME_URL: ${JSON.stringify(env.PUBLIC_BOOKING_ORIGIN)}, ${production ? `URL: ${JSON.stringify(env.PUBLIC_BOOKING_ORIGIN)}` : ""} };
const guard = spawnSync(process.execPath, ["scripts/netlify-build-guard.mjs"], { env, stdio: "inherit" });
if (guard.status !== 0) process.exit(guard.status ?? 1);
const build = spawnSync(process.execPath, ["node_modules/next/dist/bin/next", "build", "--webpack"], { env, stdio: "inherit" });
process.exit(build.status ?? 1);
`,
);
const commands = [
  "npm ci --ignore-scripts --no-audit --no-fund --fetch-timeout=20000 --fetch-retries=0",
  `npx --yes netlify-cli@27.23.0 build --offline --context ${production ? "production" : "branch-deploy"}`,
];
let exitCode = 0;
const executions = linux ? [commands.join(" && ")] : commands;
for (const command of executions) {
  const dockerEnv = Object.entries(env).filter(
    ([name]) =>
      ![
        "PATH",
        "Path",
        "ComSpec",
        "SYSTEMROOT",
        "SystemRoot",
        "WINDIR",
        "TEMP",
        "TMP",
        "USERPROFILE",
        "APPDATA",
        "LOCALAPPDATA",
        "HOME",
      ].includes(name),
  );
  const child = linux
    ? spawn(
        "docker",
        [
          "run",
          "--rm",
          "--name",
          `merivo-netlify-check-${path.basename(directory)}`,
          "--mount",
          `type=bind,source=${directory},target=/workspace`,
          "--workdir",
          "/workspace",
          "--tmpfs",
          "/workspace/node_modules:rw,exec,size=2g",
          ...dockerEnv.flatMap(([name, value]) => [
            "--env",
            `${name}=${value}`,
          ]),
          "node:24-bookworm-slim",
          "sh",
          "-c",
          command,
        ],
        { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] },
      )
    : process.platform === "win32"
      ? spawn(env.ComSpec || "cmd.exe", ["/d", "/s", "/c", command], {
          cwd: directory,
          env,
          windowsHide: true,
          stdio: ["ignore", "pipe", "pipe"],
        })
      : spawn("sh", ["-c", command], {
          cwd: directory,
          env,
          stdio: ["ignore", "pipe", "pipe"],
        });
  let log = "";
  for (const stream of [child.stdout, child.stderr])
    stream.on("data", (data) => {
      log += data;
      process.stdout.write(data);
    });
  const [code] = await once(child, "close");
  writeFileSync(
    path.join(
      directory,
      !linux && command.startsWith("npm ci")
        ? "install.log"
        : "adapter-build.log",
    ),
    log,
  );
  if (code !== 0) {
    exitCode = code ?? 1;
    break;
  }
}
writeFileSync(
  path.join(directory, "result.json"),
  JSON.stringify(
    {
      status: exitCode === 0 ? "PASS" : "FAIL",
      exitCode,
      ownerDatabaseUsed: false,
      cloudDeploymentRequested: false,
      credentialsCopied: false,
      cliOffline: true,
      syntheticBuildMetadata: true,
      environment: production ? "production" : "staging",
      platform: linux ? "linux-container" : process.platform,
      dependenciesInTemporaryMemory: linux,
    },
    null,
    2,
  ),
);
console.log(
  JSON.stringify({
    isolatedDirectory: path.relative(root, directory),
    exitCode,
  }),
);
// Preserve only this run's artifacts for review. Never clean shared output directories.
process.exitCode = exitCode;
