// Emberfall — Duel of Four Suits. A complete original card duel vs the Keeper of Ashes.
// Depth in three readable rules: (1) the TRUMP suit rotates every round (+2 damage),
// (2) chaining the same suit twice adds +2 (combo), (3) the Keeper's next card is
// telegraphed as INTENT, so every hand is a decision: shield it, race it, or ignore it.
import { SUITS, SUIT_KEYS, buildDeck, effectText, showcaseCards } from "./cards.js";
import { chooseCard } from "./ai.js";
import { sfx, setMuted, isMuted } from "./audio.js";

const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || (Date.now() % 100000));
let rngState = seed >>> 0 || 1;
const rng = () => { rngState |= 0; rngState = (rngState + 0x6D2B79F5) | 0; let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const DIFF = {
  casual:   { label: "Casual",   keeperHp: 20, keeperEnergy: 2 },
  standard: { label: "Standard", keeperHp: 24, keeperEnergy: 3 },
  ruthless: { label: "Ruthless", keeperHp: 28, keeperEnergy: 4 },
};

let S = null; // game state
function newFighter(name, hp) {
  return { name, hp, maxHp: hp, shield: 0, burn: 0, energy: 3, maxEnergy: 3, hand: [], deck: [], discard: [] };
}
function newGame(diffKey = "standard") {
  const d = DIFF[diffKey];
  S = {
    screen: "table", diff: diffKey, round: 1, trump: SUIT_KEYS[Math.floor(rng() * 4)],
    turn: "you", lastSuit: null, combo: 0, log: [], played: [], floaters: [],
    you: newFighter("You — the Ember Duelist", 24),
    keeper: newFighter("Keeper of Ashes", d.keeperHp),
    stats: { dealt: 0, taken: 0, cards: 0, bestCombo: 0 },
    intent: null, busy: false, winner: null,
  };
  S.keeper.energy = S.keeper.maxEnergy = d.keeperEnergy;
  S.you.deck = buildDeck(rng); S.keeper.deck = buildDeck(rng);
  draw(S.you, 5); draw(S.keeper, 5);
  log(`Round 1 — trump suit is ${SUITS[S.trump].name} ${SUITS[S.trump].glyph} (+2 damage).`);
  refreshIntent(); render(); sfx.deal();
}
function draw(f, n) {
  for (let i = 0; i < n; i++) {
    if (!f.deck.length) { f.deck = f.discard.splice(0).sort(() => rng() - 0.5); if (!f.deck.length) return; }
    if (f.hand.length < 7) f.hand.push(f.deck.pop());
  }
}
function log(msg) { S.log.unshift(msg); S.log = S.log.slice(0, 5); }
function floater(who, text, cls) { S.floaters.push({ who, text, cls, id: Date.now() + Math.random() }); }

function applyCard(card, self, foe, who) {
  const fx = card.fx;
  let bonus = 0;
  if (fx.dmg && card.suit === S.trump) bonus += 2;
  if (who === "you") {
    if (S.lastSuit === card.suit) { S.combo++; bonus += 2; } else S.combo = 0;
    S.lastSuit = card.suit;
    S.stats.bestCombo = Math.max(S.stats.bestCombo, S.combo);
    S.stats.cards++;
  }
  if (fx.dmg) {
    const total = fx.dmg + bonus;
    const blocked = Math.min(foe.shield, total);
    foe.shield -= blocked;
    const through = total - blocked;
    foe.hp = Math.max(0, foe.hp - through);
    floater(who === "you" ? "keeper" : "you", through ? `-${through} HP` : "BLOCKED", through ? "hurt" : "block");
    log(`${self.name.split(" —")[0]} plays ${card.name}: ${total} damage${bonus ? ` (+${bonus} trump/combo)` : ""}${blocked ? `, ${blocked} blocked` : ""}.`);
    if (who === "you") S.stats.dealt += through; else S.stats.taken += through;
    sfx.hit();
  }
  if (fx.burn) { foe.burn += fx.burn; floater(who === "you" ? "keeper" : "you", `BURN ${foe.burn}`, "burnf"); log(`${card.name} brands ${foe.name.split(" —")[0]}: burn ${foe.burn}/round.`); sfx.burn(); }
  if (fx.shield) { self.shield += fx.shield; floater(who, `+${fx.shield} SHIELD`, "shieldf"); log(`${card.name}: +${fx.shield} shield.`); sfx.shield(); }
  if (fx.heal) { const h = Math.min(fx.heal, self.maxHp - self.hp); self.hp += h; floater(who, `+${h} HP`, "healf"); log(`${card.name}: heals ${h}.`); sfx.heal(); }
  if (fx.energy) { self.energy += fx.energy; log(`${card.name}: +${fx.energy} aether.`); }
  if (fx.draw) { draw(self, fx.draw); log(`${card.name}: draws ${fx.draw}.`); }
  S.played = [{ card, who }];
  checkEnd();
}
function checkEnd() {
  if (S.keeper.hp <= 0) endGame("you");
  else if (S.you.hp <= 0) endGame("keeper");
}
function endGame(winner) {
  if (S.winner) return;
  S.winner = winner; S.screen = winner === "you" ? "win" : "loss";
  if (winner === "you") sfx.win(); else sfx.lose();
}
function refreshIntent() {
  S.intent = chooseCard(S.keeper.hand, S.keeper.maxEnergy, S.keeper, S.you, S.trump, rng);
}

function playCard(index) {
  if (!S || S.screen !== "table" || S.turn !== "you" || S.busy) return;
  const card = S.you.hand[index];
  if (!card || card.cost > S.you.energy) return;
  S.you.hand.splice(index, 1); S.you.energy -= card.cost; S.you.discard.push(card);
  sfx.play(); applyCard(card, S.you, S.keeper, "you"); render();
}
function endTurn() {
  if (!S || S.screen !== "table" || S.turn !== "you" || S.busy) return;
  S.turn = "keeper"; S.busy = true; S.lastSuit = null; S.combo = 0;
  S.keeper.energy = S.keeper.maxEnergy;
  log("Keeper of Ashes takes its turn…"); render(); sfx.turn();
  const step = () => {
    if (S.winner) { S.busy = false; render(); return; }
    const card = chooseCard(S.keeper.hand, S.keeper.energy, S.keeper, S.you, S.trump, rng);
    if (!card) return startRound();
    S.keeper.hand.splice(S.keeper.hand.indexOf(card), 1);
    S.keeper.energy -= card.cost; S.keeper.discard.push(card);
    applyCard(card, S.keeper, S.you, "keeper"); render();
    setTimeout(step, 850);
  };
  setTimeout(step, 650);
}
function startRound() {
  // Burn ticks, trump rotates, aether grows, both draw.
  for (const [f, who] of [[S.you, "you"], [S.keeper, "keeper"]]) {
    if (f.burn > 0) {
      const through = Math.max(0, f.burn - f.shield);
      f.shield = Math.max(0, f.shield - f.burn);
      f.hp = Math.max(0, f.hp - through);
      floater(who, `BURN -${through}`, "burnf");
      log(`Burn scorches ${f.name.split(" —")[0]} for ${through}.`);
    }
  }
  checkEnd(); if (S.winner) { S.busy = false; render(); return; }
  S.round++;
  S.trump = SUIT_KEYS[(SUIT_KEYS.indexOf(S.trump) + 1) % 4];
  S.you.maxEnergy = Math.min(6, 2 + S.round);
  S.keeper.maxEnergy = Math.min(6, DIFF[S.diff].keeperEnergy + Math.floor(S.round / 3));
  S.you.energy = S.you.maxEnergy;
  draw(S.you, 2); draw(S.keeper, 2);
  S.turn = "you"; S.busy = false;
  log(`Round ${S.round} — trump rotates to ${SUITS[S.trump].name} ${SUITS[S.trump].glyph}. Your move.`);
  refreshIntent(); render(); sfx.deal();
}

// ---------- rendering ----------
const $ = (id) => document.getElementById(id);
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function cardHTML(card, opts = {}) {
  const suit = SUITS[card.suit];
  const playable = opts.playable;
  const trump = S && card.suit === S.trump && card.fx.dmg;
  return `<button class="card suit-${card.suit} ${playable ? "playable" : ""} ${opts.small ? "small" : ""} ${opts.faceDown ? "facedown" : ""}"
    ${opts.index !== undefined ? `data-play="${opts.index}"` : ""} ${playable ? "" : "disabled"}
    aria-label="${esc(card.name)}, cost ${card.cost}, ${esc(effectText(card.fx))}">
    <span class="cost" title="Aether cost">${card.cost}</span>
    <span class="glyph" style="color:${suit.color}">${suit.glyph}</span>
    <span class="cname">${esc(card.name)}</span>
    <span class="art art-${card.suit}"><i>${suit.glyph}</i></span>
    <span class="fx">${esc(effectText(card.fx))}${trump ? ' <b class="trumpbonus">+2 TRUMP</b>' : ""}</span>
    <span class="flavour">${esc(card.flavour)}</span>
    ${opts.key ? `<span class="key">${opts.key}</span>` : ""}
  </button>`;
}
function fighterHTML(f, who) {
  const pct = Math.round((f.hp / f.maxHp) * 100);
  const floats = S.floaters.filter((x) => x.who === who).map((x) => `<span class="floater ${x.cls}">${x.text}</span>`).join("");
  return `<div class="fighter ${who}">
    <div class="fname">${esc(f.name)}</div>
    <div class="hpbar"><i style="width:${pct}%"></i><span>${f.hp} / ${f.maxHp} HP</span></div>
    <div class="badges">
      ${f.shield ? `<span class="badge shield">⛨ ${f.shield} shield</span>` : ""}
      ${f.burn ? `<span class="badge burn">▲ burn ${f.burn}</span>` : ""}
      <span class="badge deck">Deck ${f.deck.length} · Discard ${f.discard.length}</span>
    </div>${floats}</div>`;
}
function render() {
  const app = $("app");
  if (!S || S.screen === "title") return renderTitle(app);
  if (S.screen === "win" || S.screen === "loss") return renderEnd(app);
  const trump = SUITS[S.trump];
  const intent = S.intent;
  app.innerHTML = `
  <div class="table">
    <header class="topbar">
      <div class="logo">▲ EMBERFALL</div>
      <div class="round">ROUND ${S.round}</div>
      <div class="trump" style="--tc:${trump.color}">TRUMP ${trump.glyph} ${trump.name.toUpperCase()} <small>+2 damage · rotates each round</small></div>
      <div class="score">Score <b>${S.you.hp * 10 + S.stats.dealt}</b></div>
      <button class="ghost" id="mute">${isMuted() ? "♪ off" : "♪ on"}</button>
    </header>
    <section class="side keeper-side">
      ${fighterHTML(S.keeper, "keeper")}
      <div class="intent">${intent
        ? `<span class="intent-label">⚠ KEEPER INTENT — next it plays</span>${cardHTML(intent, { small: true })}<span class="intent-hint">Shield it, race it, or ignore it.</span>`
        : `<span class="intent-label">Keeper has no playable card</span>`}</div>
      <div class="hand keeper-hand">${S.keeper.hand.map((c) =>
        `<div class="cardback suit-${c.suit}" title="Keeper's hand"><span>${SUITS[c.suit].glyph}</span></div>`).join("")}
        <span class="handlabel">Keeper's hand (${S.keeper.hand.length})</span></div>
    </section>
    <section class="centre">
      <div class="played">${S.played.length ? S.played.map((p) => cardHTML(p.card, { small: true })).join("") : `<div class="vs">VS</div>`}</div>
      <div class="log">${S.log.map((l) => `<p>${esc(l)}</p>`).join("")}</div>
    </section>
    <section class="side you-side">
      ${fighterHTML(S.you, "you")}
      <div class="aether">AETHER ${"◆".repeat(S.you.energy)}<span class="spent">${"◇".repeat(Math.max(0, S.you.maxEnergy - S.you.energy))}</span>
        <b>${S.you.energy}/${S.you.maxEnergy}</b>
        ${S.combo ? `<span class="combo">COMBO ×${S.combo + 1} same-suit chain!</span>` : `<span class="hint">Chain the same suit twice for +2</span>`}</div>
      <div class="hand your-hand">${S.you.hand.map((c, i) =>
        cardHTML(c, { index: i, key: i + 1, playable: S.turn === "you" && !S.busy && c.cost <= S.you.energy })).join("")}</div>
      <div class="actions">
        <span class="handlabel">Your hand — click a card or press 1–${S.you.hand.length}</span>
        <button class="endturn" id="endturn" ${S.turn === "you" && !S.busy ? "" : "disabled"}>${S.turn === "you" ? "END TURN ⏎" : "KEEPER IS PLAYING…"}</button>
      </div>
    </section>
  </div>`;
  app.querySelectorAll("[data-play]").forEach((el) => el.addEventListener("click", () => playCard(Number(el.dataset.play))));
  $("endturn")?.addEventListener("click", endTurn);
  $("mute")?.addEventListener("click", () => { setMuted(!isMuted()); render(); });
  S.floaters = [];
}
function renderTitle(app) {
  app.innerHTML = `<div class="title-screen">
    <div class="title-suits">${SUIT_KEYS.map((k) => `<span style="color:${SUITS[k].color}">${SUITS[k].glyph}</span>`).join("")}</div>
    <h1>EMBERFALL</h1><p class="subtitle">DUEL OF FOUR SUITS</p>
    <p class="tagline">Out-duel the Keeper of Ashes. The trump suit rotates every round,
    chaining one suit builds a combo, and the Keeper's next card is always shown —
    so every hand is a decision.</p>
    <div class="showcase">${showcaseCards().map((c) => cardHTML(c, {})).join("")}</div>
    <div class="how">
      <div><b>▲ Ember</b> burn &amp; burst</div><div><b>● Tide</b> shield &amp; draw</div>
      <div><b>◆ Thorn</b> guard &amp; mend</div><div><b>★ Star</b> energy &amp; combo</div>
    </div>
    <p class="rules">24 HP each · spend aether to play cards (keys 1–7) · trump suit deals +2 ·
    same-suit chain +2 · burn ticks each round · first to 0 HP falls.</p>
    <div class="diffrow">${Object.entries(DIFF).map(([k, d]) =>
      `<button class="diff ${k === "standard" ? "sel" : ""}" data-diff="${k}">${d.label}<small>Keeper ${d.keeperHp} HP</small></button>`).join("")}</div>
    <button class="start" id="start">⚔ START DUEL</button>
    <p class="keys">Mouse or keyboard · 1–7 play card · E end turn · R restart · M mute</p>
  </div>`;
  let diff = "standard";
  app.querySelectorAll("[data-diff]").forEach((el) => el.addEventListener("click", () => {
    diff = el.dataset.diff;
    app.querySelectorAll("[data-diff]").forEach((x) => x.classList.toggle("sel", x === el));
  }));
  $("start").addEventListener("click", () => newGame(diff));
}
function renderEnd(app) {
  const won = S.screen === "win";
  app.innerHTML = `<div class="end-screen ${won ? "won" : "lost"}">
    <div class="end-glyph">${won ? "★" : "▲"}</div>
    <h1>${won ? "VICTORY" : "DEFEAT"}</h1>
    <p class="subtitle">${won ? "The Keeper of Ashes crumbles. The ember is yours." : "The ashes claim another duelist. Shuffle and rise again."}</p>
    <div class="endstats">
      <div><b>${S.round}</b><span>rounds</span></div>
      <div><b>${S.you.hp} HP</b><span>your life left</span></div>
      <div><b>${S.stats.dealt}</b><span>damage dealt</span></div>
      <div><b>${S.stats.cards}</b><span>cards played</span></div>
      <div><b>×${S.stats.bestCombo + 1}</b><span>best combo</span></div>
      <div><b>${S.you.hp * 10 + S.stats.dealt}</b><span>final score</span></div>
    </div>
    <div class="showcase small-show">${showcaseCards().slice(0, 2).map((c) => cardHTML(c, { small: true })).join("")}
      <div class="finalhp">You ${S.you.hp} HP — Keeper ${S.keeper.hp} HP</div></div>
    <button class="start" id="again">${won ? "⚔ DUEL AGAIN" : "↻ TRY AGAIN"}</button>
    <p class="keys">Press R to restart · Enter for a new duel</p>
  </div>`;
  $("again").addEventListener("click", () => newGame(S.diff));
}

// Screenshot presets: real game states rendered by the game's own code (?shot=table|title|win|loss).
function preset(shot) {
  newGame("standard");
  if (shot === "title") { S.screen = "title"; S.trump = null; render(); return; }
  // A rich mid-game table: shields up, burn ticking, trump live, intent telegraphed.
  S.round = 4; S.trump = "ember";
  S.you.hp = 17; S.you.shield = 6; S.you.energy = 4; S.you.maxEnergy = 5;
  S.keeper.hp = 13; S.keeper.shield = 4; S.keeper.burn = 2;
  S.stats = { dealt: 18, taken: 11, cards: 9, bestCombo: 1 }; S.combo = 1; S.lastSuit = "ember";
  const pick = (deck, names) => names.map((n) => deck.find((c) => c.name === n)).filter(Boolean);
  const youHand = pick([...S.you.deck, ...S.you.hand], ["Flame Arc", "Ripple Guard", "Star Dart", "Elder Grove", "Inferno Crown"]);
  const keeperHand = pick([...S.keeper.deck, ...S.keeper.hand], ["Pyre Brand", "Tidal Wall", "Vine Lash", "Nova Surge"]);
  if (youHand.length === 5) S.you.hand = youHand;
  if (keeperHand.length === 4) S.keeper.hand = keeperHand;
  S.played = [{ card: S.you.hand[0], who: "you" }];
  S.log = ["Round 4 — trump rotates to Ember ▲. Your move.",
           "Cinder Jab: 6 damage (+2 trump/combo).",
           "Keeper plays Thornmail: +5 shield, burn 1.",
           "Burn scorches Keeper of Ashes for 2."];
  refreshIntent();
  if (shot === "win") { S.keeper.hp = 0; S.you.hp = 9; endGame("you"); }
  if (shot === "loss") { S.you.hp = 0; S.keeper.hp = 6; endGame("keeper"); }
  render();
}

document.addEventListener("keydown", (e) => {
  if (e.key >= "1" && e.key <= "7") playCard(Number(e.key) - 1);
  else if (e.key === "e" || e.key === "E" || e.key === " ") { e.preventDefault(); endTurn(); }
  else if (e.key === "r" || e.key === "R") newGame(S?.diff || "standard");
  else if (e.key === "m" || e.key === "M") { setMuted(!isMuted()); render(); }
  else if (e.key === "Enter" && (!S || S.screen !== "table")) newGame(S?.diff || "standard");
});

const shot = params.get("shot");
if (shot) preset(shot);
else { S = { screen: "title" }; render(); }
