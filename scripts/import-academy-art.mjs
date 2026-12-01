// Development-only, pinned imports. Runtime artwork is always served locally.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const kit = 'public/art/space/station-kit/';
const manifest = JSON.parse(await readFile(kit + 'sources.json', 'utf8'));
const revision = manifest.revision;
const imports = [
  ['chair-office.png', 'Furniture/chairs.rsi/office-dark.png', 'tgstation contributors'],
  ['chair-shuttle.png', 'Furniture/chairs.rsi/shuttle.png', 'tgstation contributors'],
  ['chair-meta.json', 'Furniture/chairs.rsi/meta.json', 'Complete family notices retained in metadata'],
  ['cabinet-filing.png', 'Storage/cabinets.rsi/filingcabinet.png', 'EmoGarbage404'],
  ['cabinet-tall.png', 'Storage/cabinets.rsi/tallcabinet.png', 'EmoGarbage404'],
  ['cabinet-meta.json', 'Storage/cabinets.rsi/meta.json', 'EmoGarbage404'],
  ['server.png', 'Machines/server.rsi/server.png', 'CEV-Eris contributors'],
  ['server-on.png', 'Machines/server.rsi/server-on.png', 'CEV-Eris contributors'],
  ['server-meta.json', 'Machines/server.rsi/meta.json', 'Complete family notices retained in metadata'],
];
async function download(url, path) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status}: ${url}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  await writeFile(path, bytes);
  return createHash('sha256').update(bytes).digest('hex');
}
for (const [file, path, credit] of imports) {
  const source = 'Resources/Textures/Structures/' + path;
  const sha256 = await download(
    `https://raw.githubusercontent.com/space-wizards/space-station-14/${revision}/${source}`,
    kit + file,
  );
  const row = { file, source, license: 'CC-BY-SA-3.0', credit, sha256 };
  const index = manifest.files.findIndex((f) => f.file === file);
  if (index < 0) manifest.files.push(row);
  else manifest.files[index] = row;
}
await writeFile(kit + 'sources.json', JSON.stringify(manifest, null, 2) + '\n');
let attribution = await readFile(kit + 'ATTRIBUTION.html', 'utf8');
if (!attribution.includes('cabinet-filing.png')) {
  attribution = attribution.replace(
    '</tbody>',
    imports
      .filter(([file]) => file.endsWith('.png'))
      .map(
        ([file, path, credit]) =>
          `<tr><td>${file}</td><td>${credit}; full upstream notices in family metadata</td><td>CC-BY-SA-3.0</td><td><a href="https://github.com/space-wizards/space-station-14/blob/${revision}/Resources/Textures/Structures/${path}">Original source</a></td></tr>`,
      )
      .join('\n') + '</tbody>',
  );
  await writeFile(kit + 'ATTRIBUTION.html', attribution);
}

const planetRevision = '8ec6ee305527946ae415f4e7875587c974add273';
const planetRoot = 'public/art/space/planets/';
await mkdir(planetRoot + 'source', { recursive: true });
const sources = [
  'LICENSE',
  'Planets/LandMasses/PlanetUnder.gdshader',
  'Planets/LandMasses/PlanetLandmass.gdshader',
  'Planets/NoAtmosphere/NoAtmosphere.gdshader',
];
const files = [];
for (const source of sources) {
  const file = source === 'LICENSE' ? 'LICENSE.txt' : 'source/' + source.split('/').at(-1);
  const sha256 = await download(
    `https://raw.githubusercontent.com/Deep-Fold/PixelPlanets/${planetRevision}/${source}`,
    planetRoot + file,
  );
  files.push({ file, source, sha256 });
}
await writeFile(
  planetRoot + 'sources.json',
  JSON.stringify(
    {
      repository: 'https://github.com/Deep-Fold/PixelPlanets',
      revision: planetRevision,
      license: 'MIT',
      credit: 'Copyright (c) 2020 Deep-Fold',
      files,
    },
    null,
    2,
  ) + '\n',
);
console.log(
  `Imported ${imports.length} SS14 files and ${sources.length} PixelPlanets source/license files at pinned revisions.`,
);
