import { execFileSync } from "node:child_process";
import { beforeAll, expect, it } from "vitest";
import { z } from "zod";

const jsxCases = [
  {
    rule: "@eslint-react/dom-no-unknown-property",
    invalid: '<button type="button" on-click={() => undefined}>Test</button>',
    valid: '<button type="button" onClick={() => undefined}>Test</button>',
  },
  {
    rule: "@eslint-react/dom-no-unsafe-target-blank",
    invalid: '<a href="https://example.com" target="_blank">Test</a>',
    valid: '<a href="https://example.com" target="_blank" rel="noopener noreferrer">Test</a>',
  },
  {
    rule: "jsx-a11y-x/alt-text",
    invalid: '<img src="/logo.png" />',
    valid: '<img src="/logo.png" alt="Džemat" />',
  },
  {
    rule: "@eslint-react/no-missing-key",
    invalid: '{["Prvi", "Drugi"].map((item) => <span>{item}</span>)}',
    valid: '{["Prvi", "Drugi"].map((item) => <span key={item}>{item}</span>)}',
  },
];

const cramped = [
  "export function total(values: number[]): number {",
  "  const limit = 10;",
  "  let sum = 0;",
  "  for (const value of values) {",
  "    sum += Math.min(value, limit);",
  "  }",
  "  return sum;",
  "}",
  "",
].join("\n");
const spaced = [
  "export function total(values: number[]): number {",
  "  const limit = 10;",
  "  let sum = 0;",
  "",
  "  for (const value of values) {",
  "    sum += Math.min(value, limit);",
  "  }",
  "",
  "  return sum;",
  "}",
  "",
].join("\n");

const unpreparedTest =
  'import { test } from "@playwright/test";\n\ntest("opens", () => undefined);\n';
const preparedTest = 'import { test } from "./utils/test";\n\ntest("opens", () => undefined);\n';

const lintResultsSchema = z.array(
  z.object({
    fatalErrorCount: z.number(),
    messages: z.array(z.object({ ruleId: z.string().nullable() })),
  }),
);
const results = new Map<string, z.infer<typeof lintResultsSchema>[number]>();

// Loading the repository config and its type information takes seconds, so one process lints all.
beforeAll(() => {
  const fixtures = [
    ...jsxCases
      .flatMap(({ invalid, valid }) => [invalid, valid])
      .map((source) => ({
        source,
        text: `export function LintFixture() { return <>${source}</>; }`,
        filePath: "app/components/admin/icon-action-button.tsx",
      })),
    ...[cramped, spaced].map((source) => ({
      source,
      text: source,
      filePath: "app/lib/time.ts",
    })),
    ...[unpreparedTest, preparedTest].map((source) => ({
      source,
      text: source,
      filePath: "tests/e2e/theme.spec.ts",
    })),
  ];
  // Use the CLI's native ESM loader; tsx's CommonJS hook conflicts with Unicorn.
  const output = execFileSync(process.execPath, ["--input-type=module"], {
    cwd: process.cwd(),
    encoding: "utf8",
    // With `CI=true`, typescript-eslint parses the file on disk instead of the
    // text passed to `lintText`, so the fixtures would never be linted.
    env: { ...process.env, TSESTREE_SINGLE_RUN: "false" },
    input: `
      import { ESLint } from "eslint";
      const eslint = new ESLint();
      const results = [];
      for (const { text, filePath } of ${JSON.stringify(fixtures)}) {
        results.push(...await eslint.lintText(text, { filePath }));
      }
      process.stdout.write(JSON.stringify(results));
    `,
  });

  for (const [index, result] of lintResultsSchema.parse(JSON.parse(output)).entries()) {
    results.set(fixtures[index]!.source, result);
  }
}, 30_000);

it.each(jsxCases)("rejects unsafe JSX and accepts the corrected one: $rule", (jsxCase) => {
  const rejected = results.get(jsxCase.invalid);

  expect(rejected?.fatalErrorCount).toBe(0);
  expect(rejected?.messages.map((message) => message.ruleId)).toContain(jsxCase.rule);
  expect(results.get(jsxCase.valid)).toEqual({ fatalErrorCount: 0, messages: [] });
});

it("separates declarations, returns and multi-line blocks with blank lines", () => {
  expect(results.get(cramped)?.messages.map((message) => message.ruleId)).toEqual([
    "@stylistic/padding-line-between-statements",
    "@stylistic/padding-line-between-statements",
  ]);
  expect(results.get(spaced)).toEqual({ fatalErrorCount: 0, messages: [] });
});

it("makes browser tests use the test that waits for a responsive page", () => {
  expect(results.get(unpreparedTest)?.messages.map((message) => message.ruleId)).toEqual([
    "no-restricted-imports",
  ]);
  expect(results.get(preparedTest)).toEqual({ fatalErrorCount: 0, messages: [] });
});
