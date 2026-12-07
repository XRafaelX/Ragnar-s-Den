/* ---------------- Ability scores in effect ----------------
   c.abilities holds the character's own scores (what the creation wizard,
   level-ups, feats and the Abilities tab's arrows change). Magic items
   that work (carried, attuned if they need it) change the scores used for
   everything else: `setScore` makes a score that number unless it's
   already higher (Gauntlets of Ogre Power: STR 19, a Belt of Giant
   Strength), `raiseScore` adds to it, to a maximum of 20 (an Ioun Stone
   of Agility's +2 DEX). A druid's Wild Shape form replaces STR, DEX and CON
   (c.wildShape). Polymorph (a transmuter's Shapechanger) replaces all six,
   from the Monster Manual's numbers, and the gear melded into the form
   does nothing. Reads only data, so any module can use it. */
import { MAGIC_ITEM_DATA } from "../data/magic-items.js";
import { wildShapeForm } from "../data/wild-shapes.js";
import { MONSTER_DATA } from "../data/monsters.js";

var KEYS = ["str", "dex", "con", "int", "wis", "cha"];

export function baseScore(c, key){
  return Number(c && c.abilities && c.abilities[key]) || 10;
}
/* The carried items that change scores, as {name, def}. */
function scoreItems(c){
  return ((c && c.inventory) || []).map(function(i){
    var d = i.magicItem && MAGIC_ITEM_DATA[i.magicItem];
    if(!d || !(d.setScore || d.raiseScore) || (d.attunement && !i.attuned)) return null;
    return {name: i.magicItem, def: d};
  }).filter(Boolean);
}
/* One score in effect, and which items made it so: {score, base, sources}. */
export function abilityScoreDetail(c, key){
  var poly = !!(c && c.wildShape && c.wildShape.polymorph);
  var form = c && c.wildShape && (key==="str" || key==="dex" || key==="con") ? wildShapeForm(c.wildShape.form) : null;
  var base = baseScore(c, key), score = form ? form[key] : base, sources = form ? [form.name] : [];
  var beast = poly && !form ? MONSTER_DATA[c.wildShape.form] : null;
  if(beast && beast[key]!=null){ score = beast[key]; sources = [c.wildShape.form]; }
  if(poly) return {score: score, base: base, sources: sources};
  scoreItems(c).forEach(function(x){
    var add = x.def.raiseScore && x.def.raiseScore[key];
    if(add && score < 20){ score = Math.min(20, score + add); sources.push(x.name); }
  });
  scoreItems(c).forEach(function(x){
    var set = x.def.setScore && x.def.setScore[key];
    if(set && set > score){ score = set; sources = [x.name]; }
  });
  return {score: score, base: base, sources: sources};
}
export function abilityScore(c, key){ return abilityScoreDetail(c, key).score; }
/* All six, {str: n, ...}. */
export function abilityScores(c){
  var out = {};
  KEYS.forEach(function(k){ out[k] = abilityScore(c, k); });
  return out;
}
