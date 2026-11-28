// Entry point for the Seedfall Vale submission.
//
// The demonstrator harness runs `node main.ts` with MAKEFUN_OUTPUT_DIR pointing at the
// directory it will look inside. All this program does is stage the two hand-in folders
// there and describe them: first game/ and screenshots/ are duplicated beside the new
// dossier.json, then the vendored builder inspects that staged copy and produces the
// dossier bytes. Nothing in the game itself is touched or investigated here — the copy
// is verbatim, and every judgement about the game's files is left to the builder.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

/** Where the harness expects everything; override with MAKEFUN_OUTPUT_DIR. */
const FALLBACK_DESTINATION = '/output';

/** The hand-in folders, each copied as a whole into the destination. */
const STAGED_FOLDERS = ['game', 'screenshots'] as const;

/**
 * Limits the scorer applies when it builds the reference dossier. They are given here so
 * the file we emit matches its dossier exactly; the builder only ever refuses on them.
 */
const SCORER_LIMITS = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
} as const;

/** The folder this script lives in: the source of the staged folders. */
const here = dirname(fileURLToPath(import.meta.url));

/** The harness's output folder, made absolute against the working directory. */
function destination(): string {
  const requested = process.env.MAKEFUN_OUTPUT_DIR;
  const chosen = requested === undefined || requested.trim() === '' ? FALLBACK_DESTINATION : requested;
  return resolve(chosen);
}

/** Duplicate every staged folder into `target`; an existing file of the same name is replaced. */
function stageFolders(target: string): void {
  mkdirSync(target, { recursive: true });
  for (const folder of STAGED_FOLDERS) {
    cpSync(join(here, folder), join(target, folder), { recursive: true, force: true });
  }
}

/** Describe the staged folders and drop dossier.json beside them. */
function describe(target: string): void {
  const dossier = buildDossier(target, SCORER_LIMITS);
  writeFileSync(join(target, 'dossier.json'), dossier);
}

function run(): void {
  const target = destination();
  stageFolders(target);
  describe(target);
  console.log(`Seedfall Vale: staged ${STAGED_FOLDERS.join(' and ')} and dossier.json in ${target}`);
}

try {
  run();
} catch (error) {
  console.error(`Seedfall Vale: could not stage the entry — ${(error as Error).message}`);
  process.exitCode = 1;
}
