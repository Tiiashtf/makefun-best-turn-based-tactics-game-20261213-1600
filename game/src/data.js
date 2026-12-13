// data.js — every name, class, terrain rule and mission of Salt & Cinder.
// Original setting: five lantern-keepers cross a drowned salt coast to relight
// the beacons before the Cinder Saint's husks snuff the last harbour light.

export const GRID_W = 12;
export const GRID_H = 9;

// Terrain: move cost (99 = impassable), defence (flat damage soaked),
// cover (hit-chance penalty for a defender standing here), and flavour.
export const TERRAIN = {
  ".": { name: "Salt flat", cost: 1, def: 0, cover: 0, note: "Open ground." },
  F: { name: "Pine stand", cost: 2, def: 1, cover: 20, note: "+1 DEF, attackers −20% hit. Scouts crit here." },
  H: { name: "Cinder hill", cost: 2, def: 0, cover: 10, note: "High ground: +1 ATK, +1 range for bows & pyre." },
  W: { name: "Tide channel", cost: 99, def: 0, cover: 0, note: "Too deep to wade." },
  B: { name: "Causeway", cost: 1, def: 0, cover: 0, note: "Old stone over the tide." },
  R: { name: "Broken ruin", cost: 99, def: 0, cover: 0, note: "Blocks movement and shots." },
  M: { name: "Salt marsh", cost: 2, def: 0, cover: 10, note: "Sucking mud: slow, a little cover." },
  L: { name: "Ember vent", cost: 1, def: 0, cover: 0, hazard: 4, note: "Ending a turn here burns for 4." },
  "*": { name: "Lantern beacon", cost: 1, def: 1, cover: 10, note: "End a keeper's turn here to light it." },
};

// Unit classes. range is [min, max] in Manhattan tiles; ability is the
// signature move on key 1 (attack is always available, key 2 / click foe).
export const CLASSES = {
  blade: {
    title: "Lantern Blade", move: 5, hp: 27, atk: 9, def: 3, spd: 7, range: [1, 1],
    ability: "Cleave", abilityNote: "Strike every adjacent foe for 6.",
    blurb: "Sera carries the harbour flame in a sword that never quite goes out.",
  },
  archer: {
    title: "Salt Archer", move: 5, hp: 20, atk: 8, def: 1, spd: 8, range: [2, 3],
    ability: "Piercing Shot", abilityNote: "Ignores cover, +15% hit, +2 damage.",
    blurb: "Ivo fletches arrows with gull feathers and spite.",
  },
  tide: {
    title: "Tidecaller", move: 5, hp: 21, atk: 6, def: 2, spd: 6, range: [1, 2],
    ability: "Mend", abilityNote: "Restore 10 HP to an ally within 3 (or self).",
    blurb: "Nia hears the tide a minute before it arrives, and argues with it.",
  },
  pyre: {
    title: "Pyre Adept", move: 4, hp: 19, atk: 10, def: 1, spd: 5, range: [2, 3],
    ability: "Emberburst", abilityNote: "Splash a tile and its neighbours; sets foes burning.",
    blurb: "Bram apologises to everything he sets on fire. Then does it again.",
  },
  scout: {
    title: "Marsh Scout", move: 7, hp: 22, atk: 7, def: 2, spd: 10, range: [1, 1],
    ability: "Venom Nick", abilityNote: "Poison a foe: 3 damage at its turn start, twice. May move after acting.",
    blurb: "Wren knows every mudflat by smell. The husks know her by the nick.",
  },
  husk: {
    title: "Cinder Husk", move: 4, hp: 18, atk: 7, def: 1, spd: 5, range: [1, 1],
    ability: "—", abilityNote: "", blurb: "A keeper who let the light go out.",
  },
  spitter: {
    title: "Brine Spitter", move: 4, hp: 16, atk: 7, def: 0, spd: 6, range: [2, 3],
    ability: "—", abilityNote: "", blurb: "It spits the sea back, soured.",
  },
  brute: {
    title: "Kiln Brute", move: 3, hp: 34, atk: 11, def: 3, spd: 3, range: [1, 1],
    ability: "—", abilityNote: "", blurb: "Fired clay, walking. Hits like a dropped kiln door.",
  },
  wraith: {
    title: "Ash Wraith", move: 6, hp: 17, atk: 8, def: 1, spd: 9, range: [1, 1],
    ability: "—", abilityNote: "", blurb: "It is only ever where the light is not.",
  },
  saint: {
    title: "The Cinder Saint", move: 4, hp: 52, atk: 12, def: 4, spd: 6, range: [1, 2],
    ability: "—", abilityNote: "", blurb: "It collects extinguished lanterns the way others collect shells.",
  },
};

export const KEEPERS = [
  { id: "sera", name: "Sera", cls: "blade" },
  { id: "ivo", name: "Ivo", cls: "archer" },
  { id: "nia", name: "Nia", cls: "tide" },
  { id: "bram", name: "Bram", cls: "pyre" },
  { id: "wren", name: "Wren", cls: "scout" },
];

// Three linked missions. `party`/`foes` are [id-or-class, x, y]; `waves`
// arrive at the start of the named round. Objectives: rout | beacons | saint.
export const MISSIONS = [
  {
    name: "I · The Drowned Causeway",
    objective: "rout",
    goal: "Defeat every husk holding the causeway.",
    brief: "The tide took the road, the husks took the bridge. Cross, and take it back.",
    map: [
      "....WW..F...",
      ".F..WW....H.",
      "....WW.F....",
      "..F.BB...R..",
      ".H..BB......",
      "....WW..F.M.",
      ".M..WW......",
      "....WW.H..F.",
      "..F.WW......",
    ],
    party: [["sera", 1, 4], ["ivo", 0, 3], ["nia", 0, 5], ["bram", 1, 6], ["wren", 2, 4]],
    foes: [["husk", 6, 3], ["husk", 6, 5], ["spitter", 8, 4], ["husk", 9, 2], ["wraith", 10, 6]],
    waves: [],
  },
  {
    name: "II · Lanterns Over Saltmarsh",
    objective: "beacons",
    goal: "Light both beacons: end a keeper's turn standing on each ✦.",
    brief: "Two dead lanterns, one marsh, and things rising out of the mud to stop you.",
    map: [
      "..F...MM..F.",
      "....R.MM....",
      ".H....MM.*..",
      "...F..MM....",
      "..MM..BB..F.",
      "....F.MM....",
      ".*...MM..H..",
      "..F..MM.R...",
      "....H.MM..F.",
    ],
    party: [["sera", 1, 4], ["ivo", 0, 3], ["nia", 0, 5], ["bram", 1, 6], ["wren", 2, 4]],
    foes: [["husk", 7, 4], ["spitter", 9, 3], ["wraith", 8, 6], ["husk", 5, 1], ["brute", 10, 4]],
    waves: [{ round: 3, foes: [["husk", 11, 0], ["wraith", 11, 8]] }],
  },
  {
    name: "III · The Cinder Saint",
    objective: "saint",
    goal: "Destroy the Cinder Saint. Its congregation keeps arriving.",
    brief: "The last lantern burns behind it. It has come to collect.",
    map: [
      ".F....LL..F.",
      "...R..LL....",
      "..H...LL.H..",
      "....F....R..",
      ".M......F...",
      "....F..LL...",
      "..R....LL.H.",
      ".H..F..LL...",
      "....M....F..",
    ],
    party: [["sera", 1, 4], ["ivo", 0, 3], ["nia", 0, 5], ["bram", 1, 6], ["wren", 2, 4]],
    foes: [["saint", 9, 4], ["brute", 8, 2], ["spitter", 10, 6], ["wraith", 8, 6], ["husk", 7, 4]],
    waves: [
      { round: 3, foes: [["husk", 11, 1], ["spitter", 11, 7]] },
      { round: 6, foes: [["wraith", 11, 4], ["husk", 11, 3]] },
    ],
  },
];
