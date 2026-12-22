import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import semver from "semver";
import { z } from "zod";

const root = path.resolve(import.meta.dirname, "../..");
const lockfileSchema = z.object({
  packages: z.record(
    z.string(),
    z.object({ version: z.string().optional(), optional: z.boolean().optional() }),
  ),
});

/**
   Makes sure a script runs against the code in this checkout. Switching branches
   changes the lockfile and the Prisma schema, but not the installed packages or
   the generated client, which then fail as unrelated type or test errors.
 */
export function prepareCheckout(): void {
  exitOnUnsupportedNode();
  const installed = path.join(root, "node_modules/.package-lock.json");

  // `agent:verify` links packages into its isolated copies without npm's install
  // record, after checking the checkout that they come from.
  if (existsSync(installed)) {
    exitOnProblem(
      describeOutdatedPackages(
        JSON.parse(readFileSync(path.join(root, "package-lock.json"), "utf8")),
        JSON.parse(readFileSync(installed, "utf8")),
      ),
    );
  }

  const schema = readFileSync(path.join(root, "prisma/schema.prisma"), "utf8");
  const client = path.join(root, "generated/prisma/internal/class.ts");

  // Generating always rewrites the client, which would reload a running dev server.
  if (existsSync(client) && isGeneratedFrom(schema, readFileSync(client, "utf8"))) return;

  console.warn("The Prisma client does not match prisma/schema.prisma. Generating it again.");
  execSync("npx prisma generate", { cwd: root, stdio: "pipe" });
}

/**
   Stops a repository script before it does any work under an unsupported Node.
   Native dependencies are built for the supported version, so a mismatch
   otherwise fails much later as an obscure module-version error.
 */
export function exitOnUnsupportedNode(): void {
  exitOnProblem(describeUnsupportedNode(process.versions.node, readNodeEngineRange()));
}

/** Explains why `version` cannot run this repository, or returns null when it can. */
export function describeUnsupportedNode(version: string, range: string): string | null {
  if (semver.satisfies(version, range)) return null;

  return `This repository requires Node ${range} (package.json engines), but Node ${version} is running. Run \`nvm use\` in the repository root, then retry.`;
}

/** Explains which installed packages differ from the lockfile, or returns null when none do. */
export function describeOutdatedPackages(lockfile: unknown, installed: unknown): string | null {
  const locked = lockfileSchema.parse(lockfile).packages;
  const actual = lockfileSchema.parse(installed).packages;
  const outdated: string[] = [];

  for (const [location, wanted] of Object.entries(locked)) {
    // npm records the project itself under "".
    if (location === "") continue;
    const current = actual[location];
    // npm leaves out optional packages for other platforms.
    const matches = current ? current.version === wanted.version : wanted.optional;

    if (matches) continue;
    const name = location.replace(/^.*node_modules\//u, "");

    outdated.push(`${name} is ${current?.version ?? "missing"} instead of ${wanted.version}`);
  }

  if (!outdated[0]) return null;
  const more = outdated.length > 1 ? `, and ${outdated.length - 1} more` : "";

  return `Installed packages do not match package-lock.json: ${outdated[0]}${more}. Run \`npm ci\`, then retry.`;
}

/** Prisma embeds the schema that a client was generated from in the client itself. */
export function isGeneratedFrom(schema: string, client: string): boolean {
  return client.includes(JSON.stringify(schema));
}

function exitOnProblem(problem: string | null): void {
  if (!problem) return;

  console.error(problem);
  process.exit(1);
}

function readNodeEngineRange(): string {
  const manifest: unknown = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
  const range =
    isRecord(manifest) && isRecord(manifest.engines) ? manifest.engines.node : undefined;

  if (typeof range !== "string" || semver.validRange(range) === null) {
    throw new Error("package.json must declare a valid engines.node range.");
  }

  return range;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
