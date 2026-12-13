// main.js — Salt & Cinder game state, turn engine, input and animation.
// Initiative order decides who acts; each activation is move-then-act
// (the Scout may slip away afterwards). Enemy activations run the planner
// in ai.js one foe at a time so the player can read every consequence.
import { CLASSES, KEEPERS, MISSIONS, TERRAIN } from "./data.js";
import { movementRange, attackTilesFrom, unitAt, manhattan, key, terrainCode } from "./board.js";
import { forecast, resolveStrike, resolveCounter, tickStatuses, xpForKill, xpForHit, canStrike } from "./combat.js";
import { planEnemyTurn } from "./ai.js";
import { drawBattle, drawTitle, drawBriefing, drawEnd, TILE, BX, BY, BUTTONS, START_BTN, NEXT_BTN, tilePx, tilePy } from "./render.js";
import { sfx, setMuted, isMuted } from "./audio.js";
import { applyShotScene } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);

// Seeded dice: ?seed= makes a run reproducible (screenshots, play-tests).
let seed = (parseInt(params.get("seed") || "7", 10) || 7) >>> 0;
function rng() {
  seed = (seed + 0x6d2b79f5) >>> 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const G = {
  screen: "title", missionIdx: 0, unlocked: 1, cleared: 0,
  map: MISSIONS[0].map, units: [], party: [], round: 1, queue: [], queuePos: 0,
  activeId: null, phase: "move", reach: null, attackTiles: null, abilityMode: null,
  cursor: { x: 1, y: 4 }, hoverTile: null, hoverPath: null, focusUnit: null,
  forecastInfo: null, log: [], floaters: [], particles: [], banner: null,
  beaconsLit: new Set(), kills: 0, spoils: [], busy: false, frozen: false, muted: false,
  scoutSecondMove: false,
};
window.game = { G, state: () => ({
  screen: G.screen, mission: G.missionIdx, round: G.round, phase: G.phase,
  active: G.activeId, kills: G.kills,
  party: G.units.filter((u) => u.side === "party").map((u) => [u.name, u.hp, u.x, u.y]),
  foes: G.units.filter((u) => u.side === "foe" && u.hp > 0).map((u) => [u.name, u.hp, u.x, u.y]),
}) };

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const active = () => G.units.find((u) => u.id === G.activeId);
const alive = (side) => G.units.filter((u) => u.side === side && u.hp > 0);

function makeUnit(id, name, cls, side, x, y, level = 1) {
  const c = CLASSES[cls];
  return {
    id, name, cls, side, x, y, px: tilePx(x), py: tilePy(y),
    hp: c.hp, maxHp: c.hp, atk: c.atk, def: c.def, spd: c.spd, move: c.move,
    range: c.range, level, xp: 0, burn: 0, poison: 0, shield: 0,
    acted: false, flash: 0,
  };
}

function newCampaign() {
  G.party = KEEPERS.map((k) => makeUnit(k.id, k.name, k.cls, "party", 0, 0));
  G.missionIdx = 0; G.unlocked = 1; G.cleared = 0;
}

function startMission(idx) {
  const m = MISSIONS[idx];
  G.missionIdx = idx;
  G.map = m.map;
  G.round = 1; G.kills = 0; G.spoils = [];
  G.beaconsLit = new Set();
  G.log = [`${m.name} — ${m.goal}`];
  G.floaters = []; G.particles = []; G.forecastInfo = null;
  // Place the persistent keepers (levels/XP carry; wounds half-healed).
  const partyUnits = m.party.map(([id, x, y]) => {
    const p = G.party.find((u) => u.id === id);
    p.x = x; p.y = y; p.px = tilePx(x); p.py = tilePy(y);
    p.hp = Math.min(p.maxHp, Math.max(1, p.hp) + Math.ceil(p.maxHp / 2));
    if (idx === 0) p.hp = p.maxHp;
    p.burn = p.poison = p.shield = 0; p.acted = false;
    return p;
  });
  const foeUnits = m.foes.map(([cls, x, y], i) =>
    makeUnit(`foe${i}`, CLASSES[cls].title.split(" ").pop(), cls, "foe", x, y));
  G.units = [...partyUnits, ...foeUnits];
  G.screen = "battle";
  buildQueue();
  banner(m.name, "#ffe9a8");
  beginActivation();
}

function buildQueue() {
  G.queue = G.units.filter((u) => u.hp > 0)
    .sort((a, b) => b.spd - a.spd || (a.side === "party" ? -1 : 1))
    .map((u) => u.id);
  G.queuePos = 0;
}

function banner(text, color = "#efe3c2", ms = 1500) {
  G.banner = { text, color, until: performance.now() + ms };
}
function logLine(s) { G.log.push(s); }
function floater(x, y, text, color = "#fff", size = 24) {
  G.floaters.push({ x: tilePx(x) + 32, y: tilePy(y) + 6, text, color, size, life: 1.4 });
}
function burst(x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    G.particles.push({
      x: tilePx(x) + 32, y: tilePy(y) + 32,
      vx: (rng() - .5) * 190, vy: (rng() - .7) * 190,
      r: 2 + rng() * 3.5, color, life: .7 + rng() * .5,
    });
  }
}

// ---------- turn engine ----------
async function beginActivation() {
  if (checkEnd()) return;
  let unit = null;
  while (G.queuePos < G.queue.length) {
    const u = G.units.find((v) => v.id === G.queue[G.queuePos]);
    if (u && u.hp > 0) { unit = u; break; }
    G.queuePos++;
  }
  if (!unit) { // round over: waves, fresh queue
    G.round++;
    spawnWaves();
    for (const u of G.units) u.acted = false;
    buildQueue();
    banner(`Round ${G.round}`, "#efe3c2", 1100);
    logLine(`— Round ${G.round} —`);
    sfx.turn();
    await wait(G.frozen ? 0 : 650);
    return beginActivation();
  }
  G.activeId = unit.id;
  G.focusUnit = unit;
  G.cursor = { x: unit.x, y: unit.y };
  G.forecastInfo = null;
  G.abilityMode = null;
  G.scoutSecondMove = false;
  for (const msg of tickStatuses(unit)) { logLine(msg); floater(unit.x, unit.y, "−3", "#ffb35e", 20); }
  if (unit.hp <= 0) { await handleDeath(unit, null); return advance(); }
  if (unit.side === "foe") {
    G.phase = "enemy"; G.reach = null; G.attackTiles = null;
    sfx.enemyTurn();
    if (!G.frozen) { await wait(420); await runEnemy(unit); }
  } else {
    G.phase = "move";
    G.reach = movementRange(G.map, G.units, unit, unit.move);
    G.attackTiles = attackTilesFrom(G.map, unit, unit);
    logLine(`${unit.name}'s turn — move, then act.`);
    sfx.select();
  }
}

function spawnWaves() {
  const m = MISSIONS[G.missionIdx];
  for (const wave of m.waves) {
    if (wave.round !== G.round) continue;
    wave.foes.forEach(([cls, x, y], i) => {
      if (unitAt(G.units, x, y)) return;
      const foe = makeUnit(`wave${G.round}-${i}`, CLASSES[cls].title.split(" ").pop(), cls, "foe", x, y);
      G.units.push(foe);
      burst(x, y, "#ff8a5e", 20);
      logLine(`A ${foe.name} rises from the dark!`);
    });
    banner("Reinforcements!", "#ff9a8a", 1200);
  }
}

async function advance() {
  G.queuePos++;
  G.forecastInfo = null;
  if (!checkEnd()) await beginActivation();
}

async function endActivation(unit) {
  // Ember vents and beacons resolve where a unit ends its turn.
  const code = terrainCode(G.map, unit.x, unit.y);
  if (TERRAIN[code].hazard && unit.hp > 0) {
    unit.hp = Math.max(0, unit.hp - TERRAIN[code].hazard);
    floater(unit.x, unit.y, `−${TERRAIN[code].hazard} 🔥`, "#ffb35e", 20);
    logLine(`${unit.name} stands on an ember vent and burns.`);
    sfx.fire();
    if (unit.hp <= 0) await handleDeath(unit, null);
  }
  if (unit.side === "party" && code === "*" && !G.beaconsLit.has(key(unit.x, unit.y))) {
    G.beaconsLit.add(key(unit.x, unit.y));
    banner("✦ BEACON LIT ✦", "#ffe9a8", 1600);
    logLine(`${unit.name} lights the beacon! (${G.beaconsLit.size}/2)`);
    burst(unit.x, unit.y, "#ffe9a8", 30);
    sfx.beacon();
    await wait(G.frozen ? 0 : 700);
  }
  unit.acted = true;
  await advance();
}

function checkEnd() {
  if (G.screen !== "battle") return true;
  const m = MISSIONS[G.missionIdx];
  const partyAlive = alive("party").length > 0;
  let won = false;
  if (m.objective === "rout") won = alive("foe").length === 0;
  if (m.objective === "beacons") won = G.beaconsLit.size >= 2;
  if (m.objective === "saint") won = !G.units.some((u) => u.cls === "saint" && u.hp > 0);
  if (won && partyAlive) { finishMission(true); return true; }
  if (!partyAlive) { finishMission(false); return true; }
  return false;
}

function finishMission(won) {
  if (won) {
    G.cleared = Math.max(G.cleared, G.missionIdx + 1);
    G.unlocked = Math.min(3, G.cleared + 1);
    G.screen = G.missionIdx === 2 ? "complete" : "victory";
    sfx.victory();
  } else {
    G.screen = "defeat";
    sfx.defeat();
  }
  G.phase = "anim";
}

// ---------- combat ----------
function gainXp(unit, amount, why) {
  if (unit.side !== "party" || amount <= 0) return;
  unit.xp += amount;
  while (unit.xp >= 100) {
    unit.xp -= 100;
    unit.level++;
    unit.maxHp += 4; unit.hp = Math.min(unit.maxHp, unit.hp + 6);
    unit.atk += 1;
    if (unit.level % 2 === 0) unit.def += 1;
    const msg = `★ ${unit.name} reaches LEVEL ${unit.level}! (+ATK, +HP)`;
    logLine(msg);
    if (!G.spoils.includes(msg)) G.spoils.push(msg);
    floater(unit.x, unit.y, "LEVEL UP!", "#9fe8a8", 22);
    burst(unit.x, unit.y, "#9fe8a8", 22);
    sfx.levelUp();
  }
  if (why) logLine(`${unit.name} +${amount} XP (${why}).`);
}

async function handleDeath(unit, killer) {
  burst(unit.x, unit.y, unit.side === "foe" ? "#ff8a5e" : "#ffd166", 26);
  floater(unit.x, unit.y, "FELLED", unit.side === "foe" ? "#ff9a8a" : "#ffd166", 22);
  logLine(unit.side === "foe" ? `${unit.name} crumbles to cinder.` : `${unit.name} falls! The lantern gutters…`);
  sfx.death();
  if (unit.side === "foe") G.kills++;
  if (killer) gainXp(killer, xpForKill(unit), "felling blow");
  await wait(G.frozen ? 0 : 420);
}

async function animateMove(unit, path) {
  if (!path || path.length < 2) return;
  sfx.move();
  for (const step of path.slice(1)) {
    const fromX = unit.px, fromY = unit.py;
    const toX = tilePx(step.x), toY = tilePy(step.y);
    const t0 = performance.now();
    await new Promise((resolve) => {
      const tick = () => {
        const k = Math.min(1, (performance.now() - t0) / 130);
        unit.px = fromX + (toX - fromX) * k;
        unit.py = fromY + (toY - fromY) * k - Math.sin(k * Math.PI) * 7;
        if (k < 1 && !G.frozen) requestAnimationFrame(tick); else resolve();
      };
      tick();
    });
    unit.x = step.x; unit.y = step.y;
    unit.px = toX; unit.py = toY;
  }
}

async function lunge(attacker, defender) {
  const dx = Math.sign(defender.x - attacker.x) * 16;
  const dy = Math.sign(defender.y - attacker.y) * 12;
  attacker.px += dx; attacker.py += dy;
  await wait(G.frozen ? 0 : 130);
  attacker.px = tilePx(attacker.x); attacker.py = tilePy(attacker.y);
}

async function doStrike(attacker, defender, opts = {}, label = null) {
  if (attacker.range[1] > 1) { sfx.bow(); burst(defender.x, defender.y, "#e8ddc4", 6); }
  else sfx.swing();
  await lunge(attacker, defender);
  const ev = resolveStrike(G.map, attacker, defender, rng, opts);
  if (label) logLine(label);
  logLine(ev.reason);
  defender.flash = 6;
  if (ev.kind === "miss") { floater(defender.x, defender.y, "MISS", "#cfd8ff", 22); sfx.miss(); }
  else {
    floater(defender.x, defender.y, ev.crit ? `CRIT −${ev.dmg}` : `−${ev.dmg}`, ev.crit ? "#ffe9a8" : "#ff9a8a", ev.crit ? 28 : 24);
    burst(defender.x, defender.y, ev.crit ? "#ffe9a8" : "#ff8a5e", ev.crit ? 22 : 14);
    if (ev.crit) sfx.crit(); else sfx.hit();
    gainXp(attacker, xpForHit());
  }
  await wait(G.frozen ? 0 : 480);
  if (defender.hp <= 0) { await handleDeath(defender, attacker); return ev; }
  if (!opts.noCounter) {
    const counter = resolveCounter(G.map, defender, attacker, rng);
    if (counter) {
      logLine(counter.reason);
      attacker.flash = 6;
      if (counter.dmg) { floater(attacker.x, attacker.y, `−${counter.dmg}`, "#ffb35e", 20); sfx.hit(); }
      else floater(attacker.x, attacker.y, "MISS", "#cfd8ff", 18);
      await wait(G.frozen ? 0 : 420);
      if (attacker.hp <= 0) await handleDeath(attacker, defender);
    }
  }
  return ev;
}

// ---------- player actions ----------
async function playerMoveTo(node) {
  const unit = active();
  G.busy = true;
  await animateMove(unit, node.path);
  G.busy = false;
  if (G.scoutSecondMove) { await endActivation(unit); return; }
  G.phase = "action";
  G.reach = null; G.hoverPath = null;
  G.attackTiles = attackTilesFrom(G.map, unit, unit);
  logLine(`${unit.name} moves. Attack (red), ability (1), or Wait.`);
}

async function playerAttack(defender, opts = {}, label = null) {
  const unit = active();
  G.busy = true; G.phase = "anim"; G.forecastInfo = null;
  await doStrike(unit, defender, opts, label);
  G.busy = false;
  if (checkEnd()) return;
  if (unit.hp > 0 && unit.cls === "scout" && !G.scoutSecondMove) {
    G.scoutSecondMove = true;
    G.phase = "move";
    G.reach = movementRange(G.map, G.units, unit, 4);
    G.attackTiles = null;
    logLine("Wren slips away — move up to 4 more, or Wait.");
    return;
  }
  await endActivation(unit);
}

async function playerAbility(targetTile) {
  const unit = active();
  const cls = unit.cls;
  if (cls === "blade") { // Cleave: every adjacent foe
    const foes = alive("foe").filter((f) => manhattan(unit, f) === 1);
    if (!foes.length) { logLine("Cleave needs an adjacent foe."); return; }
    G.busy = true; G.phase = "anim";
    logLine(`${unit.name} CLEAVES in a ring of lantern-fire!`);
    sfx.fire();
    for (const foe of foes) await doStrike(unit, foe, { flat: 6 + unit.def, noCounter: true });
    G.busy = false;
    if (!checkEnd()) await endActivation(unit);
    return;
  }
  if (cls === "tide") { // Mend an ally (target tile holds them)
    const ally = unitAt(G.units, targetTile.x, targetTile.y);
    if (!ally || ally.side !== "party" || manhattan(unit, ally) > 3) { logLine("Mend: choose an ally within 3."); return; }
    G.busy = true; G.phase = "anim";
    ally.hp = Math.min(ally.maxHp, ally.hp + 10);
    ally.shield = 2;
    floater(ally.x, ally.y, "+10 HP 🛡", "#9fe8a8", 22);
    burst(ally.x, ally.y, "#8fd8f5", 18);
    logLine(`${unit.name} mends ${ally.name} for 10 and wards them (+2 DEF).`);
    sfx.heal(); gainXp(unit, 14, "mending");
    await wait(G.frozen ? 0 : 500);
    G.busy = false;
    await endActivation(unit);
    return;
  }
  if (cls === "pyre") { // Emberburst splash on a tile in range
    const d = manhattan(unit, targetTile);
    if (d < 2 || d > 3 + (terrainCode(G.map, unit.x, unit.y) === "H" ? 1 : 0)) { logLine("Emberburst: choose a tile 2–3 away."); return; }
    G.busy = true; G.phase = "anim";
    logLine(`${unit.name} calls an EMBERBURST!`);
    sfx.fire();
    burst(targetTile.x, targetTile.y, "#ffb35e", 34);
    const victims = alive("foe").filter((f) => manhattan(f, targetTile) <= 1);
    for (const foe of victims) {
      foe.burn = 2;
      await doStrike(unit, foe, { flat: 7, noCounter: true, bonusHit: 20 });
    }
    if (!victims.length) logLine("The burst scorches empty ground.");
    G.busy = false;
    if (!checkEnd()) await endActivation(unit);
    return;
  }
  if (cls === "archer") { // Piercing Shot on a foe
    const foe = unitAt(G.units, targetTile.x, targetTile.y);
    if (!foe || foe.side !== "foe" || !canStrike(G.map, unit, foe)) { logLine("Piercing Shot: choose a foe in bow range."); return; }
    await playerAttack(foe, { pierce: true, bonusHit: 15, bonusDmg: 2 }, `${unit.name}'s PIERCING SHOT ignores cover!`);
    return;
  }
  if (cls === "scout") { // Venom Nick, then slip away
    const foe = unitAt(G.units, targetTile.x, targetTile.y);
    if (!foe || foe.side !== "foe" || manhattan(unit, foe) !== 1) { logLine("Venom Nick: choose an adjacent foe."); return; }
    foe.poison = 2;
    await playerAttack(foe, { flat: 4 }, `${unit.name} nicks ${foe.name} with venom!`);
  }
}

function armAbility() {
  const unit = active();
  if (!unit || unit.side !== "party" || G.busy) return;
  if (unit.cls === "blade") { playerAbility(null); return; }
  G.abilityMode = unit.cls;
  G.phase = "target";
  G.attackTiles = attackTilesFrom(G.map, unit, unit);
  const hints = {
    archer: "Piercing Shot: click a foe in the red.",
    tide: "Mend: click an ally within 3 (yourself counts).",
    pyre: "Emberburst: click a tile 2–3 away — splash + burn.",
    scout: "Venom Nick: click an adjacent foe.",
  };
  logLine(hints[unit.cls] || "");
  sfx.select();
}

// ---------- enemy ----------
async function runEnemy(foe) {
  G.busy = true;
  const plan = planEnemyTurn(G.map, G.units, foe);
  if (plan.moveTo && (plan.moveTo.x !== foe.x || plan.moveTo.y !== foe.y)) {
    logLine(`${foe.name} advances…`);
    await animateMove(foe, plan.moveTo.path);
  }
  if (plan.target && plan.target.hp > 0 && canStrike(G.map, foe, plan.target)) {
    G.forecastInfo = { attacker: foe, defender: plan.target, f: forecast(G.map, foe, plan.target), label: "ENEMY STRIKE" };
    await wait(380);
    await doStrike(foe, plan.target);
    G.forecastInfo = null;
  } else {
    logLine(`${foe.name} holds its ground, watching.`);
    await wait(300);
  }
  G.busy = false;
  if (!checkEnd()) await endActivation(foe);
}

// ---------- input ----------
function canvasPos(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - rect.left) * (canvas.width / rect.width),
    y: (ev.clientY - rect.top) * (canvas.height / rect.height),
  };
}
function tileFromPos(p) {
  const x = Math.floor((p.x - BX) / TILE), y = Math.floor((p.y - BY) / TILE);
  return x >= 0 && y >= 0 && x < 12 && y < 9 ? { x, y } : null;
}
const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

function updateHover(tile) {
  G.hoverTile = tile;
  G.hoverPath = null;
  if (!tile || G.screen !== "battle") return;
  G.cursor = tile;
  const unit = active();
  const occ = unitAt(G.units, tile.x, tile.y);
  if (occ) G.focusUnit = occ;
  if (!unit || unit.side !== "party" || G.busy) { if (!G.busy) G.forecastInfo = null; return; }
  if (G.phase === "move" && G.reach && G.reach.has(key(tile.x, tile.y))) {
    G.hoverPath = G.reach.get(key(tile.x, tile.y)).path;
  }
  if (occ && occ.side === "foe" && (G.phase === "move" || G.phase === "action" || G.phase === "target")) {
    if (canStrike(G.map, unit, occ)) {
      const opts = G.abilityMode === "archer" ? { pierce: true, bonusHit: 15, bonusDmg: 2 } : {};
      G.forecastInfo = {
        attacker: unit, defender: occ, f: forecast(G.map, unit, occ, opts),
        label: G.abilityMode === "archer" ? "PIERCING SHOT FORECAST" : "FORECAST — click to strike",
      };
      return;
    }
  }
  G.forecastInfo = null;
}

async function clickTile(tile) {
  if (G.screen !== "battle" || G.busy || G.frozen) return;
  const unit = active();
  if (!unit || unit.side !== "party") return;
  const occ = unitAt(G.units, tile.x, tile.y);
  if (G.phase === "target") { G.abilityMode = null; await playerAbility(tile); return; }
  if (occ && occ.side === "foe" && canStrike(G.map, unit, occ) && !G.scoutSecondMove) {
    await playerAttack(occ);
    return;
  }
  if (G.phase === "move" && G.reach && G.reach.has(key(tile.x, tile.y))) {
    if (tile.x === unit.x && tile.y === unit.y) {
      G.phase = "action";
      G.attackTiles = attackTilesFrom(G.map, unit, unit);
      logLine(`${unit.name} holds position. Attack, ability, or Wait.`);
      return;
    }
    await playerMoveTo(G.reach.get(key(tile.x, tile.y)));
    return;
  }
  if (occ) { G.focusUnit = occ; sfx.select(); }
}

canvas.addEventListener("pointermove", (ev) => updateHover(tileFromPos(canvasPos(ev))));
canvas.addEventListener("pointerdown", async (ev) => {
  const p = canvasPos(ev);
  if (G.screen === "title") {
    if (inRect(p, START_BTN)) { sfx.beacon(); G.screen = "briefing"; }
    return;
  }
  if (G.screen === "briefing") {
    if (inRect(p, NEXT_BTN)) startMission(G.missionIdx);
    return;
  }
  if (G.screen === "victory" || G.screen === "defeat" || G.screen === "complete") {
    if (!inRect(p, NEXT_BTN)) return;
    if (G.screen === "victory") { G.missionIdx++; G.screen = "briefing"; }
    else if (G.screen === "defeat") { G.screen = "briefing"; }
    else { newCampaign(); G.screen = "title"; }
    return;
  }
  // battle buttons
  for (const b of BUTTONS) {
    if (!inRect(p, b) || G.busy) continue;
    const unit = active();
    if (!unit || unit.side !== "party") return;
    if (b.id === "ability") armAbility();
    if (b.id === "attack") {
      G.phase = "action";
      G.attackTiles = attackTilesFrom(G.map, unit, unit);
      logLine("Attack: click a foe in the red — hover first to read the forecast.");
    }
    if (b.id === "wait") { logLine(`${unit.name} waits, lantern raised.`); await endActivation(unit); }
    return;
  }
  const tile = tileFromPos(p);
  if (tile) await clickTile(tile);
});

window.addEventListener("keydown", async (ev) => {
  const code = ev.code;
  if (code === "KeyM") { setMuted(!isMuted()); G.muted = isMuted(); return; }
  if (G.screen === "title" && (code === "Enter" || code === "Space")) { G.screen = "briefing"; return; }
  if (G.screen === "briefing" && (code === "Enter" || code === "Space")) { startMission(G.missionIdx); return; }
  if ((G.screen === "victory" || G.screen === "defeat" || G.screen === "complete") && (code === "Enter" || code === "Space")) {
    canvas.dispatchEvent(new PointerEvent("pointerdown", { clientX: 0, clientY: 0 }));
    if (G.screen === "victory") { G.missionIdx++; G.screen = "briefing"; }
    else if (G.screen === "defeat") G.screen = "briefing";
    else if (G.screen === "complete") { newCampaign(); G.screen = "title"; }
    return;
  }
  if (G.screen !== "battle") return;
  const dirs = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
  if (dirs[code]) {
    ev.preventDefault();
    const [dx, dy] = dirs[code];
    updateHover({
      x: Math.max(0, Math.min(11, G.cursor.x + dx)),
      y: Math.max(0, Math.min(8, G.cursor.y + dy)),
    });
    return;
  }
  if (G.busy || G.frozen) return;
  const unit = active();
  if (code === "Enter") await clickTile(G.cursor);
  else if (code === "Digit1") armAbility();
  else if (code === "Digit2" && unit && unit.side === "party") {
    G.phase = "action";
    G.attackTiles = attackTilesFrom(G.map, unit, unit);
  } else if (code === "Space") {
    ev.preventDefault();
    if (unit && unit.side === "party") { logLine(`${unit.name} waits.`); await endActivation(unit); }
  } else if (code === "Escape") {
    G.abilityMode = null;
    if (G.phase === "target") G.phase = "action";
    G.forecastInfo = null;
  } else if (code === "Tab") {
    ev.preventDefault();
    const party = alive("party");
    const i = party.findIndex((u) => u.id === (G.focusUnit && G.focusUnit.id));
    G.focusUnit = party[(i + 1) % party.length];
    G.cursor = { x: G.focusUnit.x, y: G.focusUnit.y };
  }
});

// ---------- main loop ----------
let lastT = performance.now();
function frame(t) {
  const dt = Math.min(0.05, (t - lastT) / 1000);
  lastT = t;
  for (const f of G.floaters) { f.y -= 34 * dt; f.life -= dt; }
  G.floaters = G.floaters.filter((f) => f.life > 0);
  for (const p of G.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.life -= dt; }
  G.particles = G.particles.filter((p) => p.life > 0);
  for (const u of G.units) if (u.flash > 0) u.flash--;
  if (G.screen === "title") drawTitle(ctx, G, t);
  else if (G.screen === "briefing") drawBriefing(ctx, G, t);
  else if (G.screen === "battle") drawBattle(ctx, G, t);
  else drawEnd(ctx, G, t);
  requestAnimationFrame(frame);
}

newCampaign();
if (params.get("shot")) applyShotScene(G, params.get("shot"), { startMission, movementRange, attackTilesFrom, forecast, banner, logLine });
requestAnimationFrame(frame);
