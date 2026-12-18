import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync } from "node:fs";

import { exitOnUnsupportedNode } from "./checks/node-version";

exitOnUnsupportedNode();

/**
   Makes a checkout ready for `npm run dev` and the test suites. A new worktree
   can start with copied dependencies but without `.env`, generated code, or a
   migrated database. Every step is safe to rerun.
 */
if (!existsSync(".env")) {
  copyFileSync(".env.example", ".env");
  console.log("Created .env from .env.example. Review it before using your own settings.");
}

for (const script of ["postinstall", "db:migrate:deploy", "db:seed"]) {
  try {
    execFileSync("npm", ["run", script], {
      stdio: "inherit",
      shell: process.platform === "win32",
    });
  } catch {
    console.error(`npm run ${script} failed; fix the error above, then rerun npm run setup.`);
    process.exit(1);
  }
}
