/* How many spells and cantrips each class knows, by class level (index =
   class level, 0 unused), for the level-up's New spells step and the
   Spells tab's counts. 2014 Player's Handbook and Xanathar's tables.

   Each caster entry:
     list         the class list its spells come from
     cantrips     cantrips known by class level (every caster)
     spells       spells known by class level: classes that know a fixed
                  set (bard, ranger, sorcerer, warlock, the third casters)
     spellbook    spells added to a wizard's spellbook: {1: 6, else: 2}
     maxLevel     highest spell level it can learn (or prepare) at a class
                  level
     swap         may replace one known spell each level in the class
     schools      third casters: most picks must come from these schools
     anySchoolAt  third casters: levels whose new spell may be any school
     autoCantrips cantrips the class learns for free (Mage Hand)
     cantripSwap  when one cantrip learned from the class's Spellcasting
                  may be replaced with another from its list: "level"
                  (each level in the class: the artificer), or the name
                  of Tasha's optional Versatility feature that allows it
                  at the class's Ability Score Improvement levels (only
                  for characters using Tasha's optional features)
   Clerics, druids, paladins and artificers prepare from their whole list,
   so only their cantrips are learned here. */

function byLevel(steps){
  // steps: {fromLevel: value}; fills levels 1-20 with the latest value.
  var out = [0], cur = 0;
  for(var lv = 1; lv <= 20; lv++){
    if(steps[lv] != null) cur = steps[lv];
    out.push(cur);
  }
  return out;
}
function fullMax(lv){ return Math.min(9, Math.ceil(lv / 2)); }
function halfMax(lv){ return lv < 2 ? 0 : Math.min(5, Math.ceil(Math.ceil(lv / 2) / 2)); }
function thirdMax(lv){ return lv < 3 ? 0 : Math.min(4, Math.ceil(Math.ceil(lv / 3) / 2)); }
function pactMax(lv){ return Math.min(5, Math.ceil(lv / 2)); }
function artificerMax(lv){ return Math.min(5, Math.ceil(Math.ceil(lv / 2) / 2)); }

export var KNOWN_CASTERS = {
  "Bard": {list: "Bard", cantrips: byLevel({1: 2, 4: 3, 10: 4}), maxLevel: fullMax, swap: true, cantripSwap: "Bardic Versatility",
    spells: [0, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 15, 16, 18, 19, 19, 20, 22, 22, 22]},
  "Sorcerer": {list: "Sorcerer", cantrips: byLevel({1: 4, 4: 5, 10: 6}), maxLevel: fullMax, swap: true, cantripSwap: "Sorcerous Versatility",
    spells: [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12, 13, 13, 14, 14, 15, 15, 15, 15]},
  "Warlock": {list: "Warlock", cantrips: byLevel({1: 2, 4: 3, 10: 4}), maxLevel: pactMax, swap: true, cantripSwap: "Eldritch Versatility",
    spells: [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15]},
  "Ranger": {list: "Ranger", cantrips: byLevel({}), maxLevel: halfMax, swap: true,
    spells: [0, 0, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11]},
  "Wizard": {list: "Wizard", cantrips: byLevel({1: 3, 4: 4, 10: 5}), maxLevel: fullMax, spellbook: {1: 6, else: 2}},
  "Cleric": {list: "Cleric", cantrips: byLevel({1: 3, 4: 4, 10: 5}), maxLevel: fullMax, cantripSwap: "Cantrip Versatility"},
  "Druid": {list: "Druid", cantrips: byLevel({1: 2, 4: 3, 10: 4}), maxLevel: fullMax, cantripSwap: "Cantrip Versatility"},
  "Artificer": {list: "Artificer", cantrips: byLevel({1: 2, 10: 3, 14: 4}), maxLevel: artificerMax, cantripSwap: "level"},
  "Paladin": {list: "Paladin", cantrips: byLevel({}), maxLevel: halfMax}
};

/* A class's casting rules in another edition (the 2024 paladin casts from level 1). */
function halfUpMax(lv){ return Math.min(5, Math.ceil(Math.ceil(lv / 2) / 2)); }
export var EDITION_CASTERS = {
  "Paladin": {list: "Paladin", cantrips: byLevel({}), maxLevel: halfUpMax},
  "Ranger": {list: "Ranger", cantrips: byLevel({}), maxLevel: halfUpMax},
  "Cleric": {list: "Cleric", cantrips: byLevel({1: 3, 4: 4, 10: 5}), maxLevel: fullMax, cantripSwap: "level"},
  "Druid": {list: "Druid", cantrips: byLevel({1: 2, 4: 3, 10: 4}), maxLevel: fullMax, cantripSwap: "level"},
  // (A list that changes one spell per level: learned, with the Prepared Spells column as the count.)
  "Sorcerer": {list: "Sorcerer", cantrips: byLevel({1: 4, 4: 5, 10: 6}), maxLevel: fullMax, swap: true, cantripSwap: "level",
    spells: [0, 2, 4, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22]},
  "Bard": {list: "Bard", cantrips: byLevel({1: 2, 4: 3, 10: 4}), maxLevel: fullMax, swap: true, cantripSwap: "level",
    spells: [0, 4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22]},
  // (The 2024 warlock's Prepared Spells column is the 2014 spells known.)
  "Warlock": {list: "Warlock", cantrips: byLevel({1: 2, 4: 3, 10: 4}), maxLevel: pactMax, swap: true, cantripSwap: "level",
    spells: [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15]},
  // The 2024 artificer swaps a cantrip after a long rest, not at a level-up
  // (cantripFormulas in js/core/spells-known.js).
  "Artificer": {list: "Artificer", cantrips: byLevel({1: 2, 10: 3, 14: 4}), maxLevel: artificerMax}
};

var THIRD_SPELLS = [0, 0, 0, 3, 4, 4, 4, 5, 6, 6, 7, 8, 8, 9, 10, 10, 11, 11, 11, 12, 13];
/* Subclasses that cast (keyed "Class:Subclass"); they use the class level. */
export var SUBCLASS_CASTERS = {
  "Fighter:Eldritch Knight": {list: "Wizard", cantrips: byLevel({3: 2, 10: 3}), spells: THIRD_SPELLS, maxLevel: thirdMax, swap: true,
    schools: ["Abjuration", "Evocation"], anySchoolAt: [3, 8, 14, 20]},
  // The 2024 Eldritch Knight (p. 97): any school, a spell and a cantrip to swap each level.
  "Fighter:Eldritch Knight (2024)": {list: "Wizard", cantrips: byLevel({3: 2, 10: 3}), spells: THIRD_SPELLS, maxLevel: thirdMax, swap: true, cantripSwap: "level"},
  "Gunslinger:Eldritch Gunman": {list: "Wizard", cantrips: byLevel({3: 2, 10: 3}), spells: THIRD_SPELLS, maxLevel: thirdMax, swap: true,
    schools: ["Abjuration", "Evocation"], anySchoolAt: [3, 8, 14, 20]},
  // The 2024 Arcane Trickster (p. 132): any school, a spell and a cantrip to swap each level.
  "Rogue:Arcane Trickster (2024)": {list: "Wizard", cantrips: byLevel({3: 3, 10: 4}), spells: THIRD_SPELLS, maxLevel: thirdMax, swap: true, cantripSwap: "level", autoCantrips: ["Mage Hand"]},
  "Rogue:Arcane Trickster": {list: "Wizard", cantrips: byLevel({3: 3, 10: 4}), spells: THIRD_SPELLS, maxLevel: thirdMax, swap: true,
    schools: ["Enchantment", "Illusion"], anySchoolAt: [3, 8, 14, 20], autoCantrips: ["Mage Hand"]}
};

/* Bard: Magical Secrets at 10, 14 and 18 (the two new spells come from
   any class), and the College of Lore's Additional Magical Secrets at 6
   (two more from any class that don't count against spells known). */
export var MAGICAL_SECRETS_LEVELS = [10, 14, 18];
export var LORE_SECRETS = {subclass: "College of Lore", level: 6, count: 2};

/* Warlock: Mystic Arcanum, one spell of each level from 6th to 9th. */
export var MYSTIC_ARCANUM = {11: 6, 13: 7, 15: 8, 17: 9};

/* Preparing casters: how many spells they prepare each day, by class
   level (index = level). The 2024 Player's Handbook's Prepared Spells
   columns (and Eberron: Forge of the Artificer's): the count doesn't
   depend on the ability score. A 2014 class counts by its own book
   instead (PREPARED_2014). A paladin casts from level 2 here (the app's
   spell slots follow the 2014 half-caster table), so its count starts
   there. */
var FULL_PREPARED = [0, 4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22];
var HALF_PREPARED = [0, 2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15];
export var PREPARED_CASTERS = {
  "Cleric": {table: FULL_PREPARED},
  "Druid": {table: FULL_PREPARED},
  "Wizard": {table: [0, 4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 18, 19, 21, 22, 23, 24, 25]},
  "Paladin": {table: HALF_PREPARED, from: 2},
  "Artificer": {table: HALF_PREPARED}
};
/* The 2014 classes' Spellcasting features: ability modifier + class level
   (a paladin's or a Tasha's artificer's: half its level, rounded down),
   at least one. The class's edition decides, not the 2024 character
   rules: those cover species, backgrounds and feats. */
export var PREPARED_2014 = {
  "Cleric": {ability: "wis"},
  "Druid": {ability: "wis"},
  "Wizard": {ability: "int"},
  "Paladin": {ability: "cha", half: true},
  "Artificer": {ability: "int", half: true}
};
/* Classes that prepare spells only in another edition (the 2024 ranger knew
   a set in 2014). */
export var EDITION_PREPARED = {"Ranger": {table: HALF_PREPARED}};
/* The preparing rules for a class in an edition, or null. */
export function preparingDef(className, edition){
  return (edition==="2024" && EDITION_PREPARED[className]) || PREPARED_CASTERS[className] || null;
}
/* How many spells `className` prepares at class level `lv` (0 if none).
   `edition`: a 2024 class casts from level 1 and uses the table.
   `abilities`: the scores in effect ({wis: 16, ...}), which a 2014 class
   counts by. */
export function preparedAt(className, lv, edition, abilities){
  var p = preparingDef(className, edition);
  if(!p || lv < (edition==="2024" ? 1 : p.from || 1)) return 0;
  var f = edition!=="2024" && PREPARED_2014[className];
  if(f){
    var mod = Math.floor(((Number(abilities && abilities[f.ability]) || 10) - 10) / 2);
    return Math.max(1, mod + (f.half ? Math.floor(Math.min(20, lv) / 2) : Math.min(20, lv)));
  }
  return p.table[Math.min(20, lv)] || 0;
}
