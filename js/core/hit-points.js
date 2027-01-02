/* ---------------- Hit points: damage and healing ----------------
   What taking damage, healing and spending a hit die do to a character,
   step by step in the rules' order. The HP card on the Vitals tab calls
   these, then saves and draws; nothing here touches the page. */
import { clamp, mod, totalLevel } from "./basics.js";
import { maxHp } from "./vitals.js";
import { wardAbsorb } from "./wizard.js";
import { wildShapeDamage } from "./druid.js";
import { rageAtZero, endAllEffects, concentratingOn, concentrationLabel } from "./effects.js";
import { concentrationDc, damageCantBreak } from "./concentration.js";
import { addCondition } from "./conditions.js";
import { spendHitDie, hitDieHealing } from "./character-resources.js";
import { abilityScore } from "./ability-scores.js";
import { vesselHitDieBonus, useVesselBonus } from "./warlock.js";
import { applyFeatPicks, revertFeatPicks } from "./feat-picks.js";

/* Take n damage. What happened, for the HP card:
   {reached: "ward" (the Arcane Ward soaked all of it), "form" (a Wild
     Shape form took it and holds) or "you",
    turnedBack: a Wild Shape form dropped to 0 and ended,
    carried: the damage that then went on to you,
    wentDown: you dropped to 0 hit points,
    concentration: {name, dc} when you're concentrating and must save to
      keep it (each time you take damage), or {name, dc: 0, safe: the
      feature} when the damage can't break it (Focused Conjuration),
    concentrationEnded: what dropping to 0 hit points ended ("Concentration
      on Bless")}. */
export function takeDamage(c, n){
  var out = {reached: "you", turnedBack: false, carried: 0, wentDown: false};
  if(n <= 0) return out;
  // Arcane Ward: it takes the damage first (all of it: you took none).
  n = wardAbsorb(c, n);
  if(n <= 0){ out.reached = "ward"; return out; }
  // Concentration: a save for the damage you take (temporary hit points
  // or a Wild Shape form taking it still counts).
  var held = concentratingOn(c);
  if(held){
    var safe = damageCantBreak(c);
    out.concentration = {name: held.name, dc: safe ? 0 : concentrationDc(c, n)};
    if(safe) out.concentration.safe = safe;
  }
  var temp = Number(c.hp.temp) || 0;
  if(temp > 0){
    var absorbed = Math.min(temp, n);
    c.hp.temp = temp - absorbed;
    n -= absorbed;
  }
  // Wild Shape: the form takes it. At 0 hit points you turn back, and
  // what's left carries over.
  if(c.wildShape && !c.wildShape.own){
    n = wildShapeDamage(c, n);
    if(n < 0){ out.reached = "form"; return out; }
    out.turnedBack = true;
    out.carried = n || 0; // (-0 when the form took exactly all of it)
  }
  var wasUp = (Number(c.hp.current)||0) > 0;
  c.hp.current = Math.max(0, (Number(c.hp.current)||0) - n);
  out.wentDown = wasUp && c.hp.current === 0;
  // Dropping to 0 HP: unconscious (worked out from the HP) and prone.
  // (Relentless Rage's save waiting, or Rage Beyond Death: the rage holds.)
  if(out.wentDown){
    c.deathSaves = {success:0, fail:0};
    delete c.extraTurn; // a new fall: Strength Before Death can be used again (if a use is left)
    if(!rageAtZero(c)){ endAllEffects(c, true); addCondition(c, "prone"); }
  }
  // (Unconscious: it ended, no save.)
  if(held && !concentratingOn(c)){
    delete out.concentration;
    out.concentrationEnded = concentrationLabel(held);
  }
  return out;
}

/* Heal n hit points, never past the maximum. */
export function healHp(c, n){
  if(n <= 0) return;
  c.hp.current = clamp((Number(c.hp.current)||0) + n, 0, maxHp(c));
}

/* Spend a hit die of that size and heal what it rolls. `roll` is for
   tests (sides -> 1..sides). null when none of that size is left, or
   {die, roll, conMod, healed, vessel: Sanctuary Vessel's bonus in it
    (the first die of a stay only), durable: Durable raised it to its minimum}. */
export function spendHitDieToHeal(c, size, roll){
  var die = spendHitDie(c, size);
  if(!die) return null;
  var conMod = mod(abilityScore(c, "con"));
  var rolled = roll ? roll(die) : Math.floor(Math.random()*die)+1;
  var vessel = vesselHitDieBonus(c);
  var healed = hitDieHealing(c, rolled);
  useVesselBonus(c);
  c.hp.current = clamp(c.hp.current+healed, 0, maxHp(c));
  return {die: die, roll: rolled, conMod: conMod, healed: healed, vessel: vessel, durable: healed - vessel > Math.max(1, rolled+conMod)};
}

/* ---- A feat's Constitution ----
   Raising CON enough to change its modifier changes the hit point maximum
   by 1 for every level. The wizard and the level-up work that into the hit
   points themselves. A feat added or removed on the sheet does it here.
   Undo takes off what the level-up's record says it gave (its hpGain), so
   the records are kept as if the feat had been there all along (shareLevels).
   A feat that no level-up gave remembers it as applied.conHp = {mod, level}:
   the modifier it raised, and the level from which the records have it.
   (Feats added on the sheet before 2027-01-01 and the older wizard's have
   none, so removing one leaves the hit points its player set by hand.) */
function conMod(c){ return mod(Number(c.abilities.con)||10); }
/* The maximum by n, and the hit points you have with it. 0 hit points stay
   0, and a Wild Shape form's are its own. */
function changeMaxHp(c, n){
  c.hp.max = Math.max(1, (Number(c.hp.max)||1) + n);
  if(c.wildShape && !c.wildShape.own) return;
  var cur = Number(c.hp.current)||0;
  c.hp.current = Math.min(n > 0 && cur > 0 ? cur + n : cur, maxHp(c));
}
function conRaised(feat){ return (feat && feat.applied && feat.applied.abilities && feat.applied.abilities.con) || 0; }
/* What of the modifier the feat makes up. */
function conModFrom(c, feat){ return conMod(c) - mod((Number(c.abilities.con)||10) - conRaised(feat)); }
/* The level-up that gave the feat, if one did. */
function levelUpOf(c, feat){
  return (c.levelHistory||[]).find(function(r){ return !!feat.id && (r.featId===feat.id || r.bonusFeatId===feat.id); });
}
/* Whether the feat's Constitution is known to be in the hit points. */
function hpCounted(c, feat){ return conRaised(feat) > 0 && !!(feat.applied.conHp || levelUpOf(c, feat)); }
/* Puts the feat's part in the records of the levels it was there for (way
   1) or takes it out (-1), while its Constitution is on the sheet. From the
   last level back, with the Constitution before and after each one. */
function shareLevels(c, feat, way){
  if(!hpCounted(c, feat)) return;
  var raised = conRaised(feat), own = levelUpOf(c, feat), note = feat.applied.conHp;
  var history = c.levelHistory||[], level = totalLevel(c), after = Number(c.abilities.con)||10;
  for(var i = history.length - 1; i >= 0 && level > (note ? note.level : 1); i--, level--){
    var r = history[i], before = after - ((r.asi && r.asi.con) || 0);
    (c.feats||[]).forEach(function(f){ if(levelUpOf(c, f)===r) before -= conRaised(f); });
    var gave = mod(after) * level - mod(before) * (level - 1);
    var without = mod(after - raised) * level - mod(r===own ? before : before - raised) * (level - 1);
    r.hpGain = (Number(r.hpGain)||0) + way * (gave - without);
    if(r===own) return;
    after = before;
  }
}
/* applyFeatPicks for a feat added on the sheet, or a level-up's whose picks
   are finished there. The hit points it gave. */
export function giveFeatPicks(c, feat, picks){
  var was = conMod(c), unknown = conRaised(feat) > 0 && !hpCounted(c, feat);
  shareLevels(c, feat, -1);
  applyFeatPicks(c, feat, picks);
  var gain = (conMod(c) - was) * totalLevel(c);
  if(gain) changeMaxHp(c, gain);
  if(conRaised(feat) && !unknown){
    if(!levelUpOf(c, feat)) feat.applied.conHp = {mod: conModFrom(c, feat), level: Math.max(1, totalLevel(c) - (c.levelHistory||[]).length)};
    shareLevels(c, feat, 1);
  }
  return gain;
}
/* The wizard's feats, once their Constitution is in the hit points. */
export function noteFeatHp(c){
  (c.feats||[]).forEach(function(f){ if(conRaised(f)) f.applied.conHp = {mod: conModFrom(c, f), level: totalLevel(c)}; });
}
/* The hit points removing this feat takes back. */
export function featHpBack(c, feat){ return hpCounted(c, feat) ? conModFrom(c, feat) * totalLevel(c) : 0; }
/* revertFeatPicks for a feat removed on the sheet. */
export function takeFeatBack(c, feat){
  var back = featHpBack(c, feat);
  shareLevels(c, feat, -1);
  revertFeatPicks(c, feat);
  if(back) changeMaxHp(c, -back);
}
/* A level undone that a feat isn't in the record of (one added on the sheet
   on 2027-01-01, before they had it): its part goes here. */
export function featHpOnUndo(c){
  var level = totalLevel(c), off = 0;
  (c.feats||[]).forEach(function(f){
    var h = f.applied && f.applied.conHp;
    if(!h || !(h.level > level)) return;
    off += h.mod * (h.level - level);
    h.level = level;
  });
  if(off) c.hp.max = Math.max(1, (Number(c.hp.max)||1) - off);
}
