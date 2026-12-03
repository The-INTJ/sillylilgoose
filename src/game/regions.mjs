// Preview milestones count distinct task receipts, independently of points or visits.
export const regions = [
  {
    id: 'meadow',
    name: 'lantern meadow',
    tasks: 3,
    level: 3,
    gate: 'meadowGate',
    designs: ['mothwing wallpaper'],
    spot: 'lanterns',
    label: 'moth lanterns',
    action: 'watch the moths',
    moment: 'little wings dusted with gold.',
  },
  {
    id: 'brook',
    name: 'pebblebrook',
    tasks: 6,
    level: 4,
    gate: 'brookGate',
    designs: ['brookside vase', 'celadon and blueberry glazes'],
    spot: 'pottery',
    label: 'brookside pottery',
    action: 'visit the potter',
    moment: 'a still-warm pot, the color of the brook.',
  },
  {
    id: 'hollow',
    name: 'cinder hollow',
    tasks: 9,
    level: 5,
    designs: ['ember skin', 'cottage hearth tiles'],
    spot: 'emberling',
    label: 'emberling',
    action: 'greet the emberling',
    moment: 'a little ember blinks hello.',
  },
];
export const regionFor = (area) => regions.find((r) => r.id === area);
export const taskCount = (world) => world.latestAward?.number ?? 0;
export const regionOpen = (world, id) => {
  const region = regionFor(id);
  return Boolean(world.roadmapPreview && region && taskCount(world) >= region.tasks);
};
export function roadmapLevel(world) {
  const earned = regions.filter((region) => regionOpen(world, region.id));
  return earned.at(-1)?.level ?? (world.lilySettled ? 2 : 1);
}
export function regionRewards(world, number) {
  if (!world.roadmapPreview) return [];
  return regions
    .filter((r) => taskCount(world) < r.tasks && r.tasks <= number)
    .map(({ id, name, designs }) => ({ id, name, designs }));
}
export const glazes = { celadon: '#84b8a4', blueberry: '#5669a0' };
export const hearthTiles = { apricot: '#d58967', juniper: '#6a9483' };
