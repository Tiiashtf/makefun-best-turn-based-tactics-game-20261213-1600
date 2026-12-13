// render.js — all canvas painting: terrain, unit silhouettes, range overlays
// that never hide the board, the initiative queue, forecast card and screens.
import { GRID_W, GRID_H, CLASSES, MISSIONS, TERRAIN } from "./data.js";
import { terrainCode, tileRand, key } from "./board.js";

export const TILE = 64, BX = 24, BY = 96, PW = 1280, PH = 720;
export const tilePx = (x) => BX + x * TILE;
export const tilePy = (y) => BY + y * TILE;

// Clickable panel buttons; main.js hit-tests these same rectangles.
export const BUTTONS = [
  { id: "ability", label: "1 · Ability", x: 832, y: 636, w: 128, h: 40 },
  { id: "attack", label: "2 · Attack", x: 968, y: 636, w: 128, h: 40 },
  { id: "wait", label: "Space · Wait", x: 1104, y: 636, w: 140, h: 40 },
];
export const START_BTN = { x: 490, y: 560, w: 300, h: 56 };
export const NEXT_BTN = { x: 490, y: 590, w: 300, h: 54 };

const INK = "#efe3c2", DIM = "#b9ab8a", PANEL = "#1d2233", EDGE = "#4a3f2a";
const PARTY = "#ffd166", FOE = "#ff6b5e";

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function panel(ctx, x, y, w, h, fill = PANEL) {
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = EDGE; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, str, x, y, size = 16, color = INK, align = "left", weight = "") {
  ctx.font = `${weight} ${size}px Georgia, serif`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = "alphabetic";
  ctx.fillText(str, x, y);
}
export function wrapText(ctx, str, x, y, maxW, size = 15, color = INK, lh = 20) {
  ctx.font = `${size}px Georgia, serif`;
  const words = str.split(" ");
  let line = "", yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) {
      text(ctx, line.trim(), x, yy, size, color); line = ""; yy += lh;
    }
    line += w + " ";
  }
  if (line.trim()) text(ctx, line.trim(), x, yy, size, color);
  return yy + lh;
}

// ---------- terrain ----------
const GROUND = { ".": "#8a7a52", F: "#4d6b3c", H: "#9a7b4f", W: "#2e5f7a", B: "#7d7466", R: "#6e675c", M: "#5f7350", L: "#5a3a30", "*": "#8a7a52" };

function drawTile(ctx, G, x, y, t) {
  const px = tilePx(x), py = tilePy(y), code = terrainCode(G.map, x, y);
  const shade = tileRand(x, y) * 0.14 - 0.07 + ((x + y) % 2 ? 0.045 : -0.02);
  ctx.fillStyle = shadeColor(GROUND[code], shade);
  ctx.fillRect(px, py, TILE, TILE);
  // speckles
  ctx.fillStyle = "rgba(0,0,0,.13)";
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(px + 6 + tileRand(x, y, i + 1) * 50, py + 6 + tileRand(x, y, i + 9) * 50, 3, 2);
  }
  if (code === "." || code === "*") drawTufts(ctx, px, py, x, y);
  if (code === "F") drawPines(ctx, px, py, x, y);
  if (code === "H") drawHill(ctx, px, py);
  if (code === "W") drawWater(ctx, px, py, x, y, t);
  if (code === "B") drawCauseway(ctx, px, py);
  if (code === "R") drawRuin(ctx, px, py, x, y);
  if (code === "M") drawMarsh(ctx, px, py, x, y);
  if (code === "L") drawVent(ctx, px, py, x, y, t);
  if (code === "*") drawBeacon(ctx, px, py, G.beaconsLit.has(key(x, y)), t);
  ctx.strokeStyle = "rgba(20,16,8,.35)";
  ctx.lineWidth = 1;
  ctx.strokeRect(px + .5, py + .5, TILE - 1, TILE - 1);
}

function shadeColor(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * (1 + amt))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
function drawTufts(ctx, px, py, x, y) {
  ctx.strokeStyle = "rgba(90,110,60,.65)"; ctx.lineWidth = 1.8;
  for (let i = 0; i < 3; i++) {
    const cx = px + 10 + tileRand(x, y, i + 20) * 44, cy = py + 16 + tileRand(x, y, i + 30) * 38;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx - 3, cy - 8);
    ctx.moveTo(cx + 3, cy); ctx.lineTo(cx + 5, cy - 9); ctx.stroke();
  }
}
function drawPines(ctx, px, py, x, y) {
  for (let i = 0; i < 3; i++) {
    const cx = px + 16 + i * 17 + tileRand(x, y, i) * 6, base = py + 52 - (i % 2) * 8, h = 34 + tileRand(x, y, i + 4) * 12;
    ctx.fillStyle = "#3d2c1c"; ctx.fillRect(cx - 2, base - 6, 4, 8);
    ctx.fillStyle = i % 2 ? "#2f5228" : "#38602f";
    for (let s = 0; s < 3; s++) {
      const w = 15 - s * 4, yy = base - 6 - s * (h / 3.4);
      ctx.beginPath(); ctx.moveTo(cx - w, yy); ctx.lineTo(cx + w, yy); ctx.lineTo(cx, yy - h / 2.6); ctx.closePath(); ctx.fill();
    }
  }
}
function drawHill(ctx, px, py) {
  ctx.fillStyle = "#b08d58";
  ctx.beginPath(); ctx.moveTo(px + 4, py + 54); ctx.lineTo(px + 32, py + 14); ctx.lineTo(px + 60, py + 54); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#c7a468";
  ctx.beginPath(); ctx.moveTo(px + 32, py + 14); ctx.lineTo(px + 60, py + 54); ctx.lineTo(px + 32, py + 54); ctx.closePath(); ctx.fill();
  text(ctx, "▲", px + 32, py + 34, 13, "rgba(60,40,16,.65)", "center");
}
function drawWater(ctx, px, py, x, y, t) {
  ctx.strokeStyle = "rgba(190,230,245,.55)"; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const yy = py + 14 + i * 18, off = Math.sin(t / 700 + x + i * 2) * 4;
    ctx.beginPath();
    ctx.moveTo(px + 8 + off, yy);
    ctx.quadraticCurveTo(px + 22 + off, yy - 5, px + 36 + off, yy);
    ctx.quadraticCurveTo(px + 46 + off, yy + 4, px + 56 + off, yy);
    ctx.stroke();
  }
}
function drawCauseway(ctx, px, py) {
  ctx.fillStyle = "#8d8272"; ctx.fillRect(px, py + 6, TILE, TILE - 12);
  ctx.strokeStyle = "rgba(40,32,20,.5)";
  for (let i = 0; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(px + i * 21, py + 6); ctx.lineTo(px + i * 21, py + TILE - 6); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(px, py + 32); ctx.lineTo(px + TILE, py + 32); ctx.stroke();
}
function drawRuin(ctx, px, py, x, y) {
  ctx.fillStyle = "#575046";
  ctx.fillRect(px + 8, py + 18, 20, 38); ctx.fillRect(px + 36, py + 8, 18, 48);
  ctx.fillStyle = "#6e675c";
  ctx.fillRect(px + 8, py + 18, 20, 6); ctx.fillRect(px + 36, py + 8, 18, 6);
  ctx.fillStyle = "rgba(0,0,0,.3)";
  ctx.fillRect(px + 14, py + 30, 4, 12); ctx.fillRect(px + 43, py + 24, 4, 16);
  if (tileRand(x, y) > .5) { ctx.fillStyle = "#4d6b3c"; ctx.fillRect(px + 30, py + 50, 22, 6); }
}
function drawMarsh(ctx, px, py, x, y) {
  ctx.fillStyle = "rgba(46,95,122,.5)";
  ctx.beginPath(); ctx.ellipse(px + 32, py + 40, 24, 11, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "#7d9b5e"; ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const cx = px + 10 + tileRand(x, y, i) * 44;
    ctx.beginPath(); ctx.moveTo(cx, py + 52); ctx.quadraticCurveTo(cx + 3, py + 34, cx + 7, py + 26); ctx.stroke();
  }
}
function drawVent(ctx, px, py, x, y, t) {
  const glow = .65 + Math.sin(t / 300 + x * 2 + y) * .2;
  const g = ctx.createRadialGradient(px + 32, py + 34, 2, px + 32, py + 34, 30);
  g.addColorStop(0, `rgba(255,190,80,${glow})`); g.addColorStop(.5, "rgba(230,90,30,.75)"); g.addColorStop(1, "rgba(90,40,20,0)");
  ctx.fillStyle = g; ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = "#2c1a12"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(px + 12, py + 46); ctx.lineTo(px + 30, py + 30); ctx.lineTo(px + 44, py + 40); ctx.lineTo(px + 54, py + 24); ctx.stroke();
}
function drawBeacon(ctx, px, py, lit, t) {
  if (lit) {
    const g = ctx.createRadialGradient(px + 32, py + 26, 2, px + 32, py + 26, 52);
    g.addColorStop(0, "rgba(255,220,130,.85)"); g.addColorStop(1, "rgba(255,220,130,0)");
    ctx.fillStyle = g; ctx.fillRect(px - 20, py - 20, TILE + 40, TILE + 40);
  }
  ctx.fillStyle = "#4c4438"; ctx.fillRect(px + 24, py + 34, 16, 24);
  ctx.fillStyle = "#33291c"; ctx.fillRect(px + 20, py + 30, 24, 6);
  ctx.fillStyle = lit ? "#ffe9a8" : "#8d8272";
  ctx.beginPath(); ctx.arc(px + 32, py + 22, 9 + (lit ? Math.sin(t / 240) * 1.2 : 0), 0, 7); ctx.fill();
  ctx.strokeStyle = "#33291c"; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, "✦", px + 32, py + 28, 13, lit ? "#8a5a10" : "#575046", "center", "bold");
}

// ---------- units: one silhouette per class ----------
const LOOK = {
  blade: { cloak: "#2e6f8e", trim: "#ffd166" }, archer: { cloak: "#4d7a3a", trim: "#e8ddc4" },
  tide: { cloak: "#3a6ea8", trim: "#bfe8f5" }, pyre: { cloak: "#a83a2e", trim: "#ffb35e" },
  scout: { cloak: "#6b5a8e", trim: "#d8c8ff" }, husk: { cloak: "#4a4038", trim: "#ff8a5e" },
  spitter: { cloak: "#4a6b4a", trim: "#b8e05e" }, brute: { cloak: "#7a4a30", trim: "#ff9a5e" },
  wraith: { cloak: "#3a3f55", trim: "#cfd8ff" }, saint: { cloak: "#2b2118", trim: "#ffcf7a" },
};

export function drawUnit(ctx, u, t, active) {
  const cx = u.px + TILE / 2, base = u.py + TILE - 8;
  const big = u.cls === "saint" || u.cls === "brute";
  const s = big ? 1.25 : 1;
  const bob = active ? Math.sin(t / 220) * 2.5 : Math.sin(t / 600 + u.x) * .8;
  const top = base - 44 * s + bob;
  // shadow + team ring
  ctx.fillStyle = "rgba(0,0,0,.35)";
  ctx.beginPath(); ctx.ellipse(cx, base + 2, 17 * s, 6, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = u.side === "party" ? PARTY : FOE;
  ctx.lineWidth = active ? 3.5 : 2;
  ctx.beginPath(); ctx.ellipse(cx, base + 2, 19 * s, 7.5, 0, 0, 7); ctx.stroke();
  if (u.acted && u.side === "party") ctx.globalAlpha = .55;
  const look = LOOK[u.cls];
  // cloak body
  ctx.fillStyle = u.flash > 0 ? "#ffffff" : look.cloak;
  ctx.beginPath();
  ctx.moveTo(cx - 13 * s, base);
  ctx.quadraticCurveTo(cx - 12 * s, top + 16 * s, cx, top + 8 * s);
  ctx.quadraticCurveTo(cx + 12 * s, top + 16 * s, cx + 13 * s, base);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,.45)"; ctx.lineWidth = 1.5; ctx.stroke();
  // belt / trim
  ctx.fillStyle = look.trim;
  ctx.fillRect(cx - 10 * s, base - 15 * s, 20 * s, 3.5);
  // head / hood
  ctx.fillStyle = u.side === "party" ? "#e8c39a" : "#cbb9a0";
  ctx.beginPath(); ctx.arc(cx, top + 8 * s, 8 * s, 0, 7); ctx.fill();
  ctx.strokeStyle = look.cloak; ctx.lineWidth = 4 * s;
  ctx.beginPath(); ctx.arc(cx, top + 7 * s, 9 * s, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  drawWeapon(ctx, u, cx, base, top, s, look);
  ctx.globalAlpha = 1;
  // HP bar + status pips
  const w = 42, hx = cx - w / 2, hy = u.py + 3;
  ctx.fillStyle = "rgba(10,10,14,.75)"; ctx.fillRect(hx - 1, hy - 1, w + 2, 8);
  ctx.fillStyle = u.hp / u.maxHp > .35 ? "#7ec850" : "#e84a3a";
  ctx.fillRect(hx, hy, w * Math.max(0, u.hp / u.maxHp), 6);
  let pip = "";
  if (u.burn > 0) pip += "🔥";
  if (u.poison > 0) pip += "☠";
  if (u.shield > 0) pip += "🛡";
  if (pip) text(ctx, pip, cx, hy + 22, 11, INK, "center");
}

function drawWeapon(ctx, u, cx, base, top, s, look) {
  ctx.lineCap = "round";
  const hand = { x: cx + 13 * s, y: base - 20 * s };
  if (u.cls === "blade" || u.cls === "husk" || u.cls === "saint") {
    ctx.strokeStyle = u.cls === "blade" ? "#ffe9a8" : "#b8b0a0"; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(hand.x, hand.y); ctx.lineTo(hand.x + 12 * s, hand.y - 24 * s); ctx.stroke();
    if (u.cls === "saint") { // halo of dead lanterns
      ctx.strokeStyle = "rgba(255,207,122,.8)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(cx, top - 6, 15, 5, 0, 0, 7); ctx.stroke();
    }
  } else if (u.cls === "archer" || u.cls === "spitter") {
    ctx.strokeStyle = "#6b4a2a"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx + 14 * s, base - 24 * s, 15 * s, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = "rgba(240,240,220,.8)"; ctx.lineWidth = 1.2;
    const a = { x: cx + 14 * s + Math.cos(-1.25) * 15 * s, y: base - 24 * s + Math.sin(-1.25) * 15 * s };
    const b = { x: cx + 14 * s + Math.cos(1.25) * 15 * s, y: base - 24 * s + Math.sin(1.25) * 15 * s };
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  } else if (u.cls === "tide" || u.cls === "pyre") {
    ctx.strokeStyle = "#5a4230"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hand.x, base); ctx.lineTo(hand.x + 3, top + 2); ctx.stroke();
    ctx.fillStyle = u.cls === "tide" ? "#8fd8f5" : "#ffb35e";
    ctx.beginPath(); ctx.arc(hand.x + 3, top, 5.5, 0, 7); ctx.fill();
  } else if (u.cls === "scout" || u.cls === "wraith") {
    ctx.strokeStyle = "#d8dce8"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(hand.x, hand.y); ctx.lineTo(hand.x + 10 * s, hand.y - 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 13 * s, hand.y); ctx.lineTo(cx - 21 * s, hand.y - 8); ctx.stroke();
  } else if (u.cls === "brute") {
    ctx.fillStyle = "#5a4230";
    ctx.fillRect(hand.x - 3, hand.y - 26 * s, 9, 30 * s);
    ctx.fillStyle = look.trim; ctx.fillRect(hand.x - 5, hand.y - 30 * s, 13, 8);
  }
  if (u.cls === "blade") { // lantern shield
    ctx.fillStyle = "#8a6a30";
    rr(ctx, cx - 22 * s, base - 30 * s, 13, 20, 4); ctx.fill();
    ctx.fillStyle = "#ffe9a8"; ctx.beginPath(); ctx.arc(cx - 15.5 * s, base - 20 * s, 4, 0, 7); ctx.fill();
  }
}

// ---------- battle screen ----------
export function drawBattle(ctx, G, t) {
  ctx.fillStyle = "#141926"; ctx.fillRect(0, 0, PW, PH);
  const mission = MISSIONS[G.missionIdx];
  // top bar: title, mission, round, initiative queue
  text(ctx, "SALT & CINDER", 24, 34, 24, PARTY, "left", "bold");
  text(ctx, mission.name, 24, 60, 16, INK);
  text(ctx, `Round ${G.round}`, 330, 34, 20, INK, "left", "bold");
  text(ctx, G.phase === "enemy" ? "Enemy turn" : "Your move", 330, 60, 15, G.phase === "enemy" ? FOE : "#9fe8a8");
  drawQueue(ctx, G);
  // board frame
  ctx.fillStyle = "#0d1018"; ctx.fillRect(BX - 6, BY - 6, GRID_W * TILE + 12, GRID_H * TILE + 12);
  for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) drawTile(ctx, G, x, y, t);
  drawOverlays(ctx, G, t);
  const sorted = [...G.units].filter((u) => u.hp > 0).sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(ctx, u, t, u.id === G.activeId);
  drawFx(ctx, G);
  drawSidePanel(ctx, G, mission);
  if (G.banner && G.banner.until > t) drawBanner(ctx, G.banner.text, G.banner.color);
}

function drawQueue(ctx, G) {
  text(ctx, "Turn order →", 520, 30, 13, DIM);
  const order = G.queue.map((id) => G.units.find((u) => u.id === id)).filter((u) => u && u.hp > 0);
  order.slice(0, 12).forEach((u, i) => {
    const cx = 540 + i * 58, cy = 58;
    const active = u.id === G.activeId;
    ctx.beginPath(); ctx.arc(cx, cy, active ? 21 : 17, 0, 7);
    ctx.fillStyle = u.side === "party" ? "#3a4a6b" : "#5b3230"; ctx.fill();
    ctx.strokeStyle = active ? "#ffffff" : u.side === "party" ? PARTY : FOE;
    ctx.lineWidth = active ? 3 : 2; ctx.stroke();
    text(ctx, u.name.slice(0, 2).toUpperCase(), cx, cy + 5, 13, INK, "center", "bold");
    text(ctx, u.name, cx, cy + 32, 10.5, active ? "#fff" : DIM, "center");
  });
}

function drawOverlays(ctx, G, t) {
  const active = G.units.find((u) => u.id === G.activeId);
  if (G.phase === "move" && G.reach) {
    for (const node of G.reach.values()) {
      ctx.fillStyle = "rgba(90,170,255,.34)";
      ctx.fillRect(tilePx(node.x) + 2, tilePy(node.y) + 2, TILE - 4, TILE - 4);
    }
  }
  if (G.phase === "move" && G.attackTiles) {
    for (const tile of G.attackTiles) {
      ctx.strokeStyle = "rgba(255,110,85,.55)"; ctx.lineWidth = 2;
      ctx.strokeRect(tilePx(tile.x) + 4.5, tilePy(tile.y) + 4.5, TILE - 9, TILE - 9);
    }
  }
  if ((G.phase === "action" || G.phase === "target") && G.attackTiles) {
    for (const tile of G.attackTiles) {
      ctx.fillStyle = "rgba(255,80,60,.30)";
      ctx.fillRect(tilePx(tile.x) + 2, tilePy(tile.y) + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = "rgba(255,120,90,.75)"; ctx.lineWidth = 1.5;
      ctx.strokeRect(tilePx(tile.x) + 3.5, tilePy(tile.y) + 3.5, TILE - 7, TILE - 7);
    }
  }
  // hovered path preview
  if (G.hoverPath && G.hoverPath.length > 1) {
    ctx.fillStyle = "#ffffff";
    for (const p of G.hoverPath.slice(1)) {
      ctx.beginPath(); ctx.arc(tilePx(p.x) + 32, tilePy(p.y) + 32, 5, 0, 7); ctx.fill();
    }
  }
  // cursor
  if (G.cursor) {
    const pulse = 2 + Math.sin(t / 180) * 1;
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = pulse;
    ctx.strokeRect(tilePx(G.cursor.x) + 2, tilePy(G.cursor.y) + 2, TILE - 4, TILE - 4);
  }
  if (active && active.hp > 0) {
    ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(active.px + 32, active.py - 8);
    ctx.lineTo(active.px + 24, active.py - 20); ctx.lineTo(active.px + 40, active.py - 20);
    ctx.closePath(); ctx.fillStyle = "#fff"; ctx.fill();
  }
}

function drawFx(ctx, G) {
  for (const p of G.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of G.floaters) {
    ctx.globalAlpha = Math.min(1, f.life);
    text(ctx, f.text, f.x, f.y, f.size || 22, f.color, "center", "bold");
  }
  ctx.globalAlpha = 1;
}

function drawBanner(ctx, str, color) {
  ctx.fillStyle = "rgba(10,12,20,.72)"; ctx.fillRect(0, 300, PW, 92);
  text(ctx, str, PW / 2, 358, 42, color || INK, "center", "bold");
}

function unitCard(ctx, u, x, y, w) {
  const cls = CLASSES[u.cls];
  text(ctx, `${u.name} · ${cls.title}`, x, y + 22, 19, u.side === "party" ? PARTY : FOE, "left", "bold");
  text(ctx, `Lv ${u.level}   HP ${u.hp}/${u.maxHp}`, x, y + 46, 15, INK);
  // hp bar
  ctx.fillStyle = "#0d1018"; ctx.fillRect(x + 150, y + 34, w - 160, 12);
  ctx.fillStyle = u.hp / u.maxHp > .35 ? "#7ec850" : "#e84a3a";
  ctx.fillRect(x + 150, y + 34, (w - 160) * Math.max(0, u.hp / u.maxHp), 12);
  text(ctx, `ATK ${u.atk}  DEF ${u.def}  SPD ${u.spd}  Move ${u.move}  Range ${u.range[0]}–${u.range[1]}`, x, y + 68, 14.5, DIM);
  if (u.side === "party") {
    text(ctx, `★ ${cls.ability}: ${cls.abilityNote}`, x, y + 90, 13.5, "#9fe8a8");
    // xp bar
    ctx.fillStyle = "#0d1018"; ctx.fillRect(x, y + 98, w - 10, 6);
    ctx.fillStyle = "#ffd166"; ctx.fillRect(x, y + 98, (w - 10) * Math.min(1, u.xp / 100), 6);
  }
}

function drawSidePanel(ctx, G, mission) {
  const x = 816, w = 440;
  panel(ctx, x, BY - 6, w, 588);
  text(ctx, "OBJECTIVE", x + 16, BY + 22, 13, DIM, "left", "bold");
  let yy = wrapText(ctx, mission.goal, x + 16, BY + 44, w - 32, 16, INK, 21);
  if (mission.objective === "beacons") {
    text(ctx, `Beacons lit: ${G.beaconsLit.size} / 2`, x + 16, yy + 4, 15, PARTY, "left", "bold");
    yy += 24;
  }
  const foesLeft = G.units.filter((u) => u.side === "foe" && u.hp > 0).length;
  text(ctx, `Foes standing: ${foesLeft}`, x + 16, yy + 4, 14, DIM);
  yy += 18;
  ctx.strokeStyle = EDGE; ctx.beginPath(); ctx.moveTo(x + 16, yy); ctx.lineTo(x + w - 16, yy); ctx.stroke();

  const focus = G.focusUnit || G.units.find((u) => u.id === G.activeId);
  if (focus) unitCard(ctx, focus, x + 16, yy + 6, w - 32);
  yy += 122;

  // forecast card — the heart of the tactics read
  if (G.forecastInfo) {
    const { attacker, defender, f, label } = G.forecastInfo;
    panel(ctx, x + 16, yy, w - 32, 118, "#262038");
    text(ctx, label || "FORECAST", x + 30, yy + 24, 13, DIM, "left", "bold");
    text(ctx, `${attacker.name} → ${defender.name}`, x + 30, yy + 48, 18, INK, "left", "bold");
    text(ctx, `Hit ${f.hit}%   Damage ${f.dmg}${f.lethal ? "  ☠ LETHAL" : ""}   Crit ${f.crit}%`, x + 30, yy + 74, 16, f.lethal ? "#ff9a8a" : "#9fe8a8");
    const bits = [];
    if (f.cover) bits.push(`cover −${f.cover}% hit`);
    if (f.hill) bits.push("high ground +1");
    if (f.counter) bits.push(`counter ${f.counter.dmg} dmg @ ${f.counter.hit}%`);
    else bits.push("no counter");
    text(ctx, bits.join(" · "), x + 30, yy + 98, 14, DIM);
    yy += 128;
  } else if (G.hoverTile) {
    const code = G.map[G.hoverTile.y][G.hoverTile.x];
    const terr = TERRAIN[code];
    text(ctx, `${terr.name}`, x + 16, yy + 20, 16, INK, "left", "bold");
    yy = wrapText(ctx, terr.note, x + 16, yy + 42, w - 32, 14, DIM, 18) + 4;
  } else {
    yy += 30;
  }

  // combat log
  text(ctx, "BATTLE LOG", x + 16, 452, 13, DIM, "left", "bold");
  G.log.slice(-7).forEach((line, i) => {
    text(ctx, "· " + line, x + 16, 476 + i * 21, 14, i === Math.min(6, G.log.length - 1) ? INK : DIM);
  });

  // buttons
  for (const b of BUTTONS) {
    const enabled = G.phase !== "enemy" && G.phase !== "anim";
    panel(ctx, b.x, b.y, b.w, b.h, enabled ? "#2b3350" : "#22263a");
    text(ctx, b.label, b.x + b.w / 2, b.y + 26, 15, enabled ? INK : DIM, "center", "bold");
  }
  text(ctx, G.muted ? "M · sound off" : "M · sound on", x + 16, 700, 13, DIM);
}

// ---------- title / briefing / end screens ----------
export function drawTitle(ctx, G, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, PH);
  sky.addColorStop(0, "#141a30"); sky.addColorStop(.55, "#2b3350"); sky.addColorStop(.78, "#6b4a3a"); sky.addColorStop(1, "#1d2f42");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, PW, PH);
  // moon + stars
  ctx.fillStyle = "#f5ecd2"; ctx.beginPath(); ctx.arc(1080, 110, 44, 0, 7); ctx.fill();
  ctx.fillStyle = "rgba(245,236,210,.18)"; ctx.beginPath(); ctx.arc(1080, 110, 70, 0, 7); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.8)";
  for (let i = 0; i < 70; i++) ctx.fillRect(tileRand(i, 3) * PW, tileRand(i, 7) * 300, 2, 2);
  // sea + causeway + beacons
  ctx.fillStyle = "#23455e"; ctx.fillRect(0, 500, PW, 220);
  ctx.strokeStyle = "rgba(190,230,245,.35)"; ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const yy = 530 + i * 24, off = Math.sin(t / 800 + i) * 14;
    ctx.beginPath(); ctx.moveTo(60 + off, yy); ctx.lineTo(340 + off, yy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(900 - off, yy + 8); ctx.lineTo(1210 - off, yy + 8); ctx.stroke();
  }
  ctx.fillStyle = "#171b28";
  ctx.beginPath(); ctx.moveTo(0, 520); ctx.lineTo(430, 470); ctx.lineTo(850, 470); ctx.lineTo(PW, 540); ctx.lineTo(PW, PH); ctx.lineTo(0, PH); ctx.closePath(); ctx.fill();
  for (const bx of [300, 640, 980]) {
    const lit = bx === 640;
    ctx.fillStyle = "#0d1018"; ctx.fillRect(bx - 14, 380, 28, 96);
    if (lit) {
      const g = ctx.createRadialGradient(bx, 362, 2, bx, 362, 90);
      g.addColorStop(0, "rgba(255,220,130,.9)"); g.addColorStop(1, "rgba(255,220,130,0)");
      ctx.fillStyle = g; ctx.fillRect(bx - 90, 272, 180, 180);
    }
    ctx.fillStyle = lit ? "#ffe9a8" : "#4c4438";
    ctx.beginPath(); ctx.arc(bx, 362, 15, 0, 7); ctx.fill();
  }
  text(ctx, "SALT & CINDER", PW / 2, 150, 76, "#ffe9a8", "center", "bold");
  text(ctx, "— THE LANTERN WAR —", PW / 2, 196, 26, INK, "center");
  text(ctx, "A turn-based tactics campaign in three missions. Five lantern-keepers, one drowned coast,", PW / 2, 244, 18, DIM, "center");
  text(ctx, "and a saint who collects extinguished lights. Positioning, cover and combos decide every fight.", PW / 2, 270, 18, DIM, "center");
  // campaign progress
  MISSIONS.forEach((m, i) => {
    const x = 250 + i * 270;
    panel(ctx, x, 310, 240, 104, i < G.unlocked ? "#232a44" : "#1a1e2e");
    text(ctx, m.name, x + 120, 342, 16.5, i < G.unlocked ? PARTY : DIM, "center", "bold");
    wrapText(ctx, m.goal, x + 16, 368, 208, 13.5, i < G.unlocked ? INK : DIM, 18);
    text(ctx, i < G.cleared ? "✦ relit" : i === G.missionIdx ? "▶ next" : "· dark ·", x + 120, 402, 14, i < G.cleared ? "#9fe8a8" : DIM, "center");
  });
  text(ctx, "Click a unit → blue squares are its move, red its reach. Hover a foe to read the forecast before you commit.", PW / 2, 458, 16, INK, "center");
  text(ctx, "Forest and marsh give cover · hills extend bows · ember vents burn · the queue at top is the turn order.", PW / 2, 484, 16, DIM, "center");
  panel(ctx, START_BTN.x, START_BTN.y, START_BTN.w, START_BTN.h, "#8a5a10");
  text(ctx, G.cleared > 0 ? "▶  Continue the campaign" : "▶  Begin Mission I", PW / 2, START_BTN.y + 37, 22, "#fff8e6", "center", "bold");
  text(ctx, "Keyboard + mouse · Enter/Space also work · sound on first click (M mutes)", PW / 2, 656, 14, DIM, "center");
}

export function drawBriefing(ctx, G, t) {
  ctx.fillStyle = "#141926"; ctx.fillRect(0, 0, PW, PH);
  const m = MISSIONS[G.missionIdx];
  text(ctx, m.name, 64, 92, 44, PARTY, "left", "bold");
  wrapText(ctx, m.brief, 64, 132, 640, 20, INK, 28);
  panel(ctx, 64, 196, 640, 84, "#262038");
  text(ctx, "OBJECTIVE", 84, 226, 13, DIM, "left", "bold");
  wrapText(ctx, m.goal, 84, 254, 600, 19, "#ffe9a8", 25);
  // mini map preview
  const mx = 790, my = 64, cell = 32;
  text(ctx, "THE GROUND", mx, my - 14, 13, DIM, "left", "bold");
  for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
    ctx.fillStyle = GROUND[m.map[y][x]];
    ctx.fillRect(mx + x * cell, my + y * cell, cell - 2, cell - 2);
  }
  for (const [, x, y] of m.party) { ctx.fillStyle = PARTY; ctx.beginPath(); ctx.arc(mx + x * cell + 16, my + y * cell + 16, 8, 0, 7); ctx.fill(); }
  for (const [, x, y] of m.foes) { ctx.fillStyle = FOE; ctx.beginPath(); ctx.arc(mx + x * cell + 16, my + y * cell + 16, 8, 0, 7); ctx.fill(); }
  text(ctx, "● keepers    ● husks", mx, my + GRID_H * cell + 26, 14, DIM);
  // party cards (persistent levels)
  G.party.forEach((p, i) => {
    const x = 64 + i * 236, y = 330;
    panel(ctx, x, y, 220, 168);
    const ghost = { ...p, x: 0, y: 0, px: x + 78, py: y + 12, acted: false, flash: 0 };
    drawUnit(ctx, ghost, t, false);
    text(ctx, `${p.name}`, x + 110, y + 104, 19, PARTY, "center", "bold");
    text(ctx, `${CLASSES[p.cls].title} · Lv ${p.level}`, x + 110, y + 128, 14, INK, "center");
    text(ctx, `HP ${p.hp}/${p.maxHp} · ATK ${p.atk} · ${CLASSES[p.cls].ability}`, x + 110, y + 150, 13, DIM, "center");
  });
  text(ctx, "Keepers heal half their wounds between missions. Levels and XP carry through the campaign.", PW / 2, 548, 16, DIM, "center");
  panel(ctx, NEXT_BTN.x, NEXT_BTN.y, NEXT_BTN.w, NEXT_BTN.h, "#8a5a10");
  text(ctx, "▶  To battle", PW / 2, NEXT_BTN.y + 36, 22, "#fff8e6", "center", "bold");
}

export function drawEnd(ctx, G, t) {
  const won = G.screen === "victory" || G.screen === "complete";
  const sky = ctx.createLinearGradient(0, 0, 0, PH);
  if (won) { sky.addColorStop(0, "#2b3350"); sky.addColorStop(.6, "#8a5a3a"); sky.addColorStop(1, "#e8a85e"); }
  else { sky.addColorStop(0, "#10131c"); sky.addColorStop(1, "#2b1d1d"); }
  ctx.fillStyle = sky; ctx.fillRect(0, 0, PW, PH);
  if (won) { ctx.fillStyle = "#ffe9a8"; ctx.beginPath(); ctx.arc(PW / 2, 470, 90, 0, 7); ctx.fill(); }
  ctx.fillStyle = "rgba(13,16,24,.88)"; ctx.fillRect(0, 500, PW, 220);
  for (const bx of [240, 640, 1040]) {
    ctx.fillStyle = "#0d1018"; ctx.fillRect(bx - 12, 420, 24, 90);
    ctx.fillStyle = won ? "#ffe9a8" : "#4c4438";
    ctx.beginPath(); ctx.arc(bx, 404, 13, 0, 7); ctx.fill();
  }
  const title = G.screen === "complete" ? "✦ THE COAST IS LIT ✦"
    : G.screen === "victory" ? "✦ MISSION COMPLETE ✦" : "THE LIGHT GOES OUT";
  text(ctx, title, PW / 2, 130, 52, won ? "#ffe9a8" : FOE, "center", "bold");
  const sub = G.screen === "complete"
    ? "The Saint is ash, the beacons burn, and the harbour bells answer. Campaign complete — thank you for playing."
    : G.screen === "victory" ? MISSIONS[G.missionIdx].name + " is won. The keepers catch their breath."
    : "The husks close over the last lantern. Regroup and try the mission again — cover and counters matter.";
  wrapText(ctx, sub, PW / 2 - 420, 176, 840, 19, INK, 27);
  // spoils: xp + level-ups
  if (G.spoils && G.spoils.length) {
    panel(ctx, 390, 250, 500, 44 + G.spoils.length * 30, "rgba(20,24,38,.92)");
    text(ctx, "SPOILS OF THE FIGHT", PW / 2, 282, 13, DIM, "center", "bold");
    G.spoils.forEach((s, i) => text(ctx, s, PW / 2, 312 + i * 30, 17, s.includes("LEVEL") ? "#9fe8a8" : INK, "center"));
  }
  text(ctx, `Rounds fought: ${G.round}   ·   Keepers standing: ${G.units.filter((u) => u.side === "party" && u.hp > 0).length}/5   ·   Foes felled: ${G.kills}`, PW / 2, 556, 16, DIM, "center");
  panel(ctx, NEXT_BTN.x, NEXT_BTN.y, NEXT_BTN.w, NEXT_BTN.h, "#8a5a10");
  const label = G.screen === "complete" ? "▶  Play again" : G.screen === "victory" ? "▶  Next mission" : "▶  Retry mission";
  text(ctx, label, PW / 2, NEXT_BTN.y + 36, 22, "#fff8e6", "center", "bold");
}
