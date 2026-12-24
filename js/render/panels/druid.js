import { save } from "../../core/state.js";
import { landsAidDice, druidDc, resourceLeft as characterResourceLeft, clamp, maxHp, ordinal, spellSlotsLeft, spendSpellSlot, endWildShape, dragonShapeType, endDragonShape, naturalRecoveryBudget, recoverableSlots, recoverSlots, balmDiceLimit, setCosmicOmen } from "../../core/helpers.js";
import { renderAll } from "../sheet.js";
import { makeDiceSvg, makeDicesSvg } from "../../ui/svg-icons.js";
import { openBottomSheet } from "../../ui/bottom-sheet.js";
import { themedPicker } from "../../ui/themed-picker.js";
import { showActionToast } from "../../ui/toast.js";
import { performRoll, logRoll } from "../../dice/dice.js";
import { sheetTop, lead, sheetButton } from "./paladin.js";
import { wildCompanionHours, summonWildCompanion } from "../../core/companions.js";

/* ---------------- Druid ----------------
   The rows Class resources add for Wild Shape (its uses, with a short line
   while in a form: the form itself is on the Wild Shape tab, wild-shape.js),
   Natural Recovery, Cosmic Omen and Balm of the Summer Court. */
export function buttonRow(){
  var row = document.createElement("div");
  row.className = "inv-roll-actions fx-rolls";
  return row;
}
export function rollBtn(icon, text, title, onClick){
  var b = document.createElement("button");
  b.type = "button"; b.className = "btn small inv-roll-btn res-roll-btn";
  b.innerHTML = icon;
  b.appendChild(document.createTextNode(text));
  if(title) b.title = title;
  b.addEventListener("click", onClick);
  return b;
}

/* ---- Class resources ---- */
export function druidResourceRow(c, r){
  if(r.key==="Druid:wild_shape") return wildShapeExtras(c, r);
  if(r.key==="Druid:wild_resurgence") return resurgenceRow(c, r);
  if(r.key==="Druid:nature_magician") return natureMagicianRow(c, r);
  if(r.key==="Druid:natural_recovery") return slotRecoveryRow(c, r, naturalRecoveryBudget(c));
  if(r.key==="Druid:cosmic_omen") return omenRow(c, r);
  if(r.key==="Druid:balm_of_the_summer_court") return balmPicker(c, r);
  return null;
}
/* The Wild Shape row on Vitals: the form you're in, with the way back
   (the rest is on the Wild Shape tab), then a 2024 druid's Wild
   Resurgence (a slot for a use, 5) and Land's Aid (Land 3). */
function wildShapeExtras(c, r){
  var wrap = document.createElement("div");
  var now = formLine(c);
  if(now) wrap.appendChild(now);
  var lv = (c.classes||[]).find(function(x){ return x.name==="Druid" && x.edition==="2024"; });
  if(!lv) return now ? wrap : null;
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
/* "Your form: Wolf" (or "Red dragon") and Turn back, while in a beast
   form or the Circle of Dragons' dragon shape. */
function formLine(c){
  var dragon = dragonShapeType(c);
  if(!dragon && (!c.wildShape || c.wildShape.polymorph)) return null;
  var row = buttonRow();
  row.classList.add("ws-now");
  var t = document.createElement("span");
  t.className = "res-hint";
  t.textContent = "Your form: " + (dragon ? dragon + " dragon" : c.wildShape.form);
  row.appendChild(t);
  var back = rollBtn("", "Turn back", "Bonus action on your turn", function(){ turnBack(c); });
  back.setAttribute("aria-label", dragon ? "Turn back from Dragon Shape" : "Turn back from Wild Shape");
  row.appendChild(back);
  return row;
}
/* Back to your own shape, from a beast form or the dragon shape (whose
   temporary hit points go with it). */
export function turnBack(c){
  if(dragonShapeType(c)){
    var lost = Number(c.hp && c.hp.temp) || 0;
    endDragonShape(c);
    logRoll("Dragon Shape", "Back to your own shape." + (lost ? " The " + lost + " temporary HP left are gone." : ""));
  } else {
    // (Polymorph, a transmuter's Shapechanger, ends its spell the same way.)
    var poly = !!(c.wildShape && c.wildShape.polymorph);
    endWildShape(c);
    logRoll(poly ? "Polymorph" : "Wild Shape", "Back to your own shape.");
  }
  save(); renderAll();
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
