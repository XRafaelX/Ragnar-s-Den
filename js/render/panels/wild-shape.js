/* ---------------- The Wild Shape tab ----------------
   A druid's forms in one place (2026-12-24): the form you're in, on a card
   laid out like a companion's (Companions tab), then the Forms card with
   the uses left and every form to take (or, 2024, to learn) as small cards
   by challenge rating, each opening its stat block. While in a form the
   cards fold away behind Change form. A Circle of Dragons druid's dragons
   are cards there too (Dragon Shape, the dragon's card with its bite,
   claws and breath), and from 14 the Heart of a Dragon card (above the
   Forms card) breathes outside the shape. Vitals keeps the uses (Wild Resurgence, Land's Aid
   and Wild Companion on their row) and a short line while in a form.
   Polymorph (a transmuter's Shapechanger) keeps its smaller card on
   Vitals, drawn from here. */
import { save } from "../../core/state.js";
import { moonConBonus, formHitDice, clamp, fmtMod, maxHp, ordinal, plainAttackRollMode, spellSlotsLeft, spendSpellSlot, wildForm, wildShapeOptions, wildShapeCost, wildShapeProblem, wildShapeLimit, startWildShape, endWildShape, hasPrimalStrike, hasCombatWildShape, characterResources, ce, computeArmorClass, computeSpeed, abilityCheck, skillCheck, wildShapeSenses, characterEffects, computeDarkvision, dragonShapeType, dragonShapeStats, dragonShapeHours, startDragonShape, dragonCanBeLarge, setDragonSize, dragonShapeWeapons, dragonShapeAttackText, dragonBreath, dragonBreathStep, setDragonBreath, druidDc, DRAGON_SHAPE_TYPES } from "../../core/helpers.js";
import { abilityScore } from "../../core/ability-scores.js";
import { ABILITIES } from "../../data/abilities-skills.js";
import { WILD_SHAPE_ELEMENTALS } from "../../data/wild-shapes.js";
import { knownForms, knownFormsMax, learnForm, forgetForm, wildShapeEligible, KNOWN_FORMS_SUGGESTED } from "../../core/druid.js";
import { makeCard, renderAll } from "../sheet.js";
import { makeDiceSvg, makeDicesSvg, makeStatArrowSvg } from "../../ui/svg-icons.js";
import { openBottomSheet } from "../../ui/bottom-sheet.js";
import { themedPicker } from "../../ui/themed-picker.js";
import { showActionToast } from "../../ui/toast.js";
import { performRoll, logRoll } from "../../dice/dice.js";
import { rollAttack, rollCheck } from "./sheet-rolls.js";
import { renderStatBlock, rollButton, actEntry } from "./companions.js";
import { damageCharacter, healCharacter } from "./hp-change.js";
import { sheetTop, lead } from "./paladin.js";
import { buttonRow, rollBtn, turnBack } from "./druid.js";
import { unarmedButtons } from "./inventory.js";

export function renderWildShapePanel(c){
  var panel = document.createElement("div");
  if(dragonShapeType(c)) panel.appendChild(renderDragonCard(c));
  else if(c.wildShape && !c.wildShape.polymorph) panel.appendChild(renderFormCard(c));
  // (Heart of a Dragon before the long gallery, so the breath is in reach.)
  var heart = renderHeartCard(c);
  if(heart) panel.appendChild(heart);
  var forms = renderFormsCard(c);
  if(forms) panel.appendChild(forms);
  return panel;
}
/* In a beast form or the dragon shape (not Polymorph's). */
function inAForm(c){ return !!dragonShapeType(c) || !!(c.wildShape && !c.wildShape.polymorph); }

/* ---- The Forms card ----
   The uses left and how long a form lasts, then every form the druid can
   take now as a small card (AC, HP and speeds), grouped by challenge
   rating, with a search box past 12. A tap opens the whole stat block with
   Transform. A 2024 druid's known forms come first (the book's picks in
   one tap while none are chosen), then the forms they could learn, folded
   away once all are chosen (a swap is for after a long rest). A Circle of
   Dragons druid's ten dragons come first. In a form, all of it folds
   away behind Change form, so the tab shows the form's card. */
var SEARCH_OVER = 12;
var learnOpen = {};   // character id: the 2024 "forms you can learn" fold is open
var changeOpen = {};  // character id: Change form is open while in a form
function renderFormsCard(c){
  var r = characterResources(c).find(function(x){ return x.key==="Druid:wild_shape"; });
  if(!r) return null;
  var card = makeCard("Forms");
  card.classList.add("ws-forms-card");
  var hours = wildShapeLimit(c).hours;
  var uses = document.createElement("p");
  uses.className = "res-hint ws-uses";
  uses.textContent = (r.max===Infinity ? "Unlimited uses" : (r.max - r.used) + " of " + r.max + (r.max===1 ? " use" : " uses") + " left") +
    ". A form lasts up to " + hours + (hours===1 ? " hour" : " hours") + ".";
  card.appendChild(uses);
  if(r.max!==Infinity && r.used >= r.max){
    var none = document.createElement("p");
    none.className = "res-hint";
    none.textContent = "No uses left. A rest gives you more.";
    card.appendChild(none);
  }
  var g = galleryGroups(c), tiles = 0;
  var gallery = ce("div", "ws-gallery");
  if(g.dragons.length){
    gallery.appendChild(groupBox(c, {title: "Dragons", forms: g.dragons}, "dragon"));
    tiles += g.dragons.length;
  }
  if(g.known){
    gallery.appendChild(knownFormsHead(c, g.known));
    if(g.known.length) gallery.appendChild(tileGrid(c, g.known, "take"));
    tiles += g.known.length;
    var learnCount = g.learn.reduce(function(n, x){ return n + x.forms.length; }, 0);
    if(learnCount){
      var full = g.known.length >= knownFormsMax(c);
      var learn = ce("div", "ws-learn");
      // All chosen: the rest fold away behind one button, opened in place.
      if(full){
        var open = !!learnOpen[c.id];
        var fold = document.createElement("button");
        fold.type = "button"; fold.className = "ws-fold";
        fold.setAttribute("aria-expanded", open ? "true" : "false");
        fold.textContent = "Other forms you could learn (" + learnCount + ")";
        fold.addEventListener("click", function(){
          learnOpen[c.id] = !learnOpen[c.id];
          fold.setAttribute("aria-expanded", learnOpen[c.id] ? "true" : "false");
          learn.hidden = !learnOpen[c.id];
        });
        gallery.appendChild(fold);
        learn.hidden = !open;
      } else {
        var head = ce("div", "ws-group-head ws-learn-head");
        head.textContent = "Forms you can learn";
        gallery.appendChild(head);
      }
      g.learn.forEach(function(x){ learn.appendChild(groupBox(c, x, "learn")); });
      gallery.appendChild(learn);
      tiles += learnCount;
    }
  } else {
    g.take.forEach(function(x){ gallery.appendChild(groupBox(c, x, "take")); tiles += x.forms.length; });
  }
  var body = ce("div", "ws-forms-body");
  if(tiles > SEARCH_OVER) body.appendChild(searchBox(gallery));
  body.appendChild(gallery);
  if(inAForm(c)){
    var open = !!changeOpen[c.id];
    var fold = document.createElement("button");
    fold.type = "button"; fold.className = "ws-fold ws-change";
    fold.setAttribute("aria-expanded", open ? "true" : "false");
    fold.textContent = "Change form";
    fold.addEventListener("click", function(){
      changeOpen[c.id] = !changeOpen[c.id];
      fold.setAttribute("aria-expanded", changeOpen[c.id] ? "true" : "false");
      body.hidden = !changeOpen[c.id];
    });
    card.appendChild(fold);
    body.hidden = !open;
  }
  card.appendChild(body);
  return card;
}
/* The gallery's forms: a 2014 druid's by challenge rating (the elementals
   on their own, at two uses each); a 2024 druid's known forms, then the
   others they may learn by challenge rating. {known: [forms] or null,
   take: [{title, forms}], learn: [{title, forms}], dragons: [{type, name,
   damage}] for a Circle of Dragons druid, else []}. */
export function galleryGroups(c){
  function byCr(list){
    var out = [];
    list.forEach(function(f){
      var title = WILD_SHAPE_ELEMENTALS.indexOf(f.name)!==-1 ? "Elementals · 2 uses each" : "CR " + f.cr;
      var g = out.find(function(x){ return x.title===title; });
      if(!g) out.push(g = {title: title, forms: []});
      g.forms.push(f);
    });
    return out;
  }
  // (A Circle of Dragons druid's dragons: {type, name, damage}.)
  var dragons = dragonShapeStats(c, true) ? Object.keys(DRAGON_SHAPE_TYPES).map(function(t){ return {type: t, name: t + " dragon", damage: DRAGON_SHAPE_TYPES[t]}; }) : [];
  if(!knownFormsMax(c)) return {dragons: dragons, known: null, take: byCr(wildShapeOptions(c)), learn: []};
  var known = knownForms(c);
  var eligible = wildShapeEligible(c);
  return {
    dragons: dragons,
    known: eligible.filter(function(f){ return known.indexOf(f.name)!==-1; }),
    take: [],
    learn: byCr(eligible.filter(function(f){ return known.indexOf(f.name)===-1 && WILD_SHAPE_ELEMENTALS.indexOf(f.name)===-1; }))
  };
}
function groupBox(c, g, kind){
  var box = ce("div", "ws-group");
  var head = ce("div", "ws-group-head");
  head.textContent = g.title;
  box.appendChild(head);
  box.appendChild(tileGrid(c, g.forms, kind));
  return box;
}
function tileGrid(c, forms, kind){
  var grid = ce("div", "ws-tiles");
  forms.forEach(function(f){ grid.appendChild(formTile(c, f, kind)); });
  return grid;
}
function speedText(form){
  var s = form.speed;
  return [s.walk ? s.walk + " ft" : ""].concat(["fly", "swim", "climb", "burrow"].filter(function(t){ return s[t]; }).map(function(t){ return t + " " + s[t] + " ft"; })).filter(Boolean).join(", ");
}
function formLine(form){ return "AC " + form.ac + " · " + form.hp + " HP · " + speedText(form); }
/* One form: its name and numbers. The one you're in says Now; one you
   can't take now (not enough uses) is dimmed, but still opens. */
function formTile(c, f, kind){
  if(kind==="dragon") return dragonTile(c, f);
  var now = !!(c.wildShape && !c.wildShape.polymorph && c.wildShape.form===f.name);
  var off = kind==="take" && !now && !!wildShapeProblem(c, f.name);
  var t = document.createElement("button");
  t.type = "button";
  t.className = "ws-tile" + (now ? " is-now" : "") + (off ? " is-off" : "");
  t.dataset.name = f.name.toLowerCase();
  var name = ce("span", "ws-tile-name");
  name.textContent = f.name;
  if(now) name.appendChild(tileTag("Now"));
  else if(kind==="take" && wildShapeCost(f.name) > 1) name.appendChild(tileTag("2 uses"));
  t.appendChild(name);
  var line = ce("span", "ws-tile-line");
  line.textContent = formLine(f);
  t.appendChild(line);
  t.setAttribute("aria-label", f.name + ": " + formLine(f) + (now ? ". Your form now" : ""));
  t.addEventListener("click", function(){ openFormDetails(c, f, kind); });
  return t;
}
function tileTag(text){
  var tag = ce("span", "ws-tile-tag");
  tag.textContent = text;
  return tag;
}
/* Past 12 forms: a search box that hides the others (and empty groups)
   in place. */
function searchBox(gallery){
  var input = document.createElement("input");
  input.type = "search";
  input.className = "ws-search";
  input.placeholder = "Search forms";
  input.setAttribute("aria-label", "Search forms");
  input.addEventListener("input", function(){
    var q = input.value.trim().toLowerCase();
    gallery.querySelectorAll(".ws-tile").forEach(function(t){ t.hidden = !!q && t.dataset.name.indexOf(q)===-1; });
    gallery.querySelectorAll(".ws-group").forEach(function(g){ g.hidden = !g.querySelector(".ws-tile:not([hidden])"); });
  });
  return input;
}
/* A form's whole stat block in a bottom sheet (its printed numbers, your
   own INT, WIS and CHA), with what can be done: Transform (or change to
   it), a 2024 druid's Forget, or Learn. */
function openFormDetails(c, form, kind){
  openBottomSheet(function(body, refresh, close){
    sheetTop(body, form.name, close);
    var sub = ce("p", "comp-sub ws-sheet-sub");
    sub.textContent = form.size + (WILD_SHAPE_ELEMENTALS.indexOf(form.name)!==-1 ? " elemental" : " beast") + " · CR " + form.cr;
    body.appendChild(sub);
    var row = buttonRow();
    row.classList.add("ws-sheet-actions");
    var now = !!(c.wildShape && !c.wildShape.polymorph && c.wildShape.form===form.name);
    if(kind==="take"){
      if(now){
        var here = ce("span", "res-hint");
        here.textContent = "You're in this form now.";
        row.appendChild(here);
      } else {
        var problem = wildShapeProblem(c, form.name);
        var cost = wildShapeCost(form.name);
        var go = document.createElement("button");
        go.type = "button"; go.className = "btn small primary";
        go.textContent = (inAForm(c) ? "Change to this form" : "Transform") + (cost > 1 ? " (2 uses)" : "");
        go.disabled = !!problem;
        if(problem) go.title = problem;
        go.addEventListener("click", function(){
          if(!startWildShape(c, form.name)) return;
          var v = form.name;
          logRoll("Wild Shape", "Transformed into: " + v + " (" + cost + (cost===1 ? " use" : " uses") + ").");
          showActionToast("You are " + (/^[aeiou]/i.test(v) ? "an " : "a ") + v.toLowerCase() + ".");
          changeOpen[c.id] = false;
          close(); save(); renderAll();
        });
        row.appendChild(go);
        if(problem){
          var why = ce("span", "res-hint");
          why.textContent = problem;
          row.appendChild(why);
        }
      }
      if(knownFormsMax(c) && !now){
        var forget = document.createElement("button");
        forget.type = "button"; forget.className = "btn small";
        forget.textContent = "Forget this form";
        forget.title = "After a long rest you can swap one known form for another";
        forget.addEventListener("click", function(){ forgetForm(c, form.name); close(); save(); renderAll(); });
        row.appendChild(forget);
      }
    } else {
      var full = knownForms(c).length >= knownFormsMax(c);
      var learn = document.createElement("button");
      learn.type = "button"; learn.className = "btn small primary";
      learn.textContent = "Learn this form";
      learn.disabled = full;
      learn.addEventListener("click", function(){ if(learnForm(c, form.name)){ close(); save(); renderAll(); } });
      row.appendChild(learn);
      if(full){
        var max = knownFormsMax(c);
        var hint = ce("span", "res-hint");
        hint.textContent = "You know " + max + " of " + max + " forms. Forget one first.";
        row.appendChild(hint);
      }
    }
    body.appendChild(row);
    var wrap = ce("div", "ws-sheet-block");
    renderStatBlock(wrap, printedStats(c, form), form.name, {fullTraits: true});
    body.appendChild(wrap);
  });
}
/* The form as printed, with your own INT, WIS and CHA (you keep them). */
function printedStats(c, form){
  var abilities = {str: form.str, dex: form.dex, con: form.con};
  ["int", "wis", "cha"].forEach(function(k){ abilities[k] = abilityScore(c, k); });
  return {
    ac: form.ac, hp: form.hp, speed: speedText(form), abilities: abilities,
    skills: Object.keys(form.skills || {}).map(function(k){ return k + " " + fmtMod(form.skills[k]); }).join(", "),
    senses: form.senses || "",
    vulnerabilities: form.vulnerable || "",
    resistances: form.resist || "",
    immunities: [form.immune].concat(form.conditionImmune || []).filter(Boolean).join(", "),
    attacks: form.attacks, actions: form.actions || [], reactions: form.reactions || [], traits: form.traits || []
  };
}
/* A 2024 druid's "Known forms: 2 of 6", and while none are chosen, what
   to do and the book's four suggestions in one tap. */
function knownFormsHead(c, known){
  var box = ce("div", "ws-known");
  var max = knownFormsMax(c);
  var head = ce("div", "ws-group-head ws-known-head");
  head.textContent = "Known forms: " + known.length + " of " + max;
  box.appendChild(head);
  if(!known.length){
    var tip = ce("div", "res-hint");
    tip.textContent = "Choose the " + max + " beasts you can turn into. Tap one below to learn it. You can swap one after each long rest.";
    box.appendChild(tip);
    var open = wildShapeEligible(c);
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
  return box;
}

/* ---- The form you're in ----
   Laid out like a companion's card: the name with Turn back, what kind of
   creature and for how long, then AC, hit points (the arrows take damage
   and heal the way Vitals does) and speed, the scores (the form's STR,
   DEX and CON, your own INT, WIS and CHA: a tap rolls the check as you),
   its senses, skills and wards, the attacks with roll buttons (and what
   Primal Strike or Lunar Form add on a hit), Combat Wild Shape, and the
   traits as tiles that open their text. */
function renderFormCard(c){
  var form = wildForm(c);
  var card = makeCard(form.name);
  card.classList.add("comp-card", "ws-form-card");
  var head = ce("div", "comp-head");
  var text = ce("div", "comp-head-text");
  text.appendChild(card.querySelector("h3"));
  var hours = wildShapeLimit(c).hours;
  var sub = ce("p", "comp-sub");
  sub.textContent = form.size + (WILD_SHAPE_ELEMENTALS.indexOf(form.name)!==-1 ? " elemental" : " beast") + " · CR " + form.cr +
    " · up to " + hours + (hours===1 ? " hour" : " hours");
  text.appendChild(sub);
  head.appendChild(text);
  var back = document.createElement("button");
  back.type = "button"; back.className = "btn small ws-back";
  back.textContent = "Turn back";
  back.title = "Bonus action on your turn";
  back.setAttribute("aria-label", "Turn back from Wild Shape");
  back.addEventListener("click", function(){ turnBack(c); });
  head.appendChild(back);
  card.insertBefore(head, card.firstChild);
  var notes = formNotes(c);
  if(notes){
    var note = ce("p", "ws-form-note");
    note.textContent = notes;
    card.appendChild(note);
  }
  var bonus = [];
  if(hasCombatWildShape(c)){
    var pick = healPicker(c);
    if(pick){
      var heal = actEntry("Combat Wild Shape", [], "Spend a spell slot to regain 1d8 hit points for each level of the slot.");
      heal.appendChild(pick);
      bonus.push(heal);
    }
  }
  renderStatBlock(card, formStats(c, form), form.name, {rolls: true,
    hpTile: function(){ return formHpTile(c); },
    abilityRoll: function(k){ rollAbility(c, k); },
    attackSide: function(a){ return formAttackSide(c, form, a); },
    bonusActions: bonus});
  return card;
}
/* A score's check, rolled as you (the Abilities tab's way). */
function rollAbility(c, k){
  var check = abilityCheck(c, k), name = ABILITIES.find(function(a){ return a[0]===k; })[1];
  rollCheck(c, check.value, check.roll.mode, name + " check", k, {proficient: false});
}
/* What the card's stat block shows: the sheet's own numbers in the form
   (AC with Circle Forms or Blighted Shape, speed after conditions, skill
   bonuses as you'd roll them). */
function formStats(c, form){
  var senses = wildShapeSenses(c);
  return {
    ac: computeArmorClass(c).value,
    hp: maxHp(c),
    speed: speedNow(c),
    abilities: ownScores(c),
    skills: Object.keys(form.skills || {}).map(function(k){ return k + " " + fmtMod(skillCheck(c, k).value); }).join(", "),
    senses: senses==="No special senses" ? "" : senses,
    vulnerabilities: form.vulnerable || "",
    resistances: form.resist || "",
    immunities: [form.immune].concat(form.conditionImmune || []).filter(Boolean).join(", "),
    attacks: form.attacks,
    actions: form.actions || [],
    reactions: form.reactions || [],
    traits: form.traits || []
  };
}
/* The speeds as the sheet has them now (a form's, after conditions). */
function speedNow(c){
  var speed = computeSpeed(c), moves = [];
  if(speed.value > 0 || !speed.others.length) moves.push(speed.value + " ft");
  speed.others.forEach(function(o){ moves.push(o.type + " " + o.value + " ft"); });
  return moves.join(", ");
}
/* The six scores as the sheet has them now. */
function ownScores(c){
  var abilities = {};
  ABILITIES.forEach(function(a){ abilities[a[0]] = abilityScore(c, a[0]); });
  return abilities;
}
/* A line for what the form changes about you, or "". */
function formNotes(c){
  var bits = [];
  if(!c.wildShape.own) bits.push("Your own hit points: " + c.wildShape.normal);
  if(hasPrimalStrike(c)) bits.push("Your attacks count as magical");
  if(moonConBonus(c)) bits.push("Improved Circle Forms: +" + moonConBonus(c) + " to CON saves, and radiant damage if you like");
  return bits.length ? bits.join(". ") + "." : "";
}
/* The HP tile, laid out like a companion's tracker: the form's hit points
   (2014), or your own with the temporary ones (2024). */
function formHpTile(c){
  var max = maxHp(c), cur = Number(c.hp.current) || 0, temp = Number(c.hp.temp) || 0;
  var pct = max ? Math.round(clamp(cur / max, 0, 1) * 1000) / 10 : 0;
  var tile = ce("div", "comp-tile comp-tile-hp ws-hp");
  var row = ce("div", "comp-hp" + (pct <= 30 && cur > 0 ? " hp-low" : ""));
  row.style.setProperty("--hp-pct", pct + "%");
  var lbl = ce("span", "lbl");
  lbl.textContent = c.wildShape && !c.wildShape.own ? "Hit points" : "Your hit points";
  row.appendChild(lbl);
  var value = ce("div", "hp-hero-display comp-hp-value");
  value.innerHTML = "<span class='hp-cur-num'></span><span class='hp-slash'>/</span><span class='hp-max-num'></span>";
  value.querySelector(".hp-cur-num").textContent = cur;
  value.querySelector(".hp-max-num").textContent = max;
  if(cur===0) value.querySelector(".hp-cur-num").classList.add("down");
  if(temp > 0){
    var badge = ce("span", "hp-temp-badge");
    badge.textContent = "+" + temp + " temp";
    value.appendChild(badge);
  }
  row.appendChild(value);
  var btns = ce("div", "hp-actions-row");
  function arrow(dir, title, aria, onClick){
    var b = document.createElement("button");
    b.type = "button"; b.className = "stat-arrow-btn stat-arrow-" + dir;
    b.title = title;
    b.setAttribute("aria-label", aria);
    b.innerHTML = makeStatArrowSvg(dir);
    b.addEventListener("click", onClick);
    return b;
  }
  btns.appendChild(arrow("down", "Take 1 damage", "Take 1 damage in this form", function(){ damageCharacter(c, 1); }));
  var full = document.createElement("button");
  full.type = "button"; full.className = "btn small quick-heal-btn hp-full-inline";
  full.textContent = "Full";
  full.title = "Restore to full HP";
  full.setAttribute("aria-label", "Heal to full in this form");
  full.addEventListener("click", function(){ healCharacter(c, max - cur); });
  btns.appendChild(full);
  btns.appendChild(arrow("up", "Heal 1 HP", "Heal 1 HP in this form", function(){ healCharacter(c, 1); }));
  row.appendChild(btns);
  tile.appendChild(row);
  return tile;
}
/* An attack's buttons, rolled as you (advantage or disadvantage from your
   conditions, the critical hit's follow-ups), and the dice Primal Strike
   or Lunar Form add on a hit. A flat 1 damage is a tag. */
function formAttackSide(c, form, a){
  var roll = plainAttackRollMode(c);
  var parts = a.dice ? a.dice.split("d") : null;
  var hit = parts ? {qty: Number(parts[0]), die: Number(parts[1]), bonus: a.bonus, melee: a.melee, label: form.name + " " + a.name} : undefined;
  var mode = roll.mode==="dis" ? " (Dis)" : roll.mode==="adv" ? " (Adv)" : "";
  var atk = rollButton("Attack " + fmtMod(a.toHit) + mode, function(){ rollAttack(c, a.toHit, roll.mode, form.name + ": " + a.name, hit); });
  if(roll.reason) atk.title = roll.reason;
  var side = [atk];
  if(parts){
    var dmg = document.createDocumentFragment();
    dmg.appendChild(document.createTextNode("Damage " + a.dice + (a.bonus ? fmtMod(a.bonus) : "")));
    var type = ce("span", "comp-dmg-type");
    type.textContent = " " + a.damageType;
    dmg.appendChild(type);
    side.push(rollButton(dmg, function(){ performRoll(hit.die, hit.qty, a.bonus, "none", form.name + ": " + a.name + " (" + a.damageType + ")"); }));
  } else {
    var flat = ce("span", "comp-tag");
    flat.textContent = a.bonus + " " + a.damageType;
    side.push(flat);
  }
  formHitDice(c).forEach(function(d){
    var extra = rollButton(d.text, function(){ performRoll(d.die, d.qty, 0, "none", form.name + ": " + d.label); });
    extra.title = d.title;
    side.push(extra);
  });
  return side;
}
/* ---- Circle of Dragons: Dragon Shape ----
   The Griffon's Saddlebag Book 2 (pp. 214 and 215). Taking the shape is a
   dragon's card in the gallery: its sheet shows what the shape gives (your
   own scores and hit points, temporary ones equal to your maximum, the
   shape's AC and speeds, bite, claws and breath), with the size from 14
   and Transform. In the shape, the dragon's card works like a beast's:
   AC, hit points and speed, your scores, the bite and claws with the
   Inventory's unarmed-strike buttons, and the breath. */
function dragonEffect(c){ return characterEffects(c).find(function(e){ return e.def.id==="dragon_shape"; }); }
/* Why this dragon can't be taken now, or "". */
function dragonProblem(c){
  if(dragonShapeType(c)) return "You're already in your dragon shape. Turn back first.";
  var e = dragonEffect(c);
  return e && e.why ? e.why : "";
}
function capital(t){ return t ? t.charAt(0).toUpperCase() + t.slice(1) : ""; }
function dragonSpeedText(st){ return st.walk + " ft, climb " + st.climb + " ft" + (st.fly ? ", fly " + st.fly + " ft" : ""); }
function dragonLine(c, d){
  var st = dragonShapeStats(c, true);
  return capital(d.damage) + " · AC " + st.ac + " · " + dragonSpeedText(st);
}
function dragonTile(c, d){
  var now = dragonShapeType(c)===d.type;
  var off = !now && !!dragonProblem(c);
  var t = document.createElement("button");
  t.type = "button";
  t.className = "ws-tile ws-dragon-tile" + (now ? " is-now" : "") + (off ? " is-off" : "");
  t.dataset.name = d.name.toLowerCase();
  var name = ce("span", "ws-tile-name");
  name.textContent = d.name;
  if(now) name.appendChild(tileTag("Now"));
  t.appendChild(name);
  var line = ce("span", "ws-tile-line");
  line.textContent = dragonLine(c, d);
  t.appendChild(line);
  t.setAttribute("aria-label", d.name + ": " + dragonLine(c, d) + (now ? ". Your form now" : ""));
  t.addEventListener("click", function(){ openDragonDetails(c, d); });
  return t;
}
/* Your own hit point maximum, even while a beast form's stands in for it
   (taking the dragon shape ends the beast form first). */
function ownMaxHp(c){
  if(!c.wildShape || c.wildShape.own) return maxHp(c);
  var held = c.wildShape;
  delete c.wildShape;
  var m = maxHp(c);
  c.wildShape = held;
  return m;
}
function openDragonDetails(c, d){
  openBottomSheet(function(body, refresh, close){
    sheetTop(body, d.name, close);
    var st = dragonShapeStats(c, true), now = dragonShapeType(c)===d.type;
    var hours = dragonShapeHours(c);
    var size = now ? st.size : dragonCanBeLarge(c) && c.dragonSize==="Large" ? "Large" : "Medium";
    var sub = ce("p", "comp-sub ws-sheet-sub");
    sub.textContent = size + " dragon · " + d.damage + " · up to " + hours + (hours===1 ? " hour" : " hours");
    body.appendChild(sub);
    // Heart of a Dragon (14): Medium or Large, chosen before taking the shape.
    if(dragonCanBeLarge(c) && !dragonShapeType(c)){
      var pick = ce("div", "comp-choice ws-size");
      var lbl = ce("span", "comp-choice-label");
      lbl.textContent = "Size";
      pick.appendChild(lbl);
      var seg = ce("div", "comp-seg");
      seg.setAttribute("role", "group");
      seg.setAttribute("aria-label", "Dragon Shape: size");
      [["Medium", "Medium"], ["Large", "Large (bite reach 10 ft)"]].forEach(function(o){
        var b = document.createElement("button");
        b.type = "button"; b.className = "comp-seg-btn" + (size===o[0] ? " active" : "");
        b.setAttribute("aria-pressed", size===o[0] ? "true" : "false");
        b.textContent = o[1];
        b.addEventListener("click", function(){ if(setDragonSize(c, o[0])){ save(); refresh(); } });
        seg.appendChild(b);
      });
      pick.appendChild(seg);
      body.appendChild(pick);
    }
    var row = buttonRow();
    row.classList.add("ws-sheet-actions");
    if(now){
      var here = ce("span", "res-hint");
      here.textContent = "You're in this form now.";
      row.appendChild(here);
    } else {
      var problem = dragonProblem(c);
      var go = document.createElement("button");
      go.type = "button"; go.className = "btn small primary";
      go.textContent = inAForm(c) ? "Change to this form" : "Transform";
      go.disabled = !!problem;
      if(problem) go.title = problem;
      go.addEventListener("click", function(){
        if(!startDragonShape(c, d.type, maxHp)) return;
        var drake = dragonShapeStats(c), big = drake.size==="Large" ? "Large " : "";
        logRoll("Dragon Shape", big + d.type + " dragon (" + drake.damage + "). Temporary HP: " + c.hp.temp + ".");
        showActionToast("You are a " + (big + d.type).toLowerCase() + " dragon, with " + c.hp.temp + " temporary HP.");
        changeOpen[c.id] = false;
        close(); save(); renderAll();
      });
      row.appendChild(go);
      if(problem){
        var why = ce("span", "res-hint");
        why.textContent = problem;
        row.appendChild(why);
      }
    }
    body.appendChild(row);
    var wrap = ce("div", "ws-sheet-block");
    var temp = ownMaxHp(c);
    renderStatBlock(wrap, dragonStats(c, d, false), d.name, {fullTraits: true, hpTile: function(){
      var tile = ce("div", "comp-tile comp-tile-hp");
      tile.innerHTML = "<span class='lbl'>Temporary HP</span><span class='val'></span>";
      tile.lastChild.textContent = "+" + temp;
      return tile;
    }});
    body.appendChild(wrap);
  });
}
/* The dragon's stat block: in the shape (`live`) the sheet's numbers now,
   else what taking this dragon gives. */
function dragonStats(c, d, live){
  var st = dragonShapeStats(c, !live), damage = DRAGON_SHAPE_TYPES[d.type];
  var large = live ? st.size==="Large" : dragonCanBeLarge(c) && c.dragonSize==="Large";
  // (Outside the shape: the race's, which the shape raises by 30 feet, or 60.)
  var dv = computeDarkvision(c).range;
  var weapons = live ? dragonShapeWeapons(c) : dragonShapeWeapons(c, true);
  var step = dragonBreathStep(c);
  return {
    ac: live ? computeArmorClass(c).value : st.ac,
    hp: live ? maxHp(c) : 0,
    speed: live ? speedNow(c) : dragonSpeedText(st),
    abilities: ownScores(c),
    senses: st.darkvision ? "Darkvision " + (live ? dv : dv ? dv + 30 : 60) + " ft" : "",
    resistances: st.resist ? damage : "",
    attacks: weapons.map(function(w){
      var reach = w.name==="Bite" && large ? 10 : 5;
      return {name: w.name, w: w, toHit: w.attack, dice: w.count + "d" + w.die, bonus: w.bonus, damageType: w.type.toLowerCase(),
        text: "Melee, reach " + reach + " ft. Uses " + w.ability + ", the higher of your STR and WIS."};
    }),
    actions: live ? [] : [{name: "Breath Weapon", save: "DEX", dice: step.dice + "d6",
      text: "Each creature in a " + step.cone + "-foot cone makes a DEX save against your spell save DC (" + druidDc(c) + "): " + step.dice + "d6 " + damage + " damage on a fail, half as much on a success. Once used, you can't use it again for 1 minute."}],
    traits: dragonRules(c, st, live)
  };
}
/* The shape's rules, short (the features' whole text is on the Features
   tab): temporary hit points, spells, magical attacks, a Large dragon,
   turning back. */
function dragonRules(c, st, live){
  var lv = (c.classes || []).reduce(function(n, cl){ return cl.name==="Druid" ? Number(cl.level) || 1 : n; }, 0);
  var out = [{name: "Your own statistics", text: "You keep your own scores, hit points and senses in this shape."},
    {name: "Temporary hit points", text: "When you take the shape, you gain temporary hit points equal to your hit point maximum. Any left are lost when you turn back."},
    {name: "Attacks", text: lv >= 14 ? "When you take the Attack action, you make three attacks: one with your bite and two with your claws."
      : lv >= 6 ? "When you take the Attack action, you make two attacks: one with your bite and one with your claws." : "When you take the Attack action, you can attack with your bite."},
    st.spells ? {name: "Draconic Magic", text: "You can cast druid spells that use a druid spell slot of 3rd level or lower and need no material components."}
      : {name: "No spells", text: "You can't cast spells in this shape."}];
  if(lv >= 6) out.push({name: "Magical attacks", text: "Your attacks count as magical for overcoming resistance and immunity to nonmagical attacks and damage."});
  if(dragonCanBeLarge(c)) out.push({name: "Large dragon", text: "When you take the shape, you can be a Large dragon instead of a Medium one. Your bite then has a reach of 10 feet."});
  out.push({name: "Turning back", text: "A bonus action on your turn. You also turn back if you fall unconscious, drop to 0 hit points or die."});
  return out;
}
function renderDragonCard(c){
  var st = dragonShapeStats(c), d = {type: st.type, name: st.type + " dragon", damage: st.damage};
  var card = makeCard(d.name);
  card.classList.add("comp-card", "ws-form-card", "ws-dragon-card");
  var head = ce("div", "comp-head");
  var text = ce("div", "comp-head-text");
  text.appendChild(card.querySelector("h3"));
  var hours = dragonShapeHours(c);
  var sub = ce("p", "comp-sub");
  sub.textContent = st.size + " dragon · " + st.damage + " · up to " + hours + (hours===1 ? " hour" : " hours");
  text.appendChild(sub);
  head.appendChild(text);
  var back = document.createElement("button");
  back.type = "button"; back.className = "btn small ws-back";
  back.textContent = "Turn back";
  back.title = "Bonus action on your turn";
  back.setAttribute("aria-label", "Turn back from Dragon Shape");
  back.addEventListener("click", function(){ turnBack(c); });
  head.appendChild(back);
  card.insertBefore(head, card.firstChild);
  var attacks = dragonShapeAttackText(c);
  if(attacks){
    var note = ce("p", "ws-form-note");
    note.textContent = attacks;
    card.appendChild(note);
  }
  var b = dragonBreath(c);
  renderStatBlock(card, dragonStats(c, d, true), d.name, {rolls: true,
    hpTile: function(){ return formHpTile(c); },
    abilityRoll: function(k){ rollAbility(c, k); },
    attackSide: function(a){ return unarmedButtons(c, a.w); },
    actions: b ? [breathEntry(c, b)] : []});
  return card;
}
/* Heart of a Dragon (14): the breath outside the shape, once per long
   rest, as the dragon picked here (the last shape's until another is). */
function renderHeartCard(c){
  var b = dragonBreath(c);
  if(!b || b.inShape) return null;
  var card = makeCard("Heart of a Dragon");
  card.classList.add("comp-card", "ws-heart-card");
  var lead1 = ce("p", "res-hint ws-uses");
  lead1.textContent = "Your breath weapon outside your dragon shape, once per long rest.";
  card.appendChild(lead1);
  var pick = ce("div", "res-pick");
  var dragons = Object.keys(DRAGON_SHAPE_TYPES).map(function(k){ return {value: k, label: k + " (" + DRAGON_SHAPE_TYPES[k] + ")"}; });
  // (Ten dragons: a sheet from the bottom on a phone.)
  pick.appendChild(themedPicker({key: "breath:dragon", groups: {"": dragons}, value: b.dragon, placeholder: "Choose a type of dragon...", ariaLabel: "Breath Weapon: type of dragon", sheet: true,
    onPick: function(v){ if(setDragonBreath(c, v)){ save(); renderAll(); } }}));
  card.appendChild(pick);
  var act = ce("div", "comp-section ws-heart-breath");
  act.appendChild(breathEntry(c, b));
  card.appendChild(act);
  return card;
}
/* The breath as an action: its save, Damage (which spends it), and once
   spent, A minute passed (in the shape) or Get one back. */
function breathEntry(c, b){
  var r = characterResources(c).find(function(x){ return x.key===b.key; });
  var left = r ? r.max - r.used : 0;
  var type = capital(b.damage);
  var side = [];
  var save1 = ce("span", "comp-tag");
  save1.textContent = "DEX DC " + b.dc;
  side.push(save1);
  var dmg = rollButton("Damage " + b.dice + "d6" + (b.damage ? " " + b.damage : ""), function(){
    if(!r || r.used >= r.max || !b.damage) return;
    performRoll(6, b.dice, 0, "none", "Breath Weapon: Damage (" + type + ")");
    c.resourcesUsed[r.key] = r.used + 1;
    save(); renderAll();
  });
  dmg.disabled = !left || !b.damage;
  dmg.title = !b.damage ? "Choose a type of dragon first" : !left ? (b.inShape ? "You can breathe again after 1 minute" : "It comes back after a long rest") : "Roll the damage and use the breath";
  side.push(dmg);
  if(r && r.used){
    var back = rollButton(b.inShape ? "A minute passed" : "Get one back", function(){
      if(r.used - 1) c.resourcesUsed[r.key] = r.used - 1; else delete c.resourcesUsed[r.key];
      save(); renderAll();
    });
    back.title = b.inShape ? "A minute has gone by: you can breathe again" : "Undo a use spent by mistake";
    side.push(back);
  }
  var text = "Each creature in a " + b.cone + "-foot cone makes a DEX save: " + b.dice + "d6 " + (b.damage || "of your dragon's") + " damage on a fail, half as much on a success. " +
    (left ? (b.inShape ? "Once used, you can breathe again after 1 minute." : "Once per long rest.") : (b.inShape ? "Used. You can breathe again after 1 minute." : "Used. You get it back after a long rest."));
  var e = actEntry("Breath Weapon", side, text);
  e.classList.add("ws-breath");
  if(!left) e.classList.add("is-spent");
  return e;
}

/* Polymorph's card on Vitals (a transmuter's Shapechanger): the beast's
   attacks, what it can't do, its stat block and the way back. */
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
