import { save } from "../../core/state.js";
import { wildShapeSpellNote, dragonShapeCastProblem, fmtMod, clamp, ce, featureSpells, patronSpells, characterIsCaster, classSpellChoices, spellOptionText, ordinal, plainAttackRollMode, classEntryOf, concentratingOn, startConcentration, concentrationLabel, dmApproved } from "../../core/helpers.js";
import { logRoll } from "../../dice/dice.js";
import { makeCard, renderAll } from "../sheet.js";
import { rollAttack } from "./sheet-rolls.js";
import { playDelete } from "../../ui/sound.js";
import { confirmDialog, askDm } from "../../ui/confirm-modal.js";
import { openBottomSheet } from "../../ui/bottom-sheet.js";
import { swipeToRemove } from "../../ui/swipe-remove.js";
import { SPELL_LEVEL_LABELS, spellLevelLabel, SPELL_DATA, catalogSpellName } from "../../data/spells.js";
import { openSpellPicker, addCatalogSpell } from "./spell-picker.js";
import { renderSpellChoiceOptions } from "../../ui/spell-choice.js";
import { sheetHeader } from "./inventory.js";
import { makeStatArrowSvg, makePurposeSvg, STAR_SVG } from "../../ui/svg-icons.js";
import { showActionToast } from "../../ui/toast.js";
import { pipChanged, pipsRefilled } from "../../ui/fx.js";
import { themedPicker } from "../../ui/themed-picker.js";
import { spellCounts, spellNeedsPreparing, classKnownSpells, casterDef, preparingClassFor, preparedState, prepareProblem, prepareNeedsDm, prepareWithDm, prepareLevelProblem, spellOwner, cantripFormulas, swapCantripFormula } from "../../core/spells-known.js";
import { classPrepares, keepsPrepared, usesAllSpells, setUseAllSpells } from "../../core/spells-known.js";
import { spellScalingLine, spellRangeText, healingNote, circleSpellNote } from "../../core/spell-scaling.js";
import { spellcastingStats } from "../../core/sheet-numbers.js";
import { renderSmitesCard } from "./smite-spells.js";
import { characterSmiteSpells } from "../../core/smites.js";
import { castOptions, usualWay, castEffect, castEnds, castSpell, needsConcentration } from "../../core/cast.js";
import { spellFromCatalog } from "../../core/spell-edition.js";
import { concentrationRow, stopConcentrating } from "./concentration-row.js";
import { SPELL_PURPOSES } from "../../data/spell-purpose.js";
import { spellPurpose, catalogPurpose, purposeDef, spellShortLine, spellTiming } from "../../core/spell-purpose.js";


var SCHOOLS = ["Abjuration","Conjuration","Divination","Enchantment","Evocation","Illusion","Necromancy","Transmutation"];

function spellSubtitle(sp, c){
  return [sp.school, sp.castingTime, c ? spellRangeText(c, sp.name, sp.range) : sp.range, sp.components, sp.duration].filter(Boolean).join(" · ");
}

/* Row header: the name, when it's cast if that isn't an ordinary action
   ("Bonus action", "Reaction", "10 minutes"), the concentration and ritual
   badges, then the spell's level (`showLevel`: the heading above doesn't
   say it) and the favourite star. Everything else about a spell is in the
   details sheet, which a tap anywhere on the row opens. */
function spellHeader(c, name, d, level, showLevel){
  var header = document.createElement("div");
  header.className = "inv-card-header";
  var titleGroup = document.createElement("div");
  titleGroup.className = "inv-card-title-group";
  var nameSpan = document.createElement("span");
  nameSpan.className = "inv-name-inline";
  nameSpan.textContent = name || "Unnamed spell";
  titleGroup.appendChild(nameSpan);
  var timing = spellTiming(d.castingTime);
  if(timing){
    var when = ce("span", "spell-when spell-when-" + timing.when);
    when.textContent = timing.label;
    when.title = "Casting time: " + d.castingTime;
    titleGroup.appendChild(when);
  }
  var held = concentratingOn(c);
  [[needsConcentration(name, d), "C", "Concentration"], [d.ritual, "R", "Ritual"]].forEach(function(t){
    if(!t[0]) return;
    var tag = document.createElement("span");
    tag.className = "inv-qty-badge";
    tag.textContent = t[1]; tag.title = t[2];
    // Lit while you're concentrating on it.
    if(t[1]==="C" && held && held.name===(name || "Unnamed spell")){ tag.className += " conc-on"; tag.title = "You're concentrating on it"; }
    titleGroup.appendChild(tag);
  });
  header.appendChild(titleGroup);
  var actions = document.createElement("div");
  actions.className = "inv-card-header-actions";
  if(showLevel){
    var lvl = ce("span", "spell-row-level");
    lvl.textContent = level ? ordinal(level) : "Cantrip";
    lvl.title = level ? spellLevelLabel(level) : "A cantrip costs no spell slot";
    actions.appendChild(lvl);
  }
  actions.appendChild(favStar(c, name));
  header.appendChild(actions);
  return header;
}

/* ---- Favourites ----
   A star on each row. Starred spells come first in their group, and the
   "★" chip shows only them. Kept by name in c.favSpells, so a feature's
   spell can be starred too. */
function favKey(name){ return (name||"").trim().toLowerCase(); }
function isFav(c, name){ return (c.favSpells||[]).indexOf(favKey(name)) >= 0; }
function favStar(c, name){
  var on = isFav(c, name);
  var b = ce("button", "spell-star" + (on ? " on" : ""));
  b.type = "button";
  b.innerHTML = STAR_SVG;
  b.title = on ? "Remove from favourites" : "Add to favourites";
  b.setAttribute("aria-label", (on ? "Remove " : "Add ") + (name || "this spell") + (on ? " from favourites" : " to favourites"));
  b.setAttribute("aria-pressed", on ? "true" : "false");
  b.addEventListener("click", function(e){
    e.stopPropagation();
    if(!Array.isArray(c.favSpells)) c.favSpells = [];
    var key = favKey(name), at = c.favSpells.indexOf(key);
    if(at >= 0) c.favSpells.splice(at, 1); else c.favSpells.push(key);
    save(); renderAll();
  });
  return b;
}

/* `after` runs once it changed (the details sheet redraws itself). */
function preparedSwitch(c, sp, after){
  function done(){ save(); renderAll(); if(after) after(); }
  var prepLbl = document.createElement("label"); prepLbl.className = "inv-eq-pill";
  // The switch sits on a card that opens the details sheet when tapped.
  prepLbl.addEventListener("click", function(e){ e.stopPropagation(); });
  var prepCb = document.createElement("input"); prepCb.type = "checkbox"; prepCb.className = "chk";
  prepCb.checked = !!sp.prepared;
  prepCb.addEventListener("click", function(e){ e.stopPropagation(); });
  prepCb.addEventListener("change", function(){
    // Over the class's daily limit only with the DM's approval.
    if(prepCb.checked && prepareNeedsDm(c, sp)){
      prepCb.checked = false;
      askToPrepare(c, sp, done);
      return;
    }
    var why = prepCb.checked && prepareProblem(c, sp);
    if(why){ prepCb.checked = false; showActionToast(why, true); return; }
    sp.prepared = prepCb.checked; done();
  });
  prepLbl.appendChild(prepCb);
  prepLbl.appendChild(document.createTextNode("Prepared"));
  return prepLbl;
}

/* A spell past the daily limit: prepared once the DM approves. Asked one
   time for the character, and remembered. */
function askToPrepare(c, sp, done){
  askDm("Prepare more than your limit?", prepareProblem(c, sp), function(){ prepareWithDm(c, sp); done(); });
}

/* One quiet line on a granted spell that's cast in its own way ("Fey
   Touched · Free 1/long rest"). Plainly known or always prepared needs no
   line: the details sheet says where it comes from. */
function castsItsOwnWay(fs){
  return fs.level > 0 && (!!fs.kindLabel || ["prepared", "known", "expanded"].indexOf(fs.kind) < 0);
}
function grantKindLabel(fs){
  return fs.level === 0 ? "Cantrip" : fs.kindLabel || KIND_LABELS[fs.kind] || KIND_LABELS.prepared;
}
function sourceLine(fs){
  var p = ce("div", "spell-source");
  var name = ce("span", "spell-source-name");
  name.textContent = fs.source;
  name.title = "From " + fs.feature;
  var kind = ce("span", "spell-source-kind");
  kind.textContent = grantKindLabel(fs);
  if(fs.tip) kind.title = fs.tip;
  p.appendChild(name);
  p.appendChild(document.createTextNode(" · "));
  p.appendChild(kind);
  return p;
}

/* The "what it does at your level" lines (spellScalingLine and friends),
   shared by the card and the details sheet. */
function appendScaling(card, text){
  if(!text) return;
  var p = document.createElement("p");
  p.className = "spell-scaling";
  p.textContent = text;
  card.appendChild(p);
}

// When and where Cast was last pressed: the second tap of a double tap on it
// lands on the row behind the closing sheet, and shouldn't open that one.
// (A quick tap anywhere else is meant.)
var lastCast = null;
function castTapAgain(e){
  return !!lastCast && Date.now() - lastCast.at < 400 && Math.abs(e.clientX - lastCast.x) < 30 && Math.abs(e.clientY - lastCast.y) < 30;
}
/* The whole card is the tap target for the details sheet. Taps on its
   own controls (Prepared, Learn) stop before they reach it. */
function makeCardOpen(card, name, open, blocked){
  card.classList.add("spell-card");
  card.tabIndex = 0;
  card.setAttribute("role", "button");
  card.setAttribute("aria-label", (name || "Spell") + (blocked ? ", can't be cast in your dragon shape" : "") + ", show details");
  // (Draconic Magic: greyed, with the reason, while the shape can't cast it.)
  if(blocked){ card.classList.add("spell-shape-blocked"); card.title = blocked; }
  card.addEventListener("click", function(e){ if(!castTapAgain(e)) open(); });
  card.addEventListener("keydown", function(e){
    if(e.target !== card) return;
    if(e.key==="Enter" || e.key===" "){ e.preventDefault(); open(); }
  });
}

/* The parts every spell row shares: the header, one short line saying what
   the spell does, and how a feature lets you cast it. Returns the header's
   actions box. */
function fillSpellRow(card, c, name, d, level, src, showLevel){
  card.classList.add("spell-row");
  var header = spellHeader(c, name, d, level, showLevel);
  card.appendChild(header);
  var line = spellShortLine(name, d);
  if(line){
    var p = ce("p", "spell-row-line");
    p.textContent = line;
    card.appendChild(p);
  }
  if(src && castsItsOwnWay(src)) card.appendChild(sourceLine(src));
  return header.querySelector(".inv-card-header-actions");
}

/* The at-your-level lines of a sheet spell's details. */
function spellCardLines(c, sp){
  var owner = spellOwner(c, sp);
  return [
    spellScalingLine(c, sp.name, sp.level||0, {pact: owner==="Warlock", owner: owner, fixed: !!sp.arcanum}),
    healingNote(c, sp.name),
    circleSpellNote(c, sp.name)
  ].filter(Boolean);
}
/* The same for a spell a feature grants. At will and as a ritual it's
   cast at its own level, like an invocation's free cast; other warlock
   spells use the pact slots. A race's once-a-day spell is cast at its own
   level (or the one it names), never with a slot. */
function featureSpellLines(c, fs){
  var fixed = fs.kind==="atwill" || fs.kind==="ritual" || (fs.kind==="free" && fs.className==="Warlock") || !!fs.limited;
  return [
    spellScalingLine(c, fs.name, fs.level, {pact: fs.className==="Warlock" && !fixed, owner: fs.className, fixed: fixed, castAt: fs.castAt}),
    healingNote(c, fs.name),
    circleSpellNote(c, fs.name)
  ].filter(Boolean);
}

function renderSpellCard(c, sp, patron, granted, showLevel){
  var card = document.createElement("div");
  card.className = "ff-item-card inv-item-card" + (granted ? " feature-spell-card" : "");
  var actions = fillSpellRow(card, c, sp.name, sp, sp.level||0, granted, showLevel);
  // What's listed is ready to cast, so only a spell that isn't prepared
  // shows the switch. A prepared one is switched off in its details, or
  // in Prepare today. (A feature's own way to cast a spell, such as Spell
  // Mastery, can still leave it to prepare.)
  if(!sp.prepared && spellNeedsPreparing(c, sp)) actions.insertBefore(preparedSwitch(c, sp), actions.lastChild);
  var blocked = dragonShapeCastProblem(c, sp);
  swipeToRemove(card, function(){ removeSpell(c, sp); });
  makeCardOpen(card, sp.name, function(){
    openSpellDetails(c, {sp: sp, fs: granted, patron: !granted && patron, lines: spellCardLines(c, sp), blocked: blocked});
  }, blocked);
  return card;
}

/* Read-only details for a new player: the facts as tiles, what
   Concentration and Ritual mean, the whole summary, the at-your-level
   lines and where the spell comes from. Cast is at the bottom, with Edit
   for a spell on the sheet. Personal notes belong in the Journal. */
var CONCENTRATION_TEXT = "Concentration: the spell ends early if you cast another concentration spell, or if you take damage and fail a Constitution save (DC 10 or half the damage, whichever is higher).";
var RITUAL_TEXT = "Ritual: if your class can cast rituals, you can cast it without a spell slot by taking 10 minutes longer.";

/* The details of one of the character's spells, by name. False when it
   isn't theirs. */
export function openSpellNamed(c, name){
  var all = featureSpells(c), sp = (c.spells||[]).find(function(x){ return (x.name || "Unnamed spell")===name; });
  if(sp){
    var granted = featureSpellFor(all.filter(function(x){ return x.kind!=="expanded"; }), sp);
    openSpellDetails(c, {sp: sp, fs: granted, patron: !granted && featureSpellFor(all, sp), lines: spellCardLines(c, sp), blocked: dragonShapeCastProblem(c, sp)});
    return true;
  }
  var fs = all.find(function(x){ return x.name===name && x.kind!=="expanded"; });
  if(fs) openSpellDetails(c, {fs: fs, lines: featureSpellLines(c, fs), blocked: dragonShapeCastProblem(c, fs)});
  return !!fs;
}
function openSpellDetails(c, o){
  var sp = o.sp, fs = o.fs || o.patron || null;
  var d = sp || (fs && fs.data) || {};
  var name = sp ? (sp.name || "Unnamed spell") : fs.name;
  var level = sp ? (sp.level||0) : fs.level;
  var catalog = SPELL_DATA[catalogSpellName(name)] || {};
  var scrolled = 0;        // (kept when the sheet redraws)
  openBottomSheet(function(sheet, refresh, close){
    // The spell scrolls, and the buttons stay in sight below it.
    var body = ce("div", "spell-detail-main"), foot = ce("div", "spell-detail-foot");
    sheet.appendChild(body);
    var head = ce("div", "bs-header");
    var title = ce("div", "bs-title");
    title.textContent = name;
    head.appendChild(title);
    var closeBtn = ce("button", "bs-close");
    closeBtn.type = "button"; closeBtn.textContent = "✕"; closeBtn.title = "Close";
    closeBtn.setAttribute("aria-label", "Close");
    closeBtn.addEventListener("click", close);
    head.appendChild(closeBtn);
    body.appendChild(head);

    var kind = level===0 ? (d.school ? d.school + " cantrip" : "Cantrip")
      : ordinal(level) + "-level" + (d.school ? " " + d.school.toLowerCase() : " spell");
    var subtitle = ce("p", "bs-subtitle");
    subtitle.textContent = kind;
    body.appendChild(subtitle);
    if(sp && spellNeedsPreparing(c, sp)) body.appendChild(preparedSwitch(c, sp, refresh));
    // One a feature wrote in the spellbook (Undead Thralls' Animate Dead) is
    // prepared like the rest: that puts it on the sheet.
    else if(!sp && fs.kind==="spellbook" && fs.data && !usesAllSpells(c)){
      var copy = Object.assign(spellFromCatalog(fs.name, fs.data), {learnedBy: fs.className});
      body.appendChild(preparedSwitch(c, copy, function(){
        c.spells.push(copy);
        sp = d = copy;
        save(); renderAll(); refresh();
      }));
    }
    if(o.blocked){
      var warn = ce("div", "fx-note warn spell-shape-warn");
      warn.textContent = o.blocked;
      body.appendChild(warn);
    }
    var cast = o.blocked ? null : castOptions(c, {sp: sp, fs: fs});

    if(fs){
      var tags = ce("div", "spell-detail-tags");
      if(o.patron){
        var pt = ce("span", "ff-tag source-class");
        pt.textContent = fs.source;
        var pk = ce("span", "ff-tag source-feat");
        pk.textContent = "Patron spell";
        tags.appendChild(pk); tags.appendChild(pt);
      } else appendGrantTags(tags, fs);
      body.appendChild(tags);
    }

    var facts = ce("div", "spell-facts");
    [["Casting time", d.castingTime], ["Range", spellRangeText(c, name, d.range)],
     ["Components", d.components], ["Duration", d.duration]].forEach(function(f){
      if(!f[1]) return;
      var tile = ce("div", "spell-fact");
      var l = ce("span"); l.textContent = f[0];
      var v = ce("b"); v.textContent = f[1];
      tile.appendChild(l); tile.appendChild(v);
      facts.appendChild(tile);
    });
    body.appendChild(facts);

    var material = d.material || catalog.material;
    var explain = [];
    if(material && /\bM\b/.test(d.components||"")) explain.push("Material: " + material + ".");
    if(needsConcentration(name, d)) explain.push(CONCENTRATION_TEXT);
    if(d.ritual) explain.push(RITUAL_TEXT);
    if(explain.length){
      var box = ce("div", "spell-explain");
      explain.forEach(function(t){
        var p = ce("p"); p.textContent = t; box.appendChild(p);
        // (Not for a patron spell you haven't learned.)
        if(t===CONCENTRATION_TEXT && (sp || !o.patron)){
          var conc = concentrateControl(c, name, close, o.blocked, !!(cast && cast.ways.length));
          if(conc) box.appendChild(conc);
        }
      });
      body.appendChild(box);
    }

    if(d.summary){
      var text = ce("p", "spell-detail-text");
      text.textContent = d.summary;
      body.appendChild(text);
    }
    (o.lines||[]).forEach(function(t){ appendScaling(body, t); });
    var tip = fs && !o.patron && (fs.tip || (keepsPrepared(fs) && level > 0 ? "Always prepared: it doesn't count against your prepared spells." : ""));
    [fs && !o.patron && fs.note, tip].forEach(function(t){
      if(!t) return;
      var p = ce("p", "spell-detail-note");
      p.textContent = t;
      body.appendChild(p);
    });

    if(!sp && !cast) return;
    var btns = ce("div", "spell-detail-actions");
    if(sp){
      var editBtn = ce("button", "btn");
      editBtn.type = "button"; editBtn.textContent = "Edit spell";
      editBtn.addEventListener("click", function(){ openSpellSheet(c, sp); });
      btns.appendChild(editBtn);
    }
    if(cast) castControl(c, {sp: sp, fs: fs}, cast, foot, btns, close);
    foot.appendChild(btns);
    sheet.appendChild(foot);
    body.scrollTop = scrolled;
    body.addEventListener("scroll", function(){ scrolled = body.scrollTop; });
  });
}

/* Take a spell off the sheet, after asking. */
function removeSpell(c, sp){
  confirmDialog("Remove "+(sp.name||"this spell")+"?", "This cannot be undone.", function(){
    var at = (c.spells||[]).indexOf(sp);
    if(at >= 0) c.spells.splice(at, 1);
    save(); renderAll(); playDelete();
  });
}

/* Cast, at the bottom of the details: how, and what it ends, in `foot`, the
   button among the others in `btns`. It's cast at its own level unless the
   arrow is pressed: that opens a tile for each way, with how many are left,
   and a line for what the spell does at that level. With only higher slots left
   the list is open and one has to be picked. Without a way left it says why. */
function castControl(c, o, cast, foot, btns, close){
  var name = o.sp ? o.sp.name || "Unnamed spell" : o.fs.name, d = o.sp || o.fs.data || {};
  var level = Number(o.sp ? o.sp.level : o.fs.level) || 0;
  var way = usualWay(cast.ways), b = ce("button", "btn primary spell-cast-btn");
  var box = ce("div", "spell-cast"), how = ce("span", "spell-cast-how");
  var skip = null, ends = ce("span", "spell-conc-ends");
  function say(){
    how.textContent = way ? way.label
      : cast.problem || "No " + ordinal(level) + "-level slots left. Pick a higher one.";
    b.disabled = !way;
    // (Bestow Curse needs no concentration with a 5th-level slot.)
    var held = !(skip && skip.checked) && castEnds(c, name, d, way ? way.level : level);
    ends.hidden = !held;
    ends.textContent = held ? concentrationLabel(held) + " ends." : "";
  }
  say();
  if(cast.ways.length > 1 || (cast.ways.length && !way)){
    var head = ce("button", "cast-more"), list = ce("div", "cast-list"), tiles = ce("div", "cast-ways"), effect = ce("p", "cast-effect");
    head.type = "button"; head.title = "Other ways to cast it";
    var arrow = ce("span", "cast-more-arrow");
    arrow.innerHTML = makeStatArrowSvg("down");
    head.appendChild(how); head.appendChild(arrow);
    var open = function(on){
      list.hidden = !on;
      head.setAttribute("aria-expanded", on ? "true" : "false");
    };
    var pick = function(w){
      way = w; say();
      cast.ways.forEach(function(x, i){
        tiles.children[i].classList.toggle("active", x===w);
        tiles.children[i].setAttribute("aria-pressed", x===w ? "true" : "false");
      });
      effect.textContent = w ? castEffect(name, level, cast.ways, w) : "";
    };
    tiles.setAttribute("role", "group"); tiles.setAttribute("aria-label", "Cast it with");
    effect.setAttribute("aria-live", "polite");
    cast.ways.forEach(function(w){
      var t = ce("button", "cast-way"), top = ce("b"), sub = ce("small");
      t.type = "button"; t.setAttribute("aria-label", w.label + (w.left ? ", " + w.left : ""));
      top.textContent = w.tile[0]; sub.textContent = w.tile[1];
      t.appendChild(top); t.appendChild(sub);
      t.addEventListener("click", function(){ pick(w); });
      tiles.appendChild(t);
    });
    pick(way);
    list.appendChild(tiles); list.appendChild(effect);
    open(!way);
    head.addEventListener("click", function(){ open(list.hidden); });
    box.appendChild(head); box.appendChild(list);
  } else if(how.textContent) box.appendChild(how);
  b.type = "button"; b.textContent = "Cast";
  b.setAttribute("aria-label", "Cast " + name);
  b.addEventListener("click", function(e){
    b.disabled = true; // (it keeps the focus while the sheet slides away)
    var done = castSpell(c, o, way, skip && skip.checked ? cast.skip : "");
    if(!done) return;
    lastCast = {at: Date.now(), x: e.clientX, y: e.clientY};
    close();
    save(); renderAll();
    // The last full pip of the slot it took empties.
    if(way.slot) pipChanged(slotPipsRow(way.slot.pact ? "Pact" : ordinal(way.slot.level) + " level"), way.slot.left - 1, true);
    var over = done.ended ? " " + done.ended + " ends." : "";
    logRoll(name, done.log + over);
    showActionToast(name + ": " + done.log.charAt(0).toLowerCase() + done.log.slice(1) + over);
  });
  btns.appendChild(b);
  if(cast.ways.some(function(w){ return castEnds(c, name, d, w.level); })) box.appendChild(ends);
  // (Fey Reinforcements and Dragon Companion can do without.)
  if(cast.skip && cast.ways.length){
    var without = ce("label", "inv-prof-label cast-skip");
    skip = ce("input", "chk"); skip.type = "checkbox";
    skip.addEventListener("change", say);
    without.appendChild(skip);
    without.appendChild(document.createTextNode("Without concentration, for " + cast.skip));
    box.appendChild(without);
  }
  if(box.firstChild) foot.appendChild(box);
}

/* Under Concentration's explanation: stop concentrating on it, or, when
   Cast can't start it (`castable`: it can), start without casting: a spell
   from a scroll or an item. What you were concentrating on ends. The
   sheet tracks it for the save when you take damage (the HP card asks).
   `blocked`: why it can't be cast now (the dragon shape), so only stopping
   is offered. Null when there's nothing to offer. */
function concentrateControl(c, name, close, blocked, castable){
  var row = ce("div", "spell-conc");
  var held = concentratingOn(c);
  var mine = held && held.name===name;
  if(castable && !mine) return null;
  if(c.rage && c.rage.active) blocked = blocked || "You can't concentrate on spells while raging.";
  if(mine){
    var on = ce("span");
    on.textContent = "You're concentrating on it.";
    row.appendChild(on);
  }
  var b = ce("button", "btn small" + (mine ? "" : " primary"));
  b.type = "button";
  b.textContent = mine ? "Stop concentrating" : "Concentrate on it";
  if(!mine && blocked){ b.disabled = true; b.title = blocked; }
  b.addEventListener("click", function(){
    close();
    if(mine) stopConcentrating(c);
    else {
      var ended = startConcentration(c, name);
      logRoll(name, "Concentrating." + (ended ? " " + ended + " ends." : ""));
      showActionToast("Concentrating on " + name + "." + (ended ? " " + ended + " ends." : ""));
      save(); renderAll();
    }
  });
  row.appendChild(b);
  if(!mine && held){
    var ends = ce("span", "spell-conc-ends");
    ends.textContent = concentrationLabel(held) + " ends.";
    row.appendChild(ends);
  }
  return row;
}

/* Editable spell details in a bottom sheet; same treatment as
   weapons/armor/gear. Everything is editable so custom and homebrew
   spells (and corrections to catalog ones) are first-class. */
function openSpellSheet(c, sp){
  openBottomSheet(function(body, refresh, close){
    sheetHeader(body, sp, "Spell name", spellSubtitle(sp, c), close);

    var details = document.createElement("div");
    details.className = "inv-type-fields";

    function textField(labelText, key, wide){
      var f = document.createElement("div");
      f.className = "field-inline " + (wide ? "spell-field-wide" : "spell-field");
      f.innerHTML = "<label>"+labelText+"</label>";
      var input = document.createElement("input");
      input.type = "text"; input.value = sp[key]||"";
      input.addEventListener("input", function(){ sp[key] = input.value; save(); renderAll(); });
      f.appendChild(input);
      details.appendChild(f);
    }

    var levelField = document.createElement("div");
    levelField.className = "field-inline spell-field";
    levelField.innerHTML = "<label>Level</label>";
    levelField.appendChild(themedPicker({
      variant:"field", search:false,
      groups:{"":SPELL_LEVEL_LABELS.map(function(label, i){ return {value:String(i), label:label}; })},
      value:String(sp.level||0), ariaLabel:"Spell level",
      onPick:function(v){ sp.level = Number(v)||0; save(); renderAll(); }
    }));
    details.appendChild(levelField);

    var schoolField = document.createElement("div");
    schoolField.className = "field-inline spell-field";
    schoolField.innerHTML = "<label>School</label>";
    schoolField.appendChild(themedPicker({
      variant:"field", search:false,
      groups:{"": [{value:"", label:"None", muted:true}].concat(SCHOOLS.map(function(name){ return {value:name, label:name}; }))},
      value:sp.school||"", ariaLabel:"Spell school",
      onPick:function(v){ sp.school = v; save(); renderAll(); }
    }));
    details.appendChild(schoolField);

    // Where it goes on the Spells tab. Kept on the spell only when it isn't
    // the catalog's own answer.
    var purposeField = ce("div", "field-inline spell-field");
    purposeField.innerHTML = "<label>Purpose</label>";
    purposeField.appendChild(themedPicker({
      variant:"field", search:false,
      groups:{"":SPELL_PURPOSES.map(function(p){ return {value:p.id, label:p.label}; })},
      value:spellPurpose(sp.name, sp), ariaLabel:"What the spell is for",
      onPick:function(v){
        if(v===(catalogPurpose(sp.name) || {purpose:"other"}).purpose) delete sp.purpose; else sp.purpose = v;
        save(); renderAll();
      }
    }));
    details.appendChild(purposeField);

    textField("Casting time", "castingTime");
    textField("Range", "range");
    textField("Components", "components");
    textField("Duration", "duration");

    function flag(labelText, key){
      var l = document.createElement("label");
      l.className = "inv-prof-label";
      var cb = document.createElement("input"); cb.type = "checkbox"; cb.className = "chk";
      cb.checked = !!sp[key];
      cb.addEventListener("change", function(){ sp[key] = cb.checked; save(); renderAll(); });
      l.appendChild(cb); l.appendChild(document.createTextNode(labelText));
      details.appendChild(l);
    }
    flag("Concentration", "concentration");
    flag("Ritual", "ritual");

    var descField = document.createElement("div");
    descField.className = "field-inline spell-field-wide";
    descField.innerHTML = "<label>Description</label>";
    var desc = document.createElement("textarea");
    desc.rows = 3; desc.className = "spell-textarea"; desc.value = sp.summary||"";
    desc.addEventListener("input", function(){ sp.summary = desc.value; save(); renderAll(); });
    descField.appendChild(desc);
    details.appendChild(descField);

    body.appendChild(details);

    // (A swipe on its row does the same.)
    var btns = ce("div", "spell-detail-actions");
    var rmBtn = ce("button", "btn small danger");
    rmBtn.type = "button"; rmBtn.textContent = "Remove spell";
    // The sheet closes first: the confirm dialog sits under it.
    rmBtn.addEventListener("click", function(){ close(); removeSpell(c, sp); });
    btns.appendChild(rmBtn);
    body.appendChild(btns);
  });
}

/* ---- Spellcasting stats ----
   Same tile look as the Vitals tab: ability (a themed picker styled as
   the big value), save DC, and spell attack (tap to roll). */
function statTile(label, hint){
  var box = ce("div","vital-box vital-mini sc-tile");
  var lbl = ce("div","lbl"); lbl.textContent = label;
  box.appendChild(lbl);
  var val = ce("div","init-hero-val");
  box.appendChild(val);
  var h = ce("div","vital-hint"); h.textContent = hint;
  box.appendChild(h);
  return {box:box, val:val};
}

/* The numbers come from js/core/sheet-numbers.js (the printed sheet
   uses the same). */
function renderSpellcastingCard(c){
  // Classes casting with different abilities (a Cleric/Wizard) each get
  // their own save DC and spell attack.
  var st = spellcastingStats(c);
  if(st.multi) return renderMulticlassCasting(c, st.rows);
  var card = makeCard("Spellcasting");
  var scAbility = st.ability, scMod = st.mod;
  var grid = ce("div","vitals-grid");

  var ab = statTile("Ability", fmtMod(scMod)+" modifier");
  ab.val.appendChild(themedPicker({
    variant:"pill", triggerClass:"sc-ability-pill", chevron:true, search:false,
    groups:{"":[{value:"int", label:"INT"}, {value:"wis", label:"WIS"}, {value:"cha", label:"CHA"}]},
    value:scAbility, ariaLabel:"Spellcasting ability",
    onPick:function(v){ c.spellcasting.ability = v; save(); renderAll(); }
  }));
  grid.appendChild(ab.box);

  var dc = statTile("Save DC", st.dcHint);
  dc.val.textContent = st.dc;
  grid.appendChild(dc.box);

  var atkRoll = st.attackRoll;
  var atk = statTile("Spell attack", ["Tap to roll"].concat(st.extras, rollModeTag(atkRoll)).join(" · "));
  atk.val.textContent = fmtMod(st.attack);
  atk.box.classList.add("sc-roll");
  atk.box.setAttribute("role","button"); atk.box.tabIndex = 0;
  atk.box.title = "Roll a spell attack" + (atkRoll.reason ? " (" + atkRoll.reason + ")" : "");
  function roll(){ rollAttack(c, st.attack, atkRoll.mode, "Spell attack"); }
  atk.box.addEventListener("click", roll);
  atk.box.addEventListener("keydown", function(e){ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); roll(); } });
  grid.appendChild(atk.box);

  card.appendChild(grid);
  return card;
}

/* "Dis" or "Adv" for a stat tile's hint, or nothing. */
function rollModeTag(roll){
  return roll.mode==="dis" ? ["Dis"] : roll.mode==="adv" ? ["Adv"] : [];
}

function renderMulticlassCasting(c, rows){
  var card = makeCard("Spellcasting");
  var atkRoll = plainAttackRollMode(c);
  rows.forEach(function(x){
    var head = ce("p","sc-class-head"); head.textContent = x.label;
    card.appendChild(head);
    var grid = ce("div","vitals-grid sc-class-grid");
    var dc = statTile("Save DC", x.dcHint);
    dc.val.textContent = x.dc;
    grid.appendChild(dc.box);
    var xRoll = x.attackRoll;
    var atk = statTile("Spell attack", ["Tap to roll"].concat(rollModeTag(xRoll)).join(" · "));
    atk.val.textContent = fmtMod(x.attack);
    atk.box.classList.add("sc-roll");
    atk.box.setAttribute("role","button"); atk.box.tabIndex = 0;
    atk.box.title = "Roll a " + x.classes.join(" / ") + " spell attack" + (atkRoll.reason ? " (" + atkRoll.reason + ")" : "");
    function roll(){ rollAttack(c, x.attack, xRoll.mode, x.classes.join(" / ") + " spell attack"); }
    atk.box.addEventListener("click", roll);
    atk.box.addEventListener("keydown", function(e){ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); roll(); } });
    grid.appendChild(atk.box);
    card.appendChild(grid);
  });
  return card;
}

/* ---- Spell slots ----
   One row per slot level the character actually has, as pips: filled =
   available, hollow = spent. Tap a filled pip to spend one, a hollow one
   to get it back. Pact Magic sits in the same card as its own row.
   Edit reveals all nine levels with steppers for items / homebrew. */
var slotEditOpen = false;

/* The row of pips for one slot level, as drawn now. */
function slotPipsRow(label){
  return document.querySelector('.slot-pips[data-slot="'+label+'"]');
}

function slotPips(total, used, label, onChange){
  var wrap = ce("div","slot-pips");
  wrap.setAttribute("data-slot", label);
  var left = total - used;
  for(var p=0; p<total; p++){
    var avail = p < left;
    var pip = document.createElement("button");
    pip.type = "button";
    pip.className = "slot-pip" + (avail ? "" : " used");
    pip.title = avail ? "Available. Tap to spend" : "Spent. Tap to restore";
    pip.setAttribute("aria-label", label+" slot "+(p+1)+(avail ? " (available)" : " (spent)"));
    pip.addEventListener("click", (function(avail){
      return function(){
        onChange(clamp(used + (avail ? 1 : -1), 0, total));
        // Spent: the last full pip empties. Got back: the first empty one fills.
        pipChanged(slotPipsRow(label), avail ? left - 1 : left, avail);
      };
    })(avail));
    wrap.appendChild(pip);
  }
  return wrap;
}

function slotRow(levelText, subText, pipsEl, rightEl){
  var row = ce("div","slot-row");
  var name = ce("div","slot-row-name");
  name.innerHTML = "<b></b><span></span>";
  name.firstChild.textContent = levelText;
  name.lastChild.textContent = subText;
  row.appendChild(name);
  row.appendChild(pipsEl);
  row.appendChild(rightEl);
  return row;
}

/* Edit mode's stepper: changes the maximum and records the change as
   s.extra (slots from items or homebrew), which recalculating the class
   slots on a level-up keeps (applySpellSlots). */
function maxStepper(s){
  var st = ce("div","stat-stepper slot-stepper");
  var down = ce("button","stat-arrow-btn stat-arrow-down");
  down.type = "button"; down.innerHTML = makeStatArrowSvg("down");
  down.setAttribute("aria-label","Fewer slots"); down.disabled = s.max <= 0;
  down.addEventListener("click", function(){
    if(s.max <= 0) return;
    s.max--; s.extra = (Number(s.extra)||0) - 1; s.used = clamp(s.used,0,s.max); save(); renderAll();
  });
  var val = ce("span","stat-score-val"); val.textContent = s.max;
  var up = ce("button","stat-arrow-btn stat-arrow-up");
  up.type = "button"; up.innerHTML = makeStatArrowSvg("up");
  up.setAttribute("aria-label","More slots"); up.disabled = s.max >= 9;
  up.addEventListener("click", function(){
    if(s.max >= 9) return;
    s.max++; s.extra = (Number(s.extra)||0) + 1; save(); renderAll();
  });
  st.appendChild(down); st.appendChild(val); st.appendChild(up);
  return st;
}

/* `held`: the row for what you're concentrating on, or null. */
function renderSlotsCard(c, held){
  var sc = c.spellcasting;
  var pact = sc.pact && sc.pact.max ? sc.pact : null;
  var card = makeCard("Spell slots");

  var tools = ce("div","slot-tools");
  var anySpent = pact && pact.used > 0;
  for(var i=1;i<=9;i++) if(sc.slots[i].used > 0) anySpent = true;
  var rest = ce("button","btn small ghost");
  rest.type = "button"; rest.textContent = "Long rest";
  rest.title = "Get all spent slots back";
  rest.disabled = !anySpent;
  rest.addEventListener("click", function(){
    // Each level's spent pips fill back in turn, level after level.
    var refills = [];
    for(var i=1;i<=9;i++){
      if(sc.slots[i].max && sc.slots[i].used) refills.push([ordinal(i)+" level", sc.slots[i].max - sc.slots[i].used, sc.slots[i].max]);
      sc.slots[i].used = 0;
    }
    if(sc.pact){
      if(sc.pact.max && sc.pact.used) refills.push(["Pact", sc.pact.max - sc.pact.used, sc.pact.max]);
      sc.pact.used = 0;
    }
    save(); renderAll();
    refills.forEach(function(r, n){ pipsRefilled(slotPipsRow(r[0]), r[1], r[2], n * 150); });
    showActionToast("All spell slots restored.");
  });
  var edit = ce("button","btn small ghost"+(slotEditOpen ? " on" : ""));
  edit.type = "button"; edit.textContent = slotEditOpen ? "Done" : "Edit";
  edit.title = "Set slot maximums by hand (magic items, homebrew)";
  edit.addEventListener("click", function(){ slotEditOpen = !slotEditOpen; renderAll(); });
  tools.appendChild(rest); tools.appendChild(edit);
  card.querySelector("h3").appendChild(tools);

  var list = ce("div","slot-list");
  for(var lvl=1;lvl<=9;lvl++){
    (function(lvl){
      var s = sc.slots[lvl];
      if(!slotEditOpen && !s.max) return;
      var right;
      if(slotEditOpen) right = maxStepper(s);
      else { right = ce("div","slot-left"+(s.used>=s.max ? " empty" : "")); right.textContent = (s.max-s.used)+" left"; }
      list.appendChild(slotRow(ordinal(lvl), "level",
        slotPips(s.max, s.used, ordinal(lvl)+" level", function(u){ s.used = u; save(); renderAll(); }), right));
    })(lvl);
  }
  if(pact){
    var pr = ce("div","slot-left"+(pact.used>=pact.max ? " empty" : ""));
    pr.textContent = (pact.max-pact.used)+" left";
    var restNote = ce("small"); restNote.textContent = "short rest";
    pr.appendChild(restNote);
    var row = slotRow("Pact", ordinal(pact.slotLevel)+" level",
      slotPips(pact.max, pact.used, "Pact", function(u){ pact.used = u; save(); renderAll(); }), pr);
    row.classList.add("pact-row");
    list.appendChild(row);
  }
  if(!list.children.length){
    var empty = ce("p","slot-empty");
    empty.textContent = "No spell slots. Spellcasting classes get them automatically as they level. Use Edit to add slots from items or homebrew.";
    card.appendChild(empty);
  }
  if(held) list.appendChild(held);
  card.appendChild(list);
  return card;
}

/* "1 of 2 left" next to a level heading in the spell list. */
function slotsLeftText(c, lvl){
  var s = lvl > 0 && c.spellcasting.slots[lvl];
  if(!s || !s.max) return "";
  return (s.max - s.used)+" of "+s.max+" slots left";
}

/* ---- Spells from features ----
   Read-only: they come from the character's class and subclass features
   (featureSpells), so they follow level-ups and can't be removed here.
   They're listed with the known spells; one already on the sheet shows
   once, as the sheet's row, with the feature named in its details. */
var KIND_LABELS = { prepared: "Always prepared", known: "Always known", spellbook: "In your spellbook", ritual: "Ritual only",
  free: "Free 1/long rest", atwill: "At will" };

function isFeatureSpell(fs, sp){
  var name = (sp.name||"").trim().toLowerCase();
  return name===fs.name.toLowerCase() || name===catalogSpellName(fs.name).toLowerCase();
}
function knowsSpell(c, fs){
  return (c.spells||[]).some(function(sp){ return isFeatureSpell(fs, sp); });
}

function renderFeatureSpellCard(c, fs, canLearn, showLevel){
  var d = fs.data || {};
  var card = document.createElement("div");
  card.className = "ff-item-card inv-item-card feature-spell-card";
  var lines = featureSpellLines(c, fs);
  var patron = fs.kind==="expanded";
  var actions = fillSpellRow(card, c, fs.name, d, fs.level, fs, showLevel);
  // A patron spell isn't free: "Learn" adds it to the spells you know,
  // offered while the warlock has spells left to learn this level.
  var catalogName = catalogSpellName(fs.name);
  if(patron && canLearn && SPELL_DATA[catalogName]){
    var learn = document.createElement("button");
    learn.type = "button";
    learn.className = "btn small";
    learn.textContent = "Learn";
    learn.title = "Add " + fs.name + " to your known spells";
    learn.addEventListener("click", function(e){
      e.stopPropagation();
      if(addCatalogSpell(c, catalogName, SPELL_DATA[catalogName])){
        c.spells[c.spells.length-1].learnedBy = fs.className;
        save();
        showActionToast("Learned " + fs.name + ".");
        renderAll();
      }
    });
    actions.appendChild(learn);
  }
  var blocked = dragonShapeCastProblem(c, fs);
  makeCardOpen(card, fs.name, function(){
    openSpellDetails(c, patron ? {patron: fs, lines: lines, blocked: blocked} : {fs: fs, lines: lines, blocked: blocked});
  }, blocked);
  return card;
}

/* "Free 1/long rest" (or Always prepared, Cantrip...) and the source's
   name, for a spell a feature grants. */
function appendGrantTags(actions, fs){
  var kind = document.createElement("span");
  kind.className = "ff-tag source-feat";
  kind.textContent = grantKindLabel(fs);
  if(fs.tip) kind.title = fs.tip;
  else if(fs.kind==="prepared" && fs.level > 0) kind.title = "Doesn't count against your prepared spells";
  var source = document.createElement("span");
  source.className = "ff-tag source-class";
  source.textContent = fs.source;
  source.title = "From " + fs.feature;
  actions.appendChild(kind);
  actions.appendChild(source);
}
function appendFeatureSpellGroups(c, card, list, canLearn){
  var sorted = list.slice().sort(function(a, b){ return a.level - b.level || a.name.localeCompare(b.name); });
  var currentLevel = null, group = null;
  sorted.forEach(function(fs){
    if(fs.level !== currentLevel){
      currentLevel = fs.level;
      var label = document.createElement("div");
      label.className = "spell-level-label";
      label.textContent = spellLevelLabel(fs.level);
      card.appendChild(label);
      group = document.createElement("div");
      group.className = "ff-items-list inv-items-list spell-rows";
      card.appendChild(group);
    }
    group.appendChild(renderFeatureSpellCard(c, fs, canLearn, false));
  });
}

/* ---- Patron spells ----
   A warlock patron's expanded list. A learned one is an ordinary known
   spell in the list (its details name the patron), so here it is only a
   checked chip; the ones still to learn get rows with a Learn button. */
function renderPatronSpellsCard(c, list){
  var card = makeCard("Patron spells");
  var learned = list.filter(function(fs){ return knowsSpell(c, fs); });
  var toLearn = list.filter(function(fs){ return !knowsSpell(c, fs); });
  var count = ce("span", "patron-spell-count");
  count.textContent = learned.length + " of " + list.length + " learned";
  card.querySelector("h3").appendChild(count);
  var patron = list[0].source;
  var room = warlockSpellRoom(c);
  var intro = ce("p", "feature-spells-intro");
  intro.textContent = !toLearn.length
    ? "You know every " + patron + " spell open to you at this level. You'll find them under Known spells."
    : patron + " adds these to the warlock spells you can learn. You pick them like any other warlock spell when you level up (the New spells step), and each one counts as one of your spells known." +
      (room > 0 ? " You still have " + room + " spell" + (room===1 ? "" : "s") + " to learn, so you can take " + (room===1 ? "one" : "them") + " here."
        : room===0 ? " You know all the warlock spells your level allows. When you gain a warlock level, you can swap one for a patron spell: remove one of yours, then learn the patron spell here." : "");
  card.appendChild(intro);
  if(learned.length){
    var chips = ce("div", "patron-spell-chips");
    chips.setAttribute("aria-label", "Patron spells you know");
    learned.slice().sort(function(a, b){ return a.level - b.level || a.name.localeCompare(b.name); }).forEach(function(fs){
      var chip = ce("span", "patron-spell-chip");
      chip.textContent = "✓ " + fs.name;
      chip.title = spellLevelLabel(fs.level) + ", in your known spells";
      chips.appendChild(chip);
    });
    card.appendChild(chips);
  }
  if(toLearn.length) appendFeatureSpellGroups(c, card, toLearn, room!==0);
  return card;
}
/* Warlock spells still to learn at this level: a number, or -1 when the
   sheet's spells can't be told apart by class. */
function warlockSpellRoom(c){
  var cl = classEntryOf(c, "Warlock");
  var def = cl && casterDef("Warlock");
  if(!def) return -1;
  var known = classKnownSpells(c, "Warlock");
  return known.certain ? Math.max(0, def.spells[Number(cl.level)||1] - known.spells.length) : -1;
}
/* The entry in `list` (patron or granted spells) a sheet spell matches, or null. */
function featureSpellFor(list, sp){
  return list.find(function(fs){ return isFeatureSpell(fs, sp); }) || null;
}

/* ---- Spell choices ----
   Features whose spells depend on a pick (Circle of the Land's land, a
   genie kind, a Divine Soul's affinity). An unmade pick shows every
   option; a made one shows its spells and a Change button. */
var changingChoice = null;

function renderSpellChoicesCard(c){
  var rows = [];
  (c.classes||[]).forEach(function(cl){
    classSpellChoices(cl).forEach(function(x){ rows.push({cl: cl, feature: x.feature, choice: x.choice, pick: x.pick}); });
  });
  if(!rows.length) return null;
  var card = makeCard("Spell choices");
  rows.forEach(function(r){
    var key = r.cl.name + ":" + r.choice.id;
    var row = ce("div", "spell-choice-row" + (r.pick ? "" : " pending"));
    var head = ce("div", "spell-choice-head");
    var label = ce("span", "spell-choice-label");
    label.textContent = r.feature + " (" + (r.cl.subclass || r.cl.name) + "): " + r.choice.label + (r.pick ? " " : "");
    head.appendChild(label);
    if(r.pick){
      var value = ce("strong", "spell-choice-value");
      value.textContent = r.pick;
      head.appendChild(value);
    }
    row.appendChild(head);
    function pick(v){
      if(!r.cl.spellChoices) r.cl.spellChoices = {};
      r.cl.spellChoices[r.choice.id] = v;
      changingChoice = null;
      save(); renderAll();
    }
    if(r.pick && changingChoice!==key){
      var spells = ce("p", "feature-spells-intro");
      spells.textContent = spellOptionText(r.choice.options[r.pick] || [], r.cl.name);
      row.appendChild(spells);
      var change = document.createElement("button");
      change.type = "button"; change.className = "btn small ghost"; change.textContent = "Change";
      change.addEventListener("click", function(){ changingChoice = key; renderAll(); });
      row.appendChild(change);
    } else {
      var hint = ce("p", "feature-spells-intro");
      hint.textContent = r.pick ? "Pick another " + r.choice.label.toLowerCase() + "." : "Choose your " + r.choice.label.toLowerCase() + " to add its spells.";
      row.appendChild(hint);
      row.appendChild(renderSpellChoiceOptions(r.choice, r.pick, pick, r.cl.name));
    }
    card.appendChild(row);
  });
  return card;
}

/* "Warlock: Spells 6 of 6 · Cantrips 3 of 3" per spellcasting class, so
   a player can see what's left to learn (or prepare) and when they're
   over. */
function renderSpellCounts(c){
  var rows = spellCounts(c).filter(function(r){ return r.cantrips || r.spells || r.prepared; });
  if(!rows.length) return null;
  var wrap = ce("div", "spell-counts");
  rows.forEach(function(r){
    var row = ce("div", "spell-count-row");
    var name = ce("span", "spell-count-class");
    name.textContent = r.className;
    row.appendChild(name);
    [["Cantrips", r.cantrips], ["Spells known", r.spells], ["Prepared today", r.prepared]].forEach(function(x){
      if(!x[1]) return;
      var pill = ce("span", "spell-count " + countState(x[1]));
      pill.textContent = x[0] + " " + x[1].have + " of " + x[1].max;
      pill.title = x[1].have > x[1].max ? (x[1].have - x[1].max) + " more than " + (x[1].approved ? "the rules allow, approved by your DM" : "your level allows")
        : x[1].have < x[1].max ? (x[1].max - x[1].have) + " left" : "All set";
      row.appendChild(pill);
    });
    wrap.appendChild(row);
  });
  return wrap;
}

/* A count's colour: red when over, unless the DM approved it. */
function countState(n){ return n.have > n.max ? (n.approved ? "full" : "over") : n.have < n.max ? "under" : "full"; }

/* ---- Prepare today ----
   A sheet listing each preparing class's spells with a switch each and
   the daily limit (ticking past it asks once if the DM approves, and a
   spell too high a level is blocked). Opened from the Known / prepared card and after a long rest
   on the Vitals tab (only when there's a spell to choose). A table that
   doesn't prepare spells turns it all off at the top (usesAllSpells): then
   it only opens for a cantrip swap due after a long rest, with just that, and
   the Information tab's Optional rules turn preparing back on. */
function preparingClasses(c){
  return (c.classes||[]).filter(function(cl){ return preparedState(c, cl.name); }).map(function(cl){ return cl.name; });
}
/* Turn on "Use all my spells", asking once whether the DM approves. */
export function askToUseAllSpells(c, done){
  function on(){ setUseAllSpells(c, true); done(); }
  if(dmApproved(c, "prepare")) on();
  else askDm("Use all your spells?", "The rules let you prepare only some of your spells each day.", on);
}
export function openPrepareSheet(c, onlyWithChoices){
  var classes = preparingClasses(c);
  // After a long rest, only when there's a spell the player could tick.
  // Cantrip Formulas is offered only right after a long rest.
  var formulas = onlyWithChoices ? cantripFormulas(c) : null;
  if(!classes.length && !formulas) return;
  // (Tasha's Cantrip Formulas for a 2014 wizard; a 2024 class's own swap otherwise.)
  var swap2024 = !!formulas && (formulas.className!=="Wizard" || (c.classes||[]).some(function(cl){ return cl.name==="Wizard" && cl.edition==="2024"; }));
  var swapTitle = swap2024 ? "Swap a cantrip" : "Cantrip Formulas";
  var formulaOut = "", formulaDone = "";
  if(onlyWithChoices && !formulas && !(c.spells||[]).some(function(sp){ return preparingClassFor(c, sp) && !prepareLevelProblem(c, sp); })) return;
  openBottomSheet(function(body, refresh, close){
    var header = ce("div", "bs-header");
    var title = ce("h3", "prep-title");
    title.textContent = classes.length ? "Prepare today's spells" : swapTitle;
    header.appendChild(title);
    var closeBtn = ce("button", "bs-close");
    closeBtn.type = "button"; closeBtn.textContent = "✕"; closeBtn.title = "Close";
    closeBtn.setAttribute("aria-label", "Close");
    closeBtn.addEventListener("click", close);
    header.appendChild(closeBtn);
    body.appendChild(header);
    if(!classes.length){ addSwapAndDone(); return; } // (nothing to prepare)
    var lead = ce("p", "bs-subtitle");
    lead.textContent = "After a long rest you choose which spells are ready today. Cantrips are always ready.";
    body.appendChild(lead);
    var all = ce("label", "inv-eq-pill prep-all"), allCb = ce("input", "chk");
    allCb.type = "checkbox";
    allCb.addEventListener("change", function(){
      allCb.checked = false; // (until the DM's answer)
      askToUseAllSpells(c, function(){
        close(); save(); renderAll();
        showActionToast("All your spells are ready. You can turn this off on the Information tab.");
      });
    });
    all.appendChild(allCb);
    all.appendChild(document.createTextNode("Use all my spells without preparing them"));
    body.appendChild(all);

    var granted = featureSpells(c).filter(function(fs){ return keepsPrepared(fs) && fs.level > 0; });
    classes.forEach(function(cls){
      var st = preparedState(c, cls);
      var head = ce("div", "prep-head");
      var name = ce("b"); name.textContent = cls;
      var count = ce("span", "spell-count " + countState(st));
      count.textContent = st.have + " of " + st.max + " prepared";
      head.appendChild(name); head.appendChild(count);
      body.appendChild(head);
      var always = granted.filter(function(fs){ return fs.className===cls; });
      if(always.length){
        var note = ce("p", "prep-note");
        note.textContent = "Always prepared, and not counted: " + always.map(function(fs){ return fs.name; }).join(", ") + ".";
        body.appendChild(note);
      }
      var mine = (c.spells||[]).filter(function(sp){ return preparingClassFor(c, sp)===cls; })
        .sort(function(a, b){ return (a.level||0) - (b.level||0) || (a.name||"").localeCompare(b.name||""); });
      if(!mine.length){
        var none = ce("p", "prep-note");
        none.textContent = "No " + cls.toLowerCase() + " spells on your Spells tab yet.";
        body.appendChild(none);
      }
      if(mine.some(function(sp){ return prepareLevelProblem(c, sp); })){
        var later = ce("p", "prep-note");
        later.textContent = "Spells marked Not yet are too high a level for you to prepare now.";
        body.appendChild(later);
      }
      var list = ce("div", "prep-list");
      mine.forEach(function(sp){
        var row = ce("label", "prep-row" + (sp.prepared ? " on" : ""));
        var cb = document.createElement("input"); cb.type = "checkbox"; cb.className = "chk";
        cb.checked = !!sp.prepared;
        // Too high a level for the class yet. At today's limit a tick asks.
        var ask = prepareNeedsDm(c, sp), why = ask ? "" : prepareProblem(c, sp);
        cb.disabled = !!why;
        if(why){ row.classList.add("disabled"); row.title = why; }
        cb.addEventListener("change", function(){
          var done = function(){ save(); renderAll(); refresh(); };
          if(ask){ cb.checked = false; askToPrepare(c, sp, done); return; }
          sp.prepared = cb.checked; done();
        });
        var text = ce("span", "prep-name"); text.textContent = sp.name || "Unnamed spell";
        var lvl = ce("span", "prep-level"); lvl.textContent = spellLevelLabel(sp.level||0);
        row.appendChild(cb); row.appendChild(text); row.appendChild(lvl);
        if(prepareLevelProblem(c, sp)){
          var later = ce("span", "prep-later");
          later.textContent = "Not yet";
          row.appendChild(later);
        }
        list.appendChild(row);
      });
      body.appendChild(list);
    });

    addSwapAndDone();
    function cantripFormulasBlock(){
      var box = ce("div", "prep-formulas" + (classes.length ? "" : " alone"));
      var cf = cantripFormulas(c), cls = cf.className.toLowerCase();
      if(classes.length){ // (alone, it's the window's title)
        var head = ce("div", "prep-head"), name = ce("b");
        name.textContent = swapTitle;
        head.appendChild(name);
        box.appendChild(head);
      }
      var note = ce("p", "prep-note");
      if(formulaDone){
        note.textContent = formulaDone + " Your next chance is after your next long rest.";
        box.appendChild(note);
        return box;
      }
      note.textContent = (swap2024 ? "After a long rest" : "Tasha's optional features: after a long rest") + " you may replace one " + cls + " cantrip you know with another from the " + cls + " spell list. Most players keep theirs.";
      box.appendChild(note);
      var outField = ce("div", "field rt-field fp-field");
      outField.appendChild(themedPicker({
        key: "prep:formula-out", ariaLabel: "Cantrip to replace", placeholder: "Keep them all", search: false,
        groups: {"": [{value: "", label: "Keep them all", muted: true}].concat(cf.known.map(function(n){ return {value: n, label: "Replace " + n}; }))},
        value: formulaOut,
        onPick: function(v){ formulaOut = v; refresh(); }
      }));
      box.appendChild(outField);
      if(formulaOut){
        var inField = ce("div", "field rt-field fp-field");
        inField.appendChild(themedPicker({
          key: "prep:formula-in", ariaLabel: "Replacement for " + formulaOut, placeholder: "Pick " + (cls==="artificer" ? "an " : "a ") + cls + " cantrip…", search: cf.options.length > 12,
          groups: {"": cf.options.map(function(n){ return {value: n, label: n}; })}, value: "",
          onPick: function(v){
            if(!swapCantripFormula(c, formulaOut, v)) return;
            formulaDone = "You replaced " + formulaOut + " with " + v + ".";
            formulaOut = "";
            save(); renderAll(); refresh();
          }
        }));
        box.appendChild(inField);
      }
      return box;
    }

    function addSwapAndDone(){
      if(formulas) body.appendChild(cantripFormulasBlock());
      var actions = ce("div", "prep-actions");
      var done = ce("button", "btn small primary");
      done.type = "button"; done.textContent = "Done";
      done.addEventListener("click", close);
      actions.appendChild(done);
      body.appendChild(actions);
    }
  });
}

/* ---- Known spells list ----
   Cantrips and spells in one list, grouped by what the player wants to do
   (Attack, Heal...) or, for a player who thinks in slots, by level. The
   choice is the character's (c.spellView, "level" or nothing for purpose)
   and the rows look the same either way. Chips (★ favourites, All, one
   per group) narrow the list, and a preparing class's unprepared spells
   fold away under "Not prepared today". Those two are kept per character
   for this session only. */
var listFilter = {};
var showUnprepared = {};
// Fewer spells than this fit at a glance: no switch, no chips.
var TOOLS_FROM = 5;

function isUnprepared(c, entry){
  return !entry.granted && spellNeedsPreparing(c, entry.sp) && !entry.sp.prepared;
}
function byLevel(c){ return c.spellView==="level"; }
function groupOf(c, entry){ return byLevel(c) ? entry.level : entry.purpose; }
function sortEntries(c, entries){
  var order = SPELL_PURPOSES.map(function(p){ return p.id; });
  entries.sort(function(a, b){
    return (byLevel(c) ? a.level - b.level : order.indexOf(a.purpose) - order.indexOf(b.purpose))
      || (b.fav - a.fav) || a.level - b.level || a.name.localeCompare(b.name);
  });
}

/* "Group by: Purpose | Level". */
function renderViewSwitch(c){
  var row = ce("div", "spell-view");
  row.setAttribute("role", "group");
  row.setAttribute("aria-label", "Group spells by");
  var label = ce("span", "spell-view-label");
  label.textContent = "Group by";
  row.appendChild(label);
  var seg = ce("div", "spell-view-seg");
  [["Purpose", false], ["Level", true]].forEach(function(o){
    var on = byLevel(c)===o[1];
    var b = ce("button", "spell-view-btn" + (on ? " active" : ""));
    b.type = "button";
    b.textContent = o[0];
    b.setAttribute("aria-pressed", on ? "true" : "false");
    b.addEventListener("click", function(){
      if(on) return;
      if(o[1]) c.spellView = "level"; else delete c.spellView;
      if(listFilter[c.id]!=="fav") delete listFilter[c.id];
      save(); renderAll();
    });
    seg.appendChild(b);
  });
  row.appendChild(seg);
  return row;
}

function renderSpellChips(c, entries, groups, filter, favCount){
  var row = ce("div", "spell-level-chips");
  row.setAttribute("role", "group");
  row.setAttribute("aria-label", byLevel(c) ? "Show spells of one level" : "Show spells for one purpose");
  function chip(label, value, count){
    var b = ce("button", "ff-pill" + (value===filter ? " active" : ""));
    b.type = "button";
    b.setAttribute("aria-pressed", value===filter ? "true" : "false");
    b.textContent = label + " ";
    var n = ce("span", "spell-chip-count");
    n.textContent = count;
    b.appendChild(n);
    b.addEventListener("click", function(){ listFilter[c.id] = value; renderAll(); });
    row.appendChild(b);
  }
  if(favCount){
    chip("★", "fav", favCount);
    var favChip = row.lastChild;
    favChip.classList.add("spell-fav-chip");
    favChip.title = "Favourites";
    favChip.setAttribute("aria-label", "Favourites, " + favCount);
  }
  chip("All", null, entries.length);
  groups.forEach(function(g){
    chip(!byLevel(c) ? purposeDef(g).label : g ? ordinal(g) : "Cantrips", g,
      entries.filter(function(e){ return groupOf(c, e)===g; }).length);
  });
  // A phone can't fit every chip: the row scrolls sideways, fading at the
  // edge while more lie beyond it, with the picked chip brought into view.
  function edge(){ row.classList.toggle("fade-end", row.scrollLeft + row.clientWidth < row.scrollWidth - 2); }
  row.addEventListener("scroll", edge);
  requestAnimationFrame(function(){
    var on = row.querySelector(".active");
    if(on && on.offsetLeft + on.offsetWidth > row.clientWidth) row.scrollLeft = on.offsetLeft - 12;
    edge();
  });
  return row;
}

/* A group's heading: the purpose with its icon, or the level with the
   slots left for it (not when `plain`: the fold has the same headings
   again). */
function groupHeading(c, group, plain){
  var label = ce("div", "spell-level-label");
  if(byLevel(c)){
    label.textContent = group ? spellLevelLabel(group) : "Cantrips";
    var leftTxt = plain ? "" : slotsLeftText(c, group);
    if(leftTxt){
      var leftEl = ce("span", "spell-level-slots");
      leftEl.textContent = leftTxt;
      label.appendChild(leftEl);
    }
    return label;
  }
  label.classList.add("spell-purpose-label");
  label.setAttribute("data-purpose", group);
  label.innerHTML = "<span class='spell-purpose-icon'>" + makePurposeSvg(group) + "</span><b></b>";
  label.querySelector("b").textContent = purposeDef(group).label;
  return label;
}
function appendSpellGroups(c, parent, entries, card, plain){
  var current = null, list = null;
  entries.forEach(function(entry){
    var group = groupOf(c, entry);
    if(group !== current){
      current = group;
      parent.appendChild(groupHeading(c, group, plain));
      list = ce("div", "ff-items-list inv-items-list spell-rows");
      parent.appendChild(list);
    }
    list.appendChild(card(entry));
  });
}

/* ---- Spells panel ---- */
export function renderSpellsPanel(c){
  var panel = document.createElement("div");
  // Wild Shape: no spells in beast form until Beast Spells.
  var shapeNote = wildShapeSpellNote(c);
  if(shapeNote){
    var shapeLine = ce("div", "fx-note warn spell-shape-note");
    shapeLine.textContent = shapeNote;
    panel.appendChild(shapeLine);
  }
  // Non-casters reach this tab only through a granted spell (a Shadow
  // monk's Minor Illusion), so skip the spellcasting and slot cards. What
  // they concentrate on has a card to itself.
  var held = concentrationRow(c);
  if(characterIsCaster(c)){
    panel.appendChild(renderSpellcastingCard(c));
    panel.appendChild(renderSlotsCard(c, held));
  } else if(held){
    var heldCard = ce("div", "card");
    heldCard.appendChild(held);
    panel.appendChild(heldCard);
  }
  var choices = renderSpellChoicesCard(c);
  if(choices) panel.appendChild(choices);
  var all = featureSpells(c);
  var granted = all.filter(function(fs){ return fs.kind!=="expanded"; });
  var expanded = patronSpells(c);
  if(expanded.length) panel.appendChild(renderPatronSpellsCard(c, expanded));

  // The smite spells ready to cast have their own card, with their
  // Prepared switch and details, so they aren't listed again below.
  var smiteNames = characterSmiteSpells(c).map(function(d){ return d.name; });
  var smites = renderSmitesCard(c, {
    controls: function(def){
      var sp = (c.spells||[]).find(function(x){ return x.name===def.name; });
      return sp && !featureSpellFor(granted, sp) && spellNeedsPreparing(c, sp) ? preparedSwitch(c, sp) : null;
    },
    details: function(def){ openSpellNamed(c, def.name); }
  });
  if(smites) panel.appendChild(smites);

  var spells = c.spells || [];
  // Granted spells not on the sheet join the list as read-only rows.
  var extra = granted.filter(function(fs){ return !knowsSpell(c, fs); });
  var entries = spells.map(function(sp){ return {sp:sp, level:sp.level||0, name:sp.name||""}; })
    .concat(extra.map(function(fs){ return {fs:fs, level:fs.level, name:fs.name}; }));
  entries.forEach(function(e){
    e.fav = isFav(c, e.name);
    e.purpose = spellPurpose(e.name, e.sp);
    // A feature's spell can be cast whatever the Prepared switch says.
    e.granted = !e.sp || !!featureSpellFor(granted, e.sp);
  });
  entries = entries.filter(function(e){ return smiteNames.indexOf(e.name) < 0 || (e.sp && isUnprepared(c, e)); });
  sortEntries(c, entries);
  panel.appendChild(renderSpellList(c, entries, granted, expanded, smiteNames));
  return panel;
}

/* The one card with every spell and cantrip. */
function renderSpellList(c, entries, granted, expanded, smiteNames){
  var prepares = (c.classes||[]).some(function(cl){ return classPrepares(c, cl.name); });
  var box = makeCard(prepares ? "Known / prepared spells" : "Known spells");
  if(preparingClasses(c).length){
    var prepBtn = ce("button", "btn small ghost");
    prepBtn.type = "button"; prepBtn.textContent = "Prepare today";
    prepBtn.title = "Choose today's prepared spells";
    prepBtn.addEventListener("click", function(){ openPrepareSheet(c); });
    var tools = ce("div", "slot-tools");
    tools.appendChild(prepBtn);
    box.querySelector("h3").appendChild(tools);
  }
  var counts = renderSpellCounts(c);
  if(counts) box.appendChild(counts);

  function row(entry){
    return entry.fs ? renderFeatureSpellCard(c, entry.fs, false, !byLevel(c))
      : renderSpellCard(c, entry.sp, featureSpellFor(expanded, entry.sp), featureSpellFor(granted, entry.sp), !byLevel(c));
  }
  function note(text){
    var p = ce("p", "spell-list-empty");
    p.textContent = text;
    box.appendChild(p);
  }
  if(!entries.length) note(smiteNames.length ? "Only your smites so far: they're on the Smites card." : "No spells yet.");
  else {
    var groups = [];
    entries.forEach(function(e){ var g = groupOf(c, e); if(groups.indexOf(g) < 0) groups.push(g); });
    var favCount = entries.filter(function(e){ return e.fav; }).length;
    var showTools = entries.length >= TOOLS_FROM || favCount > 0;
    var filter = showTools ? listFilter[c.id] : null;
    if(filter==="fav" ? !favCount : groups.indexOf(filter) < 0) filter = null;
    if(showTools){
      box.appendChild(renderViewSwitch(c));
      if(groups.length > 1 || favCount) box.appendChild(renderSpellChips(c, entries, groups, filter, favCount));
    }
    var shown = filter==null ? entries
      : entries.filter(function(e){ return filter==="fav" ? e.fav : groupOf(c, e)===filter; });
    // A spell of a preparing class that isn't prepared today folds away
    // at the end: the list is what can be cast now.
    var ready = shown.filter(function(e){ return !isUnprepared(c, e); });
    var later = shown.filter(function(e){ return isUnprepared(c, e); });
    if(later.length && (!ready.length || (filter==null && !ready.some(function(e){ return e.level > 0; })))){
      note(filter==null ? "No spells prepared today."
        : filter==="fav" ? "None of your favourites are prepared today."
        : byLevel(c) ? "None of your " + spellLevelLabel(filter).toLowerCase() + " spells are prepared today."
        : "None of your " + purposeDef(filter).label + " spells are prepared today.");
    }
    appendSpellGroups(c, box, ready, row);
    if(later.length){
      var open = !!showUnprepared[c.id];
      var fold = ce("button", "spell-fold" + (open ? " open" : ""));
      fold.type = "button";
      fold.setAttribute("aria-expanded", open ? "true" : "false");
      fold.innerHTML = "<span class='spell-fold-chev' aria-hidden='true'>›</span>";
      fold.appendChild(document.createTextNode("Not prepared today (" + later.length + ")"));
      fold.addEventListener("click", function(){ showUnprepared[c.id] = !open; renderAll(); });
      box.appendChild(fold);
      if(open){
        var inner = ce("div", "spell-fold-body");
        appendSpellGroups(c, inner, later, row, true);
        box.appendChild(inner);
      }
    }
  }
  var addSpellBtn = document.createElement("button");
  addSpellBtn.className = "btn small primary"; addSpellBtn.style.marginTop = "12px";
  addSpellBtn.textContent = "+ Add Spell";
  addSpellBtn.addEventListener("click", function(){ openSpellPicker(c); });
  box.appendChild(addSpellBtn);
  return box;
}
