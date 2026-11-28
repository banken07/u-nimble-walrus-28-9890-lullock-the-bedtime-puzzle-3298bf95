// Lullock — main.ts
// The hand-in: copy the app (game/) and its screenshots (screenshots/) into
// the output directory, then write dossier.json with buildDossier from the
// dossier house's library, vendor/makefun-game.ts. Outside the grader,
// MAKEFUN_OUTPUT_DIR stands in for /output.

import { cpSync, mkdirSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

// The gate's own caps for this competition, as competition.yaml states
// them: the dossier text at most 160 KiB, 3 to 4 screenshots at most
// 256 KiB each, game/ at most 993 files and 48 MiB.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const repoDir = process.cwd();

const gameSource = join(repoDir, 'game');
const shotsSource = join(repoDir, 'screenshots');

if (!existsSync(gameSource)) {
  throw new Error('main.ts: game/ is missing from the repository');
}
if (!existsSync(shotsSource)) {
  throw new Error('main.ts: screenshots/ is missing from the repository');
}

mkdirSync(outputDir, { recursive: true });
cpSync(gameSource, join(outputDir, 'game'), { recursive: true });
cpSync(shotsSource, join(outputDir, 'screenshots'), { recursive: true });

// The gate hands in 3 or 4 screenshots, the first by name the cover, so
// fail loudly here instead of letting buildDossier report it later.
const shotNames = readdirSync(join(outputDir, 'screenshots')).filter(
  (name) => !name.startsWith('.'),
);
if (shotNames.length < 3 || shotNames.length > 4) {
  throw new Error(
    `main.ts: screenshots/ holds ${shotNames.length} images, expected 3 or 4`,
  );
}

const dossier = buildDossier(outputDir, CAPS);
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(
  `handed in game/ (${shotNames.length} screenshots, cover ${shotNames.sort()[0]}) ` +
    `with dossier.json (${dossier.length} bytes) to ${outputDir}`,
);
