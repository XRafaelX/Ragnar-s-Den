/* ---------------- Concentration: the save ----------------
   What you're concentrating on lives in js/core/effects.js (one at a
   time, ended by 0 HP, being incapacitated, a long rest or a rage). This
   is the save when you take damage: Constitution, DC 10 or half the damage
   (rounded down), whichever is higher, 30 at most on the 2024 rules
   (PHB p. 203, the PHB 2024's Rules Glossary). */
import { concentratingOn, effectOn, bladesongBonus } from "./effects.js";
import { computeSave } from "./vitals.js";
import { saveRollMode, advantagesFor } from "./checks.js";
import { combineRolls } from "./basics.js";
import { classLevelOf } from "./class-features.js";
import { characterSpellEdition } from "./spell-edition.js";
import { SPELL_DATA, catalogSpellName } from "../data/spells.js";

export function concentrationDc(c, damage){
  var dc = Math.max(10, Math.floor((Number(damage)||0) / 2));
  return characterSpellEdition(c)==="2024" ? Math.min(30, dc) : dc;
}
/* Focused Conjuration (Conjuration 10): taking damage can't break your
   concentration on a conjuration spell. The feature's name, or "". */
export function damageCantBreak(c){
  var k = concentratingOn(c);
  if(!k || k.effect || k.smite) return "";
  var d = SPELL_DATA[catalogSpellName(k.name)];
  return d && d.school==="Conjuration" && classLevelOf(c, "Wizard", "School of Conjuration") >= 10 ? "Focused Conjuration" : "";
}
/* The save as rolled: the CON save, plus the Bladesong's INT, with
   advantage from War Caster or Eldritch Mind (only for concentration) on
   top of the save's own. {bonus, mode, reason, adds: what was added}. */
export function concentrationSaveRoll(c){
  var bonus = computeSave(c, "con").value, adds = [];
  if(effectOn(c, "bladesong")){
    var song = bladesongBonus(c);
    bonus += song;
    adds.push("Bladesong +" + song);
  }
  var adv = advantagesFor(c).filter(function(a){
    return a.on==="save" && a.when && /concentrat/i.test(a.when) && (a.abilities==="all" || (a.abilities||[]).indexOf("con")!==-1);
  }).map(function(a){ return {mode: "adv", reason: a.name}; });
  var roll = combineRolls([saveRollMode(c, "con")].concat(adv));
  return {bonus: bonus, mode: roll.mode, reason: roll.reason, adds: adds};
}
