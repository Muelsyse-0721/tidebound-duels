// Tidebound Duels — engine, AI opponent and table rendering.
//
// A lane-battling card game: you, Warden of the Ember Court, duel the
// Drowned Queen across three courts (lanes). Spend lantern-light to
// play creatures and rites from hand, strike with ready creatures,
// hold lanes for Dominion, and bring the Queen to 0 life first.
//
// Everything is deterministic from ?seed= so a duel can be replayed,
// and ?shot=title|battle|spell|victory stages fixed scenes (used for
// the entry screenshots — real renders of this same code).

import { CARDS, COURTS, LANES, buildDeck, makeRng } from './cards.js';
import { cue, setMuted, isMuted } from './audio.js';

const $ = (sel) => document.querySelector(sel);
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = Number(params.get('seed') ?? (Date.now() % 100000));

const DIFFICULTY = {
  story: { label: 'Story', queenHp: 20, queenLight: 0, aiSharp: 0.55 },
  duel: { label: 'Duel', queenHp: 24, queenLight: 0, aiSharp: 0.85 },
  abyss: { label: 'Abyss', queenHp: 30, queenLight: 1, aiSharp: 1 },
};
let difficulty = 'duel';

let uidCounter = 1;
let S = null; // match state, built by newMatch()

// ---------------------------------------------------------------- art
// Card art is drawn, not loaded: each court has a sky, a horizon and a
// set of silhouettes, and each card names the figure that stands in it.
const FIGURES = {
  imp: '♟', fox: '🦊', duelist: '⚔', knight: '♞', hound: '♟', herald: '⚑',
  phoenix: '🕊', dragon: '🐉', spark: '✦', wrath: '☄', storm: '⛈',
  acolyte: '☾', sentinel: '♜', archer: '➶', serpent: '∿', priestess: '☽',
  leviathan: '🐋', queen: '♛', frost: '❄', wave: '≋', insight: '◉',
  rebirth: '♻', sprite: '✿', bruiser: '♟', ranger: '➹', warden: '♜',
  dancer: '❀', treant: '♣', avatar: '♧', blessing: '✚', mend: '☂',
  surge: '✧',
};
const SKIES = {
  ember: ['#ffd9a0', '#ff7a3c', '#7a2410'],
  tide: ['#c8f4ff', '#39c2d7', '#0d3d5c'],
  thorn: ['#eaffc8', '#8fd14f', '#274d16'],
};

function artSVG(card) {
  const [light, mid, deep] = SKIES[card.court];
  const gid = `g-${card.id}`;
  const horizon = card.court === 'tide'
    ? `<path d="M0 44 Q 15 38 30 44 T 60 44 T 90 44 T 120 44 V64 H0 Z" fill="${deep}" opacity="0.75"/>
       <path d="M0 52 Q 15 46 30 52 T 60 52 T 90 52 T 120 52 V64 H0 Z" fill="${deep}"/>`
    : card.court === 'thorn'
      ? `<path d="M0 64 L22 34 L40 52 L62 26 L84 50 L102 36 L120 54 V64 Z" fill="${deep}" opacity="0.8"/>
         <circle cx="20" cy="52" r="9" fill="${deep}"/><circle cx="100" cy="54" r="11" fill="${deep}"/>`
      : `<path d="M0 64 L30 30 L48 50 L74 22 L96 48 L120 34 V64 Z" fill="${deep}" opacity="0.85"/>
         <circle cx="96" cy="14" r="8" fill="#fff3c4"/>`;
  return `<svg viewBox="0 0 120 64" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${light}"/><stop offset="0.55" stop-color="${mid}"/>
      <stop offset="1" stop-color="${deep}"/></linearGradient></defs>
    <rect width="120" height="64" fill="url(#${gid})"/>
    <circle cx="24" cy="13" r="2.2" fill="#ffffff" opacity="0.8"/>
    <circle cx="52" cy="8" r="1.6" fill="#ffffff" opacity="0.7"/>
    <circle cx="82" cy="18" r="1.8" fill="#ffffff" opacity="0.6"/>
    ${horizon}
    <text x="60" y="46" text-anchor="middle" font-size="34"
      fill="#ffffff" opacity="0.94" style="text-shadow:none">${FIGURES[card.art] ?? '✦'}</text>
  </svg>`;
}

// ------------------------------------------------------------- state
function makeSide(hp) {
  return {
    hp, maxHp: hp, deck: [], hand: [], discard: [],
    light: 0, maxLight: 0, fatigue: 0, dominion: 0,
  };
}

function newMatch(diffKey = difficulty, seed = SEED) {
  const diff = DIFFICULTY[diffKey];
  const rng = makeRng(seed);
  S = {
    seed, rng, diff: diffKey, turn: 1, active: 'player', over: false,
    player: makeSide(24),
    enemy: makeSide(diff.queenHp),
    board: { player: [[], [], []], enemy: [[], [], []] },
    selectedHand: -1, selectedUid: null, pendingRite: -1,
    redrawUsed: false, busy: false, log: [],
    stats: { played: 0, damage: 0, slain: 0 },
  };
  S.player.deck = buildDeck(rng);
  S.enemy.deck = buildDeck(rng);
  for (let i = 0; i < 5; i++) { drawCard('player', true); drawCard('enemy', true); }
  startTurn('player', true);
  log(`The duel begins. ${diff.label} difficulty — seed ${seed}.`, 'mine');
  say('Your move, Warden. Play a card, then strike with anything ringed in gold.');
}

function other(side) { return side === 'player' ? 'enemy' : 'player'; }

function drawCard(side, silent = false) {
  const p = S[side];
  if (p.deck.length === 0) {
    p.fatigue += 1;
    damageHero(side, p.fatigue, 'fatigue');
    if (!silent) log(`${side === 'player' ? 'Your' : 'Her'} deck is empty — fatigue bites for ${p.fatigue}.`, side === 'player' ? 'theirs' : 'mine');
    return null;
  }
  const card = p.deck.pop();
  if (p.hand.length >= 8) {
    p.discard.push(card);
    if (!silent) log(`${card.name} burns away — hand full.`, '');
    return null;
  }
  p.hand.push(card);
  if (!silent && side === 'player') cue('draw');
  return card;
}

function startTurn(side, first = false) {
  S.active = side;
  const p = S[side];
  const bonus = side === 'enemy' ? DIFFICULTY[S.diff].queenLight : 0;
  p.maxLight = Math.min(10, 2 + S.turn + bonus);
  p.light = p.maxLight;
  for (const lane of S.board[side]) {
    for (const c of lane) {
      if (c.frozen) { c.frozen = false; c.ready = false; }
      else c.ready = true;
      c.justPlayed = false;
    }
  }
  if (!first) drawCard(side);
  S.selectedHand = -1; S.selectedUid = null; S.pendingRite = -1;
}

function effectiveAtk(side, laneIdx, creature) {
  let atk = creature.atk;
  for (const ally of S.board[side][laneIdx]) {
    if (ally !== creature && ally.card.keywords?.includes('rally')) atk += 1;
  }
  return atk;
}

function laneAttack(side, laneIdx) {
  return S.board[side][laneIdx].reduce((sum, c) => sum + effectiveAtk(side, laneIdx, c), 0);
}

function findCreature(uid) {
  for (const side of ['player', 'enemy']) {
    for (let lane = 0; lane < 3; lane++) {
      const idx = S.board[side][lane].findIndex((c) => c.uid === uid);
      if (idx >= 0) return { side, lane, idx, creature: S.board[side][lane][idx] };
    }
  }
  return null;
}

// ------------------------------------------------------------ combat
function damageHero(side, amount, source = '') {
  if (amount <= 0 || S.over) return;
  S[side].hp -= amount;
  floatNum(side === 'player' ? '#player-plate' : '#enemy-plate', `-${amount}`, 'damage');
  if (side === 'player') cue('hurt');
  checkEnd();
}

function healHero(side, amount) {
  const p = S[side];
  const healed = Math.min(amount, p.maxHp - p.hp);
  if (healed <= 0) return;
  p.hp += healed;
  floatNum(side === 'player' ? '#player-plate' : '#enemy-plate', `+${healed}`, 'heal');
  cue('heal');
}

function damageCreature(found, amount, { venom = false } = {}) {
  const c = found.creature;
  if (c.shield && amount > 0) {
    c.shield = false;
    log(`${c.card.name}'s shield shatters, unharmed.`, '');
    render();
    return;
  }
  c.hp -= amount;
  if (venom && amount > 0) c.hp = Math.min(c.hp, 0);
  floatNum(`[data-uid="${c.uid}"]`, `-${amount}`, 'damage');
}

function sweepDead() {
  for (const side of ['player', 'enemy']) {
    for (let lane = 0; lane < 3; lane++) {
      const dead = S.board[side][lane].filter((c) => c.hp <= 0);
      for (const c of dead) {
        const el = document.querySelector(`[data-uid="${c.uid}"]`);
        if (el) el.classList.add('dying');
        S[side].discard.push(c.card);
        log(`${c.card.name} falls in the ${LANES[lane].name}.`, side === 'enemy' ? 'mine' : 'theirs');
        if (side === 'enemy') S.stats.slain += 1;
        cue('death');
      }
      S.board[side][lane] = S.board[side][lane].filter((c) => c.hp > 0);
    }
  }
}

function checkEnd() {
  if (S.over) return;
  if (S.enemy.hp <= 0 && S.player.hp > 0) endMatch(true);
  else if (S.player.hp <= 0) endMatch(false);
}

function endMatch(won) {
  S.over = true;
  recordResult(won);
  cue(won ? 'victory' : 'defeat');
  render();
  setTimeout(() => showEnd(won), SHOT ? 0 : 1100);
}

// ------------------------------------------------------------- render
function cardEl(card, opts = {}) {
  const el = document.createElement('div');
  el.className = 'card';
  el.dataset.court = card.court;
  if (opts.uid) el.dataset.uid = opts.uid;
  const court = COURTS[card.court];
  const kw = (card.keywords ?? []).map((k) => `<span class="kw">${k}</span>`).join('');
  const stats = card.kind === 'creature'
    ? `<div class="card-stats">
         <span class="stat atk ${opts.atk > card.atk ? 'buffed' : ''}">${opts.atk ?? card.atk}</span>
         <span class="card-keywords">${kw}</span>
         <span class="stat hp ${opts.hp < (opts.maxHp ?? card.hp) ? 'wounded' : ''}">${opts.hp ?? card.hp}</span>
       </div>`
    : `<div class="card-stats"><span class="card-keywords"><span class="kw">rite</span></span></div>`;
  el.innerHTML = `
    <div class="card-cost" title="Cost: ${card.cost} lantern-light">${card.cost}</div>
    <div class="card-glyph" title="${court.name}">${court.glyph}</div>
    <div class="card-name">${card.name}</div>
    <div class="card-art">${artSVG(card)}</div>
    <div class="card-type">${court.name} · ${card.kind}</div>
    <div class="card-text">${card.text}</div>
    ${stats}`;
  if (opts.keyHint) {
    const hint = document.createElement('span');
    hint.className = 'hand-key';
    hint.textContent = opts.keyHint;
    el.appendChild(hint);
  }
  return el;
}

function render() {
  if (!S) return;
  $('#enemy-life').textContent = Math.max(0, S.enemy.hp);
  $('#player-life').textContent = Math.max(0, S.player.hp);
  $('#enemy-deck').textContent = S.enemy.deck.length;
  $('#player-deck').textContent = S.player.deck.length;
  $('#enemy-hand-count').textContent = S.enemy.hand.length;
  $('#player-discard').textContent = S.player.discard.length;
  $('#turn-label').textContent = S.over
    ? 'The duel is decided'
    : S.active === 'player' ? `Your turn · ${S.turn}` : `The Queen moves · ${S.turn}`;
  $('#dominion-label').textContent =
    `Dominion ${S.player.dominion} — ${S.enemy.dominion} · ${DIFFICULTY[S.diff].label}`;
  $('#end-turn-btn').disabled = S.active !== 'player' || S.busy || S.over;
  $('#redraw-btn').classList.toggle('hidden',
    !(S.turn === 1 && S.active === 'player' && !S.redrawUsed && !S.over));

  // enemy hand, face down
  const eh = $('#enemy-hand');
  eh.innerHTML = '';
  S.enemy.hand.forEach((_, i) => {
    const back = document.createElement('div');
    back.className = 'card-back';
    back.textContent = '☾';
    const n = S.enemy.hand.length;
    back.style.transform = `rotate(${(i - (n - 1) / 2) * 4}deg) translateY(${Math.abs(i - (n - 1) / 2) * 3}px)`;
    eh.appendChild(back);
  });

  renderLanes();
  renderHand();
  renderLight();
  renderLog();
  $('#enemy-plate').classList.toggle('targetable', heroTargetable());
}

function renderLanes() {
  const wrap = $('#lanes');
  wrap.innerHTML = '';
  LANES.forEach((lane, laneIdx) => {
    const el = document.createElement('div');
    el.className = 'lane';
    el.dataset.lane = lane.id;
    const mine = laneAttack('player', laneIdx);
    const theirs = laneAttack('enemy', laneIdx);
    if (mine > theirs) el.classList.add('held-by-player');
    if (theirs > mine) el.classList.add('held-by-enemy');
    if (lanePlayable(laneIdx)) el.classList.add('playable');
    el.innerHTML = `
      <div class="lane-row enemy-row"></div>
      <div class="lane-divider"><span>${lane.glyph} ${lane.name}</span>
        <span class="lane-score"><span class="${theirs > mine ? 'down' : ''}">${theirs}</span>
        vs <span class="${mine > theirs ? 'up' : ''}">${mine}</span> · ${lane.motto}</span>
      </div>
      <div class="lane-row player-row"></div>`;
    for (const side of ['enemy', 'player']) {
      const row = el.querySelector(side === 'enemy' ? '.enemy-row' : '.player-row');
      const creatures = S.board[side][laneIdx];
      if (creatures.length === 0) {
        const slot = document.createElement('div');
        slot.className = 'empty-slot';
        slot.textContent = lane.glyph;
        row.appendChild(slot);
      }
      for (const c of creatures) {
        const card = cardEl(c.card, {
          uid: c.uid,
          atk: effectiveAtk(side, laneIdx, c),
          hp: c.hp, maxHp: c.maxHp,
        });
        if (c.shield) card.classList.add('shielded');
        if (c.frozen) card.classList.add('frozen');
        if (c.justPlayed) card.classList.add('just-played');
        if (side === 'player' && S.active === 'player' && c.ready && !S.over) card.classList.add('ready');
        if (side === 'player' && S.active === 'player' && !c.ready) card.classList.add('exhausted');
        if (S.selectedUid === c.uid) card.classList.add('selected');
        if (creatureTargetable(side, laneIdx, c)) card.classList.add('targetable');
        card.addEventListener('click', (ev) => { ev.stopPropagation(); onCreatureClick(side, laneIdx, c); });
        row.appendChild(card);
      }
    }
    el.addEventListener('click', () => onLaneClick(laneIdx));
    wrap.appendChild(el);
  });
}

function renderHand() {
  const hand = $('#hand');
  hand.innerHTML = '';
  const n = S.player.hand.length;
  S.player.hand.forEach((card, i) => {
    const el = cardEl(card, { keyHint: i < 7 ? String(i + 1) : '' });
    const affordable = card.cost <= S.player.light && S.active === 'player' && !S.over && !S.busy;
    el.classList.add(affordable ? 'playable' : 'unplayable');
    if (S.selectedHand === i || S.pendingRite === i) el.classList.add('selected');
    const tilt = (i - (n - 1) / 2) * 3.2;
    el.style.transform = `rotate(${tilt}deg) translateY(${Math.abs(i - (n - 1) / 2) * 5}px)`;
    el.addEventListener('click', () => onHandClick(i));
    hand.appendChild(el);
  });
}

function renderLight() {
  const pips = $('#light-pips');
  pips.innerHTML = '';
  for (let i = 0; i < S.player.maxLight; i++) {
    const pip = document.createElement('div');
    pip.className = 'pip' + (i < S.player.light ? ' full' : '');
    pips.appendChild(pip);
  }
  $('#light-label').textContent = `${S.player.light} / ${S.player.maxLight} light`;
}

function renderLog() {
  $('#log').innerHTML = S.log.slice(-9)
    .map((entry) => `<div class="${entry.cls}">${entry.text}</div>`).join('');
}

function log(text, cls = '') {
  S.log.push({ text, cls });
  if (S.log.length > 60) S.log.shift();
}

function say(text) { $('#message-bar').textContent = text; }

function floatNum(selector, text, cls) {
  const target = document.querySelector(selector);
  if (!target) return;
  const r = target.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = `float-num ${cls}`;
  el.textContent = text;
  el.style.left = `${r.left + r.width / 2}px`;
  el.style.top = `${r.top + r.height / 2}px`;
  $('#fx-layer').appendChild(el);
  setTimeout(() => el.remove(), 1050);
}

function banner(text) {
  const el = document.createElement('div');
  el.className = 'banner-flash';
  el.textContent = text;
  $('#fx-layer').appendChild(el);
  setTimeout(() => el.remove(), 1550);
}

// ----------------------------------------------------------- targeting
const TARGETED_RITES = { burn2: 'any', burn3: 'any', burn5: 'any', frost: 'enemy-creature', blessing: 'friendly-creature' };
const LANE_RITES = { wave: true };

function lanePlayable(laneIdx) {
  if (!S || S.active !== 'player' || S.over || S.busy) return false;
  if (S.selectedHand >= 0) {
    const card = S.player.hand[S.selectedHand];
    return card?.kind === 'creature' && S.board.player[laneIdx].length < 3;
  }
  if (S.pendingRite >= 0) {
    const card = S.player.hand[S.pendingRite];
    return Boolean(card && LANE_RITES[card.effect]);
  }
  return false;
}

function creatureTargetable(side, laneIdx, creature) {
  if (!S || S.active !== 'player' || S.over || S.busy) return false;
  if (S.pendingRite >= 0) {
    const card = S.player.hand[S.pendingRite];
    const mode = card && TARGETED_RITES[card.effect];
    if (mode === 'any') return true;
    if (mode === 'enemy-creature') return side === 'enemy';
    if (mode === 'friendly-creature') return side === 'player';
    return false;
  }
  if (S.selectedUid != null && side === 'enemy') {
    const attacker = findCreature(S.selectedUid);
    if (!attacker || attacker.lane !== laneIdx) return false;
    const guards = S.board.enemy[laneIdx].filter((c) => c.card.keywords?.includes('guard'));
    return guards.length === 0 || creature.card.keywords?.includes('guard');
  }
  return false;
}

function heroTargetable() {
  if (!S || S.active !== 'player' || S.over || S.busy) return false;
  if (S.pendingRite >= 0) {
    const card = S.player.hand[S.pendingRite];
    return TARGETED_RITES[card?.effect] === 'any';
  }
  if (S.selectedUid != null) {
    const attacker = findCreature(S.selectedUid);
    if (!attacker) return false;
    return !S.board.enemy[attacker.lane].some((c) => c.card.keywords?.includes('guard'));
  }
  return false;
}

// ------------------------------------------------------------- actions
function playCreature(side, handIdx, laneIdx) {
  const p = S[side];
  const card = p.hand[handIdx];
  if (!card || card.cost > p.light || S.board[side][laneIdx].length >= 3) return false;
  p.light -= card.cost;
  p.hand.splice(handIdx, 1);
  const creature = {
    uid: uidCounter++, card, atk: card.atk, hp: card.hp, maxHp: card.hp,
    ready: card.keywords?.includes('rush') ?? false,
    frozen: false, justPlayed: true,
    shield: card.keywords?.includes('shield') ?? false,
  };
  S.board[side][laneIdx].push(creature);
  if (side === 'player') { S.stats.played += 1; cue('play'); }
  log(`${side === 'player' ? 'You play' : 'She plays'} ${card.name} in the ${LANES[laneIdx].name}.`,
    side === 'player' ? 'mine' : 'theirs');
  return true;
}

function castRite(side, handIdx, target = {}) {
  const p = S[side];
  const foe = other(side);
  const card = p.hand[handIdx];
  if (!card || card.cost > p.light) return false;
  p.light -= card.cost;
  p.hand.splice(handIdx, 1);
  p.discard.push(card);
  if (side === 'player') { S.stats.played += 1; cue('rite'); }
  log(`${side === 'player' ? 'You cast' : 'She casts'} ${card.name}.`,
    side === 'player' ? 'mine' : 'theirs');
  const hit = (amount) => {
    if (target.hero) { damageHero(foe, amount); if (side === 'player') S.stats.damage += amount; }
    else if (target.uid != null) {
      const found = findCreature(target.uid);
      if (found) damageCreature(found, amount);
    }
  };
  switch (card.effect) {
    case 'burn2': hit(2); break;
    case 'burn3': hit(3); break;
    case 'burn5': hit(5); break;
    case 'frost': {
      const found = findCreature(target.uid);
      if (found) { found.creature.frozen = true; found.creature.ready = false; damageCreature(found, 1); cue('freeze'); }
      break;
    }
    case 'blessing': {
      const found = findCreature(target.uid);
      if (found) {
        found.creature.atk += 2; found.creature.hp += 2; found.creature.maxHp += 2;
        floatNum(`[data-uid="${target.uid}"]`, '+2/+2', 'buff');
      }
      break;
    }
    case 'wave':
      for (const c of [...S.board[foe][target.lane]]) {
        damageCreature(findCreature(c.uid), 2);
      }
      break;
    case 'storm':
      for (const s of ['player', 'enemy']) {
        for (let lane = 0; lane < 3; lane++) {
          for (const c of [...S.board[s][lane]]) damageCreature(findCreature(c.uid), 3);
        }
      }
      banner('Ember Storm');
      break;
    case 'mend': healHero(side, 6); drawCard(side); break;
    case 'insight': drawCard(side); drawCard(side); break;
    case 'surge': p.light += 2; drawCard(side); break;
    case 'rebirth': {
      const fallen = p.discard.filter((c) => c.kind === 'creature');
      if (fallen.length) {
        const back = fallen[Math.floor(S.rng() * fallen.length)];
        p.discard.splice(p.discard.indexOf(back), 1);
        p.hand.push({ ...back, cost: Math.max(0, back.cost - 1) });
        log(`${back.name} returns from the deep, cheaper for the journey.`, side === 'player' ? 'mine' : 'theirs');
      } else {
        drawCard(side);
      }
      break;
    }
    default: break;
  }
  sweepDead();
  checkEnd();
  return true;
}

function attack(attackerUid, target) {
  const found = findCreature(attackerUid);
  if (!found || !found.creature.ready || S.over) return false;
  const { side, lane, creature } = found;
  const foe = other(side);
  const atk = effectiveAtk(side, lane, creature);
  creature.ready = false;
  const el = document.querySelector(`[data-uid="${attackerUid}"]`);
  if (el) {
    el.style.setProperty('--lunge', side === 'player' ? '-30px' : '30px');
    el.classList.add('attacking');
  }
  cue('attack');
  if (target.hero) {
    log(`${creature.card.name} strikes ${foe === 'enemy' ? 'the Queen' : 'you'} for ${atk}.`,
      side === 'player' ? 'mine' : 'theirs');
    if (side === 'player') S.stats.damage += atk;
    damageHero(foe, atk);
    if (creature.card.keywords?.includes('drain')) healHero(side, atk);
  } else {
    const defender = findCreature(target.uid);
    if (!defender) return false;
    const defAtk = effectiveAtk(foe, lane, defender.creature);
    log(`${creature.card.name} clashes with ${defender.creature.card.name}.`,
      side === 'player' ? 'mine' : 'theirs');
    damageCreature(defender, atk, { venom: creature.card.keywords?.includes('venom') });
    damageCreature(found, defAtk, { venom: defender.creature.card.keywords?.includes('venom') });
    if (creature.card.keywords?.includes('drain')) healHero(side, atk);
    if (creature.card.keywords?.includes('splash')) {
      const row = S.board[foe][lane];
      const at = row.findIndex((c) => c.uid === target.uid);
      for (const neighbour of [row[at - 1], row[at + 1]]) {
        if (neighbour) damageCreature(findCreature(neighbour.uid), 1);
      }
    }
  }
  sweepDead();
  checkEnd();
  return true;
}

function awardDominion(side) {
  let gained = 0;
  for (let lane = 0; lane < 3; lane++) {
    if (laneAttack(side, lane) > laneAttack(other(side), lane)) gained += 1;
  }
  S[side].dominion += gained;
  return gained;
}

// ----------------------------------------------------------------- AI
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, SHOT ? 0 : ms));

function aiLaneFor(card) {
  // Prefer the lane where she is losing narrowly, else the emptiest.
  let best = -1; let bestScore = -Infinity;
  for (let lane = 0; lane < 3; lane++) {
    if (S.board.enemy[lane].length >= 3) continue;
    const diff = laneAttack('player', lane) - laneAttack('enemy', lane);
    const score = -Math.abs(diff - card.atk) + S.rng() * 1.5
      + (card.keywords?.includes('guard') && diff > 0 ? 2 : 0);
    if (score > bestScore) { bestScore = score; best = lane; }
  }
  return best;
}

async function aiTurn() {
  S.busy = true;
  render();
  say('The Drowned Queen considers the table…');
  await sleep(650);

  // Play cards: biggest affordable first, rites when they earn it.
  let guard = 0;
  while (!S.over && guard++ < 12) {
    const hand = S.enemy.hand;
    const sharp = S.rng() < DIFFICULTY[S.diff].aiSharp;
    const creatures = hand
      .map((card, i) => ({ card, i }))
      .filter(({ card }) => card.kind === 'creature' && card.cost <= S.enemy.light)
      .sort((a, b) => b.card.cost - a.card.cost);
    let acted = false;
    if (creatures.length && (sharp || S.rng() < 0.8)) {
      const pick = creatures[0];
      const lane = aiLaneFor(pick.card);
      if (lane >= 0 && playCreature('enemy', pick.i, lane)) acted = true;
    }
    if (!acted) {
      const riteIdx = hand.findIndex((card) => card.kind === 'rite' && card.cost <= S.enemy.light
        && aiRiteWorth(card));
      if (riteIdx >= 0) acted = aiCastRite(riteIdx);
    }
    if (!acted) break;
    render();
    await sleep(520);
  }

  // Attacks: trade up when possible, otherwise go for the Warden.
  for (let lane = 0; lane < 3 && !S.over; lane++) {
    for (const creature of [...S.board.enemy[lane]]) {
      if (S.over || !creature.ready) continue;
      const atk = effectiveAtk('enemy', lane, creature);
      const guards = S.board.player[lane].filter((c) => c.card.keywords?.includes('guard'));
      const targets = guards.length ? guards : S.board.player[lane];
      const killable = targets
        .filter((c) => c.hp <= atk || creature.card.keywords?.includes('venom'))
        .sort((a, b) => effectiveAtk('player', lane, b) - effectiveAtk('player', lane, a))[0];
      const lethal = S.player.hp <= atk && guards.length === 0;
      if (killable && !lethal) attack(creature.uid, { uid: killable.uid });
      else if (guards.length) attack(creature.uid, { uid: guards[0].uid });
      else if (targets.length && S.rng() < 0.35 && !lethal) {
        attack(creature.uid, { uid: targets[0].uid });
      } else attack(creature.uid, { hero: true });
      render();
      await sleep(480);
    }
  }

  if (!S.over) {
    const gained = awardDominion('enemy');
    if (gained) log(`The Queen holds ${gained} lane${gained > 1 ? 's' : ''} — Dominion +${gained}.`, 'theirs');
    S.turn += 1;
    startTurn('player');
    cue('turn');
    banner(`Turn ${S.turn}`);
    say('Your turn. The lanterns are lit again.');
  }
  S.busy = false;
  render();
}

function aiRiteWorth(card) {
  switch (card.effect) {
    case 'burn2': case 'burn5':
      return S.player.hp <= 7 || S.board.player.flat().some((c) => c.hp <= (card.effect === 'burn5' ? 5 : 2) && effectiveAtk('player', 0, c) >= 0);
    case 'frost':
      return S.board.player.flat().some((c) => c.ready && c.atk >= 3);
    case 'wave':
      return S.board.player.some((row) => row.length >= 2);
    case 'storm':
      return S.board.player.flat().length >= 3 && S.board.enemy.flat().length <= 1;
    case 'mend': return S.enemy.hp <= S.enemy.maxHp - 6;
    case 'blessing': return S.board.enemy.flat().length > 0;
    case 'insight': case 'surge': case 'rebirth': return true;
    default: return false;
  }
}

function aiCastRite(handIdx) {
  const card = S.enemy.hand[handIdx];
  const flat = [];
  S.board.player.forEach((row, lane) => row.forEach((c) => flat.push({ c, lane })));
  switch (card.effect) {
    case 'burn2': case 'burn5': {
      const amount = card.effect === 'burn5' ? 5 : 2;
      if (S.player.hp <= amount) return castRite('enemy', handIdx, { hero: true });
      const target = flat.filter(({ c }) => c.hp <= amount)
        .sort((a, b) => b.c.atk - a.c.atk)[0];
      return castRite('enemy', handIdx, target ? { uid: target.c.uid } : { hero: true });
    }
    case 'frost': {
      const target = flat.filter(({ c }) => c.ready).sort((a, b) => b.c.atk - a.c.atk)[0];
      return target ? castRite('enemy', handIdx, { uid: target.c.uid }) : false;
    }
    case 'wave': {
      let lane = 0;
      S.board.player.forEach((row, i) => { if (row.length > S.board.player[lane].length) lane = i; });
      return castRite('enemy', handIdx, { lane });
    }
    case 'blessing': {
      const mine = S.board.enemy.flat().sort((a, b) => b.hp - a.hp)[0];
      return mine ? castRite('enemy', handIdx, { uid: mine.uid }) : false;
    }
    default:
      return castRite('enemy', handIdx, {});
  }
}

// -------------------------------------------------------------- input
function clearSelection() {
  S.selectedHand = -1; S.selectedUid = null; S.pendingRite = -1;
}

function onHandClick(i) {
  if (S.active !== 'player' || S.busy || S.over) return;
  const card = S.player.hand[i];
  if (!card) return;
  cue('click');
  if (card.cost > S.player.light) {
    say(`${card.name} costs ${card.cost} light — you have ${S.player.light}.`);
    return;
  }
  if (S.selectedHand === i || S.pendingRite === i) { clearSelection(); render(); return; }
  clearSelection();
  if (card.kind === 'creature') {
    S.selectedHand = i;
    say(`Choose a lane for ${card.name} (${card.atk}/${card.hp}).`);
  } else if (TARGETED_RITES[card.effect] || LANE_RITES[card.effect]) {
    S.pendingRite = i;
    say(LANE_RITES[card.effect]
      ? `Choose a lane for ${card.name}.`
      : `Choose a target for ${card.name}.`);
  } else {
    castRite('player', i, {});
    say(`${card.name} resolves.`);
  }
  render();
}

function onLaneClick(laneIdx) {
  if (S.active !== 'player' || S.busy || S.over) return;
  if (S.selectedHand >= 0 && lanePlayable(laneIdx)) {
    const card = S.player.hand[S.selectedHand];
    playCreature('player', S.selectedHand, laneIdx);
    clearSelection();
    say(card.keywords?.includes('rush')
      ? `${card.name} can strike at once — click it, then a target.`
      : `${card.name} takes the ${LANES[laneIdx].name}. It strikes next turn.`);
    render();
  } else if (S.pendingRite >= 0 && lanePlayable(laneIdx)) {
    castRite('player', S.pendingRite, { lane: laneIdx });
    clearSelection();
    render();
  }
}

function onCreatureClick(side, laneIdx, creature) {
  if (S.active !== 'player' || S.busy || S.over) return;
  if (S.pendingRite >= 0 && creatureTargetable(side, laneIdx, creature)) {
    castRite('player', S.pendingRite, { uid: creature.uid });
    clearSelection();
    render();
    return;
  }
  if (S.selectedUid != null && side === 'enemy' && creatureTargetable(side, laneIdx, creature)) {
    attack(S.selectedUid, { uid: creature.uid });
    clearSelection();
    render();
    return;
  }
  if (side === 'player') {
    if (!creature.ready) {
      say(creature.frozen
        ? `${creature.card.name} is frozen solid this turn.`
        : `${creature.card.name} has already acted, or arrived this turn.`);
      return;
    }
    S.selectedUid = S.selectedUid === creature.uid ? null : creature.uid;
    S.selectedHand = -1; S.pendingRite = -1;
    if (S.selectedUid != null) {
      const guards = S.board.enemy[laneIdx].some((c) => c.card.keywords?.includes('guard'));
      say(guards
        ? `${creature.card.name} must answer the guard in this lane.`
        : `${creature.card.name} is ready — click an enemy, or the Queen herself.`);
    }
    cue('click');
    render();
  }
}

function onEnemyPlateClick() {
  if (S.active !== 'player' || S.busy || S.over) return;
  if (S.pendingRite >= 0 && heroTargetable()) {
    castRite('player', S.pendingRite, { hero: true });
    clearSelection();
    render();
  } else if (S.selectedUid != null && heroTargetable()) {
    attack(S.selectedUid, { hero: true });
    clearSelection();
    render();
  }
}

async function endPlayerTurn() {
  if (S.active !== 'player' || S.busy || S.over) return;
  clearSelection();
  const gained = awardDominion('player');
  if (gained) {
    log(`You hold ${gained} lane${gained > 1 ? 's' : ''} — Dominion +${gained}.`, 'mine');
    say(`Dominion +${gained}. The Queen answers…`);
  } else {
    say('The Queen answers…');
  }
  startTurn('enemy');
  render();
  await sleep(420);
  await aiTurn();
}

// ------------------------------------------------------------ screens
function show(id) {
  for (const screen of ['#title-screen', '#how-screen', '#table-screen', '#end-screen']) {
    $(screen).classList.toggle('hidden', screen !== id);
  }
}

function recordResult(won) {
  try {
    const key = 'tidebound-duels-record';
    const rec = JSON.parse(localStorage.getItem(key) ?? '{"wins":0,"losses":0,"bestTurns":null}');
    if (won) {
      rec.wins += 1;
      rec.bestTurns = rec.bestTurns == null ? S.turn : Math.min(rec.bestTurns, S.turn);
    } else rec.losses += 1;
    localStorage.setItem(key, JSON.stringify(rec));
  } catch { /* private mode: the duel still counts */ }
}

function titleRecord() {
  try {
    const rec = JSON.parse(localStorage.getItem('tidebound-duels-record') ?? 'null');
    if (!rec || (rec.wins + rec.losses === 0)) return 'No duels yet. The Queen is patient.';
    return `Your legend: ${rec.wins} win${rec.wins === 1 ? '' : 's'}, ${rec.losses} loss${rec.losses === 1 ? '' : 'es'}`
      + (rec.bestTurns ? ` · fastest victory in ${rec.bestTurns} turns` : '');
  } catch {
    return '';
  }
}

function showEnd(won) {
  const title = $('#end-title');
  title.textContent = won ? 'Victory' : 'The Tide Takes You';
  title.className = won ? 'win' : 'lose';
  $('#end-eyebrow').textContent = won ? '✦ the lanterns are yours ✦' : '☾ she keeps the throne ☾';
  $('#end-text').textContent = won
    ? `The Drowned Queen inclines her head — the closest thing to applause the deep allows. `
      + `The three courts light their lanterns for the Warden, and the throne, for one night, is dry.`
    : `The water closes over the table, the cards, the lanterns. Somewhere below, `
      + `the Queen shuffles for the next challenger. She is very good at waiting.`;
  $('#end-stats').innerHTML = `
    <div class="stat-block"><b>${S.turn}</b><span>turns</span></div>
    <div class="stat-block"><b>${S.player.dominion}–${S.enemy.dominion}</b><span>dominion</span></div>
    <div class="stat-block"><b>${S.stats.damage}</b><span>damage dealt</span></div>
    <div class="stat-block"><b>${S.stats.slain}</b><span>creatures felled</span></div>`;
  show('#end-screen');
}

function startDuel() {
  newMatch(difficulty, SHOT ? SEED : (Date.now() % 100000));
  show('#table-screen');
  render();
  banner('The Duel Begins');
}

// ------------------------------------------------- staged shot scenes
function stageCreature(side, lane, cardId, opts = {}) {
  const card = CARDS.find((c) => c.id === cardId);
  const creature = {
    uid: uidCounter++, card,
    atk: opts.atk ?? card.atk, hp: opts.hp ?? card.hp,
    maxHp: opts.maxHp ?? card.hp,
    ready: opts.ready ?? (side === 'player'),
    frozen: opts.frozen ?? false, justPlayed: false,
    shield: opts.shield ?? (card.keywords?.includes('shield') ?? false),
  };
  S.board[side][lane].push(creature);
  return creature;
}

function stageBattle() {
  newMatch('duel', SEED);
  S.turn = 6;
  S.player.hp = 17; S.enemy.hp = 14;
  S.player.maxLight = 7; S.player.light = 5;
  S.player.dominion = 4; S.enemy.dominion = 3;
  S.board = { player: [[], [], []], enemy: [[], [], []] };
  stageCreature('enemy', 0, 'magma-hound', { hp: 2 });
  stageCreature('enemy', 1, 'reef-sentinel');
  stageCreature('enemy', 1, 'moon-priestess', { hp: 3 });
  stageCreature('enemy', 2, 'venom-dancer');
  stageCreature('player', 0, 'ash-duelist');
  stageCreature('player', 0, 'lantern-fox', { hp: 1 });
  stageCreature('player', 1, 'pyre-knight', { hp: 4 });
  stageCreature('player', 2, 'bark-warden');
  stageCreature('player', 2, 'thorn-ranger');
  const handIds = ['phoenix-warden', 'kindled-wrath', 'deep-insight', 'briar-sprite', 'undertow'];
  S.player.hand = handIds.map((id) => CARDS.find((c) => c.id === id));
  S.enemy.hand = S.enemy.hand.slice(0, 4);
  S.log = [
    { text: 'You play Pyre Knight in the Tide Court.', cls: 'mine' },
    { text: 'Magma Hound clashes with Ash Duelist.', cls: 'theirs' },
    { text: 'You hold 2 lanes — Dominion +2.', cls: 'mine' },
    { text: 'She casts Frost Bite.', cls: 'theirs' },
  ];
  say('Turn 6 — you hold Ember and Thorn. Phoenix Warden is burning a hole in your hand.');
  show('#table-screen');
  render();
}

function stageShot() {
  if (SHOT === 'title') { show('#title-screen'); return; }
  if (SHOT === 'battle') { stageBattle(); return; }
  if (SHOT === 'spell') {
    stageBattle();
    const idx = S.player.hand.findIndex((c) => c.id === 'kindled-wrath');
    S.pendingRite = idx;
    say('Kindled Wrath — choose a target. The Moon Priestess looks flammable.');
    render();
    banner('Kindled Wrath');
    return;
  }
  if (SHOT === 'victory') {
    stageBattle();
    S.enemy.hp = 0; S.over = true; S.turn = 9;
    S.player.dominion = 7; S.enemy.dominion = 4;
    S.stats = { played: 16, damage: 31, slain: 11 };
    showEnd(true);
  }
}

// --------------------------------------------------------------- boot
function buildTitle() {
  const fanIds = ['sunfall-dragon', 'drowned-queen', 'worldroot-avatar', 'phoenix-warden', 'glass-leviathan'];
  const fan = $('#title-fan');
  fanIds.forEach((id, i) => {
    const card = CARDS.find((c) => c.id === id);
    const el = cardEl(card);
    el.style.transform = `rotate(${(i - 2) * 9}deg) translateY(${Math.abs(i - 2) * 12}px)`;
    el.style.zIndex = String(5 - Math.abs(i - 2));
    fan.appendChild(el);
  });
  const lanterns = $('#title-lanterns');
  const rng = makeRng(42);
  for (let i = 0; i < 26; i++) {
    const dot = document.createElement('div');
    dot.className = 'lantern';
    dot.style.left = `${rng() * 100}%`;
    dot.style.top = `${18 + rng() * 72}%`;
    dot.style.animationDelay = `${rng() * 3}s`;
    dot.style.opacity = String(0.35 + rng() * 0.65);
    lanterns.appendChild(dot);
  }
  $('#title-record').textContent = titleRecord();
}

function bind() {
  document.querySelectorAll('.diff').forEach((btn) => {
    btn.addEventListener('click', () => {
      difficulty = btn.dataset.diff;
      document.querySelectorAll('.diff').forEach((b) => {
        b.classList.toggle('selected', b === btn);
        b.setAttribute('aria-checked', String(b === btn));
      });
      cue('click');
    });
  });
  $('#start-btn').addEventListener('click', startDuel);
  $('#how-btn').addEventListener('click', () => show('#how-screen'));
  $('#how-back').addEventListener('click', () => show('#title-screen'));
  $('#end-turn-btn').addEventListener('click', endPlayerTurn);
  $('#enemy-plate').addEventListener('click', onEnemyPlateClick);
  $('#restart-btn').addEventListener('click', startDuel);
  $('#quit-btn').addEventListener('click', () => { $('#title-record').textContent = titleRecord(); show('#title-screen'); });
  $('#again-btn').addEventListener('click', startDuel);
  $('#end-title-btn').addEventListener('click', () => { $('#title-record').textContent = titleRecord(); show('#title-screen'); });
  $('#mute-btn').addEventListener('click', () => {
    const muted = setMuted(!isMuted());
    $('#mute-btn').textContent = muted ? '✕' : '♪';
  });
  $('#redraw-btn').addEventListener('click', () => {
    if (S.redrawUsed || S.turn !== 1) return;
    S.redrawUsed = true;
    S.player.deck.push(...S.player.hand);
    S.player.hand = [];
    for (let i = 0; i < 5; i++) drawCard('player', true);
    say('A fresh hand, Warden. Make it count.');
    render();
  });
  document.addEventListener('keydown', (ev) => {
    if (!S || $('#table-screen').classList.contains('hidden')) return;
    const key = ev.key.toLowerCase();
    if (key >= '1' && key <= '7') onHandClick(Number(key) - 1);
    else if (key === 'q') onLaneClick(0);
    else if (key === 'w') onLaneClick(1);
    else if (key === 'e') onLaneClick(2);
    else if (key === ' ' || key === 'enter') { ev.preventDefault(); endPlayerTurn(); }
    else if (key === 'escape') { clearSelection(); render(); }
    else if (key === 'm') $('#mute-btn').click();
  });
}

buildTitle();
bind();
if (SHOT) stageShot();
else show('#title-screen');
