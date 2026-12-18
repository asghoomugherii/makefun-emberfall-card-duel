// The Keeper of Ashes: a readable opponent. Its intent (next card) is always shown,
// so the player can counter it — shield the big hit, race the heal, ignore the guard.
export function cardScore(card, self, foe, trump) {
  const fx = card.fx;
  let s = 0;
  const dmg = (fx.dmg || 0) + (card.suit === trump && fx.dmg ? 2 : 0);
  if (dmg) {
    s += dmg * 1.6;
    if (dmg >= foe.hp + foe.shield) s += 100;            // lethal: always take it
    if (foe.shield > 0) s -= Math.min(foe.shield, dmg) * 0.5;
  }
  if (fx.burn) s += fx.burn * 4;
  if (fx.shield) s += fx.shield * (self.hp < 10 ? 1.3 : 0.75);
  if (fx.heal) s += Math.min(fx.heal, self.maxHp - self.hp) * (self.hp < 9 ? 1.7 : 0.8);
  if (fx.draw) s += fx.draw * 2.4;
  if (fx.energy) s += fx.energy * 2.2;
  s -= card.cost * 0.6;
  return s;
}
export function chooseCard(hand, energy, self, foe, trump, rng) {
  const playable = hand.filter((c) => c.cost <= energy);
  if (!playable.length) return null;
  playable.sort((a, b) => cardScore(b, self, foe, trump) - cardScore(a, self, foe, trump));
  // Slight imperfection on lower difficulties is handled by the caller passing rng noise.
  return playable[0];
}
