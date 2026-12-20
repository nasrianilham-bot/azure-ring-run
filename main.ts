// Azure Ring Run — entry point (Node 22).
// Verifies the deliverable files and writes dossier.json describing them.
// The playable game itself is static: open game/index.html in Chrome.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));

const deliverables = [
  'game/index.html',
  'game/bundle.js',
  'game/game.js',
  'src/game.js',
  'screenshots/01-chase-ring-ahead.png',
  'screenshots/02-threading-the-ring.png',
  'screenshots/03-boost-over-coast.png',
  'screenshots/04-island-and-runway.png',
  'README.md',
  'LICENSE',
];

const files = deliverables.map((rel) => {
  const abs = join(root, rel);
  if (!existsSync(abs)) throw new Error(`Missing deliverable: ${rel}`);
  const bytes = readFileSync(abs);
  return {
    path: rel,
    bytes: statSync(abs).size,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  };
});

const dossier = {
  title: 'Azure Ring Run',
  kind: 'flight-game',
  summary:
    'Original offline flight game: thread 12 golden rings over a procedural ' +
    'island in a desktop browser, keyboard and mouse, chase and cockpit ' +
    'cameras, full HUD with altitude, airspeed, heading and minimap.',
  play: 'game/index.html',
  screenshots: files.filter((f) => f.path.startsWith('screenshots/')).map((f) => f.path),
  controls: ['mouse steer', 'W/S throttle', 'A/D bank', 'Space boost', 'C camera', 'R restart'],
  network: 'none at runtime; all assets procedural and bundled',
  files,
};

writeFileSync(join(root, 'dossier.json'), JSON.stringify(dossier, null, 2) + '\n');
console.log(`dossier.json written: ${files.length} files verified`);
for (const f of files) console.log(`  ${f.path}  ${f.bytes} bytes`);
