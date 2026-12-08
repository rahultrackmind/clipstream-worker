import { spawn } from "node:child_process";
import { createInterface } from "node:readline";

type Options = { timeoutMs: number; onStdoutLine?: (line: string) => void };
const STDERR_KEEP = 8_000; // characters

export function runProcess(cmd: string, args: string[], opts: Options) {
  return new Promise<{ stdout: string }>((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderrTail = "";
    if (opts.onStdoutLine) {
      createInterface({ input: child.stdout }).on("line", opts.onStdoutLine);
    } else {
      child.stdout.on("data", (chunk: Buffer) => {
        stdout += chunk.toString();
      });
    }
    child.stderr.on("data", (chunk: Buffer) => {
      stderrTail = (stderrTail + chunk.toString()).slice(-STDERR_KEEP);
    });
    const timer = setTimeout(() => child.kill("SIGKILL"), opts.timeoutMs);

    child.on("error", (err) => {
      // e.g. ENOENT: program not installed
      clearTimeout(timer);
      reject(err);
    });

    child.on("close", (code, signal) => {
      clearTimeout(timer);
      if (code === 0) return resolve({ stdout });
      const why = signal === "SIGKILL" ? "timed out" : `exit code ${code}`;
      reject(new Error(`${cmd} failed (${why}): ${stderrTail.trim()}`));
    });
  });
}
