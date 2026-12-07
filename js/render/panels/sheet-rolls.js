import { savageFollowUp, joinFollowUp, brawlerRerolls, hasBrawler2024, luckyChoice, luckyRoll } from "../../core/feats-2024.js";
import { save } from "../../core/state.js";
import { weaponMastery, toppleDc } from "../../core/weapon-mastery.js";
import { weaponAbilityMod } from "../../core/equipment.js";
import { isFighter2024, isBarbarian2024, isRogue2024, isPaladin2024 } from "../../core/class-features.js";
import { radiantStrikesName, smiteReady } from "../../core/paladin.js";
import { cunningStrike, surprisingStrikes, deathStrikeDc } from "../../core/rogue-2024.js";
import { openCunningSheet } from "./rogue.js";
import { batteringRoots, fanaticalBonus } from "../../core/barbarian-2024.js";
import { MASTERY_PROPERTIES } from "../../data/weapon-mastery.js";
import { WEAPON_DATA, baseWeaponName } from "../../data/weapons.js";
import { useVex, readyVex, loadedRound, heavyRoundBonus, spendRound, gunslingerHitDice, roundRigged, calibratedSights, pinpointDc, hasIntuition, INTUITION_SKILLS, enchantmentOf, spellcastingAbilities, skillCheck, useSteadyAim, insightfulAttack, hasFocusedAim, kiLeft, spendKi, hasMagicalGuidance, resourceLeft, spendResource, criticalDamage, indomitableMight, fanaticalFocusReady, firearmStats, viciousIntent, hemorrhagingCritical, regainGrit, classLevelOf, magicArrows, reliableTalent, raceCheckD4, effectOn, endEffect, soulknifeDie, sneakAttack, wailsFromTheGrave, attackEndsEffects, isMonkWeaponFor, guidedStrikePool, spendChannel, smiteSlots, hasImprovedSmite, livingLegendOn, mod, fmtMod, foeSlayer, hasStalkersFlurry, hasSupernaturalDefense, rangerHitDice, clericHitDice, druidHitDice, starryDragon, bardHitDice, bardicDie, spendBardic, bladeFlourish, hasPeerlessSkill, silverTongue, tranceOn, useTides, favoredByTheGods, warlockHitDice, spendSpellSlot, chronalShiftLeft, hasArcaneDeflection, deflectingShroud, isMonk2024, kiWord, openHandTechniques, elementalPushDc, hasConvergentFuture, convergeFuture, concentratingOn, endConcentration, restoreConcentration, concentrationLabel, concentrationSaveRoll } from "../../core/helpers.js";
import { flashOfGenius, artificerHitDice } from "../../core/artificer.js";
import { openFlourishSheet } from "./bard.js";
import { abilityScore } from "../../core/ability-scores.js";
import { openSmiteSheet } from "./paladin.js";
import { landArmedSmite } from "./smite-spells.js";
import { armedSmite, smiteFits, smiteSpellDice } from "../../core/smites.js";
import { useNextCheck, weaponBlade, bladeOn, bowBreath } from "../../core/magic-items.js";
import { renderAll } from "../sheet.js";
import { performRoll, logRoll } from "../../dice/dice.js";
import { showActionToast } from "../../ui/toast.js";
import { shadowWalkReroll, livingShadows, insideWound } from "../../core/shadow-stalker.js";

/* ---------------- Attack rolls, ability checks and saves ----------------
   Every attack roll on the sheet (weapons, unarmed strikes, spell
   attacks, the astral arms), ability or skill check and saving throw
   goes through here, for what happens around the roll: Steady Aim's and
   Duality's advantage are used up by it, a total can change (Indomitable
   Might), and the dice tray offers what can still be done with it
   (critical damage after a natural 20, Focused Aim's ki after a miss,
   Magical Guidance's reroll after a failed check, Fanatical Focus's
   after a failed save). */

/* hit (optional) = {qty, die, bonus, melee, label, critMin, item}: the
   attack's damage for its critical hit (on critMin or more, 20 if not
   given), and the weapon (a firearm counts its shots and can misfire). */
export function rollAttack(c, bonus, mode, label, hit){
  var aim = hasFocusedAim(c) || !!(hit && hit.item && magicArrows(c, hit.item)), gun = hit && hit.item && firearmStats(hit.item, c);
  if(hit){ hit.rollMode = mode; hit.attackBonus = bonus; } // (Intuition needs no disadvantage. Living Shadows repeats it.)
  // Encroaching Shadows (Shadow Stalker 9): from inside a wound the attack
  // hits on its own and deals Sneak Attack damage.
  if(hit && !gun && !hit.noDamage && insideWound(c)){
    endEffect(c, "inside_wound");
    save(); renderAll();
    woundHit(c, hit);
    return;
  }
  if(gun && gun.reload) hit.item.shots = (Number(hit.item.shots)||0) + 1;
  // Predicted Critical (Marksman 14): this firearm attack is the one.
  if(gun && effectOn(c, "predicted_critical")){
    hit.predicted = true;
    endEffect(c, "predicted_critical");
  }
  // A Gunslinger class gun fires its loaded round (noted first: the last
  // one unloads the gun).
  var round = gun && gun.set==="gunslinger" && loadedRound(c, hit.item);
  if(round){
    hit.heavyRound = !!heavyRoundBonus(c, hit.item);
    hit.noDamage = round.noDamage;
    spendRound(c, hit.item);
  }
  // Playing Dirty (Outlaw 14): the rigged round flashes instead.
  if(gun && roundRigged(c, hit.item)){
    hit.noDamage = true;
    hit.rigged = true;
    delete hit.item.rigged;
  }
  // Master of the Barrel (gunslinger 20): a firearm's d20 of 9 or lower counts as a 10.
  var barrel = gun && classLevelOf(c, "Gunslinger") >= 20, trance = tranceOn(c);
  performRoll(20, 1, bonus, mode, label, {
    followUp: function(r, seen){ return withLucky(c, mode, bonus, r, attackFollowUp(c, r, aim, hit, seen)); },
    adjust: barrel || trance ? function(r){ return r.natural!=null && r.natural < 10 ? {total: r.total + 10 - r.natural, note: barrel ? "Master of the Barrel" : "Trance of Order"} : null; } : null,
    onResult: gun ? function(r){ firearmResult(c, hit.item, gun, r); } : null
  });
  var ended = attackEndsEffects(c, !!(hit && hit.melee)), tides = useTides(c);
  // (Vex ends with this roll, the one it gave advantage to.)
  var vexed = useVex(c);
  if(useSteadyAim(c) || gun || ended || tides || vexed){ save(); renderAll(); }
}
/* An attack from inside a creature's wound: no d20, the damage straight
   away, then its Sneak Attack (and the clone's attack, Living Shadows). */
function woundHit(c, hit){
  logRoll(hit.label, "Attacked from inside a wound: an automatic hit.");
  var sa = sneakAttack(c);
  performRoll(hit.die, hit.qty, hit.bonus, "none", hit.label + ": Damage (an automatic hit from inside the wound)", {followUp: function(r){
    if(!r) return null;
    var opts = [];
    if(sa) opts.push({label: "Sneak Attack " + sa.dice + "d6", title: "An attack from inside a wound deals Sneak Attack damage", keep: true,
      use: function(){ rollSneak(c, sa.dice, hit.label + ": Sneak Attack"); return {silent: true}; }});
    var clone = cloneAttackOption(c, hit);
    if(clone) opts.push(Object.assign(clone, {keep: true}));
    return {lead: "Inside the wound:", hint: "", options: opts};
  }});
}
/* A firearm's roll (the Gunslinger's rules): at or under its misfire
   score it misfires, and the gun is jammed until repaired. Vicious Intent
   (gunslinger 18): a grit point back on a 19 or 20. */
function firearmResult(c, item, gun, r){
  if(r.natural!=null && r.natural <= gun.misfire){
    item.misfired = true;
    save(); renderAll();
    return;
  }
  if(r.natural >= 19 && viciousIntent(c) && regainGrit(c)){
    logRoll("Vicious Intent", "Regained a grit point.");
    save(); renderAll();
  }
}
/* ability: the check's ability ("str" for a Strength check or Athletics). */
/* opts = {proficient, skill}: whether the check adds the proficiency bonus
   (Reliable Talent, Psi-Bolstered Knack) and which skill it is (Ear for
   Deceit on Insight, Elegant Maneuver on Acrobatics and Athletics). */
export function rollCheck(c, bonus, mode, label, ability, opts){
  opts = opts || {};
  var might = ability==="str" ? indomitableMight(c) : 0;
  var reliable = opts.proficient && reliableTalent(c);
  var trance = tranceOn(c);
  var dragon = ((ability==="int" || ability==="wis") && starryDragon(c)) || silverTongue(c, opts.skill) || trance;
  var mark = raceCheckD4(c, opts.skill); // a Dragonmark's d4
  opts.mode = mode; // (Intuition needs no disadvantage.)
  performRoll(20, 1, bonus, mode, label, {
    followUp: function(r){ return withLucky(c, mode, bonus, r, checkFollowUp(c, r, opts)); },
    adjust: might || reliable || dragon || mark ? function(r){
      var total = r.total, notes = [];
      // Reliable Talent: a d20 of 9 or lower counts as a 10.
      if((reliable || dragon) && r.natural!=null && r.natural < 10){ total += 10 - r.natural; notes.push(reliable ? "Reliable Talent" : trance ? "Trance of Order" : silverTongue(c, opts.skill) ? "Silver Tongue" : "Starry Form: Dragon"); }
      if(mark){ var d4 = Math.floor(Math.random() * 4) + 1; total += d4; notes.push(mark + " +" + d4); }
      if(might && total < might){ total = might; notes.push("Indomitable Might"); }
      return notes.length ? {total: total, note: notes.join(", ")} : null;
    } : null
  });
  var used = useTides(c);
  used = useNextCheck(c) || used;
  // Elegant Maneuver is used up by the Acrobatics or Athletics check.
  if((opts.skill==="Acrobatics" || opts.skill==="Athletics") && effectOn(c, "elegant_maneuver")){ endEffect(c, "elegant_maneuver"); used = true; }
  if(used){ save(); renderAll(); }
}
/* After a check: Magical Guidance's reroll, Stroke of Luck's 20,
   Psi-Bolstered Knack's die (a proficient check), Ear for Deceit's 8
   (Insight). (r is null for the toast's hint.) */
function checkFollowUp(c, r, opts){
  var out = [], lead = "Failed?";
  // Intuition (Marshal 18): a d20 of 9 or lower as a 10, once per turn.
  if(r && r.natural!=null && r.natural < 10 && hasIntuition(c) && INTUITION_SKILLS.indexOf(opts.skill)!==-1 && opts.mode!=="dis" && !(opts.proficient && reliableTalent(c))){
    var low = r.natural;
    out.push({label: "Count it as a 10 (Intuition)", title: "Once per turn, without disadvantage: a d20 of 9 or lower counts as a 10",
      use: function(){ return {bonus: 10 - low, log: "Intuition (the d20 counts as 10)"}; }});
  }
  if(hasMagicalGuidance(c)) out = out.concat(magicalGuidance(c).options);
  // Tactical Mind (2024 fighter 2): a Second Wind for +1d10 on a failed check.
  if(isFighter2024(c) && classLevelOf(c, "Fighter") >= 2 && resourceLeft(c, "Fighter:second_wind") > 0) out.push({label: "+1d10 (Tactical Mind)",
    title: "Spend a use of Second Wind and add 1d10. If the check still fails, get the use back on Vitals.",
    use: function(){
      if(!spendResource(c, "Fighter:second_wind", 1)) return null;
      var tm = Math.floor(Math.random() * 10) + 1;
      save(); renderAll();
      return {bonus: tm, log: "Tactical Mind (if it still fails, the use comes back)"};
    }});
  if(resourceLeft(c, "Warlock:dark_ones_own_luck") > 0) out.push(ownLuckOption(c));
  if(chronalShiftLeft(c) > 0) out.push(chronalOption(c));
  if(hasConvergentFuture(c)) out.push(convergentOption(c));
  if(flashOfGenius(c)) out.push(flashOption(c));
  // Peerless Skill (College of Lore 14): a Bardic Inspiration die on your own check.
  if(hasPeerlessSkill(c)){
    var peerless = bardicDie(c);
    out.push({label: "+1d" + peerless + " (Peerless Skill)", title: "Spend a Bardic Inspiration and add the die",
      use: function(){
        if(!spendBardic(c)) return null;
        var got = Math.floor(Math.random() * peerless) + 1;
        save(); renderAll();
        return {bonus: got, log: "Peerless Skill (rolled " + got + ")"};
      }});
  }
  // (Counted from the d20 as it stands: Reliable Talent may have made a 1 a 10.)
  var counted = r && r.natural!=null ? (opts.proficient && reliableTalent(c) ? Math.max(10, r.natural) : r.natural) : null;
  if(counted!=null && counted < 20 && resourceLeft(c, "Rogue:stroke_of_luck") > 0){
    var nat = counted;
    out.push({label: "Stroke of Luck: a 20", title: "Treat the d20 as a 20 (once per short or long rest)",
      use: function(){
        if(!spendResource(c, "Rogue:stroke_of_luck", 1)) return null;
        save(); renderAll();
        return {bonus: 20 - nat, log: "Stroke of Luck (the d20 counts as 20)"};
      }});
  }
  // Supernatural Defense (Monster Slayer 7): escaping your prey's grapple.
  if((opts.skill==="Athletics" || opts.skill==="Acrobatics") && hasSupernaturalDefense(c)) out.push({label: "+1d6 (Supernatural Defense)", title: "When you're escaping the grapple of your Slayer's Prey target",
    use: function(){ var got = Math.floor(Math.random() * 6) + 1; return {bonus: got, log: "Supernatural Defense (rolled " + got + ")"}; }});
  if(effectOn(c, "emboldening_bond")) out.push({label: "+1d4 (Emboldening Bond)", title: "Once per turn, while a bonded creature is within range",
    use: function(){ var got = Math.floor(Math.random() * 4) + 1; return {bonus: got, log: "Emboldening Bond (rolled " + got + ")"}; }});
  // Draconic Presence (Ascendant Dragon 3): only used up by a success.
  if((opts.skill==="Intimidation" || opts.skill==="Persuasion") && resourceLeft(c, "Monk:draconic_presence") > 0){
    out.push({label: "Draconic Presence: reroll", title: "Reaction: reroll this check. It's only used up if the reroll succeeds: tap it back on Vitals if it didn't.",
      use: function(){
        if(!spendResource(c, "Monk:draconic_presence", 1)) return null;
        save(); renderAll();
        return {reroll: true, log: "Draconic Presence"};
      }});
  }
  var knack = opts.proficient && soulknifeDie(c);
  if(knack && knack.left > 0){
    out.push({label: "+1d" + knack.die + " (Psi-Bolstered Knack)", title: "Roll a Psionic Energy die and add it. Only spend the die if this turns the failure into a success: tap it back on Vitals if it didn't.",
      use: function(){
        var got = Math.floor(Math.random() * knack.die) + 1;
        c.resourcesUsed[knack.key] = knack.used + 1;
        save(); renderAll();
        return {bonus: got, log: "Psi-Bolstered Knack (rolled " + got + ")"};
      }});
  }
  if(opts.skill==="Insight" && r && r.natural!=null && r.natural <= 7 && classLevelOf(c, "Rogue", "Inquisitive") >= 3){
    var n8 = r.natural;
    out.push({label: "Lie check: count it as 8", title: "Ear for Deceit: when you're checking whether a creature is lying, a d20 of 7 or lower counts as 8",
      use: function(){ return {bonus: 8 - n8, log: "Ear for Deceit (the d20 counts as 8)"}; }});
    lead = "";
  }
  if(!out.length) return null;
  // Only Magical Guidance's reroll: named in the lead, as before.
  var onlyGuidance = out.length===1 && /sorcery point/.test(out[0].label);
  return {lead: onlyGuidance ? "Failed? Magical Guidance:" : lead, hint: onlyGuidance ? "Failed? Tap to reroll with Magical Guidance." : "Tap for more options.", options: out};
}
/* ability: the save's ability (Bulwark only helps with INT, WIS and CHA). */
/* onTotal(total): told the total, and again when a follow-up changes it
   (rollConcentrationSave). */
export function rollSave(c, bonus, mode, label, ability, onTotal){
  var strokeSave = isRogue2024(c) && resourceLeft(c, "Rogue:stroke_of_luck") > 0;
  var fanatic = fanaticalFocusReady(c) || strokeSave, indom = resourceLeft(c, "Fighter:indomitable") > 0, diamond = hasDiamondSoul(c), will = resourceLeft(c, "Gunslinger:willpower") > 0;
  var oath = livingLegendOn(c) || hasSupernaturalDefense(c) || effectOn(c, "emboldening_bond") || (ability!=="str" && ability!=="dex" && ability!=="con" && classLevelOf(c, "Paladin", "Oath of the Watchers") >= 15);
  // Indomitable Might (2024): Strength saving throws too.
  var might = ability==="str" && isBarbarian2024(c) ? indomitableMight(c) : 0;
  var dragon = ability==="con" && starryDragon(c), favored = favoredByTheGods(c) || resourceLeft(c, "Warlock:dark_ones_own_luck") > 0 || chronalShiftLeft(c) > 0 || hasConvergentFuture(c) || hasArcaneDeflection(c) || !!flashOfGenius(c), trance = tranceOn(c);
  performRoll(20, 1, bonus, mode, label, {
    followUp: fanatic || indom || diamond || oath || will || dragon || favored || luckyChoice(c, mode) ? function(r){ return withLucky(c, mode, bonus, r, fanatic || indom || diamond || oath || will || dragon || favored ? saveFollowUp(c, ability, r) : null); } : null,
    adjust: trance || might ? function(r){
      var total = r.total, notes = [];
      if(trance && r.natural!=null && r.natural < 10){ total += 10 - r.natural; notes.push("Trance of Order"); }
      if(might && total < might){ total = might; notes.push("Indomitable Might"); }
      return notes.length ? {total: total, note: notes.join(", ")} : null;
    } : null,
    onTotal: onTotal || null
  });
  if(useTides(c)){ save(); renderAll(); }
}
/* A concentration save after taking damage: the CON save with what only
   counts for concentration (js/core/concentration.js). A failure ends it,
   with the effect or smite spell that needed it. A follow-up that makes
   it after all (Lucky, Indomitable, a bonus) puts it back. */
export function rollConcentrationSave(c, dc){
  var held = concentratingOn(c);
  if(!held) return;
  var roll = concentrationSaveRoll(c), lost = null;
  rollSave(c, roll.bonus, roll.mode, "Concentration save (DC " + dc + ")", "con", function(total){
    if(total >= dc){
      if(lost && restoreConcentration(c, lost)){
        lost = null;
        logRoll(concentrationLabel(held), "Kept after all: " + total + " against DC " + dc + ".");
        showActionToast("You keep concentrating on " + held.name + ".");
        save(); renderAll();
      }
      return;
    }
    var now = concentratingOn(c);
    if(lost || !now || now.name!==held.name) return;
    lost = endConcentration(c);
    logRoll(concentrationLabel(held), "Ended: " + total + " against DC " + dc + ".");
    showActionToast(concentrationLabel(held) + " ends: the save failed.", true);
    save(); renderAll();
  });
}
/* After a save: Fanatical Focus (once per rage) and Indomitable (a use;
   a Banneret's Bulwark lets an ally who failed the same INT, WIS or CHA
   save reroll too). Willpower (gunslinger 13): the Wisdom score in
   place of the d20, once per long rest. r: the roll (null for the hint). */
function saveFollowUp(c, ability, r){
  var opts = [];
  if(resourceLeft(c, "Gunslinger:willpower") > 0){
    var wis = abilityScore(c, "wis");
    opts.push({label: "Use Wisdom " + wis + " (Willpower)", title: "Replace the d20 with your Wisdom score (" + wis + "). Once per long rest.",
      use: function(){
        if(!r || r.natural==null || !spendResource(c, "Gunslinger:willpower", 1)) return null;
        save(); renderAll();
        return {bonus: wis - r.natural, log: "Willpower (the d20's " + r.natural + " becomes " + wis + ")"};
      }});
  }
  if(fanaticalFocusReady(c)) opts = opts.concat(fanaticalFocus(c).options);
  // Stroke of Luck (2024): any failed d20 test, so a save too.
  if(r && r.natural!=null && r.natural < 20 && isRogue2024(c) && resourceLeft(c, "Rogue:stroke_of_luck") > 0){
    var nat = r.natural;
    opts.push({label: "Stroke of Luck: a 20", title: "Turn the roll into a 20 (once per short or long rest)",
      use: function(){
        if(!spendResource(c, "Rogue:stroke_of_luck", 1)) return null;
        save(); renderAll();
        return {bonus: 20 - nat, log: "Stroke of Luck (the d20 counts as 20)"};
      }});
  }
  var left = resourceLeft(c, "Fighter:indomitable");
  if(left > 0){
    var bulwark = ["int", "wis", "cha"].indexOf(ability)!==-1 && classLevelOf(c, "Fighter", "Banneret (Purple Dragon Knight)") >= 15;
    // The 2024 fighter's reroll adds the fighter level.
    var indomBonus = isFighter2024(c) ? classLevelOf(c, "Fighter") : 0;
    opts.push({label: (indomBonus ? "Reroll +" + indomBonus : "Reroll") + " (Indomitable, " + left + " left)",
      title: "Reroll this saving throw" + (indomBonus ? " with +" + indomBonus + " (your fighter level)" : "") + ". You must use the new roll." + (bulwark ? " Bulwark: one ally within 60 feet who failed the same save can reroll too." : ""),
      use: function(){
        if(!spendResource(c, "Fighter:indomitable", 1)) return null;
        save(); renderAll();
        return {reroll: true, addModifier: indomBonus, log: "Indomitable" + (bulwark ? " (Bulwark: an ally can reroll too)" : "")};
      }});
  }
  if(hasDiamondSoul(c)){
    // (The 2024 monk's Disciplined Survivor works the same way, for 1 Focus.)
    var soul = isMonk2024(c) ? "Disciplined Survivor, 1 Focus" : "Diamond Soul, 1 ki";
    opts.push({label: "Reroll (" + soul + ")", title: "Spend 1 " + kiWord(c) + " to reroll this saving throw. You must use the new roll.",
      use: function(){
        if(!spendKi(c, 1)) return null;
        save(); renderAll();
        return {reroll: true, log: soul.replace(", ", " (") + ")"};
      }});
  }
  if(livingLegendOn(c)){
    opts.push({label: "Reroll (Living Legend)", title: "Your reaction: reroll this saving throw. You must use the new roll.",
      use: function(){ return {reroll: true, log: "Living Legend"}; }});
  }
  if(effectOn(c, "emboldening_bond")) opts.push({label: "+1d4 (Emboldening Bond)", title: "Once per turn, while a bonded creature is within range",
    use: function(){ var got = Math.floor(Math.random() * 4) + 1; return {bonus: got, log: "Emboldening Bond (rolled " + got + ")"}; }});
  // Supernatural Defense (Monster Slayer 7): your prey forced this save.
  if(hasSupernaturalDefense(c)) opts.push({label: "+1d6 (Supernatural Defense)", title: "When the target of your Slayer's Prey forces this save",
    use: function(){ var got = Math.floor(Math.random() * 6) + 1; return {bonus: got, log: "Supernatural Defense (rolled " + got + ")"}; }});
  if(favoredByTheGods(c)) opts.push(favoredOption(c));
  if(resourceLeft(c, "Warlock:dark_ones_own_luck") > 0) opts.push(ownLuckOption(c));
  if(chronalShiftLeft(c) > 0) opts.push(chronalOption(c));
  if(hasConvergentFuture(c)) opts.push(convergentOption(c));
  if(flashOfGenius(c)) opts.push(flashOption(c));
  // Arcane Deflection (War Magic 2): +4 to the save, and cantrips only for a while.
  if(hasArcaneDeflection(c)){
    var shroud = deflectingShroud(c);
    opts.push({label: "+4 (Arcane Deflection)", title: "Your reaction. You can't cast spells other than cantrips until the end of your next turn." + (shroud ? " Deflecting Shroud: up to three creatures within 60 ft take " + shroud + " force damage." : ""),
      use: function(){ return {bonus: 4, log: "Arcane Deflection: cantrips only until the end of your next turn" + (shroud ? ". Deflecting Shroud: " + shroud + " force to up to three creatures" : "")}; }});
  }
  // The Dragon (Starry Form): a low d20 counts as a 10 to keep concentration.
  if(ability==="con" && starryDragon(c) && (!r || (r.natural!=null && r.natural < 10))){
    opts.unshift({label: "Concentration: count the d20 as 10", title: "Starry Form, Dragon: a roll of 9 or lower counts as a 10 on a Constitution save to keep concentration",
      use: function(){ return r ? {bonus: 10 - r.natural, log: "Starry Form: Dragon"} : null; }});
  }
  var failed = opts.length;
  // Vigilant Rebuke (Oath of the Watchers 15): a reaction after a success.
  if(ability!=="str" && ability!=="dex" && ability!=="con" && classLevelOf(c, "Paladin", "Oath of the Watchers") >= 15){
    var rebuke = mod(abilityScore(c, "cha"));
    opts.push({label: "Saved? Vigilant Rebuke 2d8" + fmtMod(rebuke), title: "Your reaction: force damage to the creature that forced the save",
      use: function(){ performRoll(8, 2, rebuke, "none", "Vigilant Rebuke (Force)"); return {silent: true}; }});
  }
  if(!opts.length) return null;
  // (Vigilant Rebuke says "Saved?": a line of its own under "Failed?".)
  if(failed && opts.length > failed) opts.splice(failed, 0, {heading: ""});
  return failed ? {lead: "Failed?", hint: "Failed? Tap for options.", options: opts} : {lead: "", hint: "Saved? Tap for Vigilant Rebuke.", options: opts};
}
/* Flash of Genius (artificer 7): INT on a check or a save. */
function flashOption(c){
  var bonus = flashOfGenius(c);
  // (Ingenious Movement, Cartographer 9: a 30-foot teleport with it.)
  var move = classLevelOf(c, "Artificer", "Cartographer") >= 9;
  return {label: "+" + bonus + " (Flash of Genius)", title: "Your reaction, a use each" + (move ? ". Ingenious Movement: you or a willing creature within 30 ft can also teleport up to 30 ft." : ""),
    use: function(){
      if(!spendResource(c, "Artificer:flash_of_genius", 1)) return null;
      save(); renderAll();
      return {bonus: bonus, log: "Flash of Genius" + (move ? " (and Ingenious Movement: a 30 ft teleport)" : "")};
    }};
}
/* Chronal Shift (Chronurgy 2): a reroll after seeing how it went. */
function chronalOption(c){
  return {label: "Reroll (Chronal Shift)", title: "Your reaction. You must use the new roll.",
    use: function(){
      if(!spendResource(c, "Wizard:chronal_shift", 1)) return null;
      save(); renderAll();
      return {reroll: true, log: "Chronal Shift"};
    }};
}
/* Convergent Future (Chronurgy 14): the roll becomes the lowest number
   that succeeds, for a level of exhaustion. */
function convergentOption(c){
  return {label: "Make it succeed (Convergent Future)", title: "Your reaction: the roll becomes the lowest number that succeeds. You gain 1 level of exhaustion, and only a long rest removes it.",
    use: function(){
      var level = convergeFuture(c);
      logRoll("Convergent Future", "The roll just succeeds. Exhaustion is now level " + level + ".");
      showActionToast("Convergent Future: it just succeeds. You gain 1 level of exhaustion.");
      save(); renderAll();
      return {silent: true};
    }};
}
/* Lucky (the 2014 feat or the 2024 one): after a d20 roll, a point for
   another d20, the higher kept (js/core/feats-2024.js). It joins the
   roll's other follow-ups; modifier: the roll's bonus. */
function withLucky(c, mode, modifier, r, follow){
  var luck = r && r.natural!=null && luckyChoice(c, mode);
  if(!luck || resourceLeft(c, luck.key) <= 0) return follow;
  var opt = {label: luck.label, title: luck.title, use: function(){
    if(!spendResource(c, luck.key, 1)) return null;
    save(); renderAll();
    var lr = luckyRoll(r.total - modifier);
    return {bonus: lr.bonus, log: luck.log + " (rolled " + lr.got + (lr.got===20 ? ", a natural 20" : "") + ", kept " + (lr.bonus ? "it" : "the first") + ")"};
  }};
  follow = follow || {options: []};
  return Object.assign({}, follow, {options: (follow.options || []).concat([opt])});
}
/* Dark One's Own Luck (Fiend 6): a d10 on a check or a save. */
function ownLuckOption(c){
  return {label: "+1d10 (Dark One's Own Luck)", title: "Spends one use",
    use: function(){
      if(!spendResource(c, "Warlock:dark_ones_own_luck", 1)) return null;
      var got = Math.floor(Math.random() * 10) + 1;
      save(); renderAll();
      return {bonus: got, log: "Dark One's Own Luck (rolled " + got + ")"};
    }};
}
/* Favored by the Gods (Divine Soul 1): 2d4 on a failed save or a miss. */
function favoredOption(c){
  return {label: "+2d4 (Favored by the Gods)", title: "Once per short or long rest",
    use: function(){
      if(!spendResource(c, "Sorcerer:favored_by_the_gods", 1)) return null;
      var got = Math.floor(Math.random() * 4) + Math.floor(Math.random() * 4) + 2;
      save(); renderAll();
      return {bonus: got, log: "Favored by the Gods (rolled " + got + ")"};
    }};
}
/* Diamond Soul (monk 14): a ki point left to reroll a failed save. */
function hasDiamondSoul(c){
  return classLevelOf(c, "Monk") >= 14 && kiLeft(c) >= 1;
}

/* After an attack roll: critical damage on a natural 20, else Focused
   Aim's +2, +4 or +6 for 1, 2 or 3 ki. (r is null for the toast's hint,
   and seen is the roll then: a hit that's certain isn't "Missed?".) */
function attackFollowUp(c, r, aim, hit, seen){
  var gun = hit && hit.item && firearmStats(hit.item, c), roll = r || seen;
  if(gun && roll && roll.natural <= gun.misfire) return {lead: "Misfire! The attack misses and the " + (hit.item.name || "firearm") + " jams. " + (gun.set==="gunslinger" ? "Clear it on its card." : "Repair it on its card."), hint: "Misfire!", options: []};
  if(hit && r && hit.rigged) return {lead: "Playing Dirty: the target makes a DC 14 Wisdom save or is blinded until the start of your next turn.", options: []};
  if(hit && roll && roll.natural >= (hit.critMin || 20)){
    if(hit.noDamage) return {lead: "Critical hit! The round deals no damage.", hint: "", options: []};
    var critFollow = withPinpoint(c, hit, criticalHit(c, hit, roll), criticalDamage(c, hit).qty);
    var critClone = cloneAttackOption(c, hit);
    if(critClone) critFollow.options.push(Object.assign(critClone, {keep: true}));
    var critNext = flurryNext(c, hit);
    if(critNext) critFollow.options.push(critNext);
    critFollow.options = critFollow.options.concat(vexOption(c, hit, true), brutalOptions(hit, true), monkHitOptions(c, hit), masteryOptions(c, hit, true));
    return critFollow;
  }
  // A natural 20 with no weapon card behind it (a spell attack) simply hits.
  if(!hit && roll && roll.natural===20) return null;
  if(hit && r && hit.predicted && !hit.noDamage) return withPinpoint(c, hit, Object.assign(criticalHit(c, hit), {lead: "Predicted Critical: if it hits, it's a critical hit."}), criticalDamage(c, hit).qty);
  var opts = !hit || hit.noDamage ? [] : pinpointOptions(c, hit, hit.qty);
  // Flurry of Blows: the strike's damage, and the next strike, both kept
  // until used (the card behind the tray isn't needed in between).
  if(hit && hit.flurry){
    opts.unshift({label: "Hit? Damage " + hit.qty + "d" + hit.die + (hit.bonus ? (hit.bonus > 0 ? "+" : "") + hit.bonus : ""), title: "Roll this strike's damage", keep: true, tag: "damage",
      use: function(){ performRoll(hit.die, hit.qty, hit.bonus, "none", hit.label + ": Damage", hit.unarmed ? {adjust: brawlerRerolls(c, hit.die)} : null); return {silent: true}; }});
    var next = flurryNext(c, hit);
    if(next) opts.splice(1, 0, next);
  }
  // Brutal Strike's die and effects, then the weapon's mastery property
  // (Topple, Graze, Cleave...).
  opts = opts.concat(vexOption(c, hit, false), brutalOptions(hit, false), masteryOptions(c, hit, false));
  // Open Hand Technique and Elemental Attunement's push, after the strike's own buttons.
  var monkHits = monkHitOptions(c, hit);
  if(monkHits.length) Array.prototype.splice.apply(opts, [hit && hit.flurry ? (flurryNext(c, hit) ? 2 : 1) : 0, 0].concat(monkHits));
  // The Eldritch Gunman's enchanted firearm: Runic Bind on a hit, Veil of
  // Smoke on a miss.
  var ench = hit && !hit.noDamage && enchantmentOf(c, hit.item);
  if(ench && ench.id==="runic_bind"){
    var bindDc = spellcastingAbilities(c).filter(function(a){ return a.classes.indexOf("Gunslinger")!==-1; }).map(function(a){ return a.dc; })[0];
    opts.push(reminder("Hit? Runic Bind (STR DC " + bindDc + ")", "Your bonus action: on a failed save the target is restrained. It can use its action to repeat the save.", "Runic Bind", "Strength save, DC " + bindDc + ", or the target is restrained. It can use its action to repeat the save."));
  }
  if(ench && ench.id==="veil_of_smoke") opts.push(reminder("Missed? Veil of Smoke", "The bullet vanishes into a puff of smoke until the start of your next turn", "Veil of Smoke", "Unless the target moves away from the smoke, it has disadvantage on its attacks until the start of your next turn."));
  // Intuition (Marshal 18): a firearm's d20 of 9 or lower as a 10, once per
  // turn, without disadvantage. (Master of the Barrel already did it at 20.)
  if(hit && r && r.natural!=null && r.natural < 10 && gun && hasIntuition(c) && hit.rollMode!=="dis" && classLevelOf(c, "Gunslinger") < 20){
    var counted = r.natural;
    opts.push({label: "Count it as a 10 (Intuition)", title: "Once per turn, without disadvantage: a d20 of 9 or lower counts as a 10",
      use: function(){ return {bonus: 10 - counted, log: "Intuition (the d20 counts as 10)"}; }});
  }
  // Expert Sniper (Marksman 1): the Perception bonus, once per long rest.
  if(hit && resourceLeft(c, "Gunslinger:expert_sniper") > 0){
    var sniper = skillCheck(c, "Perception").value;
    opts.push({label: fmtMod(sniper) + " (Expert Sniper)", title: "Add your Perception bonus to this attack roll. Once per long rest.",
      use: function(){
        if(!spendResource(c, "Gunslinger:expert_sniper", 1)) return null;
        save(); renderAll();
        return {bonus: sniper, log: "Expert Sniper"};
      }});
  }
  if(favoredByTheGods(c)) opts.push(favoredOption(c));
  if(chronalShiftLeft(c) > 0) opts.push(chronalOption(c));
  if(hasConvergentFuture(c)) opts.push(convergentOption(c));
  // Hurl Through Hell (Fiend 14): on a hit, once per long rest.
  if(hit && resourceLeft(c, "Warlock:hurl_through_hell") > 0) opts.push({label: "Hit? Hurl Through Hell", title: "The target vanishes until the end of your next turn, then takes 10d10 psychic damage unless it's a fiend",
    use: function(){
      if(!spendResource(c, "Warlock:hurl_through_hell", 1)) return null;
      save(); renderAll();
      performRoll(10, 10, 0, "none", "Hurl Through Hell (Psychic, not a fiend)");
      return {silent: true};
    }});
  // Blade Flourish (College of Swords 3): on a hit with a weapon.
  if(hit && hit.item && bladeFlourish(c)) opts.push({label: "Hit? Blade Flourish", title: "One flourish a turn, on a hit", use: function(){ openFlourishSheet(c, hit.label); return {silent: true}; }});
  // A roll with no card of its own to roll damage from (a caught missile).
  if(hit && hit.offerDamage) opts.push({label: "Hit? Damage " + hit.qty + "d" + hit.die + (hit.bonus ? (hit.bonus > 0 ? "+" : "") + hit.bonus : ""), title: "Roll the damage",
    use: function(){ performRoll(hit.die, hit.qty, hit.bonus, "none", hit.label + ": Damage"); return {silent: true}; }});
  // Assassinate (Assassin 3): any hit against a surprised creature is a critical hit.
  if(hit && r && effectOn(c, "assassinate")){
    var surprised = criticalHit(c, hit).options.map(function(o){ return Object.assign({}, o, {label: "Surprised target? " + o.label}); });
    opts = opts.concat(surprised);
  }
  // After a miss: Focused Aim's ki (monk 5), Curving Shot's reroll with a
  // magic arrow (Arcane Archer 7), Homing Strikes' die with a psychic blade
  // (Soulknife 9), Master Duelist's reroll with advantage (Swashbuckler
  // 17), Stroke of Luck's hit (rogue 20).
  if(hasFocusedAim(c)) opts = opts.concat(focusedAim(c).options);
  // Guided Strike (Oath of Conquest 3): +10 after seeing the roll.
  var guided = guidedStrikePool(c);
  if(guided){
    opts.push({label: "+10 (Guided Strike)", title: "Spend your Channel Divinity to add 10 to this attack roll",
      use: function(){
        if(!spendChannel(c, guided)) return null;
        save(); renderAll();
        return {bonus: 10, log: "Guided Strike (Channel Divinity)"};
      }});
  }
  // Emboldening Bond (Peace Domain 1): a d4, once per turn.
  if(effectOn(c, "emboldening_bond")) opts.push({label: "+1d4 (Emboldening Bond)", title: "Once per turn, while a bonded creature is within range",
    use: function(){ var got = Math.floor(Math.random() * 4) + 1; return {bonus: got, log: "Emboldening Bond (rolled " + got + ")"}; }});
  // Insightful Striking (Fate Domain 6): a d6 on the next attack roll against the creature chosen.
  if(insightfulAttack(c)) opts.push({label: "+1d6 (Insightful Striking)", title: "On your next attack roll against the creature you chose",
    use: function(){
      var got = Math.floor(Math.random() * 6) + 1;
      endEffect(c, "insightful_striking");
      save(); renderAll();
      return {bonus: got, log: "Insightful Striking (rolled " + got + ")"};
    }});
  // Foe Slayer (ranger 20): +WIS against a favored enemy, once on each of your turns.
  var slayer = foeSlayer(c);
  if(slayer > 0 && hit){
    opts.push({label: "+" + slayer + " (Foe Slayer)", title: "Once on each of your turns, against one of your favored enemies",
      use: function(){ return {bonus: slayer, log: "Foe Slayer"}; }});
  }
  // Living Shadows (Shadow Stalker 17): the clone attacks too.
  var clone = cloneAttackOption(c, hit);
  if(clone) opts.push(clone);
  // Stalker's Flurry (Gloom Stalker 11): another attack after a miss, once on each of your turns.
  if(hit && hit.item && hasStalkersFlurry(c)){
    opts.push({label: "Stalker's Flurry: attack again", title: "Once on each of your turns: another weapon attack as part of the same action",
      use: function(){ return {reroll: true, log: "Stalker's Flurry"}; }});
  }
  // Living Legend (Oath of Glory 20): one miss on each of your turns hits.
  if(hit && livingLegendOn(c)){
    opts.push({label: "Living Legend: it hits", title: "Once on each of your turns, a weapon attack that missed hits instead",
      use: function(){ return {bonus: 0, log: "Living Legend: the miss is a hit"}; }});
  }
  if(hit && hit.item && magicArrows(c, hit.item)){
    opts.push({label: "Curving Shot", title: "A bonus action: reroll this attack against a different target within 60 feet of the first",
      use: function(){ return {reroll: true, log: "Curving Shot (a different target)"}; }});
  }
  var sk = hit && hit.psychicBlade && classLevelOf(c, "Rogue", "Soulknife") >= 9 && soulknifeDie(c);
  if(sk && sk.left > 0){
    opts.push({label: "+1d" + sk.die + " (Homing Strikes)", title: "Roll a Psionic Energy die and add it. Only spend the die if the attack now hits: tap it back on Vitals if it still misses.",
      use: function(){
        var got = Math.floor(Math.random() * sk.die) + 1;
        c.resourcesUsed[sk.key] = sk.used + 1;
        save(); renderAll();
        return {bonus: got, log: "Homing Strikes (rolled " + got + ")"};
      }});
  }
  // Unerring Accuracy (Kensei 17): reroll a miss with a monk weapon, once a turn.
  if(hit && hit.item && isMonkWeaponFor(c, hit.item) && classLevelOf(c, "Monk", "Way of the Kensei") >= 17){
    opts.push({label: "Unerring Accuracy: reroll", title: "Once on each of your turns: reroll this attack",
      use: function(){ return {reroll: true, log: "Unerring Accuracy"}; }});
  }
  if(resourceLeft(c, "Rogue:master_duelist") > 0){
    opts.push({label: "Master Duelist: reroll with advantage", title: "Once per short or long rest",
      use: function(){
        if(!spendResource(c, "Rogue:master_duelist", 1)) return null;
        save(); renderAll();
        return {reroll: true, adv: "adv", log: "Master Duelist (with advantage)"};
      }});
  }
  if(resourceLeft(c, "Rogue:stroke_of_luck") > 0){
    // (The 2024 rule: the roll becomes a 20.)
    var luckTo20 = isRogue2024(c) && r && r.natural!=null;
    opts.push({label: luckTo20 ? "Stroke of Luck: a 20" : "Stroke of Luck: it hits", title: luckTo20 ? "Turn the roll into a 20, a critical hit (once per short or long rest)" : "Turn the miss into a hit (once per short or long rest)",
      use: function(){
        if(!spendResource(c, "Rogue:stroke_of_luck", 1)) return null;
        save(); renderAll();
        // (The 2024 roll of 20 is a critical hit: the rules call a 20 on the
        // d20 for an attack one, p. 25. The user's ruling, 2026-11-06.)
        if(!luckTo20) return {bonus: 0, log: "Stroke of Luck: the miss is a hit"};
        var crit = hit ? attackFollowUp(c, null, aim, hit, Object.assign({}, r, {natural: 20})) : null;
        return {bonus: 20 - r.natural, log: "Stroke of Luck (the d20 counts as 20, a critical hit)", crit: "Stroke of Luck", next: crit};
      }});
  }
  if(!opts.length) return null;
  // Only Focused Aim's three: named in the lead, as before.
  var onlyAim = opts.every(function(o){ return / ki\)$/.test(o.label); });
  // (Those for a hit come first: "Missed?" would read wrong over them.)
  var named = opts.filter(saysWhen), rest = opts.filter(function(o){ return !saysWhen(o); });
  if(named.length) return {lead: "", hint: "Tap for more options.", options: rest.length ? named.concat([{heading: "Missed?"}], rest) : named};
  return {lead: onlyAim ? "Missed? Focused Aim:" : "Missed?", hint: onlyAim ? "Missed? Tap for Focused Aim." : "Missed? Tap for more options.", options: opts};
}
/* A monk's unarmed hit, reminders kept with the strike's other buttons:
   Open Hand Technique on a Flurry of Blows strike (one of the three: the
   others go once one is used) and Elemental Attunement's push. */
function monkHitOptions(c, hit){
  if(!hit || !hit.unarmed) return [];
  var out = [];
  if(hit.flurry) openHandTechniques(c).forEach(function(t){
    out.push(Object.assign(reminder("Hit? " + t.name, "Open Hand Technique: one of the three on a Flurry of Blows hit", "Open Hand Technique", t.text), {keep: true, tag: "open-hand", drops: ["open-hand"]}));
  });
  // Tavern Brawler (2024): once per turn, the hit also pushes the target 5 feet.
  if(hasBrawler2024(c)) out.push(Object.assign(reminder("Hit? Push 5 feet (Tavern Brawler)", "Once per turn, on an unarmed hit as part of the Attack action",
    "Tavern Brawler", "The target is pushed 5 feet away from you."), {keep: true, tag: "brawler-push"}));
  var push = elementalPushDc(c);
  if(push) out.push(Object.assign(reminder("Hit? Elemental push (STR DC " + push + ")", "If the strike dealt acid, cold, fire, lightning or thunder damage: on a failed save you move the target up to 10 feet toward or away from you",
    "Elemental Attunement", "STR save DC " + push + " or you move it up to 10 feet."), {keep: true, tag: "elemental-push"}));
  return out;
}
/* Flurry of Blows' next strike (hit.flurry: {n, of}), or null after the
   last one. It rolls with the same bonus and advantage as the first. */
function flurryNext(c, hit){
  if(!hit || !hit.flurry || hit.flurry.n >= hit.flurry.of) return null;
  var n = hit.flurry.n + 1, of = hit.flurry.of;
  return {label: "Next strike (" + n + " of " + of + ")", title: "Flurry of Blows: roll the next unarmed strike", keep: true, tag: "flurry",
    use: function(){
      rollAttack(c, hit.attackBonus, hit.rollMode, "Flurry of Blows: strike " + n + " of " + of, Object.assign({}, hit, {flurry: {n: n, of: of}}));
      return {silent: true};
    }};
}
/* A weapon's mastery property in the tray (weapon mastery, Player's
   Handbook 2024 p. 214), when the character can use it: the hit ones say
   what happens (Topple with its DC), Graze on a miss deals the ability
   modifier, and Cleave rolls the second attack (its damage without the
   modifier, unless negative; not again from that one). hit: the attack's
   card data. crit: a natural 20 (no "Missed?"). */
/* A 2024 Soulknife's blade has the Vex mastery. It isn't a weapon card's item. */
function vexOption(c, hit, crit){
  if(!hit || !hit.psychicBlade || !isRogue2024(c)) return [];
  return [Object.assign(reminder((crit ? "" : "Hit? ") + "Vex", MASTERY_PROPERTIES.Vex.short, "Mastery: Vex", MASTERY_LINES.Vex, vexPay(c)), {keep: true, tag: "mastery"})];
}
/* Brutal Strike (2024 barbarian 9): an attack made with its button. The extra
   dice are doubled on a critical hit. One effect, two different from level 17:
   the rest go when that many are used. */
function brutalOptions(hit, crit){
  var b = hit && hit.brutal;
  if(!b || hit.noDamage) return [];
  var dice = (crit ? 2 : 1) * b.dice, used = 0, when = crit ? "" : "Hit? ";
  var out = [{label: when + "Brutal Strike +" + dice + "d10", title: "Extra damage of the same type as the attack", keep: true, tag: "brutal-damage",
    use: function(){ performRoll(10, dice, 0, "none", hit.label + ": Brutal Strike"); return {silent: true}; }}];
  return out.concat(b.effects.map(function(e){
    return Object.assign(reminder(when + e.name, e.short, "Brutal Strike", e.line, function(){ used++; return used <= b.picks; }), {keep: true, tag: "brutal", drops: b.picks===1 ? ["brutal"] : []});
  }));
}
function masteryOptions(c, hit, crit){
  var m = hit && hit.item && !hit.noDamage && !hit.cleave && weaponMastery(c, hit.item);
  if(!m) return [];
  // Tactical Master (2024 fighter 9): Push, Sap or Slow in place of the weapon's own.
  var master = isFighter2024(c) && classLevelOf(c, "Fighter") >= 9 ? ["Push", "Sap", "Slow"].filter(function(n){ return n!==m.name; }).map(function(n){
    return Object.assign(reminder("Hit? " + n + " (Tactical Master)", MASTERY_PROPERTIES[n].short, "Tactical Master", MASTERY_LINES[n]), {keep: true, tag: "mastery"});
  }) : [];
  // Battering Roots (2024 World Tree 10): Push or Topple on top of the weapon's own.
  if(batteringRoots(c, hit.item)) ["Push", "Topple"].filter(function(n){ return n!==m.name; }).forEach(function(n){
    var dc = toppleDc(c, weaponAbilityMod(c, hit.item));
    master.push(Object.assign(reminder("Hit? " + n + (n==="Topple" ? " (CON DC " + dc + ")" : "") + " (Battering Roots)", MASTERY_PROPERTIES[n].short, "Battering Roots",
      n==="Topple" ? "Topple: the target makes a DC " + dc + " Constitution saving throw or falls prone." : MASTERY_LINES.Push), {keep: true, tag: "mastery"}));
  });
  if(m.when==="extra") return master;
  var ab = weaponAbilityMod(c, hit.item);
  var type = (hit.item.damageType || (WEAPON_DATA[baseWeaponName(hit.item)] || {}).damageType || "").toLowerCase();
  if(m.when==="miss"){
    if(crit || ab <= 0) return master;
    return master.concat([reminder("Missed? Graze: " + ab + " " + type + " damage", m.short, "Graze",
      "Graze: the attack missed, and the target still takes " + ab + " " + type + " damage.")]);
  }
  if(m.name==="Cleave"){
    return master.concat([{label: "Hit? Cleave: attack a second creature", title: m.short + ". Its damage leaves out your ability modifier (unless it's negative). Once a turn.", tag: "cleave",
      use: function(){
        rollAttack(c, hit.attackBonus, "none", (hit.item.name || "Weapon") + ": Cleave",
          Object.assign({}, hit, {bonus: hit.bonus - Math.max(0, ab), offerDamage: true, cleave: true, label: (hit.item.name || "Weapon") + " (Cleave)"}));
        return {silent: true};
      }}]);
  }
  var line = m.name==="Topple" ? "Topple: the target makes a DC " + toppleDc(c, ab) + " Constitution saving throw or falls prone." : MASTERY_LINES[m.name];
  var label = "Hit? " + m.name + (m.name==="Topple" ? " (CON DC " + toppleDc(c, ab) + ")" : "");
  return [Object.assign(reminder(label, m.short, "Mastery: " + m.name, line, m.name==="Vex" ? vexPay(c) : null), {keep: true, tag: "mastery"})].concat(master);
}
var MASTERY_LINES = {
  Push: "Push: the target (Large or smaller) is pushed up to 10 feet straight away from you.",
  Sap: "Sap: the target has disadvantage on its next attack roll before the start of your next turn.",
  Slow: "Slow: the target's speed drops by 10 feet until the start of your next turn.",
  Vex: "Vex: you have advantage on your next attack roll against the target before the end of your next turn."
};
/* Options that say when they apply go first. "Missed?" only heads the rest. */
var SAYS_WHEN = /^(Hit\?|Missed\?|Surprised target\?|Next strike)/;
function saysWhen(o){ return SAYS_WHEN.test(o.label); }
/* A tray option that only tells the player what happens, logged. pay
   (optional) spends what it costs, false if it can't. */
/* Vex readies its advantage for the next attack roll (the Active effects card shows it). */
function vexPay(c){
  return function(){ readyVex(c); save(); setTimeout(renderAll, 0); return true; };
}
function reminder(label, title, name, text, pay){
  return {label: label, title: title, use: function(){
    if(pay && !pay()) return null;
    logRoll(name, text);
    showActionToast(text);
    return {silent: true};
  }};
}
/* Pinpoint Control (Marshal 14): after a firearm attack, a use for one of
   its three effects. Disarm rolls the attack's damage halved, so it stands
   in for the damage roll. qty: the attack's dice (doubled on a critical). */
function pinpointOptions(c, hit, qty){
  if(!hit.item || !firearmStats(hit.item, c) || resourceLeft(c, "Gunslinger:pinpoint_control") <= 0) return [];
  var dc = pinpointDc(c);
  function spend(){
    if(!spendResource(c, "Gunslinger:pinpoint_control", 1)) return false;
    save(); renderAll();
    return true;
  }
  function effect(label, title, text){
    return reminder(label, title, "Pinpoint Control", text, spend);
  }
  return [
    {label: "Hit? Disarm (STR DC " + dc + ")", title: "Halved damage, and a Strength save or it drops an object of your choice at its feet",
      use: function(){
        if(!spend()) return null;
        var sights = calibratedSights(c, hit.item, hit.die);
        performRoll(hit.die, qty, hit.bonus, "none", hit.label + ": Disarm damage (halved)", {adjust: function(x){
          var got = sights && sights(x), total = got ? got.total : x.total;
          return {total: Math.max(1, Math.floor(total / 2)), note: "halved" + (got ? ", " + got.note : "")};
        }, followUp: function(x){
          return x ? {lead: "Disarm: Strength save, DC " + dc + ", or it drops an object of your choice at its feet.", options: []} : null;
        }});
        return {silent: true};
      }},
    effect("Hit? Hobble", "The target's speed drops by 10 feet until the start of your next turn", "Hobble: the target's speed drops by 10 feet until the start of your next turn."),
    effect("Hit? Interrupt", "If the target is concentrating, it makes the concentration save against this attack with disadvantage", "Interrupt: the target has disadvantage on its concentration save against this attack.")
  ];
}
/* On a critical hit each is its own button (see keptAfter in dice.js): one
   Pinpoint Control a shot, and Disarm stands in for the damage roll. */
function withPinpoint(c, hit, follow, qty){
  var pins = pinpointOptions(c, hit, qty).map(function(o){
    var disarm = /Disarm/.test(o.label);
    return Object.assign({}, o, {keep: true, tag: disarm ? "disarm" : "pinpoint", drops: disarm ? ["pinpoint", "damage"] : ["pinpoint", "disarm"]});
  });
  return Object.assign({}, follow, {options: follow.options.concat(pins)});
}
/* A Sneak Attack roll, also the critical one (sheet-rolls.js) and the clone's. */
export function rollSneak(c, dice, label, more){
  // The 2024 Assassin's first round: Surprising Strikes and Death Strike.
  // A Cunning Strike's Poison with Envenom Weapons: its damage on a failed save.
  var death = deathStrikeDc(c), envenom = more && more.envenom;
  performRoll(6, dice, surprisingStrikes(c), "none", label, {adjust: shadowWalkReroll(c),
    followUp: function(r){
      var follow = r ? wailsFollowUp(c) : null;
      if(!r || (!death && !envenom)) return follow;
      follow = Object.assign({options: []}, follow);
      if(death) follow.lead = "Death Strike: the target makes a DC " + death + " Constitution save or the attack's damage is doubled against it." + (follow.lead ? " " + follow.lead : "");
      if(envenom) follow.options = follow.options.concat([{label: "Failed? Envenom 2d6 poison", title: "Each failed save against your Poison: this ignores resistance to poison damage", keep: true,
        use: function(){ performRoll(6, 2, 0, "none", "Envenom Weapons (poison)"); return {silent: true}; }}]);
      return follow;
    }});
}
/* Living Shadows (Shadow Stalker 17): on the Attack action the clone
   also attacks the same creature. A use rolls its attack, with the same
   bonus. If either attack deals Sneak Attack damage, both do: the card's
   Sneak Attack button rolls it for the clone's hit too. */
function cloneAttackOption(c, hit){
  var ls = livingShadows(c);
  if(!ls || !ls.left || !hit || !hit.item || hit.clone || hit.attackBonus==null) return null;
  return {label: "Clone attacks too (Living Shadows)", title: "Your shadow clone attacks the same creature, if it can reach it. Spends a use (" + ls.left + " left)",
    use: function(){
      if(!spendResource(c, ls.key, 1)) return null;
      save(); renderAll();
      rollAttack(c, hit.attackBonus, hit.rollMode, hit.label + ": Clone's attack (Living Shadows)", Object.assign({}, hit, {clone: true}));
      return {silent: true};
    }};
}
/* Wails from the Grave (Phantom 3) right after Sneak Attack damage: a use
   or a soul trinket (Tokens of the Departed, 9) for half the dice of
   necrotic to a second creature, both with Death's Friend (17). */
function wailsFollowUp(c){
  var w = wailsFromTheGrave(c);
  if(!w || (!w.usesLeft && !w.trinkets)) return null;
  var opts = [];
  function wail(how, pay){
    return {label: "Wails " + w.dice + "d6 necrotic" + how, title: "A second creature within 30 feet of the first takes it" + (w.both ? ", and the first one too (Death's Friend)" : ""),
      use: function(){
        pay();
        save(); renderAll();
        performRoll(6, w.dice, 0, "none", "Wails from the Grave (Necrotic)" + (w.both ? ", to both creatures" : ""));
        return {silent: true};
      }};
  }
  if(w.usesLeft) opts.push(wail("", function(){ c.resourcesUsed[w.key] = w.used + 1; }));
  if(w.trinkets) opts.push(wail(" (a soul trinket)", function(){ c.soulTrinkets = w.trinkets - 1; }));
  return {lead: "Wails from the Grave:", hint: "", options: opts};
}
/* roll: the attack roll, when there is one. The tray's badge already calls
   a natural 20 a critical hit, but not a 19 from Improved Critical. */
function criticalHit(c, hit, roll){
  var crit = criticalDamage(c, hit);
  var sa = hit.sneak && sneakAttack(c);
  var extra = sa ? [{label: "Sneak Attack " + 2 * sa.dice + "d6", title: "On a critical hit, Sneak Attack's dice are doubled too",
    use: function(){ rollSneak(c, 2 * sa.dice, hit.label + ": Sneak Attack (critical)"); return {silent: true}; }}] : [];
  // Cunning Strike (2024 rogue 5): the dice it gives up go before the doubling.
  if(sa && cunningStrike(c)) extra.push({label: "Cunning Strike", title: "Give up Sneak Attack dice for an effect, then roll what's left, doubled", later: true,
    use: function(done){ openCunningSheet(c, hit.label, true, done); return {silent: true}; }});
  // A paladin's melee hit: the smites' dice are doubled too.
  if(hit.melee && hasImprovedSmite(c) && (hit.item || isPaladin2024(c))) extra.push({label: radiantStrikesName(c) + " 2d8", title: "On a critical hit, its die is doubled too",
    use: function(){ performRoll(8, 2, 0, "none", hit.label + ": " + radiantStrikesName(c) + " (critical)"); return {silent: true}; }});
  // The dice a ranger's or cleric's hit adds are doubled too.
  rangerHitDice(c).concat(clericHitDice(c), gunslingerHitDice(c, hit.item), druidHitDice(c, hit.melee), bardHitDice(c), warlockHitDice(c, hit.item), artificerHitDice(c, hit.item)).filter(function(d){ return !d.flat && (hit.item || d.unarmed); }).forEach(function(d){
    extra.push({label: d.name + " " + 2 * d.qty + "d" + d.die, title: "On a critical hit, these dice are doubled too",
      use: function(){
        if(d.pay && !spendResource(c, d.pay, 1)) return null;
        if(d.paySlot) spendSpellSlot(c, d.paySlot);
        if(d.pay || d.paySlot){ save(); renderAll(); }
        performRoll(d.die, 2 * d.qty, 0, "none", hit.label + ": " + d.label + " (critical)");
        return {silent: true};
      }});
  });
  if(hit.item && bladeFlourish(c)) extra.push({label: "Blade Flourish", title: "On a critical hit, its die is doubled too", later: true,
    use: function(done){ openFlourishSheet(c, hit.label, true, done); return {silent: true}; }});
  // A Sun Blade's extra dice against undead, doubled too.
  var sun = hit.item && bladeOn(hit.item) && weaponBlade(hit.item);
  if(sun && sun.undead) extra.push({label: "Undead +" + 2 * sun.undead.qty + "d" + sun.undead.die, title: "If the target is undead: on a critical hit, the " + hit.item.magicItem + "'s dice are doubled too",
    use: function(){ performRoll(sun.undead.die, 2 * sun.undead.qty, 0, "none", hit.label + ": " + hit.item.magicItem + " vs undead (critical, " + sun.type + ")"); return {silent: true}; }});
  // A Dragon Wing Bow's dice, doubled too.
  var wing = hit.item && bowBreath(hit.item);
  if(wing) extra.push({label: hit.item.magicItem + " " + 2 * wing.qty + "d" + wing.die, title: "On a critical hit, the bow's " + wing.type.toLowerCase() + " dice are doubled too",
    use: function(){ performRoll(wing.die, 2 * wing.qty, 0, "none", hit.label + ": " + hit.item.magicItem + " (critical, " + wing.type + ")"); return {silent: true}; }});
  // A smite spell cast before the attack (2014) lands on this hit, doubled.
  var armed = (hit.item || hit.melee) && armedSmite(c);
  if(armed && smiteFits(armed.def, !hit.melee)) extra.push({label: armed.def.name + " " + smiteSpellDice(armed.def, armed.level, true) + "d" + armed.def.dice[1], title: "On a critical hit, its dice are doubled too",
    use: function(){ landArmedSmite(c, hit.label, true); return {silent: true}; }});
  if(hit.melee && smiteReady(c)) extra.push({label: "Divine Smite", title: "The dice are doubled on a critical hit", later: true,
    use: function(done){ openSmiteSheet(c, hit.label, true, done); return {silent: true}; }});
  return {lead: roll && roll.natural===20 ? "" : "Critical hit!", hint: "Critical hit! Tap for the damage.",
    options: [critOption(c, hit, crit)].concat(extra).map(function(o){ return Object.assign(o, {keep: true}); })};
}
function critOption(c, hit, crit){
  return {tag: "damage", drops: ["disarm"], label: "Roll " + crit.qty + "d" + crit.die + (crit.bonus ? (crit.bonus > 0 ? "+" : "") + crit.bonus : "") + " damage",
      title: "Critical hit: the damage dice twice" + (crit.brutal ? ", plus " + crit.brutal + " more from Brutal Critical" : "") + (crit.heavy ? ", plus one more for the heavy round" : "") + (crit.deadly ? ", plus one more from Deadly Critical" : "") + ", then your bonus once",
      use: function(){
        // Hemorrhaging Critical (gunslinger 18): half again at the end of the target's next turn.
        var bleed = hit.item && firearmStats(hit.item, c) && hemorrhagingCritical(c);
        performRoll(crit.die, crit.qty, crit.bonus, "none", hit.label + ": Critical damage", joinFollowUp({followUp: bleed ? function(r){
          return r ? {lead: "Hemorrhaging Critical: " + Math.floor(r.total / 2) + " more damage to the target at the end of its next turn.", options: []} : null;
        } : null, adjust: hit.item ? calibratedSights(c, hit.item, crit.die) : hit.unarmed ? brawlerRerolls(c, crit.die) : null},
          // Savage Attacker: the critical's dice rolled again, either kept.
          hit.item ? savageFollowUp(c, hit.melee, crit.die, crit.qty, crit.bonus) : null));
        return {bonus: 0, log: "Critical hit", silent: true};
      }};
}
function focusedAim(c){
  var left = kiLeft(c);
  return {lead: "Missed? Focused Aim:", hint: "Missed? Tap for Focused Aim.",
    options: [1, 2, 3].map(function(n){
      return {label: "+" + 2 * n + " (" + n + " ki)", disabled: left < n,
        title: left < n ? "Not enough ki left" : "Spend " + n + " ki to add " + 2 * n + " to this attack roll",
        use: function(){
          if(!spendKi(c, n)) return null;
          save(); renderAll();
          return {bonus: 2 * n, log: "Focused Aim (" + n + " ki)"};
        }};
    })};
}
/* Magical Guidance: reroll the d20 for 1 sorcery point (the new roll stands). */
function magicalGuidance(c){
  var left = resourceLeft(c, "Sorcerer:sorcery_points");
  return {lead: "Failed? Magical Guidance:", hint: "Failed? Tap to reroll with Magical Guidance.",
    options: [{label: "Reroll (1 sorcery point)", disabled: left < 1,
      title: left < 1 ? "No sorcery points left" : "Spend 1 sorcery point to reroll the d20. You must use the new roll.",
      use: function(){
        if(!spendResource(c, "Sorcerer:sorcery_points", 1)) return null;
        save(); renderAll();
        return {reroll: true, log: "Magical Guidance (1 sorcery point)"};
      }}]};
}
/* Fanatical Focus: reroll a failed save while raging, once per rage. */
function fanaticalFocus(c){
  return {lead: "Failed? Fanatical Focus:", hint: "Failed? Tap to reroll with Fanatical Focus.",
    options: [{label: "Reroll" + (fanaticalBonus(c) ? " +" + fanaticalBonus(c) : "") + " (once per rage)", title: "Reroll this saving throw" + (fanaticalBonus(c) ? " with +" + fanaticalBonus(c) + " (your Rage Damage bonus)" : "") + ". You must use the new roll.",
      use: function(){
        if(!fanaticalFocusReady(c)) return null;
        c.rage.fanatical = true;
        save(); renderAll();
        return {reroll: true, addModifier: fanaticalBonus(c), log: "Fanatical Focus"};
      }}]};
}
