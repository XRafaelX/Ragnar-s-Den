import { save, getActive } from "../../core/state.js";
import { clamp, maxHp, ordinal, classLevelOf, arcaneRecoveryBudget, overchannelDice, wardUp, wardLeft, restoreWard, hasProjectedWard, projectWard, wardSlotRefill, songOfDefenseSlots, convergeFuture, transpositionBack, wizardDc, shapechangerForms, shapechangeProblem, startShapechange, oneWithTheWordReady, writeScroll, endEffect, spellSlotsLeft, spendSpellSlot, rollPortent, usePortent, readyPortent, cancelPortent, takePortent, expertDivinationChoices, grimHarvest, powerSurgeDamage, STONE_BENEFITS, stoneBenefit, consumeStone, spendResource } from "../../core/helpers.js";
import { renderAll } from "../sheet.js";
import { makeDiceSvg, makeDicesSvg } from "../../ui/svg-icons.js";
import { themedPicker } from "../../ui/themed-picker.js";
import { showActionToast } from "../../ui/toast.js";
import { performRoll, logRoll, setFate } from "../../dice/dice.js";
import { openBottomSheet } from "../../ui/bottom-sheet.js";
import { sheetTop, lead, sheetButton } from "./paladin.js";
import { slotRecoveryRow } from "./druid.js";
import { scrivenerSpells } from "../../core/spell-scaling.js";

/* ---------------- Wizard ----------------
   What the schools add to Class resources: Arcane Recovery, Overchannel,
   Arcane Ward, Portent, Grim Harvest, Power Surge, the transmuter's stone,
   Convergent Future and Violent Attraction. */
function buttonRow(){
  var row = document.createElement("div");
  row.className = "inv-roll-actions fx-rolls";
  return row;
}
function rowBtn(text, title, onClick, icon){
  var b = document.createElement("button");
  b.type = "button"; b.className = "btn small inv-roll-btn res-roll-btn";
  if(icon) b.innerHTML = icon;
  b.appendChild(document.createTextNode(text));
  if(title) b.title = title;
  b.addEventListener("click", onClick);
  return b;
}
function picker(opts){
  var wrap = document.createElement("div");
  wrap.className = "res-pick";
  wrap.appendChild(themedPicker(opts));
  return wrap;
}
export function wizardResourceRow(c, r){
  if(r.key==="Wizard:arcane_recovery") return slotRecoveryRow(c, r, arcaneRecoveryBudget(c));
  if(r.key==="Wizard:overchannel_free") return overchannelPicker(c, r);
  if(r.key==="Wizard:arcane_ward") return wardRow(c, r);
  if(r.key==="Wizard:portent") return portentRow(c);
  if(r.key==="Wizard:expert_divination") return expertDivinationPicker(c);
  if(r.key==="Wizard:master_scrivener") return scrivenerRow(c, r);
  if(r.key==="Wizard:grim_harvest") return grimHarvestPicker(c);
  if(r.key==="Wizard:power_surges") return surgeRow(c, r);
  if(r.key==="Wizard:transmuters_stone") return stonePicker(c);
  if(r.key==="Wizard:shapechanger") return shapechangerRow(c, r);
  if(r.key==="Wizard:master_transmuter") return masterPicker(c, r);
  if(r.key==="Wizard:benign_transposition") return transpositionRow(c, r);
  if(r.key==="Wizard:momentary_stasis") return stasisRow(c, r);
  if(r.key==="Wizard:convergent_future") return convergentRow(c);
  if(r.key==="Wizard:violent_attraction") return attractionRow(c, r);
  return null;
}
/* The first is free. After that the spell's level sets the dice. */
function overchannelPicker(c, r){
  var items = [1, 2, 3, 4, 5].map(function(l){
    var dice = overchannelDice(c, l);
    return {value: String(l), label: ordinal(l) + "-level spell: " + (dice ? dice + "d12 necrotic to you" : "free")};
  });
  return picker({key: "overchannel", groups: {"": items}, value: "", placeholder: "Overchannel a spell...", ariaLabel: "Overchannel: the spell's level",
    onPick: function(v){
      var l = Number(v), dice = overchannelDice(c, l);
      if(!dice && r.used < r.max) spendResource(c, r.key, 1);
      c.overchannels = (Number(c.overchannels)||0) + 1;
      logRoll("Overchannel", "Maximum damage on a " + ordinal(l) + "-level spell.");
      save(); renderAll();
      if(dice) performRoll(12, dice, 0, "none", "Overchannel: necrotic to you, ignoring resistance and immunity");
    }});
}
function wardRow(c, r){
  var box = document.createElement("div");
  if(!wardUp(c)){
    var row = buttonRow();
    row.appendChild(rowBtn("Create the ward", "When you cast an abjuration spell of 1st level or higher. It lasts until a long rest.", function(){
      c.arcaneWard = true;
      if(c.resourcesUsed) delete c.resourcesUsed[r.key];
      logRoll("Arcane Ward", "The ward is up with " + r.max + " hit points.");
      save(); renderAll();
    }));
    box.appendChild(row);
    return box;
  }
  // Projected Ward: it takes a nearby creature's damage.
  if(hasProjectedWard(c)){
    var shield = buttonRow();
    var sb = rowBtn("Shield a creature", "Reaction: a creature you can see within 30 feet takes damage, and your ward takes it instead", function(){ openProjectedWard(c); });
    sb.disabled = wardLeft(c) <= 0;
    if(sb.disabled) sb.title = "The ward has no hit points left";
    shield.appendChild(sb);
    box.appendChild(shield);
  }
  var items = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function(l){ return {value: String(l), label: ordinal(l) + "-level abjuration spell: +" + 2 * l}; });
  var groups = {"": items};
  // The 2024 Abjurer: a bonus action and a spell slot do the same.
  var slots = wardSlotRefill(c) ? spellSlotsLeft(c) : [];
  if(slots.length){
    groups = {"Cast an abjuration spell": items};
    groups["Spend a slot (bonus action)"] = slots.map(function(sl, i){ return {value: "slot:" + i, label: (sl.pact ? "Pact slot (" + ordinal(sl.level) + " level)" : ordinal(sl.level) + "-level slot") + ": +" + 2 * sl.level}; });
  }
  box.appendChild(picker({key: "ward-restore", groups: groups, value: "", placeholder: slots.length ? "Restore the ward..." : "Cast an abjuration spell...", ariaLabel: "Arcane Ward: restore it",
    onPick: function(v){
      var level = Number(v), how = "";
      if(/^slot:/.test(v)){
        var sl = slots[Number(v.slice(5))];
        if(!sl) return;
        spendSpellSlot(c, sl);
        level = sl.level;
        how = " Spent a " + ordinal(sl.level) + "-level slot.";
      }
      restoreWard(c, level);
      logRoll("Arcane Ward", "The ward regained " + 2 * level + " hit points." + how);
      save(); renderAll();
    }}));
  return box;
}
/* Projected Ward's sheet: how much damage the creature takes, then what
   the ward soaks and what still reaches the creature. */
function openProjectedWard(c){
  var amount = 0;
  openBottomSheet(function(body, refresh, close){
    var left = wardLeft(c);
    sheetTop(body, "Projected Ward", close);
    lead(body, "A creature you can see within 30 feet takes damage. Your ward takes it instead (" + left + " hit points left), and the creature takes the rest." +
      (classLevelOf(c, "Wizard", "Abjurer") ? " Apply its resistances and vulnerabilities first." : ""));
    var field = document.createElement("label");
    field.className = "pal-amount";
    field.appendChild(document.createTextNode("Damage it takes"));
    var input = document.createElement("input");
    input.type = "number"; input.min = "1"; input.inputMode = "numeric";
    input.className = "inv-qty-input"; input.value = amount || "";
    input.setAttribute("aria-label", "Damage the creature takes");
    field.appendChild(input);
    body.appendChild(field);
    var outcome = document.createElement("p");
    outcome.className = "bs-subtitle ward-outcome";
    body.appendChild(outcome);
    var list = document.createElement("div");
    list.className = "pal-sheet-list";
    var go = sheetButton("Use your reaction", function(){
      var n = read();
      if(!n) return;
      var got = projectWard(c, n);
      logRoll("Projected Ward", "The ward took " + got.ward + " damage" + (got.them ? " and the creature took " + got.them + "." : ". The creature took none."));
      showActionToast(got.them ? "The ward took " + got.ward + ". The creature takes " + got.them + "." : "The ward took all " + got.ward + ".");
      close();
      save(); renderAll();
    });
    list.appendChild(go);
    body.appendChild(list);
    function read(){ return Math.max(0, Math.floor(Number(input.value))||0); }
    function show(){
      var n = read(), took = Math.min(left, n);
      amount = n;
      outcome.textContent = n ? "The ward takes " + took + ". The creature takes " + (n - took) + "." : "";
      go.disabled = !n;
    }
    input.addEventListener("input", show);
    show();
    setTimeout(function(){ input.focus(); }, 50);
  });
}
/* Master Scrivener: after a long rest, a spell from the book onto a
   scroll (on Inventory until it's read or the next long rest). */
function scrivenerRow(c, r){
  var scroll = (c.inventory||[]).find(function(i){ return i && i.scrivener; });
  if(scroll){
    var have = document.createElement("div");
    have.className = "fx-now";
    have.textContent = "Today's scroll: " + scroll.scrivener + ", cast as a " + ordinal(scroll.scrivenerLevel) + "-level spell. It's on Inventory.";
    return have;
  }
  if(r.used >= r.max) return null;
  var spells = scrivenerSpells(c);
  if(!spells.length){
    var none = document.createElement("div");
    none.className = "fx-now";
    none.textContent = "Your spellbook has no 1st- or 2nd-level spell cast as an action yet.";
    return none;
  }
  var groups = {};
  spells.forEach(function(x){
    var g = ordinal(x.level) + "-level spells (cast as " + ordinal(x.level + 1) + ")";
    (groups[g] = groups[g] || []).push({value: x.name, label: x.name});
  });
  return picker({key: "master-scrivener", groups: groups, value: "", placeholder: "Write today's scroll...", ariaLabel: "Master Scrivener: the spell", sheet: true,
    onPick: function(v){
      var x = spells.find(function(s){ return s.name===v; });
      if(!x) return;
      writeScroll(c, x.name, x.level);
      logRoll("Master Scrivener", "Wrote " + x.name + " onto a scroll, cast as a " + ordinal(x.level + 1) + "-level spell.");
      showActionToast("The scroll of " + x.name + " is on Inventory.");
      save(); renderAll();
    }});
}
/* Before damage lands on you: the reactions that change it. Each is
   {label, title, use()} and use() pays and gives the damage that's left. */
export function wizardDamageReactions(c, n){
  var out = [];
  // One with the Word: the book's mind takes it all, and the book pays.
  if(oneWithTheWordReady(c)) out.push({label: "One with the Word: prevent all of it",
    title: "Reaction: dismiss your book's mind. Roll 3d6: your book loses spells of at least that many levels for 1d6 long rests.",
    use: function(){
      if(!spendResource(c, "Wizard:one_with_the_word", 1)) return n;
      endEffect(c, "manifest_mind");
      var rests = Math.floor(Math.random() * 6) + 1;
      logRoll("One with the Word", "Prevented " + n + " damage. The book's mind is dismissed. The lost spells come back after " + rests + (rests===1 ? " long rest." : " long rests."));
      performRoll(6, 3, 0, "none", "One with the Word: spell levels your book loses (back after " + rests + (rests===1 ? " long rest)" : " long rests)"));
      return 0;
    }});
  // Song of Defense: a spell slot takes five times its level off. A slot
  // higher than the lowest one that stops all of it is never worth it.
  var slots = songOfDefenseSlots(c), enough = null;
  slots.forEach(function(sl){ if(5 * sl.level >= n && (!enough || sl.level < enough.level)) enough = sl; });
  return out.concat(slots.filter(function(sl){ return 5 * sl.level < n || sl === enough; }).map(function(sl){
    var less = 5 * sl.level, rest = Math.max(0, n - less);
    return {label: "Song of Defense: " + (sl.pact ? "your pact slot" : "a " + ordinal(sl.level) + "-level slot") + " (take " + rest + ")",
      title: "Reaction: spend the slot and take " + less + " less damage",
      use: function(){
        spendSpellSlot(c, sl);
        logRoll("Song of Defense", "Spent a " + ordinal(sl.level) + "-level slot: " + n + " damage became " + rest + ".");
        return rest;
      }};
  }));
}
/* Portent: the dice after a long rest. One can be set aside for your own
   next d20 test (you choose before rolling), or used at once on another
   creature's roll. */
function portentRow(c){
  var box = document.createElement("div");
  if(!c.portent){
    var first = buttonRow();
    first.appendChild(rowBtn("Roll your dice", "After a long rest", function(){
      rollPortent(c);
      logRoll("Portent", "Rolled " + c.portent.join(", ") + ".");
      save(); renderAll();
    }, makeDiceSvg()));
    box.appendChild(first);
    return box;
  }
  if(c.portentReady){
    var ready = document.createElement("div");
    ready.className = "fx-now portent-ready";
    ready.textContent = "Your next d20 roll will be a " + c.portentReady + ".";
    box.appendChild(ready);
    var back = buttonRow();
    back.appendChild(rowBtn("Put it back", "Keep the die for later", function(){
      cancelPortent(c);
      save(); renderAll();
    }));
    box.appendChild(back);
  }
  if(c.portent.length){
    var groups = {};
    var dice = c.portent.map(function(n, i){ return {n: n, i: i}; });
    if(!c.portentReady) groups["On your next roll"] = dice.map(function(d){ return {value: "me:" + d.i, label: "Use the " + d.n}; });
    groups["On another creature's roll"] = dice.map(function(d){ return {value: "them:" + d.i, label: "Use the " + d.n}; });
    box.appendChild(picker({key: "portent", groups: groups, value: "", placeholder: "Use a die (" + c.portent.join(", ") + ")...", ariaLabel: "Portent: use a die",
      onPick: function(v){
        var who = v.split(":")[0], i = Number(v.split(":")[1]);
        if(who==="me"){
          var n = readyPortent(c, i);
          if(!n) return;
          logRoll("Portent", "Set aside a " + n + " for your next d20 roll.");
          showActionToast("Your next d20 roll will be a " + n + ".");
        } else {
          var used = usePortent(c, i);
          if(!used) return;
          logRoll("Portent", "Another creature's roll becomes a " + used + ".");
          showActionToast("Portent: the roll is a " + used + ".");
        }
        save(); renderAll();
      }}));
  }
  return box.childNodes.length ? box : null;
}
/* The tray's row: the dice left, a tap setting one aside for your next
   d20 roll (another tap puts it back, a tap on another swaps them). */
function portentStrip(){
  var c = getActive();
  if(!c || !c.portent || (!c.portent.length && !c.portentReady)) return null;
  var row = document.createElement("div");
  row.className = "tray-fate-row";
  var lbl = document.createElement("span");
  lbl.className = "tray-fate-label";
  lbl.textContent = "Portent";
  lbl.title = "Your foretelling rolls. Tap one before you roll to use it on your next attack, check or save.";
  row.appendChild(lbl);
  function chip(n, isReady, onTap){
    var b = document.createElement("button");
    b.type = "button";
    b.className = "tray-fate-die" + (isReady ? " ready" : "");
    b.setAttribute("aria-pressed", isReady ? "true" : "false");
    b.innerHTML = "<b>" + n + "</b>" + (isReady ? "<small>next roll</small>" : "");
    b.title = isReady ? "Your next d20 roll will be a " + n + ". Tap to put it back." : "Use the " + n + " on your next d20 roll";
    b.setAttribute("aria-label", isReady ? "Portent " + n + ", set aside for your next roll. Put it back" : "Use the Portent " + n + " on your next roll");
    b.addEventListener("click", onTap);
    row.appendChild(b);
  }
  if(c.portentReady) chip(c.portentReady, true, function(){ cancelPortent(c); save(); renderAll(); });
  c.portent.forEach(function(n){
    chip(n, false, function(){
      if(c.portentReady) cancelPortent(c);
      var got = readyPortent(c, c.portent.indexOf(n));
      if(got) logRoll("Portent", "Set aside a " + got + " for your next d20 roll.");
      save(); renderAll();
    });
  });
  return row;
}
/* The next d20 test rolled (the sheet's, the tray's, a death save) uses a
   die set aside. */
setFate({
  take: function(){
    var c = getActive(), n = c ? takePortent(c) : null;
    if(n==null) return null;
    save();
    // (Drawn once the roll is under way: the row and the tray lose the die.)
    setTimeout(renderAll, 0);
    return {value: n, note: "Portent"};
  },
  strip: portentStrip
});
/* Cast with a level N slot: get back a spent slot of a lower level (5th at most). */
function expertDivinationPicker(c){
  var choices = expertDivinationChoices(c);
  if(!choices.length) return null;
  var groups = {};
  choices.forEach(function(ch){
    groups["Cast with a " + ordinal(ch.cast) + "-level slot"] = ch.regain.map(function(l){ return {value: ch.cast + ":" + l, label: "Get back a " + ordinal(l) + "-level slot"}; });
  });
  return picker({key: "expert-divination", groups: groups, value: "", placeholder: "After a divination spell...", ariaLabel: "Expert Divination: slot to regain", sheet: true,
    onPick: function(v){
      var cast = Number(v.split(":")[0]), l = Number(v.split(":")[1]);
      var s = c.spellcasting.slots[l];
      if(!s || !(Number(s.used) > 0)) return;
      s.used -= 1;
      logRoll("Expert Divination", "Got back a " + ordinal(l) + "-level spell slot after a divination spell cast with a " + ordinal(cast) + "-level slot.");
      save(); renderAll();
    }});
}
function grimHarvestPicker(c){
  var groups = {"Any school": [], "Necromancy": []};
  for(var l = 1; l <= 9; l++){
    groups["Any school"].push({value: "a" + l, label: ordinal(l) + "-level spell: " + grimHarvest(l, false) + " HP"});
    groups["Necromancy"].push({value: "n" + l, label: ordinal(l) + "-level spell: " + grimHarvest(l, true) + " HP"});
  }
  return picker({key: "grim-harvest", groups: groups, value: "", placeholder: "You killed with a spell...", ariaLabel: "Grim Harvest: the spell", sheet: true,
    onPick: function(v){
      var heal = grimHarvest(Number(v.slice(1)), v.charAt(0)==="n");
      c.hp.current = clamp((Number(c.hp.current)||0) + heal, 0, maxHp(c));
      logRoll("Grim Harvest", "Regained " + heal + " HP.");
      save(); renderAll();
    }});
}
function surgeRow(c, r){
  var row = buttonRow(), dmg = powerSurgeDamage(c);
  var b = rowBtn("+" + dmg + " force", "Once per turn, when you deal damage with a wizard spell", function(){
    if(!spendResource(c, r.key, 1)) return;
    logRoll("Power Surge", "+" + dmg + " force damage.");
    save(); renderAll();
  });
  b.disabled = r.used >= r.max;
  row.appendChild(b);
  return row;
}
function stonePicker(c){
  if(c.stoneGone){
    var gone = document.createElement("div");
    gone.className = "fx-now";
    gone.textContent = "Consumed. You can make a new one after a long rest.";
    return gone;
  }
  var groups = {"The benefit": ["Darkvision", "Speed", "CON saves"], "Resistance": STONE_BENEFITS.slice(3), "": [{value: "", label: "Not carrying it", muted: true}]};
  return picker({key: "transmuter-stone", groups: groups, value: stoneBenefit(c), placeholder: "Choose its benefit...", ariaLabel: "Transmuter's Stone: its benefit",
    onPick: function(v){
      if(v) c.stoneBenefit = v; else delete c.stoneBenefit;
      logRoll("Transmuter's Stone", v ? "Benefit: " + v + "." : "You aren't carrying it.");
      save(); renderAll();
    }});
}
function masterPicker(c, r){
  if(r.used >= r.max) return null;
  var items = ["Major Transformation", "Panacea", "Restore Life", "Restore Youth"];
  return picker({key: "master-transmuter", groups: {"": items}, value: "", placeholder: "Consume the stone...", ariaLabel: "Master Transmuter: the effect",
    reasonFor: function(){ return c.stoneBenefit ? "" : "Needs your stone"; },
    onPick: function(v){
      if(!c.stoneBenefit || !spendResource(c, r.key, 1)) return;
      consumeStone(c);
      logRoll("Master Transmuter", v + ". The stone is gone until you make another after a long rest.");
      save(); renderAll();
      if(v==="Restore Youth") performRoll(10, 3, 0, "none", "Restore Youth: years younger (minimum 13)");
    }});
}
/* Benign Transposition: once spent, a conjuration spell gives it back. */
function transpositionRow(c, r){
  if(r.used < r.max) return null;
  var row = buttonRow();
  row.appendChild(rowBtn("Cast a conjuration spell", "A conjuration spell of 1st level or higher gives it back", function(){
    if(!transpositionBack(c)) return;
    logRoll("Benign Transposition", "Back after casting a conjuration spell.");
    save(); renderAll();
  }));
  return row;
}
/* Momentary Stasis: a use, with the save it forces. */
function stasisRow(c, r){
  var row = buttonRow(), dc = wizardDc(c);
  var b = rowBtn("Use · CON DC " + dc, "Action: a Large or smaller creature you can see within 60 ft makes a CON save. On a failure it's incapacitated with speed 0 until the end of your next turn or until it takes damage.", function(){
    if(!spendResource(c, r.key, 1)) return;
    logRoll("Momentary Stasis", "A creature makes a CON save against DC " + dc + ".");
    save(); renderAll();
  });
  b.disabled = r.used >= r.max;
  row.appendChild(b);
  return row;
}
/* Shapechanger: pick the beast (challenge rating 1 or lower), and the
   Polymorph card takes over on Vitals. */
var CR_ORDER = ["0", "1/8", "1/4", "1/2", "1"];
function shapechangerRow(c, r){
  if(c.wildShape && c.wildShape.polymorph){
    var now = document.createElement("div");
    now.className = "fx-now";
    now.textContent = "You're a " + c.wildShape.form.toLowerCase() + ". The Polymorph card has its attacks and Turn back.";
    return now;
  }
  if(r.used >= r.max) return null;
  var groups = {};
  CR_ORDER.forEach(function(cr){ groups["Challenge rating " + cr] = []; });
  shapechangerForms(c).forEach(function(f){
    var g = groups["Challenge rating " + f.cr];
    if(g) g.push({value: f.name, label: f.name + " · " + f.hp + " HP, AC " + f.ac});
  });
  Object.keys(groups).forEach(function(k){ if(!groups[k].length) delete groups[k]; });
  var problem = shapechangeProblem(c);
  return picker({key: "shapechanger", groups: groups, value: "", placeholder: "Polymorph into a beast...", ariaLabel: "Shapechanger: the beast", sheet: true,
    reasonFor: function(){ return problem; },
    onPick: function(v){
      var got = startShapechange(c, v);
      if(!got) return;
      logRoll("Shapechanger", "Polymorph without a spell slot: you become a " + v.toLowerCase() + "." + (got.ended ? " " + got.ended + " ends." : ""));
      showActionToast("You're a " + v.toLowerCase() + ". Polymorph needs your concentration." + (got.ended ? " " + got.ended + " ends." : ""));
      save(); renderAll();
    }});
}
function convergentRow(c){
  var row = buttonRow();
  row.appendChild(rowBtn("Use it · 1 exhaustion", "Reaction: the d20 becomes the lowest number that succeeds, or one less. Only a long rest removes this exhaustion.", function(){
    convergeFuture(c);
    logRoll("Convergent Future", "A roll's result is decided. 1 level of exhaustion.");
    save(); renderAll();
  }));
  return row;
}
function attractionRow(c, r){
  var row = buttonRow();
  [[1, "On a hit 1d10"], [2, "On a fall 2d10"]].forEach(function(x){
    var b = rowBtn(x[1], "Reaction, within 60 ft", function(){
      if(!spendResource(c, r.key, 1)) return;
      save(); renderAll();
      performRoll(10, x[0], 0, "none", "Violent Attraction");
    }, makeDicesSvg());
    b.disabled = r.used >= r.max;
    row.appendChild(b);
  });
  return row;
}
