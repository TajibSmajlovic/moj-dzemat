import { randomBytes } from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { generateVAPIDKeys } from "web-push";

import { exitOnUnsupportedNode } from "./checks/node-version";
import { runTasks } from "./checks/runner";

exitOnUnsupportedNode();

const projectRoot = path.resolve(import.meta.dirname, "..");
const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "moj-dzemat-e2e-tests-"));
let succeeded = false;

try {
  const port = await reserveLoopbackPort();
  const appUrl = `http://127.0.0.1:${port}`;
  const databasePath = path.join(temporaryDirectory, "e2e.db");

  fs.closeSync(fs.openSync(databasePath, "wx"));

  const keys = generateVAPIDKeys();
  const environment = {
    ...process.env,
    WEB_PUSH_ENABLED: "true",
    WEB_PUSH_VAPID_PUBLIC_KEY: keys.publicKey,
    WEB_PUSH_VAPID_PRIVATE_KEY: keys.privateKey,
    WEB_PUSH_ENCRYPTION_KEYS: randomBytes(32).toString("base64url"),
    REMINDER_WAKE_SECRET: randomBytes(32).toString("hex"),
    NODE_ENV: "test",
    DATABASE_URL: `file:${databasePath.replaceAll("\\", "/")}`,
    APP_URL: appUrl,
    PORT: String(port),
    E2E_TEST_PORT: String(port),
    E2E_TEST_TEMP_DIR: temporaryDirectory,
    E2E_TEST_DATABASE_PATH: databasePath,
    ENABLE_TEST_ROUTES: "true",
    HONEYPOT_SKIP_MIN_AGE: "true",
    DISABLE_RATE_LIMITING: "true",
    TZ: "Europe/Sarajevo",
  };

  await run("e2e production build", "npm", ["run", "build:e2e"], environment);
  await run(
    "isolated browser suite",
    process.execPath,
    ["node_modules/@playwright/test/cli.js", "test", ...process.argv.slice(2)],
    environment,
    true,
  );
  succeeded = true;
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode ??= 1;
} finally {
  if (succeeded || process.env.CI) {
    fs.rmSync(temporaryDirectory, { force: true, recursive: true });
  } else {
    console.error(`E2E failure state retained at ${temporaryDirectory}`);
  }
}

async function run(
  stepName: string,
  command: string,
  args: readonly string[],
  environment: NodeJS.ProcessEnv,
  graceful = false,
): Promise<void> {
  console.log(`[e2e] ${stepName}`);
  await runTasks([
    { name: stepName, command, args: [...args], cwd: projectRoot, env: environment, graceful },
  ]);
}

function reserveLoopbackPort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();

    server.addListener("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();

      if (!address || typeof address === "string") {
        server.close();
        reject(new Error("Could not reserve a loopback port for the E2E server."));

        return;
      }

      server.close((error) => (error ? reject(error) : resolve(address.port)));
    });
  });
}
