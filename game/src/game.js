// Emberfall Reliquary — a roguelike deckbuilder.
// You are the last candle-keeper climbing a reliquary that burns from the
// inside. Draft cards after every fight, choose your road on the map,
// read enemy intents, and snuff the Reliquary Heart before it snuffs you.
//
// Screens: title -> map -> combat -> reward -> map ... -> victory/defeat.
// Combat: 3 Energy a turn, draw 5, Block fades, Burn ticks, Weak and
// Vulnerable bend the numbers. Keys 1-9 play cards, E ends the turn.

import { CARDS, CARD_TYPES, REWARD_POOL, starterDeck, makeCard, cardStats, needsTarget } from './cards.js';
import { encounterFor, spawnFoe, currentMove, intentLabel, intentText } from './foes.js';
import { generateMap, reachableNodes, findNode, NODE_META } from './run-map.js';
import { RELICS, randomRelic } from './relics.js';
import { sfx, toggleMute } from './audio.js';

// ---------- seeded rng (screenshot scenes and shareable runs) ----------
function makeRng(seed) {
  let s = seed >>> 0 || 1;
  const next = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  return {
    next,
    int: (n) => Math.floor(next() * n),
    range: (a, b) => a + next() * (b - a),
    chance: (p) => next() < p,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    },
  };
}

const params = new URLSearchParams(location.search);
const rng = makeRng(Number(params.get('seed')) || (Date.now() % 2147483647));

// ---------- run state ----------
const S = {
  screen: 'title',
  hp: 72, maxHp: 72, gold: 40,
  deck: [], relics: [],
  map: null, currentNode: null, floor: 0,
  combat: null, reward: null, event: null,
  kills: 0, cardsPlayed: 0, muted: false, log: '',
};

function newRun() {
  S.hp = 72; S.maxHp = 72; S.gold = 40;
  S.deck = starterDeck().map((id) => makeCard(id));
  S.relics = []; S.kills = 0; S.cardsPlayed = 0;
  S.map = generateMap(rng);
  S.currentNode = null; S.floor = 0; S.combat = null;
  S.screen = 'map';
  S.log = 'Choose your road up the reliquary.';
  render();
}

const hasRelic = (id) => S.relics.includes(id);

// ---------- combat ----------
function startCombat(kind, floor) {
  const foes = encounterFor(kind, floor, rng).map((id) => spawnFoe(id, floor, rng));
  S.combat = {
    kind, foes, turn: 0, energy: 3, maxEnergy: 3,
    drawPile: rng.shuffle(S.deck.map((c) => ({ ...c }))),
    hand: [], discardPile: [], exhaustPile: [],
    block: hasRelic('iron_skin') ? 8 : 0,
    strength: hasRelic('whetstone') ? 1 : 0,
    dexterity: 0, thorns: 0, weak: 0, burn: 0,
    selected: null, busy: false, over: false,
  };
  S.screen = 'combat';
  beginPlayerTurn(true);
}

function drawCards(n) {
  const c = S.combat;
  for (let i = 0; i < n; i++) {
    if (!c.drawPile.length) {
      if (!c.discardPile.length) return;
      c.drawPile = rng.shuffle(c.discardPile);
      c.discardPile = [];
      log('Discard pile shuffled into the deck.');
    }
    if (c.hand.length < 10) c.hand.push(c.drawPile.pop());
  }
  sfx.draw();
}

function beginPlayerTurn(first = false) {
  const c = S.combat;
  c.turn++;
  c.block = first && hasRelic('iron_skin') ? 8 : 0;
  c.energy = c.maxEnergy + (first && hasRelic('brass_lung') ? 1 : 0);
  // Burn ticks at the start of the keeper's turn.
  if (c.burn > 0) {
    hurtPlayer(c.burn, true);
    c.burn = Math.max(0, c.burn - 1);
    if (S.hp <= 0) return endRun(false);
  }
  if (c.weak > 0 && !first) c.weak--;
  drawCards(5 + (first && hasRelic('third_eye') ? 1 : 0));
  log(first ? 'The fight begins. Read their intents!' : `Turn ${c.turn} — your move.`);
  render();
}

function livingFoes() { return S.combat.foes.filter((f) => f.hp > 0); }

function damageFoe(foe, amount) {
  if (foe.hp <= 0) return;
  let dmg = amount;
  if (foe.vuln > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(foe.block, dmg);
  foe.block -= blocked;
  dmg -= blocked;
  foe.hp = Math.max(0, foe.hp - dmg);
  foe.flash++;
  floatNum(`foe-${S.combat.foes.indexOf(foe)}`, dmg > 0 ? `-${dmg}` : 'Blocked', dmg > 0 ? 'hurt' : '');
  if (dmg > 0) sfx.hit(); else sfx.block();
  if (foe.hp <= 0) { S.kills++; sfx.death(); log(`${foe.name} crumbles to ash.`); }
}

function hurtPlayer(amount, ignoreBlock = false) {
  const c = S.combat;
  let dmg = amount;
  if (!ignoreBlock) {
    const blocked = Math.min(c.block, dmg);
    c.block -= blocked;
    dmg -= blocked;
  }
  S.hp = Math.max(0, S.hp - dmg);
  floatNum('hero', dmg > 0 ? `-${dmg}` : 'Blocked', dmg > 0 ? 'hurt' : '');
  if (dmg > 0) sfx.hurt(); else sfx.block();
  return dmg;
}

function playCard(card, target) {
  const c = S.combat;
  const s = cardStats(card);
  if (c.busy || c.over || s.cost > c.energy) return;
  c.energy -= s.cost;
  c.hand = c.hand.filter((h) => h.uid !== card.uid);
  S.cardsPlayed++;
  sfx.card();
  const targets = s.aoe ? livingFoes() : target ? [target] : [];
  if (s.dmg) {
    let per = s.dmg + c.strength;
    if (c.weak > 0) per = Math.floor(per * 0.75);
    for (const foe of targets) for (let h = 0; h < (s.hits || 1); h++) damageFoe(foe, per);
  }
  for (const foe of targets) {
    if (s.burn) { foe.burn += s.burn; sfx.burn(); }
    if (s.weak) foe.weak += s.weak;
    if (s.vuln) foe.vuln += s.vuln;
  }
  if (s.block) { c.block += s.block + c.dexterity; sfx.block(); }
  if (s.strength) c.strength += s.strength;
  if (s.dexterity) c.dexterity += s.dexterity;
  if (s.thorns) c.thorns += s.thorns;
  if (s.energy) c.energy += s.energy;
  if (s.heal) { S.hp = Math.min(S.maxHp, S.hp + s.heal); floatNum('hero', `+${s.heal}`, 'heal'); }
  if (s.draw) drawCards(s.draw);
  (s.exhaust || s.type === 'power' ? c.exhaustPile : c.discardPile).push(card);
  c.selected = null;
  log(`Played ${s.name}.`);
  render();
  if (!livingFoes().length) setTimeout(winCombat, 650);
}

function endTurn() {
  const c = S.combat;
  if (c.busy || c.over) return;
  c.busy = true; c.selected = null;
  const kept = c.hand.filter((card) => cardStats(card).retain);
  c.discardPile.push(...c.hand.filter((card) => !cardStats(card).retain));
  c.hand = kept;
  render();
  let delay = 350;
  for (const foe of livingFoes()) {
    setTimeout(() => foeActs(foe), delay);
    delay += 620;
  }
  setTimeout(() => {
    c.busy = false;
    if (S.hp <= 0) return endRun(false);
    if (!livingFoes().length) return winCombat();
    beginPlayerTurn();
  }, delay + 250);
}

function foeActs(foe) {
  const c = S.combat;
  if (foe.hp <= 0 || S.hp <= 0) return;
  // Burn ticks before the foe acts; it can kill before the swing.
  if (foe.burn > 0) {
    const tick = foe.burn + (hasRelic('ember_crown') ? 1 : 0);
    foe.hp = Math.max(0, foe.hp - tick);
    floatNum(`foe-${c.foes.indexOf(foe)}`, `🔥-${tick}`, 'hurt');
    sfx.burn();
    foe.burn = Math.max(0, foe.burn - 1);
    if (foe.hp <= 0) { S.kills++; log(`${foe.name} burns away.`); render(); return; }
  }
  foe.block = 0;
  const move = currentMove(foe);
  foe.moveIndex++;
  if (move.kind === 'attack') {
    let per = move.value + foe.strength;
    if (foe.weak > 0) per = Math.floor(per * 0.75);
    for (let h = 0; h < (move.hits || 1); h++) {
      hurtPlayer(per);
      if (c.thorns > 0) damageFoe(foe, c.thorns);
    }
    log(`${foe.name} attacks!`);
  } else if (move.kind === 'block') { foe.block += move.value; log(`${foe.name} braces.`); }
  else if (move.kind === 'buff') { foe.strength += move.value; log(`${foe.name} grows stronger.`); }
  else if (move.kind === 'hex') { c.weak += move.value; log(`${foe.name} dims your flame — Weak!`); }
  else if (move.kind === 'burn') { c.burn += move.value; sfx.burn(); log(`${foe.name} sets you Burning!`); }
  else if (move.kind === 'heal') { foe.hp = Math.min(foe.maxHp, foe.hp + move.value); log(`${foe.name} mends itself.`); }
  if (foe.weak > 0) foe.weak--;
  if (foe.vuln > 0) foe.vuln--;
  render();
}

function winCombat() {
  const c = S.combat;
  if (!c || c.over) return;
  c.over = true;
  if (hasRelic('pilgrim_soles')) S.hp = Math.min(S.maxHp, S.hp + 4);
  if (c.kind === 'boss') return endRun(true);
  let gold = c.kind === 'elite' ? 55 + rng.int(30) : 16 + rng.int(18) + S.floor * 2;
  if (hasRelic('gilded_tongue')) gold = Math.round(gold * 1.5);
  S.gold += gold;
  const choices = [];
  const pool = [...REWARD_POOL];
  for (let i = 0; i < 3; i++) {
    // Elites skew rare; ordinary fights mostly common/uncommon.
    const want = c.kind === 'elite'
      ? (rng.chance(0.45) ? 'rare' : 'uncommon')
      : (rng.chance(0.12) ? 'rare' : rng.chance(0.45) ? 'uncommon' : 'common');
    const options = pool.filter((id) => CARDS[id].rarity === want);
    const id = rng.pick(options.length ? options : pool);
    pool.splice(pool.indexOf(id), 1);
    choices.push(makeCard(id));
  }
  S.reward = { gold, choices, relic: c.kind === 'elite' ? randomRelic(rng, S.relics) : null };
  S.screen = 'reward';
  sfx.reward();
  render();
}

function endRun(won) {
  S.screen = won ? 'victory' : 'defeat';
  if (won) sfx.victory(); else sfx.death();
  render();
}

// ---------- map rooms ----------
function enterNode(node) {
  S.currentNode = node.id;
  S.floor = node.floor;
  node.done = true;
  sfx.click();
  if (['battle', 'elite', 'boss'].includes(node.kind)) return startCombat(node.kind, node.floor);
  if (node.kind === 'rest') { S.screen = 'rest'; return render(); }
  if (node.kind === 'treasure') {
    const relic = randomRelic(rng, S.relics);
    if (relic) gainRelic(relic);
    S.event = { title: '🧰 A reliquary cache', body: relic
      ? `Inside, wrapped in waxed linen: ${RELICS[relic].icon} <b>${RELICS[relic].name}</b> — ${RELICS[relic].text}`
      : 'The cache is empty but for warm dust. You take 30 gold instead.',
      choices: [{ label: 'Take it and climb on', act: () => { if (!relic) S.gold += 30; backToMap(); } }] };
    S.screen = 'event'; return render();
  }
  // event room
  const events = [
    { title: '🕯 The Weeping Candle', body: 'A candle the size of a child weeps wax tears that harden into coins. It whispers: <i>“Feed me a memory, keeper.”</i>',
      choices: [
        { label: 'Give it a card (remove a random card, +60 gold)', act: () => { S.deck.splice(rng.int(S.deck.length), 1); S.gold += 60; backToMap(); } },
        { label: 'Warm your hands (heal 12)', act: () => { S.hp = Math.min(S.maxHp, S.hp + 12); backToMap(); } },
      ] },
    { title: '📿 The Ashen Shrine', body: 'Offerings of burnt letters surround a bowl of embers that never cool.',
      choices: [
        { label: 'Press a card into the embers (upgrade a random card)', act: () => { const c = rng.pick(S.deck.filter((x) => !x.upgraded)); if (c) c.upgraded = true; backToMap(); } },
        { label: 'Take the ember (gain a rare card, take Cold Sorrow)', act: () => { S.deck.push(makeCard(rng.pick(REWARD_POOL.filter((id) => CARDS[id].rarity === 'rare')))); S.deck.push(makeCard('cold_sorrow')); backToMap(); } },
        { label: 'Leave it be', act: backToMap },
      ] },
    { title: '🐈‍⬛ The Reliquary Cat', body: 'A cat made of smoke sits on a locked strongbox, tail curled around a key.',
      choices: [
        { label: 'Pay the toll (25 gold, gain a relic)', act: () => { if (S.gold >= 25) { S.gold -= 25; const r = randomRelic(rng, S.relics); if (r) gainRelic(r); } backToMap(); } },
        { label: 'Shoo it (50% +40 gold, 50% lose 8 HP)', act: () => { if (rng.chance(0.5)) S.gold += 40; else S.hp = Math.max(1, S.hp - 8); backToMap(); } },
      ] },
  ];
  S.event = rng.pick(events);
  S.screen = 'event';
  render();
}

function gainRelic(id) {
  S.relics.push(id);
  if (id === 'heartwood') { S.maxHp += 14; S.hp += 14; }
}

function backToMap() {
  S.combat = null; S.reward = null; S.event = null;
  S.screen = 'map';
  S.log = 'The road forks. Choose.';
  render();
}

// ---------- rendering ----------
const app = document.getElementById('app');
function log(msg) { S.log = msg; const el = document.getElementById('log'); if (el) el.textContent = msg; }

function floatNum(anchorId, text, cls) {
  const anchor = document.getElementById(anchorId);
  if (!anchor) return;
  const el = document.createElement('div');
  el.className = `float-num ${cls}`;
  el.textContent = text;
  anchor.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

function topbar() {
  return `<div id="topbar">
    <span class="title">🕯 EMBERFALL RELIQUARY</span>
    <span class="stat">❤ <b>${S.hp}/${S.maxHp}</b></span>
    <span class="stat">🪙 <b>${S.gold}</b></span>
    <span class="stat">🃏 Deck <b>${S.deck.length}</b></span>
    <span class="stat">🏔 Floor <b>${Math.min(S.floor + 1, 8)}/8</b></span>
    <span class="relic-row">${S.relics.map((r) => `<span title="${RELICS[r].name}: ${RELICS[r].text}">${RELICS[r].icon}</span>`).join('')}</span>
    <span class="spacer"></span>
    <button id="btn-deck">View deck</button>
    <button id="btn-mute">${S.muted ? '🔇' : '🔊'}</button>
  </div>`;
}

function cardHtml(card, extra = '', keyHint = '') {
  const s = cardStats(card);
  const type = CARD_TYPES[s.type];
  return `<button class="card rarity-${s.rarity} ${extra}" data-uid="${card.uid}" title="${s.name} — ${s.text}">
    <span class="cost">${s.cost}</span>
    <span class="cname">${s.name}</span>
    <span class="art">${s.icon}</span>
    <span class="ctype" style="color:${type.hue}">${type.label} · ${s.rarity}</span>
    <span class="ctext">${s.text}</span>
    ${keyHint ? `<span class="key">[${keyHint}]</span>` : ''}
  </button>`;
}

function badgesHtml(unit, isHero) {
  const b = [];
  if (unit.block) b.push(`<span class="badge block">🛡 ${unit.block} Block</span>`);
  if (unit.strength) b.push(`<span class="badge">💪 ${unit.strength} Str</span>`);
  if (isHero && unit.dexterity) b.push(`<span class="badge">🪽 ${unit.dexterity} Dex</span>`);
  if (isHero && unit.thorns) b.push(`<span class="badge">🌿 ${unit.thorns} Thorns</span>`);
  if (unit.burn) b.push(`<span class="badge burn">🔥 ${unit.burn} Burn</span>`);
  if (unit.weak) b.push(`<span class="badge">🌫 ${unit.weak} Weak</span>`);
  if (unit.vuln) b.push(`<span class="badge">💥 ${unit.vuln} Vuln</span>`);
  return `<div class="badges">${b.join('')}</div>`;
}

function renderCombat() {
  const c = S.combat;
  const selected = c.hand.find((h) => h.uid === c.selected);
  const targeting = selected && needsTarget(selected);
  const foes = c.foes.map((foe, i) => {
    const move = currentMove(foe);
    return `<div class="fighter foe ${foe.boss ? 'boss' : ''} ${foe.hp <= 0 ? 'dead' : ''} ${targeting && foe.hp > 0 ? 'targetable' : ''}"
        id="foe-${i}" data-foe="${i}" title="${intentText(move, foe)}">
      <div class="intent ${move.kind === 'block' ? 'defend' : ''}">${foe.hp > 0 ? intentLabel(move, foe) : '💀'}</div>
      <div class="body">${foe.icon}</div><div class="shadow"></div>
      <div class="name">${foe.elite ? '💀 ' : ''}${foe.name}</div>
      <div class="hpbar"><div class="fill" style="width:${(foe.hp / foe.maxHp) * 100}%"></div><span>${foe.hp}/${foe.maxHp}</span></div>
      ${badgesHtml(foe, false)}
    </div>`;
  }).join('');
  const hand = c.hand.map((card, i) => {
    const s = cardStats(card);
    const rot = (i - (c.hand.length - 1) / 2) * 3.2;
    const lift = Math.abs(i - (c.hand.length - 1) / 2) * 5;
    return cardHtml(card,
      `${s.cost > c.energy ? 'unplayable' : ''} ${card.uid === c.selected ? 'selected' : ''}" style="transform:rotate(${rot}deg) translateY(${lift}px)`,
      i + 1);
  }).join('');
  return `${topbar()}
  <div id="combat">
    <div id="arena">
      <div id="log">${S.log}</div>
      <div class="fighter" id="hero">
        <div class="intent defend">🕯 Keeper</div>
        <div class="body">🧙</div><div class="shadow"></div>
        <div class="name">The Candle-Keeper</div>
        <div class="hpbar"><div class="fill hero" style="width:${(S.hp / S.maxHp) * 100}%"></div><span>${S.hp}/${S.maxHp}</span></div>
        ${badgesHtml(c, true)}
      </div>
      <div class="foes">${foes}</div>
    </div>
    <div id="hand-zone">
      <div class="pile" title="Draw pile">🂠<b>${c.drawPile.length}</b><small>Draw</small></div>
      <div id="energy"><b>${c.energy}/${c.maxEnergy}</b><small>ENERGY</small></div>
      <div id="hand">${hand || '<p class="subtitle">Hand empty — end the turn.</p>'}</div>
      <button id="end-turn" ${c.busy ? 'disabled' : ''}>End Turn ⏭<br><small>[E]</small></button>
      <div class="pile" title="Discard pile">♻<b>${c.discardPile.length}</b><small>Discard</small></div>
    </div>
  </div>`;
}

function renderMap() {
  const open = reachableNodes(S.map, S.currentNode);
  const pos = (n) => n.kind === 'boss'
    ? { x: 50, y: 7 }
    : { x: 50 + (n.col - 1) * 30 + (n.floor % 2 ? 4 : -4), y: 91 - n.floor * 11.6 };
  let lines = '';
  for (const node of S.map.flat()) {
    for (const nextId of node.next) {
      const a = pos(node); const b = pos(findNode(S.map, nextId));
      const lit = node.id === S.currentNode && open.includes(nextId);
      lines += `<line x1="${a.x}%" y1="${a.y}%" x2="${b.x}%" y2="${b.y}%" stroke="${lit ? '#ff8c42' : '#6b4034'}" stroke-width="${lit ? 3.5 : 2}" stroke-dasharray="6 5" opacity="${node.done || lit ? 0.95 : 0.45}"/>`;
    }
  }
  const nodes = S.map.flat().map((n) => {
    const p = pos(n);
    const meta = NODE_META[n.kind];
    return `<button class="map-node ${n.kind} ${n.done ? 'done' : ''} ${n.id === S.currentNode ? 'current' : ''} ${open.includes(n.id) ? 'open' : ''}"
      style="left:${p.x}%;top:${p.y}%" data-node="${n.id}" ${open.includes(n.id) ? '' : 'disabled'} title="${meta.label}">
      ${meta.icon}<small>${meta.label.split(' —')[0]}</small></button>`;
  }).join('');
  return `${topbar()}
  <div id="map-wrap">
    <h2>🏔 THE RELIQUARY — CHOOSE YOUR ROAD</h2>
    <p class="subtitle">${S.log} Glowing rooms are reachable. The Heart waits at the top.</p>
    <div id="map"><svg>${lines}</svg>${nodes}</div>
  </div>`;
}

function renderReward() {
  const r = S.reward;
  return `${topbar()}
  <div class="screen">
    <h2 class="big-title" style="font-size:46px">✨ VICTORY ✨</h2>
    <p class="subtitle">The room cools. You gather <b style="color:var(--gold)">🪙 ${r.gold} gold</b>${r.relic ? ` and a relic: ${RELICS[r.relic].icon} <b>${RELICS[r.relic].name}</b> — ${RELICS[r.relic].text}` : ''}.<br>Draft one card into your deck — or skip to keep it lean.</p>
    <div class="choices">${r.choices.map((card) => cardHtml(card)).join('')}</div>
    <button class="ghost" id="btn-skip">Skip — keep the deck lean</button>
  </div>`;
}

function renderPanel(title, body, buttons) {
  return `${topbar()}<div class="screen"><div class="panel">
    <h2>${title}</h2><p>${body}</p>
    <div class="row">${buttons}</div>
  </div></div>`;
}

function render() {
  let html = '';
  if (S.screen === 'title') {
    html = `<div class="screen">
      <div style="font-size:84px">🕯</div>
      <h1 class="big-title">EMBERFALL<br>RELIQUARY</h1>
      <p class="subtitle">A roguelike deckbuilder. Climb eight floors of a burning reliquary,
      draft a deck from the ashes of every fight, read each enemy's intent —
      and snuff the Reliquary Heart before your candle gutters out.</p>
      <div class="howto">
        <div><b>🃏 Build the deck</b>Win fights, draft 1 of 3 cards, upgrade at rests. Every run drafts differently.</div>
        <div><b>👁 Read intents</b>Enemies telegraph their next move. Block the big swing, race the buff.</div>
        <div><b>🏔 Choose the road</b>Elites pay in relics. Events gamble. The Heart waits at the top.</div>
      </div>
      <button class="primary" id="btn-start">▶ &nbsp;Light the candle — begin the climb</button>
      <p class="subtitle" style="font-size:15px">Mouse or keys 1–9 to play cards · E ends the turn · click a glowing enemy to aim</p>
    </div>`;
  } else if (S.screen === 'map') html = renderMap();
  else if (S.screen === 'combat') html = renderCombat();
  else if (S.screen === 'reward') html = renderReward();
  else if (S.screen === 'rest') {
    html = renderPanel('🏕 A cold hearth', `You may rest here, keeper. HP <b>${S.hp}/${S.maxHp}</b>.`,
      `<button class="primary" id="btn-heal" style="font-size:19px">😴 Rest — heal ${Math.round(S.maxHp * 0.3)} HP</button>
       <button class="primary" id="btn-upgrade" style="font-size:19px">🔨 Upgrade a card</button>`);
  } else if (S.screen === 'upgrade') {
    const upgradable = S.deck.filter((c) => !c.upgraded);
    html = `${topbar()}<div class="screen">
      <h2 class="big-title" style="font-size:40px">🔨 Choose a card to upgrade</h2>
      <div class="deck-grid">${upgradable.map((card) => cardHtml(card)).join('') || '<p class="subtitle">Nothing left to upgrade.</p>'}</div>
      <button class="ghost" id="btn-back-rest">Back</button></div>`;
  } else if (S.screen === 'event') {
    html = renderPanel(S.event.title, S.event.body,
      S.event.choices.map((ch, i) => `<button class="primary" data-choice="${i}" style="font-size:17px;padding:11px 22px">${ch.label}</button>`).join(''));
  } else if (S.screen === 'deck') {
    html = `${topbar()}<div class="screen">
      <h2 class="big-title" style="font-size:40px">🃏 Your deck (${S.deck.length} cards)</h2>
      <div class="deck-grid">${S.deck.map((card) => cardHtml(card)).join('')}</div>
      <button class="primary" id="btn-close-deck">Close</button></div>`;
  } else if (S.screen === 'victory' || S.screen === 'defeat') {
    const won = S.screen === 'victory';
    html = `<div class="screen">
      <div class="end-emoji">${won ? '🌅' : '🕯'}</div>
      <h1 class="big-title" style="font-size:54px">${won ? 'THE HEART IS SNUFFED' : 'YOUR CANDLE GUTTERS OUT'}</h1>
      <p class="subtitle">${won
        ? 'Dawn pours through the reliquary windows. The embers settle into quiet, ordinary ash — and you are still standing.'
        : 'The reliquary keeps its warmth a little longer. But every keeper leaves a deck behind for the next climb.'}</p>
      <p class="stats-line">Floors climbed <b>${S.floor + 1}/8</b> · Foes felled <b>${S.kills}</b> ·
        Cards played <b>${S.cardsPlayed}</b> · Deck <b>${S.deck.length}</b> · Gold <b>🪙 ${S.gold}</b></p>
      <button class="primary" id="btn-again">↻ &nbsp;${won ? 'Climb again' : 'Light another candle'}</button>
    </div>`;
  }
  app.innerHTML = html;
  wire();
}

let deckReturn = 'map';
function wire() {
  const on = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
  on('btn-start', () => { sfx.reward(); newRun(); });
  on('btn-again', newRun);
  on('btn-mute', () => { S.muted = toggleMute(); render(); });
  on('btn-deck', () => { deckReturn = S.screen; S.screen = 'deck'; render(); });
  on('btn-close-deck', () => { S.screen = deckReturn; render(); });
  on('end-turn', endTurn);
  on('btn-skip', () => { if (S.reward.relic) gainRelic(S.reward.relic); backToMap(); });
  on('btn-heal', () => { S.hp = Math.min(S.maxHp, S.hp + Math.round(S.maxHp * 0.3)); backToMap(); });
  on('btn-upgrade', () => { S.screen = 'upgrade'; render(); });
  on('btn-back-rest', () => { S.screen = 'rest'; render(); });

  document.querySelectorAll('[data-node]').forEach((el) => {
    el.onclick = () => enterNode(findNode(S.map, el.dataset.node));
  });
  document.querySelectorAll('[data-choice]').forEach((el) => {
    el.onclick = () => S.event.choices[Number(el.dataset.choice)].act();
  });
  document.querySelectorAll('.card').forEach((el) => {
    el.onclick = () => onCardClicked(Number(el.dataset.uid));
  });
  document.querySelectorAll('[data-foe]').forEach((el) => {
    el.onclick = () => onFoeClicked(Number(el.dataset.foe));
  });
}

function onCardClicked(uid) {
  if (S.screen === 'reward') {
    const card = S.reward.choices.find((c) => c.uid === uid);
    if (card) { S.deck.push(card); if (S.reward.relic) gainRelic(S.reward.relic); sfx.reward(); backToMap(); }
    return;
  }
  if (S.screen === 'upgrade') {
    const card = S.deck.find((c) => c.uid === uid);
    if (card && !card.upgraded) { card.upgraded = true; sfx.reward(); backToMap(); }
    return;
  }
  if (S.screen !== 'combat') return;
  const c = S.combat;
  const card = c.hand.find((h) => h.uid === uid);
  if (!card || c.busy) return;
  if (cardStats(card).cost > c.energy) { log('Not enough Energy.'); return; }
  if (needsTarget(card) && livingFoes().length > 1) {
    c.selected = c.selected === uid ? null : uid;
    log(c.selected ? `Aim ${cardStats(card).name} — click an enemy.` : 'Aim cancelled.');
    render();
  } else {
    playCard(card, livingFoes()[0]);
  }
}

function onFoeClicked(index) {
  if (S.screen !== 'combat') return;
  const c = S.combat;
  const card = c.hand.find((h) => h.uid === c.selected);
  const foe = c.foes[index];
  if (card && foe.hp > 0) playCard(card, foe);
}

document.addEventListener('keydown', (e) => {
  if (S.screen === 'title' && (e.key === 'Enter' || e.key === ' ')) { newRun(); return; }
  if (S.screen !== 'combat') return;
  if (e.key === 'e' || e.key === 'E' || e.key === ' ') { e.preventDefault(); endTurn(); return; }
  const n = Number(e.key);
  if (n >= 1 && n <= 9) {
    const card = S.combat.hand[n - 1];
    if (card) onCardClicked(card.uid);
  }
});

// ---------- drifting embers backdrop ----------
const canvas = document.getElementById('embers');
const ctx2d = canvas.getContext('2d');
let particles = [];
function sizeCanvas() {
  canvas.width = innerWidth; canvas.height = innerHeight;
  particles = Array.from({ length: 90 }, () => ({
    x: Math.random() * canvas.width, y: Math.random() * canvas.height,
    r: 0.8 + Math.random() * 2.4, vy: -(0.25 + Math.random() * 0.8),
    vx: (Math.random() - 0.5) * 0.35, a: 0.25 + Math.random() * 0.65,
  }));
}
addEventListener('resize', sizeCanvas);
sizeCanvas();
(function drift() {
  ctx2d.clearRect(0, 0, canvas.width, canvas.height);
  for (const p of particles) {
    p.y += p.vy; p.x += p.vx + Math.sin(p.y / 60) * 0.25;
    if (p.y < -6) { p.y = canvas.height + 6; p.x = Math.random() * canvas.width; }
    ctx2d.beginPath();
    ctx2d.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx2d.fillStyle = `rgba(255, ${140 + Math.floor(p.a * 80)}, 60, ${p.a})`;
    ctx2d.fill();
  }
  requestAnimationFrame(drift);
})();

// ---------- screenshot scenes (?shot=cover|map|reward|boss) ----------
// Real states of the real game, staged so the maker can photograph them.
function stageShot(name) {
  newRun();
  S.deck.push(makeCard('pyre_lance', true), makeCard('furnace_heart'), makeCard('ember_rain'), makeCard('aegis_of_ash'));
  S.relics = ['brass_lung', 'ember_crown', 'third_eye'];
  S.gold = 137; S.hp = 58;
  if (name === 'map') {
    S.currentNode = S.map[2][1].id;
    S.map[0][1].done = S.map[1][1].done = S.map[2][1].done = true;
    S.floor = 2; S.log = 'Two floors of ash behind you. The road forks.';
    render();
  } else if (name === 'reward') {
    S.floor = 3;
    S.reward = { gold: 34, relic: null, choices: [makeCard('sunfall'), makeCard('time_ember'), makeCard('bramble_cloak')] };
    S.screen = 'reward'; render();
  } else if (name === 'boss') {
    S.floor = 7; S.hp = 64;
    startCombat('boss', 7);
    S.combat.hand = [makeCard('sunfall'), makeCard('aegis_of_ash'), makeCard('ember_strike', true), makeCard('second_wind'), makeCard('cracked_bell')];
    S.combat.energy = 3; S.combat.block = 9; S.combat.strength = 2;
    S.combat.foes[0].burn = 4; S.combat.foes[0].vuln = 2; S.combat.foes[0].hp = 96;
    log('The Heart beats. Burn ticks, Vulnerable waits — spend it all.');
    render();
  } else { // cover: a rich mid-run fight
    S.floor = 4;
    startCombat('battle', 4);
    S.combat.foes = [spawnFoe('ember_witch', 4, rng), spawnFoe('coal_golem', 4, rng)];
    S.combat.foes[0].burn = 3; S.combat.foes[0].hp = 24;
    S.combat.foes[1].block = 10; S.combat.foes[1].vuln = 1;
    S.combat.hand = [makeCard('pyre_lance', true), makeCard('cinder_sweep'), makeCard('ash_guard'), makeCard('quick_hands'), makeCard('twin_fangs')];
    S.combat.energy = 3; S.combat.block = 5; S.combat.strength = 1;
    S.combat.selected = S.combat.hand[0].uid;
    log('Aim Pyre Lance+ — click an enemy. The Witch burns; the Golem braces.');
    render();
  }
}

const shot = params.get('shot');
if (shot) stageShot(shot); else render();
