// combat.js — damage forecasts, hit rolls, counters and status effects.
// The forecast the player reads is exactly the maths the resolver rolls.
import { terrainAt, terrainCode, manhattan, hasLineOfSight } from "./board.js";

export function effectiveRange(map, unit) {
  const [lo, hi] = unit.range;
  return [lo, hi + (hi > 1 && terrainCode(map, unit.x, unit.y) === "H" ? 1 : 0)];
}

export function canStrike(map, attacker, defender) {
  const [lo, hi] = effectiveRange(map, attacker);
  const d = manhattan(attacker, defender);
  return d >= lo && d <= hi && hasLineOfSight(map, attacker, defender);
}

// opts: {pierce} ignores cover, {bonusHit}, {bonusDmg}, {flat} fixed damage.
export function forecast(map, attacker, defender, opts = {}) {
  const ground = terrainAt(map, defender.x, defender.y);
  const hill = terrainCode(map, attacker.x, attacker.y) === "H" ? 1 : 0;
  const cover = opts.pierce ? 0 : ground.cover;
  const hit = clamp(88 + (attacker.spd - defender.spd) * 2 - cover + (opts.bonusHit || 0), 35, 100);
  const raw = opts.flat ?? (attacker.atk + hill + (opts.bonusDmg || 0));
  const dmg = Math.max(1, raw - defender.def - ground.def - (defender.shield > 0 ? 2 : 0));
  let crit = 8 + Math.max(0, attacker.spd - defender.spd);
  if (attacker.cls === "scout" && terrainCode(map, attacker.x, attacker.y) === "F") crit += 25;
  crit = clamp(crit, 0, 60);
  const counter = defender.hp - dmg > 0 && canStrike(map, defender, attacker)
    ? forecastCounter(map, defender, attacker)
    : null;
  return { hit, dmg, crit, cover, hill, counter, lethal: dmg >= defender.hp };
}

function forecastCounter(map, defender, attacker) {
  const ground = terrainAt(map, attacker.x, attacker.y);
  const hit = clamp(80 + (defender.spd - attacker.spd) * 2 - ground.cover, 30, 95);
  const dmg = Math.max(1, Math.round(defender.atk * 0.7) - attacker.def - ground.def);
  return { hit, dmg };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Resolve one strike. rng() -> [0,1). Returns an event the UI animates and
// logs, including *why* a shot missed (cover is named, per the design).
export function resolveStrike(map, attacker, defender, rng, opts = {}) {
  const f = forecast(map, attacker, defender, opts);
  const roll = Math.floor(rng() * 100);
  if (roll >= f.hit) {
    return {
      kind: "miss", attacker, defender, forecast: f, roll,
      reason: f.cover > 0
        ? `${defender.name} slips behind cover (−${f.cover}% hit) — miss!`
        : `${attacker.name}'s strike goes wide — miss!`,
    };
  }
  const crit = rng() * 100 < f.crit;
  const dmg = crit ? Math.round(f.dmg * 1.6) : f.dmg;
  defender.hp = Math.max(0, defender.hp - dmg);
  return {
    kind: defender.hp <= 0 ? "kill" : "hit", attacker, defender,
    forecast: f, roll, dmg, crit,
    reason: crit
      ? `Critical! ${attacker.name} hits ${defender.name} for ${dmg}.`
      : `${attacker.name} hits ${defender.name} for ${dmg}.`,
  };
}

// Counterattack after a survived strike, at reduced strength.
export function resolveCounter(map, defender, attacker, rng) {
  if (defender.hp <= 0 || !canStrike(map, defender, attacker)) return null;
  const c = forecastCounter(map, defender, attacker);
  if (Math.floor(rng() * 100) >= c.hit) {
    return { kind: "miss", attacker: defender, defender: attacker, reason: `${defender.name} counters — and misses.` };
  }
  attacker.hp = Math.max(0, attacker.hp - c.dmg);
  return {
    kind: attacker.hp <= 0 ? "kill" : "hit", attacker: defender, defender: attacker, dmg: c.dmg,
    reason: `${defender.name} counters ${attacker.name} for ${c.dmg}.`,
  };
}

// Start-of-turn status ticks: burn and poison bite, shields fade.
export function tickStatuses(unit) {
  const events = [];
  if (unit.burn > 0) {
    unit.burn--;
    unit.hp = Math.max(0, unit.hp - 3);
    events.push(`${unit.name} burns for 3.`);
  }
  if (unit.poison > 0) {
    unit.poison--;
    unit.hp = Math.max(0, unit.hp - 3);
    events.push(`${unit.name} suffers venom for 3.`);
  }
  if (unit.shield > 0) unit.shield--;
  return events;
}

export function xpForKill(victim) {
  return victim.cls === "saint" ? 120 : victim.side === "foe" ? 34 : 0;
}
export function xpForHit() { return 12; }
