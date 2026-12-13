// main.ts — handing Lantern Maze in.
//
// The grader runs this file twice with Node 22, no network, the
// repository read-only and a writable output directory. Its one
// job is deterministic: copy game/ and screenshots/ across exactly
// as they sit in the repository, then write dossier.json with
// buildDossier from the vendored make.fun library, so the sealed
// scorer can rebuild the same dossier from the same files and
// compare the two byte for byte.
//
// Run it the same way locally:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outDir, { recursive: true });
cpSync(join(root, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(root, 'screenshots'))) {
  cpSync(join(root, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// The caps are the scorer's own: at most 4 screenshots of 256 KiB,
// at most 993 files and 48 MiB under game/, paths under 1000 bytes,
// and a 160 KiB dossier text. Passing them here means a local run
// refuses anything the gate would refuse.
writeFileSync(
  join(outDir, 'dossier.json'),
  buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);

console.log('Lantern Maze handed in: game/, screenshots/, dossier.json');
