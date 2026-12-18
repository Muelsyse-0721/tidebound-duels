// Tidebound Duels — entry program (Node 22, standard library only).
//
// The game itself is the static site under game/: index.html plus its
// stylesheets and ES modules, playable offline in a desktop browser with
// no network request. This program hands the entry in: it copies game/
// and screenshots/ from beside this file into the output directory and
// writes dossier.json there with buildDossier from the vendored
// make.fun library, so the judge reads the same summary the gate
// rebuilds. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for
// /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// To play locally instead, run `node serve.ts` and open the printed URL.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps this competition's gate enforces: at most four screenshots of
// at most 256 KiB each, a bounded game tree, and a dossier text budget
// the builder trims the source outline to fit.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const from = join(here, name);
  if (!existsSync(from)) return;
  cpSync(from, join(outDir, name), { recursive: true });
}

mkdirSync(outDir, { recursive: true });
copyTree('game');
copyTree('screenshots');

// buildDossier reads the copied game/ and screenshots/ in the output
// directory and returns the dossier as canonical JSON bytes.
writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));

const shots = existsSync(join(here, 'screenshots')) ? 'with screenshots' : 'without screenshots';
console.log(`tidebound-duels: game/ and dossier.json written to ${outDir} (${shots})`);
