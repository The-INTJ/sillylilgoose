import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export const localPreview = () =>
  process.env.GOOSE_LOCAL_PREVIEW === '1' && process.env.NODE_ENV !== 'production';
export function admin() {
  const named = getApps().find((app) => app.name === 'goose-world');
  if (named) return named;
  const json = process.env.GOOSE_FIREBASE_SERVICE_ACCOUNT;
  return initializeApp(
    {
      credential: json ? cert(JSON.parse(json)) : applicationDefault(),
      projectId: process.env.GOOSE_FIREBASE_PROJECT || 'sillygoose-cfc85',
    },
    'goose-world',
  );
}
export const verifyToken = (token) => getAuth(admin()).verifyIdToken(token);
export async function legacyPet() {
  if (localPreview()) return null;
  const snap = await getFirestore(admin()).doc('pets/current').get();
  if (!snap.exists) return null;
  const p = snap.data();
  return {
    petName: p.petName ?? null,
    ownerName: p.ownerName ?? null,
    stage: p.stage ?? 'egg',
    createdAtMs: p.createdAt?.toMillis?.() ?? null,
    hatchedAtMs: p.hatchedAt?.toMillis?.() ?? null,
    feedTimesMs: (p.feedTimes ?? []).map((t) => t.toMillis()),
  };
}
// The loopback preview runs as a single Next process. Serialise its atomic file replacements across hot reloads.
async function fileTransaction(fn) {
  const dir = process.env.GOOSE_PREVIEW_DIR || path.join(process.cwd(), '.goose-preview');
  const run = async () => {
    await mkdir(dir, { recursive: true });
    const file = path.join(dir, 'worlds.json');
    let data = {};
    try {
      data = JSON.parse(await readFile(file, 'utf8'));
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
    }
    let dirty = false;
    const result = await fn({
      get: async (key) => data[key] ?? null,
      set: (key, v) => {
        dirty = true;
        data[key] = v;
      },
    });
    if (dirty) {
      const temp = file + '.' + randomUUID();
      await writeFile(temp, JSON.stringify(data), { mode: 0o600 });
      await rename(temp, file);
    }
    return result;
  };
  const next = (globalThis.__gooseFileQueue ?? Promise.resolve()).then(run);
  globalThis.__gooseFileQueue = next.catch(() => {});
  return next;
}
export async function transact(fn) {
  if (process.env.NODE_ENV !== 'production' && localPreview()) return fileTransaction(fn);
  const db = getFirestore(admin(), process.env.GOOSE_WORLD_DATABASE || 'goose-world');
  return db.runTransaction((tx) =>
    fn({
      get: async (key) => {
        const snap = await tx.get(db.collection('records').doc(key));
        return snap.exists ? JSON.parse(snap.data().json) : null;
      },
      set: (key, value) =>
        tx.set(db.collection('records').doc(key), { json: JSON.stringify(value) }),
    }),
  );
}
