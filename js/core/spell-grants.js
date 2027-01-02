/* ---------------- Spells from features ----------------
   Spells a character gets without learning them: from class and subclass
   features, feats, invocations and fighting styles, plus the choices
   some features ask for. */
import { featDef, featSpellEntries, featCastAbility } from "./feat-picks.js";
import { invocationSpells } from "./invocations.js";
import { styleSpells } from "./fighting-styles.js";
import { pickedProfs, raceChoiceEffects } from "./class-picks.js";
import { SPELL_DATA, catalogSpellName } from "../data/spells.js";
import { MARK_SPELLS, GUILD_SPELLS } from "../data/origin-spells.js";
import { mod, fmtMod, profBonus, totalLevel, ordinal } from "./basics.js";
import { RACE_DATA } from "../data/race-data.js";
import { characterIsCaster, classCasterType, classSpellAbility, classFeatureList, classEntryOf } from "./class-features.js";
import { coinAttackBonus, magicItemSpellAttack } from "./magic-items.js";
import { infusionSpellAttack } from "./infusion-effects.js";
import { abilityScore, abilityScores } from "./ability-scores.js";
import { conduitAbility } from "./gunslinger.js";

/* The spellcasting abilities of the classes that cast spells now (a
   2014 Paladin or Ranger from level 2, an Eldritch Knight or Arcane Trickster
   from 3), one entry per ability: [{ability, classes:[names], dc, attack}].
   A Cleric/Wizard has two; most characters one. */
export function spellcastingAbilities(c){
  var out = [];
  (c.classes||[]).forEach(function(cl){
    var type = classCasterType(cl), ability = (cl.name==="Gunslinger" && conduitAbility(c)) || classSpellAbility(cl), lv = Number(cl.level)||1;
    if(!type || !ability || (type==="half" && lv < 2) || (type==="third" && lv < 3)) return;
    var entry = out.find(function(x){ return x.ability===ability; });
    if(!entry){
      var m = mod(abilityScore(c, ability));
      var focus = infusionSpellAttack(c), wand = magicItemSpellAttack(c);
      entry = {ability: ability, classes: [], dc: 8 + profBonus(c) + m, attack: profBonus(c) + m + coinAttackBonus(c) + (focus ? focus.value : 0) + (wand ? wand.value : 0)};
      out.push(entry);
    }
    entry.classes.push(cl.name);
  });
  return out;
}

/* Spells the character's class and subclass features grant, once each,
   in feature order: always prepared (Domain Spells), always known (Psionic
   Spells, bonus cantrips), added to the spellbook (Undead Thralls),
   ritual-only (Spirit Seeker), or cast without a slot: at will (Thousand
   Forms), free a few times (Visions of the Future) or for ki (Shadow
   Arts), with the feature's tag and tooltip. Worked out from the current features, not
   saved, so it follows level-ups and undo. `data` is the catalog entry.
   A spell with more than one source is listed once, as the first gives it,
   with the others in `also`: the Cast button offers what any of them allows. */
export function featureSpells(c){
  var out = [];
  (c.classes||[]).forEach(function(cl, idx){
    var lv = Number(cl.level)||1;
    classFeatureList(cl).forEach(function(f){
      var names = f.spells ? spellsUpTo(f.spells, lv) : [];
      var pick = f.spellChoice && (cl.spellChoices||{})[f.spellChoice.id];
      if(pick && f.spellChoice.options[pick]) names = names.concat(spellsUpTo(f.spellChoice.options[pick], lv));
      names.forEach(function(name){
        // A spell an earlier feature gives already (a Fey Wanderer's Misty
        // Step) takes this one's tag (Misty Wanderer's free casts).
        var data = SPELL_DATA[catalogSpellName(name)] || null;
        var fs = { name: name, data: data, level: data ? data.level : 0, kind: f.spellKind || "prepared",
          source: f.subclass ? cl.subclass : cl.name, feature: f.name, className: cl.name };
        if(f.spellLabel) fs.kindLabel = f.spellLabel;
        if(f.spellTip) fs.tip = f.spellTip;
        if(f.spellCost) fs.cost = spellCost(cl, f, fs.level);
        if(f.skipConcentration) fs.skipConcentration = f.skipConcentration;
        if(f.spellAbility) fs.note = spellAbilityNote(c, f.spellAbility, "").trim();
        var had = out.find(function(x){ return x.name===name; });
        if(!had || had.kind==="expanded"){ addSource(out, fs); return; }
        if(f.spellLabel){ had.kindLabel = f.spellLabel; had.tip = f.spellTip || ""; }
        // (A Cartographer's Faerie Fire: free from Mapping Magic, and always prepared.)
        if(had.kind==="free" && (fs.kind==="prepared" || fs.kind==="known")) had.kind = fs.kind;
        addSource(out, fs);
      });
    });
    // A feature that lets points pay for another one's spells (Psionic Sorcery).
    classFeatureList(cl).forEach(function(f){
      if(!f.spellCost || !f.spellCost.of) return;
      out.forEach(function(x){
        [x].concat(x.also || []).forEach(function(s){
          if(s.className===cl.name && s.feature===f.spellCost.of && s.level) s.cost = spellCost(cl, f, s.level);
        });
      });
    });
    // Spells picked for a feature (an Arcana cleric's wizard cantrips, a
    // wizard's Signature Spells; see class-picks.js). One picked from the
    // spellbook only counts while the spell is still in it.
    pickedProfs(cl, idx > 0).spells.forEach(function(p){
      if(p.book && !(c.spells||[]).some(function(sp){ return sp.name===p.name; })) return;
      var data = SPELL_DATA[catalogSpellName(p.name)] || null;
      var fs = { name: p.name, data: data, level: data ? data.level : 0, kind: p.grant,
        source: p.subclass ? cl.subclass : cl.name, feature: p.feature, className: cl.name };
      if(p.kindLabel) fs.kindLabel = p.kindLabel;
      // (The 2024 Spell Mastery keeps its two spells prepared.)
      if(p.grant==="mastery" && cl.edition==="2024") fs.always = true;
      if(p.ability) fs.note = spellAbilityNote(c, p.ability, p.note || "A cantrip you always know from " + p.feature + ".");
      else if(p.note) fs.note = p.note;
      addSource(out, fs);
    });
  });
  // Spirit Session (College of Spirits 6): one spell until the next long rest.
  var session = c.sessionSpell && (c.classes||[]).find(function(cl){ return cl.name==="Bard" && cl.subclass==="College of Spirits"; });
  if(session && !out.some(function(x){ return x.name===c.sessionSpell; })){
    var sessionData = SPELL_DATA[catalogSpellName(c.sessionSpell)] || null;
    out.push({name: c.sessionSpell, data: sessionData, level: sessionData ? sessionData.level : 0, kind: "known", kindLabel: "Spirit Session",
      tip: "Spirit Session: you know it until you start a long rest.", source: session.subclass, feature: "Spirit Session", className: "Bard"});
  }
  // Feats that teach spells (Fey Touched: Misty Step and the picked
  // spell), cast with the ability the feat raised or names (Drow High
  // Magic: Charisma). A cantrip is simply known; the rest get a free
  // cast per rest, or are at will or ritual only.
  (c.feats||[]).forEach(function(feat){
    var def = featDef(feat.name);
    if(!def) return;
    var picks = feat.picks || {};
    var hasAbility = !!(def.castAbility || def.castAbilityByOption || (def.ability && def.ability.length));
    var ability = featCastAbility(c, def, picks);
    featSpellEntries(def, picks).forEach(function(e){
      var data = SPELL_DATA[catalogSpellName(e.name)] || null;
      // Magic Initiate for a class of your own that knows its spells: yours to
      // cast with slots too (Sage Advice). Others cast it once a day.
      var use = e.use==="once" && OWN_LIST_KNOWERS.indexOf(picks.option)!==-1 && classEntryOf(c, picks.option) ? "long" : e.use;
      var lead = FEAT_SPELL_LEADS[use];
      addSource(out, { name: e.name, data: data, level: data ? data.level : 0, kind: FEAT_SPELL_KINDS[use], source: feat.name, feature: feat.name,
        note: hasAbility ? spellAbilityNote(c, ability, lead) : lead, kindLabel: use==="short" ? "Free 1/short rest" : undefined,
        slots: use==="long" || use==="short", limited: !!e.limited });
    });
  });
  // The race's innate spells (Drow Magic, a High Elf's cantrip). Most of
  // the free ones can't be cast with a slot (`limited`), so they don't
  // stop a class from learning the same spell.
  raceSpellEntries(c).forEach(function(e){
    var data = SPELL_DATA[catalogSpellName(e.name)] || null;
    var kind = e.use==="known" ? "known" : e.use==="atwill" ? "atwill" : "free";
    var lead = raceSpellLead(e);
    var fs = { name: e.name, data: data, level: data ? data.level : 0, kind: kind, source: c.race, feature: e.feature,
      note: e.ability==="pick" ? lead + " Choose its spellcasting ability on the Features & Feats tab to see its save DC."
        : e.ability ? spellAbilityNote(c, e.ability, lead) : lead };
    if(kind==="free"){
      fs.kindLabel = e.use==="short" ? "Free 1/short rest" : e.use==="pb" ? "Free (PB)/long rest" : "Free 1/long rest";
      if(e.slots) fs.slots = true; else fs.limited = true;
    }
    if(e.at) fs.castAt = e.at;
    addSource(out, fs);
  });
  // The Pact Boon's and invocations' spells (Armor of Shadows' Mage Armor),
  // and Blessed / Druidic Warrior's cantrips.
  invocationSpells(c).concat(styleSpells(c)).forEach(function(fs){
    addSource(out, fs);
  });
  return out;
}
/* List a granted spell, or add this source to the one already listed. One a
   patron only offers to teach gives way to a source that really gives it
   (Fey Touched's Sleep for an Archfey warlock). */
function addSource(out, fs){
  var at = out.findIndex(function(x){ return x.name===fs.name; }), had = out[at];
  if(!had){ out.push(fs); return; }
  if(had.kind==="expanded" && fs.kind!=="expanded"){
    fs.also = (had.also || []).concat(had);
    delete had.also;
    out[at] = fs;
  } else (had.also = had.also || []).push(fs);
}
/* Every source of a spell featureSpells lists: itself and its `also`. */
export function spellSources(fs){
  return [fs].concat(fs.also || []);
}
/* What a warlock's patron offers to teach: its spells the character has
   from nowhere else. (A race's once-a-day one that takes no slot doesn't
   count, as in spellHeldBy: a Drow can still learn Faerie Fire.) */
export function patronSpells(c){
  return featureSpells(c).map(function(fs){
    var sources = spellSources(fs);
    if(sources.some(function(s){ return s.kind!=="expanded" && !s.limited; })) return null;
    return sources.find(function(s){ return s.kind==="expanded"; });
  }).filter(Boolean);
}
/* A feature's spellCost as the Cast button needs it: {key, amount, max (the
   most it may spend), label, short (for its tile), slots}. */
function spellCost(cl, f, level){
  var s = f.spellCost, n = s.amount==="level" ? level : s.amount, points = s.resource==="sorcery_points";
  var label = points ? n + " sorcery point" + (n===1 ? "" : "s") : s.label || f.spellLabel;
  return {key: cl.name + ":" + s.resource, amount: n, max: s.upcast ? Math.floor((Number(cl.level)||1) / 2) : n, label: label, short: points ? n + " point" + (n===1 ? "" : "s") : s.short || label, slots: !!s.slots};
}
var OWN_LIST_KNOWERS = ["Bard", "Sorcerer", "Warlock"];
var FEAT_SPELL_KINDS = {long: "free", short: "free", once: "free", atwill: "atwill", ritual: "ritual", known: "known", prepared: "prepared"};
var FEAT_SPELL_LEADS = {
  long: "Free once per long rest, or cast it with a spell slot.",
  short: "Free once per short or long rest, or cast it with a spell slot.",
  once: "Once per long rest at its lowest level, without a spell slot.",
  atwill: "At will, without a spell slot.",
  ritual: "Cast it as a ritual.",
  prepared: "Always prepared. Cast it with a spell slot, or as a ritual.",
  known: "A cantrip you always know from this feat."
};
var ABILITY_KEYS = {Intelligence: "int", Wisdom: "wis", Charisma: "cha"};
/* The race's innate spells the character has at their level: [{name,
   use ("known", "long", "short", "pb" (proficiency bonus times per long
   rest: a forest gnome's Speak with Animals) or "atwill"), at, note, ability ("int"...,
   "pick" while its choice is still to make, or ""), slots, components,
   feature}], from its traits' `spells` (and the cantrips picked for
   them) and its choices' (a Tiefling (Variant)'s Hellfire). */
export function raceSpellEntries(c){
  var d = RACE_DATA[c.race];
  if(!d) return [];
  var lv = totalLevel(c), held = (c.racePicks && c.racePicks.profPicks) || {}, out = [];
  function add(spec, feature, ability, extra){
    if(out.some(function(x){ return x.name===extra.name; })) return;
    out.push(Object.assign({use: "known", ability: ability, slots: !!spec.slots, components: spec.components || "", feature: feature}, extra));
  }
  function addList(spec, feature, ability){
    (spec.list || []).forEach(function(x){
      var e = typeof x==="string" ? {name: x} : x;
      if((e.from || 1) > lv) return;
      var data = SPELL_DATA[catalogSpellName(e.name)];
      add(spec, feature, ability, {name: e.name, use: e.use || (data && data.level===0 ? "known" : "long"), at: e.at || 0, note: e.note || ""});
    });
  }
  function slotsOf(t){
    var entry = held["race:" + t.name + ":pick"];
    return entry && !entry.manual ? entry.slots || [] : [];
  }
  function abilityPicked(t){
    var slots = slotsOf(t), chosen = "";
    ((t.profs && t.profs.pick) || []).forEach(function(slot, i){ if(slot.id==="spellAbility") chosen = ABILITY_KEYS[(slots[i] || [])[0]] || ""; });
    return chosen;
  }
  // The ability picked on any trait: a 2024 tiefling's Otherworldly
  // Presence and a lineage's spells use the one picked on the lineage.
  var raceAbility = (d.traits || []).map(abilityPicked).filter(Boolean)[0] || "";
  (d.traits || []).forEach(function(t){
    var pick = (t.profs && t.profs.pick) || [], slots = slotsOf(t);
    var chosen = abilityPicked(t) || raceAbility;
    var spec = t.spells || {}, ability = spec.ability==="pick" ? chosen || "pick" : spec.ability || "";
    if(t.spells) addList(spec, t.name, ability);
    pick.forEach(function(slot, i){
      if(slot.kind!=="spell") return;
      (slots[i] || []).forEach(function(v){ add(spec, t.name, slot.ability || ability, {name: v, note: ""}); });
    });
  });
  // (A lineage's spells are its trait's: Elven Lineage, not "Drow".)
  raceChoiceEffects(c).forEach(function(e){
    if(e.spells) addList(e.spells, e.trait || e.name, e.spells.ability==="pick" ? raceAbility || "pick" : e.spells.ability || "");
  });
  return out;
}
/* What a race spell's card says before its DC: "Once per long rest
   without a spell slot. Cast as a 2nd-level spell." */
function raceSpellLead(e){
  var lead = e.use==="known" ? "A cantrip you always know from " + e.feature + "."
    : e.use==="atwill" ? "At will, without a spell slot."
    : e.use==="pb" ? "Free a number of times equal to your proficiency bonus per long rest" + (e.slots ? ", or cast it with a spell slot." : ".")
    : e.slots ? "Free once per " + (e.use==="short" ? "short or long" : "long") + " rest, or cast it with a spell slot."
    : "Once per " + (e.use==="short" ? "short or long" : "long") + " rest without a spell slot.";
  if(e.at) lead += " Cast as a " + ordinal(e.at) + "-level spell.";
  if(e.components==="none") lead += " No components needed.";
  else if(e.components==="no material") lead += " No material components needed.";
  return lead + (e.note ? " " + e.note : "");
}
/* Where the character already has this spell: "known" for one on the
   sheet, "from Fey Touched" (the granting feature's source) for a granted
   one, "" for neither. The pickers grey such a spell out with it. */
export function spellHeldBy(c, name){
  var key = function(n){ return catalogSpellName((n||"").trim()).toLowerCase(); };
  var want = key(name);
  if(!want) return "";
  if((c.spells||[]).some(function(sp){ return key(sp.name)===want; })) return "known";
  // (A race's once-a-day spell that can't use a slot doesn't count: Drow Magic's Darkness.)
  var fs = featureSpells(c).find(function(f){ return key(f.name)===want; });
  var from = fs && spellSources(fs).find(function(s){ return s.kind!=="expanded" && !s.limited; });
  return from ? "from " + from.source : "";
}
/* "Uses Wisdom: save DC 13, spell attack +5." for a spell cast with
   `ability`, after `lead`. Without an ability yet, says where to pick it. */
export function spellAbilityNote(c, ability, lead){
  if(!ability) return lead + " Choose the feat's ability on the Features & Feats tab to see its save DC.";
  var m = mod(abilityScore(c, ability)), pb = profBonus(c);
  var name = {str:"Strength", dex:"Dexterity", con:"Constitution", int:"Intelligence", wis:"Wisdom", cha:"Charisma"}[ability];
  return lead + " Uses " + name + ": save DC " + (8 + pb + m) + ", spell attack " + fmtMod(pb + m) + ".";
}
/* A `spells` list: every name, or those keyed at or below class level `lv`. */
function spellsUpTo(spells, lv){
  if(Array.isArray(spells)) return spells;
  return Object.keys(spells).filter(function(k){ return Number(k) <= lv; })
    .reduce(function(a, k){ return a.concat(spells[k]); }, []);
}
/* Spell choices a class entry has at `level` (default: its own), with
   what's picked: [{feature, choice, pick}]. */
export function classSpellChoices(cl, level){
  return classFeatureList(cl, level).filter(function(f){ return f.spellChoice; }).map(function(f){
    return {feature: f.name, choice: f.spellChoice, pick: (cl.spellChoices||{})[f.spellChoice.id] || ""};
  });
}
/* Choices still to make, across classes: [{cl, feature, choice}]. */
export function pendingSpellChoices(c){
  var out = [];
  (c.classes||[]).forEach(function(cl){
    classSpellChoices(cl).forEach(function(x){ if(!x.pick) out.push({cl: cl, feature: x.feature, choice: x.choice}); });
  });
  return out;
}
/* One option's spells as text: "Hold Person, Spike Growth (Druid 3) ·
   Sleet Storm, Slow (5) · ..." (the class level each pair arrives at), or
   just the names for a flat list. */
export function spellOptionText(spells, className){
  if(Array.isArray(spells)) return spells.join(", ");
  return Object.keys(spells).map(function(k, i){ return spells[k].join(", ") + " (" + (i ? "" : (className || "level") + " ") + k + ")"; }).join(" · ");
}
/* The spells a race's dragonmark (Spells of the Mark) or a Ravnica guild
   background (Guild Spells) adds to the list of every spellcasting class
   the character has: [{name, tag}] with catalog names. */
export function originListSpells(race, background){
  var out = [];
  [[MARK_SPELLS[race], "Mark spell"], [GUILD_SPELLS[background], "Guild spell"]].forEach(function(p){
    if(!p[0]) return;
    Object.keys(p[0]).forEach(function(lv){
      p[0][lv].forEach(function(n){ n = catalogSpellName(n); if(SPELL_DATA[n] && !out.some(function(o){ return o.name===n; })) out.push({name: n, tag: p[1]}); });
    });
  });
  return out;
}
/* Other classes' lists this class entry can learn spells from (a Divine
   Soul sorcerer: the cleric list). */
export function classExtraSpellLists(cl){
  var out = [];
  classFeatureList(cl).forEach(function(f){ [].concat(f.extraSpellList || []).forEach(function(l){ if(out.indexOf(l)===-1) out.push(l); }); });
  return out;
}
/* The Spells tab shows for casters, and for anyone a feature grants a
   spell (a Shadow monk's Minor Illusion). */
export function hasSpellsTab(c){
  return characterIsCaster(c) || featureSpells(c).length > 0;
}
