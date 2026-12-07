import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { BACKUP_DIR } from "./env";

// The ⚠ report of docs/data-model/mapping.md. It names people and companies, so it is written to
// the backups folder (outside the repo and the vault), readable only by the user. The console only
// shows counts.

export type Report = {
  /** a ⚠ item: section title → lines */
  warn: (section: string, line: string) => void;
  /** a count of the load (shown in the console and in the report) */
  count: (label: string, n: number) => void;
  note: (line: string) => void;
  write: () => string;
};

export function createReport(dir = BACKUP_DIR): Report {
  const warns = new Map<string, string[]>();
  const counts: [string, number][] = [];
  const notes: string[] = [];
  return {
    warn: (section, line) => { const l = warns.get(section) ?? []; l.push(line); warns.set(section, l); },
    count: (label, n) => { counts.push([label, n]); console.log(`  ${label}: ${n}`); },
    note: (line) => notes.push(line),
    write: () => {
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      const file = join(dir, `etl-report-${new Date().toISOString().replace(/[:.]/g, "-")}.md`);
      const md = [
        `# Relatório do ETL (${new Date().toISOString()})`, "",
        ...notes.map((n) => `- ${n}`), "",
        "## Contagens", "", "| O quê | Quantidade |", "|---|---|", ...counts.map(([l, n]) => `| ${l} | ${n} |`), "",
        ...[...warns].flatMap(([s, lines]) => [`## ⚠ ${s} (${lines.length})`, "", ...lines.map((l) => `- ${l}`), ""]),
      ].join("\n");
      writeFileSync(file, md, { mode: 0o600 });
      for (const [s, lines] of warns) console.log(`  ⚠ ${s}: ${lines.length}`);
      return file;
    },
  };
}
