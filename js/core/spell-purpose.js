/* ---------------- What a character's spell is for ----------------
   The group a spell goes under on the Spells tab, its one short line and
   its timing tag. From js/data/spell-purpose.js for a catalog spell, in
   the edition the screen is showing (js/core/spell-edition.js).
   A homebrew spell has neither: its player picks a purpose in Edit spell
   (sp.purpose, which also moves a catalog spell), and its line is the
   first sentence of its own description. */
import { SPELL_DATA, catalogSpellName } from "../data/spells.js";
import { SPELL_PURPOSES, SPELL_LINES, SPELL_LINES_2024 } from "../data/spell-purpose.js";
import { spellEdition } from "./spell-edition.js";

/* name -> {purpose, line}, for one of the two tables. */
function byName(table){
  var out = Object.create(null);
  Object.keys(table).forEach(function(purpose){
    Object.keys(table[purpose]).forEach(function(name){ out[name] = {purpose: purpose, line: table[purpose][name]}; });
  });
  return out;
}
var LINES = byName(SPELL_LINES), LINES_2024 = byName(SPELL_LINES_2024);

/* {purpose, line} of a catalog spell, or null. */
export function catalogPurpose(name){
  name = catalogSpellName((name||"").trim());
  return (spellEdition()==="2024" && LINES_2024[name]) || LINES[name] || null;
}
export function purposeDef(id){
  return SPELL_PURPOSES.find(function(p){ return p.id===id; }) || null;
}
/* The purpose's id: the player's own pick, else the catalog's, else "other". */
export function spellPurpose(name, sp){
  if(sp && sp.purpose && purposeDef(sp.purpose)) return sp.purpose;
  var known = catalogPurpose(name);
  return known ? known.purpose : "other";
}
/* A text's first sentence, without its full stop. The one after "20 ft." or
   "e.g." doesn't end it. */
var ABBREVIATION = /(^|[\s(])(e\.g|i\.e|etc|vs|ft|lbs?|mins?|hrs?|approx|max|dmg)$/i;
function firstSentence(text){
  var end = /\n|[.!?](?=\s|$)/g, m;
  while((m = end.exec(text))){
    var before = text.slice(0, m.index);
    if(m[0]==="." && m.index < text.length - 1 && ABBREVIATION.test(before)) continue;
    return before.trim() + (/[!?]/.test(m[0]) ? m[0] : "");
  }
  return text;
}
/* The short line. A description the player rewrote speaks for itself. */
export function spellShortLine(name, d){
  var known = catalogPurpose(name), own = ((d && d.summary) || "").trim();
  var book = (SPELL_DATA[catalogSpellName((name||"").trim())] || {}).summary;
  if(known && (!own || own===book)) return known.line;
  return firstSentence(own);
}
/* What a player has to know about when it's cast: {when, label}, or null
   for an ordinary action. "long" is anything slower than a turn. */
export function spellTiming(castingTime){
  var t = castingTime || "";
  if(/bonus action/i.test(t)) return {when: "bonus", label: "Bonus action"};
  if(/reaction/i.test(t)) return {when: "reaction", label: "Reaction"};
  if(/\b(minute|hour)s?\b/i.test(t)) return {when: "long", label: t};
  return null;
}
