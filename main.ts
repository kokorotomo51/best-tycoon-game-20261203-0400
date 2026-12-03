// Ember Lane's hand-in program (Node 22, standard library only). It copies
// the game's static files and the screenshots from beside this file into
// the output directory and writes dossier.json with the vendored make.fun
// library, exactly as the kit's scorer rebuilds it. Outside the grader,
// MAKEFUN_OUTPUT_DIR stands in for /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(listProblems(out));
  process.exitCode = 1;
}

/**
 * A plain-language list of what the output directory holds that the
 * dossier caps would refuse, for reading in a local run before submitting:
 * the screenshot files with their sizes, and the game tree's entry count
 * and total bytes. buildDossier's own error above names the first refusal.
 */
function listProblems(dir) {
  const lines = [];
  const shotsDir = join(dir, 'screenshots');
  if (existsSync(shotsDir)) {
    for (const name of readdirSync(shotsDir).sort()) {
      const path = join(shotsDir, name);
      if (!lstatSync(path).isFile()) continue;
      lines.push(`  screenshots/${name}: ${lstatSync(path).size} bytes`);
    }
  }
  let entries = 0;
  let bytes = 0;
  const stack = [join(dir, 'game')];
  while (stack.length > 0) {
    const current = stack.pop();
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      entries++;
      const path = join(current, entry.name);
      if (entry.isDirectory()) stack.push(path);
      else if (entry.isFile()) bytes += lstatSync(path).size;
    }
  }
  lines.push(`  game/: ${entries} entries, ${bytes} bytes`);
  return lines.join('\n');
}
