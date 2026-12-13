// board.js — grid geometry, terrain lookup, movement ranges and line of sight.
import { GRID_W, GRID_H, TERRAIN } from "./data.js";

export const key = (x, y) => x + "," + y;
export const inGrid = (x, y) => x >= 0 && y >= 0 && x < GRID_W && y < GRID_H;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function terrainAt(map, x, y) {
  return TERRAIN[map[y][x]] || TERRAIN["."];
}
export function terrainCode(map, x, y) {
  return map[y][x];
}

export function unitAt(units, x, y) {
  return units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}

// Dijkstra over terrain costs. Allies may be passed through, foes block;
// nobody may stop on an occupied tile. Returns Map key -> {x,y,cost,path}.
export function movementRange(map, units, unit, budget) {
  const start = { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] };
  const best = new Map([[key(unit.x, unit.y), start]]);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (best.get(key(cur.x, cur.y)).cost < cur.cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inGrid(nx, ny)) continue;
      const step = terrainAt(map, nx, ny).cost;
      if (step >= 99) continue;
      const occ = unitAt(units, nx, ny);
      if (occ && occ.side !== unit.side) continue; // foes block the way
      const cost = cur.cost + step;
      if (cost > budget) continue;
      const k = key(nx, ny);
      if (!best.has(k) || best.get(k).cost > cost) {
        const node = { x: nx, y: ny, cost, path: [...cur.path, { x: nx, y: ny }] };
        best.set(k, node);
        queue.push(node);
      }
    }
  }
  // Strip tiles another unit stands on (you may pass an ally, not share).
  for (const [k, node] of [...best]) {
    const occ = unitAt(units, node.x, node.y);
    if (occ && occ !== unit) best.delete(k);
  }
  return best;
}

// Tiles a unit could strike from a given square, honouring range band,
// hill bonus for ranged classes, and ruins blocking the shot.
export function attackTilesFrom(map, unit, from) {
  const [lo, hi0] = unit.range;
  const hi = hi0 + (hi0 > 1 && terrainCode(map, from.x, from.y) === "H" ? 1 : 0);
  const tiles = [];
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const d = Math.abs(x - from.x) + Math.abs(y - from.y);
      if (d >= lo && d <= hi && hasLineOfSight(map, from, { x, y })) tiles.push({ x, y });
    }
  }
  return tiles;
}

// Bresenham between tile centres; a ruin strictly between blocks the shot.
export function hasLineOfSight(map, a, b) {
  let x = a.x, y = a.y;
  const dx = Math.abs(b.x - x), dy = Math.abs(b.y - y);
  const sx = x < b.x ? 1 : -1, sy = y < b.y ? 1 : -1;
  let err = dx - dy, guard = 0;
  while (!(x === b.x && y === b.y) && guard++ < 40) {
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if (x === b.x && y === b.y) break;
    if (inGrid(x, y) && terrainCode(map, x, y) === "R") return false;
  }
  return true;
}

// Deterministic per-tile speckle so the painted board never shimmers.
export function tileRand(x, y, salt = 0) {
  let n = (x * 374761393 + y * 668265263 + salt * 974634211) | 0;
  n = (n ^ (n >> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >> 16)) >>> 0) / 4294967296;
}
