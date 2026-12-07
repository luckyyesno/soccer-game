// Tiny Pitch 5v5 — hand-in program.
//
// Copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with buildDossier from the
// kit's vendor/makefun-game.ts. Node 22+, standard library only.
//
// Usage:  MAKEFUN_OUTPUT_DIR=out node main.ts
// Without MAKEFUN_OUTPUT_DIR it writes to /output (the grader's path).
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)));
const OUTPUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

// The caps the scorer enforces (RULES.txt, "The gate"): game/ at most 993
// entries and 48 MiB, index.html at most 1 MiB, screenshots at most 4 files
// of 256 KiB, dossier text at most 160 KiB.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

function checkInputs(): void {
  const gameDir = join(REPO_ROOT, 'game');
  const shotsDir = join(REPO_ROOT, 'screenshots');
  const license = join(REPO_ROOT, 'LICENSE');
  if (!existsSync(gameDir) || !statSync(gameDir).isDirectory()) fail('game/ is missing');
  if (!existsSync(join(gameDir, 'index.html'))) fail('game/index.html is missing');
  if (!existsSync(shotsDir) || !statSync(shotsDir).isDirectory()) fail('screenshots/ is missing');
  const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.'));
  if (shots.length < 3 || shots.length > 4) fail(`screenshots/ must hold 3 or 4 images, found ${shots.length}`);
  if (!existsSync(license)) fail('LICENSE is missing');
  for (const shot of shots) {
    if (!/\.(png|jpe?g)$/i.test(shot)) fail(`screenshot ${shot} is not a PNG or JPEG`);
    if (statSync(join(shotsDir, shot)).size > 262144) fail(`screenshot ${shot} is over 256 KiB`);
  }
}

function copyTree(src: string, dest: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const from = join(dir, name);
      const to = join(dest, name);
      const st = statSync(from);
      if (st.isDirectory()) {
        mkdirSync(to, { recursive: true });
        walk(from);
      } else if (st.isFile()) {
        mkdirSync(dirname(to), { recursive: true });
        copyFileSync(from, to);
        files += 1;
        bytes += st.size;
      }
    }
  };
  walk(src);
  return { files, bytes };
}

function main(): void {
  checkInputs();
  mkdirSync(OUTPUT_DIR, { recursive: true });
  mkdirSync(join(OUTPUT_DIR, 'game'), { recursive: true });
  mkdirSync(join(OUTPUT_DIR, 'screenshots'), { recursive: true });

  const game = copyTree(join(REPO_ROOT, 'game'), join(OUTPUT_DIR, 'game'));
  const shots = copyTree(join(REPO_ROOT, 'screenshots'), join(OUTPUT_DIR, 'screenshots'));

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(OUTPUT_DIR, CAPS);
  } catch (err) {
    fail(`buildDossier refused the entry: ${err instanceof Error ? err.message : String(err)}`);
  }
  writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);

  // Keep the vendor helper out of the output: only game/, screenshots/ and
  // dossier.json belong in /output.
  const gameIndex = statSync(join(OUTPUT_DIR, 'game', 'index.html')).size;
  console.log('Tiny Pitch 5v5 — hand-in complete');
  console.log(`  output:      ${OUTPUT_DIR}`);
  console.log(`  game/:       ${game.files} files, ${game.bytes} bytes (index.html ${gameIndex} bytes)`);
  console.log(`  screenshots/: ${shots.files} files, ${shots.bytes} bytes`);
  console.log(`  dossier.json: ${dossier.length} bytes`);
}

main();
