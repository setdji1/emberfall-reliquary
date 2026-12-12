// Enemies of the reliquary: each has a move cycle, so its intent icon
// tells the player exactly what to plan around this turn.
// Move kinds: attack (value, hits), block, buff (strength), hex (weak on
// player), burn (burn on player), heal.

export const FOES = {
  wax_imp: { name: 'Wax Imp', icon: '🕯', hp: 22, tier: 1, moves: [
    { kind: 'attack', value: 6 }, { kind: 'attack', value: 4, hits: 2 }, { kind: 'block', value: 6 },
  ] },
  soot_hound: { name: 'Soot Hound', icon: '🐺', hp: 30, tier: 1, moves: [
    { kind: 'attack', value: 8 }, { kind: 'hex', value: 1 }, { kind: 'attack', value: 11 },
  ] },
  bell_wraith: { name: 'Bell Wraith', icon: '👻', hp: 26, tier: 1, moves: [
    { kind: 'hex', value: 2 }, { kind: 'attack', value: 7 }, { kind: 'buff', value: 2 },
  ] },
  coal_golem: { name: 'Coal Golem', icon: '🗿', hp: 44, tier: 2, moves: [
    { kind: 'block', value: 10 }, { kind: 'attack', value: 13 }, { kind: 'attack', value: 7, hits: 2 },
  ] },
  ember_witch: { name: 'Ember Witch', icon: '🧙‍♀️', hp: 36, tier: 2, moves: [
    { kind: 'burn', value: 2 }, { kind: 'attack', value: 9 }, { kind: 'heal', value: 8 },
  ] },
  mirror_knight: { name: 'Mirror Knight', icon: '♞', hp: 52, tier: 2, moves: [
    { kind: 'attack', value: 10 }, { kind: 'block', value: 14 }, { kind: 'attack', value: 6, hits: 3 },
  ] },
  // elites
  furnace_ogre: { name: 'Furnace Ogre', icon: '👹', hp: 82, tier: 3, elite: true, moves: [
    { kind: 'attack', value: 15 }, { kind: 'buff', value: 3 }, { kind: 'attack', value: 9, hits: 2 },
  ] },
  widow_of_ash: { name: 'Widow of Ash', icon: '🕷', hp: 68, tier: 3, elite: true, moves: [
    { kind: 'hex', value: 2 }, { kind: 'attack', value: 12 }, { kind: 'burn', value: 3 },
  ] },
  // boss
  reliquary_heart: { name: 'The Reliquary Heart', icon: '🫀', hp: 150, tier: 4, boss: true, moves: [
    { kind: 'attack', value: 14 }, { kind: 'burn', value: 2 }, { kind: 'block', value: 18 },
    { kind: 'attack', value: 8, hits: 3 }, { kind: 'buff', value: 2 },
  ] },
};

export function intentLabel(move, foe) {
  const bonus = foe.strength || 0;
  switch (move.kind) {
    case 'attack': return `⚔ ${move.value + bonus}${move.hits ? `×${move.hits}` : ''}`;
    case 'block': return `🛡 ${move.value}`;
    case 'buff': return `💪 +${move.value} Str`;
    case 'hex': return `🌫 Weak ${move.value}`;
    case 'burn': return `🔥 Burn ${move.value}`;
    case 'heal': return `✚ Heal ${move.value}`;
    default: return '?';
  }
}

export function intentText(move, foe) {
  const bonus = foe.strength || 0;
  switch (move.kind) {
    case 'attack': return `Intends to attack for ${move.value + bonus}${move.hits ? `, ${move.hits} times` : ''}.`;
    case 'block': return `Intends to gain ${move.value} Block.`;
    case 'buff': return `Intends to gain ${move.value} Strength.`;
    case 'hex': return `Intends to make you Weak (${move.value}).`;
    case 'burn': return `Intends to set you Burning (${move.value}).`;
    case 'heal': return `Intends to heal ${move.value} HP.`;
    default: return '';
  }
}

// Encounter table by map depth; returns foe ids for one room.
export function encounterFor(kind, floor, rng) {
  if (kind === 'boss') return ['reliquary_heart'];
  if (kind === 'elite') return [rng.pick(['furnace_ogre', 'widow_of_ash'])];
  if (floor <= 1) return [rng.pick(['wax_imp', 'soot_hound', 'bell_wraith'])];
  if (floor <= 3) return rng.chance(0.5)
    ? [rng.pick(['wax_imp', 'bell_wraith']), rng.pick(['soot_hound', 'wax_imp'])]
    : [rng.pick(['coal_golem', 'ember_witch', 'soot_hound'])];
  return rng.chance(0.55)
    ? [rng.pick(['ember_witch', 'mirror_knight']), rng.pick(['wax_imp', 'bell_wraith', 'soot_hound'])]
    : [rng.pick(['coal_golem', 'mirror_knight'])];
}

export function spawnFoe(id, floor, rng) {
  const base = FOES[id];
  const scale = base.boss ? 1 : 1 + floor * 0.05;
  const hp = Math.round(base.hp * scale * rng.range(0.92, 1.08));
  return {
    id, name: base.name, icon: base.icon, elite: Boolean(base.elite), boss: Boolean(base.boss),
    hp, maxHp: hp, block: 0, burn: 0, weak: 0, vuln: 0, strength: 0,
    moves: base.moves, moveIndex: rng.int(base.moves.length),
    flash: 0,
  };
}

export function currentMove(foe) {
  return foe.moves[foe.moveIndex % foe.moves.length];
}
