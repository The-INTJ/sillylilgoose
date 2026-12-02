export const PLAYER_NAME = 'Eddy';
const commonPanels = ['pockets', 'places', 'settings', 'shop', 'mail', 'house'];
const player = Object.freeze({
  panels: [...commonPanels, 'connect'],
  showBrand: false,
  showDetails: false,
  readReceipts: true,
  recoverPet: true,
  startAtHome: true,
  pollMs: 3500,
});
const tester = Object.freeze({
  panels: [...commonPanels, 'journal', 'dev', 'connect'],
  showBrand: true,
  showDetails: true,
  readReceipts: false,
  recoverPet: false,
  startAtHome: false,
  pollMs: 900,
});
export function experienceFor(role) {
  return role === 'tester' ? tester : player;
}
export function pondConnected(w) {
  return w.agentConnected ?? Boolean(w.latestAward);
}
