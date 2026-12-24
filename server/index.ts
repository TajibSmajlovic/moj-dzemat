import type { ServerBuild } from "react-router";

import { createRequestHandler } from "@react-router/express";
import compression from "compression";
import express from "express";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { ViteDevServer } from "vite";

import { OCR_ASSETS_PATH } from "../app/features/posts/admin/ocr-assets";
import { pwaAssetHeaders } from "../app/features/pwa/pwa-assets.server";
import { PWA_OFFLINE_SHELL_PATH, PWA_SERVICE_WORKER_PATH } from "../app/features/pwa/pwa-config";
import { DAY_SECONDS } from "../app/lib/time";
import { env } from "../app/server/env.server";
import { logger } from "../app/server/logger.server";
import {
  buildAssetLimiter,
  clientIpFromHeaders,
  staticFileLimiter,
} from "../app/server/rate-limit.server";
import { securityHeaders } from "../app/server/security.server";
import { ocrAssetsRouter } from "./ocr-assets.server";
import { enforceRequestLimit, LimitedIncomingMessage } from "./request-limit.server";
import { storybookRouter } from "./storybook.server";

// Attach a request-scoped child logger to every Express request. Declared
// once here so downstream middleware and the Express error handler can read
// `req.log` without per-call type casts. Optional because the property is only
// populated after the request-id middleware below has run.
declare module "express-serve-static-core" {
  // Module augmentation requires `interface` for declaration merging;
  // a type alias cannot extend the upstream `Request`.
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
  interface Request {
    log?: typeof logger;
  }
}

const { AGENT_RUN_ID, APP_URL, NODE_ENV, PORT } = env();
const isProd = NODE_ENV === "production";
// Build-based tests must exercise the production module graph. Developer and
// isolated agent runtimes use Vite so source edits remain inspectable.
const useViteDevServer = NODE_ENV === "development";
const serverBuildPath = path.join(process.cwd(), "build", "server", "index.js");
// Express owns liveness directly; readiness is a registered React Router resource route.
const HEALTHCHECK_PATH = "/resources/healthcheck";
const HEALTH_PATHS = new Set<string>([HEALTHCHECK_PATH, "/resources/readiness"]);
const canonicalUrl = new URL(APP_URL);
const canonicalHost = canonicalUrl.host.toLowerCase();

function firstHeaderValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function clientIp(req: express.Request): string {
  const fromHeaders = clientIpFromHeaders((name) => firstHeaderValue(req.headers[name]));

  // `clientIpFromHeaders` returns "unknown" when no proxy header matched;
  // prefer Express's own `req.ip` (set via `trust proxy`) in that case.
  return fromHeaders === "unknown" ? (req.ip ?? "unknown") : fromHeaders;
}

function rateLimit(limiter: typeof staticFileLimiter): express.RequestHandler {
  return (req, res, next) => {
    const limit = limiter.check(clientIp(req));

    if (limit.ok) {
      // Warn on the last allowed request, so an address logs once per window.
      if (limit.remaining === 0) {
        req.log?.warn({ limiter: limiter.name }, "rate limit reached");
      }

      return next();
    }

    res.setHeader("Retry-After", Math.ceil(limit.resetInMs / 1000).toString());
    res.status(429).send("Too many requests");
  };
}

const rateLimitBuildAssets = rateLimit(buildAssetLimiter);
const rateLimitStaticFiles = rateLimit(staticFileLimiter);

async function createServer(): Promise<{ server: http.Server; viteDevServer?: ViteDevServer }> {
  const app = express();
  const server = http.createServer({ IncomingMessage: LimitedIncomingMessage }, app);
  let viteDevServer: ViteDevServer | undefined;

  app.disable("x-powered-by");
  app.set("trust proxy", true);

  app.use(compression());

  // Request id + baseline security headers. We set the id on every
  // response and reuse it from the incoming header when Fly provides
  // one so log lines trace across the edge.
  app.use((req, res, next) => {
    const requestId =
      (req.headers["fly-request-id"] as string | undefined) ??
      (req.headers["x-request-id"] as string | undefined) ??
      crypto.randomUUID();

    res.setHeader("X-Request-Id", requestId);
    if (AGENT_RUN_ID) res.setHeader("X-Agent-Run-Id", AGENT_RUN_ID);

    for (const [key, value] of Object.entries(securityHeaders({ isProd, path: req.path }))) {
      res.setHeader(key, value);
    }

    const requestLog = logger.child({
      requestId,
      method: req.method,
      path: req.path,
    });

    req.log = requestLog;

    const logCompletion =
      !HEALTH_PATHS.has(req.path) &&
      !req.path.startsWith("/assets/") &&
      !req.path.startsWith("/.well-known/") &&
      req.path !== "/favicon.svg";

    if (logCompletion) {
      const startedAt = performance.now();
      let finished = false;

      res.once("finish", () => {
        finished = true;
        const details = {
          statusCode: res.statusCode,
          durationMs: Math.round(performance.now() - startedAt),
        };

        if (res.statusCode >= 500) {
          requestLog.error(details, "request completed");
        } else {
          requestLog.info(details, "request completed");
        }
      });

      res.once("close", () => {
        if (finished) return;

        requestLog.warn(
          { durationMs: Math.round(performance.now() - startedAt) },
          "request aborted",
        );
      });
    }

    next();
  });

  app.use(enforceRequestLimit);

  app.use((req, res, next) => {
    if (HEALTH_PATHS.has(req.path)) return next();

    const requestHost = req.get("host")?.toLowerCase();

    if (!requestHost || requestHost === canonicalHost) return next();
    if (!isProd) return next();

    const target = new URL(req.originalUrl, canonicalUrl);

    req.log?.info(
      {
        fromHost: requestHost,
        toHost: canonicalHost,
        path: req.path,
        statusCode: 308,
      },
      "canonical host redirect",
    );

    return res.redirect(308, target.href);
  });

  // Shallow liveness probe: this only confirms that Node + Express can
  // respond. Fly routes traffic based on the separate readiness resource.
  app.get(HEALTHCHECK_PATH, (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.status(200).send("alive");
  });

  // Chrome DevTools probes this on every page load (Chrome 128+).
  // Short-circuit it so React Router doesn't log a noisy 404.
  app.get("/.well-known/{*path}", (_req, res) => {
    res.status(404).end();
  });

  app.use(OCR_ASSETS_PATH, rateLimitStaticFiles, ocrAssetsRouter());

  if (useViteDevServer) {
    const vite = await import("vite");

    viteDevServer = await vite.createServer({
      server: {
        middlewareMode: true,
        // Keep Vite's browser connection on the run-owned HTTP port. HMR can
        // stay disabled without leaving the client connected to a shared socket.
        ...(AGENT_RUN_ID && { hmr: false, ws: { server } }),
      },
      appType: "custom",
    });
    app.use(viteDevServer.middlewares);
    app.all(
      "/{*splat}",
      createRequestHandler({
        build: () =>
          viteDevServer!.ssrLoadModule(
            "virtual:react-router/server-build",
          ) as unknown as Promise<ServerBuild>,
        mode: "development",
      }),
    );
  } else {
    if (!fs.existsSync(serverBuildPath)) {
      throw new Error(
        `Missing ${serverBuildPath}. Run \`npm run build\` before starting the server with NODE_ENV=${NODE_ENV}.`,
      );
    }

    app.use(/^\/storybook(?=\/|$)/, storybookRouter());

    // React Router's production assets live under `build/client`. Assets
    // are fingerprinted so we can set aggressive caching; HTML/other
    // static files get a shorter TTL.
    app.use(
      "/assets",
      rateLimitBuildAssets,
      express.static("build/client/assets", {
        immutable: true,
        maxAge: "1y",
      }),
    );
    app.get("/favicon.svg", rateLimitStaticFiles, (_req, res) => {
      res.setHeader("Cache-Control", `public, max-age=${7 * DAY_SECONDS}`);
      res.sendFile("favicon.svg", { root: "build/client" });
    });
    app.get(PWA_SERVICE_WORKER_PATH, rateLimitStaticFiles, (_req, res) => {
      res.set(pwaAssetHeaders("service-worker"));
      res.sendFile("sw.js", { root: "build/client" });
    });
    app.get(PWA_OFFLINE_SHELL_PATH, rateLimitStaticFiles, (_req, res) => {
      res.set(pwaAssetHeaders("offline-shell"));
      res.sendFile("offline.html", { root: "build/client" });
    });
    app.use(rateLimitStaticFiles, express.static("build/client", { maxAge: "1h" }));

    // `build/server/index.js` is produced by `react-router build`. Imported
    // with a dynamic import so tsx doesn't try to parse it at startup if
    // the build step hasn't run yet.
    const build = (await import(
      /* @vite-ignore */ pathToFileURL(serverBuildPath).href
    )) as unknown as ServerBuild;

    app.all(
      "/{*splat}",
      createRequestHandler({
        build,
        mode: "production",
      }),
    );
  }

  // Last-resort error handler. RR normally handles errors inside its own
  // ErrorBoundary, but if Express middleware itself throws we don't want
  // stack traces leaking out.
  app.use(
    (error: Error, req: express.Request, res: express.Response, _next: express.NextFunction) => {
      req.log?.error({ err: error }, "unhandled server error");

      if (!res.headersSent) {
        res.status(500).send("Internal server error");
      }
    },
  );

  return { server, viteDevServer };
}

async function startServer(): Promise<void> {
  const { server, viteDevServer } = await createServer();

  server.listen(PORT, () => {
    logger.info({ port: PORT, env: NODE_ENV }, "server ready");
  });

  let shuttingDown = false;

  async function shutdown(signal: NodeJS.Signals) {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, "server shutdown started");

    try {
      // Upgraded WebSockets would otherwise keep the HTTP close callback waiting.
      await viteDevServer?.close();
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
      logger.info({ signal }, "server shutdown completed");
      process.exit(0);
    } catch (error) {
      logger.error({ err: error, signal }, "server shutdown failed");
      process.exit(1);
    }
  }

  process.once("SIGTERM", () => {
    void shutdown("SIGTERM");
  });
  process.once("SIGINT", () => {
    void shutdown("SIGINT");
  });
}

startServer().catch((error: unknown) => {
  logger.error({ err: error }, "failed to start server");
  process.exit(1);
});
