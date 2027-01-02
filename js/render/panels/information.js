import { syncInfusions } from "../../core/artificer.js";
import { syncPlans } from "../../core/replicate.js";
import { applySpellSlots } from "../../levelup/apply.js";
import { save } from "../../core/state.js";
import { makeCard, renderAll } from "../sheet.js";
import { openInfoModal } from "../../ui/info-modal.js";
import { RACE_TRAIT_FALLBACK } from "../../data/races.js";
import { BACKGROUND_INFO, BACKGROUND_INFO_FALLBACK, backgroundFeatures } from "../../data/backgrounds.js";
import { ALIGNMENT_INFO, ALIGNMENT_INFO_FALLBACK } from "../../data/alignments.js";
import { classFeatureList, classVariants, variantFor, syncTashaAdditions, escapeHtml, raceTraitFeatures, classHasEdition, editionEntry, setClassEdition, classLevelOf, artificerFirearms } from "../../core/helpers.js";
import { backgroundFeatGrant, backgroundFeatLabel, campaignFeatMissing, originFeatMissing } from "../../core/feat-picks.js";
import { dlcShelf, campaignBookCard, GUN_MISFIRE_CARD, GUN_MISFIRE_OUTCOME, ARTIFICER_FIREARMS_CARD, ARTIFICER_FIREARMS_OUTCOME, classEditionCard, classEditionOutcome, RULES_2024_CARD, rules2024Lock, ALL_SPELLS_CARD, ALL_SPELLS_OUTCOME } from "../../ui/dlc-shelf.js";
import { hasGunslingerClass } from "../../data/weapons.js";
import { syncClassPicks } from "../../core/class-picks.js";
import { LANGUAGES, LANGUAGE_GROUP_LABELS } from "../../data/languages.js";
import { playAdd, playDelete } from "../../ui/sound.js";
import { themedPicker } from "../../ui/themed-picker.js";
import { renderPersonalityCard } from "./personality.js";
import { askToUseAllSpells } from "./spells.js";
import { hasPreparingClass, usesAllSpells, setUseAllSpells } from "../../core/spells-known.js";
import { CAMPAIGN_FEATS } from "../../data/feats.js";
import { RACE_DATA } from "../../data/race-data.js";
import { usesRules2024 } from "../../core/feats-2024.js";
import { characterProficiencies } from "../../core/sheet-numbers.js";
import { APPEARANCE_FIELDS } from "../../core/character.js";
import { makeChevronDownSvg } from "../../ui/svg-icons.js";

/* ---- Information panel ----
   A calm "About the character" summary. Proficiencies & Languages are
   short enough to show outright; everything else (lore blurbs, trait
   lists, feature text) is one tap away in a modal instead of being
   dumped on screen, so the tab stays scannable for a new player. */

// Which character's Languages card has its add row open (null = closed).
var langAddOpenFor = null;
var langAddSeq = 0;   // a fresh picker key each time the add row opens

function splitIntoTraits(text){
  return (text||"").split(/\.\s+/)
    .map(function(s){ return s.replace(/\.\s*$/,"").trim(); })
    .filter(Boolean);
}

function bulletList(items){
  var ul = document.createElement("ul");
  ul.className = "info-list";
  items.forEach(function(item){
    var li = document.createElement("li");
    if(typeof item === "string"){
      li.textContent = item;
    } else {
      var strong = document.createElement("strong");
      strong.textContent = item.name;
      li.appendChild(strong);
      if(item.text){
        li.appendChild(document.createTextNode(": " + item.text));
      }
    }
    ul.appendChild(li);
  });
  return ul;
}

function blurb(text){
  var p = document.createElement("p");
  p.className = "info-blurb";
  p.textContent = text;
  return p;
}

function chipRow(label, values){
  var row = document.createElement("div");
  row.className = "info-chip-row";
  var l = document.createElement("span");
  l.className = "info-label";
  l.textContent = label;
  row.appendChild(l);
  if(!values.length){
    var none = document.createElement("span");
    none.className = "info-chip-none";
    none.textContent = "None";
    row.appendChild(none);
  } else {
    var wrap = document.createElement("div");
    wrap.className = "info-chips";
    values.forEach(function(v){
      var chip = document.createElement("span");
      chip.className = "info-chip";
      chip.textContent = v;
      wrap.appendChild(chip);
    });
    row.appendChild(wrap);
  }
  return row;
}

function emptyNote(text){
  var p = document.createElement("p");
  p.className = "info-empty-note";
  p.textContent = text;
  return p;
}

/* A tappable summary row: label + value on the left, a chevron on the
   right. Opens a modal with the full detail on click. */
function linkRow(label, value, modalTitle, buildContent){
  var row = document.createElement("button");
  row.type = "button";
  row.className = "info-link-row";

  var left = document.createElement("span");
  left.className = "info-link-left";
  var l = document.createElement("span");
  l.className = "info-label";
  l.textContent = label;
  var v = document.createElement("span");
  v.className = "info-link-value";
  v.textContent = value || "Not set";
  left.appendChild(l);
  left.appendChild(v);
  row.appendChild(left);

  var chevron = document.createElement("span");
  chevron.className = "info-link-chevron";
  chevron.textContent = "›";
  row.appendChild(chevron);

  row.addEventListener("click", function(){
    openInfoModal(modalTitle, buildContent);
  });
  return row;
}

export function renderInformationPanel(c){
  var panel = document.createElement("div");
  panel.appendChild(renderAboutCard(c));
  // Personality traits, ideal, bond, flaw and the background's story tables.
  panel.appendChild(renderPersonalityCard(c));
  panel.appendChild(renderProficienciesCard(c));
  panel.appendChild(renderLanguagesCard(c));
  panel.appendChild(optionalRulesCard(c));

  return panel;
}

/* About: compact, tappable rows that open modals with the details. */
function renderAboutCard(c){
  var bg = BACKGROUND_INFO[c.background];
  var aboutCard = makeCard("About");

  aboutCard.appendChild(linkRow("Background", c.background, "Background · " + (c.background || ""), function(body){
    body.appendChild(blurb(bg ? bg.blurb : BACKGROUND_INFO_FALLBACK));
    if(bg && bg.skills && bg.skills.length){
      body.appendChild(chipRow("Skill Proficiencies", bg.skills));
    }
    backgroundFeatures(bg).forEach(function(f){
      var feat = document.createElement("p");
      feat.className = "info-blurb";
      var b = document.createElement("b");
      b.textContent = f.name + ": ";
      feat.appendChild(b);
      feat.appendChild(document.createTextNode(f.text || ""));
      body.appendChild(feat);
    });
  }));

  aboutCard.appendChild(linkRow("Alignment", c.alignment, "Alignment · " + (c.alignment || ""), function(body){
    body.appendChild(blurb(ALIGNMENT_INFO[c.alignment] || ALIGNMENT_INFO_FALLBACK));
  }));

  aboutCard.appendChild(linkRow("Racial Traits", c.race, "Racial Traits · " + (c.race || ""), function(body){
    // Each trait with its text; a race with no trait data, its summary.
    var cards = raceTraitFeatures(c), whole = !cards.length || cards[0].id === "race_" + c.race;
    body.appendChild(bulletList(whole ? splitIntoTraits(cards.length ? cards[0].text : RACE_TRAIT_FALLBACK)
      : cards.map(function(f){ return {name: f.name, text: f.text.replace(/\s*\n+\s*(•\s*)?/g, " ")}; })));
  }));

  var classSummary = (c.classes||[]).map(function(cl){ return cl.name + " " + (cl.level||1); }).join(" / ");
  aboutCard.appendChild(linkRow("Class Features", classSummary, "Class Features", function(body){
    (c.classes||[]).forEach(function(cl, idx){
      if(idx>0){
        var hr = document.createElement("hr");
        hr.className = "info-modal-divider";
        body.appendChild(hr);
      }
      var head = document.createElement("h5");
      head.className = "info-modal-subhead";
      head.textContent = cl.name + (cl.subclass ? " (" + cl.subclass + ")" : "") + " · Level " + (cl.level||1);
      body.appendChild(head);
      var feats = classFeatureList(cl);
      if(feats.length){
        body.appendChild(bulletList(feats));
      } else {
        body.appendChild(emptyNote("No feature data yet for " + cl.name + ". Check your sourcebook for its class features."));
      }
    });
  }));
  aboutCard.appendChild(appearanceFold(c));
  return aboutCard;
}

/* Age, height, weight, eyes, skin and hair, for the printed sheet's
   page 2. Most players skip them, so they fold away under one row that
   says what's filled in, and open in place (the card around them
   doesn't move). Closed on each visit; typing saves at once. */
var appearanceOpen = {};   // character id -> open this visit (not saved)
function appearanceSummary(c){
  var a = c.appearance || {};
  var filled = APPEARANCE_FIELDS.filter(function(f){ return (a[f[0]] || "").trim(); });
  return filled.length ? filled.map(function(f){ return f[1] + " " + a[f[0]].trim(); }).join(" · ") : "Optional: age, height, eyes and more";
}
function appearanceFold(c){
  var open = !!appearanceOpen[c.id];
  var wrap = document.createElement("div");
  wrap.className = "info-fold" + (open ? " open" : "");
  var row = document.createElement("button");
  row.type = "button";
  row.className = "info-link-row info-fold-row";
  row.setAttribute("aria-expanded", open ? "true" : "false");
  row.setAttribute("aria-controls", "appearance-fold-" + c.id);
  var left = document.createElement("span");
  left.className = "info-link-left";
  var l = document.createElement("span");
  l.className = "info-label";
  l.textContent = "Appearance details";
  var v = document.createElement("span");
  v.className = "info-link-value info-fold-summary";
  v.textContent = appearanceSummary(c);
  left.appendChild(l);
  left.appendChild(v);
  row.appendChild(left);
  var chevron = document.createElement("span");
  chevron.className = "info-fold-chevron";
  chevron.innerHTML = makeChevronDownSvg();
  row.appendChild(chevron);
  row.addEventListener("click", function(){
    var now = wrap.classList.toggle("open");
    appearanceOpen[c.id] = now;
    row.setAttribute("aria-expanded", now ? "true" : "false");
  });
  wrap.appendChild(row);

  var panel = document.createElement("div");
  panel.className = "info-fold-panel";
  panel.id = "appearance-fold-" + c.id;
  var inner = document.createElement("div");
  inner.className = "info-fold-inner";
  var grid = document.createElement("div");
  grid.className = "info-appearance-grid";
  APPEARANCE_FIELDS.forEach(function(f){
    var field = document.createElement("label");
    field.className = "field info-appearance-field";
    var lab = document.createElement("span");
    lab.textContent = f[1];
    var input = document.createElement("input");
    input.type = "text";
    input.maxLength = 30;
    input.value = (c.appearance && c.appearance[f[0]]) || "";
    input.setAttribute("aria-label", f[1]);
    input.addEventListener("input", function(){
      if(!c.appearance || typeof c.appearance !== "object") c.appearance = {};
      var val = input.value.trim();
      if(val) c.appearance[f[0]] = input.value; else delete c.appearance[f[0]];
      v.textContent = appearanceSummary(c);
      save();
    });
    field.appendChild(lab);
    field.appendChild(input);
    grid.appendChild(field);
  });
  inner.appendChild(grid);
  panel.appendChild(inner);
  wrap.appendChild(panel);
  return wrap;
}

/* Proficiencies, gathered across every class and source. The lists come
   from js/core/sheet-numbers.js (the printed sheet uses the same): every
   source, tools with expertise marked. */
function renderProficienciesCard(c){
  var profCard = makeCard("Proficiencies");
  var p = characterProficiencies(c);
  profCard.appendChild(chipRow("Armor", p.armor));
  profCard.appendChild(chipRow("Weapons", p.weapons));
  profCard.appendChild(chipRow("Tools", p.tools));
  profCard.appendChild(chipRow("Saving Throws", p.saves));
  return profCard;
}

/* Languages: every character starts with Common; add more as needed. */
function renderLanguagesCard(c){
  var langCard = makeCard("Languages");
  if(!c.languages || !c.languages.length) c.languages = ["Common"];

  var chipsWrap = document.createElement("div");
  chipsWrap.className = "info-chips info-lang-chips";
  c.languages.forEach(function(lang, idx){
    var chip = document.createElement("span");
    chip.className = "info-chip info-lang-chip";
    var label = document.createElement("span");
    label.textContent = lang;
    chip.appendChild(label);
    var rm = document.createElement("button");
    rm.type = "button";
    rm.className = "info-lang-chip-remove";
    rm.textContent = "×";
    rm.title = "Remove " + lang;
    rm.addEventListener("click", function(){
      c.languages.splice(idx, 1);
      save();
      renderAll();
      playDelete();
    });
    chip.appendChild(rm);
    chipsWrap.appendChild(chip);
  });
  // Adding a language hides behind a "+ Add language" chip (like the XP
  // row's Custom button), so the card is just the list until you need it.
  var addOpen = langAddOpenFor===c.id;
  if(!addOpen){
    var openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.className = "info-chip info-lang-add-chip";
    openBtn.textContent = "+ Add language";
    openBtn.addEventListener("click", function(){
      langAddOpenFor = c.id;
      langAddSeq++;
      renderAll();
      var field = document.querySelector(".info-lang-picker .tp-trigger");
      if(field) field.focus();
    });
    chipsWrap.appendChild(openBtn);
  }
  langCard.appendChild(chipsWrap);

  if(addOpen){
    var knownLower = c.languages.map(function(l){ return l.toLowerCase(); });

    var addRow = document.createElement("div");
    addRow.className = "info-lang-add-row";

    var groups = {};
    Object.keys(LANGUAGES).forEach(function(groupLabel){
      var remaining = LANGUAGES[groupLabel].filter(function(l){ return knownLower.indexOf(l.toLowerCase())===-1; });
      if(remaining.length) groups[LANGUAGE_GROUP_LABELS[groupLabel] || groupLabel] = remaining;
    });
    // "Custom / homebrew…" opens a text box for any other language. The
    // key is new each time the row opens, so it starts on the list again.
    var langPick = "";
    var picker = themedPicker({
      groups:groups, value:"", placeholder:"Select a language…", ariaLabel:"Language to add",
      homebrew:{noun:"language"}, key:"info-lang-"+langAddSeq,
      onPick:function(v){ langPick = v; }
    });
    picker.classList.add("info-lang-picker");

    var addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "btn small primary";
    addBtn.textContent = "Add";
    var closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "btn small ghost";
    closeBtn.textContent = "✕";
    closeBtn.title = "Close";
    closeBtn.setAttribute("aria-label", "Close add language");
    function closeAdd(){ langAddOpenFor = null; renderAll(); }
    function addLanguage(){
      var val = (langPick || "").trim();
      if(!val) return;
      var exists = c.languages.some(function(l){ return l.toLowerCase()===val.toLowerCase(); });
      langAddOpenFor = null;
      if(!exists){
        c.languages.push(val);
        save();
        playAdd();
      }
      renderAll();
    }
    addBtn.addEventListener("click", addLanguage);
    closeBtn.addEventListener("click", closeAdd);
    // Enter in the custom box adds; Escape closes the row, unless it is
    // closing the open list (capture: runs before the picker's own keys).
    picker.addEventListener("keydown", function(e){
      var inCustom = e.target.classList.contains("tp-custom-input");
      if(inCustom && e.key==="Enter"){ e.preventDefault(); addLanguage(); }
      else if(e.key==="Escape" && !picker.classList.contains("open")) closeAdd();
    }, true);

    addRow.appendChild(picker);
    addRow.appendChild(addBtn);
    addRow.appendChild(closeBtn);
    langCard.appendChild(addRow);
  }
  return langCard;
}

/* Optional rules the table may use, kept behind a "DLC" tile that slides
   open onto a card per book (see js/ui/dlc-shelf.js). Tasha's optional
   class features are off unless the player turns them on (their DM
   decides): they unlock the options Tasha's adds to class features
   (marked `optional` in the data), its additional spells, the
   Versatility swaps at Ability Score Improvement levels and the features
   that can replace a class's own (a ranger's Favored Foe). The campaign
   books give every character a feat (see CAMPAIGN_FEATS): none unless
   one is in use; the Features tab then offers a level 1 feat the
   character is owed, and the level-up asks for Dragonlance's at level 4.
   Tapping a card redraws the sheet, so whether the shelf is open, and the
   card just tapped, are remembered here for the next draw. */
var rulesOpen = {};   // character id -> the shelf is open
var rulesTapped = ""; // the card tapped just before this redraw
function optionalRulesCard(c){
  var books = Object.keys(CAMPAIGN_FEATS), gunslinger = hasGunslingerClass(c), artificer = classLevelOf(c, "Artificer") > 0, edClasses = (c.classes||[]).map(function(cl){ return cl.name; }).filter(function(n){ return classHasEdition(n, "2024"); });
  var onEdition = function(n){ return !!editionEntry(c, n, "2024"); };
  var prepares = hasPreparingClass(c);
  // Swaps the class levels have reached, and the additions the switch gives.
  var variants = [], additions = [];
  (c.classes||[]).forEach(function(cl){
    classVariants(cl.name, cl).forEach(function(v){
      v = variantFor(cl, v);
      if(!v || (Number(cl.level)||1) < (v.level||1)) return;
      (v.adds ? additions : variants).push(v);
    });
  });
  var card = document.createElement("div");
  card.className = "card opt-rules-card";
  var tapped = rulesTapped;
  rulesTapped = "";
  card.appendChild(dlcShelf({
    id: "opt-rules-panel", title: "Optional rules", wide: true, open: !!rulesOpen[c.id], fresh: tapped,
    onToggle: function(open){ rulesOpen[c.id] = open; },
    lead: "Extra rules, most of them from other books. Your DM decides whether your table uses them: tap one to turn it on, and tap it again to turn it off.",
    sub: function(){
      var on = (c.tashaOptional ? ["Tasha's optional class features"] : []).concat(usesRules2024(c) ? ["the 2024 character rules"] : []).concat(CAMPAIGN_FEATS[c.campaign] ? [c.campaign] : [])
        .concat(gunslinger && c.gunMisfire ? ["firearm misfires"] : []).concat(artificer && c.artificerFirearms ? ["artificer firearms"] : []).concat(prepares && usesAllSpells(c) ? ["all your spells without preparing"] : []).concat(edClasses.filter(onEdition).map(function(n){ return "the 2024 " + n.toLowerCase(); }));
      return on.length ? "Using " + on.join(" and ") : "Tasha's Cauldron, the 2024 character rules" + (edClasses.length ? ", the campaign books and the 2024 " + edClasses.join(" and ").toLowerCase() : " and the campaign books") + " are in here. None are in use.";
    },
    cards: [{key: "tasha", series: "Tasha's Cauldron of Everything", title: "Optional class features", switchLabel: "Use Tasha's optional class features",
      perks: ["More class options", "Additional spells", "More swaps"],
      text: "The extra options Tasha's Cauldron adds to class features (fighting styles, Metamagic, maneuvers, eldritch invocations, Pact of the Talisman), the spells it adds to each class's spell list, and swapping a fighting style, Metamagic option or maneuver at Ability Score Improvement levels."}, RULES_2024_CARD]
      .concat(gunslinger ? [GUN_MISFIRE_CARD] : [])
      .concat(artificer ? [ARTIFICER_FIREARMS_CARD] : [])
      .concat(prepares ? [ALL_SPELLS_CARD] : [])
      .concat(edClasses.map(classEditionCard))
      .concat(books.map(function(k){
        var def = campaignBookCard(k);
        def.text = "A background with no feat of its own gets Skilled or Tough." + (CAMPAIGN_FEATS[k].level4 ? " You pick another feat from the book's list at level 4." : "");
        return def;
      })),
    isOn: function(k){ return k==="tasha" ? !!c.tashaOptional : k==="rules2024" ? !!c.rules2024 : k==="gunMisfire" ? !!c.gunMisfire : k==="artificerFirearms" ? !!c.artificerFirearms : k==="allSpells" ? usesAllSpells(c) : /^class2024:/.test(k) ? onEdition(k.slice(10)) : c.campaign===k; },
    // (A 2024 species or background holds the 2024 rules on.)
    locked: function(k){ return k==="rules2024" ? rules2024Lock((RACE_DATA[c.race] || {}).edition, (BACKGROUND_INFO[c.background] || {}).edition) : ""; },
    onTap: function(k){
      function done(){
        rulesOpen[c.id] = true;
        rulesTapped = k;
        save(); renderAll();
      }
      // (Past the rules' limit, so it asks whether the DM approves.)
      if(k==="allSpells" && !usesAllSpells(c)){ askToUseAllSpells(c, done); return; }
      // Steady Aim and Primal Knowledge come and go with it (and the skill picked for that).
      if(k==="tasha"){ c.tashaOptional = !c.tashaOptional; if(syncTashaAdditions(c)) syncClassPicks(c); }
      // A 2024 class: the subclass follows, and Tasha's extras for the class.
      else if(/^class2024:/.test(k)){ setClassEdition(c, k.slice(10), !onEdition(k.slice(10))); syncTashaAdditions(c); syncClassPicks(c); applySpellSlots(c); syncInfusions(c); syncPlans(c); }
      else if(k==="rules2024"){ if(c.rules2024) delete c.rules2024; else c.rules2024 = true; }
      else if(k==="gunMisfire"){ c.gunMisfire = !c.gunMisfire; if(!c.gunMisfire) (c.inventory||[]).forEach(function(i){ delete i.misfired; }); }
      else if(k==="artificerFirearms"){ if(c.artificerFirearms) delete c.artificerFirearms; else c.artificerFirearms = true; }
      else if(k==="allSpells") setUseAllSpells(c, false);
      else if(c.campaign===k) delete c.campaign;
      else c.campaign = k;
      done();
    },
    outcome: function(){
      var lines = [];
      if(c.tashaOptional){
        lines.push("<b>Tasha's:</b> its options now show in your pickers and level-ups." +
          (variants.length ? " On the Features tab you can take " + escapeHtml(variants.map(function(v){ return v.name + " in place of " + v.replaces; }).join(" and ")) + "." : "") +
          (additions.length ? " You also gain " + escapeHtml(additions.map(function(v){ return v.name; }).join(" and ")) + "." : ""));
      }
      // (A sheet's scores and languages were set when it was made: only the feat follows the switch.)
      if(usesRules2024(c)){
        var originOwed = originFeatMissing(c);
        lines.push("<b>2024 rules:</b> " + (originOwed ? "your Origin feat is waiting on the Features tab."
          : backgroundFeatGrant(c.background) ? "your " + escapeHtml(c.background) + " background already comes with its own feat."
          : "your Origin feat is on the sheet.") + " Ability scores and languages were set when the character was made.");
      }
      if(gunslinger && c.gunMisfire) lines.push(GUN_MISFIRE_OUTCOME);
      if(artificer && c.artificerFirearms) lines.push(ARTIFICER_FIREARMS_OUTCOME);
      if(prepares && usesAllSpells(c)) lines.push(ALL_SPELLS_OUTCOME);
      edClasses.filter(onEdition).forEach(function(n){ lines.push(classEditionOutcome(n)); });
      var camp = CAMPAIGN_FEATS[c.campaign];
      if(camp){
        var own = backgroundFeatGrant(c.background), owed = campaignFeatMissing(c);
        lines.push("<b>" + escapeHtml(c.campaign) + ":</b> " +
          (owed ? "your free feat (" + escapeHtml(owed.choices.join(" or ")) + ") is waiting on the Features tab."
            : own ? "your " + escapeHtml(c.background) + " background already comes with its own feat (" + escapeHtml(backgroundFeatLabel(c.background)) + "), so this adds nothing now."
            : "your level 1 feat is on the sheet.") +
          (camp.level4 ? " The level-up to level 4 asks for another." : ""));
      }
      return lines.join("<br>");
    }
  }).el);
  return card;
}
