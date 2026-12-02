const commonPanels = ['pockets', 'places', 'settings', 'shop', 'mail'];
const player = Object.freeze({
  panels: [...commonPanels, 'name', 'connect'],
  showBrand: false,
  showDetails: false,
  readReceipts: true,
  recoverPet: true,
  startAtHome: true,
  nameBeforeMoving: true,
  pollMs: 3500,
});
const tester = Object.freeze({
  panels: [...commonPanels, 'journal', 'dev', 'connect'],
  showBrand: true,
  showDetails: true,
  readReceipts: false,
  recoverPet: false,
  startAtHome: false,
  nameBeforeMoving: false,
  pollMs: 900,
});
export function experienceFor(role) {
  return role === 'tester' ? tester : player;
}
export function frogName(w) {
  return (
    w.legacy?.petName?.trim() ||
    (w.nameChosen || !['little dragon', 'little frog'].includes(w.petName) ? w.petName?.trim() : '') ||
    ''
  );
}
export function pondConnected(w) {
  return w.agentConnected ?? Boolean(w.latestAward);
}
