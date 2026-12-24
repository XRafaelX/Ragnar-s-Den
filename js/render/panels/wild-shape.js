/* ---------------- The Wild Shape tab ----------------
   A druid's beast forms in one place (2026-12-24): the form you're in (its
   card: attacks, Combat Wild Shape, the stat block and the way back), then
   the Forms card with the uses left, a 2024 druid's Known forms and the
   picker. Vitals keeps the uses (Wild Resurgence, Land's Aid and Wild
   Companion on their row) and a short line while in a form. Polymorph (a
   transmuter's Shapechanger) keeps its card on Vitals, drawn from here. */
import { save } from "../../core/state.js";
import { moonConBonus, formHitDice, clamp, fmtMod, maxHp, ordinal, plainAttackRollMode, spellSlotsLeft, spendSpellSlot, wildForm, wildShapeOptions, wildShapeCost, wildShapeProblem, wildShapeLimit, startWildShape, endWildShape, hasPrimalStrike, hasCombatWildShape, characterResources } from "../../core/helpers.js";
import { WILD_SHAPE_ELEMENTALS, wildShapeForm } from "../../data/wild-shapes.js";
import { knownForms, knownFormsMax, learnForm, forgetForm, wildShapeEligible, KNOWN_FORMS_SUGGESTED } from "../../core/druid.js";
import { makeCard, renderAll } from "../sheet.js";
import { makeDiceSvg, makeDicesSvg } from "../../ui/svg-icons.js";
import { openBottomSheet } from "../../ui/bottom-sheet.js";
import { themedPicker } from "../../ui/themed-picker.js";
import { showActionToast } from "../../ui/toast.js";
import { performRoll, logRoll } from "../../dice/dice.js";
import { rollAttack } from "./sheet-rolls.js";
import { sheetTop, lead } from "./paladin.js";
import { buttonRow, rollBtn } from "./druid.js";

export function renderWildShapePanel(c){
  var panel = document.createElement("div");
  if(c.wildShape && !c.wildShape.polymorph) panel.appendChild(renderWildShapeCard(c));
  var forms = renderFormsCard(c);
  if(forms) panel.appendChild(forms);
  return panel;
}

/* The uses left and how long a form lasts, a 2024 druid's Known forms,
   and the picker (Change form while in one). */
function renderFormsCard(c){
  var r = characterResources(c).find(function(x){ return x.key==="Druid:wild_shape"; });
  if(!r) return null;
  var card = makeCard("Forms");
  var hours = wildShapeLimit(c).hours;
  var uses = document.createElement("p");
  uses.className = "res-hint ws-uses";
  uses.textContent = (r.max===Infinity ? "Unlimited uses" : (r.max - r.used) + " of " + r.max + (r.max===1 ? " use" : " uses") + " left") +
    ". A form lasts up to " + hours + (hours===1 ? " hour" : " hours") + ".";
  card.appendChild(uses);
  if(knownFormsMax(c)) card.appendChild(knownFormsBlock(c));
  // A 2024 druid takes only a known form: none chosen yet, nothing to pick
  // (the Known forms block above says what to do).
  var needsForms = knownFormsMax(c) > 0 && !knownForms(c).length;
  var pick = needsForms ? null : wildShapePicker(c, r);
  if(pick) card.appendChild(pick);
  else if(!needsForms){
    var none = document.createElement("p");
    none.className = "res-hint";
    none.textContent = "No uses left. A rest gives you more.";
    card.appendChild(none);
  }
  return card;
}

function speedText(form){
  var s = form.speed;
  return [s.walk ? s.walk + " ft" : ""].concat(["fly", "swim", "climb", "burrow"].filter(function(t){ return s[t]; }).map(function(t){ return t + " " + s[t] + " ft"; })).filter(Boolean).join(", ");
}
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
      showActionToast("You are " + (/^[aeiou]/i.test(v) ? "an " : "a ") + v.toLowerCase() + ".");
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
