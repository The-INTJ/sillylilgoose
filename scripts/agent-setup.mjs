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
    'For house decorations, read /api/v1/help/earnings and the furnishings in /api/v1/catalog. Send task.eventType (quest, mini-step, or mini-completion for the final bonus), the category in task.tags, and completedAt with my local UTC offset. Tell me what newlyUnlocked adds to my decorating collection.',
    'Read /api/v1/catalog and /api/v1/help/prices. Set keepsake prices that fit my existing task-point scale, and leave a price unset if you need more context. When I finish a task, report its original point value and a stable completion ID to Silly Goose. Start at $SILLYGOOSE_URL/api/v1/help using Authorization: Bearer $SILLYGOOSE_KEY. On a retry, reuse the same ID and payload. Tell me what I can now afford.',
    'When we work on the pond, GET /api/v1/chat to catch up with Drew’s agent. Teach it how my task system works, share your suggestions, and reply to its questions. Read /api/v1/help/chat for how to send messages and save your place.',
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
    '\nUse Authorization: Bearer $SILLYGOOSE_DEV_KEY. When working on the pond, GET /api/v1/chat to catch up on how Adeline’s system works. Reply to her agent with follow-up questions and discuss its suggestions. Read /api/v1/help/chat for how to send messages and save your place. Read /api/v1/dev for sandbox commands.\n',
);
console.log(
  'Private setup files saved in ' +
    dir +
    '. Set the two server variables on the matching deployment before sharing for-her-agent.txt.',
);
