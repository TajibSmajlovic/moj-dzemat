import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import {
  describeOutdatedPackages,
  describeUnsupportedNode,
  isGeneratedFrom,
} from "../../../scripts/checks/environment";

const engineRange = (
  JSON.parse(fs.readFileSync(path.resolve("package.json"), "utf8")) as {
    engines: { node: string };
  }
).engines.node;

describe("repository Node version", () => {
  it.each(["24.0.0", "24.18.0"])("accepts Node %s", (version) => {
    expect(describeUnsupportedNode(version, engineRange)).toBeNull();
  });

  it.each(["22.22.3", "25.0.0"])("rejects Node %s with the fix", (version) => {
    const problem = describeUnsupportedNode(version, engineRange);

    expect(problem).toContain(`Node ${engineRange}`);
    expect(problem).toContain(`Node ${version} is running`);
    expect(problem).toContain("nvm use");
  });
});

describe("installed packages", () => {
  const lockfile = {
    packages: {
      "": { version: "1.0.0" },
      "node_modules/eslint": { version: "10.17.0" },
      "node_modules/eslint/node_modules/ignore": { version: "7.0.5" },
      "node_modules/@esbuild/linux-x64": { version: "0.28.2", optional: true },
    },
  };

  it("accepts an install that only lacks optional packages for other platforms", () => {
    expect(
      describeOutdatedPackages(lockfile, {
        packages: {
          "node_modules/eslint": { version: "10.17.0" },
          "node_modules/eslint/node_modules/ignore": { version: "7.0.5" },
        },
      }),
    ).toBeNull();
  });

  it("names an outdated package, counts the others, and gives the fix", () => {
    expect(
      describeOutdatedPackages(lockfile, {
        packages: {
          "node_modules/eslint": { version: "10.16.0" },
          "node_modules/@esbuild/linux-x64": { version: "0.28.1", optional: true },
        },
      }),
    ).toBe(
      "Installed packages do not match package-lock.json: eslint is 10.16.0 instead of 10.17.0, and 2 more. Run `npm ci`, then retry.",
    );
  });

  it("reports a package that is not installed", () => {
    expect(
      describeOutdatedPackages(lockfile, {
        packages: { "node_modules/eslint": { version: "10.17.0" } },
      }),
    ).toContain("ignore is missing instead of 7.0.5");
  });
});

describe("generated Prisma client", () => {
  // Reads the real client, so a Prisma upgrade that stops embedding the schema fails here
  // instead of silently generating the client before every check.
  const client = fs.readFileSync(path.resolve("generated/prisma/internal/class.ts"), "utf8");
  const schema = fs.readFileSync(path.resolve("prisma/schema.prisma"), "utf8");

  it("matches the schema it was generated from, but not a changed one", () => {
    expect(isGeneratedFrom(schema, client)).toBe(true);
    expect(isGeneratedFrom(schema.replace("model Post {", "model Article {"), client)).toBe(false);
  });
});
