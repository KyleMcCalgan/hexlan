import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { simOptions, workerCount } from './options';
import { buildReport, reportText } from './report';
import { MOST_FAILURES, failureOrder, type Part } from './run';

/** Vitest's global setup: clears the output, and after all shards writes and prints the report. */
export default function setup(): () => void {
  const options = simOptions(process.env);
  const parts = join(options.out, 'parts');
  const failures = join(options.out, 'failures');
  for (const dir of [parts, failures]) rmSync(dir, { recursive: true, force: true });
  rmSync(join(options.out, 'report.json'), { force: true });
  const start = Date.now();
  return () => {
    let files: string[];
    try {
      files = readdirSync(parts);
    } catch {
      return;
    }
    const done = files.map((f) => JSON.parse(readFileSync(join(parts, f), 'utf8')) as Part);
    const report = buildReport(done, options.rules);
    writeFileSync(join(options.out, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
    const failed = done.flatMap((p) => p.failures).sort(failureOrder);
    mkdirSync(failures, { recursive: true });
    for (const failure of failed.slice(0, MOST_FAILURES))
      writeFileSync(
        join(failures, `${failure.rules}-${failure.index}.json`),
        JSON.stringify(failure),
      );
    const seconds = ((Date.now() - start) / 1000).toFixed(0);
    const missing = workerCount(process.env) - done.length;
    const title =
      `${options.a} (A) against ${options.b} (B), seed ${options.seed}, turn limit ${options.turnLimit}, ` +
      `invariants ${options.check ? 'checked' : 'not checked'}, ${seconds} s` +
      (missing > 0 ? `, ${missing} SHARDS MISSING` : '');
    process.stdout.write(`\n${reportText(report, title)}\n`);
  };
}
