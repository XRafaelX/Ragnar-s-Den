import { save } from "../../core/state.js";
import { ce, ordinal, spellSlotsLeft } from "../../core/helpers.js";
import { spellLevelLabel } from "../../data/spells.js";
import { makeCard, renderAll } from "../sheet.js";
import { openBottomSheet } from "../../ui/bottom-sheet.js";
import { performRoll, logRoll } from "../../dice/dice.js";
import { makeDicesSvg } from "../../ui/svg-icons.js";
import { showActionToast } from "../../ui/toast.js";
import { sheetTop, lead, sheetButton } from "./paladin.js";
import { characterSpellEdition } from "../../core/spell-edition.js";
import { characterSmiteSpells, smiteFits, smiteSpellSlots, smiteSpellDice, smiteBurnDice, armSmite, activeSmite, landSmite, castSmiteNow, endSmite, smiteTypeLabel } from "../../core/smites.js";

/* ---------------- Smites (Spells tab) ----------------
   The smite spells the character has ready, each a short row with a Cast
   button (js/core/smites.js). Divine Smite stays on the weapon cards
   (js/render/panels/paladin.js).
     2014: Cast spends the slot before the attack. The weapon cards then
           show "Searing Smite ready", which rolls it on the hit.
     2024: Cast is the bonus action right after a hit: it rolls at once.
   A smite whose effect lasts shows here (and as a chip on the weapon
   cards) until it's ended. */

/* A one-time flare on the Smites card's banner right after a smite is
   cast ("lit") or lands ("struck"); the sheet redraws, so it's kept for a
   moment rather than for one draw. */
var flash = null;
function flare(kind){ flash = {kind: kind, until: Date.now() + 900}; }
function slotName(s){
  return ordinal(s.level) + (s.pact ? "-level pact slot" : "-level slot");
}
function diceText(def, level, crit){
  return smiteSpellDice(def, level, crit) + "d" + def.dice[1] + " " + def.type;
}
function tick(text, on, onChange){
  var label = ce("label", "pal-tick");
  var box = document.createElement("input");
  box.type = "checkbox"; box.className = "chk"; box.checked = on;
  box.addEventListener("change", function(){ onChange(box.checked); });
  label.appendChild(box);
  label.appendChild(document.createTextNode(text));
  return label;
}
function rollSmiteSpell(name, r){
  if(r.def.lasts) logRoll(r.def.name, r.def.after);
  performRoll(r.die, r.qty, 0, "none", (name ? name + ": " : "") + r.def.name + " (" + smiteTypeLabel(r.def) + ")", function(x){
    return x && !r.def.lasts ? {lead: r.def.after, options: []} : null;
  });
}
/* The smite cast before the attack lands on this hit (crit: doubled). */
export function landArmedSmite(c, name, crit){
  var r = landSmite(c, crit);
  if(!r) return;
  flare("struck");
  save(); renderAll();
  rollSmiteSpell(name, r);
}

/* Cast a smite spell: its tags and full effect, then a row per slot with
   the dice that slot gives. */
export function openSmiteCastSheet(c, def, details){
  var state = {crit: false};
  var before = def.edition!=="2024";
  openBottomSheet(function(body, refresh, close){
    sheetTop(body, def.name, close);
    body.appendChild(smiteTags(c, def, "inv-card-subtitle smite-sheet-tags"));
    lead(body, (before ? "Cast it before you attack. It lands on your next hit" + (def.weapon==="any" ? " with a weapon." : " with a melee weapon.")
      : "Cast it right after you hit" + (def.weapon==="any" ? " with a weapon." : " with a melee weapon or an unarmed strike.")) + " " + def.after);
    if(!before){
      var ticks = ce("div", "pal-ticks");
      ticks.appendChild(tick("Critical hit (double dice)", state.crit, function(v){ state.crit = v; refresh(); }));
      body.appendChild(ticks);
    }
    var list = ce("div", "smite-slot-list");
    smiteSpellSlots(c, def).forEach(function(s){
      var b = ce("button", "smite-slot-btn");
      b.type = "button";
      var left = ce("span", "smite-slot-name");
      left.innerHTML = "<b></b><small></small>";
      left.querySelector("b").textContent = slotName(s);
      left.querySelector("small").textContent = s.left + " left";
      var right = ce("span", "smite-dice");
      right.innerHTML = "<b></b><small></small>";
      right.querySelector("b").textContent = smiteSpellDice(def, s.level, state.crit) + "d" + def.dice[1];
      right.querySelector("small").textContent = def.type + (before ? ", next hit" : "");
      b.appendChild(left); b.appendChild(right);
      b.addEventListener("click", function(){
        close();
        if(before){
          var ended = armSmite(c, def, s);
          flare("lit");
          save(); renderAll();
          logRoll(def.name, "Cast with a " + slotName(s) + ": " + diceText(def, s.level) + " on your next hit. Tap \"" + def.name + " ready\" on the weapon when you hit.");
          if(ended){ logRoll(ended, "Ended: " + def.name + " needs your concentration."); showActionToast(ended + " ends: " + def.name + " needs your concentration."); }
          return;
        }
        var r = castSmiteNow(c, def, s, state.crit);
        flare("struck");
        save(); renderAll();
        if(r.ended){ logRoll(r.ended, "Ended: " + def.name + " needs your concentration."); showActionToast(r.ended + " ends: " + def.name + " needs your concentration."); }
        rollSmiteSpell("", r);
      });
      list.appendChild(b);
    });
    body.appendChild(list);
    if(details){
      var more = ce("button", "btn small ghost smite-details");
      more.type = "button"; more.textContent = "Spell details";
      more.title = "The full spell, and Edit or Remove";
      more.addEventListener("click", function(){ close(); details(def); });
      body.appendChild(more);
    }
  });
}
/* The line under a smite's name, like a spell card's: when it's cast,
   Concentration, any weapon, and an older (2014) spell on the 2024 rules. */
function smiteTags(c, def, cls){
  var line = ce("div", cls);
  var before = def.edition!=="2024";
  line.textContent = [before ? "Before the attack" : "After the hit", def.conc ? "Concentration" : "",
    def.weapon==="any" ? "Any weapon" : "", before && characterSpellEdition(c)==="2024" ? "2014 spell" : ""].filter(Boolean).join(" · ");
  return line;
}
/* The smite waiting for the hit, or on the target: roll it, its burn, or
   end it. name: the weapon, for the roll's label (or ""). */
export function openActiveSmiteSheet(c, name, ranged){
  var state = {crit: false};
  openBottomSheet(function(body, refresh, close){
    var active = activeSmite(c);
    if(!active){ close(); return; }
    var a = active.def;
    sheetTop(body, a.name, close);
    lead(body, (active.hit ? "" : "Ready: " + diceText(a, active.level) + " on your next hit. ") + a.after);
    var list = ce("div", "pal-sheet-list");
    if(!active.hit){
      var ticks = ce("div", "pal-ticks");
      ticks.appendChild(tick("Critical hit (double dice)", state.crit, function(v){ state.crit = v; refresh(); }));
      body.appendChild(ticks);
      var fits = smiteFits(a, ranged);
      list.appendChild(sheetButton("It hit: " + diceText(a, active.level, state.crit), function(){
        close();
        landArmedSmite(c, name, state.crit);
      }, !fits, fits ? "" : "Needs a melee weapon attack"));
    }
    var burn = active.hit && smiteBurnDice(a, active.level);
    if(burn) list.appendChild(sheetButton("Its turn starts: " + burn + "d" + a.burn.dice[1] + " " + a.type, function(){
      close();
      performRoll(a.burn.dice[1], burn, 0, "none", a.name + ": burning (" + smiteTypeLabel(a) + ")");
    }));
    list.appendChild(sheetButton("End it", function(){
      endSmite(c);
      close();
      save(); renderAll();
    }, false, active.hit ? "The target saved, your concentration broke, or the minute is up" : "Concentration broke before the hit: the slot stays spent"));
    body.appendChild(list);
  });
}

/* The chip on a weapon's card while a smite spell waits for the hit
   ("Searing Smite ready", which rolls it) or is on the target. Nothing
   otherwise. ranged: a ranged weapon (only Branding and Banishing Smite). */
export function smiteSpellChips(c, name, ranged){
  var active = activeSmite(c);
  if(!active || !(active.hit || smiteFits(active.def, ranged))) return [];
  var a = active.def;
  var chip = ce("button", "btn small inv-roll-btn inv-fury-btn smite-chip" + (active.hit ? " on" : ""));
  chip.type = "button";
  if(active.hit){
    chip.textContent = a.name + ": on target";
    chip.title = a.after;
    chip.addEventListener("click", function(){ openActiveSmiteSheet(c, name, ranged); });
  } else {
    chip.innerHTML = makeDicesSvg() + a.name + " ready";
    chip.title = "It hit: roll " + diceText(a, active.level) + ". " + a.after;
    chip.addEventListener("click", function(){ landArmedSmite(c, name, false); });
  }
  return [chip];
}

/* The Spells tab's Smites card, or null without smite spells ready:
   the smite waiting or lasting on top, then the spells by level (with the
   slots left that can cast them), each a spell card with its dice, tags,
   effect and Cast button. A tap on the card casts too. */
export function renderSmitesCard(c, hooks){
  hooks = hooks || {};
  var spells = characterSmiteSpells(c);
  if(!spells.length) return null;
  var card = makeCard("Smites");
  var intro = ce("p", "feature-spells-intro");
  intro.textContent = characterSpellEdition(c)==="2024"
    ? "A bonus action right after you hit, so one smite a turn."
    : "Cast one before you attack (a bonus action, concentration). It lands on your next hit, and Divine Smite can go on the same hit.";
  card.appendChild(intro);
  var active = activeSmite(c);
  if(active) card.appendChild(activeBanner(c, active));
  var slots = spellSlotsLeft(c);
  var level = null, group = null;
  spells.forEach(function(def){
    if(def.level !== level){
      level = def.level;
      var label = ce("div", "spell-level-label");
      label.textContent = spellLevelLabel(level);
      var left = slots.filter(function(s){ return s.level >= level; }).reduce(function(n, s){ return n + s.left; }, 0);
      var count = ce("span", "spell-level-slots");
      count.textContent = left ? left + (left===1 ? " slot" : " slots") + " to cast with" : "No slots left";
      label.appendChild(count);
      card.appendChild(label);
      group = ce("div", "ff-items-list inv-items-list");
      card.appendChild(group);
    }
    group.appendChild(smiteSpellCard(c, def, hooks));
  });
  return card;
}
/* hooks (from the Spells tab): controls(def), the card's Prepared switch
   or null, and details(def), the spell's details sheet. */
function smiteSpellCard(c, def, hooks){
  var row = ce("div", "ff-item-card inv-item-card spell-card smite-card");
  var header = ce("div", "inv-card-header");
  var title = ce("div", "inv-card-title-group");
  var name = ce("span", "inv-name-inline");
  name.textContent = def.name;
  title.appendChild(name);
  header.appendChild(title);
  var ready = smiteSpellSlots(c, def).length > 0;
  var cast = ce("button", "btn small inv-roll-btn smite-cast");
  cast.type = "button"; cast.textContent = "Cast";
  cast.disabled = !ready;
  cast.title = !ready ? "No " + ordinal(def.level) + "-level or higher slots left" : def.edition!=="2024" ? "Before you attack" : "Right after you hit";
  cast.addEventListener("click", function(e){ e.stopPropagation(); openSmiteCastSheet(c, def, hooks.details); });
  var actions = ce("div", "inv-card-header-actions");
  var prep = hooks.controls && hooks.controls(def);
  if(prep) actions.appendChild(prep);
  actions.appendChild(cast);
  header.appendChild(actions);
  row.appendChild(header);
  // One line of numbers (the damage, what a higher slot adds, and only
  // what isn't true of every smite here), then what it does.
  var meta = ce("div", "inv-card-subtitle smite-meta");
  var dmg = ce("span", "smite-dmg");
  dmg.textContent = def.dice[0] + "d" + def.dice[1] + " " + def.type;
  meta.appendChild(dmg);
  var notes = smiteNotes(c, def);
  if(notes) meta.appendChild(document.createTextNode(" · " + notes));
  row.appendChild(meta);
  var after = ce("p", "inv-armor-note spell-card-summary smite-after");
  after.textContent = def.after;
  row.appendChild(after);
  // A tap casts, or with no slot left shows the spell's details.
  var open = ready ? function(){ openSmiteCastSheet(c, def, hooks.details); } : hooks.details ? function(){ hooks.details(def); } : null;
  if(!ready) row.classList.add("smite-card-empty");
  if(open){
    row.tabIndex = 0;
    row.setAttribute("role", "button");
    row.setAttribute("aria-label", (ready ? "Cast " : "Details of ") + def.name);
    row.addEventListener("click", open);
    row.addEventListener("keydown", function(e){
      if(e.target!==row) return;
      if(e.key==="Enter" || e.key===" "){ e.preventDefault(); open(); }
    });
  }
  return row;
}
/* The smite waiting for the hit or on the target, above the list, with
   its buttons: roll it on the hit (or its burn) and end it. */
function activeBanner(c, active){
  var a = active.def;
  var box = ce("div", "smite-active" + (active.hit ? " on" : "") + (flash && flash.until > Date.now() ? " " + flash.kind : ""));
  var what = ce("div", "smite-active-label");
  what.textContent = active.hit ? "On the target" : "Ready for your next hit";
  var head = ce("div", "smite-active-head");
  var name = ce("b");
  name.textContent = a.name;
  head.appendChild(name);
  var burn = active.hit && smiteBurnDice(a, active.level);
  if(!active.hit || burn){
    var dmg = ce("span", "smite-dmg");
    dmg.textContent = active.hit ? burn + "d" + a.burn.dice[1] + " " + a.type + " each turn" : diceText(a, active.level);
    head.appendChild(dmg);
  }
  var after = ce("p", "smite-after");
  after.textContent = a.after;
  var buttons = ce("div", "smite-active-buttons");
  if(!active.hit){
    var hit = ce("button", "btn small inv-roll-btn");
    hit.type = "button"; hit.textContent = "It hit: roll " + smiteSpellDice(a, active.level) + "d" + a.dice[1];
    hit.title = "On a critical hit, use the weapon's critical roll: it doubles these dice";
    hit.addEventListener("click", function(){ landArmedSmite(c, "", false); });
    buttons.appendChild(hit);
  } else if(burn){
    var b = ce("button", "btn small inv-roll-btn");
    b.type = "button"; b.textContent = "Roll the burn";
    b.title = "At the start of each of its turns";
    b.addEventListener("click", function(){ performRoll(a.burn.dice[1], burn, 0, "none", a.name + ": burning (" + smiteTypeLabel(a) + ")"); });
    buttons.appendChild(b);
  }
  var end = ce("button", "btn small ghost");
  end.type = "button"; end.textContent = "End";
  end.title = active.hit ? "The target saved, your concentration broke, or the minute is up" : "Concentration broke before the hit: the slot stays spent";
  end.addEventListener("click", function(){ endSmite(c); save(); renderAll(); });
  buttons.appendChild(end);
  box.appendChild(what); box.appendChild(head); box.appendChild(after); box.appendChild(buttons);
  return box;
}
/* What a smite's card adds after its damage: what a higher slot adds,
   and only what isn't true of every smite on the card (the intro says
   when they're cast, and that 2014 ones need concentration). */
function smiteNotes(c, def){
  var now = characterSpellEdition(c)==="2024", old = def.edition!=="2024";
  return [def.per ? "+" + def.per + "d" + def.dice[1] + " per higher slot" : "",
    def.weapon==="any" ? "any weapon" : "",
    now && old ? "cast before the attack (2014)" : "",
    def.conc && !old ? "concentration" : ""].filter(Boolean).join(" · ");
}
