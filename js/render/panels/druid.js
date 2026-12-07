import { save } from "../../core/state.js";
import { moonConBonus, formHitDice, landsAidDice, druidDc, resourceLeft as characterResourceLeft, clamp, fmtMod, maxHp, ordinal, plainAttackRollMode, spellSlotsLeft, spendSpellSlot, wildForm, wildShapeOptions, wildShapeCost, wildShapeProblem, wildShapeLimit, startWildShape, endWildShape, hasPrimalStrike, hasCombatWildShape, naturalRecoveryBudget, recoverableSlots, recoverSlots, balmDiceLimit, setCosmicOmen } from "../../core/helpers.js";
import { WILD_SHAPE_ELEMENTALS, wildShapeForm } from "../../data/wild-shapes.js";
import { knownForms, knownFormsMax, learnForm, forgetForm, wildShapeEligible, KNOWN_FORMS_SUGGESTED } from "../../core/druid.js";
import { makeCard, renderAll } from "../sheet.js";
import { makeDiceSvg, makeDicesSvg } from "../../ui/svg-icons.js";
import { openBottomSheet } from "../../ui/bottom-sheet.js";
import { themedPicker } from "../../ui/themed-picker.js";
import { showActionToast } from "../../ui/toast.js";
import { performRoll, logRoll } from "../../dice/dice.js";
import { rollAttack } from "./sheet-rolls.js";
import { sheetTop, lead, sheetButton } from "./paladin.js";
import { wildCompanionHours, summonWildCompanion } from "../../core/companions.js";

/* ---------------- Druid ----------------
   The Wild Shape card and its picker (Vitals), and the rows Class resources
   add for Natural Recovery, Cosmic Omen and Balm of the Summer Court. */
function speedText(form){
  var s = form.speed;
  return [s.walk ? s.walk + " ft" : ""].concat(["fly", "swim", "climb", "burrow"].filter(function(t){ return s[t]; }).map(function(t){ return t + " " + s[t] + " ft"; })).filter(Boolean).join(", ");
}
function buttonRow(){
  var row = document.createElement("div");
  row.className = "inv-roll-actions fx-rolls";
  return row;
}
function rollBtn(icon, text, title, onClick){
  var b = document.createElement("button");
  b.type = "button"; b.className = "btn small inv-roll-btn res-roll-btn";
  b.innerHTML = icon;
  b.appendChild(document.createTextNode(text));
  if(title) b.title = title;
  b.addEventListener("click", onClick);
  return b;
}

/* ---- Wild Shape ---- */
/* Only what this druid can turn into now, by challenge rating. */
function wildShapePicker(c, r){
  var left = r.max===Infinity ? Infinity : r.max - r.used;
  if(left <= 0) return null;
  var groups = {};
  wildShapeOptions(c).forEach(function(f){
    var g = WILD_SHAPE_ELEMENTALS.indexOf(f.name)!==-1 ? "Elementals (2 uses)" : "CR " + f.cr;
    (groups[g] = groups[g] || []).push({value: f.name, label: f.name});
  });
  var wrap = document.createElement("div");
  wrap.className = "res-pick";
  wrap.appendChild(themedPicker({key: "wild-shape", groups: groups, value: "", search: true, sheet: true,
    placeholder: c.wildShape ? "Change form..." : "Transform into...", ariaLabel: "Wild Shape: choose a form",
    reasonFor: function(v){ return wildShapeProblem(c, v) ? "2 uses" : ""; },
    detailFor: function(v){ var f = wildShapeForm(v); return "AC " + f.ac + ", " + f.hp + " HP, " + speedText(f); },
    onPick: function(v){
      if(!startWildShape(c, v)) return;
      logRoll("Wild Shape", "Transformed into: " + v + " (" + wildShapeCost(v) + (wildShapeCost(v)===1 ? " use" : " uses") + ").");
      showActionToast("You are a " + v.toLowerCase() + ". Your form is on the Wild Shape card.");
      save(); renderAll();
    }}));
  return wrap;
}
/* Shown while transformed: the form's attacks, what it can do, and the way back. */
export function renderWildShapeCard(c){
  var form = wildForm(c);
  // (A transmuter's Shapechanger: the Polymorph spell, on this same card.)
  var poly = !!c.wildShape.polymorph;
  var card = makeCard(poly ? "Polymorph" : "Wild Shape");
  var list = document.createElement("div");
  list.className = "res-list";
  var row = document.createElement("div");
  row.className = "res-row fx-row on";
  var info = document.createElement("div");
  info.className = "res-info";
  var name = document.createElement("div");
  name.className = "res-name";
  name.textContent = form.name;
  var hours = poly ? 1 : wildShapeLimit(c).hours;
  [["CR " + form.cr], ["Up to " + hours + (hours===1 ? " hour" : " hours")]].forEach(function(t){
    var tag = document.createElement("span");
    tag.className = "res-reset";
    tag.textContent = t[0];
    name.appendChild(tag);
  });
  info.appendChild(name);
  var now = document.createElement("div");
  now.className = "fx-now";
  now.textContent = c.wildShape.own ? "You keep your own hit points" + (Number(c.hp.temp) ? ", with " + c.hp.temp + " temporary" : "") + (moonConBonus(c) ? ". Improved Circle Forms: +" + moonConBonus(c) + " to CON saves, and radiant damage if you like" : "")
    : "Your own hit points: " + c.wildShape.normal + (poly ? " · You can't speak or cast spells, and your gear does nothing" : hasPrimalStrike(c) ? " · Your attacks count as magical" : "");
  info.appendChild(now);
  attackRows(c, form).forEach(function(r){ info.appendChild(r); });
  if(hasCombatWildShape(c)){
    var pick = healPicker(c);
    if(pick) info.appendChild(pick);
  }
  var details = buttonRow();
  details.appendChild(rollBtn("", "Stat block", "Everything this form can do", function(){ openFormSheet(form); }));
  info.appendChild(details);
  row.appendChild(info);

  var ctrl = document.createElement("div");
  ctrl.className = "res-ctrl";
  var back = document.createElement("button");
  back.type = "button"; back.className = "btn small";
  back.textContent = "Turn back";
  back.title = poly ? "End the spell (no action needed)" : "Bonus action on your turn";
  back.setAttribute("aria-label", "Turn back from " + (poly ? "Polymorph" : "Wild Shape"));
  back.addEventListener("click", function(){
    endWildShape(c);
    logRoll(poly ? "Polymorph" : "Wild Shape", "Back to your own shape.");
    save(); renderAll();
  });
  ctrl.appendChild(back);
  row.appendChild(ctrl);
  list.appendChild(row);
  card.appendChild(list);
  return card;
}
function attackRows(c, form){
  var roll = plainAttackRollMode(c);
  return form.attacks.map(function(a){
    var row = buttonRow();
    var parts = a.dice ? a.dice.split("d") : null;
    var hit = parts ? {qty: Number(parts[0]), die: Number(parts[1]), bonus: a.bonus, melee: a.melee, label: form.name + " " + a.name} : undefined;
    var tag = roll.mode==="dis" ? " (Dis)" : roll.mode==="adv" ? " (Adv)" : "";
    var atk = rollBtn(makeDiceSvg(), a.name + " " + fmtMod(a.toHit) + tag, roll.reason || a.text, function(){ rollAttack(c, a.toHit, roll.mode, form.name + ": " + a.name, hit); });
    row.appendChild(atk);
    var damage = (a.dice ? a.dice + (a.bonus ? fmtMod(a.bonus) : "") : a.bonus) + " " + a.damageType;
    if(parts) row.appendChild(rollBtn(makeDicesSvg(), damage, a.text, function(){ performRoll(hit.die, hit.qty, a.bonus, "none", form.name + ": " + a.name + " (" + a.damageType + ")"); }));
    else { var flat = document.createElement("span"); flat.className = "res-hint"; flat.textContent = damage; row.appendChild(flat); }
    // (Primal Strike and Lunar Form add to a form's hit.)
    formHitDice(c).forEach(function(d){
      row.appendChild(rollBtn(makeDicesSvg(), d.text, d.title, function(){ performRoll(d.die, d.qty, 0, "none", form.name + ": " + d.label); }));
    });
    return row;
  });
}
/* Combat Wild Shape (Moon 2): 1d8 per level of the slot spent. */
function healPicker(c){
  var slots = spellSlotsLeft(c);
  if(!slots.length) return null;
  var wrap = document.createElement("div");
  wrap.className = "res-pick";
  var items = slots.map(function(s, i){ return {value: String(i), label: ordinal(s.level) + "-level " + (s.pact ? "pact slot" : "slot") + ": " + s.level + "d8"}; });
  wrap.appendChild(themedPicker({key: "combat-wild-shape", groups: {"": items}, value: "", placeholder: "Heal with a spell slot...", ariaLabel: "Combat Wild Shape: spend a spell slot to heal",
    onPick: function(v){
      var slot = slots[Number(v)];
      spendSpellSlot(c, slot);
      save(); renderAll();
      performRoll(8, slot.level, 0, "none", "Combat Wild Shape (" + ordinal(slot.level) + "-level slot)", {onResult: function(r){
        c.hp.current = clamp((Number(c.hp.current)||0) + r.total, 0, maxHp(c));
        save(); renderAll();
      }});
    }}));
  return wrap;
}
function openFormSheet(form){
  var lines = function(body, title, list){
    if(!list || !list.length) return;
    var h = document.createElement("div");
    h.className = "pal-sheet-head";
    h.textContent = title;
    body.appendChild(h);
    list.forEach(function(x){
      var p = document.createElement("p");
      p.className = "res-hint";
      var b = document.createElement("b");
      b.textContent = x.name + ". ";
      p.appendChild(b);
      p.appendChild(document.createTextNode(x.text));
      body.appendChild(p);
    });
  };
  openBottomSheet(function(body, refresh, close){
    sheetTop(body, form.name, close);
    lead(body, form.size + ", CR " + form.cr + ", AC " + form.ac + ", " + form.hp + " HP (" + form.hd + "), speed " + speedText(form) +
      ", STR " + form.str + ", DEX " + form.dex + ", CON " + form.con + ".");
    var wards = [["Resistances", form.resist], ["Immunities", form.immune], ["Vulnerabilities", form.vulnerable]].filter(function(w){ return w[1]; })
      .map(function(w){ return {name: w[0], text: w[1]}; });
    lines(body, "", wards);
    lines(body, "Traits", form.traits);
    lines(body, "Actions", (form.actions||[]).concat(form.attacks.map(function(a){ return {name: a.name, text: a.text}; })));
    lines(body, "Reactions", form.reactions);
  });
}

/* ---- Class resources ---- */
export function druidResourceRow(c, r){
  if(r.key==="Druid:wild_shape") return wildShapeExtras(c, r, wildShapePicker(c, r));
  if(r.key==="Druid:wild_resurgence") return resurgenceRow(c, r);
  if(r.key==="Druid:nature_magician") return natureMagicianRow(c, r);
  if(r.key==="Druid:natural_recovery") return slotRecoveryRow(c, r, naturalRecoveryBudget(c));
  if(r.key==="Druid:cosmic_omen") return omenRow(c, r);
  if(r.key==="Druid:balm_of_the_summer_court") return balmPicker(c, r);
  return null;
}
/* The 2024 Wild Shape row: Wild Resurgence's slot for a use (5) and Land's
   Aid (Land 3) under the form picker. */
function wildShapeExtras(c, r, picker){
  var lv = (c.classes||[]).find(function(x){ return x.name==="Druid" && x.edition==="2024"; });
  if(!lv) return picker;
  var wrap = document.createElement("div");
  wrap.appendChild(knownFormsBlock(c));
  if(picker) wrap.appendChild(picker);
  var row = buttonRow(), left = r.max - r.used;
  if((Number(lv.level)||1) >= 5 && left <= 0){
    var slots = spellSlotsLeft(c).filter(function(s){ return !s.pact; });
    var b = rollBtn("", slots.length ? "A " + ordinal(slots[0].level) + "-level slot for a use" : "No slot for a use", "Wild Resurgence: once on each of your turns, spend a spell slot to get a use of Wild Shape back", function(){
      if(!slots.length) return;
      spendSpellSlot(c, slots[0]);
      c.resourcesUsed[r.key] = Math.max(0, r.used - 1);
      logRoll("Wild Resurgence", "Spent a " + ordinal(slots[0].level) + "-level slot for a use of Wild Shape.");
      save(); renderAll();
    });
    b.disabled = !slots.length;
    row.appendChild(b);
  }
  var aid = landsAidDice(c);
  if(aid){
    var a = rollBtn(makeDicesSvg(), "Land's Aid · 1 use", "A Magic action: CON save (DC " + druidDc(c) + ") for " + aid + "d6 necrotic in a 10-ft sphere within 60 ft, half on a success. One creature there regains " + aid + "d6 hit points.", function(){
      if(left <= 0) return;
      c.resourcesUsed[r.key] = r.used + 1;
      save(); renderAll();
      performRoll(6, aid, 0, "none", "Land's Aid (Necrotic, CON DC " + druidDc(c) + ", half on a success)", function(res){
        return res ? {lead: "One creature there regains:", options: [{label: "Roll " + aid + "d6 healing", title: "A creature you choose in the sphere", use: function(){ performRoll(6, aid, 0, "none", "Land's Aid: hit points regained"); return {silent: true}; }}]} : null;
      });
    });
    a.disabled = left <= 0;
    row.appendChild(a);
  }
  if(row.childNodes.length) wrap.appendChild(row);
  return wrap.childNodes.length ? wrap : null;
}
/* The 2024 druid's Known Forms: the chosen ones as chips (× forgets one,
   to swap it after a long rest), a picker for the rest, and the book's
   four suggestions in one tap while none are chosen. */
function knownFormsBlock(c){
  var box = document.createElement("div");
  box.className = "ws-known";
  var known = knownForms(c), max = knownFormsMax(c);
  var head = document.createElement("div");
  head.className = "ws-known-head";
  head.textContent = "Known forms: " + known.length + " of " + max;
  box.appendChild(head);
  if(known.length){
    var chips = document.createElement("div");
    chips.className = "ws-known-chips";
    known.forEach(function(n){
      var chip = document.createElement("button");
      chip.type = "button";
      chip.className = "ws-known-chip";
      chip.title = "Forget " + n + " (after a long rest you can swap one known form for another)";
      chip.setAttribute("aria-label", "Forget " + n);
      chip.innerHTML = "<span></span><span aria-hidden='true'>×</span>";
      chip.firstChild.textContent = n;
      chip.addEventListener("click", function(){ forgetForm(c, n); save(); renderAll(); });
      chips.appendChild(chip);
    });
    box.appendChild(chips);
  }
  if(known.length < max){
    var open = wildShapeEligible(c).filter(function(f){ return known.indexOf(f.name)===-1 && WILD_SHAPE_ELEMENTALS.indexOf(f.name)===-1; });
    if(!known.length){
      var tip = document.createElement("div");
      tip.className = "res-hint";
      tip.textContent = "Choose the " + max + " beasts you can turn into. You can swap one after each long rest.";
      box.appendChild(tip);
      var picks = KNOWN_FORMS_SUGGESTED.filter(function(n){ return open.some(function(f){ return f.name===n; }); }).slice(0, max);
      if(picks.length){
        var row = buttonRow();
        row.appendChild(rollBtn("", "Use the book's picks: " + picks.join(", "), "The Player's Handbook's suggestions", function(){
          picks.forEach(function(n){ learnForm(c, n); });
          save(); renderAll();
        }));
        box.appendChild(row);
      }
    }
    var groups = {};
    open.forEach(function(f){ (groups["CR " + f.cr] = groups["CR " + f.cr] || []).push({value: f.name, label: f.name}); });
    var wrap = document.createElement("div");
    wrap.className = "res-pick";
    wrap.appendChild(themedPicker({key: "wild-shape-learn", groups: groups, value: "", search: true, sheet: true,
      placeholder: "Learn a form...", ariaLabel: "Wild Shape: learn a form",
      detailFor: function(v){ var f = wildShapeForm(v); return "AC " + f.ac + ", " + f.hp + " HP, " + speedText(f); },
      onPick: function(v){ if(learnForm(c, v)){ save(); renderAll(); } }}));
    box.appendChild(wrap);
  }
  return box;
}
/* Wild Resurgence (2024 druid 5): a use of Wild Shape for a level 1 slot. */
function resurgenceRow(c, r){
  var ws = characterResourceLeft(c, "Druid:wild_shape"), slot = c.spellcasting && c.spellcasting.slots && c.spellcasting.slots[1];
  var spent = slot && (Number(slot.used)||0) > 0;
  var row = buttonRow();
  var b = rollBtn("", "1 use for a level 1 slot", "No action needed, once per long rest", function(){
    if(r.used >= r.max || ws <= 0 || !spent) return;
    c.resourcesUsed["Druid:wild_shape"] = (Number(c.resourcesUsed["Druid:wild_shape"])||0) + 1;
    c.resourcesUsed[r.key] = r.used + 1;
    slot.used = Number(slot.used) - 1;
    logRoll("Wild Resurgence", "Spent a use of Wild Shape for a level 1 spell slot.");
    save(); renderAll();
  });
  b.disabled = r.used >= r.max || ws <= 0 || !spent;
  if(b.disabled) b.title = r.used >= r.max ? "Used until a long rest" : ws <= 0 ? "No Wild Shape uses left" : "No spent level 1 slot";
  row.appendChild(b);
  return row;
}
/* Nature Magician (2024 Archdruid): unspent uses into one slot, 2 levels each. */
function natureMagicianRow(c, r){
  var ws = characterResourceLeft(c, "Druid:wild_shape"), slots = (c.spellcasting && c.spellcasting.slots) || {}, items = [];
  for(var n = 1; n <= Math.min(ws, 4); n++){
    var s = slots[2 * n];
    if(s && (Number(s.used)||0) > 0) items.push({value: String(n), label: n + (n===1 ? " use" : " uses") + ": a " + ordinal(2 * n) + "-level slot"});
  }
  if(r.used >= r.max || !items.length) return null;
  var wrap = document.createElement("div");
  wrap.className = "res-pick";
  wrap.appendChild(themedPicker({key: "nature-magician", groups: {"": items}, value: "", placeholder: "Turn uses into a slot...", ariaLabel: "Nature Magician: turn Wild Shape uses into a spell slot", sheet: true,
    onPick: function(v){
      var k = Number(v), slot = c.spellcasting.slots[2 * k];
      c.resourcesUsed["Druid:wild_shape"] = (Number(c.resourcesUsed["Druid:wild_shape"])||0) + k;
      c.resourcesUsed[r.key] = r.used + 1;
      slot.used = Number(slot.used) - 1;
      logRoll("Nature Magician", "Turned " + k + (k===1 ? " use" : " uses") + " of Wild Shape into a " + ordinal(2 * k) + "-level spell slot.");
      save(); renderAll();
    }}));
  return wrap;
}
/* Natural Recovery and Arcane Recovery. */
export function slotRecoveryRow(c, r, budget){
  var row = buttonRow(), spent = recoverableSlots(c);
  var b = rollBtn("", "Recover slots", "", function(){ openRecoverySheet(c, r, budget); });
  b.disabled = r.used >= r.max || !spent.length;
  b.title = r.used >= r.max ? "Used until a long rest" : !spent.length ? "No spent spell slots to recover" : "With a short rest";
  row.appendChild(b);
  return row;
}
/* Tap a slot to pick it, as many as the budget allows. */
function openRecoverySheet(c, r, budget){
  var picked = {};
  var cost = function(){ return Object.keys(picked).reduce(function(n, l){ return n + Number(l) * picked[l]; }, 0); };
  openBottomSheet(function(body, refresh, close){
    sheetTop(body, r.name, close);
    lead(body, "Pick spent slots worth up to " + budget + (budget===1 ? " level" : " levels") + ". Picked: " + cost() + ".");
    var list = document.createElement("div");
    list.className = "pal-sheet-list";
    recoverableSlots(c).forEach(function(s){
      var n = picked[s.level] || 0;
      list.appendChild(sheetButton(ordinal(s.level) + "-level slot: " + n + " of " + s.spent, function(){
        picked[s.level] = n + 1;
        refresh();
      }, n >= s.spent || cost() + s.level > budget));
    });
    list.appendChild(sheetButton("Clear", function(){ picked = {}; refresh(); }, !cost()));
    list.appendChild(sheetButton("Recover", function(){
      if(!recoverSlots(c, picked, budget)) return;
      if(!c.resourcesUsed) c.resourcesUsed = {};
      c.resourcesUsed[r.key] = r.used + 1;
      logRoll(r.name, "Recovered spell slots: " + Object.keys(picked).filter(function(l){ return picked[l]; }).map(function(l){ return picked[l] + " " + ordinal(Number(l)); }).join(", ") + ".");
      save(); close(); renderAll();
    }, !cost()));
    body.appendChild(list);
  });
}
/* Weal or Woe comes with each long rest, or from this button the first time. */
function omenRow(c, r){
  var row = buttonRow(), omen = c.cosmicOmen;
  if(!omen){
    row.appendChild(rollBtn(makeDiceSvg(), "Consult your star map", "Even: Weal. Odd: Woe.", function(){
      performRoll(6, 1, 0, "none", "Cosmic Omen", {onResult: function(x){
        logRoll("Cosmic Omen", setCosmicOmen(c, x.total) + " until your next long rest.");
        save(); renderAll();
      }});
    }));
    return row;
  }
  var word = omen==="Weal" ? "add" : "subtract";
  var b = rollBtn(makeDicesSvg(), omen + ": " + word + " 1d6", "Reaction: " + word + " the roll to a creature's attack roll, save or check", function(){
    c.resourcesUsed[r.key] = r.used + 1;
    save(); renderAll();
    performRoll(6, 1, 0, "none", "Cosmic Omen: " + omen + " (" + word + " it)");
  });
  b.disabled = r.used >= r.max;
  row.appendChild(b);
  return row;
}
/* Spend up to half the druid level in dice. */
function balmPicker(c, r){
  var most = Math.min(balmDiceLimit(c), r.max - r.used);
  if(most <= 0) return null;
  var items = [];
  for(var n = 1; n <= most; n++) items.push({value: String(n), label: n + (n===1 ? " die: " : " dice: ") + n + "d6 HP, " + n + " temp HP"});
  var wrap = document.createElement("div");
  wrap.className = "res-pick";
  wrap.appendChild(themedPicker({key: "balm", groups: {"": items}, value: "", placeholder: "Spend dice...", ariaLabel: "Balm of the Summer Court: dice to spend",
    onPick: function(v){
      var dice = Number(v);
      if(!c.resourcesUsed) c.resourcesUsed = {};
      c.resourcesUsed[r.key] = r.used + dice;
      save(); renderAll();
      performRoll(6, dice, 0, "none", "Balm of the Summer Court (+" + dice + " temporary HP)", function(x){
        if(!x) return null;
        return {lead: "For the creature you chose, or:", options: [{label: "Heal yourself " + x.total, title: "Temporary hit points don't stack: you keep the higher",
          use: function(){
            c.hp.current = clamp((Number(c.hp.current)||0) + x.total, 0, maxHp(c));
            if(dice > (Number(c.hp.temp)||0)) c.hp.temp = dice;
            save(); renderAll();
            return {silent: true};
          }}]};
      });
    }}));
  return wrap;
}

/* Wild Companion (Tasha's, druid 2): a use of Wild Shape casts Find
   Familiar, a fey that lasts half the druid level in hours. */
export function wildCompanionButton(c, r, ctx){
  var wildHours = r.key==="Druid:wild_shape" && wildCompanionHours(c);
  if(!wildHours) return null;
  var remaining = ctx.remaining, setUsed = ctx.setUsed;
  var wildRow = document.createElement("div");
  wildRow.className = "inv-roll-actions fx-rolls";
  var wildBtn = document.createElement("button");
  wildBtn.type = "button"; wildBtn.className = "btn small inv-roll-btn res-roll-btn";
  wildBtn.textContent = "Wild Companion · 1 use";
  var lasts = wildHours==="long" ? "until your next long rest" : wildHours + (wildHours===1 ? " hour" : " hours");
  wildBtn.disabled = remaining<=0;
  wildBtn.title = remaining<=0 ? "No Wild Shape uses left" : (wildHours==="long" ? "Magic action" : "Action") + ": spend a use of Wild Shape to cast Find Familiar. The familiar is a fey and lasts " + lasts + ".";
  wildBtn.addEventListener("click", function(){
    summonWildCompanion(c);
    logRoll("Wild Companion", "Cast Find Familiar with a use of Wild Shape. The fey familiar lasts " + lasts + ".");
    var form = c.companions && c.companions.familiar && c.companions.familiar.choice;
    showActionToast(form ? "Your " + form.toLowerCase() + " appears. It lasts " + lasts + "." : "Your familiar appears. Choose its form on the Companions tab.");
    if(r.max!==Infinity) setUsed(r.used+1); else { save(); renderAll(); }
  });
  wildRow.appendChild(wildBtn);
  return wildRow;
}
