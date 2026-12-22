import { execSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
  interface ProvidedContext {
    databaseTemplate: string;
  }
}

/**
   Migrates one empty template database per run. `setup.ts` gives each test file
   its own copy, so files can run in parallel and no other run, worktree, or
   branch can leave behind rows or a schema that these tests would see.
 */
export default function globalSetup(project: TestProject) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "moj-dzemat-integration-"));

  // Vitest skips a returned teardown when a run is interrupted or setup fails.
  process.once("exit", () => fs.rmSync(directory, { recursive: true, force: true }));

  const template = path.join(directory, "template.db");

  // Prisma's SQLite migration engine expects the target file to exist.
  fs.closeSync(fs.openSync(template, "wx"));
  execSync("npx prisma migrate deploy", {
    // Captured output becomes part of the thrown error, so a broken migration explains itself.
    stdio: "pipe",
    cwd: path.resolve(import.meta.dirname, "../.."),
    env: { ...process.env, DATABASE_URL: `file:${template}` },
  });
  project.provide("databaseTemplate", template);
}
