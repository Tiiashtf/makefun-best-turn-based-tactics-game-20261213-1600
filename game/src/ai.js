// ai.js — the husk mind. Every foe scores each reachable square against each
// keeper it could strike from there: kills first, then expected damage,
// preferring wounded and fragile targets, cover, high ground, and staying
// off ember vents. Ranged foes keep their distance; the Saint hunts beacons'
// defenders. No randomness in the choice — only in the dice it then rolls.
import { movementRange, attackTilesFrom, terrainAt, terrainCode, manhattan, key } from "./board.js";
import { forecast } from "./combat.js";

export function planEnemyTurn(map, units, foe) {
  const keepers = units.filter((u) => u.side === "party" && u.hp > 0);
  if (!keepers.length) return { moveTo: null, target: null };
  const reach = movementRange(map, units, foe, foe.move);
  let best = null;

  for (const node of reach.values()) {
    const ghost = { ...foe, x: node.x, y: node.y };
    const ground = terrainAt(map, node.x, node.y);
    let squareScore = ground.cover * 0.35 + ground.def * 4;
    if (terrainCode(map, node.x, node.y) === "H") squareScore += 5;
    if (ground.hazard) squareScore -= 30;
    const nearest = Math.min(...keepers.map((k) => manhattan(ghost, k)));
    squareScore -= nearest * 1.6; // close the distance when nothing is in reach

    for (const target of keepers) {
      const tiles = attackTilesFrom(map, foe, node);
      if (!tiles.some((t) => t.x === target.x && t.y === target.y)) continue;
      const f = forecast(map, ghost, target);
      let score = squareScore + (f.hit / 100) * f.dmg * 3;
      if (f.lethal) score += 90;                       // finish a keeper
      score += (1 - target.hp / target.maxHp) * 22;    // focus the wounded
      if (target.cls === "tide" || target.cls === "pyre") score += 10; // fragile casters
      if (f.counter) score -= (f.counter.hit / 100) * f.counter.dmg * 1.4;
      if (foe.range[1] > 1 && manhattan(ghost, target) < 2) score -= 14; // keep range
      if (foe.cls === "wraith" && terrainCode(map, node.x, node.y) === "F") score += 8;
      if (!best || score > best.score) best = { score, moveTo: node, target };
    }
    // No strike from here: still consider advancing to a strong square.
    const advance = squareScore - nearest * 2;
    if (!best || (best.target === null && advance > best.score)) {
      if (!best || best.target === null) best = { score: advance, moveTo: node, target: null };
    }
  }
  if (!best) return { moveTo: reach.get(key(foe.x, foe.y)), target: null };
  return best;
}
