// Emberfall card pool: four original suits, each told apart by colour AND shape.
// Ember = triangle (burn), Tide = circle (shield/draw), Thorn = diamond (guard/heal),
// Star = star (energy/draw). Every card shows cost, suit glyph and a plain effect line.
export const SUITS = {
  ember: { name: "Ember", glyph: "▲", color: "#ff6a3d", dark: "#7a2410", role: "Burn & burst" },
  tide:  { name: "Tide",  glyph: "●", color: "#38b6ff", dark: "#0d3d63", role: "Shield & draw" },
  thorn: { name: "Thorn", glyph: "◆", color: "#52d273", dark: "#14532d", role: "Guard & mend" },
  star:  { name: "Star",  glyph: "★", color: "#ffc93d", dark: "#6b4e00", role: "Energy & combo" },
};
export const SUIT_KEYS = Object.keys(SUITS);

// [name, suit, cost, copies, effect, flavour]
const POOL = [
  ["Cinder Jab",    "ember", 1, 3, { dmg: 4 }, "A spark with intent."],
  ["Flame Arc",     "ember", 2, 2, { dmg: 7 }, "It bends toward fear."],
  ["Pyre Brand",    "ember", 2, 2, { dmg: 4, burn: 2 }, "The mark keeps burning."],
  ["Inferno Crown", "ember", 4, 1, { dmg: 12 }, "Wear the fire. Rule it."],
  ["Ripple Guard",  "tide",  1, 3, { shield: 6 }, "Water remembers every blow."],
  ["Undertow",      "tide",  2, 2, { dmg: 5, draw: 1 }, "Dragged under, thinking clearly."],
  ["Deep Mend",     "tide",  2, 2, { heal: 6 }, "The cold closes wounds."],
  ["Tidal Wall",    "tide",  3, 1, { shield: 12 }, "The sea stands up."],
  ["Briar Spike",   "thorn", 1, 3, { dmg: 3, shield: 3 }, "Hurt them. Cover yourself."],
  ["Vine Lash",     "thorn", 2, 2, { dmg: 6 }, "The garden fights back."],
  ["Elder Grove",   "thorn", 3, 1, { heal: 4, shield: 6 }, "Old roots, new strength."],
  ["Thornmail",     "thorn", 2, 2, { shield: 5, burn: 1 }, "Touch me and bleed."],
  ["Star Dart",     "star",  1, 3, { dmg: 3, draw: 1 }, "Fast light, faster hands."],
  ["Nova Surge",    "star",  1, 2, { energy: 2, draw: 1 }, "Borrow tomorrow's fire."],
  ["Comet Fall",    "star",  3, 1, { dmg: 9 }, "The sky keeps its promises."],
  ["Astral Bloom",  "star",  3, 1, { heal: 8 }, "Flowers that open at night."],
];

export function effectText(fx) {
  const parts = [];
  if (fx.dmg) parts.push(`Deal ${fx.dmg} damage`);
  if (fx.burn) parts.push(`Burn ${fx.burn}/round`);
  if (fx.shield) parts.push(`Gain ${fx.shield} shield`);
  if (fx.heal) parts.push(`Heal ${fx.heal}`);
  if (fx.draw) parts.push(`Draw ${fx.draw}`);
  if (fx.energy) parts.push(`Gain ${fx.energy} aether`);
  return parts.join(" · ");
}

let uid = 0;
export function buildDeck(rng) {
  const deck = [];
  for (const [name, suit, cost, copies, fx, flavour] of POOL)
    for (let i = 0; i < copies; i++)
      deck.push({ id: ++uid, name, suit, cost, fx: { ...fx }, flavour });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
export function showcaseCards() {
  return ["Inferno Crown", "Tidal Wall", "Elder Grove", "Comet Fall"].map((n) => {
    const [name, suit, cost, , fx, flavour] = POOL.find((p) => p[0] === n);
    return { id: "show-" + name, name, suit, cost, fx, flavour };
  });
}
