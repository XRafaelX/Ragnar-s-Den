/* ---------------- Wizard ----------------
   The schools' moving parts (checked against the Player's Handbook,
   Xanathar's Guide, Tasha's Cauldron and Explorer's Guide to Wildemount on
   5etools' data 2026-10-30). */
import { mod, profBonus } from "./basics.js";
import { classLevelOf } from "./class-features.js";
import { abilityScore } from "./ability-scores.js";
import { resourceLeft, spendResource, effectOn, spellSlotsLeft, concentratingOn, startConcentration } from "./effects.js";
import { WILD_SHAPE_FORMS, WILD_SHAPE_ELEMENTALS } from "../data/wild-shapes.js";

function wizardLevel(c){ return classLevelOf(c, "Wizard"); }
function school(c, name){ return classLevelOf(c, "Wizard", name); }

export function wizardDc(c){ return 8 + profBonus(c) + mod(abilityScore(c, "int")); }
/* Arcane Recovery: half the wizard level, rounded up, in slot levels. */
export function arcaneRecoveryBudget(c){
  return Math.ceil(wizardLevel(c) / 2);
}

/* ---- Evocation ---- */
/* Overchannel: the first is free. After that, d12s per spell level: 2, 3, 4... */
export function overchannelDice(c, level){
  var n = Number(c.overchannels)||0;
  return n ? (n + 1) * level : 0;
}

/* ---- Abjuration ---- */
var WARD = "Wizard:arcane_ward";
export function wardUp(c){
  return !!c.arcaneWard && school(c, "School of Abjuration") >= 2;
}
/* Hit points the ward has left to soak (0 when it isn't up). */
export function wardLeft(c){
  return wardUp(c) ? resourceLeft(c, WARD) : 0;
}
/* The ward takes damage before you. What's left for you. */
export function wardAbsorb(c, n){
  if(!wardUp(c)) return n;
  var left = resourceLeft(c, WARD), took = Math.min(left, n);
  if(took) spendResource(c, WARD, took);
  return n - took;
}
/* An abjuration spell gives it twice the spell's level. */
export function restoreWard(c, level){
  if(!c.resourcesUsed) c.resourcesUsed = {};
  c.resourcesUsed[WARD] = Math.max(0, (Number(c.resourcesUsed[WARD])||0) - 2 * level);
}
/* Projected Ward (Abjuration 6, the 2024 Abjurer 6): when a creature you
   can see within 30 feet takes n damage, the ward takes it instead and
   the creature takes what's left. {ward, them}: what each took. */
export function hasProjectedWard(c){
  return school(c, "School of Abjuration") >= 6 && wardUp(c);
}
export function projectWard(c, n){
  n = Math.max(0, Math.floor(Number(n)||0));
  var took = Math.min(wardLeft(c), n);
  if(took) spendResource(c, WARD, took);
  return {ward: took, them: n - took};
}
/* The 2024 Abjurer: as a bonus action, spend a spell slot and the ward
   gets twice the slot's level back (the 2014 school has no such thing). */
export function wardSlotRefill(c){
  return school(c, "Abjurer") >= 3 && wardUp(c);
}

/* ---- Divination ---- */
export function portentCount(c){
  return school(c, "School of Divination") >= 14 ? 3 : 2;
}
/* The foretelling rolls are made in the Portent window (Vitals), the
   first time it opens after a long rest. c.portent holds them in the
   order rolled, c.portentUsed the places of the ones used (the player
   taps a die once it's used). Nothing applies them to a roll: the
   window says how and when. */
export function rollPortent(c){
  if(!school(c, "School of Divination")) return null;
  c.portent = [];
  for(var i = 0; i < portentCount(c); i++) c.portent.push(Math.floor(Math.random() * 20) + 1);
  delete c.portentUsed;
  syncPortentUses(c);
  return c.portent;
}
/* A long rest: the unused rolls are lost, new ones wait to be rolled.
   True for a diviner (the rest's note says so). */
export function portentOnLongRest(c){
  delete c.portent;
  delete c.portentUsed;
  delete c.portentReady; // (a die set aside, from before the window)
  return !!school(c, "School of Divination");
}
/* The dice as shown: [{n, used}], or null before they're rolled. */
export function portentDice(c){
  if(!Array.isArray(c.portent)) return null;
  var used = c.portentUsed || [];
  return c.portent.map(function(n, i){ return {n: n, used: used.indexOf(i)!==-1}; });
}
/* Tap a die: used, or not used after all. The row's dots follow. */
export function togglePortentUsed(c, index){
  if(!Array.isArray(c.portent) || c.portent[index]==null) return;
  var used = (c.portentUsed || []).slice(), at = used.indexOf(index);
  if(at!==-1) used.splice(at, 1); else used.push(index);
  if(used.length) c.portentUsed = used; else delete c.portentUsed;
  syncPortentUses(c);
}
/* The uses spent: the dice used, plus any a save from before this
   window took off the list. */
function syncPortentUses(c){
  var key = "Wizard:portent", left = (c.portent || []).length - (c.portentUsed || []).length;
  var spent = Math.max(0, portentCount(c) - left);
  if(!c.resourcesUsed) c.resourcesUsed = {};
  if(spent) c.resourcesUsed[key] = spent; else delete c.resourcesUsed[key];
}
/* Expert Divination: a divination spell cast with a level 2+ slot gives
   back one spent slot of a lower level, level 5 at most. For each slot
   level the spell could have used (2 and up, of the ones you have), the
   spent slots it could give back: [{cast, regain: [levels]}], only the
   levels with something to regain. */
export function expertDivinationChoices(c){
  var slots = (c.spellcasting && c.spellcasting.slots) || {}, out = [];
  for(var cast = 2; cast <= 9; cast++){
    if(!slots[cast] || !(Number(slots[cast].max) > 0)) continue;
    var regain = [];
    for(var l = 1; l < cast && l <= 5; l++){
      if(slots[l] && (Number(slots[l].used)||0) > 0) regain.push(l);
    }
    if(regain.length) out.push({cast: cast, regain: regain});
  }
  return out;
}

/* ---- Order of Scribes ---- */
/* Master Scrivener (Scribes 10): the scroll is an Inventory item
   (`scrivener`: the spell, `scrivenerLevel`: one higher than its own).
   Writing a new one replaces the old. Spends the day's use. */
export function writeScroll(c, spell, level){
  c.inventory = (c.inventory||[]).filter(function(i){ return !(i && i.scrivener); });
  var as = level + 1;
  c.inventory.push({name: "Scroll of " + spell, qty: 1, weight: 0, scrivener: spell, scrivenerLevel: as,
    notes: "Master Scrivener: cast as a " + (as===2 ? "2nd" : "3rd") + "-level spell. Only you can read it, and it vanishes at your next long rest."});
  spendResource(c, "Wizard:master_scrivener", 1);
  return c.inventory[c.inventory.length - 1];
}
/* Cast from it: the spell leaves the scroll, and the scroll goes. */
export function readScroll(c, item){
  var i = (c.inventory||[]).indexOf(item);
  if(i===-1 || !item.scrivener) return false;
  c.inventory.splice(i, 1);
  return true;
}
/* A long rest: an unread scroll's spell vanishes. The names gone. */
export function scrollsOnLongRest(c){
  var gone = (c.inventory||[]).filter(function(i){ return i && i.scrivener; }).map(function(i){ return i.name; });
  if(gone.length) c.inventory = c.inventory.filter(function(i){ return !(i && i.scrivener); });
  return gone;
}
/* One with the Word (Scribes 14): while the book's mind is out, a reaction
   that prevents all the damage you take. */
export function oneWithTheWordReady(c){
  return school(c, "Order of Scribes") >= 14 && effectOn(c, "manifest_mind") && resourceLeft(c, "Wizard:one_with_the_word") > 0;
}

/* ---- Conjuration ---- */
/* Benign Transposition (Conjuration 6): back after a long rest, or after
   casting a conjuration spell of 1st level or higher. False when it
   wasn't spent. */
export function transpositionBack(c){
  var key = "Wizard:benign_transposition";
  if(!c.resourcesUsed || !(Number(c.resourcesUsed[key]) > 0)) return false;
  c.resourcesUsed[key] = 0;
  return true;
}

/* ---- Necromancy ---- */
export function grimHarvest(level, necromancy){
  return level * (necromancy ? 3 : 2);
}
/* Inured to Undeath (Necromancy 10): "your hit point maximum can't be
   reduced", so exhaustion's halving doesn't touch it either. */
export function hpMaxLocked(c){
  return school(c, "School of Necromancy") >= 10;
}

/* ---- Bladesinging ---- */
/* Song of Defense (Bladesinging 10): while the Bladesong is on, when you
   take damage you can use your reaction and spend a spell slot to take
   five times its level less. The slots it can use (spellSlotsLeft's
   shape), none without it. */
export function songOfDefenseSlots(c){
  if(school(c, "Bladesinging") < 10 || !effectOn(c, "bladesong")) return [];
  return spellSlotsLeft(c);
}

/* ---- War Magic ---- */
/* Durable Magic (War Magic 10): +2 to AC and every save while you're
   concentrating (on a spell, or an effect that needs it as a spell does). */
export function durableMagicOn(c){
  return school(c, "War Magic") >= 10 && !!concentratingOn(c);
}
export function hasArcaneDeflection(c){
  return school(c, "War Magic") >= 2;
}
export function deflectingShroud(c){
  var lv = school(c, "War Magic");
  return lv >= 14 ? Math.floor(lv / 2) : 0;
}
export function powerSurgeDamage(c){
  return Math.floor(wizardLevel(c) / 2);
}
/* Surges: exactly one after a long rest, and one after a short rest with none. */
export function surgesOnRest(c, kind, max){
  var key = "Wizard:power_surges";
  if(!school(c, "War Magic") || wizardLevel(c) < 6) return;
  if(!c.resourcesUsed) c.resourcesUsed = {};
  if(kind==="long" || (Number(c.resourcesUsed[key])||0) >= max) c.resourcesUsed[key] = Math.max(0, max - 1);
}

/* ---- Transmutation ---- */
/* Shapechanger (Transmutation 10): Polymorph on yourself without a spell
   slot, into a beast of challenge rating 1 or lower, once per short or
   long rest. The beast's hit points and all its scores (mental ones too),
   no speech or spells, and your concentration, as the spell needs. It
   rides on the Wild Shape card: c.wildShape = {form, max, normal,
   polymorph: true}, and c.concentration = {name: "Polymorph", shape: true}. */
function crNumber(cr){
  var p = String(cr).split("/");
  return p.length===2 ? Number(p[0]) / Number(p[1]) : Number(cr);
}
export function shapechangerForms(c){
  if(school(c, "School of Transmutation") < 10) return [];
  return WILD_SHAPE_FORMS.filter(function(f){ return WILD_SHAPE_ELEMENTALS.indexOf(f.name)===-1 && crNumber(f.cr) <= 1; });
}
/* Why it can't be used now, or "". */
export function shapechangeProblem(c){
  if(c.wildShape) return "You're already in another form.";
  if(resourceLeft(c, "Wizard:shapechanger") <= 0) return "Used: it comes back after a short or long rest.";
  return "";
}
/* Become the beast: the use is spent and Polymorph takes your
   concentration (what you held ends: its label, or ""). Null if it can't. */
export function startShapechange(c, name){
  var form = shapechangerForms(c).find(function(f){ return f.name===name; });
  if(!form || shapechangeProblem(c)) return null;
  spendResource(c, "Wizard:shapechanger", 1);
  var ended = startConcentration(c, "Polymorph", {shape: true});
  if(!c.hp) c.hp = {max: 0, current: 0, temp: 0};
  c.wildShape = {form: name, max: form.hp, normal: Number(c.hp.current)||0, polymorph: true};
  c.hp.current = form.hp;
  return {ended: ended};
}
export var STONE_BENEFITS = ["Darkvision", "Speed", "CON saves", "Acid", "Cold", "Fire", "Lightning", "Thunder"];
/* The benefit of the stone you carry, or "". */
export function stoneBenefit(c){
  return school(c, "School of Transmutation") >= 6 ? c.stoneBenefit || "" : "";
}
export function consumeStone(c){
  delete c.stoneBenefit;
  c.stoneGone = true;
}

/* ---- Chronurgy ---- */
export function chronalShiftLeft(c){
  return Math.max(0, resourceLeft(c, "Wizard:chronal_shift"));
}
/* Convergent Future (Chronurgy 14): a reaction that decides a roll (the
   lowest number that succeeds, or one less), for a level of exhaustion
   that only a long rest removes. No limit but the exhaustion. */
export function hasConvergentFuture(c){
  return school(c, "Chronurgy Magic") >= 14;
}
/* Pays for it: the new exhaustion level. */
export function convergeFuture(c){
  c.exhaustion = Math.min(6, (Number(c.exhaustion)||0) + 1);
  return c.exhaustion;
}
