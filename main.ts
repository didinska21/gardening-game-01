import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

// EMBERGARDEN's offline entry for best-gardening-game-20261201-2200.
const sourceRoot = dirname(fileURLToPath(import.meta.url));
const outputRoot = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function reportDossierRefusals(error: unknown): never {
  // Print every reported refusal, including all members of nested aggregates.
  const pending: unknown[] = [error];
  while (pending.length > 0) {
    const refusal = pending.shift();
    if (refusal instanceof AggregateError) {
      pending.unshift(...refusal.errors);
    } else if (Array.isArray(refusal)) {
      pending.unshift(...refusal);
    } else {
      const limit = refusal instanceof DossierError && refusal.limit ? ` [${refusal.limit}]` : '';
      const message = refusal instanceof Error ? refusal.message : String(refusal);
      console.error(`Dossier refusal${limit}: ${message}`);
    }
  }
  process.exit(1);
}

function packageGarden(): void {
  const folders = ['game', 'screenshots'];
  // A mistaken output path must never overwrite the authored entry.
  if (outputRoot === sourceRoot || folders.some(name => {
    const source = join(sourceRoot, name);
    const target = join(outputRoot, name);
    return outputRoot === source || outputRoot.startsWith(source + sep)
      || sourceRoot === target || sourceRoot.startsWith(target + sep);
  })) {
    throw new Error('MAKEFUN_OUTPUT_DIR overlaps the source entry; choose a separate output directory.');
  }

  mkdirSync(outputRoot, { recursive: true });
  rmSync(join(outputRoot, 'dossier.json'), { force: true });
  for (const name of folders) {
    const target = join(outputRoot, name);
    rmSync(target, { recursive: true, force: true });
    cpSync(join(sourceRoot, name), target, { recursive: true, dereference: false });
  }

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outputRoot, caps);
  } catch (error) {
    reportDossierRefusals(error);
  }
  writeFileSync(join(outputRoot, 'dossier.json'), dossier);
  console.log(`EMBERGARDEN packaged: game/, screenshots/, dossier.json (${dossier.byteLength} bytes).`);
}

try {
  packageGarden();
} catch (error) {
  console.error(`EMBERGARDEN packaging failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
