// Relics: passive treasures that bend a run's rules.

export const RELICS = {
  brass_lung: { name: 'Brass Lung', icon: '🫁', text: 'Start each combat with 1 extra Energy on turn 1.' },
  pilgrim_soles: { name: 'Pilgrim Soles', icon: '🥾', text: 'Heal 4 HP after every battle.' },
  heartwood: { name: 'Heartwood Charm', icon: '🪵', text: '+14 Max HP. Heal 14 now.' },
  whetstone: { name: 'Saint’s Whetstone', icon: '🪨', text: 'Start each combat with 1 Strength.' },
  third_eye: { name: 'Third Eye Bead', icon: '🧿', text: 'Draw 1 extra card on turn 1 of each combat.' },
  iron_skin: { name: 'Iron Skin Salve', icon: '🧴', text: 'Start each combat with 8 Block.' },
  gilded_tongue: { name: 'Gilded Tongue', icon: '👅', text: 'Gain 50% more gold from battles.' },
  ember_crown: { name: 'Ember Crown', icon: '👑', text: 'Your Burn deals +1 damage.' },
};

export function randomRelic(rng, owned) {
  const pool = Object.keys(RELICS).filter((id) => !owned.includes(id));
  return pool.length ? rng.pick(pool) : null;
}
