// Sync styles.css into the CSS block in client.js.
// DSH's dynamic client loader has no raw stylesheet asset route, so the
// authored CSS lives in styles.css and is inlined into the client bundle.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const dir = path.dirname(fileURLToPath(import.meta.url));
const css = readFileSync(path.join(dir, 'styles.css'), 'utf8')
  .replace(/\r\n/g, '\n')
  .trimEnd() + '\n';
const escaped = css.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
const clientPath = path.join(dir, 'client.js');
const source = readFileSync(clientPath, 'utf8');
const start = '    // BEGIN YOMIKATA_CSS (generated from styles.css by build-css.mjs; do not edit here)\n';
const end = '    // END YOMIKATA_CSS';
const a = source.indexOf(start);
const b = source.indexOf(end, a);
if (a === -1 || b === -1) throw new Error('CSS markers not found in client.js');
const block = start + '    const CSS = `' + escaped + '`;\n' + end;
writeFileSync(clientPath, source.slice(0, a) + block + source.slice(b + end.length), 'utf8');
console.log(`client.js CSS updated from styles.css (${css.length} chars)`);
