import { readFileSync, writeFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const indexPath = resolve(__dirname, '../../lib/api-zod/src/index.ts');
let content = readFileSync(indexPath, 'utf8');
content = content.replace(`export * from "./generated/types";\n`, '');
writeFileSync(indexPath, content);
console.log('Fixed api-zod/src/index.ts - removed duplicate types export');
