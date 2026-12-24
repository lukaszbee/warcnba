import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NBA_TEAMS } from '../js/teams.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, '..', 'assets', 'logos');

await mkdir(outDir, { recursive: true });

let ok = 0;
const failed = [];

await Promise.all(
  NBA_TEAMS.map(async (team) => {
    const url = `https://cdn.nba.com/logos/nba/${team.id}/primary/L/logo.svg`;
    const filePath = resolve(outDir, `${team.abbr.toLowerCase()}.svg`);
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0',
          Accept: 'image/svg+xml,*/*',
        },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const svg = await res.text();
      if (!svg.includes('<svg')) throw new Error('Invalid SVG content');
      await writeFile(filePath, svg, 'utf8');
      ok += 1;
    } catch (err) {
      failed.push({ team: team.abbr, url, error: err.message });
    }
  }),
);

console.log(`Downloaded ${ok}/${NBA_TEAMS.length} NBA logos.`);
if (failed.length > 0) {
  console.error('Failed:', failed);
  process.exit(1);
}
