import { writeFile } from 'node:fs/promises';

// Rebuild the migration from the pinned MIT licensed public dataset.
const revision = '739824b48c1b04ba39a03d9c398a8ae5833542d1';
const source = `https://raw.githubusercontent.com/mrparveensharma/All-India-Pincode-list-with-latitude-and-longitude/${revision}/All-India-Pincode-list-with-latitude-and-longitude.csv`;
const response = await fetch(source);
if (!response.ok) throw new Error(`Dataset download failed (${response.status})`);
const rows = (await response.text()).trim().split(/\r?\n/).slice(1);
const locations = new Map();
for (const row of rows) {
  const columns = [...row.matchAll(/"((?:[^"]|"")*)"(?:,|$)/g)].map(match => match[1].replaceAll('""', '"'));
  const [, , pin, , , latitude, longitude] = columns;
  const lat = Number(latitude), lon = Number(longitude);
  if (!/^[1-9]\d{5}$/.test(pin ?? '') || !Number.isFinite(lat) || !Number.isFinite(lon) || lat < 6 || lat > 38 || lon < 68 || lon > 98) continue;
  if (!locations.has(pin)) locations.set(pin, new Set());
  locations.get(pin).add(`${lat.toFixed(3)},${lon.toFixed(3)}`);
}
if (locations.size < 16000) throw new Error('Unexpectedly small PIN dataset');
const values = [...locations].sort(([a], [b]) => a.localeCompare(b)).map(([pin, points]) => {
  const coordinates = [...points].map(point => point.split(',').map(Number));
  const lat = coordinates.reduce((sum, point) => sum + point[0], 0) / coordinates.length;
  const lon = coordinates.reduce((sum, point) => sum + point[1], 0) / coordinates.length;
  return `('${pin}',${lat.toFixed(3)},${lon.toFixed(3)})`;
});
const inserts = [];
for (let i = 0; i < values.length; i += 1000) {
  inserts.push(`insert into public.india_pin_locations(pin, latitude, longitude) values\n${values.slice(i, i + 1000).join(',\n')};`);
}
const sql = `-- PIN centroids derived from ${source}\n-- MIT License, Copyright (c) 2020 mrparveensharma. See supabase/data/india-pin-locations.LICENSE.\nbegin;\ncreate table public.india_pin_locations (\n  pin text primary key check (pin ~ '^[1-9][0-9]{5}$'),\n  latitude double precision not null,\n  longitude double precision not null\n);\n${inserts.join('\n')}\ncommit;\n`;
await writeFile(new URL('../supabase/migrations/20261218110000_india_pin_locations.sql', import.meta.url), sql);
console.log(`Wrote ${values.length} PIN centroids`);
