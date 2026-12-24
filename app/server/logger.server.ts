import pino, { type LoggerOptions } from "pino";

import { env } from "#app/server/env.server";

const environment = env();

function resolveLogLevel(): LoggerOptions["level"] {
  // Vitest prints its run summary on stdout. Pino debug would bury it.
  // Spies still see logger method calls when the level is silent.
  if (process.env.VITEST) return "silent";

  return environment.NODE_ENV === "production" ? "info" : "debug";
}

const loggerOptions: LoggerOptions = {
  level: resolveLogLevel(),
  serializers: { path: redactLogPath },
  // Strip secrets and direct personal identifiers from every log line.
  // Keep operational ids (requestId/userId) so incidents remain traceable.
  redact: {
    paths: [
      "req.headers.cookie",
      "req.headers.authorization",
      "headers.cookie",
      "headers.authorization",
      "password",
      "hash",
      "token",
      "email",
      "to",
      "ip",
      "clientIp",
      "search",
      "*.password",
      "*.hash",
      "*.token",
      "*.email",
      "*.to",
      "*.ip",
      "*.clientIp",
      "*.search",
    ],
    censor: "[REDACTED]",
  },
  base: {
    service: "moj-dzemat",
    component: "web",
    ...(environment.AGENT_RUN_ID && { runId: environment.AGENT_RUN_ID }),
  },
  timestamp: pino.stdTimeFunctions.isoTime,
};

export const logger = environment.AGENT_LOG_PATH
  ? pino(
      loggerOptions,
      pino.destination({ dest: environment.AGENT_LOG_PATH, append: true, sync: false }),
    )
  : pino(loggerOptions);

/** Addresses that hold a secret, matched like the router does: decoded and in any case. */
const SECRET_PATHS = [
  { pattern: /^\/*nova-lozinka(?:\/|$)/i, logged: "/nova-lozinka/:token" },
  { pattern: /^\/*dolazim\/+link(?:\/|$)/i, logged: "/dolazim/link/:token" },
];

function redactLogPath(value: unknown): string {
  if (typeof value !== "string") return "[REDACTED]";

  const pathname = value.split(/[?#]/, 1)[0] ?? "";
  // Route parameters can hold credentials even when their log key is just "path".
  const [first = "", second = ""] = pathname
    .split("/")
    .filter(Boolean)
    .map((segment) => decodeSegment(segment));

  if (first === null) return "[REDACTED]";

  const secret = SECRET_PATHS.find(({ pattern }) => pattern.test(`${first}/${second ?? ""}`));

  return secret?.logged ?? pathname;
}

function decodeSegment(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}
