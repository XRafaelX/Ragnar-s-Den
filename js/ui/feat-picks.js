import { ABILITIES, SKILLS } from "../data/abilities-skills.js";
import { mod, fmtMod, ce, isProficientWithWeapon, spellHeldBy, profBonus, giveFeatPicks } from "../core/helpers.js";
import { themedPicker } from "./themed-picker.js";
import { openInfoModal } from "./info-modal.js";
import { showActionToast } from "./toast.js";
import { WEAPON_GROUPS, WEAPON_DATA } from "../data/weapons.js";
import { SPELL_DATA } from "../data/spells.js";
import {
  TOOL_GROUPS, featDef, featHasPicks, featNeedsChoice, startingPicks, featPicksProblem,
  expertiseOptions, expertiseReason, applyFeatPicks, featSpellGroups, featOptionChoices,
  featToolChoices, featStyleChoices, featInvocationChoices, featPickDetail
} from "../core/feat-picks.js";
import { optionSetDef } from "../data/class-options.js";
import { allKnownOptions } from "../core/class-options.js";
import { LANGUAGES, LANGUAGE_GROUP_LABELS } from "../data/languages.js";
import { INVOCATIONS, invocationDef } from "../data/invocations.js";
import { styleDef, styleReason } from "../core/fighting-styles.js";
import { warlockEntry, invocationContext, invocationReason } from "../core/invocations.js";
import { renderStylePicks } from "./style-picks.js";
import { spellPickGrid } from "./spell-pick-grid.js";
import { makeCheckSvg } from "./svg-icons.js";

/* ---------------- Feat picks UI ----------------
   The choices block for a feat (see js/core/feat-picks.js), shared by the
   level-up dialog, the creation wizard (Variant Human) and the picks
   modal (a feat added from the Compendium, or one taken before the sheet
   applied picks). It changes `picks` in place and calls onChange() after
   each pick so the caller can re-render and re-check.
   ctx: {abilities, skillProfs, languages, pb} of the character taking
   the feat, plus styleReason(name) and invocationChoices() for Fighting
   Initiate and Eldritch Adept, lockedOption for a background's feat whose
   option the book already chose (shown, not asked for),
   knowsWeapon(name) when it's known (greys out weapons already proficient),
   spellTaken(name) for a spell being learned in the same level-up (greyed
   out) and spellHeld(name) for one the character already has (still
   pickable: the feat adds its free cast, and a line says so). */
var SKILL_NAMES = SKILLS.map(function(s){ return s[0]; });
function aOrAn(word){ return (/^[aeiou]/i.test(word) ? "an " : "a ") + word; }

export function renderFeatPicks(def, picks, ctx, onChange){
  var box = ce("div", "fp-box");
  if(!featHasPicks(def)) return box;
  // (Magic Initiate and the like: numbered steps, spells as cards.)
  if(spellListFeat(def)) return renderSpellListFeat(def, picks, ctx, onChange, box);

  // The rest: each kind of pick the feat has, in this order.
  featPickSections().forEach(function(section){ section(def, picks, ctx, onChange, box); });
  return box;
}

/* The kinds of pick a feat can ask for, in the order they're asked. Each
   adds its labels and pickers to `box` only when the feat has that kind. */
function featPickSections(){
  return [featOptionPicks, featStylePicks, featInvocationPicks, featAbilityPicks, featCastAbilityPicks,
    featSkillPicks, featExpertisePicks, featDamagePicks, featAllSkillsNote, featToolPicks,
    featLanguagePicks, featWeaponPicks, featGrantedSpellNotes, featSpellPicks, featClassOptionPicks];
}
/* The feat's own option (Elemental Adept's element), or the one a background set. */
function featOptionPicks(def, picks, ctx, onChange, box){
  if(def.option && ctx.lockedOption){
    picks.option = ctx.lockedOption;
    box.appendChild(label(def.option.label));
    box.appendChild(textNote(ctx.lockedOption + ", set by your background."));
    if(def.option.details) box.appendChild(textNote(featPickDetail(def, picks)));
  } else if(def.option){
    var optNoun = def.option.label.toLowerCase(), details = def.option.details;
    box.appendChild(label("Choose " + aOrAn(optNoun)));
    var taken = def.repeatable && ctx.optionsTaken ? ctx.optionsTaken(def.name) : [];
    box.appendChild(field(themedPicker({
      key: "feat:" + def.name + ":option", ariaLabel: def.name + " " + optNoun,
      placeholder: "Choose " + aOrAn(optNoun), groups: {"": def.option.options}, value: picks.option || "", search: false, sheet: !!details,
      detailFor: function(v){ return (details && details[v]) || ""; },
      reasonFor: function(v){ return taken.indexOf(v)!==-1 ? "taken" : ""; },
      onPick: function(v){
        picks.option = v;
        // Spells picked for another option (a different college's) no longer fit.
        var groups = featSpellGroups(def, picks, ctx);
        picks.spells = (picks.spells||[]).map(function(name, i){
          var g = groups.filter(function(x){ return i >= x.offset; }).pop();
          return g && g.options.indexOf(name)!==-1 ? name : "";
        });
        onChange();
      }
    })));
    if(picks.option && details) box.appendChild(textNote(featPickDetail(def, picks)));
  }
}
function featStylePicks(def, picks, ctx, onChange, box){
  // Fighting Initiate: a fighter's style, then the style's own picks
  // (Superior Technique's maneuver).
  if(def.stylePick){
    var styleWhy = function(v){
      var why = ctx.styleReason ? ctx.styleReason(v) : ((styleDef(v)||{}).optional && !ctx.tasha ? "Tasha's optional" : "");
      return why==="known" ? "known" : why;
    };
    box.appendChild(label("Choose a fighting style"));
    box.appendChild(field(themedPicker({
      key: "feat:" + def.name + ":style", ariaLabel: def.name + " fighting style", placeholder: "Choose a fighting style",
      groups: {"": featStyleChoices().filter(function(n){ return styleWhy(n)!=="Tasha's optional"; })},
      value: picks.option || "", search: false, sheet: true,
      detailFor: function(v){ return (styleDef(v)||{}).text || ""; },
      reasonFor: function(v){ return styleWhy(v); },
      onPick: function(v){ picks.option = v; picks.options = []; onChange(); }
    })));
    if(picks.option){
      box.appendChild(textNote(picks.option + ": " + ((styleDef(picks.option)||{}).text || "")));
      box.appendChild(renderStylePicks(picks.option, picks, !!ctx.tasha, ctx.optionsKnown ? ctx.optionsKnown("maneuvers") : [], onChange, "feat:" + def.name + ":style"));
    }
  }
}
function featInvocationPicks(def, picks, ctx, onChange, box){
  // Eldritch Adept: one invocation, with what it does.
  if(def.invocationPick){
    box.appendChild(label("Learn an eldritch invocation"));
    box.appendChild(field(themedPicker({
      key: "feat:" + def.name + ":invocation", ariaLabel: def.name + " invocation", placeholder: "Choose an invocation",
      groups: {"": featInvocationChoices(ctx)}, value: picks.option || "", search: true, sheet: true,
      detailFor: function(v){ var inv = invocationDef(v); return inv ? inv.text : ""; },
      onPick: function(v){ picks.option = v; onChange(); }
    })));
    if(picks.option) box.appendChild(textNote(featPickDetail(def, picks)));
  }
}
/* The ability it raises: one fixed, or tiles to choose from. */
function featAbilityPicks(def, picks, ctx, onChange, box){
  if(def.ability && def.ability.length){
    var choose = def.ability.length > 1;
    box.appendChild(label(choose
      ? (def.saveProf ? "Raise one ability by 1 and gain proficiency in its saving throws" : "Raise one ability by 1 (max " + (def.abilityMax || 20) + ")")
      : "Raises " + ABILITIES.find(function(a){ return a[0]===def.ability[0]; })[1] + " by 1 (max " + (def.abilityMax || 20) + ")"));
    var grid = ce("div", "rt-ab-grid fp-ab-grid");
    // Two or three options stay tile-sized; all six use the wizard's grid
    // (three columns on phones).
    if(def.ability.length < 6) grid.style.gridTemplateColumns = "repeat(" + def.ability.length + ", minmax(0, 110px))";
    ABILITIES.filter(function(a){ return def.ability.indexOf(a[0])!==-1; }).forEach(function(a){
      var key = a[0], base = Number(ctx.abilities && ctx.abilities[key])||10;
      var isOn = picks.ability===key, atMax = base>=(def.abilityMax || 20);
      var tile = document.createElement("button");
      tile.type = "button";
      tile.className = "rt-ab" + (isOn ? " on" : "") + (atMax && !isOn ? " off" : "");
      tile.disabled = !choose;
      tile.setAttribute("aria-pressed", isOn ? "true" : "false");
      tile.setAttribute("aria-label", a[1] + " " + base + (atMax ? ", already " + (def.abilityMax || 20) : ", raise to " + (base + 1)));
      tile.innerHTML = "<span class='rt-ab-lbl'>" + a[1].slice(0,3).toUpperCase() + "</span>" +
        "<span class='rt-ab-score'>" + (isOn && !atMax ? "<s>" + base + "</s> " + (base + 1) : base) + "</span>" +
        "<span class='rt-ab-mod'>" + (atMax ? "max" : isOn ? "+1" : fmtMod(mod(base))) + "</span>";
      if(choose) tile.addEventListener("click", function(){ picks.ability = key; onChange(); });
      grid.appendChild(tile);
    });
    box.appendChild(grid);
  }
}
function featCastAbilityPicks(def, picks, ctx, onChange, box){
  // The ability its spells use, when that's a choice of its own
  // (Strixhaven Initiate, Gift of the Metallic Dragon).
  if(Array.isArray(def.castAbility)){
    box.appendChild(label("Choose the ability this feat's spells use"));
    box.appendChild(field(themedPicker({
      key: "feat:" + def.name + ":cast", ariaLabel: def.name + " spellcasting ability", placeholder: "Choose an ability", search: false,
      groups: {"": ABILITIES.filter(function(a){ return def.castAbility.indexOf(a[0])!==-1; }).map(function(a){
        return {value: a[0], label: a[1] + " (" + fmtMod(mod(Number(ctx.abilities && ctx.abilities[a[0]])||10)) + ")"};
      })},
      value: picks.castAbility || "",
      onPick: function(v){ picks.castAbility = v; onChange(); }
    })));
  }
}
/* Skills (or tools) to gain proficiency in. */
function featSkillPicks(def, picks, ctx, onChange, box){
  var n = def.skillsOrTools || def.skills || 0;
  if(n){
    box.appendChild(label(def.orExpertise ? "Gain proficiency in " + def.skillOptions.join(", ").replace(/, ([^,]+)$/, " or $1") + ", or expertise in one you know"
      : def.skillOptions ? "Gain proficiency in " + def.skillOptions.join(" or ")
      : def.skillsOrTools ? "Gain proficiency in " + n + " skills or tools" : "Gain proficiency in " + (n > 1 ? n + " skills" : "a skill")));
    var groups = def.skillOptions ? {"": def.skillOptions} : def.skillsOrTools ? Object.assign({"Skills": SKILL_NAMES}, TOOL_GROUPS) : {"": SKILL_NAMES};
    for(var i = 0; i < n; i++) (function(i){
      box.appendChild(field(themedPicker({
        key: "feat:" + def.name + ":skill:" + i, ariaLabel: def.name + " proficiency " + (i + 1),
        placeholder: def.skillsOrTools ? "Choose a skill or tool" : "Choose a skill",
        groups: groups, value: picks.skills[i] || "", search: def.skillOptions ? false : undefined,
        reasonFor: function(v){
          var e = ctx.skillProfs && ctx.skillProfs[v];
          // (Keen Mind, Observant: a known skill takes expertise instead.)
          if(def.orExpertise) return e && e.expertise ? "expertise" : "";
          if((e && e.prof) || (ctx.hasTool && ctx.hasTool(v))) return "known";
          return v!==picks.skills[i] && picks.skills.indexOf(v)!==-1 ? "picked" : "";
        },
        onPick: function(v){
          picks.skills[i] = v;
          // An expertise pick that leaned on a replaced skill no longer fits.
          picks.expertise = picks.expertise.filter(function(x){ return !expertiseReason(ctx, picks, x, def); });
          onChange();
        }
      })));
    })(i);
  }
}
/* Expertise in a skill already known. */
function featExpertisePicks(def, picks, ctx, onChange, box){
  for(var j = 0; j < (def.expertise || 0); j++) (function(j){
    if(j===0) box.appendChild(label("Expertise: double your proficiency bonus in one skill you're proficient in"));
    box.appendChild(field(themedPicker({
      key: "feat:" + def.name + ":expertise:" + j, ariaLabel: def.name + " expertise",
      placeholder: "Choose a skill", groups: {"": expertiseOptions(ctx, picks, def)}, value: picks.expertise[j] || "",
      reasonFor: function(v){
        if(v!==picks.expertise[j] && picks.expertise.indexOf(v)!==-1) return "picked";
        return expertiseReason(ctx, picks, v, def)==="expert" ? "expertise" : "";
      },
      onPick: function(v){ picks.expertise[j] = v; onChange(); }
    })));
  })(j);
}
function featDamagePicks(def, picks, ctx, onChange, box){
  // Boon of Energy Resistance: two damage types (kept in picks.options).
  if(def.damagePicks){
    if(!picks.options) picks.options = [];
    var dp = def.damagePicks;
    box.appendChild(label("Gain resistance to " + dp.count + " damage types (you can change them after a long rest)"));
    for(var d = 0; d < dp.count; d++) (function(d){
      box.appendChild(field(themedPicker({
        key: "feat:" + def.name + ":damage:" + d, ariaLabel: def.name + " damage type " + (d + 1), placeholder: "Choose a damage type",
        groups: {"": dp.options}, value: picks.options[d] || "", search: false,
        reasonFor: function(v){ return v!==picks.options[d] && picks.options.indexOf(v)!==-1 ? "picked" : ""; },
        onPick: function(v){ picks.options[d] = v; onChange(); }
      })));
    })(d);
  }
}
/* Every skill (Boon of Skill). */
function featAllSkillsNote(def, picks, ctx, onChange, box){
  if(def.allSkills) box.appendChild(textNote("You gain proficiency in every skill."));
}
function featToolPicks(def, picks, ctx, onChange, box){
  // Tools of its own (Prodigy; Artificer Initiate's artisan's tools).
  if(def.toolPicks){
    if(!picks.tools) picks.tools = [];
    var tp = def.toolPicks, toolGroups = {};
    if(tp.group) toolGroups[""] = featToolChoices(def); else toolGroups = TOOL_GROUPS;
    box.appendChild(label("Gain proficiency with " + (tp.count > 1 ? tp.count + " tools" : tp.group ? "one type of " + tp.group.toLowerCase() : "a tool")));
    for(var t = 0; t < tp.count; t++) (function(t){
      box.appendChild(field(themedPicker({
        key: "feat:" + def.name + ":tool:" + t, ariaLabel: def.name + " tool " + (t + 1), placeholder: "Choose a tool",
        groups: toolGroups, value: picks.tools[t] || "",
        reasonFor: function(v){
          if(v!==picks.tools[t] && picks.tools.indexOf(v)!==-1) return "picked";
          return ctx.hasTool && ctx.hasTool(v) ? "known" : "";
        },
        onPick: function(v){ picks.tools[t] = v; onChange(); }
      })));
    })(t);
  }
}
function featLanguagePicks(def, picks, ctx, onChange, box){
  // Languages: the ones it teaches outright, then the ones to pick.
  if(def.languages && def.languages.length) box.appendChild(textNote("Also learned: " + def.languages.join(", ") + "."));
  if(def.languagePicks){
    if(!picks.languages) picks.languages = [];
    var knownLangs = (ctx.languages || []).concat(def.languages || []).map(function(l){ return l.toLowerCase(); });
    var langGroups = {};
    Object.keys(LANGUAGES).forEach(function(g){ langGroups[LANGUAGE_GROUP_LABELS[g] || g] = LANGUAGES[g]; });
    box.appendChild(label("Learn " + (def.languagePicks > 1 ? def.languagePicks + " languages" : "a language")));
    for(var l = 0; l < def.languagePicks; l++) (function(l){
      box.appendChild(field(themedPicker({
        key: "feat:" + def.name + ":lang:" + l, ariaLabel: def.name + " language " + (l + 1), placeholder: "Choose a language",
        groups: langGroups, value: picks.languages[l] || "", search: false,
        reasonFor: function(v){
          if(knownLangs.indexOf(v.toLowerCase())!==-1) return "known";
          return v!==picks.languages[l] && picks.languages.indexOf(v)!==-1 ? "picked" : "";
        },
        onPick: function(v){ picks.languages[l] = v; onChange(); }
      })));
    })(l);
  }
}
/* Weapons to gain proficiency with (Weapon Master). */
function featWeaponPicks(def, picks, ctx, onChange, box){
  if(def.weapons && !picks.weapons) picks.weapons = [];
  // Weapons the character already knows stay pickable (a Fighter can take
  // Weapon Master for its +1) but move to the end of the list.
  var weaponGroups = {}, known = [];
  Object.keys(WEAPON_GROUPS).forEach(function(g){
    var fresh = WEAPON_GROUPS[g].filter(function(n){
      // Weapon Master: each one a simple or a martial weapon.
      var cat = (WEAPON_DATA[n] || {}).category;
      if(cat!=="simple" && cat!=="martial") return false;
      if(ctx.knowsWeapon && ctx.knowsWeapon(n)){ known.push(n); return false; }
      return true;
    });
    if(fresh.length) weaponGroups[g] = fresh;
  });
  if(known.length) weaponGroups["Already proficient"] = known;
  for(var w = 0; w < (def.weapons || 0); w++) (function(w){
    if(w===0) box.appendChild(label("Gain proficiency with " + def.weapons + " weapons of your choice"));
    box.appendChild(field(themedPicker({
      key: "feat:" + def.name + ":weapon:" + w, ariaLabel: def.name + " weapon " + (w + 1),
      placeholder: "Choose a weapon", groups: weaponGroups, value: picks.weapons[w] || "",
      reasonFor: function(v){
        return v!==picks.weapons[w] && picks.weapons.indexOf(v)!==-1 ? "picked" : "";
      },
      onPick: function(v){ picks.weapons[w] = v; onChange(); }
    })));
  })(w);
}
function featGrantedSpellNotes(def, picks, ctx, onChange, box){
  // Kept short for phones: the free spell is one line, and the pick opens
  // as a sheet listing what each spell does.
  // A feat already on the sheet (added from the Compendium, its picks made
  // after) holds its own spells: not worth a line.
  var ownSpell = "from " + def.name;
  var granted = (def.grantsSpells||[]).concat((def.grantsByOption && def.grantsByOption[picks.option]) || []);
  granted.forEach(function(g){
    var name = typeof g==="string" ? g : g.name;
    if(!SPELL_DATA[name]) return;
    box.appendChild(spellNote(name, "Also learned: "));
    var has = SPELL_DATA[name].level > 0 && (!g.use || g.use==="long" || g.use==="short") && ctx.spellHeld && ctx.spellHeld(name);
    if(has && has!==ownSpell) box.appendChild(heldNote(def, name, has, g.use));
  });
}
/* Spells to choose, list by list. */
function featSpellPicks(def, picks, ctx, onChange, box){
  var ownSpell = "from " + def.name;
  if(def.spellPick){
    if(!picks.spells) picks.spells = [];
    featSpellGroups(def, picks, ctx).forEach(function(sp){
      box.appendChild(label(sp.count > 1 ? "Choose " + sp.count + " " + sp.plural : "Choose your " + sp.label));
      if(!sp.options.length){
        box.appendChild(textNote("Choose " + aOrAn(def.option.label.toLowerCase()) + " above first."));
        return;
      }
      // Few enough to list flat (a college's three cantrips); otherwise by school.
      var spellGroups = {};
      if(sp.options.length <= 6 || sp.tags) spellGroups[""] = sp.options;
      else sp.options.forEach(function(name){ var sc = SPELL_DATA[name].school; (spellGroups[sc] = spellGroups[sc] || []).push(name); });
      for(var p = sp.offset; p < sp.offset + sp.count; p++) (function(p){
        box.appendChild(field(themedPicker({
          key: "feat:" + def.name + ":spell:" + p, ariaLabel: def.name + " spell " + (p + 1),
          placeholder: sp.tags ? "Choose a " + sp.label : "Choose a spell", groups: spellGroups, value: picks.spells[p] || "", sheet: true,
          detailFor: function(v){
            var summary = SPELL_DATA[v] ? SPELL_DATA[v].summary || "" : "";
            return sp.tags && sp.tags[v] ? sp.tags[v] + ". " + summary : summary;
          },
          reasonFor: function(v){
            if(v!==picks.spells[p] && picks.spells.indexOf(v)!==-1) return "picked";
            // A cantrip the character already has gives nothing twice (a level 1+
            // spell stays open: the feat adds a free cast, see heldNote).
            var has = sp.level===0 && v!==picks.spells[p] && ctx.spellHeld && ctx.spellHeld(v);
            if(has && has!==ownSpell) return has;
            return (ctx.spellTaken && ctx.spellTaken(v)) || "";
          },
          onPick: function(v){ picks.spells[p] = v; onChange(); }
        })));
        if(picks.spells[p] && SPELL_DATA[picks.spells[p]]) box.appendChild(spellNote(picks.spells[p], sp.tags && sp.tags[picks.spells[p]] ? sp.tags[picks.spells[p]] + ", " : ""));
        var held = sp.level > 0 && picks.spells[p] && ctx.spellHeld && ctx.spellHeld(picks.spells[p]);
        if(held && held!==ownSpell) box.appendChild(heldNote(def, picks.spells[p], held, sp.use));
      })(p);
    });
  }
}
function featClassOptionPicks(def, picks, ctx, onChange, box){
  // Options from a class list (Martial Adept's maneuvers): a sheet on
  // phones, each with what it does, and a line under each pick.
  if(def.optionPicks){
    if(!picks.options) picks.options = [];
    var op = def.optionPicks, set = optionSetDef(op.set);
    var known = ctx.optionsKnown ? ctx.optionsKnown(op.set) : [];
    box.appendChild(label("Learn " + op.count + " " + set.noun + "s"));
    for(var q = 0; q < op.count; q++) (function(q){
      box.appendChild(field(themedPicker({
        key: "feat:" + def.name + ":opt:" + q, ariaLabel: def.name + " " + set.noun + " " + (q + 1),
        placeholder: "Choose a " + set.noun, groups: {"": featOptionChoices(def).filter(function(n){
          var o = set.options.find(function(x){ return x.name===n; });
          return known.indexOf(n)===-1 && !(o.optional && !ctx.tasha); // Tasha's ones only with the switch on
        })},
        value: picks.options[q] || "", sheet: true, search: true,
        detailFor: function(v){ var o = set.options.find(function(x){ return x.name===v; }); return o ? o.text : ""; },
        reasonFor: function(v){ return v!==picks.options[q] && picks.options.indexOf(v)!==-1 ? "picked" : ""; },
        onPick: function(v){ picks.options[q] = v; onChange(); }
      })));
    })(q);
  }
}
/* ---- Feats that pick a spell list, then spells from it ----
   Magic Initiate (both), Ritual Caster, Spell Sniper, Strixhaven
   Initiate, Initiate of High Sorcery, Divinely Favored: numbered steps,
   each ticked when done. 1: the list as tiles (with the ability its
   spells use, as tiles, nothing chosen until tapped), then each spell
   pick as the wizard's spell cards (search, filters, a tray). Picking a
   spell calls onChange({soft: true}): the caller re-checks without
   redrawing, so the cards keep their scroll and search. */
var LIST_BLURBS = {"Bard": "Charm, illusion and support", "Cleric": "Healing and protection", "Druid": "Nature and the elements",
  "Sorcerer": "Raw magical power", "Warlock": "Eerie, otherworldly magic", "Wizard": "Arcane tricks and damage"};
var LIST_ABILITY = {"Bard": "cha", "Cleric": "wis", "Druid": "wis", "Sorcerer": "cha", "Warlock": "cha", "Wizard": "int"};
export function spellListFeat(def){
  return !!(def && def.option && def.spellPick && [].concat(def.spellPick).some(function(g){ return g.byOption; }));
}
function renderSpellListFeat(def, picks, ctx, onChange, box){
  box.classList.add("fp-steps");
  if(!picks.spells) picks.spells = [];
  var number = 0;
  function step(title, done){
    number++;
    var h = ce("div", "fp-step");
    var n = ce("span", "fp-step-n");
    var t = ce("span", "fp-step-title");
    t.textContent = title;
    h.appendChild(n); h.appendChild(t);
    h.mark = function(on){ h.classList.toggle("done", on); n.innerHTML = on ? makeCheckSvg() : String(h.num); };
    h.num = number;
    h.mark(done);
    box.appendChild(h);
    return h;
  }
  var noun = def.option.label.toLowerCase();
  var isList = noun==="class" || noun==="spell list";
  // 1. The list (or college, moon...), and the ability its spells use.
  var abilityChoice = Array.isArray(def.castAbility);
  var first = step(isList ? "Whose magic?" : "Choose " + aOrAn(noun), !!picks.option && (!abilityChoice || !!picks.castAbility));
  if(ctx.lockedOption){
    picks.option = ctx.lockedOption;
    box.appendChild(textNote(ctx.lockedOption + ", set by your background."));
  } else {
    var taken = def.repeatable && ctx.optionsTaken ? ctx.optionsTaken(def.name) : [];
    var tiles = ce("div", "fp-tiles");
    def.option.options.forEach(function(v){
      var why = taken.indexOf(v)!==-1 ? "taken" : "";
      var t = document.createElement("button");
      t.type = "button";
      t.className = "fp-tile" + (picks.option===v ? " on" : "");
      t.disabled = !!why;
      t.setAttribute("aria-pressed", picks.option===v ? "true" : "false");
      var blurb = why ? "You took it already" : LIST_BLURBS[v] || ((def.option.details && def.option.details[v]) || "").split(". ")[0].replace(/\.$/, "");
      t.innerHTML = "<b></b>" + (blurb ? "<span></span>" : "");
      t.querySelector("b").textContent = v;
      if(blurb) t.querySelector("span").textContent = blurb;
      t.addEventListener("click", function(){
        if(picks.option===v) return;
        picks.option = v;
        // Spells picked from another list no longer fit.
        var groups = featSpellGroups(def, picks, ctx);
        picks.spells = (picks.spells||[]).map(function(name, i){
          var g = groups.filter(function(x){ return i >= x.offset; }).pop();
          return g && g.options.indexOf(name)!==-1 ? name : "";
        });
        onChange();
      });
      tiles.appendChild(t);
    });
    box.appendChild(tiles);
  }
  if(picks.option && def.castAbilityByOption && def.castAbilityByOption[picks.option]){
    var fixed = ABILITIES.find(function(a){ return a[0]===def.castAbilityByOption[picks.option]; });
    box.appendChild(textNote("Its spells use " + fixed[1] + "."));
  }
  if(abilityChoice){
    box.appendChild(label("The ability its spells use"));
    var best = def.castAbility.reduce(function(b, k){
      var m = mod(Number(ctx.abilities && ctx.abilities[k])||10), bm = mod(Number(ctx.abilities && ctx.abilities[b])||10);
      return m > bm || (m===bm && LIST_ABILITY[picks.option]===k) ? k : b;
    }, def.castAbility[0]);
    var grid = ce("div", "rt-ab-grid fp-ab-grid");
    grid.style.gridTemplateColumns = "repeat(" + def.castAbility.length + ", minmax(0, 110px))";
    ABILITIES.filter(function(a){ return def.castAbility.indexOf(a[0])!==-1; }).forEach(function(a){
      var key = a[0], on = picks.castAbility===key;
      var tile = document.createElement("button");
      tile.type = "button";
      tile.className = "rt-ab" + (on ? " on" : "");
      tile.setAttribute("aria-pressed", on ? "true" : "false");
      tile.setAttribute("aria-label", a[1] + (key===best ? ", suggested" : ""));
      tile.innerHTML = "<span class='rt-ab-lbl'>" + a[1].slice(0,3).toUpperCase() + "</span>" +
        "<span class='rt-ab-score'>" + fmtMod(mod(Number(ctx.abilities && ctx.abilities[key])||10)) + "</span>" +
        "<span class='rt-ab-mod'>" + (key===best ? "suggested" : "&nbsp;") + "</span>";
      tile.addEventListener("click", function(){ picks.castAbility = key; onChange(); });
      grid.appendChild(tile);
    });
    box.appendChild(grid);
  }
  // Spells it gives outright (a moon's), then the picks.
  var ownSpell = "from " + def.name;
  ((def.grantsByOption && def.grantsByOption[picks.option]) || []).concat(def.grantsSpells || []).forEach(function(g){
    var name = typeof g==="string" ? g : g.name;
    if(SPELL_DATA[name]) box.appendChild(spellNote(name, "Also learned: "));
  });
  var listName = picks.option ? (isList ? "the " + picks.option + " list" : picks.option) : "";
  featSpellGroups(def, picks, ctx).forEach(function(sp){
    var what = (sp.count > 1 ? sp.count + " " + sp.plural : aOrAn(sp.label));
    if(listName) what = what.replace(/that class's list|that list/, listName);
    var chosen = picks.spells.slice(sp.offset, sp.offset + sp.count).filter(Boolean);
    var head = step("Choose " + what, chosen.length===sp.count);
    if(!sp.options.length){
      box.appendChild(textNote("Choose " + aOrAn(noun) + " above first."));
      return;
    }
    var tags = {};
    if(sp.tags) Object.keys(sp.tags).forEach(function(n){ tags[n] = [sp.tags[n]]; });
    var held = ce("div", "fp-held");
    function heldNotes(){
      held.innerHTML = "";
      chosen.forEach(function(n){
        var h = sp.level > 0 && ctx.spellHeld && ctx.spellHeld(n);
        if(h && h!==ownSpell) held.appendChild(heldNote(def, n, h, sp.use));
      });
    }
    var grid = spellPickGrid({title: sp.level===0 ? "Cantrips" : "Spells", count: sp.count, names: sp.options, chosen: chosen, tags: tags,
      // (Also a cantrip the character already has: it gives nothing twice.)
      taken: function(){ return sp.options.filter(function(n){
        if(chosen.indexOf(n)!==-1) return false;
        if(ctx.spellTaken && ctx.spellTaken(n)) return true;
        var has = sp.level===0 && ctx.spellHeld && ctx.spellHeld(n);
        return !!has && has!==ownSpell;
      }); },
      takenReason: function(n){
        var has = ctx.spellHeld && ctx.spellHeld(n);
        return !has || has===ownSpell ? "" : has==="known" ? "You already know this cantrip" : "You already have this cantrip (" + has + ")";
      },
      onChange: function(){
        for(var i = 0; i < sp.count; i++) picks.spells[sp.offset + i] = chosen[i] || "";
        head.mark(chosen.length===sp.count);
        heldNotes();
        onChange({soft: true});
      }});
    grid.classList.add("fp-grid");
    box.appendChild(grid);
    box.appendChild(held);
    heldNotes();
  });
  return box;
}

/* The line under a feat's spell the character already has: what the feat
   still adds (checked against the books on 5etools' data 2026-11-16).
   Ritual Caster gives no free cast: the 2014 feat writes the spell in a
   ritual book (use "ritual"), the 2024 one keeps it prepared with Quick
   Ritual (use "prepared"). The others add one cast without a slot. */
function heldNote(def, name, held, use){
  var n = ce("p", "fp-spell-note fp-spell-held");
  var lead = "You already have " + name + " (" + held + "). ";
  if(use==="ritual") n.textContent = lead + def.name + " writes it in your ritual book, so you can cast it as a ritual from the book even if your class can't.";
  else if(use==="prepared") n.textContent = lead + def.name + " keeps it always prepared, and once per long rest Quick Ritual lets you cast it at its normal casting time without a spell slot.";
  else n.textContent = lead + def.name + " adds one free cast of it per " + (use==="short" ? "short or long" : "long") + " rest" +
    (held==="known" ? ", and it stops counting against the spells you know, so you can learn another in its place at your next level-up." : ".");
  return n;
}
function textNote(text){
  var n = ce("p", "fp-spell-note");
  n.textContent = text;
  return n;
}
function spellNote(name, lead){
  var n = ce("p", "fp-spell-note");
  var b = document.createElement("b");
  b.textContent = (lead || "") + name + ": ";
  n.appendChild(b);
  n.appendChild(document.createTextNode(SPELL_DATA[name].summary || ""));
  return n;
}
function label(text){ var l = ce("div", "fp-label"); l.textContent = text; return l; }
function field(el){ var f = ce("div", "field rt-field fp-field"); f.appendChild(el); return f; }

/* Make a feat's picks after it was added: from the Compendium, or on a
   feat taken before the sheet applied them. A feat with nothing to
   choose (Actor: CHA +1) is applied right away. "I've already added it"
   marks it done without changing anything, for players who raised the
   score by hand. onDone() runs after either. */
export function openFeatPicksModal(c, feat, onDone){
  var def = featDef(feat.name);
  // A Weapon Master from before weapon picks keeps its +1 and adds weapons.
  var picks = startingPicks(def, feat);
  var ctx = featPicksContext(c);
  if(feat.lockedOption) ctx.lockedOption = feat.lockedOption;
  openInfoModal(feat.name, function(body){
    var lead = ce("p", "fp-lead");
    lead.textContent = featNeedsChoice(def)
      ? "Choose what " + feat.name + " gives " + (c.name || "your character") + ". The sheet applies it, and removing the feat takes it back."
      : "The sheet applies this for you, and removing the feat takes it back.";
    body.appendChild(lead);
    var holder = ce("div");
    body.appendChild(holder);
    var problem = ce("p", "fp-problem");
    body.appendChild(problem);
    var row = ce("div", "cmp-give-row fp-modal-row");
    var apply = document.createElement("button");
    apply.type = "button"; apply.className = "btn primary"; apply.textContent = "Apply";
    var manual = document.createElement("button");
    manual.type = "button"; manual.className = "btn ghost"; manual.textContent = "I've already added it";
    manual.title = "Mark it done without changing the sheet";
    row.appendChild(manual); row.appendChild(apply);
    body.appendChild(row);
    function draw(meta){
      // (A spell card ticked: only the Apply button is checked again.)
      if(!(meta && meta.soft)){ holder.innerHTML = ""; holder.appendChild(renderFeatPicks(def, picks, ctx, draw)); }
      var why = featPicksProblem(def, picks, ctx);
      apply.disabled = !!why;
      problem.textContent = why;
    }
    function close(){ document.getElementById("info-modal-close").click(); }
    apply.addEventListener("click", function(){
      var hp = giveFeatPicks(c, feat, picks);
      close(); onDone();
      if(hp) showActionToast("Your Constitution modifier went up: +" + hp + " maximum hit points.");
    });
    manual.addEventListener("click", function(){
      if(!feat.picks) feat.picks = {ability: "", skills: [], expertise: [], weapons: [], spells: [], tools: [], languages: []};
      feat.picks.manual = true;
      close(); onDone();
    });
    draw();
  });
}

/* The picker's view of a character on the sheet. optionsTaken(name):
   the options its copies of a repeatable feat already have. */
export function featPicksContext(c){
  return {abilities: c.abilities, skillProfs: c.skillProfs, tasha: !!c.tashaOptional,
    languages: c.languages || [], pb: profBonus(c),
    spellHeld: function(name){ return spellHeldBy(c, name); },
    styleReason: function(name){ return styleReason(c, name, !!c.tashaOptional); },
    // A warlock may take an invocation whose prerequisite they meet;
    // anyone else only the ones without one.
    invocationChoices: function(){
      var cl = warlockEntry(c), ictx = invocationContext(c, cl);
      return INVOCATIONS.filter(function(inv){
        // (Eldritch Adept is a 2014 feat: the 2014 invocations.)
        if(inv.edition || inv.spellPick || invocationReason(Object.assign({}, inv), Object.assign({}, ictx, {edition: ""}))) return false;
        return !!cl || !(inv.level || inv.pact || inv.needs);
      }).map(function(inv){ return inv.name; });
    },
    // Options already known (a Battle Master's maneuvers, Superior Technique's) aren't offered again.
    optionsKnown: function(setId){
      return allKnownOptions({classes: c.classes || [], feats: [], features: c.features || []}, setId).map(function(o){ return o.name; });
    },
    optionsTaken: function(name){
      return (c.feats||[]).filter(function(f){ return f.name===name && f.picks && f.picks.option; }).map(function(f){ return f.picks.option; });
    },
    knowsWeapon: function(name){
      var d = WEAPON_DATA[name];
      return isProficientWithWeapon(c, name, d && d.category);
    }};
}
