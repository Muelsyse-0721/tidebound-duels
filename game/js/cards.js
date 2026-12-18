// Tidebound Duels — the card pool.
//
// Three courts contend for a drowned throne: the Ember Court burns,
// the Tide Court drowns and renews, and the Thorn Court grows over
// whatever is left. Every card belongs to one court (its suit glyph),
// costs lantern-light to play, and either takes the field as a
// creature with attack and health or resolves at once as a rite.
//
// Keywords:
//   rush      may attack the turn it is played
//   guard     enemies in its lane must attack it before anything else
//   shield    the first damage it would take is prevented
//   drain     damage it deals heals your hero for that much
//   splash    its attacks also deal 1 damage to neighbouring enemies
//   venom     any creature it damages is destroyed
//   rally     your other creatures in its lane get +1 attack
//   freeze    (rites) the target cannot attack next turn

export const COURTS = {
  ember: { name: 'Ember Court', glyph: '✦', hue: '#ff7a3c', deep: '#7a2410' },
  tide: { name: 'Tide Court', glyph: '☾', hue: '#39c2d7', deep: '#0d3d5c' },
  thorn: { name: 'Thorn Court', glyph: '❖', hue: '#8fd14f', deep: '#274d16' },
};

// kind: 'creature' | 'rite'
// rite effects are named here and resolved by the engine in game.js:
//   burn2 burn3 burn5  damage to any target
//   wave               2 damage to every enemy creature in a lane
//   mend               heal your hero 6 and draw a card
//   insight            draw two cards
//   surge              gain 2 light this turn and draw a card
//   blessing           a friendly creature gets +2/+2
//   frost              freeze an enemy creature and deal 1 to it
//   rebirth            return a random fallen friendly creature to hand, costing 1 less
//   storm              3 damage to every creature on the table
export const CARDS = [
  // ---- Ember Court: aggression, burn, glass cannons ----
  { id: 'cinder-imp', name: 'Cinder Imp', court: 'ember', kind: 'creature', cost: 1, atk: 2, hp: 1, keywords: ['rush'], art: 'imp', text: 'Rush. It arrives already laughing.' },
  { id: 'lantern-fox', name: 'Lantern Fox', court: 'ember', kind: 'creature', cost: 2, atk: 3, hp: 2, keywords: [], art: 'fox', text: 'It carries a light for whoever is losing.' },
  { id: 'ash-duelist', name: 'Ash Duelist', court: 'ember', kind: 'creature', cost: 3, atk: 4, hp: 3, keywords: [], art: 'duelist', text: 'Every scar is a signature.' },
  { id: 'pyre-knight', name: 'Pyre Knight', court: 'ember', kind: 'creature', cost: 4, atk: 4, hp: 5, keywords: ['guard'], art: 'knight', text: 'Guard. The fire stands where she stands.' },
  { id: 'magma-hound', name: 'Magma Hound', court: 'ember', kind: 'creature', cost: 4, atk: 5, hp: 3, keywords: ['splash'], art: 'hound', text: 'Splash. Its bite arrives in three places.' },
  { id: 'ember-herald', name: 'Ember Herald', court: 'ember', kind: 'creature', cost: 5, atk: 4, hp: 5, keywords: ['rally'], art: 'herald', text: 'Rally: your other creatures in this lane get +1 attack.' },
  { id: 'phoenix-warden', name: 'Phoenix Warden', court: 'ember', kind: 'creature', cost: 6, atk: 6, hp: 5, keywords: ['rush', 'drain'], art: 'phoenix', text: 'Rush, Drain. What it burns, it gives back.' },
  { id: 'sunfall-dragon', name: 'Sunfall Dragon', court: 'ember', kind: 'creature', cost: 8, atk: 8, hp: 8, keywords: ['splash'], art: 'dragon', text: 'Splash. The court looks up, briefly.' },
  { id: 'spark-rite', name: 'Spark Rite', court: 'ember', kind: 'rite', cost: 1, effect: 'burn2', art: 'spark', text: 'Deal 2 damage to any target.' },
  { id: 'kindled-wrath', name: 'Kindled Wrath', court: 'ember', kind: 'rite', cost: 3, effect: 'burn5', art: 'wrath', text: 'Deal 5 damage to any target.' },
  { id: 'ember-storm', name: 'Ember Storm', court: 'ember', kind: 'rite', cost: 5, effect: 'storm', art: 'storm', text: 'Deal 3 damage to every creature on the table.' },

  // ---- Tide Court: control, renewal, card flow ----
  { id: 'pearl-acolyte', name: 'Pearl Acolyte', court: 'tide', kind: 'creature', cost: 1, atk: 1, hp: 3, keywords: [], art: 'acolyte', text: 'She counts the tide so you do not have to.' },
  { id: 'reef-sentinel', name: 'Reef Sentinel', court: 'tide', kind: 'creature', cost: 2, atk: 1, hp: 5, keywords: ['guard'], art: 'sentinel', text: 'Guard. The reef does not move. Neither does he.' },
  { id: 'mist-archer', name: 'Mist Archer', court: 'tide', kind: 'creature', cost: 3, atk: 3, hp: 3, keywords: ['shield'], art: 'archer', text: 'Shield. The first blow finds only weather.' },
  { id: 'tide-serpent', name: 'Tide Serpent', court: 'tide', kind: 'creature', cost: 4, atk: 4, hp: 4, keywords: [], art: 'serpent', text: 'It surfaces exactly where the map is blank.' },
  { id: 'moon-priestess', name: 'Moon Priestess', court: 'tide', kind: 'creature', cost: 4, atk: 3, hp: 5, keywords: ['drain'], art: 'priestess', text: 'Drain. The moon takes, the moon returns.' },
  { id: 'glass-leviathan', name: 'Glass Leviathan', court: 'tide', kind: 'creature', cost: 7, atk: 7, hp: 9, keywords: ['guard'], art: 'leviathan', text: 'Guard. You can see the drowned city through it.' },
  { id: 'drowned-queen', name: 'The Drowned Queen', court: 'tide', kind: 'creature', cost: 9, atk: 9, hp: 9, keywords: ['shield', 'rally'], art: 'queen', text: 'Shield, Rally. She never abdicated. She waited.' },
  { id: 'frost-bite', name: 'Frost Bite', court: 'tide', kind: 'rite', cost: 2, effect: 'frost', art: 'frost', text: 'Deal 1 damage to an enemy creature and freeze it.' },
  { id: 'undertow', name: 'Undertow', court: 'tide', kind: 'rite', cost: 3, effect: 'wave', art: 'wave', text: 'Deal 2 damage to every enemy creature in a lane.' },
  { id: 'deep-insight', name: 'Deep Insight', court: 'tide', kind: 'rite', cost: 3, effect: 'insight', art: 'insight', text: 'Draw two cards.' },
  { id: 'second-tide', name: 'Second Tide', court: 'tide', kind: 'rite', cost: 4, effect: 'rebirth', art: 'rebirth', text: 'Return a fallen friendly creature to your hand. It costs 1 less.' },

  // ---- Thorn Court: growth, venom, endurance ----
  { id: 'briar-sprite', name: 'Briar Sprite', court: 'thorn', kind: 'creature', cost: 1, atk: 1, hp: 2, keywords: ['venom'], art: 'sprite', text: 'Venom. Small print, sharp teeth.' },
  { id: 'moss-bruiser', name: 'Moss Bruiser', court: 'thorn', kind: 'creature', cost: 2, atk: 2, hp: 4, keywords: [], art: 'bruiser', text: 'Mostly moss. The rest is opinions.' },
  { id: 'thorn-ranger', name: 'Thorn Ranger', court: 'thorn', kind: 'creature', cost: 3, atk: 3, hp: 4, keywords: [], art: 'ranger', text: 'She maps paths the forest has not agreed to yet.' },
  { id: 'bark-warden', name: 'Bark Warden', court: 'thorn', kind: 'creature', cost: 4, atk: 3, hp: 7, keywords: ['guard'], art: 'warden', text: 'Guard. Knock first. Then knock again, politely.' },
  { id: 'venom-dancer', name: 'Venom Dancer', court: 'thorn', kind: 'creature', cost: 4, atk: 2, hp: 4, keywords: ['venom', 'rush'], art: 'dancer', text: 'Venom, Rush. The dance ends early for someone.' },
  { id: 'elder-treant', name: 'Elder Treant', court: 'thorn', kind: 'creature', cost: 6, atk: 5, hp: 9, keywords: [], art: 'treant', text: 'It remembers when the throne was a stump.' },
  { id: 'worldroot-avatar', name: 'Worldroot Avatar', court: 'thorn', kind: 'creature', cost: 8, atk: 7, hp: 10, keywords: ['guard', 'drain'], art: 'avatar', text: 'Guard, Drain. The whole forest, standing up.' },
  { id: 'wild-blessing', name: 'Wild Blessing', court: 'thorn', kind: 'rite', cost: 2, effect: 'blessing', art: 'blessing', text: 'A friendly creature gets +2/+2.' },
  { id: 'rain-mend', name: 'Rain Mend', court: 'thorn', kind: 'rite', cost: 3, effect: 'mend', art: 'mend', text: 'Heal your hero for 6. Draw a card.' },
  { id: 'lantern-surge', name: 'Lantern Surge', court: 'thorn', kind: 'rite', cost: 2, effect: 'surge', art: 'surge', text: 'Gain 2 light this turn. Draw a card.' },
];

export const LANES = [
  { id: 'ember', name: 'Ember Court', glyph: '✦', motto: 'Burn bright' },
  { id: 'tide', name: 'Tide Court', glyph: '☾', motto: 'Drown slow' },
  { id: 'thorn', name: 'Thorn Court', glyph: '❖', motto: 'Grow over' },
];

// A 30-card deck: two copies of a curated spine plus single finishers,
// shuffled with the match seed so a duel can be replayed exactly.
export function buildDeck(rng) {
  const byId = new Map(CARDS.map((c) => [c.id, c]));
  const spine = [
    'cinder-imp', 'lantern-fox', 'ash-duelist', 'pyre-knight',
    'spark-rite', 'pearl-acolyte', 'reef-sentinel', 'mist-archer',
    'briar-sprite', 'moss-bruiser',
  ];
  const singles = [
    'magma-hound', 'phoenix-warden', 'kindled-wrath', 'moon-priestess',
    'undertow', 'deep-insight', 'venom-dancer', 'bark-warden',
    'ember-storm', 'sunfall-dragon',
  ];
  const deck = [];
  for (const id of spine) deck.push(byId.get(id), byId.get(id));
  for (const id of singles) deck.push(byId.get(id));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

// Small deterministic PRNG (mulberry32) so ?seed= replays a duel.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
