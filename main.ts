// Token Launch Radar: reads the sealed snapshot, prices every pre-token protocol off the market's own
// cap-over-TVL multiples (lib/model2.ts), writes the ranked board, the dashboard's data, the page and
// the dossier the judge reads. Node 22, standard library only, no network.
//
// Outside the grader's container:
//   MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model2.ts';
import { buildDossier } from './vendor/makefun-board.ts';

/** Where this program lives: the page and the shots are copied from beside it. */
const HERE = dirname(fileURLToPath(import.meta.url));

/** The dossier's text cap: the judge reads this much of the page's source and no more. */
const TEXT_MAX_BYTES = 65_536;

/** The page's file caps, as the gate states them. */
const DASHBOARD_CAPS = { max_files: 400, max_bytes: 4_194_304 };

/** The screenshots' caps: how many, and how many bytes each. */
const SHOT_CAPS = { max: 4, max_bytes: 524_288 };

/** A name the gate accepts for a page file or a shot. */
const SAFE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** One `--flag value` or `--flag=value` out of the argument list. */
function flag(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const prefixed = process.argv.find((a) => a.startsWith(`--${name}=`));
  if (prefixed === undefined) return fallback;
  return prefixed.slice(name.length + 3);
}

/** The sealed snapshot's path: a file, or a directory holding snapshot.json. */
const inputArg = flag('input', '/input');
const snapshotPath = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');

if (!existsSync(snapshotPath)) {
  process.stderr.write(`token radar: no snapshot at ${snapshotPath}: pass --input <snapshot.json|directory>\n`);
  process.exit(2);
}

/** Where the entry's output goes: the grader mounts /output, a local run names a directory. */
const outputDir = flag('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshot = parseSnapshot(readFileSync(snapshotPath, 'utf8'));
const { board, radar } = buildRadar(snapshot);

/** The model's own check: a board the gate would refuse is never written. */
const problem = boardIssue(board, snapshot);
if (problem !== null) {
  process.stderr.write(`token radar: the model wrote a board the gate refuses: ${problem}\n`);
  process.exit(1);
}

mkdirSync(outputDir, { recursive: true });

/** The board the judge's gate reads: ranks 1..n, pre-token protocols only. */
writeFileSync(join(outputDir, 'board.json'), `${JSON.stringify({ rows: board })}\n`);

/** The page's data: the same rows, plus the peer book the model priced them with. */
writeFileSync(join(outputDir, 'data.js'), dataScript(radar));

/** Copy one directory's regular files into `to`, skipping dot files, and say what landed. */
function copyDir(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const landed: string[] = [];
  for (const name of readdirSync(from)) {
    if (name.startsWith('.')) continue;
    const path = join(from, name);
    if (!statSync(path).isFile()) continue;
    copyFileSync(path, join(to, name));
    landed.push(name);
  }
  return landed;
}

/** The dashboard: index.html, its stylesheet and its script, nothing fetched from anywhere. */
const page = copyDir(join(HERE, 'dashboard'), join(outputDir, 'dashboard'));

/** The shots the judge sees first: the board, a detail view, a filtered view. */
const shots = copyDir(join(HERE, 'screenshots'), join(outputDir, 'screenshots'));

for (const name of [...page, ...shots]) {
  if (!SAFE_NAME.test(name)) {
    process.stderr.write(`token radar: ${name}: a file name is letters, digits and . _ -, up to 128\n`);
    process.exit(1);
  }
}
if (!page.includes('index.html') || !page.some((n) => n.endsWith('.css')) || !page.some((n) => n.endsWith('.js'))) {
  process.stderr.write(`token radar: dashboard/ needs index.html, a stylesheet and a script: has ${page.join(', ')}\n`);
  process.exit(1);
}
if (shots.length < 3) {
  process.stderr.write(`token radar: screenshots/ holds ${shots.length}: hand in the board, a detail view and a filtered view\n`);
  process.exit(1);
}

/** The dossier last: the gate rebuilds it from this output and compares the bytes. */
const dossier = buildDossier(outputDir, { text_max_bytes: TEXT_MAX_BYTES, screenshots: SHOT_CAPS, dashboard: DASHBOARD_CAPS });
writeFileSync(join(outputDir, 'dossier.json'), dossier);

const top = board[0];
process.stdout.write(
  `token radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ${board.length} ranked` +
    `${top === undefined ? '' : `, top ${top.name} at $${top.implied_value_usd}`}\n` +
    `token radar: ${radar.early_size} early rows, ${radar.live_size} trading protocols set aside, ` +
    `book multiple ${radar.peer_book.global.toFixed(4)} over ${radar.peer_book.global_n} peers\n` +
    `token radar: wrote board.json, data.js, dashboard (${page.length}), screenshots (${shots.length}) and dossier.json (${dossier.length} bytes)\n`,
);
