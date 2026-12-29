import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

// Generated @chirag127/oriz-theme/static.css from the approved immutable artifact.
const expectedHash = '41508fd15c63b339c84f26c7e3e262a3cfdd671e24c3d9b6f53cfdacfa8ba6ba';
const source = process.argv[2] ?? import.meta.resolve('@chirag127/oriz-theme/static.css');
const bytes = await readFile(source.startsWith('file:') ? new URL(source) : source);
const hash = createHash('sha256').update(bytes).digest('hex');
if (hash !== expectedHash) throw new Error(`Unapproved stylesheet hash: ${hash}`);
const target = new URL('./css/extended/000-oriz-design.css', import.meta.url);
await writeFile(target, bytes);
await writeFile(new URL('./css/extended/000-oriz-design.sha256', import.meta.url), `${hash}  000-oriz-design.css\n`);
console.log(`000-oriz-design.css: ${hash} (${bytes.length} bytes)`);
