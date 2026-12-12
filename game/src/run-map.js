// The reliquary map: eight floors of branching rooms ending in the boss.
// Node kinds: battle, elite, rest, event, treasure, boss.

export const NODE_META = {
  battle: { icon: '⚔', label: 'Battle' },
  elite: { icon: '💀', label: 'Elite — richer rewards' },
  rest: { icon: '🏕', label: 'Rest — heal or upgrade a card' },
  event: { icon: '❓', label: 'Strange event' },
  treasure: { icon: '🧰', label: 'Treasure — a relic' },
  boss: { icon: '🫀', label: 'The Reliquary Heart' },
};

export const FLOORS = 8;

export function generateMap(rng) {
  const floors = [];
  for (let f = 0; f < FLOORS; f++) {
    const width = f === FLOORS - 1 ? 1 : 3;
    const row = [];
    for (let i = 0; i < width; i++) {
      row.push({ id: `${f}-${i}`, floor: f, col: i, kind: pickKind(f, rng), next: [], done: false });
    }
    floors.push(row);
  }
  // Wire each node to the one or two nearest nodes on the floor above.
  for (let f = 0; f < FLOORS - 1; f++) {
    for (const node of floors[f]) {
      const above = floors[f + 1];
      const sorted = [...above].sort((a, b) =>
        Math.abs(a.col - node.col) - Math.abs(b.col - node.col));
      node.next.push(sorted[0].id);
      if (above.length > 1 && rng.chance(0.55) && sorted[1]) node.next.push(sorted[1].id);
    }
    // Guarantee every node above is reachable from somewhere.
    for (const up of floors[f + 1]) {
      if (!floors[f].some((n) => n.next.includes(up.id))) {
        const nearest = [...floors[f]].sort((a, b) =>
          Math.abs(a.col - up.col) - Math.abs(b.col - up.col))[0];
        nearest.next.push(up.id);
      }
    }
  }
  return floors;
}

function pickKind(floor, rng) {
  if (floor === FLOORS - 1) return 'boss';
  if (floor === 0) return 'battle';
  if (floor === FLOORS - 2) return rng.pick(['rest', 'rest', 'treasure']);
  const roll = rng.next();
  if (roll < 0.48) return 'battle';
  if (roll < 0.62) return floor >= 2 ? 'elite' : 'battle';
  if (roll < 0.76) return 'event';
  if (roll < 0.9) return 'rest';
  return 'treasure';
}

export function reachableNodes(map, currentId) {
  if (!currentId) return map[0].map((n) => n.id);
  const flat = map.flat();
  const current = flat.find((n) => n.id === currentId);
  return current ? current.next : [];
}

export function findNode(map, id) {
  return map.flat().find((n) => n.id === id);
}
