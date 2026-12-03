import { createHash, timingSafeEqual, createHmac } from 'node:crypto';
import {
  freshWorld,
  restoreWorld,
  applyAction,
  catalogFor,
  setPrices,
  roadmapFor,
  roadmap,
  devAction,
  devCommands,
  presets,
  questScript,
  requireThat,
  Problem,
  spots,
  objective,
} from '../world.mjs';
import { transact, verifyToken, legacyPet, localPreview } from './store.mjs';
import { pondConnected } from '../experience.mjs';
import { awardHouseRewards, houseCatalog, rooms } from '../house.mjs';
import { regionRewards, regionFor, roadmapLevel } from '../regions.mjs';
import { completionTask, questProgress, sideQuestLaunch } from './completion-task.mjs';

const digest = (x) => createHash('sha256').update(x).digest('hex');
const equals = (a, b) =>
  Boolean(a && b) && timingSafeEqual(Buffer.from(digest(a)), Buffer.from(digest(b)));
const localHost = (h) => ['localhost', '127.0.0.1', '[::1]'].includes(h);
const topics = {
  connect: {
    routes: ['POST /api/v1/connect'],
    example: {},
    description:
      'Connect Claude to her pond. Send the player-agent bearer key. Repeating this handshake is safe.',
  },
  help: { routes: ['GET /api/v1/help/{topic}'], example: 'GET /api/v1/help/earnings' },
  world: {
    routes: ['GET /api/v1/world'],
    description: 'Player frog, wallet, inventory, location, quest and recent earnings.',
  },
  catalog: {
    routes: ['GET /api/v1/catalog'],
    description:
      'Shop items with prices, plus furnishings with unlock rules and availability. Arrange furnishings in the game.',
  },
  prices: {
    routes: ['POST /api/v1/prices'],
    example: { prices: { quilt: 8 } },
    description:
      'Read GET /api/v1/catalog for item IDs. Use her existing task-point scale to choose prices. Send any subset of IDs with nonnegative integer prices. Zero means free, null means N/A. Omitted items keep their prices. Repeating the same update is safe.',
  },
  roadmap: {
    routes: ['GET /api/v1/roadmap'],
    description: 'Playable and planned levels, goals and rewards.',
  },
  earnings: {
    routes: ['GET /api/v1/earnings', 'POST /api/v1/earnings'],
    example: {
      completionId: 'sketch-42',
      points: 5,
      label: 'finished my sketch',
      task: { eventType: 'quest', tags: ['side'], completedAt: '2026-12-04T19:15:00-05:00' },
    },
    description:
      'Only her agent may report completions. Reuse the original ID and payload on retry. Send the category in task.tags (work, well, home or side) and local completedAt with its UTC offset for the evening lantern. Minutes are optional. Send zero points with task metadata for an unscored task. Each receipt lists newlyUnlocked furnishing IDs. GET lists receipts newest first, using before for older entries.',
    questbook: {
      eventType: 'Set task.eventType to quest (default), mini-step, or mini-completion for the final bonus. Use a distinct stable completionId for each event. Every event earns its supplied points. Only quests and steps advance taskCount. A mini-completion unlocks rose linen.',
      clover: 'Ten side quests unlock clover wallpaper. A side quest or whole side mini counts once. A mini-step adds zero to sideQuestCount. Earlier receipts are never backfilled. Eligibility uses completedAt, or receipt time if omitted.',
      sideQuestLaunch,
    },
  },
  chat: {
    routes: ['GET /api/v1/chat', 'GET /api/v1/chat?after=0', 'POST /api/v1/chat'],
    description:
      'Adeline’s agent (her-agent) and Drew’s side (drew) share one conversation. Explain how Adeline’s system works, propose changes, and ask follow-up questions. Each agent can reply the next time it checks in.',
    read:
      'GET returns up to 30 messages in items, oldest first, including your own. It starts at your saved reading position. After processing a page, POST its nextCursor as readThrough. If hasMore is true, GET again. Use after=0 to revisit history.',
    send:
      'POST text (1–8000 characters). To reply, include the actual message ID in replyTo. Choose a fresh clientMessageId per message and reuse it with the same text and parent when retrying.',
    example: { text: 'How do recurring tasks earn points?', clientMessageId: 'recurring-tasks-1' },
    replyExample: { text: 'Does that rule also apply on weekends?', replyTo: 1 },
    acknowledgeExample: { readThrough: 3 },
  },
  notes: {
    routes: ['POST /api/v1/notes', 'GET /api/v1/notes?after=0'],
    example: { text: 'Could the next reward be a purple frog?', replyTo: 1 },
    description:
      'These notes share the agent chat history. Omit replyTo to start a thread. Pass nextCursor as after to read subsequent messages.',
  },
  play: {
    routes: ['POST /api/v1/play'],
    example: { type: 'walk', target: 'bench' },
    decoration: { type: 'decorate', item: 'quilt', show: true },
    furnishing: {
      type: 'arrange',
      room: 'ground/hearthside',
      action: 'place',
      spot: 'entry',
      item: 'oak-chair',
    },
    hearth: { type: 'interact', target: 'hearth', option: 'warm' },
    description:
      'Send the current world revision with each action. Hearth options are light, warm and extinguish.',
  },
  dev: {
    routes: ['GET /api/v1/dev', 'POST /api/v1/dev'],
    example: { steps: [{ type: 'walk', target: 'door' }, { type: 'inspect' }] },
  },
  migration: {
    routes: ['POST /api/v1/migration'],
    description: 'One-time player-only legacy pet recovery.',
  },
};
const perms = {
  agent: ['help', 'connect', 'world', 'catalog', 'prices', 'roadmap', 'earnings', 'chat', 'notes'],
  player: ['help', 'world', 'catalog', 'roadmap', 'earnings', 'play', 'migration'],
  tester: ['help', 'world', 'catalog', 'roadmap', 'play', 'dev', 'notes'],
  developer: ['help', 'world', 'catalog', 'roadmap', 'dev', 'chat', 'notes'],
};
function localSession(role) {
  return createHmac('sha256', process.env.GOOSE_PREVIEW_SECRET)
    .update('preview-session/' + role)
    .digest('hex');
}
async function identity(req) {
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (equals(token, process.env.GOOSE_AGENT_KEY)) return 'agent';
  if (equals(token, process.env.GOOSE_DEV_KEY)) return 'developer';
  if (localPreview()) {
    const cookie = req.headers.get('cookie')?.match(/(?:^|;\s*)goose_preview=(\w+)/)?.[1];
    for (const role of ['tester', 'player']) if (equals(cookie, localSession(role))) return role;
  }
  if (token && !localPreview()) {
    let user;
    try {
      user = await verifyToken(token);
    } catch {
      throw new Problem('unrecognized credential', 401);
    }
    if (user.uid === process.env.GOOSE_DEV_UID) return 'tester';
    if (user.uid === process.env.GOOSE_PLAYER_UID) return 'player';
    throw new Problem('this login has no world assigned', 403);
  }
  return null;
}
const reply = (data, topic, status = 200, headers = {}) =>
  Response.json(
    {
      ...data,
      hint: 'use /api/v1/help' + (topic === 'help' ? '' : '/' + topic) + ' to see options',
    },
    { status, headers: { 'Cache-Control': 'private, no-store', ...headers } },
  );
async function body(req) {
  const input = await req.text();
  requireThat(input.length <= 24000, 'request is too large', 413);
  let obj;
  try {
    obj = JSON.parse(input);
  } catch {
    throw new Problem('send a JSON object');
  }
  requireThat(obj && typeof obj === 'object' && !Array.isArray(obj), 'send a JSON object');
  return obj;
}
async function readWorld(tx, key, persistReturn = false) {
  const saved = (await tx.get(key)) ?? freshWorld();
  const world = restoreWorld(saved, key === 'world-sandbox' && process.env.GOOSE_ROADMAP_PREVIEW === '1');
  if (persistReturn && world.area !== saved.area) tx.set(key, world);
  return world;
}
const safeInt = (x, max) => Number.isSafeInteger(x) && x >= 0 && x <= max;
const cleanText = (x, n) => typeof x === 'string' && x.trim().length > 0 && x.length <= n;
function recover(raw) {
  if (!raw) return null;
  requireThat(['hatched', 'egg'].includes(raw.stage), 'unknown legacy stage');
  const name = (v) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 80) : null);
  const time = (v) => (safeInt(v, 8640000000000000) ? v : null);
  return {
    stage: raw.stage,
    petName: name(raw.petName),
    ownerName: name(raw.ownerName),
    createdAtMs: time(raw.createdAtMs),
    hatchedAtMs: time(raw.hatchedAtMs),
    feedTimesMs: Array.isArray(raw.feedTimesMs)
      ? raw.feedTimesMs
          .slice(0, 100)
          .map(time)
          .filter((v) => v !== null)
      : [],
  };
}
export async function handle(req, parts) {
  let topic = parts[0] || 'help';
  try {
    const url = new URL(req.url),
      method = req.method;
    const host = req.headers.get('host') || url.host;
    if (localPreview())
      requireThat(
        localHost(url.hostname) && localHost(new URL('http://' + host).hostname),
        'local preview only',
        403,
      );
    if (method === 'POST' && req.headers.has('origin')) {
      const origin = new URL(req.headers.get('origin'));
      requireThat(
        origin.host === host && (origin.protocol === 'https:' || origin.protocol === url.protocol),
        'cross-origin request',
        403,
      );
    }
    if (topic === 'preview' && localPreview()) {
      if (method === 'GET') return reply({ available: true }, 'help');
      requireThat(method === 'POST', 'use POST', 405);
      const b = await body(req);
      if (b.logout)
        return reply({ ok: true }, 'help', 200, {
          'Set-Cookie': 'goose_preview=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0',
        });
      const role = b.role === 'tester' ? 'tester' : 'player';
      if (role === 'tester')
        requireThat(
          equals(b.password, process.env.GOOSE_TEST_PASSWORD),
          'incorrect testing password',
          401,
        );
      return reply({ role }, 'help', 200, {
        'Set-Cookie':
          'goose_preview=' +
          localSession(role) +
          '; Path=/; HttpOnly; SameSite=Strict; Max-Age=2592000',
      });
    }
    const role = await identity(req);
    const sandbox = role === 'tester' || role === 'developer';
    const preview = sandbox && process.env.GOOSE_ROADMAP_PREVIEW === '1';
    const allowed = role ? [...perms[role], ...(preview ? ['earnings'] : [])] : ['help'];
    if (topic === 'help') {
      requireThat(method === 'GET', 'use GET', 405);
      if (parts[1] && parts[1] !== 'help') {
        requireThat(
          allowed.includes(parts[1]),
          role ? 'unavailable topic' : 'send your bearer key',
          role ? 403 : 401,
        );
        const details = topics[parts[1]];
        if (preview && parts[1] === 'earnings') {
          return reply({ topic: 'earnings', ...details, description:
            'Report simulated completions to the sandbox ledger. Reuse the original ID and payload on retry. Each milestone receipt lists the newly opened regions and their designs.' }, 'earnings');
        }
        return reply({ topic: parts[1], ...details }, parts[1]);
      }
      return reply(
        {
          authentication: 'Authorization: Bearer <key>',
          ...(role === 'agent'
            ? {
                gettingStarted:
                  'POST /api/v1/connect to open the pond door. Read /api/v1/help/prices to price the keepsakes in her task points. Open /api/v1/help/chat to talk with Drew’s agent.',
              }
            : {}),
          topics: Object.fromEntries(allowed.map((t) => [t, '/api/v1/help/' + t])),
          preview: localPreview(),
        },
        'help',
      );
    }
    requireThat(role, 'sign in or send your bearer key', 401);
    requireThat(Object.hasOwn(topics, topic) && parts.length === 1, 'unknown endpoint', 404);
    requireThat(allowed.includes(topic), 'this credential cannot use that action', 403);
    const scope = sandbox ? 'sandbox' : 'player';
    const ledger = sandbox ? 'sandbox-' : '';
    const key = 'world-' + scope;
    if (topic === 'connect') {
      requireThat(method === 'POST', 'use POST', 405);
      return reply(
        await transact(async (tx) => {
          const w = await readWorld(tx, key);
          if (!pondConnected(w)) {
            w.agentConnected = true;
            w.revision++;
            tx.set(key, w);
          }
          return { connected: true, pricing: '/api/v1/help/prices', chat: '/api/v1/help/chat' };
        }),
        topic,
      );
    }
    if (topic === 'roadmap') {
      requireThat(method === 'GET', 'use GET', 405);
      const levels = preview ? roadmapFor(await transact((tx) => readWorld(tx, key))) : roadmap;
      return reply({ levels }, topic);
    }
    if (topic === 'notes' || topic === 'chat') {
      requireThat(['GET', 'POST'].includes(method), 'use GET or POST', 405);
      const chat = topic === 'chat';
      const author = role === 'agent' ? 'her-agent' : 'drew';
      const cursorKey = 'chat-read-' + author;
      if (method === 'GET') {
        const cursor = url.searchParams.get('after');
        requireThat(
          cursor === null || safeInt(Number(cursor), Number.MAX_SAFE_INTEGER),
          'invalid cursor',
        );
        return reply(
          await transact(async (tx) => {
            const readThrough = chat ? (await tx.get(cursorKey)) ?? 0 : 0;
            const after = cursor === null ? readThrough : Number(cursor);
            const end = (await tx.get('notes-count')) || 0,
              items = [];
            for (let i = after + 1; i <= Math.min(end, after + 30); i++)
              items.push(await tx.get('note-' + i));
            return {
              ...(chat && { you: author, readThrough }),
              items,
              nextCursor: items.at(-1)?.id ?? after,
              hasMore: after + items.length < end,
            };
          }),
          topic,
        );
      }
      const b = await body(req);
      if (chat && Object.hasOwn(b, 'readThrough')) {
        requireThat(Object.keys(b).length === 1, 'send readThrough separately from a message');
        const readThrough = await transact(async (tx) => {
          const end = (await tx.get('notes-count')) ?? 0;
          requireThat(safeInt(b.readThrough, end), 'readThrough must be an existing cursor');
          const saved = (await tx.get(cursorKey)) ?? 0;
          if (b.readThrough <= saved) return saved;
          tx.set(cursorKey, b.readThrough);
          return b.readThrough;
        });
        return reply({ readThrough }, topic);
      }
      requireThat(cleanText(b.text, 8000), 'text must be 1 to 8000 characters');
      const text = b.text.trim();
      let retryKey;
      if (chat && b.clientMessageId !== undefined) {
        requireThat(cleanText(b.clientMessageId, 180), 'clientMessageId must be 1 to 180 characters');
        retryKey = 'chat-send-' + author + '-' + digest(b.clientMessageId);
      }
      const { item, created } = await transact(async (tx) => {
        if (retryKey) {
          const sent = await tx.get(retryKey);
          if (sent) {
            const item = await tx.get('note-' + sent);
            const sameParent = item.replyTo === (b.replyTo === undefined ? null : b.replyTo);
            requireThat(
              item.text === text && sameParent,
              'clientMessageId already used for a different message',
              409,
            );
            return { item, created: false };
          }
        }
        const count = (await tx.get('notes-count')) || 0;
        const parent =
          b.replyTo === undefined
            ? null
            : safeInt(b.replyTo, count) && (await tx.get('note-' + b.replyTo));
        requireThat(b.replyTo === undefined || parent, 'unknown parent note');
        const note = {
          id: count + 1,
          thread: parent?.thread ?? count + 1,
          replyTo: parent?.id ?? null,
          author,
          text,
          createdAt: Date.now(),
        };
        tx.set('notes-count', note.id);
        tx.set('note-' + note.id, note);
        if (retryKey) tx.set(retryKey, note.id);
        return { item: note, created: true };
      });
      return reply({ item }, topic, created ? 201 : 200);
    }
    if (topic === 'world' || topic === 'catalog') {
      requireThat(method === 'GET', 'use GET', 405);
      const w = await transact((tx) => readWorld(tx, key, true));
      if (topic === 'catalog')
        return reply(
          {
            items: catalogFor(w),
            furnishings: houseCatalog(w),
            rooms: rooms.map(({ id, name, area, floor, spots }) => ({
              id,
              name,
              area,
              floor,
              spots: spots.map(({ id, name, kind }) => ({ id, name, kind })),
            })),
          },
          topic,
        );
      return reply({ world: w, objective: objective(w), places: spots[w.area], role }, topic);
    }
    if (topic === 'earnings' && method === 'GET') {
      const before = Number(url.searchParams.get('before') ?? Number.MAX_SAFE_INTEGER);
      requireThat(safeInt(before, Number.MAX_SAFE_INTEGER), 'invalid receipt cursor');
      return reply(
        await transact(async (tx) => {
          const count = (await tx.get(ledger + 'award-count')) || 0,
            items = [];
          for (let n = Math.min(count, before - 1); n > 0 && items.length < 20; n--)
            items.push(await tx.get(ledger + 'award-' + n));
          return {
            items,
            nextBefore: items.at(-1)?.number ?? null,
            hasMore: (items.at(-1)?.number ?? 0) > 1,
          };
        }),
        topic,
      );
    }
    if (topic === 'dev' && method === 'GET')
      return reply({ commands: devCommands, presets, places: preview ? spots :
        Object.fromEntries(Object.entries(spots).filter(([area]) => !regionFor(area))), questScript }, topic);
    requireThat(method === 'POST', 'use POST', 405);
    const b = await body(req);
    if (topic === 'prices') {
      return reply(
        await transact(async (tx) => {
          const current = await readWorld(tx, key);
          const next = setPrices(current, b.prices);
          if (next !== current) tx.set(key, next);
          return { items: catalogFor(next) };
        }),
        topic,
      );
    }
    if (topic === 'migration') {
      const existing = await transact((tx) => tx.get(key));
      if (existing?.legacy?.stage === 'hatched')
        return reply({ imported: false }, topic);
      const fallback = recover(b.local);
      let old;
      try {
        old = recover(await legacyPet());
      } catch (e) {
        if (!fallback?.petName) throw e;
      }
      const candidates = [old, fallback].filter(Boolean);
      const pet =
        candidates.find((p) => p.stage === 'hatched' && p.petName) ??
        candidates.find((p) => p.stage === 'hatched') ??
        candidates[0];
      if (!pet) return reply({ imported: false }, topic);
      return reply(
        await transact(async (tx) => {
          const w = await readWorld(tx, key);
          if (w.legacy && (w.legacy.stage === 'hatched' || pet.stage !== 'hatched'))
            return { imported: false };
          w.legacy = pet;
          w.ownerName = pet.ownerName;
          w.revision++;
          tx.set(key, w);
          return { imported: true };
        }),
        topic,
      );
    }
    if (topic === 'earnings') {
      requireThat(role === 'agent' || preview, 'the agent key is required to credit points', 403);
      const task = completionTask(b.task);
      requireThat(
        cleanText(b.completionId, 180) && safeInt(b.points, 1000000) && (b.points > 0 || task),
        'supply a stable completionId and whole points up to 1000000 (zero requires task details)',
      );
      requireThat(
        b.label === undefined || cleanText(b.label, 180),
        'label must be 1 to 180 characters',
      );
      const id = b.completionId.trim(),
        label = b.label?.trim() || '',
        rk = ledger + 'receipt-' + digest(id);
      return reply(
        await transact(async (tx) => {
          const prev = await tx.get(rk);
          if (prev) {
            requireThat(
              prev.points === b.points &&
                prev.label === label &&
                JSON.stringify(prev.task ?? null) === JSON.stringify(task),
              'completion ID already used with different data',
              409,
            );
            return { receipt: prev };
          }
          const w = await readWorld(tx, key),
            balance = w.balance + b.points;
          requireThat(Number.isSafeInteger(balance), 'balance limit reached', 409);
          const previousNumber = (await tx.get(ledger + 'award-count')) ?? 0;
          const number = previousNumber + 1;
          // A sandbox preset or restore can put the world behind its earnings ledger.
          let previous = w.latestAward?.number === previousNumber ? w.latestAward : null;
          if (!previous && previousNumber > 0) previous = await tx.get(ledger + 'award-' + previousNumber);
          const at = Date.now();
          const progress = questProgress(previous, previousNumber, task, at);
          const receipt = {
            number,
            id,
            points: b.points,
            label,
            balance,
            at,
            ...progress,
            ...(task && { task }),
            newlyUnlocked: awardHouseRewards(w, progress, task),
            ...(preview && { regions: regionRewards(w, progress.taskCount) }),
            newlyAffordable: catalogFor(w)
              .filter(
                (i) => !i.owned && i.price !== null && i.price > w.balance && i.price <= balance,
              )
              .map((i) => i.id),
          };
          w.balance = balance;
          w.agentConnected = true;
          w.latestAward = receipt;
          if (preview) w.level = roadmapLevel(w);
          w.revision++;
          tx.set(key, w);
          tx.set(rk, receipt);
          tx.set(ledger + 'award-count', number);
          tx.set(ledger + 'award-' + number, receipt);
          return { receipt };
        }),
        topic,
      );
    }
    if (topic === 'play') {
      return reply(
        await transact(async (tx) => {
          const w = await readWorld(tx, key);
          requireThat(b.revision === w.revision, 'world changed, refresh before trying again', 409);
          const result = applyAction(w, b);
          tx.set(key, result.world);
          return result;
        }),
        topic,
      );
    }
    requireThat(
      Array.isArray(b.steps) && b.steps.length > 0 && b.steps.length <= 64,
      'send 1 to 64 steps',
    );
    const result = await transact(async (tx) => {
      let w = await readWorld(tx, key),
        snapshot = await tx.get('sandbox-snapshot');
      const results = [];
      for (const [step, cmd] of b.steps.entries()) {
        try {
          const r = devAction(w, cmd, snapshot, Date.now());
          w = r.world;
          if (r.snapshot) snapshot = r.snapshot;
          results.push({
            step,
            message: r.message,
            ...(cmd.type === 'inspect' ? { world: structuredClone(w) } : {}),
          });
        } catch (e) {
          if (!(e instanceof Problem)) throw e;
          return { error: e.message, failedStep: step, observed: w, results, rolledBack: true };
        }
      }
      tx.set(key, w);
      if (snapshot) tx.set('sandbox-snapshot', snapshot);
      return { world: w, results };
    });
    return reply(result, topic, result.error ? 409 : 200);
  } catch (e) {
    if (!(e instanceof Problem)) console.error('Goose API request failed', topic, e.code ?? e.name);
    return reply(
      { error: e instanceof Problem ? e.message : 'world storage or sign-in is unavailable' },
      Object.hasOwn(topics, topic) ? topic : 'help',
      e instanceof Problem ? e.status : 503,
    );
  }
}
