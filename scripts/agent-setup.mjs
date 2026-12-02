import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const url = new URL(process.argv[2] || 'http://missing');
if (
  url.protocol !== 'https:' ||
  url.username ||
  url.password ||
  url.pathname !== '/' ||
  url.search ||
  url.hash
) {
  throw new Error(
    'Supply the HTTPS origin of your configured game, for example npm run agent:setup -- https://your-game.example',
  );
}
const dir = resolve('.goose-preview', 'handoffs', url.host.replaceAll(':', '-') + '-' + Date.now());
mkdirSync(dir, { recursive: true });
const key = () => randomBytes(32).toString('base64url');
const player = key(),
  dev = key();
const save = (name, text) => writeFileSync(resolve(dir, name), text, { mode: 0o600, flag: 'wx' });
save('server.env', 'GOOSE_AGENT_KEY=' + player + '\nGOOSE_DEV_KEY=' + dev + '\n');
save(
  'for-her-agent.txt',
  [
    'Little Lantern Pond',
    '',
    'Give your agent these two environment variables:',
    'SILLYGOOSE_URL=' + url.origin,
    'SILLYGOOSE_KEY=' + player,
    '',
    'Add this to CLAUDE.md:',
    'For house decorations, read /api/v1/help/earnings and the furnishings in /api/v1/catalog. Include matching task tags, elapsed minutes and the local completion timestamp with its UTC offset when known. Tell me what newlyUnlocked adds to my decorating collection.',
    'Read /api/v1/catalog and /api/v1/help/prices. Set keepsake prices that fit my existing task-point scale, and leave a price unset if you need more context. When I finish a task, report its original point value and a stable completion ID to Silly Goose. Start at $SILLYGOOSE_URL/api/v1/help using Authorization: Bearer $SILLYGOOSE_KEY. On a retry, reuse the same ID and payload. Tell me what I can now afford. When we talk about the design, check /api/v1/notes for replies and post our suggestions there.',
    '',
    'Opening request:',
    'curl -sS -X POST -H "Authorization: Bearer $SILLYGOOSE_KEY" "$SILLYGOOSE_URL/api/v1/connect"',
    'curl -sS -H "Authorization: Bearer $SILLYGOOSE_KEY" "$SILLYGOOSE_URL/api/v1/help"',
    '',
  ].join('\n'),
);
save(
  'for-drew-agent.txt',
  'SILLYGOOSE_URL=' +
    url.origin +
    '\nSILLYGOOSE_DEV_KEY=' +
    dev +
    '\nRead /api/v1/dev with the developer bearer key for sandbox commands. Use /api/v1/notes to read and reply to her agent.\n',
);
console.log(
  'Private setup files saved in ' +
    dir +
    '. Set the two server variables on the matching deployment before sharing for-her-agent.txt.',
);
