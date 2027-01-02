/* ---------------- Monk on the Vitals tab ----------------
   What the Ki (Focus) row offers under its name: a button for everything ki
   can pay for, and Tasha's Quickened Healing. */
import { save } from "../../core/state.js";
import { kiActions, kiActionProblem, payKiAction, kiWord, quickenedHealing, clamp, maxHp, fmtMod } from "../../core/helpers.js";
import { renderAll } from "../sheet.js";
import { makeDiceSvg } from "../../ui/svg-icons.js";
import { performRoll, logRoll } from "../../dice/dice.js";
import { showActionToast } from "../../ui/toast.js";
import { rollAttack } from "./sheet-rolls.js";
import { spendRow } from "./spend-buttons.js";
import { concentrateOnCast } from "../../core/cast.js";

export function monkResourceRow(c, r, ctx){
  if(r.key!=="Monk:ki") return null;
  var row = kiRow(c), qh = quickenedHealing(c);
  if(row && qh) row.appendChild(quickenedHealingButton(c, r, ctx.remaining, qh));
  return row;
}

/* A button for each thing the monk's ki can pay for (spend-buttons.js).
   Actions of one group (Shadow Arts' spells, the sizes of a Searing Arc
   Strike) share a button. */
function kiRow(c){
  var word = kiWord(c);
  return spendRow({actions: kiActions(c),
    problem: function(a){ return kiActionProblem(c, a); },
    cost: function(a){ return a.useKey && a.freeUse ? {short: "1 use", long: "1 use"} : a.cost ? {short: String(a.cost), long: a.cost + " " + word} : {short: "free", long: "free"}; },
    sheet: function(a){ return a.group ? {button: a.group, title: a.group} : null; },
    spend: function(a){ spendKi(c, a, word); }});
}
/* Pay for it and roll its dice, if it has any. */
function spendKi(c, a, word){
  var paid = a.useKey && a.freeUse ? "1 use" : a.cost ? a.cost + " " + word : "";
  if(!payKiAction(c, a)) return;
  var name = (a.group ? a.group + ": " : "") + a.name;
  var ended = a.spell ? concentrateOnCast(c, a.spell) : "", ends = ended ? " " + ended + " ends." : "";
  if(a.log) logRoll(name, a.log + (paid ? " (" + paid + ")" : "") + ends);
  save(); renderAll();
  // (The dice take the place of the message below.)
  if(ended && a.roll) showActionToast(ended + " ends: " + a.spell + " needs your concentration.");
  // A roll that gives temporary hit points (Heightened Focus): the
  // higher of what you have and the roll, as they don't stack.
  if(a.roll && a.roll.temp) performRoll(a.roll.die, a.roll.qty, a.roll.bonus, "none", a.roll.label, {onResult: function(r){
    if(r.total > (Number(c.hp.temp)||0)){ c.hp.temp = r.total; save(); renderAll(); }
  }});
  else if(a.roll) performRoll(a.roll.die, a.roll.qty, a.roll.bonus, "none", a.roll.label);
  // (A caught missile thrown back: an attack, its damage offered on a hit.)
  else if(a.attack) rollAttack(c, a.attack.bonus, "none", a.attack.hit.label + ": Attack", Object.assign({}, a.attack.hit));
  else showActionToast(a.toast ? a.toast : a.sharpen ? a.sharpen.name + " sharpened: +" + a.sharpen.bonus + " to attack and damage for 1 minute."
    : a.temp ? a.name + ": " + a.log
    : (a.group ? a.group + " (" + a.name + ")" : a.name) + ": " + (paid ? paid + " spent" : "no " + word + " needed") + (ends && "." + ends));
}

/* Quickened Healing (Tasha's, monk 4): 2 ki for a Martial Arts die
   plus the proficiency bonus of healing. */
function quickenedHealingButton(c, r, remaining, qh){
  var healBtn = document.createElement("button");
  healBtn.type = "button"; healBtn.className = "btn small inv-roll-btn res-roll-btn";
  healBtn.innerHTML = makeDiceSvg();
  healBtn.appendChild(document.createTextNode("Quickened Healing · " + qh.cost));
  healBtn.setAttribute("aria-label", "Quickened Healing · " + qh.cost + " ki");
  var atFull = (Number(c.hp.current)||0) >= maxHp(c);
  healBtn.disabled = remaining < qh.cost || atFull;
  healBtn.title = remaining < qh.cost ? "Not enough ki left" : atFull ? "You're at full hit points"
    : "Action: spend " + qh.cost + " ki and heal 1d" + qh.die + " + " + qh.bonus;
  healBtn.addEventListener("click", function(){
    var roll = Math.floor(Math.random()*qh.die)+1, healed = roll + qh.bonus;
    c.hp.current = clamp((Number(c.hp.current)||0) + healed, 0, maxHp(c));
    c.resourcesUsed[r.key] = r.used + qh.cost;
    logRoll("Quickened Healing (1d" + qh.die + fmtMod(qh.bonus) + ")", roll + " " + fmtMod(qh.bonus) + " = " + healed + " HP healed (" + qh.cost + " ki)");
    save(); renderAll();
  });
  return healBtn;
}
