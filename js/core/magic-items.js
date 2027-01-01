/* ---------------- Magic items ----------------
   What a carried magic item does, worked out when shown. An inventory row
   is a magic item when its `magicItem` names an entry in
   js/data/magic-items.js; one that needs attunement works only while
   `attuned` is set (the Attune switch on its card).
   A Heavy Holster keeps its knife count on the row (`knives`): each knife
   in it adds damage to your attacks, and an empty one adds speed. The
   Duality coin keeps its charges and boons on the row (`coin`). */
import { MAGIC_ITEM_DATA } from "../data/magic-items.js";
import { classFeatureList } from "./class-features.js";
import { dmApproved, approveByDm } from "./basics.js";

export function magicItemDef(item){
  return item && item.magicItem ? MAGIC_ITEM_DATA[item.magicItem] || null : null;
}

/* Its magic is on: carried, and attuned if it needs to be. */
export function magicItemActive(item){
  var d = magicItemDef(item);
  return !!d && (!d.attunement || !!item.attuned);
}
/* Working items with a field: [{item, def}]. A shield's magic needs it
   in hand (equipped); other items work while carried (and attuned). */
function workingWith(c, field){
  return (c.inventory||[]).map(function(i){ return {item: i, def: magicItemDef(i)}; }).filter(function(x){
    return x.def && x.def[field] && magicItemActive(x.item) && (x.item.type!=="armor" || x.item.equipped);
  });
}
/* Advantage on initiative (Helm of Awareness, Sentinel Shield, Weapon of
   Warning), as a roll mode, or null. */
export function magicItemInitiative(c){
  var w = workingWith(c, "initiativeAdv")[0];
  return w ? {mode: "adv", reason: w.item.name || w.item.magicItem} : null;
}
/* Bonuses to a skill's checks (Gloves of Thievery): [{name, value}]. */
export function magicItemSkillBonus(c, skill){
  return workingWith(c, "skillBonus").filter(function(x){ return x.def.skillBonus[skill]; })
    .map(function(x){ return {name: x.item.name || x.item.magicItem, value: x.def.skillBonus[skill]}; });
}
/* Advantage on a skill's checks (Sentinel Shield's Perception), or null. */
export function magicItemSkillAdvantage(c, skill){
  var w = workingWith(c, "skillAdv").find(function(x){ return x.def.skillAdv.indexOf(skill)!==-1; });
  return w ? {mode: "adv", reason: w.item.name || w.item.magicItem} : null;
}
/* A bonus to spell attack rolls (Wand of the War Mage), the best one:
   {value, name} or null. */
export function magicItemSpellAttack(c){
  var best = null;
  workingWith(c, "spellAttack").forEach(function(x){ if(!best || x.def.spellAttack > best.value) best = {value: x.def.spellAttack, name: x.item.name || x.item.magicItem}; });
  return best;
}
/* Wraps of Unarmed Power: the bonus to unarmed strikes, {value, name} or null. */
export function unarmedItemBonus(c){
  var best = null;
  workingWith(c, "unarmed").forEach(function(x){ if(!best || x.def.unarmed > best.value) best = {value: x.def.unarmed, name: x.item.name || x.item.magicItem}; });
  return best;
}
/* A Spell-Refueling Ring: the slot levels (1st to 3rd) it can give back
   now, [] once used until dawn or with none spent. */
export function ringRefuelLevels(c, item){
  var d = magicItemDef(item);
  if(!d || !d.refuel || item.refuelUsed || !magicItemActive(item)) return [];
  var slots = (c.spellcasting && c.spellcasting.slots) || {};
  return [1, 2, 3].filter(function(l){ return slots[l] && (Number(slots[l].used)||0) > 0; });
}
export function ringRefuel(c, item, level){
  if(ringRefuelLevels(c, item).indexOf(level)===-1) return false;
  c.spellcasting.slots[level].used = Number(c.spellcasting.slots[level].used) - 1;
  item.refuelUsed = true;
  return true;
}
/* A weapon's or armor's magic bonus in effect: none while a magic item
   that needs attunement isn't attuned (a Holy Avenger's +3), else the
   row's own number (which the player can change). */
export function magicBonusOf(item){
  var d = magicItemDef(item);
  if(d && d.attunement && !item.attuned) return 0;
  return Number(item.magicBonus) || 0;
}
/* AC and saving throw bonuses from carried magic items that work (a Ring
   of Protection's +1 to both): [{name, value}]. Bracers of Defense need
   no armor and no shield. */
export function magicItemAcBonuses(c){
  var worn = (c.inventory||[]).some(function(i){ return i.type==="armor" && i.equipped; });
  return (c.inventory||[]).filter(function(i){
    var d = magicItemDef(i);
    return d && d.acBonus && magicItemActive(i) && !(d.acWhen==="unarmored" && worn);
  }).map(function(i){ return {name: i.magicItem, value: magicItemDef(i).acBonus}; });
}
export function magicItemSaveBonuses(c){
  return (c.inventory||[]).filter(function(i){ var d = magicItemDef(i); return d && d.saveBonus && magicItemActive(i); })
    .map(function(i){ return {name: i.magicItem, value: magicItemDef(i).saveBonus}; });
}

/* ---- Attunement ----
   Three items at once, more with a feature tagged `attuneLimit` (an
   artificer's Magic Item Adept, Savant and Master), and never two copies
   of the same item. An object holding an artificer infusion that needs
   attunement counts too (its active infusion says so: `attunement`). */
export function needsAttunement(c, item){
  var d = magicItemDef(item);
  if(d) return !!d.attunement;
  var active = (c && c.infusions && c.infusions.active) || [];
  return !!item.id && active.some(function(a){ return a.itemId===item.id && a.attunement; });
}
export function attunementLimit(c){
  var best = 3;
  (c.classes||[]).forEach(function(cl){
    classFeatureList(cl).forEach(function(f){ if(f.attuneLimit) best = Math.max(best, f.attuneLimit); });
  });
  return best;
}
export function attunedItems(c){
  return (c.inventory||[]).filter(function(i){ return i.attuned && needsAttunement(c, i); });
}
/* Why this item can't be attuned to now, or null if it can (or already
   is): a second copy, or the limit when the DM hasn't approved more. */
function copyProblem(c, item){
  return item.magicItem && attunedItems(c).some(function(i){ return i.magicItem===item.magicItem; })
    ? "You're already attuned to a " + item.magicItem + ". You can't attune to two copies of the same item." : null;
}
export function attuneProblem(c, item){
  if(item.attuned) return null;
  var copy = copyProblem(c, item);
  if(copy) return copy;
  var have = attunedItems(c).length, limit = attunementLimit(c);
  return have < limit || dmApproved(c, "attune") ? null
    : "The rules let you attune to " + limit + " magic items at once, and you already have " + have + ".";
}
/* Only the limit is in the way, so the DM can approve going past it. */
export function attuneNeedsDm(c, item){
  return !!attuneProblem(c, item) && !copyProblem(c, item);
}
/* Attune past the limit: the DM approved it, for this item and every one
   after it, so the character isn't asked again. */
export function attuneWithDm(c, item){
  approveByDm(c, "attune");
  item.attuned = true;
}

/* ---- Charges (a wand, a staff, a ring) ----
   The row keeps how many are spent (`chargesUsed`); they work only while
   the item does (attuned if it needs it), and a long rest (dawn) rolls
   its `regain` dice. */
function rollDice(notation, roll){
  roll = roll || function(sides){ return Math.floor(Math.random()*sides) + 1; };
  var m = /^(\d+)d(\d+)(?:\+(\d+))?$/.exec(String(notation||"").replace(/\s+/g, "")), rolls = [];
  if(!m) return {total: Number(notation)||0, rolls: rolls, bonus: Number(notation)||0};
  for(var i = 0; i < Number(m[1]); i++) rolls.push(roll(Number(m[2])));
  var bonus = Number(m[3])||0;
  return {total: rolls.reduce(function(a, r){ return a + r; }, 0) + bonus, rolls: rolls, bonus: bonus};
}
export function itemCharges(item){
  var d = magicItemDef(item);
  if(!d || !d.charges) return null;
  var used = Math.max(0, Math.min(d.charges.max, Number(item.chargesUsed)||0));
  return {max: d.charges.max, left: d.charges.max - used, used: used, regain: d.charges.regain || ""};
}
/* Spend n charges (or get them back with a negative n), within 0..max. */
export function spendCharges(item, n){
  var ch = itemCharges(item);
  if(!ch) return;
  item.chargesUsed = Math.max(0, Math.min(ch.max, ch.used + n));
}
/* Dawn: each item that regains charges rolls for them. [{name, got}]. */
function regainCharges(c, roll){
  var out = [];
  (c.inventory||[]).forEach(function(i){
    var ch = itemCharges(i);
    if(!ch || !ch.used || !ch.regain) return;
    var got = rollDice(ch.regain, roll).total;
    spendCharges(i, -got);
    out.push({name: i.name || i.magicItem, got: Math.min(got, ch.used)});
  });
  return out;
}

/* ---- Potions of Healing ----
   The dice a potion heals by: an SRD potion's `heal`, or the gear list's
   Potion of Healing (2d4 + 2). */
export function potionHealing(item){
  var d = magicItemDef(item);
  if(d && d.heal) return d.heal;
  return item && /^potion of healing$/i.test(String(item.name||"").trim()) ? "2d4+2" : "";
}
/* Drink one: roll its healing, add it to current HP up to `max`, and
   use up the potion (the row goes at the last one). {total, rolls, bonus}. */
export function drinkPotion(c, item, max, roll){
  var heal = potionHealing(item);
  if(!heal) return null;
  var r = rollDice(heal, roll);
  c.hp = c.hp || {};
  c.hp.current = Math.min(Number(max)||0, (Number(c.hp.current)||0) + r.total);
  var qty = Number(item.qty) || 1;
  if(qty > 1) item.qty = qty - 1;
  else c.inventory = (c.inventory||[]).filter(function(i){ return i!==item; });
  return r;
}

/* ---- The Inventory tab's Magic Items card ----
   Magic things that aren't a weapon or armor (those keep their own cards):
   an item from the magic items list, a Potion of Healing from the gear
   list, one the 2024 artificer replicated, or a Master Scrivener's scroll.
   (The card takes infused items too, see js/render/panels/inventory.js.) */
export function isMagicGear(item){
  if(!item || item.type==="weapon" || item.type==="armor") return false;
  return !!(magicItemDef(item) || potionHealing(item) || item.replica || item.scrivener);
}

/* ---- Heavy Holster ---- */
export function holsterKnives(item){
  var d = magicItemDef(item);
  if(!d || !d.holster) return 0;
  var n = Number(item.knives);
  return Math.max(0, Math.min(d.holster.capacity, isNaN(n) ? d.holster.capacity : n));
}

/* The working holster: the first attuned one (a creature can't attune to
   more than one copy of an item), or null. */
function activeHolster(c){
  return (c.inventory||[]).find(function(i){ return magicItemActive(i) && magicItemDef(i).holster; }) || null;
}

/* Extra damage on every attack: the knives in the attuned holster. */
export function holsterDamageBonus(c){
  var h = activeHolster(c);
  return h ? holsterKnives(h) * magicItemDef(h).holster.damagePerKnife : 0;
}

/* Speed parts for computeSpeed: an attuned holster with no knives in it. */
export function holsterSpeedParts(c){
  var h = activeHolster(c);
  return h && holsterKnives(h)===0 ? [{name: h.name || h.magicItem, value: magicItemDef(h).holster.emptySpeed, why: "holster empty"}] : [];
}

/* ---- Duality (a coin flipped for a boon) ----
   The row keeps `coin`: {used (charges spent), flip (the side it landed
   on while a boon is still to be chosen), boons ([{id, type}] in play;
   type is the damage type picked, for extra damage or a resistance)}.
   A boon lasts its minutes (ended by hand or by any rest) or, without
   minutes, until it's used or the next long rest. The same boon can't be
   in play twice. */
function coinOf(item){ return item.coin || {used: 0, flip: "", boons: []}; }
function coinState(item){
  if(!item.coin) item.coin = {used: 0, flip: "", boons: []};
  if(!item.coin.boons) item.coin.boons = [];
  return item.coin;
}
export function coinCharges(item){
  var d = magicItemDef(item);
  if(!d || !d.coin) return 0;
  return Math.max(0, d.coin.charges - (Number(coinOf(item).used)||0));
}
/* A boon's rules by id, from any coin in the data. */
export function coinBoonDef(id){
  var found = null;
  Object.keys(MAGIC_ITEM_DATA).forEach(function(n){
    var coin = MAGIC_ITEM_DATA[n].coin;
    if(!coin) return;
    Object.keys(coin.sides).forEach(function(s){
      coin.sides[s].boons.forEach(function(b){ if(b.id===id) found = b; });
    });
  });
  return found;
}
/* Every boon in play on this character: [{item, def, type, side}]
   ("angel" or "demon"). */
export function activeBoons(c){
  var out = [];
  (c.inventory||[]).forEach(function(i){
    var d = magicItemDef(i);
    if(!d || !d.coin || !magicItemActive(i)) return;
    (coinOf(i).boons||[]).forEach(function(b){
      var def = coinBoonDef(b.id);
      var side = Object.keys(d.coin.sides).find(function(s){ return d.coin.sides[s].boons.indexOf(def)!==-1; }) || "";
      if(def) out.push({item: i, def: def, type: b.type || "", side: side});
    });
  });
  return out;
}
/* Spend a charge and flip: "angel" or "demon" (rand() below 0.5 is
   angel). Null when out of charges or a boon from the last flip is still
   to be chosen. */
export function flipCoin(item, rand){
  var d = magicItemDef(item);
  var st = coinState(item);
  if(!d || !d.coin || st.flip || coinCharges(item) <= 0) return null;
  st.used = (Number(st.used)||0) + 1;
  st.flip = (rand || Math.random)() < 0.5 ? "angel" : "demon";
  return st.flip;
}
/* Every spent charge comes back (a long rest, or Restore on its card).
   The boons in play and a flip still to be chosen stay. How many came back. */
export function restoreCoin(item){
  var d = magicItemDef(item);
  if(!d || !d.coin) return 0;
  var back = d.coin.charges - coinCharges(item);
  if(back) coinState(item).used = 0;
  return back;
}
/* Why this boon can't be chosen from the coin's last flip now, or "". */
export function boonProblem(c, item, id){
  var d = magicItemDef(item);
  var st = coinOf(item);
  var side = d && d.coin && st.flip && d.coin.sides[st.flip];
  if(!side || !side.boons.some(function(b){ return b.id===id; })) return "Not on the side the coin landed on.";
  if(activeBoons(c).some(function(a){ return a.def.id===id; })) return "Already in play.";
  return "";
}
/* Take a boon from the last flip (`type`: the damage type it needs). */
export function chooseBoon(c, item, id, type){
  if(boonProblem(c, item, id)) return false;
  var def = coinBoonDef(id);
  if(def.damage && def.damage.types.indexOf(type)===-1) type = def.damage.types[0];
  if(def.resistance && !type) return false;
  var st = coinState(item);
  st.boons.push(type ? {id: id, type: type} : {id: id});
  st.flip = "";
  return true;
}
/* After a flip: when every boon on that side is already in play,
   there's nothing to choose, so the flip ends there. True if it did.
   (Two charges can't do it, but charges restored by hand or an older
   save can, and the coin must never get stuck.) */
export function closeEmptyFlip(c, item){
  var d = magicItemDef(item);
  var st = coinOf(item);
  var side = d && d.coin && st.flip && d.coin.sides[st.flip];
  if(!side || side.boons.some(function(b){ return !boonProblem(c, item, b.id); })) return false;
  coinState(item).flip = "";
  return true;
}
/* End a boon (its time is up, or it was used). */
export function endBoon(item, id){
  var st = coinState(item);
  st.boons = st.boons.filter(function(b){ return b.id!==id; });
}
export function coinAcBonus(c){
  return activeBoons(c).reduce(function(a, b){ return a + (b.def.ac||0); }, 0);
}
export function coinAttackBonus(c){
  return activeBoons(c).reduce(function(a, b){ return a + (b.def.attack||0); }, 0);
}
/* Advantage on the next ability check, as a roll mode, or null. */
export function nextCheckAdvantage(c){
  return activeBoons(c).some(function(b){ return b.def.checkAdvantage; })
    ? {mode: "adv", reason: "Duality: advantage on your next ability check"} : null;
}
/* An ability check was rolled with it: it's used up. True if one was. */
export function useNextCheck(c){
  var used = false;
  activeBoons(c).forEach(function(b){ if(b.def.checkAdvantage){ endBoon(b.item, b.def.id); used = true; } });
  return used;
}
/* Extra damage waiting for the next attack: [{item, def, type, qty, die}]. */
export function nextAttackDamage(c){
  return activeBoons(c).filter(function(b){ return b.def.damage; }).map(function(b){
    return {item: b.item, def: b.def, type: b.type || b.def.damage.types[0], qty: b.def.damage.qty, die: b.def.damage.die};
  });
}
export function coinResistances(c){
  return activeBoons(c).filter(function(b){ return b.def.resistance && b.type; }).map(function(b){ return b.type; });
}
/* A long rest (dawn): every coin's charges come back, an item with
   charges rolls for the ones it regains, and every boon still in play
   ends, the ones waiting for the next roll too, so unused boons can't
   pile up from one day to the next. A flip still waiting for its choice
   is dropped. {recharged: item names, ended: boons}. `roll` is for tests. */
export function magicItemsOnLongRest(c, roll){
  var ended = endBoons(c, function(){ return true; });
  var recharged = regainCharges(c, roll).map(function(r){ return r.name + " (+" + r.got + " charge" + (r.got===1 ? "" : "s") + ")"; });
  (c.inventory||[]).forEach(function(i){
    // (A Spell-Refueling Ring works again from dawn.)
    if(i.refuelUsed){ delete i.refuelUsed; recharged.push(i.name || i.magicItem); }
    var d = magicItemDef(i);
    if(!d || !d.coin || !i.coin) return;
    i.coin.flip = "";
    if(restoreCoin(i)) recharged.push(i.name || i.magicItem);
  });
  return {recharged: recharged, ended: ended};
}
/* A short rest (an hour) outlasts every boon that runs for minutes; the
   ones waiting for the next roll stay until a long rest. The boons that
   ended, by text. */
export function endTimedBoons(c){
  return endBoons(c, function(def){ return !!def.minutes; });
}
function endBoons(c, which){
  var ended = [];
  activeBoons(c).forEach(function(b){ if(which(b.def)){ endBoon(b.item, b.def.id); ended.push("Duality (" + boonLabel(b) + ")"); } });
  return ended;
}
/* A short name for a boon in play ("+1 AC", "resistance to fire"). */
export function boonLabel(b){
  var d = b.def;
  if(d.ac) return "+" + d.ac + " AC";
  if(d.attack) return "+" + d.attack + " to attack rolls";
  if(d.checkAdvantage) return "advantage on your next ability check";
  if(d.damage) return "next attack +" + d.damage.qty + "d" + d.damage.die + " " + (b.type || d.damage.types[0]).toLowerCase();
  if(d.resistance) return "resistance to " + (b.type || "a damage type").toLowerCase();
  return d.text;
}

/* ---- Flame Tongue ----
   A bonus action lights the blade (`ablaze` on the row) for extra damage
   on every hit. The flames go out when it's dropped or sheathed (no
   longer held) or its magic stops (attunement ended), so they're cleared
   here the next time they're looked at. */
export function weaponFlames(item){
  var d = magicItemDef(item);
  return d && d.ablaze && magicItemActive(item) ? d.ablaze : null;
}
export function flamesOn(item){
  if(item.ablaze && !(item.equipped && weaponFlames(item))) delete item.ablaze;
  return !!item.ablaze;
}

/* ---- Sun Blade ----
   Only a hilt until a bonus action makes the blade (`lit` on the row):
   then it's a finesse weapon dealing the blade's damage type, with extra
   dice against undead, and it sheds light (`bladeLight` on the row: the
   bright radius, the dim one the same). The blade vanishes when the hilt
   leaves your hand or its magic stops, cleared here the next time it's
   looked at, like the Flame Tongue's flames. */
export function weaponBlade(item){
  var d = magicItemDef(item);
  return d && d.blade && magicItemActive(item) ? d.blade : null;
}
export function bladeOn(item){
  if(item.lit && !(item.equipped && weaponBlade(item))) { delete item.lit; delete item.bladeLight; }
  return !!item.lit;
}
/* Why it can't attack now, or "" (it isn't a hilt, or the blade is out). */
export function bladeProblem(item){
  var d = magicItemDef(item);
  if(!d || !d.blade || bladeOn(item)) return "";
  if(!magicItemActive(item)) return "Only a hilt: attune to it to make the blade";
  if(!item.equipped) return "Only a hilt: hold it, then make the blade (a bonus action)";
  return "Only a hilt: make the blade first (a bonus action)";
}
/* The light it sheds while the blade is out, in feet: {bright, dim}
   (dim light reaches that much farther), or null. */
export function bladeLight(item){
  var b = weaponBlade(item);
  if(!b || !b.light || !bladeOn(item)) return null;
  var r = Number(item.bladeLight) || b.light.bright;
  return {bright: r, dim: r, min: b.light.min, max: b.light.max, step: b.light.step};
}
/* An action widens (+1) or narrows (-1) the light by one step, both
   radiuses together. False when it's already at the limit. */
export function stepBladeLight(item, dir){
  var l = bladeLight(item);
  if(!l) return false;
  var r = l.bright + dir * l.step;
  if(r < l.min || r > l.max) return false;
  item.bladeLight = r;
  return true;
}

/* ---- Dragon Wing Bow ----
   Each bow is tied to one dragon's damage type (`breathType` on the row,
   picked when it's added). While its magic works, a hit deals the extra
   dice of that type. With no ammunition loaded it makes its own arrow,
   which deals that type instead of piercing (`breathArrows` on the row,
   cleared the next time it's looked at once the magic stops). */
export function bowBreath(item){
  var d = magicItemDef(item);
  if(!d || !d.breath || !magicItemActive(item) || d.breath.types.indexOf(item.breathType)===-1) return null;
  return {qty: d.breath.qty, die: d.breath.die, type: item.breathType};
}
/* The types it can be (a bow with none picked yet asks for one), or []. */
export function breathTypesFor(item){
  var d = magicItemDef(item);
  return d && d.breath ? d.breath.types.slice() : [];
}
export function breathArrowsOn(item){
  if(item.breathArrows && !bowBreath(item)) delete item.breathArrows;
  return !!item.breathArrows;
}
