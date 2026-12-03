import { requireThat } from '../validation.mjs';

export const sideQuestLaunch = '2026-12-03T19:40:00Z';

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
      Object.keys(task).every((key) => ['eventType', 'tags', 'minutes', 'completedAt'].includes(key)),
    'task accepts eventType, tags, minutes and completedAt',
  );
  requireThat(
    task.eventType === undefined || ['quest', 'mini-step', 'mini-completion'].includes(task.eventType),
    'eventType must be quest, mini-step or mini-completion',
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
    ...(task.eventType !== undefined && { eventType: task.eventType }),
  };
}

export function questProgress(previous, previousNumber, task, receivedAt) {
  const countsForClover = task?.tags.includes('side') && task.eventType !== 'mini-step' &&
    (task.completedAt ? Date.parse(task.completedAt) : receivedAt) >= Date.parse(sideQuestLaunch);
  return {
    taskCount: (previous?.taskCount ?? previousNumber) + (task?.eventType === 'mini-completion' ? 0 : 1),
    sideQuestCount: (previous?.sideQuestCount ?? 0) + (countsForClover ? 1 : 0),
  };
}
