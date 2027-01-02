/* ---------------- Casting a spell ----------------
   What the Cast button on a spell's details sheet does: which ways the
   character can cast it right now (castOptions), and the cast itself
   (castSpell): it pays, and starts the concentration.

   A way is {id, label, left, log, tile: [its short name, a few words]} plus
   what pays for it:
     slot      a spell slot ({level, left, pact}, see spellSlotsLeft)
     resource  a counter's key, `cost` of it: a feature's or feat's free
               cast (the counters' `casts` in js/data/resources.js), an
               arcanum, or a feature's points (`spellCost`: 2 ki)
     neither   at will, as a ritual, or a cantrip
   In order: what costs nothing, then the slots from the lowest, then the
   ritual (10 minutes longer). `upcast` marks a slot (or ki) above the spell's own
   level: the player picks those, Cast never takes one by itself (usualWay).
   A warlock's pact slot isn't one for the warlock's own spells.

   Kept out of helpers.js (it reads spells-known.js, which reads helpers). */
import { SPELL_DATA, catalogSpellName } from "../data/spells.js";
import { ordinal } from "./basics.js";
import { classEntryOf, isDruid2024 } from "./class-features.js";
import { characterResources } from "./character-resources.js";
import { spellSlotsLeft, spendSpellSlot, resourceLeft, spendResource, startConcentration, concentratingOn, characterEffects } from "./effects.js";
import { characterSpellEdition } from "./spell-edition.js";
import { spellOwner, spellNeedsPreparing, usesAllSpells } from "./spells-known.js";
import { dragonShapeStats, wildShapeSpellNote, hasBeastSpells } from "./druid.js";
import { smiteSpellDef, characterSmiteSpells, castSmiteFree } from "./smites.js";
import { spellAtLevel, dropsConcentration } from "./spell-scaling.js";
import { spellSources } from "./spell-grants.js";
import { markLunarFree } from "./sorcerer.js";
import { summonWildCompanion } from "./companions.js";

var LUNAR = "Sorcerer:lunar_embodiment";

function key(name){ return catalogSpellName((name||"").trim()).toLowerCase(); }

/* A concentration spell: its own flag, or the catalog's when a saved
   entry doesn't say (an older or hand-made one). `level`: cast at that
   level, where a few need none. */
export function needsConcentration(name, d, level){
  if(level && dropsConcentration(name, level)) return false;
  return d && d.concentration!=null ? !!d.concentration : !!(SPELL_DATA[catalogSpellName(name)] || {}).concentration;
}

/* Every feature, feat or race that gives the spell (featureSpells lists it
   once, with the others in `also`). Not a patron's list: those are learned. */
function sourcesOf(fs){
  return fs ? spellSources(fs).filter(function(s){ return s.kind!=="expanded"; }) : [];
}
function known(s){ return s.kind==="prepared" || s.kind==="known"; }
/* ...or one a feature wrote in the spellbook (Undead Thralls' Animate
   Dead), for a character who uses all their spells. */
function readyFrom(c, s){ return known(s) || (s.kind==="spellbook" && usesAllSpells(c)); }

/* The character's classes a sheet spell can belong to: its own, or, for an
   untagged one that two classes could own, any that has it on its list. */
function ownersOf(c, sp){
  var owner = spellOwner(c, sp), lists = (SPELL_DATA[catalogSpellName(sp.name)] || {}).classes || [];
  return (c.classes || []).filter(function(cl){ return owner ? cl.name===owner : lists.indexOf(cl.name)!==-1; });
}

/* The classes that cast rituals in the 2014 rules: a wizard from the
   spellbook, the others what they know or prepared. In the 2024 rules
   anyone can with a spell they have ready. */
var RITUAL_CLASSES = ["Artificer", "Bard", "Cleric", "Druid", "Wizard"];
function canRitual(c, sp, sources, d, ready){
  if(!d.ritual) return false;
  function can(cl, have, book){
    return (have || book) && (cl ? cl.edition==="2024" || RITUAL_CLASSES.indexOf(cl.name)!==-1 : characterSpellEdition(c)==="2024");
  }
  if(sources.some(function(s){ return s.kind==="ritual" || s.ritual || can(s.className && classEntryOf(c, s.className), known(s) || !!s.slots, false); })) return true;
  if(!sp) return false;
  var owners = ownersOf(c, sp);
  return owners.length ? owners.some(function(cl){ return can(cl, ready, cl.name==="Wizard"); }) : can(null, ready, false);
}

/* Why no spell can be cast now: a rage, or a shape that can't. ("" if it
   can. The dragon shape's own limits: dragonShapeCastProblem.) */
function castProblem(c, sp, sources){
  if(c.rage && c.rage.active) return "You can't cast spells while raging.";
  var drake = dragonShapeStats(c);
  if(drake) return drake.spells ? "" : wildShapeSpellNote(c);
  if(!c.wildShape) return "";
  if(c.wildShape.polymorph) return "You can't cast spells in this form.";
  // (A 2024 Moon druid's circle spells can be.)
  var moon = sources.some(function(s){ return /^Circle of the Moon/.test(s.source || ""); }) && (classEntryOf(c, "Druid") || {}).edition==="2024";
  if(moon || (hasBeastSpells(c) && isDruid2024(c))) return "";
  if(!hasBeastSpells(c)) return "You can't cast spells in this form.";
  // (Beast Spells in the 2014 rules: druid spells only.)
  var druids = (sp && ["Druid", ""].indexOf(spellOwner(c, sp))!==-1) || sources.some(function(s){ return s.className==="Druid"; });
  return druids ? "" : "In this form you can only cast your druid spells.";
}

/* Whether the spell can be cast with a spell slot: one on the sheet that's
   prepared or known, or one a feature or feat lets you cast with them. */
function usesSlots(c, sp, sources, ready){
  if(sp && ready && !sp.arcanum) return true;
  return sources.some(function(s){ return s.cost ? s.cost.slots : readyFrom(c, s) || (s.kind==="free" && !!s.slots); });
}
function hasPlainSlots(c){
  var slots = (c.spellcasting || {}).slots || {};
  for(var l = 1; l <= 9; l++) if(Number((slots[l] || {}).max) > 0) return true;
  return false;
}
function hasAnySlots(c){
  var pact = (c.spellcasting || {}).pact;
  return !!(pact && Number(pact.max) > 0) || hasPlainSlots(c);
}
/* Whether a pact slot is simply what this spell is cast with, whatever its
   level: a warlock's spell, or a character with no other slots. For a
   wizard's spell a Wizard / Warlock's pact slot is a higher one. */
function pactIsUsual(c, sp, sources){
  if(!hasPlainSlots(c) || sources.some(function(s){ return s.className==="Warlock"; })) return true;
  var owners = sp ? ownersOf(c, sp) : [];
  return owners.length > 0 && owners.every(function(cl){ return cl.name==="Warlock"; });
}
/* Whether a counter's use casts this spell. (Quick Ritual: any ritual
   that's prepared.) */
function paysFor(r, name, sources, d, ready){
  if(r.castsRituals) return !!d.ritual && ready;
  if(!r.casts) return false;
  if(typeof r.casts==="string") return sources.some(function(s){ return s.feature===r.casts; });
  return r.casts.some(function(n){ return n && key(n)===key(name); });
}
function leftText(n){ return n===Infinity ? "" : n + " left"; }
function slotWay(s){
  var name = s.pact ? "pact slot (" + ordinal(s.level) + " level)" : ordinal(s.level) + "-level slot";
  return {id: (s.pact ? "pact" : "slot") + s.level, tile: [ordinal(s.level), (s.pact ? "Pact, " : "") + leftText(s.left)], slot: s, level: s.level, label: name.charAt(0).toUpperCase() + name.slice(1), left: leftText(s.left), log: "Cast with a " + name + "."};
}

/* {ways, problem, skip} for a spell on the sheet (o.sp) or one a feature
   grants (o.fs, from featureSpells), or both. `problem`: why it can't be
   cast now, in words. `skip`: how long it lasts when it's cast without
   concentration, for a feature that allows it ("1 minute"). Null when
   there's nothing to cast or to keep track of: an unprepared spell, a
   patron's you haven't learned, a cantrip or at-will spell without
   concentration, and a smite on the Smites card, which casts it with a
   slot (here only the free cast a race gives). */
export function castOptions(c, o){
  var sp = o.sp || null, sources = sourcesOf(o.fs);
  if(!sp && !sources.length) return null;
  var d = sp || o.fs.data || {}, name = sp ? sp.name : o.fs.name, level = Number(sp ? sp.level : o.fs.level) || 0;
  if(name==="Divine Smite") return null;
  var onCard = smiteSpellDef(c, name) && characterSmiteSpells(c).some(function(x){ return x.name===name; });
  var conc = needsConcentration(name, d), problem = castProblem(c, sp, sources);
  if(!level) return conc ? {ways: problem ? [] : [{id: "cantrip", label: "", left: "", level: 0, log: "Cast."}], problem: problem} : null;

  var ready = sp ? !spellNeedsPreparing(c, sp) || !!sp.prepared : sources.some(function(s){ return readyFrom(c, s); });
  var ways = [], points = [], short = ""; // (short: what ran out, when that leaves no way)
  // (A wizard 18's Spell Mastery works while the spell is prepared, which
  // the 2024 one sees to itself.)
  if(sources.some(function(s){ return s.kind==="atwill" || (s.kind==="mastery" && ready); })) ways.push({id: "atwill", tile: ["At will", "No slot"], label: "At will", left: "", level: level, log: "Cast at will."});

  characterResources(c).forEach(function(r){
    var arcanum = !!(sp && sp.arcanum) && r.key==="Warlock:mystic_arcanum_" + level;
    if(!arcanum && !paysFor(r, name, sources, d, ready)) return;
    var left = r.max - r.used, from = arcanum ? "Mystic Arcanum" : r.castsRituals ? r.name : r.trait || r.source.replace(/ \(2024\)$/, ""); // (a race by its trait: Drow Magic)
    if(left <= 0){ short = "Used. It comes back after a " + (r.reset==="short" ? "short or long" : "long") + " rest."; return; }
    // (Lunar Embodiment counts three spells, each free once.)
    var count = r.max > 1 && r.key!==LUNAR ? leftText(left) : "";
    var way = {id: r.key, tile: ["Free", from + (count ? ", " + count : "")], resource: r.key, cost: 1, level: r.castAt || level, label: "Free (" + from + ")", left: count, log: "Cast without a slot (" + from + ")."};
    if(r.castSlot){
      // (An older invocation: once a day, and it still costs a warlock slot.)
      var pact = spellSlotsLeft(c).find(function(s){ return s.pact && s.level >= level; });
      if(!pact){ short = "No pact slots left."; return; }
      Object.assign(way, {tile: [ordinal(pact.level), "Pact, once a day"], slot: pact, level: pact.level, label: slotWay(pact).label + ", once a day", left: leftText(pact.left), log: slotWay(pact).log});
    }
    ways.push(way);
  });
  // A feature's points: first, or after the slots when those can pay too.
  sources.forEach(function(s){
    if(!s.cost) return;
    var cost = s.cost, have = resourceLeft(c, cost.key);
    if(have >= cost.amount) (cost.slots ? points : ways).push({id: cost.key, tile: [cost.short, leftText(have) || "No limit"], resource: cost.key, cost: cost.amount, level: level, label: cost.label.charAt(0).toUpperCase() + cost.label.slice(1), left: leftText(have), log: "Cast for " + cost.label + "."});
    // (Searing Arc Strike: each ki more casts it a level higher.)
    for(var n = cost.amount + 1; n <= Math.min(cost.max, have); n++){
      var price = cost.label.replace(/^\d+/, n), at = level + n - cost.amount;
      ways.push({id: cost.key + ":" + n, tile: [price, leftText(have)], resource: cost.key, cost: n, level: at, upcast: true, label: price + " (" + ordinal(at) + " level)", left: leftText(have), log: "Cast for " + price + "."});
    }
    if(have >= 0 && have < cost.amount && !short) short = "It costs " + cost.label + ", and you have " + have + " left.";
  });
  if(!onCard && usesSlots(c, sp, sources, ready) && hasAnySlots(c)){
    var drake = dragonShapeStats(c);
    var slots = spellSlotsLeft(c).filter(function(s){ return s.level >= level && !(drake && s.level > 3); });
    var pact = pactIsUsual(c, sp, sources);
    ways = ways.concat(slots.map(function(s){ var w = slotWay(s); if(s.level > level && !(s.pact && pact)) w.upcast = true; return w; }));
    if(!slots.length) short = "No spell slots of " + ordinal(level) + " level or higher left.";
  }
  ways = ways.concat(points);
  if(canRitual(c, sp, sources, d, ready)) ways.push({id: "ritual", tile: ["Ritual", "+10 minutes"], label: "Ritual, 10 minutes longer", left: "", level: level, log: "Cast as a ritual."});

  if(!ways.length && (!short || onCard)) return null;
  // Nothing to spend and nothing to keep track of (a familiar comes back).
  if(!conc && key(name)!=="find familiar" && ways.length && ways.every(function(w){ return w.id==="atwill"; })) return null;
  var skip = sources.map(function(s){ return s.skipConcentration || ""; }).filter(Boolean)[0] || "";
  return Object.assign({ways: problem ? [] : ways, problem: problem || (ways.length ? "" : short)}, conc && skip && {skip: skip});
}

/* The way Cast uses unless another is picked: the first at the spell's own
   level (a warlock's spells are always cast at the pact slot's). Null when
   only higher slots are left. */
export function usualWay(ways){
  return ways.find(function(w){ return !w.upcast; }) || null;
}

/* What the way picked does, for a spell that can be cast at more than one
   level: "At 3rd level: 2d4 + 3 healing." ("" when they're all the same.) */
export function castEffect(name, level, ways, way){
  return ways.some(function(w){ return w.level > level; }) ? spellAtLevel(name, level, way.level) : "";
}

/* What you concentrate on now that casting it (at `level`) would end
   (c.concentration), or null: nothing, or the same spell again. */
export function castEnds(c, name, d, level){
  var held = concentratingOn(c);
  return held && held.name!==name && needsConcentration(name, d, level) ? held : null;
}

/* The concentration a spell just cast takes, if it needs it. What you held
   until now ("Concentration on Bless"), or "". */
function concentrateOn(c, name, d, level){
  if(!needsConcentration(name, d, level)) return "";
  var ends = castEnds(c, name, d, level);
  var effect = characterEffects(c).find(function(e){ return e.def.concentration && key(e.def.name)===key(name); });
  var was = startConcentration(c, name, effect ? {effect: effect.def.id} : null);
  if(effect){ if(!c.effects) c.effects = {}; c.effects[effect.def.id] = true; }
  return ends ? was : "";
}
/* The same for a catalog spell cast from another button: a sorcerer's
   points or a monk's ki on Vitals (their actions' `spell`). Never in a
   rage, which ends concentration. */
export function concentrateOnCast(c, name){
  if(c.rage && c.rage.active) return "";
  return concentrateOn(c, name, SPELL_DATA[catalogSpellName(name)] || {}, 0);
}

/* Cast it one of those ways: pay, and concentrate on it if it needs that
   (`skip`: cast without, castOptions' `skip` says for how long). One with a
   row on Active effects (the 2024 Hunter's Mark) goes on there.
   {log: what happened in words, ended: what your concentration was on, or
   ""}, or null when what pays for it is gone. */
export function castSpell(c, o, way, skip){
  // (A spell added by hand may have no name yet. It's still held.)
  var d = o.sp || (o.fs && o.fs.data) || {}, name = o.sp ? o.sp.name || "Unnamed spell" : o.fs.name;
  var slot = way.slot && spellSlotsLeft(c).find(function(s){ return s.level===way.slot.level && s.pact===way.slot.pact; });
  if(way.slot && !slot) return null;
  if(way.resource && !spendResource(c, way.resource, way.cost)) return null;
  if(slot) spendSpellSlot(c, slot);
  if(way.resource===LUNAR) markLunarFree(c, name);
  // (A new familiar, at full hit points.)
  if(key(name)==="find familiar") summonWildCompanion(c);
  var ended = "", more = "", smite = smiteSpellDef(c, name);
  if(smite){
    var hit = castSmiteFree(c, smite, way.level);
    ended = hit.ended; more = " " + hit.text;
  } else if(!skip) ended = concentrateOn(c, name, d, way.level);
  var base = Number(o.sp ? o.sp.level : o.fs.level) || 0;
  return {log: way.log + (!way.slot && way.level > base ? " As a " + ordinal(way.level) + "-level spell." : "") + (skip ? " It lasts " + skip + ", without concentration." : "") + more, ended: ended};
}
