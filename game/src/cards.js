// Card catalogue for Emberfall Reliquary.
// Every card is data: the combat engine interprets the effect fields, so
// combos come from mixing fields (damage + burn, block + draw, ...).
// Fields: dmg, hits, aoe, block, draw, energy, burn, weak, vuln, heal,
// strength, dexterity, thorns, exhaust (card leaves the fight), retain.

export const CARD_TYPES = {
  attack: { label: 'Attack', hue: '#e4572e' },
  skill: { label: 'Skill', hue: '#2e86ab' },
  power: { label: 'Power', hue: '#8e5ea2' },
};

export const CARDS = {
  // ---- starter deck ----
  ember_strike: { name: 'Ember Strike', cost: 1, type: 'attack', rarity: 'starter', icon: '🗡', dmg: 6,
    text: 'Deal 6 damage.' },
  ash_guard: { name: 'Ash Guard', cost: 1, type: 'skill', rarity: 'starter', icon: '🛡', block: 5,
    text: 'Gain 5 Block.' },
  kindle: { name: 'Kindle', cost: 0, type: 'skill', rarity: 'starter', icon: '🔥', burn: 2, exhaust: true,
    text: 'Apply 2 Burn. Exhaust.' },
  // ---- common rewards ----
  twin_fangs: { name: 'Twin Fangs', cost: 1, type: 'attack', rarity: 'common', icon: '🦷', dmg: 4, hits: 2,
    text: 'Deal 4 damage twice.' },
  cinder_sweep: { name: 'Cinder Sweep', cost: 1, type: 'attack', rarity: 'common', icon: '🌪', dmg: 5, aoe: true,
    text: 'Deal 5 damage to ALL enemies.' },
  soot_step: { name: 'Soot Step', cost: 1, type: 'skill', rarity: 'common', icon: '👣', block: 4, draw: 1,
    text: 'Gain 4 Block. Draw 1 card.' },
  smoke_veil: { name: 'Smoke Veil', cost: 1, type: 'skill', rarity: 'common', icon: '🌫', weak: 2,
    text: 'Apply 2 Weak.' },
  cracked_bell: { name: 'Cracked Bell', cost: 1, type: 'skill', rarity: 'common', icon: '🔔', vuln: 2,
    text: 'Apply 2 Vulnerable.' },
  coal_toss: { name: 'Coal Toss', cost: 0, type: 'attack', rarity: 'common', icon: '⚫', dmg: 3, burn: 1,
    text: 'Deal 3 damage. Apply 1 Burn.' },
  iron_prayer: { name: 'Iron Prayer', cost: 2, type: 'skill', rarity: 'common', icon: '🙏', block: 11,
    text: 'Gain 11 Block.' },
  quick_hands: { name: 'Quick Hands', cost: 0, type: 'skill', rarity: 'common', icon: '🃏', draw: 2, exhaust: true,
    text: 'Draw 2 cards. Exhaust.' },
  // ---- uncommon rewards ----
  furnace_heart: { name: 'Furnace Heart', cost: 1, type: 'power', rarity: 'uncommon', icon: '❤‍🔥', strength: 2,
    text: 'Gain 2 Strength.' },
  wax_wings: { name: 'Wax Wings', cost: 1, type: 'power', rarity: 'uncommon', icon: '🪽', dexterity: 2,
    text: 'Gain 2 Dexterity.' },
  bramble_cloak: { name: 'Bramble Cloak', cost: 1, type: 'power', rarity: 'uncommon', icon: '🌿', thorns: 3,
    text: 'Gain 3 Thorns.' },
  pyre_lance: { name: 'Pyre Lance', cost: 2, type: 'attack', rarity: 'uncommon', icon: '🔱', dmg: 14, burn: 2,
    text: 'Deal 14 damage. Apply 2 Burn.' },
  second_wind: { name: 'Second Wind', cost: 1, type: 'skill', rarity: 'uncommon', icon: '💨', energy: 2, exhaust: true,
    text: 'Gain 2 Energy. Exhaust.' },
  ember_rain: { name: 'Ember Rain', cost: 2, type: 'attack', rarity: 'uncommon', icon: '☄', dmg: 7, aoe: true, burn: 1,
    text: 'Deal 7 damage and 1 Burn to ALL enemies.' },
  mend_the_veil: { name: 'Mend the Veil', cost: 1, type: 'skill', rarity: 'uncommon', icon: '🧵', heal: 6, exhaust: true,
    text: 'Heal 6 HP. Exhaust.' },
  hold_the_door: { name: 'Hold the Door', cost: 1, type: 'skill', rarity: 'uncommon', icon: '🚪', block: 7, retain: true,
    text: 'Gain 7 Block. Retain.' },
  // ---- rare rewards ----
  sunfall: { name: 'Sunfall', cost: 3, type: 'attack', rarity: 'rare', icon: '🌞', dmg: 24, aoe: true, burn: 3,
    text: 'Deal 24 damage and 3 Burn to ALL enemies.' },
  phoenix_oath: { name: 'Phoenix Oath', cost: 2, type: 'power', rarity: 'rare', icon: '🐦‍🔥', strength: 3, heal: 8,
    text: 'Gain 3 Strength. Heal 8 HP.' },
  glass_cannon: { name: 'Glass Cannon', cost: 0, type: 'attack', rarity: 'rare', icon: '💎', dmg: 12, exhaust: true,
    text: 'Deal 12 damage. Exhaust.' },
  time_ember: { name: 'Time Ember', cost: 1, type: 'skill', rarity: 'rare', icon: '⏳', draw: 3, energy: 1, exhaust: true,
    text: 'Draw 3 cards. Gain 1 Energy. Exhaust.' },
  aegis_of_ash: { name: 'Aegis of Ash', cost: 2, type: 'skill', rarity: 'rare', icon: '🏰', block: 16, draw: 1,
    text: 'Gain 16 Block. Draw 1 card.' },
  // ---- curse from events ----
  cold_sorrow: { name: 'Cold Sorrow', cost: 1, type: 'skill', rarity: 'curse', icon: '🥶', exhaust: true,
    text: 'Unplayable weight. Exhausts if played for 1.' },
};

export const REWARD_POOL = Object.keys(CARDS).filter(
  (id) => !['starter', 'curse'].includes(CARDS[id].rarity),
);

export function starterDeck() {
  return [
    'ember_strike', 'ember_strike', 'ember_strike', 'ember_strike',
    'ash_guard', 'ash_guard', 'ash_guard', 'ash_guard',
    'kindle', 'twin_fangs',
  ];
}

// A card instance: { uid, id, upgraded }. Upgrades boost the main numbers.
let nextUid = 1;
export function makeCard(id, upgraded = false) {
  return { uid: nextUid++, id, upgraded };
}

export function cardStats(card) {
  const base = CARDS[card.id];
  if (!card.upgraded) return base;
  const up = { ...base, name: base.name + '+' };
  if (up.dmg) up.dmg += 3;
  if (up.block) up.block += 3;
  if (up.burn) up.burn += 1;
  if (up.heal) up.heal += 3;
  if (up.draw) up.draw += 1;
  if (up.strength) up.strength += 1;
  up.text = describeCard(up);
  return up;
}

export function describeCard(s) {
  const parts = [];
  if (s.dmg) parts.push(`Deal ${s.dmg} damage${s.hits ? ` ${s.hits} times` : ''}${s.aoe ? ' to ALL enemies' : ''}.`);
  if (s.block) parts.push(`Gain ${s.block} Block.`);
  if (s.burn) parts.push(`Apply ${s.burn} Burn.`);
  if (s.weak) parts.push(`Apply ${s.weak} Weak.`);
  if (s.vuln) parts.push(`Apply ${s.vuln} Vulnerable.`);
  if (s.draw) parts.push(`Draw ${s.draw} card${s.draw > 1 ? 's' : ''}.`);
  if (s.energy) parts.push(`Gain ${s.energy} Energy.`);
  if (s.heal) parts.push(`Heal ${s.heal} HP.`);
  if (s.strength) parts.push(`Gain ${s.strength} Strength.`);
  if (s.dexterity) parts.push(`Gain ${s.dexterity} Dexterity.`);
  if (s.thorns) parts.push(`Gain ${s.thorns} Thorns.`);
  if (s.retain) parts.push('Retain.');
  if (s.exhaust) parts.push('Exhaust.');
  return parts.join(' ') || s.text;
}

export function needsTarget(card) {
  const s = cardStats(card);
  return Boolean((s.dmg || s.burn || s.weak || s.vuln) && !s.aoe);
}
