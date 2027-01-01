/* ---------------- Smite spells ----------------
   The smite spells a character has ready (Searing, Thunderous, Wrathful,
   Branding or Shining, Blinding, Staggering, Banishing), for the Smite
   sheet beside Divine Smite (js/render/panels/paladin.js). Numbers from
   js/data/smites.js.

   Each spell follows its own edition: the 2024 one when the character
   reads 2024 spells and it has a 2024 version, else the 2014 one (Branding
   Smite stays 2014; Shining Smite is 2024 only).
     2014: cast first (a bonus action), the spell waits for the next hit:
           armSmite. c.smite = {name, level, edition, hit: false} shows a
           "ready" chip on the weapon cards; landSmite rolls it on the hit.
     2024: cast right after a hit (a bonus action): castSmiteNow.
   A spell whose effect lasts (lasts) keeps c.smite with hit: true as a
   reminder until it's ended (endSmite) or a rest. One at a time: they're
   concentration spells (2024 Searing and Wrathful Smite aren't, but a new
   smite replaces the reminder all the same).

   Kept out of helpers.js (it reads spells-known.js, which reads helpers). */
import { SMITE_SPELLS } from "../data/smites.js";
import { characterSpellEdition } from "./spell-edition.js";
import { spellSlotsLeft, spendSpellSlot, startConcentration } from "./effects.js";
import { featureSpells } from "./spell-grants.js";
import { spellNeedsPreparing } from "./spells-known.js";

/* The spell's numbers for this character, or null if it isn't a smite
   spell: {name, edition, level, dice, per, type, weapon, after, lasts, burn}. */
export function smiteSpellDef(c, name){
  var ed = characterSpellEdition(c);
  var pick = (ed==="2024" && SMITE_SPELLS["2024"][name]) ? "2024" : SMITE_SPELLS["2014"][name] ? "2014" : SMITE_SPELLS["2024"][name] ? "2024" : "";
  return pick ? Object.assign({name: name, edition: pick}, SMITE_SPELLS[pick][name]) : null;
}
/* The smite spells the character can cast now: prepared or known on the
   Spells tab, or always prepared by a feature (an oath's spells). Lowest
   level first. */
export function characterSmiteSpells(c){
  var names = [];
  (c.spells||[]).forEach(function(sp){
    if(sp && (sp.prepared || !spellNeedsPreparing(c, sp))) names.push(sp.name);
  });
  featureSpells(c).forEach(function(fs){
    if(fs.kind==="prepared" || fs.kind==="known") names.push(fs.name);
  });
  var seen = {};
  return names.filter(function(n){
    if(seen[n]) return false;
    seen[n] = true;
    return true;
  }).map(function(n){ return smiteSpellDef(c, n); }).filter(Boolean).sort(function(a, b){
    return a.level - b.level || (a.name < b.name ? -1 : 1);
  });
}
/* Whether the spell works with this attack: most need a melee weapon
   attack, Branding and Banishing Smite any weapon attack. */
export function smiteFits(def, ranged){
  return !ranged || def.weapon==="any";
}
/* How many dice it rolls cast with a slot of `slotLevel`, doubled on a
   critical hit. */
export function smiteSpellDice(def, slotLevel, crit){
  var n = def.dice[0] + (def.per || 0) * Math.max(0, (slotLevel || def.level) - def.level);
  return crit ? 2 * n : n;
}
/* The burn's dice at the start of each of its turns (Searing Smite), or 0. */
export function smiteBurnDice(def, slotLevel){
  return def.burn ? def.burn.dice[0] + (def.burn.per || 0) * Math.max(0, (slotLevel || def.level) - def.level) : 0;
}
/* The slots that can cast it: its level or higher. */
export function smiteSpellSlots(c, def){
  return spellSlotsLeft(c).filter(function(s){ return s.level >= def.level; });
}
/* A new smite in c.smite. One that needs concentration takes it over
   (what you held ends: its label, or ""). One that doesn't leaves your
   concentration alone, but a smite you were concentrating on is no longer
   the one in c.smite. */
function placeSmite(c, def, smite){
  var ended = "";
  if(def.conc) ended = startConcentration(c, def.name, {smite: true});
  else if(c.concentration && c.concentration.smite) delete c.concentration.smite;
  if(smite) c.smite = smite;
  else delete c.smite;
  return ended;
}
/* Cast before the attack (2014): the slot is spent, and the next hit
   rolls it. A smite already waiting or lasting ends (concentration).
   What your concentration was on before, if it ended, or "". */
export function armSmite(c, def, slot){
  spendSpellSlot(c, slot);
  return placeSmite(c, def, {name: def.name, level: slot.level, edition: def.edition, hit: false});
}
/* The smite waiting for a hit or still lasting: {def, level, hit}, or null. */
export function activeSmite(c){
  var s = c.smite;
  var def = s && s.name ? smiteSpellDef(c, s.name) : null;
  if(!def) return null;
  if(s.edition && SMITE_SPELLS[s.edition] && SMITE_SPELLS[s.edition][s.name]) def = Object.assign({name: s.name, edition: s.edition}, SMITE_SPELLS[s.edition][s.name]);
  return {def: def, level: Number(s.level) || def.level, hit: !!s.hit};
}
/* The armed smite (not yet hit), or null. */
export function armedSmite(c){
  var a = activeSmite(c);
  return a && !a.hit ? a : null;
}
/* The hit lands: what to roll ({qty, die, type, def, level}), and the
   smite becomes a reminder if its effect lasts, or ends. Null if none is
   armed. */
export function landSmite(c, crit){
  var a = armedSmite(c);
  if(!a) return null;
  if(a.def.lasts) c.smite.hit = true;
  else endSmite(c);
  return {qty: smiteSpellDice(a.def, a.level, crit), die: a.def.dice[1], type: a.def.type, def: a.def, level: a.level};
}
/* Cast right after a hit (2024): the slot is spent; what to roll (and
   ended: what your concentration was on, if Shining or Banishing Smite
   ended it). */
export function castSmiteNow(c, def, slot, crit){
  spendSpellSlot(c, slot);
  var ended = def.lasts ? placeSmite(c, def, {name: def.name, level: slot.level, edition: def.edition, hit: true}) : "";
  return {qty: smiteSpellDice(def, slot.level, crit), die: def.dice[1], type: def.type, def: def, level: slot.level, ended: ended};
}
/* Cast without a slot (a Zariel tiefling's own): like the two above, a 2014
   one waits for the next hit and a 2024 one goes on the hit just made.
   {ended, text: what to do now}. */
export function castSmiteFree(c, def, level){
  var now = def.edition==="2024";
  var ended = !now || def.lasts ? placeSmite(c, def, {name: def.name, level: level, edition: def.edition, hit: now}) : "";
  return {ended: ended, text: now ? "Add " + smiteSpellDice(def, level) + "d" + def.dice[1] + " " + def.type + " damage to the hit." : "It goes on your next hit."};
}
/* The spell ends (concentration broken, the target saved, a minute), and
   your concentration on it with it. */
export function endSmite(c){
  if(c.smite && c.concentration && c.concentration.smite) delete c.concentration;
  delete c.smite;
}
/* "Fire" for "fire": the roll label's damage type. */
export function smiteTypeLabel(def){
  return def.type.charAt(0).toUpperCase() + def.type.slice(1);
}
