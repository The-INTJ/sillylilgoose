import { randomBytes } from 'node:crypto';
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';

const roadmapPreview = process.argv.includes('--roadmap');
const dir = resolve(process.env.GOOSE_PREVIEW_DIR || (roadmapPreview ? '.goose-preview/roadmap' : '.goose-preview'));
mkdirSync(dir, { recursive: true });
const file = resolve(dir, 'credentials.json');
if (!existsSync(file)) {
  const keys = Object.fromEntries(
    ['GOOSE_AGENT_KEY', 'GOOSE_DEV_KEY', 'GOOSE_TEST_PASSWORD', 'GOOSE_PREVIEW_SECRET'].map((k) => [
      k,
      randomBytes(24).toString('base64url'),
    ]),
  );
  writeFileSync(file, JSON.stringify(keys, null, 2), { mode: 0o600, flag: 'wx' });
}
const env = {
  ...process.env,
  ...JSON.parse(readFileSync(file, 'utf8')),
  ...(roadmapPreview && { GOOSE_ROADMAP_PREVIEW: '1' }),
  GOOSE_LOCAL_PREVIEW: '1',
  GOOSE_PREVIEW_DIR: dir,
};
const port = process.env.PORT || (roadmapPreview ? '3038' : '3028');
console.log('Local game preview at http://127.0.0.1:' + port + ' — test credentials in ' + file);
const child = spawn(
  process.execPath,
  ['node_modules/next/dist/bin/next', 'dev', '--hostname', '127.0.0.1', '--port', port],
  { env, stdio: 'inherit' },
);
for (const s of ['SIGTERM', 'SIGINT']) process.once(s, () => child.kill());
child.once('exit', (code) => process.exit(code ?? 0));
