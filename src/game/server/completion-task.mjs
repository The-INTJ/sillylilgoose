import { requireThat } from '../validation.mjs';

// Keep the supplied offset so delayed reports earn the reward for the player's local evening.
function localTimestamp(value) {
  const match =
    typeof value === 'string' &&
    /^(\d{4}-\d\d-\d\d)T([01]\d|2[0-3]):([0-5]\d):([0-5]\d)(\.\d{1,3})?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(
      value,
    );
  requireThat(
    match && Number.isFinite(Date.parse(value)),
    'completedAt needs a timestamp with a UTC offset',
  );
  const midnight = new Date(match[1] + 'T00:00:00Z');
  requireThat(midnight.toISOString().slice(0, 10) === match[1], 'invalid completion date');
  return value;
}

export function completionTask(task) {
  if (task === undefined) return null;
  requireThat(
    task &&
      typeof task === 'object' &&
      !Array.isArray(task) &&
      Object.keys(task).length &&
      Object.keys(task).every((key) => ['tags', 'minutes', 'completedAt'].includes(key)),
    'task accepts tags, minutes and completedAt',
  );
  const tags = task.tags === undefined ? [] : task.tags;
  requireThat(
    Array.isArray(tags) &&
      tags.length <= 12 &&
      tags.every((tag) => typeof tag === 'string' && /^[a-z][a-z0-9-]{0,31}$/.test(tag)),
    'send up to 12 lowercase task tags',
  );
  if (task.minutes !== undefined)
    requireThat(
      Number.isSafeInteger(task.minutes) && task.minutes >= 0 && task.minutes <= 10080,
      'minutes must be a whole duration from 0 to 10080',
    );
  return {
    tags: [...new Set(tags)].sort(),
    minutes: task.minutes ?? null,
    completedAt: task.completedAt === undefined ? null : localTimestamp(task.completedAt),
  };
}
