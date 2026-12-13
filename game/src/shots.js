// shots.js — deterministic screenshot scenes (?shot=cover|enemy|briefing|victory).
// Each scene is a real mid-game state rendered by the game's own code: units
// placed, HP spent, queue set, forecast open — then frozen for the camera.
import { tilePx, tilePy } from "./render.js";
import { key } from "./board.js";

function place(G, name, x, y, hp) {
  const u = G.units.find((v) => v.name === name);
  if (!u) return null;
  u.x = x; u.y = y; u.px = tilePx(x); u.py = tilePy(y);
  if (hp !== undefined) u.hp = hp;
  return u;
}
function floater(G, x, y, text, color, size = 24) {
  G.floaters.push({ x: tilePx(x) + 32, y: tilePy(y) + 2, text, color, size, life: 999 });
}

export function applyShotScene(G, shot, api) {
  G.frozen = true;
  if (shot === "briefing") {
    G.cleared = 1; G.unlocked = 2; G.missionIdx = 1;
    G.party.forEach((p, i) => { p.level = 2; p.hp = p.maxHp - i * 2; p.atk += 1; });
    G.screen = "briefing";
    return;
  }
  if (shot === "victory") {
    api.startMission(2);
    G.round = 7; G.kills = 9; G.cleared = 3;
    G.spoils = [
      "Sera +86 XP — felling blow on the Saint",
      "★ Wren reaches LEVEL 3! (+ATK, +HP)",
      "Nia +42 XP — mending under fire",
      "★ Bram reaches LEVEL 3! (+ATK, +HP)",
    ];
    G.banner = null;
    G.screen = "complete";
    return;
  }
  if (shot === "enemy") {
    api.startMission(2);
    G.round = 4;
    place(G, "Sera", 6, 4, 14); place(G, "Ivo", 3, 3, 20); place(G, "Nia", 4, 5, 17);
    place(G, "Bram", 4, 6, 12); place(G, "Wren", 7, 5, 19);
    const saint = place(G, "Saint", 8, 4, 31);
    place(G, "Brute", 8, 2, 22); place(G, "Spitter", 10, 6, 16);
    place(G, "Wraith", 9, 6, 9); place(G, "Husk", 7, 3, 11);
    const sera = G.units.find((u) => u.name === "Sera");
    sera.burn = 1;
    G.activeId = saint.id; G.focusUnit = saint;
    G.queue = [saint.id, ...G.queue.filter((id) => id !== saint.id)];
    G.phase = "enemy"; G.reach = null; G.attackTiles = null;
    G.forecastInfo = { attacker: saint, defender: sera, f: api.forecast(G.map, saint, sera), label: "ENEMY STRIKE" };
    G.log = [
      "Bram's EMBERBURST sets the Saint burning!",
      "Wren nicks the Wraith with venom — poisoned.",
      "— Round 4 —",
      "Reinforcements rise from the dark!",
      "The Cinder Saint advances on Sera…",
    ];
    floater(G, 6, 4, "CRIT −13", "#ffe9a8", 28);
    floater(G, 8, 4, "−9 🔥", "#ffb35e", 20);
    G.banner = null;
    G.cursor = { x: 6, y: 4 };
    return;
  }
  // cover: Mission II, one beacon lit, Ivo lining up a shot with forecast open
  api.startMission(1);
  G.round = 3;
  G.cleared = 1;
  place(G, "Sera", 6, 4, 21); place(G, "Ivo", 6, 3, 18); place(G, "Nia", 5, 5, 21);
  place(G, "Bram", 4, 6, 15); place(G, "Wren", 8, 2, 19);
  place(G, "Husk", 7, 5, 12); place(G, "Spitter", 9, 3, 13);
  place(G, "Wraith", 9, 6, 17); place(G, "Brute", 10, 4, 34);
  const secondHusk = G.units.filter((u) => u.name === "Husk")[1];
  if (secondHusk) { secondHusk.x = 5; secondHusk.y = 1; secondHusk.px = tilePx(5); secondHusk.py = tilePy(1); secondHusk.hp = 18; }
  G.beaconsLit.add(key(8, 2));
  const ivo = G.units.find((u) => u.name === "Ivo");
  const spitter = G.units.find((u) => u.name === "Spitter");
  ivo.level = 2; ivo.xp = 64;
  G.activeId = ivo.id; G.focusUnit = ivo;
  G.queue = [ivo.id, ...G.queue.filter((id) => id !== ivo.id)];
  G.phase = "move";
  G.banner = null;
  G.reach = api.movementRange(G.map, G.units, ivo, ivo.move);
  G.attackTiles = api.attackTilesFrom(G.map, ivo, ivo);
  G.cursor = { x: 9, y: 3 };
  G.forecastInfo = { attacker: ivo, defender: spitter, f: api.forecast(G.map, ivo, spitter), label: "FORECAST — click to strike" };
  G.log = [
    "Wren lights the beacon! (1/2)",
    "Sera CLEAVES — Husk takes 9.",
    "Brine Spitter hits Bram for 6 (cover −20%).",
    "Nia mends Bram for 10 and wards him.",
    "Ivo's turn — move, then act.",
  ];
  floater(G, 8, 2, "✦ LIT", "#ffe9a8", 22);
  floater(G, 7, 5, "−9", "#ff9a8a", 22);
}
