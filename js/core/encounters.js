import { uid } from "./basics.js";
import { clampMonsterStat, MONSTER_LIMITS } from "./custom-monsters.js";
import { CONDITIONS, SPELL_CONDITIONS } from "../data/conditions.js";
import { MONSTER_DATA } from "../data/monsters.js";
import { noteChange } from "./backup-status.js";
import { reportSaveError } from "./save-error.js";

/* ---------------- Encounters ----------------
   A DM's named fights, saved in this browser apart from any character so
   one can be run again later (Reset puts every monster back to full).

   Encounter shape:
     { id, name, round, current, updated, fav,
       monsters: [{ id, name, kind, ac, speed, dex, maxHp, hp, tempHp, log, color, conditions, init }],
       order:    [{ id, type:"player", name, init } | { id, type:"monster", monsterId }],
       groupNames: { blue: "Archers", ... } }

   A monster keeps its own copy of the stats it was added with, so the
   encounter still works if a homebrew monster is later edited or deleted.
   Those are held to the homebrew limits (MONSTER_LIMITS) like the catalog.
   `log` is its hit point trail, oldest first, like the numbers a DM
   writes down a monster's box on paper (32, 20, 10, 4).
   `tempHp` are temporary hit points: damage takes them first, healing
   never touches them, and they stay out of the trail.
   `order` is the turn line, top goes first. Players only exist there (just
   a name); a monster can sit in the encounter before it is placed in it.
   `current` is the id of the order entry whose turn it is, not an index,
   so dragging entries around never moves the turn to someone else.
   `color` groups monsters the DM's own way: one of MONSTER_COLORS, or ""
   for none. A color's group is called by its name ("Blue") unless the DM
   renamed it in `groupNames`.
   `conditions` are what's on the monster: [{ id, pick }], ids from the
   book's conditions or the spells tracked like them (SPELL_CONDITIONS),
   `pick` what the caster chose for Hex or Bestow Curse ("" if nothing).
   `init` is the initiative number, or null before it is rolled (a
   monster's) or typed in (a player's, on its line). `dex` is the
   monster's Dexterity for the roll, null in saves from before it was
   kept (the catalog's is used then).

   The saved list keeps the DM's own order (they drag the cards around),
   with the starred ones (`fav`) shown first. New encounters go on top. */

export var MONSTER_COLORS = ["blue", "green", "yellow", "orange", "teal", "pink", "silver"];
var COLOR_NAMES = { blue: "Blue", green: "Green", yellow: "Yellow", orange: "Orange", teal: "Teal", pink: "Pink", silver: "Silver" };

var STORAGE_KEY = "ragnarsDen.encounters.v1";
// Player names the DM took off the "From other encounters" suggestions
// (lower case). The players stay in their encounters.
var HIDDEN_NAMES_KEY = "ragnarsDen.hiddenPlayerNames.v1";

var list = [];

/* ---- persistence ---- */
function read(){
  try{
    var raw = localStorage.getItem(STORAGE_KEY);
    var data = raw ? JSON.parse(raw) : [];
    if(!Array.isArray(data)) return [];
    data = data.filter(function(e){ return e && typeof e==="object"; });
    // Saves from before the list could be sorted by hand were shown newest
    // first, so they start out in that order.
    var oldSave = !data.some(function(e){ return typeof e.fav === "boolean"; });
    var out = data.map(clean);
    if(oldSave) out.sort(function(a, b){ return b.updated - a.updated; });
    return out;
  }catch(e){ return []; }
}
function write(){
  try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); noteChange(); }
  catch(e){ reportSaveError(e); }
}

function int(v, fallback){
  var n = parseInt(v, 10);
  return isNaN(n) ? fallback : n;
}

/* Shapes a stored or imported encounter, dropping anything broken. */
function clean(e){
  var monsters = (Array.isArray(e.monsters) ? e.monsters : []).filter(function(m){ return m && m.id; }).map(function(m){
    var maxHp = clampMonsterStat("hp", m.maxHp, 1);
    var hp = Math.max(0, Math.min(maxHp, int(m.hp, maxHp)));
    var log = (Array.isArray(m.log) ? m.log : []).map(function(v){ return int(v, null); }).filter(function(v){ return v !== null; })
      .map(function(v){ return Math.max(0, Math.min(maxHp, v)); });
    return {
      id: String(m.id),
      name: String(m.name || m.kind || "Monster"),
      kind: String(m.kind || ""),
      ac: clampMonsterStat("ac", m.ac, 10),
      speed: clampMonsterStat("speed", m.speed, 30),
      dex: m.dex == null ? null : Math.max(1, Math.min(30, int(m.dex, 10))),
      maxHp: maxHp,
      hp: hp,
      tempHp: hp > 0 ? cleanTempHp(m.tempHp) : 0,
      log: log.length ? log : [hp],
      color: MONSTER_COLORS.indexOf(m.color) === -1 ? "" : m.color,
      conditions: hp > 0 ? cleanConditions(m.conditions) : [],
      init: cleanInit(m.init)
    };
  });
  var ids = {};
  monsters.forEach(function(m){ ids[m.id] = true; });
  var placed = {};
  var order = (Array.isArray(e.order) ? e.order : []).filter(function(o){
    if(!o || !o.id) return false;
    if(o.type === "player") return !!String(o.name || "").trim();
    // A monster sits in the line once, and only while it is in the encounter.
    if(o.type !== "monster" || !ids[o.monsterId] || placed[o.monsterId]) return false;
    placed[o.monsterId] = true;
    return true;
  }).map(function(o){
    return o.type === "player"
      ? { id: String(o.id), type: "player", name: String(o.name).trim(), init: cleanInit(o.init) }
      : { id: String(o.id), type: "monster", monsterId: String(o.monsterId) };
  });
  var current = order.some(function(o){ return o.id === e.current; }) ? e.current : (order[0] ? order[0].id : null);
  var groupNames = {};
  var names = e.groupNames && typeof e.groupNames === "object" ? e.groupNames : {};
  MONSTER_COLORS.forEach(function(c){
    var n = String(names[c] || "").trim().slice(0, 30);
    if(n) groupNames[c] = n;
  });
  return {
    id: String(e.id || uid()),
    name: String(e.name || "").trim() || "Encounter",
    round: Math.max(1, int(e.round, 1)),
    current: current,
    updated: int(e.updated, Date.now()),
    monsters: monsters,
    order: order,
    groupNames: groupNames,
    fav: e.fav === true
  };
}

/* An initiative number (a d20 plus at most +15 or so, or less than 1 with
   a low Dexterity), or null. */
function cleanInit(v){
  var n = parseInt(v, 10);
  return isNaN(n) ? null : Math.max(-10, Math.min(99, n));
}

function cleanTempHp(v){
  return Math.max(0, Math.min(MONSTER_LIMITS.hp[1], int(v, 0)));
}

/* Known ids once each, with a pick the condition offers or "". */
function cleanConditions(raw){
  var seen = {};
  return (Array.isArray(raw) ? raw : []).filter(function(x){
    var def = x && monsterConditionDef(x.id);
    if(!def || seen[def.id]) return false;
    seen[def.id] = true;
    return true;
  }).map(function(x){
    var def = monsterConditionDef(x.id);
    var pick = def.picks && def.picks.some(function(p){ return p.id === x.pick; }) ? x.pick : "";
    return { id: def.id, pick: pick };
  });
}

/* ---- public API: the saved list ---- */
export function loadEncounters(){ list = read(); }

/* In the DM's order, the favourites first. */
export function getEncounters(){
  return list.filter(function(e){ return e.fav; }).concat(list.filter(function(e){ return !e.fav; }));
}

export function getEncounter(id){
  return list.find(function(e){ return e.id === id; }) || null;
}

/* Returns "" if the name can be used, or why not. */
export function encounterNameProblem(name, ownId){
  var lower = String(name || "").trim().toLowerCase();
  if(!lower) return "Give the encounter a name.";
  var clash = list.some(function(e){ return e.name.toLowerCase() === lower && e.id !== ownId; });
  return clash ? "You already have an encounter called " + String(name).trim() + "." : "";
}

export function createEncounter(name){
  var e = clean({ id: uid(), name: name, monsters: [], order: [] });
  list.unshift(e);
  write();
  return e;
}

/* Saves an encounter after it was changed in place. */
export function saveEncounter(e){
  e.updated = Date.now();
  if(list.indexOf(e) === -1) list.push(e);
  write();
}

export function deleteEncounter(id){
  list = list.filter(function(e){ return e.id !== id; });
  write();
}

/* Stars an encounter or takes the star off. It doesn't count as an edit. */
export function setFavourite(id, on){
  var e = getEncounter(id);
  if(!e) return;
  e.fav = !!on;
  write();
}

/* Moves an encounter in the list to just before `beforeId`, or just after
   `afterId` when it goes at the end of its group. */
export function moveEncounter(id, beforeId, afterId){
  var e = getEncounter(id);
  if(!e || id === beforeId || id === afterId) return;
  var anchor = getEncounter(beforeId) || getEncounter(afterId);
  if(!anchor) return;
  list.splice(list.indexOf(e), 1);
  list.splice(list.indexOf(anchor) + (anchor.id === beforeId ? 0 : 1), 0, e);
  write();
}

/* A copy under a free name ("Goblin ambush (copy)", "(copy 2)"). */
export function duplicateEncounter(id){
  var src = getEncounter(id);
  if(!src) return null;
  var copy = clean(JSON.parse(JSON.stringify(src)));
  copy.id = uid();
  copy.name = freeName(src.name + " (copy)");
  copy.updated = Date.now();
  copy.fav = false;
  list.splice(list.indexOf(src) + 1, 0, copy);
  write();
  return copy;
}

function freeName(base){
  var name = base, n = 2;
  while(encounterNameProblem(name, null)) name = base.replace(/\)$/, " " + (n++) + ")");
  return name;
}

/* Backup import: every entry is added, renamed if its name is taken. */
export function importEncounters(entries){
  var added = 0;
  (entries || []).forEach(function(raw){
    if(!raw || typeof raw!=="object" || Array.isArray(raw)) return;
    var e = clean(raw);
    e.id = uid();
    if(encounterNameProblem(e.name, null)) e.name = freeName(e.name + " (imported)");
    list.push(e);
    added++;
  });
  if(added) write();
  return added;
}

function hiddenNames(){
  try{
    var data = JSON.parse(localStorage.getItem(HIDDEN_NAMES_KEY) || "[]");
    return Array.isArray(data) ? data.map(function(n){ return String(n).toLowerCase(); }) : [];
  }catch(e){ return []; }
}
function writeHiddenNames(names){
  try{ localStorage.setItem(HIDDEN_NAMES_KEY, JSON.stringify(names)); }catch(e){}
}

/* Stops suggesting a player name; adding that name again brings it back. */
export function forgetPlayerName(name){
  var key = String(name || "").trim().toLowerCase();
  var names = hiddenNames();
  if(key && names.indexOf(key) === -1){ names.push(key); writeHiddenNames(names); }
}

/* Player names used in any saved encounter, for adding the party again,
   less the ones the DM took off the list. */
export function knownPlayerNames(){
  var seen = {}, names = [];
  hiddenNames().forEach(function(n){ seen[n] = true; });
  getEncounters().forEach(function(e){
    e.order.forEach(function(o){
      if(o.type !== "player") return;
      var key = o.name.toLowerCase();
      if(seen[key]) return;
      seen[key] = true;
      names.push(o.name);
    });
  });
  return names;
}

/* ---- public API: changing one encounter ----
   These change the encounter in place and don't save; the screen saves
   once after each action. */

/* "Goblin", then "Goblin 2", "Goblin 3". */
function freeMonsterName(e, base){
  var taken = {};
  e.monsters.forEach(function(m){ taken[m.name.toLowerCase()] = true; });
  if(!taken[base.toLowerCase()]) return base;
  var n = 2;
  while(taken[(base + " " + n).toLowerCase()]) n++;
  return base + " " + n;
}

/* Adds a monster from the catalog (name and its stat block). */
export function addMonster(e, kind, data){
  var maxHp = clampMonsterStat("hp", data && data.hp, 1);
  var m = {
    id: uid(),
    name: freeMonsterName(e, kind),
    kind: kind,
    ac: clampMonsterStat("ac", data && data.ac, 10),
    speed: clampMonsterStat("speed", data && data.speed, 30),
    dex: data && data.dex != null ? Math.max(1, Math.min(30, int(data.dex, 10))) : null,
    maxHp: maxHp,
    hp: maxHp,
    tempHp: 0,
    log: [maxHp],
    color: "",
    conditions: [],
    init: null
  };
  e.monsters.push(m);
  return m;
}

export function getMonster(e, monsterId){
  return e.monsters.find(function(m){ return m.id === monsterId; }) || null;
}

export function renameMonster(e, monsterId, name){
  var m = getMonster(e, monsterId);
  var n = String(name || "").trim();
  if(m && n) m.name = n;
}

/* Moves a monster's box so it ends up at `index` among the other boxes.
   The DM's own arrangement, separate from the turn line. */
export function moveMonster(e, monsterId, index){
  var at = e.monsters.findIndex(function(m){ return m.id === monsterId; });
  if(at === -1) return;
  var m = e.monsters.splice(at, 1)[0];
  var to = typeof index === "number" ? Math.max(0, Math.min(e.monsters.length, index)) : e.monsters.length;
  e.monsters.splice(to, 0, m);
}

/* Puts a monster in a color's group, or none with "". */
export function setMonsterColor(e, monsterId, color){
  var m = getMonster(e, monsterId);
  if(m) m.color = MONSTER_COLORS.indexOf(color) === -1 ? "" : color;
}

/* "Blue", or the name the DM gave the blue group. */
export function groupName(e, color){
  return (e.groupNames && e.groupNames[color]) || COLOR_NAMES[color] || "";
}

/* An empty name, or the color's own, goes back to the color's name. */
export function renameGroup(e, color, name){
  if(MONSTER_COLORS.indexOf(color) === -1) return;
  var n = String(name || "").trim().slice(0, 30);
  if(!e.groupNames) e.groupNames = {};
  if(n && n !== COLOR_NAMES[color]) e.groupNames[color] = n;
  else delete e.groupNames[color];
}

/* The groups in use, in palette order: [{ color, name, count }]. */
export function colorGroups(e){
  return MONSTER_COLORS.map(function(c){
    var count = e.monsters.filter(function(m){ return m.color === c; }).length;
    return { color: c, name: groupName(e, c), count: count };
  }).filter(function(g){ return g.count; });
}

/* Takes the monster out of the encounter and the turn line. */
export function removeMonster(e, monsterId){
  var entry = orderEntryFor(e, monsterId);
  if(entry) removeFromOrder(e, entry.id);
  e.monsters = e.monsters.filter(function(m){ return m.id !== monsterId; });
}

/* Damage (negative) or healing (positive), kept between 0 and max.
   Damage takes temporary hit points first and only the rest reaches the
   hit points (PHB p. 198). Going down clears the monster's conditions.
   Damage wakes a sleeper, even when temporary hit points take it all:
   returns the names of the conditions that ended that way. */
export function changeHp(e, monsterId, delta){
  var m = getMonster(e, monsterId);
  if(!m || !delta) return [];
  var absorbed = delta < 0 ? Math.min(m.tempHp, -delta) : 0;
  m.tempHp -= absorbed;
  var hp = Math.max(0, Math.min(m.maxHp, m.hp + delta + absorbed));
  if(hp === m.hp && !absorbed) return [];
  if(hp !== m.hp){ m.hp = hp; m.log.push(hp); }
  if(!hp){ m.conditions = []; return []; }
  if(delta > 0) return [];
  var woke = monsterConditions(m).filter(function(x){ return x.def.wakes; });
  woke.forEach(function(x){ removeMonsterCondition(e, monsterId, x.def.id); });
  return woke.map(function(x){ return x.def.name; });
}

/* Sets the temporary hit points. They don't add up: the new number takes
   the old one's place, and 0 takes them away. Not for a monster that is
   down. Returns whether they were set. */
export function setTempHp(e, monsterId, value){
  var m = getMonster(e, monsterId);
  if(!m || isDead(m)) return false;
  m.tempHp = cleanTempHp(value);
  return true;
}

export function isDead(m){ return !!m && m.hp <= 0; }

/* ---- Conditions on a monster ---- */
export function monsterConditionDef(id){
  return SPELL_CONDITIONS.find(function(d){ return d.id === id; }) ||
    CONDITIONS.find(function(d){ return d.id === id; }) || null;
}

/* What's on, spells first and then the book's order: [{def, pick}],
   `pick` the caster's choice from the condition's picks, or null. */
export function monsterConditions(m){
  var on = m && Array.isArray(m.conditions) ? m.conditions : [];
  return SPELL_CONDITIONS.concat(CONDITIONS).map(function(d){
    var x = on.find(function(c){ return c.id === d.id; });
    if(!x) return null;
    var pick = d.picks ? d.picks.find(function(p){ return p.id === x.pick; }) || null : null;
    return { def: d, pick: pick };
  }).filter(Boolean);
}

export function hasMonsterCondition(m, id){
  return !!m && Array.isArray(m.conditions) && m.conditions.some(function(x){ return x.id === id; });
}

/* Puts a condition on (or changes its pick). Unconscious and Asleep also
   knock the monster prone. Returns the ids newly added. */
export function addMonsterCondition(e, monsterId, id, pick){
  var m = getMonster(e, monsterId);
  var def = monsterConditionDef(id);
  if(!m || !def || isDead(m)) return [];
  var p = def.picks && def.picks.some(function(x){ return x.id === pick; }) ? pick : "";
  var added = [];
  [id].concat(id === "unconscious" || id === "asleep" ? ["prone"] : []).forEach(function(x){
    var have = m.conditions.find(function(c){ return c.id === x; });
    if(have){ if(x === id) have.pick = p; return; }
    m.conditions.push({ id: x, pick: x === id ? p : "" });
    added.push(x);
  });
  return added;
}

export function removeMonsterCondition(e, monsterId, id){
  var m = getMonster(e, monsterId);
  if(m) m.conditions = m.conditions.filter(function(x){ return x.id !== id; });
}

/* The AC to show, with what changed it: { value, reasons: ["Slowed -2"] }. */
export function monsterAc(m){
  var value = m.ac, reasons = [];
  monsterConditions(m).forEach(function(x){
    if(!x.def.ac) return;
    value += x.def.ac;
    reasons.push(x.def.name + " " + (x.def.ac > 0 ? "+" : "") + x.def.ac);
  });
  return { value: Math.max(0, value), reasons: reasons };
}

/* The speed to show: 0 for a condition that stops movement, halved by
   Slow, with the names of what changed it. */
export function monsterSpeed(m){
  var list = monsterConditions(m);
  var stop = list.filter(function(x){ return x.def.noMove; });
  if(stop.length) return { value: 0, reasons: stop.map(function(x){ return x.def.name; }) };
  var half = list.filter(function(x){ return x.def.halfSpeed; });
  if(half.length) return { value: Math.floor(m.speed / 2), reasons: half.map(function(x){ return x.def.name; }) };
  return { value: m.speed, reasons: [] };
}

export function orderEntryFor(e, monsterId){
  return e.order.find(function(o){ return o.type === "monster" && o.monsterId === monsterId; }) || null;
}

/* Monsters not yet in the turn line. */
export function unplacedMonsters(e){
  return e.monsters.filter(function(m){ return !orderEntryFor(e, m.id); });
}

/* Adds a player at `index` (the end when left out). */
export function addPlayer(e, name, index){
  var n = String(name || "").trim();
  if(!n) return null;
  var entry = { id: uid(), type: "player", name: n, init: null };
  // A name taken off the suggestions comes back once it is used again.
  var hidden = hiddenNames(), key = n.toLowerCase();
  if(hidden.indexOf(key) !== -1) writeHiddenNames(hidden.filter(function(h){ return h !== key; }));
  insertAt(e, entry, index);
  return entry;
}

export function hasPlayer(e, name){
  var lower = String(name || "").trim().toLowerCase();
  return e.order.some(function(o){ return o.type === "player" && o.name.toLowerCase() === lower; });
}

/* Puts a monster into the turn line at `index`, or moves it there if it
   already has a place. */
export function placeMonster(e, monsterId, index){
  if(!getMonster(e, monsterId)) return null;
  var entry = orderEntryFor(e, monsterId);
  if(entry){
    moveInOrder(e, entry.id, index);
    return entry;
  }
  entry = { id: uid(), type: "monster", monsterId: monsterId };
  insertAt(e, entry, index);
  return entry;
}

/* Moves an entry so it ends up at `index` among the other entries. */
export function moveInOrder(e, entryId, index){
  var at = e.order.findIndex(function(o){ return o.id === entryId; });
  if(at === -1) return;
  var start = atFirstTurn(e);
  var entry = e.order.splice(at, 1)[0];
  e.order.splice(clampIndex(e, index), 0, entry);
  if(start) e.current = e.order[0].id;
}

/* Takes an entry out of the turn line. A player is gone; a monster stays
   in the encounter, waiting to be placed again. If it was that entry's
   turn, the turn passes to whoever came next. */
export function removeFromOrder(e, entryId){
  var at = e.order.findIndex(function(o){ return o.id === entryId; });
  if(at === -1) return;
  if(e.current === entryId){
    var next = e.order[at + 1] || e.order[0];
    e.current = next && next.id !== entryId ? next.id : null;
  }
  e.order.splice(at, 1);
}

function clampIndex(e, index){
  return typeof index === "number" ? Math.max(0, Math.min(e.order.length, index)) : e.order.length;
}

function insertAt(e, entry, index){
  var start = atFirstTurn(e);
  e.order.splice(clampIndex(e, index), 0, entry);
  if(start || !e.current) e.current = e.order[0].id;
}

/* Still on the very first turn (the line being set up): the turn stays
   with whoever is on top while entries are added or dragged around. */
function atFirstTurn(e){
  return e.round === 1 && (!e.current || !e.order.length || e.current === e.order[0].id);
}

/* Dead monsters are skipped when the turn moves on. */
function takesTurns(e, o){
  return o.type === "player" || !isDead(getMonster(e, o.monsterId));
}

export function currentEntry(e){
  return e.order.find(function(o){ return o.id === e.current; }) || null;
}

/* Moves to the next living entry; passing the bottom of the line starts
   the next round. */
export function nextTurn(e){
  stepTurn(e, 1);
}

export function previousTurn(e){
  stepTurn(e, -1);
}

function stepTurn(e, dir){
  var n = e.order.length;
  if(!n) return;
  var at = e.order.findIndex(function(o){ return o.id === e.current; });
  if(at === -1){
    e.current = e.order[0].id;
    return;
  }
  for(var step = 1; step <= n; step++){
    var raw = at + dir * step;
    var i = ((raw % n) + n) % n;
    if(!takesTurns(e, e.order[i])) continue;
    // Wrapping past the end (or back past the start) changes the round.
    // Going back from the very first turn stays on it.
    if(raw >= n) e.round++;
    if(raw < 0){
      if(e.round <= 1) return;
      e.round--;
    }
    e.current = e.order[i].id;
    return;
  }
}

/* ---- Initiative ----
   The DM rolls for every monster at once (d20 + Dexterity modifier), the
   players say what they rolled and the DM types it on their line. The
   line is sorted high to low whenever a number comes in. A tie keeps the
   order it had, so the DM can drag tied entries the way they like. */

/* The Dexterity modifier the roll adds. */
export function monsterInitBonus(m){
  var dex = m.dex;
  if(dex == null){
    var d = MONSTER_DATA[m.kind];
    dex = d && d.dex != null ? d.dex : 10;
  }
  return Math.floor((dex - 10) / 2);
}

/* The number an order entry goes by, or null. */
export function entryInit(e, o){
  if(o.type === "player") return o.init;
  var m = getMonster(e, o.monsterId);
  return m ? m.init : null;
}

/* Rolls for every monster still standing, puts the ones waiting into the
   line and sorts it. `rng` returns 0 to 1 (Math.random unless a test
   passes its own). Returns [{ monster, roll, bonus, total }]. */
export function rollInitiative(e, rng){
  rng = rng || Math.random;
  var rolls = [];
  e.monsters.forEach(function(m){
    if(isDead(m)){ m.init = null; return; }
    var roll = 1 + Math.floor(rng() * 20);
    var bonus = monsterInitBonus(m);
    m.init = roll + bonus;
    rolls.push({ monster: m, roll: roll, bonus: bonus, total: m.init });
    if(!orderEntryFor(e, m.id)) placeMonster(e, m.id);
  });
  sortByInitiative(e);
  return rolls;
}

/* Sets an entry's number by hand ("" or null takes it away) and sorts. */
export function setInitiative(e, entryId, value){
  var o = e.order.find(function(x){ return x.id === entryId; });
  if(!o) return;
  var n = value === "" ? null : cleanInit(value);
  if(o.type === "player") o.init = n;
  else{
    var m = getMonster(e, o.monsterId);
    if(m) m.init = n;
  }
  sortByInitiative(e);
}

/* High to low; entries without a number go to the bottom. The sort is
   stable, so ties and the unnumbered keep the order they had. */
export function sortByInitiative(e){
  var start = atFirstTurn(e);
  var at = {};
  e.order.forEach(function(o, i){ at[o.id] = i; });
  e.order.sort(function(a, b){
    var x = entryInit(e, a), y = entryInit(e, b);
    if(x === null && y === null) return at[a.id] - at[b.id];
    if(x === null) return 1;
    if(y === null) return -1;
    return y - x || at[a.id] - at[b.id];
  });
  if(start && e.order.length) e.current = e.order[0].id;
}

/* Has anyone got a number yet? */
export function hasInitiative(e){
  return e.monsters.some(function(m){ return m.init !== null; }) ||
    e.order.some(function(o){ return o.type === "player" && o.init !== null; });
}

/* Ready to run again: every monster at full hit points with no
   temporary ones or conditions, round 1, the top of the turn line goes first. The
   monsters, players and order stay; the initiative numbers go, ready
   for the next roll. */
export function resetEncounter(e){
  e.monsters.forEach(function(m){
    m.hp = m.maxHp;
    m.tempHp = 0;
    m.log = [m.maxHp];
    m.conditions = [];
    m.init = null;
  });
  e.order.forEach(function(o){ if(o.type === "player") o.init = null; });
  e.round = 1;
  e.current = e.order[0] ? e.order[0].id : null;
}

/* Has anything happened since the encounter was set up or reset? */
export function encounterStarted(e){
  return e.round > 1 || (e.order[0] && e.current !== e.order[0].id) ||
    e.monsters.some(function(m){ return m.log.length > 1 || m.tempHp || m.conditions.length; });
}
