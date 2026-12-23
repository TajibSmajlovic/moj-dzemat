import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import { stripVTControlCharacters } from "node:util";

type Task = {
  name: string;
  command: string;
  args: string[];
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  // These entrypoints handle SIGINT themselves and must finish cleaning up detached servers.
  graceful?: boolean;
};

// Long enough for the error and the summary that a test runner prints last.
const FAILURE_LINES = 60;

/**
   Run a bounded queue, drain running checks on failure, and stop owned processes on cancellation.
   With `logDirectory`, each check writes its output to its own file there, and only the end of
   a failed check is printed.
 */
export async function runTasks(
  tasks: readonly Task[],
  concurrency = 2,
  logDirectory?: string,
): Promise<void> {
  if (!Number.isSafeInteger(concurrency) || concurrency < 1) {
    throw new Error("Check concurrency must be a positive integer.");
  }

  const active = new Map<ChildProcess, Task>();
  const failures: string[] = [];
  let next = 0;
  let cancelledBy: NodeJS.Signals | undefined;
  let killTimer: ReturnType<typeof setTimeout> | undefined;

  function cancel(signal: NodeJS.Signals): void {
    if (cancelledBy) return;
    cancelledBy = signal;
    process.exitCode = signal === "SIGINT" ? 130 : 143;

    for (const [child, task] of active) {
      if (task.graceful) child.kill("SIGINT");
      else stop(child, "SIGTERM");
    }

    killTimer = setTimeout(() => {
      for (const [child, task] of active) {
        if (!task.graceful) stop(child, "SIGKILL");
      }
    }, 5000);
  }

  async function worker(): Promise<void> {
    while (!cancelledBy && failures.length === 0 && next < tasks.length) {
      const task = tasks[next++];

      if (!task) return;
      const started = performance.now();
      const log = logDirectory && path.join(logDirectory, `${task.name.replaceAll(":", "-")}.log`);

      if (log) fs.writeFileSync(log, "");
      console.log(`[verify] ${task.name} started`);

      try {
        await new Promise<void>((resolve, reject) => {
          const child = spawn(task.command, task.args, {
            cwd: task.cwd,
            env: task.env,
            stdio: ["ignore", "pipe", "pipe"],
            detached: process.platform !== "win32",
            shell: process.platform === "win32" && task.command !== process.execPath,
          });

          active.set(child, task);

          for (const stream of [child.stdout, child.stderr]) {
            if (stream) {
              createInterface({ input: stream }).on("line", (line: string) => {
                if (log) fs.appendFileSync(log, `${stripVTControlCharacters(line)}\n`);
                else console.log(`[${task.name}] ${line}`);
              });
            }
          }

          child.once("error", reject);
          child.once("close", (code, signal) => {
            // A shell can exit before its children. Cancellation must also stop those children.
            if (cancelledBy && !task.graceful) stop(child, "SIGKILL");
            active.delete(child);
            if (code === 0) resolve();
            else reject(new Error(`${task.name} failed (${signal ?? code ?? "spawn error"}).`));
          });
        });
        console.log(
          `[verify] ${task.name} passed in ${((performance.now() - started) / 1000).toFixed(1)}s`,
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);

        failures.push(log ? `${message} Full log: ${log}` : message);
        if (log && !cancelledBy) console.error(lastLines(log));
        console.error(`[verify] ${task.name} failed`);
      }
    }
  }

  process.on("SIGINT", cancel);
  process.on("SIGTERM", cancel);

  try {
    await Promise.all(Array.from({ length: Math.min(concurrency, tasks.length) }, worker));
    if (cancelledBy) throw new Error(`Checks cancelled by ${cancelledBy}.`);
    if (failures.length > 0) throw new Error(failures.join("\n"));
  } finally {
    clearTimeout(killTimer);
    process.off("SIGINT", cancel);
    process.off("SIGTERM", cancel);
  }
}

function lastLines(file: string): string {
  return fs.readFileSync(file, "utf8").trimEnd().split("\n").slice(-FAILURE_LINES).join("\n");
}

function stop(child: ChildProcess, signal: NodeJS.Signals): void {
  if (!child.pid) return;

  try {
    if (process.platform === "win32") {
      spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    } else {
      process.kill(-child.pid, signal);
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error;
  }
}
