/* ---------------- Levelling, subclasses & multiclassing data ----------------
   5e (2014) progression. Level-1 class features live in classes.js
   (CLASSES_INFO[..].features); this file covers what each class gains
   from level 2 up. A feature with `replaces` swaps out an earlier
   feature of that name (e.g. Sneak Attack growing from 1d6 to 2d6), and
   `speed` is a flat walking-speed bonus applied when it's gained. */

import { favoredEnemyProfs, favoredTerrainProfs } from "./feature-picks.js";
import { ARTIFICER_SUBCLASSES } from "./subclasses/artificer.js";
import { BARBARIAN_SUBCLASSES } from "./subclasses/barbarian.js";
import { BARD_SUBCLASSES } from "./subclasses/bard.js";
import { CLERIC_SUBCLASSES } from "./subclasses/cleric.js";
import { DRUID_SUBCLASSES } from "./subclasses/druid.js";
import { FIGHTER_SUBCLASSES } from "./subclasses/fighter.js";
import { GUNSLINGER_SUBCLASSES } from "./subclasses/gunslinger.js";
import { MONK_SUBCLASSES } from "./subclasses/monk.js";
import { MONK_2024, MONK_2024_SUBCLASSES, MONK_2024_SWAPS } from "./monk-2024.js";
import { FIGHTER_2024, FIGHTER_2024_SUBCLASSES } from "./fighter-2024.js";
import { BARBARIAN_2024, BARBARIAN_2024_SUBCLASSES } from "./barbarian-2024.js";
import { ROGUE_2024, ROGUE_2024_SUBCLASSES } from "./rogue-2024.js";
import { PALADIN_2024, PALADIN_2024_SUBCLASSES } from "./paladin-2024.js";
import { RANGER_2024, RANGER_2024_SUBCLASSES } from "./ranger-2024.js";
import { CLERIC_2024, CLERIC_2024_SUBCLASSES } from "./cleric-2024.js";
import { DRUID_2024, DRUID_2024_SUBCLASSES } from "./druid-2024.js";
import { BARD_2024, BARD_2024_SUBCLASSES } from "./bard-2024.js";
import { SORCERER_2024, SORCERER_2024_SUBCLASSES } from "./sorcerer-2024.js";
import { WARLOCK_2024, WARLOCK_2024_SUBCLASSES } from "./warlock-2024.js";
import { WIZARD_2024, WIZARD_2024_SUBCLASSES } from "./wizard-2024.js";
import { ARTIFICER_2024, ARTIFICER_2024_SUBCLASSES } from "./artificer-2024.js";
import { PALADIN_SUBCLASSES } from "./subclasses/paladin.js";
import { RANGER_SUBCLASSES } from "./subclasses/ranger.js";
import { ROGUE_SUBCLASSES } from "./subclasses/rogue.js";
import { SORCERER_SUBCLASSES } from "./subclasses/sorcerer.js";
import { WARLOCK_SUBCLASSES } from "./subclasses/warlock.js";
import { WIZARD_SUBCLASSES } from "./subclasses/wizard.js";

/* Highest character level. Every class and subclass has its features
   filled in up to it. */
export var MAX_LEVEL = 20;

/* Total XP needed to reach each character level (index = level). */
export var XP_THRESHOLDS = [0, 0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000,
  85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000];

var STANDARD_ASI = [4, 8, 12, 16, 19];

/* prereq: list of alternatives, each a list of abilities that must all be
   13+ (Fighter: STR or DEX; Monk: DEX and WIS).
   casterType: "full" | "half" | "artificer" | "pact" | null. Drives spell
   slots. spellAbility: the class's spellcasting ability.
   multiclassProfs: what you gain when this is NOT your first class; its
   `profs` are the skill, tool and expertise choices that come with it.
   startingProfs: the tool choices of the class's own starting
   proficiencies (first class only; a multiclass gets `multiclassProfs`):
   {profs: {pick}, text: the CLASS_PROFICIENCIES line they stand for,
   dropped from the sheet's list once picked}.
   A feature's `profs`: skills, expertise and languages it gives, and the
   proficiency choices it asks for (see js/core/class-picks.js).
   variants: Tasha's optional features that replace one of the class's
   own, for characters using Tasha's optional class features:
   [{name, replaces (the feature it takes the place of, at every level),
   level (the class level it's offered at, 1 if left out), blurb,
   features: {classLevel: [feature]}}]. The class entry keeps which
   it uses as cl.variants[replaces] = name (see classFeaturesAt).
   One with `subclassReplaces` swaps a subclass feature instead, the one
   of those names the subclass has at its level (a cleric's Blessed
   Strikes for the domain's Divine Strike or Potent Spellcasting); its
   `replaces` is then only a label, and variantFor() resolves it.
   One with `adds` instead of `replaces` is a new feature, not a swap
   (a rogue's Steady Aim): every class entry at its level gets it while
   Tasha's is on, kept as cl.variants[name] = name (syncTashaAdditions).
   fightingStyle: {level, options}: the class level that grants a
   Fighting Style and which styles it may pick (see FIGHTING_STYLES in
   classes.js). Level-up shows a picker for it. */
export var CLASS_PROGRESSION = {
  "Artificer": {
    subclassLevel: 3, subclassLabel: "Artificer Specialist",
    prereq: [["int"]], casterType: "artificer", spellAbility: "int", asiLevels: [4, 8, 12, 16, 19],
    multiclassProfs: {armor:["Light armor","Medium armor","Shields"], weapons:[], tools:["Thieves' tools","Tinker's tools"], note:""},
    startingProfs: {text: "One type of artisan's tools", profs: {pick:[{kind:"tool", group:"Artisan's tools"}]}},
    features: {
      2: [{name:"Infuse Item", text:"You learn artifice infusions and can turn ordinary items into magic ones after a long rest (e.g. +1 weapons or armor). You know 4 infusions and can have 2 infused items at once (6 and 3 at level 6, 8 and 4 at 10, 10 and 5 at 14, 12 and 6 at 18)."}],
      3: [{name:"The Right Tool for the Job", text:"With thieves' or artisan's tools in hand, you can spend 1 hour to magically create one set of artisan's tools."}],
      6: [{name:"Tool Expertise", text:"Your proficiency bonus is doubled for any ability check that uses your proficiency with a tool."}],
      7: [{name:"Flash of Genius", text:"When you or a creature you can see within 30 feet makes an ability check or saving throw, you can use your reaction to add your INT modifier to the roll. Uses equal to your INT modifier (minimum 1) per long rest."}],
      10: [{name:"Magic Item Adept", attuneLimit:4, text:"You can attune to up to four magic items at once, and crafting a common or uncommon magic item takes you a quarter of the normal time and half the gold."}],
      11: [{name:"Spell-Storing Item", text:"When you finish a long rest, touch a simple or martial weapon or a spellcasting focus and store a 1st- or 2nd-level artificer spell with a casting time of 1 action in it. A creature holding it can use an action to produce the spell, using your spellcasting ability modifier. It holds twice your INT modifier (minimum 2) uses, until they're spent or you store another spell."}],
      14: [{name:"Magic Item Savant", remind:{when:"always", line:"You ignore class, race, spell and level requirements on magic items"}, attuneLimit:5, text:"You can attune to up to five magic items at once, and you ignore all class, race, spell and level requirements on attuning to or using a magic item."}],
      18: [{name:"Magic Item Master", attuneLimit:6, text:"You can attune to up to six magic items at once."}],
      20: [{name:"Soul of Artifice", text:"You gain a +1 bonus to all saving throws per magic item you are attuned to. When you are reduced to 0 hit points but not killed outright, you can use your reaction to end one of your artifice infusions and drop to 1 hit point instead."}]
    }
  },
  "Barbarian": {
    subclassLevel: 3, subclassLabel: "Primal Path",
    prereq: [["str"]], casterType: null, asiLevels: STANDARD_ASI,
    // Tasha's Cauldron (p. 24), checked on 5etools' data 2026-10-29.
    variants: [
      {name:"Primal Knowledge", adds:true, level:3, blurb:"A skill from the barbarian's list at level 3, and another at level 10.",
        features:{
          3: [{name:"Primal Knowledge", text:"You gain proficiency in one skill of your choice from the barbarian's list: Animal Handling, Athletics, Intimidation, Nature, Perception or Survival. You choose another at barbarian level 10.",
            profs:{pick:[{kind:"skill", label:"Choose a skill from the barbarian's list", options:["Animal Handling","Athletics","Intimidation","Nature","Perception","Survival"]}]}}],
          10: [{name:"Primal Knowledge", replaces:"Primal Knowledge", text:"You gain proficiency in one skill of your choice from the barbarian's list (Animal Handling, Athletics, Intimidation, Nature, Perception or Survival) at barbarian level 3, and another now.",
            profs:{pick:[{kind:"skill", label:"Choose a second skill from the barbarian's list", options:["Animal Handling","Athletics","Intimidation","Nature","Perception","Survival"]}]}}]
        }},
      {name:"Instinctive Pounce", adds:true, level:7, blurb:"Move up to half your speed as part of the bonus action you take to enter your rage.",
        features:{
          7: [{name:"Instinctive Pounce", remind:{when:"bonus", line:"Move up to half your speed as part of entering your rage"}, text:"As part of the bonus action you take to enter your rage, you can move up to half your speed."}]
        }}
    ],
    multiclassProfs: {armor:["Shields"], weapons:["Simple weapons","Martial weapons"], tools:[], note:""},
    features: {
      2: [
        {name:"Reckless Attack", text:"On your first attack of a turn you can attack recklessly: advantage on your Strength melee attacks this turn, but attacks against you also have advantage until your next turn."},
        {name:"Danger Sense", text:"Advantage on Dexterity saving throws against effects you can see (traps, spells) as long as you aren't blinded, deafened or incapacitated.", advantage:{on:"save", abilities:["dex"], when:"against effects you can see (not while blinded, deafened or incapacitated)"}}
      ],
      5: [
        {name:"Extra Attack", text:"When you take the Attack action, you attack twice instead of once."},
        {name:"Fast Movement", text:"Your speed increases by 10 feet while you aren't wearing heavy armor. (Added to your speed while that's true.)", speed:10, speedWhen:"noHeavyArmor"}
      ],
      7: [{name:"Feral Instinct", text:"You have advantage on initiative rolls. If you are surprised at the start of combat and aren't incapacitated, you can act normally on your first turn, but only if you enter your rage before doing anything else.", advantage:{on:"initiative"}}],
      9: [
        {name:"Rage", replaces:"Rage", text:"Bonus action to enter a rage for 1 minute: +3 damage on Strength melee weapon attacks, resistance to bludgeoning, piercing and slashing damage, and advantage on Strength checks and saves. You can't cast or concentrate on spells while raging. It ends early if you are knocked unconscious, or if your turn ends without you attacking a hostile creature or taking damage since your last turn."},
        {name:"Brutal Critical", text:"When you score a critical hit with a melee attack, roll one additional weapon damage die for the extra critical damage (two dice from level 13, three from level 17)."}
      ],
      11: [{name:"Relentless Rage", text:"If you drop to 0 hit points while raging and don't die outright, you can make a DC 10 CON save to drop to 1 hit point instead. Each later use adds 5 to the DC, which resets to 10 after a short or long rest."}],
      15: [{name:"Persistent Rage", text:"Your rage ends early only if you fall unconscious or choose to end it."}],
      16: [{name:"Rage", replaces:"Rage", text:"Bonus action to enter a rage for 1 minute: +4 damage on Strength melee weapon attacks, resistance to bludgeoning, piercing and slashing damage, and advantage on Strength checks and saves. You can't cast or concentrate on spells while raging. It ends early only if you fall unconscious or choose to end it."}],
      18: [{name:"Indomitable Might", text:"If your total for a Strength check is lower than your Strength score, you can use the score instead."}],
      20: [{name:"Primal Champion", text:"Your Strength and Constitution scores increase by 4, and their maximum becomes 24. (Already added to your scores and hit points.)", abilityBonus:{str:4, con:4}, abilityMax:24}]
    }
  },
  "Bard": {
    subclassLevel: 3, subclassLabel: "Bard College",
    prereq: [["cha"]], casterType: "full", spellAbility: "cha", asiLevels: STANDARD_ASI,
    // Tasha's Cauldron (p. 27), checked on 5etools' data 2026-10-29.
    variants: [
      {name:"Bardic Versatility", adds:true, level:4, blurb:"Move an Expertise or swap a cantrip at Ability Score Improvement levels.",
        features:{
          4: [{name:"Bardic Versatility", text:"Whenever you reach a bard level that gives an Ability Score Improvement (4, 8, 12, 16 and 19), you can do one of these: replace one of your Expertise skills with another skill you're proficient in that doesn't have Expertise, or replace one bard cantrip you learned with another from the bard spell list. Move the Expertise on the Feature choices card and swap the cantrip on the Spells tab."}]
        }},
      {name:"Magical Inspiration", adds:true, level:2, blurb:"Your Bardic Inspiration die can boost a spell's healing or damage.",
        features:{
          2: [{name:"Magical Inspiration", remind:{when:"always", line:"A creature you inspire can add the die to a spell's healing or damage"}, text:"If a creature has a Bardic Inspiration die from you and casts a spell that restores hit points or deals damage, it can roll that die and choose one target affected by the spell. Add the number rolled to the hit points that target regains or the damage it takes. The Bardic Inspiration die is then lost."}]
        }}
    ],
    multiclassProfs: {armor:["Light armor"], weapons:[], tools:[], note:"",
      profs:{pick:[{kind:"skill"}, {kind:"tool", group:"Musical instruments"}]}},
    startingProfs: {text: "Three musical instruments of your choice", profs: {pick:[{kind:"tool", group:"Musical instruments", count:3}]}},
    features: {
      2: [
        {name:"Jack of All Trades", text:"Add half your proficiency bonus (rounded down) to any ability check that doesn't already include your proficiency bonus. (Already added to your checks, initiative and passive scores.)", halfProficiency:{abilities:"all", round:"down"}},
        {name:"Song of Rest", text:"During a short rest, allies who spend hit dice while hearing you perform regain an extra 1d6 hit points (1d8 at level 9, 1d10 at 13, 1d12 at 17)."}
      ],
      3: [{name:"Expertise", text:"Choose two skills you're proficient in: your proficiency bonus is doubled for them. They're marked with expertise on the Abilities & Skills tab.",
        profs:{pick:[{kind:"expertise", count:2}]}}],
      5: [
        {name:"Bardic Inspiration", replaces:"Bardic Inspiration", text:"Bonus action to give an ally within 60 feet a d8 inspiration die to add to one ability check, attack roll or saving throw within 10 minutes. Uses equal to your Charisma modifier (minimum 1)."},
        {name:"Font of Inspiration", text:"You regain all your Bardic Inspiration uses on a short rest as well as a long rest."}
      ],
      6: [{name:"Countercharm", text:"As an action, start a performance lasting until the end of your next turn. You and friendly creatures within 30 feet that can hear you have advantage on saves against being frightened or charmed. It ends early if you are incapacitated or silenced, or you end it."}],
      10: [
        {name:"Bardic Inspiration", replaces:"Bardic Inspiration", text:"Bonus action to give an ally within 60 feet a d10 inspiration die to add to one ability check, attack roll or saving throw within 10 minutes. Uses equal to your Charisma modifier (minimum 1)."},
        {name:"Expertise", replaces:"Expertise", text:"Choose two more skills you're proficient in (four in total): your proficiency bonus is doubled for them. They're marked with expertise on the Abilities & Skills tab.",
          profs:{pick:[{kind:"expertise", count:2}]}},
        {name:"Magical Secrets", text:"You learn two spells of your choice from any class (cantrips or spells of a level you can cast). They count as bard spells for you and are included in your spells known. You learn two more at levels 14 and 18."}
      ],
      15: [{name:"Bardic Inspiration", replaces:"Bardic Inspiration", text:"Bonus action to give an ally within 60 feet a d12 inspiration die to add to one ability check, attack roll or saving throw within 10 minutes. Uses equal to your Charisma modifier (minimum 1)."}],
      20: [{name:"Superior Inspiration", text:"When you roll initiative and have no Bardic Inspiration uses left, you regain one."}]
    }
  },
  "Cleric": {
    subclassLevel: 1, subclassLabel: "Divine Domain",
    prereq: [["wis"]], casterType: "full", spellAbility: "wis", asiLevels: STANDARD_ASI,
    // Tasha's Cauldron (p. 30), checked on 5etools' data 2026-10-29.
    variants: [
      {name:"Cantrip Versatility", adds:true, level:4, blurb:"Swap a cantrip at Ability Score Improvement levels.",
        features:{
          4: [{name:"Cantrip Versatility", text:"Whenever you reach a cleric level that gives an Ability Score Improvement (4, 8, 12, 16 and 19), you can replace one cleric cantrip you learned with another from the cleric spell list. Make the swap on the Spells tab."}]
        }},
      {name:"Harness Divine Power", adds:true, level:2, blurb:"Spend a Channel Divinity to get back a spent spell slot.",
        features:{
          2: [{name:"Harness Divine Power", text:"As a bonus action, you can spend a use of your Channel Divinity to regain one spent spell slot, of a level no higher than half your proficiency bonus (rounded up). You can do this once, twice from cleric level 6 and three times from cleric level 18, and you regain all uses when you finish a long rest. Use it from Harness Divine Power on the Vitals tab."}]
        }},
      // A swap for the domain's own 8th-level feature, whichever it has.
      {name:"Blessed Strikes", replaces:"Divine Strike or Potent Spellcasting", subclassReplaces:["Divine Strike", "Potent Spellcasting"], level:8,
        blurb:"Deal an extra 1d8 radiant damage once per turn with a cantrip or a weapon attack.",
        features:{
          8: [{name:"Blessed Strikes", text:"When a creature takes damage from one of your cantrips or weapon attacks, you can also deal 1d8 radiant damage to that creature. Once you deal this damage, you can't use this feature again until the start of your next turn. The extra die is on your weapon cards and in your damaging cantrips' lines on the Spells tab."}]
        }}
    ],
    multiclassProfs: {armor:["Light armor","Medium armor","Shields"], weapons:[], tools:[], note:""},
    features: {
      2: [{name:"Channel Divinity", saveDc:{save:"wis", ability:"wis"}, text:"Channel divine power once per short or long rest. Every cleric has Turn Undead (action: each undead within 30 feet that can see or hear you makes a WIS save or is turned for 1 minute or until it takes damage), and your domain adds another option."}],
      5: [{name:"Destroy Undead", chip:function(x){ return "CR " + (x.lv >= 17 ? "4" : x.lv >= 14 ? "3" : x.lv >= 11 ? "2" : x.lv >= 8 ? "1" : "1/2") + " or lower"; }, text:"When an undead of challenge rating 1/2 or lower fails its save against your Turn Undead, it is destroyed instantly (CR 1 at level 8, CR 2 at 11, CR 3 at 14, CR 4 at 17)."}],
      6: [{name:"Channel Divinity", replaces:"Channel Divinity", saveDc:{save:"wis", ability:"wis"}, text:"Channel divine power twice per short or long rest (three times from level 18). Every cleric has Turn Undead (action: each undead within 30 feet that can see or hear you makes a WIS save or is turned for 1 minute or until it takes damage), and your domain adds another option."}],
      10: [{name:"Divine Intervention", text:"As an action, describe the help you seek and roll percentile dice. If you roll equal to or lower than your cleric level, your deity intervenes (the DM chooses how). If it does, you can't use this again for 7 days. Otherwise you can after a long rest. From level 20 the call succeeds automatically."}]
    }
  },
  "Druid": {
    subclassLevel: 2, subclassLabel: "Druid Circle",
    prereq: [["wis"]], casterType: "full", spellAbility: "wis", asiLevels: STANDARD_ASI,
    // Tasha's Cauldron (p. 35), checked on 5etools' data 2026-10-29.
    variants: [
      {name:"Cantrip Versatility", adds:true, level:4, blurb:"Swap a cantrip at Ability Score Improvement levels.",
        features:{
          4: [{name:"Cantrip Versatility", text:"Whenever you reach a druid level that gives an Ability Score Improvement (4, 8, 12, 16 and 19), you can replace one druid cantrip you learned with another from the druid spell list. Make the swap on the Spells tab."}]
        }},
      {name:"Wild Companion", adds:true, level:2, blurb:"Spend a use of Wild Shape to cast Find Familiar, a fey that lasts a few hours.",
        features:{
          2: [{name:"Wild Companion", text:"As an action, you can spend a use of Wild Shape to cast Find Familiar without material components. The familiar is a fey instead of a beast, and it disappears after a number of hours equal to half your druid level. Summon it from Wild Shape on the Vitals tab. Its card is on the Companions tab.",
            spells:["Find Familiar"], spellKind:"free", spellLabel:"1 Wild Shape", spellCost:{resource:"wild_shape", amount:1}, spellTip:"Wild Companion: spend a use of Wild Shape to cast it without material components (from Wild Shape on the Vitals tab). The familiar is a fey and lasts half your druid level in hours."}]
        }}
    ],
    multiclassProfs: {armor:["Light armor","Medium armor","Shields"], weapons:[], tools:[], note:""},
    features: {
      2: [{name:"Wild Shape", text:"Action to turn into a beast you've seen (max CR 1/4, no flying or swimming speed) for hours equal to half your druid level. Twice per short or long rest. You use the beast's hit points. When they hit 0 you turn back."}],
      4: [{name:"Wild Shape", replaces:"Wild Shape", text:"Action to turn into a beast you've seen (max CR 1/2, no flying speed) for hours equal to half your druid level. Twice per short or long rest. You use the beast's hit points. When they hit 0 you turn back."}],
      8: [{name:"Wild Shape", replaces:"Wild Shape", text:"Action to turn into a beast you've seen (max CR 1, flying allowed) for hours equal to half your druid level. Twice per short or long rest (unlimited from level 20). You use the beast's hit points. When they hit 0 you turn back."}],
      18: [
        {name:"Timeless Body", text:"You age only 1 year for every 10 that pass."},
        {name:"Beast Spells", text:"You can cast many of your druid spells in any Wild Shape form, performing their verbal and somatic components, but you can't provide material components."}
      ],
      20: [{name:"Archdruid", text:"You can use Wild Shape an unlimited number of times. You can ignore the verbal and somatic components of your druid spells, and material components that have no cost and aren't consumed, in normal and beast form."}]
    }
  },
  "Fighter": {
    subclassLevel: 3, subclassLabel: "Martial Archetype",
    fightingStyle: {level:1, options:["Archery","Defense","Dueling","Great Weapon Fighting","Protection","Two-Weapon Fighting",
      "Blind Fighting","Interception","Superior Technique","Thrown Weapon Fighting","Unarmed Fighting"]},
    prereq: [["str"], ["dex"]], casterType: null, asiLevels: [4, 6, 8, 12, 14, 16, 19],
    // Tasha's Cauldron (p. 42), checked on 5etools' data 2026-11-16.
    variants: [
      {name:"Martial Versatility", adds:true, level:4, blurb:"Swap a fighting style or a maneuver at Ability Score Improvement levels.",
        features:{
          4: [{name:"Martial Versatility", text:"Whenever you reach a fighter level that gives an Ability Score Improvement (4, 6, 8, 12, 14, 16 and 19), you can do one of these: replace a fighting style you know with another one fighters can take, or, if you know Battle Master maneuvers, replace one maneuver you know with another. Change your style with the Change button on its Fighting Style feature here on the Features tab. Swap a maneuver on the Maneuvers card."}]
        }}
    ],
    multiclassProfs: {armor:["Light armor","Medium armor","Shields"], weapons:["Simple weapons","Martial weapons"], tools:[], note:""},
    features: {
      2: [{name:"Action Surge", text:"Once per short or long rest, take one additional action on your turn, e.g. to attack again or cast a second spell with an action."}],
      5: [{name:"Extra Attack", text:"When you take the Attack action, you attack twice instead of once."}],
      9: [{name:"Indomitable", text:"You can reroll a saving throw that you fail, and you must use the new roll. Once per long rest (twice from level 13, three times from level 17)."}],
      11: [{name:"Extra Attack", replaces:"Extra Attack", text:"When you take the Attack action, you attack three times instead of once."}],
      17: [{name:"Action Surge", replaces:"Action Surge", text:"Twice per short or long rest, take one additional action on your turn, but only once on the same turn."}],
      20: [{name:"Extra Attack", replaces:"Extra Attack", text:"When you take the Attack action, you attack four times instead of once."}]
    }
  },
  // Spikael's homebrew class (books/Gunslinger.pdf). The PDF names no
  // multiclass requirement or proficiencies: DEX 13 was agreed with the
  // user, and the multiclass proficiencies are the class's own armor and
  // weapons.
  "Gunslinger": {
    subclassLevel: 1, subclassLabel: "Gunslinger Subclass",
    prereq: [["dex"]], casterType: null, asiLevels: STANDARD_ASI,
    multiclassProfs: {armor:["Light armor"], weapons:["Simple weapons","Firearms"], tools:[], note:""},
    startingProfs: {text: "One type of artisan's tools", profs: {pick:[{kind:"tool", group:"Artisan's tools"}]}},
    features: {
      2: [{name:"Master of Arms", text:"You gain proficiency with firearms, and your firearms can't misfire. Once per turn, you can reload your firearms as a free action."}],
      3: [{name:"Take Aim", text:"As a bonus action, give yourself advantage on your next attack roll this turn. You can only do this if you haven't moved during this turn, and afterwards your speed is 0 until the end of the turn."}],
      5: [{name:"Extra Attack", text:"You can attack twice, instead of once, whenever you take the Attack action on your turn."}],
      6: [{name:"Handy Bulletsmith", text:"When you craft your own ammunition, you can also make poisoned, net or smoke rounds. You also craft 10 more rounds at a time."}],
      9: [{name:"Quick Patch", text:"As a bonus action on your turn, patch up yourself or an ally. The target regains 1d8 + your Wisdom modifier hit points. It only works on a creature that has less than half its hit points left, and only once per creature per long rest."}],
      11: [{name:"Elemental Bulletsmith", text:"When you craft your own ammunition, you can also make elemental rounds. When you load one into your firearm, choose its damage type: cold, fire, acid, poison, thunder or lightning. You also craft 10 more rounds at a time."}],
      13: [{name:"Willpower", text:"When you fail a saving throw, you can replace your roll with your Wisdom score. Once you do, you can't again until you finish a long rest."}],
      15: [{name:"Honed Instinct", sense:"Blindsight 10 ft", text:"You gain blindsight out to 10 feet. When you make a Wisdom (Perception) check, you can skip the roll and use your Wisdom score in its place. Once you do, you can't again until you finish a long rest."}],
      17: [{name:"Occult Bulletsmith", text:"When you craft ammunition, you can instead make a spell round from a spell scroll, which is used up. After the usual time and cost, you get 1 spell round of that scroll's spell, and no other rounds from that batch. Firing it casts the spell, with Dexterity as your spellcasting ability."}],
      20: [{name:"Master of the Barrel", text:"When you roll 9 or lower on an attack roll with a firearm, you can treat the roll as a 10. Your rounds also stop having types, apart from spell rounds: whenever you load a round, choose what type it is."}]
    }
  },
  "Monk": {
    subclassLevel: 3, subclassLabel: "Monastic Tradition",
    prereq: [["dex", "wis"]], casterType: null, asiLevels: STANDARD_ASI,
    // Tasha's Cauldron (pp. 48 to 49), checked on 5etools' data 2026-10-29.
    variants: [
      {name:"Dedicated Weapon", adds:true, level:2, blurb:"Count one weapon of your choice as a monk weapon, chosen after a rest.",
        features:{
          2: [{name:"Dedicated Weapon", text:"You can use other weapons as monk weapons, not just simple melee weapons and shortswords. Whenever you finish a short or long rest, you can touch one weapon, focus your ki on it, and count it as a monk weapon until you use this feature again. It must be a simple or martial weapon you're proficient with, without the heavy or special property. Choose it from the weapon's ⋯ menu on the Inventory tab."}]
        }},
      {name:"Ki-Fueled Attack", adds:true, level:3, blurb:"A bonus action attack after you spend ki as part of your action.",
        features:{
          3: [{name:"Ki-Fueled Attack", remind:{when:"bonus", line:"After you spend ki as part of your action, one unarmed strike or monk weapon attack"}, text:"If you spend 1 ki point or more as part of your action on your turn, you can make one attack with an unarmed strike or a monk weapon as a bonus action before the end of the turn."}]
        }},
      {name:"Quickened Healing", adds:true, level:4, blurb:"Spend 2 ki to heal a Martial Arts die plus your proficiency bonus.",
        features:{
          4: [{name:"Quickened Healing", text:"As an action, you can spend 2 ki points and roll a Martial Arts die. You regain hit points equal to the number rolled plus your proficiency bonus. Heal from Ki Points on the Vitals tab."}]
        }},
      {name:"Focused Aim", adds:true, level:5, blurb:"Spend 1 to 3 ki after a miss to add 2 to the attack roll for each.",
        features:{
          5: [{name:"Focused Aim", text:"When you miss with an attack roll, you can spend 1 to 3 ki points to add 2 to the roll for each ki point you spend, which can turn the miss into a hit. After you roll an attack, the dice tray offers it."}]
        }}
    ],
    multiclassProfs: {armor:[], weapons:["Simple weapons","Shortswords"], tools:[], note:""},
    startingProfs: {text: "One type of artisan's tools or musical instrument", profs: {pick:[{kind:"tool", kinds:["Artisan's tools","Musical instruments"]}]}},
    features: {
      2: [
        {name:"Ki", text:"You have ki points equal to your monk level, regained on a short or long rest. Spend 1 ki for: Flurry of Blows (two unarmed strikes as a bonus action), Patient Defense (Dodge as a bonus action) or Step of the Wind (Disengage or Dash as a bonus action, jump distance doubled). Save DC = 8 + proficiency + WIS.", saveDc:{save:"", ability:"wis"}},
        {name:"Unarmored Movement", text:"Your speed increases by 10 feet while you wear no armor and no shield. (Added to your speed while that's true.)", speed:10, speedWhen:"unarmored"}
      ],
      3: [{name:"Deflect Missiles", remind:{when:"reaction", line:"Cut a ranged weapon hit's damage (its roll is on the unarmed strike card)"}, text:"Reaction when hit by a ranged weapon attack: reduce the damage by 1d10 + DEX modifier + monk level. If that reduces it to 0 you can catch it and spend 1 ki to throw it back."}],
      4: [{name:"Slow Fall", remind:{when:"reaction", line:"When you fall, take 5 less damage for each monk level"}, text:"Reaction when you fall: reduce the falling damage by five times your monk level.", chip:function(x){ return "Reduces falls by " + 5 * x.lv; }}],
      5: [
        {name:"Extra Attack", text:"When you take the Attack action, you attack twice instead of once."},
        {name:"Stunning Strike", text:"When you hit with a melee weapon attack, spend 1 ki: the target must make a Constitution save or be stunned until the end of your next turn.", saveDc:{save:"con", ability:"wis"}},
        {name:"Martial Arts", replaces:"Martial Arts", remind:{when:"bonus", line:"An unarmed strike after you Attack with an unarmed strike or a monk weapon"}, text:"Use DEX instead of STR for unarmed strikes and monk weapons, which deal 1d6 damage. When you take the Attack action with them, you can make one unarmed strike as a bonus action."}
      ],
      6: [
        {name:"Ki-Empowered Strikes", text:"Your unarmed strikes count as magical for overcoming resistance and immunity to nonmagical attacks and damage."},
        {name:"Unarmored Movement", replaces:"Unarmored Movement", text:"Your speed increases by 15 feet while you wear no armor and no shield. (Added to your speed while that's true.)", speed:5, speedWhen:"unarmored"}
      ],
      7: [
        {name:"Evasion", text:"When an effect lets you make a DEX save to take half damage, you take no damage on a success and half on a failure.", saveNote:{abilities:["dex"], text:"When a Dexterity save would halve the damage, you take none on a success and half on a failure"}},
        {name:"Stillness of Mind", text:"As an action, end one effect on yourself that is causing you to be charmed or frightened."}
      ],
      9: [{name:"Unarmored Movement", replaces:"Unarmored Movement", remind:{when:"always", line:"On your turn, move along walls and across liquids without falling"}, text:"Your speed increases by 15 feet while you wear no armor and no shield. (Added to your speed while that's true.) You can also move along vertical surfaces and across liquids on your turn without falling during the move."}],
      10: [
        {name:"Purity of Body", text:"You are immune to disease and poison.", immune:["poison", "disease"], conditionImmune:["poisoned"]},
        {name:"Unarmored Movement", replaces:"Unarmored Movement", remind:{when:"always", line:"On your turn, move along walls and across liquids without falling"}, text:"Your speed increases by 20 feet while you wear no armor and no shield. (Added to your speed while that's true.) You can also move along vertical surfaces and across liquids on your turn without falling during the move.", speed:5, speedWhen:"unarmored"}
      ],
      11: [{name:"Martial Arts", replaces:"Martial Arts", remind:{when:"bonus", line:"An unarmed strike after you Attack with an unarmed strike or a monk weapon"}, text:"Use DEX instead of STR for unarmed strikes and monk weapons, which deal 1d8 damage. When you take the Attack action with them, you can make one unarmed strike as a bonus action."}],
      13: [{name:"Tongue of the Sun and Moon", remind:{when:"always", line:"You understand all spoken languages, and anyone with a language understands you"}, text:"You understand all spoken languages, and any creature that understands a language can understand what you say."}],
      14: [
        {name:"Diamond Soul", text:"You gain proficiency in all saving throws (already applied to your saves). When you fail a saving throw, you can spend 1 ki to reroll it and take the second result.", grants:{savingThrows:["str","dex","con","int","wis","cha"]}},
        {name:"Unarmored Movement", replaces:"Unarmored Movement", remind:{when:"always", line:"On your turn, move along walls and across liquids without falling"}, text:"Your speed increases by 25 feet while you wear no armor and no shield. (Added to your speed while that's true.) You can also move along vertical surfaces and across liquids on your turn without falling during the move.", speed:5, speedWhen:"unarmored"}
      ],
      15: [{name:"Timeless Body", remind:{when:"always", line:"You need no food or water, and magic can't age you"}, text:"You suffer none of the frailty of old age and can't be aged magically, but still die of old age. You no longer need food or water."}],
      17: [{name:"Martial Arts", replaces:"Martial Arts", remind:{when:"bonus", line:"An unarmed strike after you Attack with an unarmed strike or a monk weapon"}, text:"Use DEX instead of STR for unarmed strikes and monk weapons, which deal 1d10 damage. When you take the Attack action with them, you can make one unarmed strike as a bonus action."}],
      18: [
        {name:"Empty Body", text:"As an action, spend 4 ki to become invisible for 1 minute, with resistance to all damage except force. Or spend 8 ki to cast Astral Projection on yourself only, without material components.", spells:["Astral Projection"], spellKind:"free", spellLabel:"8 ki", spellCost:{resource:"ki", amount:8}, spellTip:"Empty Body: spend 8 ki to cast it on yourself only, without material components."},
        {name:"Unarmored Movement", replaces:"Unarmored Movement", remind:{when:"always", line:"On your turn, move along walls and across liquids without falling"}, text:"Your speed increases by 30 feet while you wear no armor and no shield. (Added to your speed while that's true.) You can also move along vertical surfaces and across liquids on your turn without falling during the move.", speed:5, speedWhen:"unarmored"}
      ],
      20: [{name:"Perfect Self", text:"When you roll initiative and have no ki points left, you regain 4 ki points."}]
    }
  },
  "Paladin": {
    subclassLevel: 3, subclassLabel: "Sacred Oath",
    fightingStyle: {level:2, options:["Defense","Dueling","Great Weapon Fighting","Protection","Blessed Warrior","Blind Fighting","Interception"]},
    prereq: [["str", "cha"]], casterType: "half", spellAbility: "cha", asiLevels: STANDARD_ASI,
    // Tasha's Cauldron (p. 52), checked on 5etools' data 2026-10-29
    // (Martial Versatility 2026-11-16).
    variants: [
      {name:"Martial Versatility", adds:true, level:4, blurb:"Swap a fighting style at Ability Score Improvement levels.",
        features:{
          4: [{name:"Martial Versatility", text:"Whenever you reach a paladin level that gives an Ability Score Improvement (4, 8, 12, 16 and 19), you can replace a fighting style you know with another one paladins can take. Change your style with the Change button on its Fighting Style feature here on the Features tab."}]
        }},
      {name:"Harness Divine Power", adds:true, level:3, blurb:"Spend a Channel Divinity to get back a spent spell slot.",
        features:{
          3: [{name:"Harness Divine Power", text:"As a bonus action, you can spend a use of your Channel Divinity to regain one spent spell slot, of a level no higher than half your proficiency bonus (rounded up). You can do this once, twice from paladin level 7 and three times from paladin level 15, and you regain all uses when you finish a long rest. Use it from Harness Divine Power on the Vitals tab."}]
        }}
    ],
    multiclassProfs: {armor:["Light armor","Medium armor","Shields"], weapons:["Simple weapons","Martial weapons"], tools:[], note:""},
    features: {
      2: [
        {name:"Fighting Style", text:"Adopt a fighting style: Defense (+1 AC in armor), Dueling (+2 damage with a one-handed weapon and nothing in the other hand), Great Weapon Fighting (reroll 1s and 2s on two-handed damage) or Protection (impose disadvantage on an attack against an ally next to you)."},
        {name:"Spellcasting", text:"You can now cast paladin spells using Charisma. Each day you prepare Charisma modifier + half your paladin level (rounded down, at least one) spells from the paladin list, changing them after a long rest."},
        {name:"Divine Smite", text:"When you hit with a melee weapon attack, spend a spell slot to deal an extra 2d8 radiant damage, +1d8 per slot level above 1st (to a maximum of 5d8), and +1d8 against undead or fiends (to a maximum of 6d8). Use it from the button on your melee weapon's card."}
      ],
      3: [{name:"Divine Health", text:"You are immune to disease.", immune:["disease"]}],
      5: [{name:"Extra Attack", text:"When you take the Attack action, you attack twice instead of once."}],
      6: [{name:"Aura of Protection", remind:{when:"always", line:"Friends in your aura add your CHA modifier to their saves, while you're conscious"}, text:"While you're conscious, whenever you or a friendly creature within 10 feet of you makes a saving throw, it gains a bonus equal to your CHA modifier (minimum +1). It's already added to your own saves. The range becomes 30 feet at level 18.", saveBonus:"cha", chip:function(x){ return "+" + Math.max(1, x.mods.cha) + " within " + (x.lv >= 18 ? 30 : 10) + " ft"; }}],
      10: [{name:"Aura of Courage", remind:{when:"always", line:"Friends in your aura can't be frightened, while you're conscious"}, text:"While you're conscious, you and friendly creatures within 10 feet of you can't be frightened. The range becomes 30 feet at level 18.", conditionImmune:["frightened"], chip:function(x){ return "Within " + (x.lv >= 18 ? 30 : 10) + " ft"; }}],
      11: [{name:"Improved Divine Smite", text:"Whenever you hit a creature with a melee weapon, it takes an extra 1d8 radiant damage. This stacks with Divine Smite."}],
      14: [{name:"Cleansing Touch", text:"As an action, end one spell on yourself or on a willing creature you touch. Uses equal to your CHA modifier (minimum 1) per long rest."}]
    }
  },
  "Ranger": {
    subclassLevel: 3, subclassLabel: "Ranger Archetype",
    fightingStyle: {level:2, options:["Archery","Defense","Dueling","Two-Weapon Fighting","Blind Fighting","Druidic Warrior","Thrown Weapon Fighting"]},
    prereq: [["dex", "wis"]], casterType: "half", spellAbility: "wis", asiLevels: STANDARD_ASI,
    variants: [
      // Martial Versatility: Tasha's Cauldron (p. 57), checked on 5etools' data 2026-11-16.
      {name:"Martial Versatility", adds:true, level:4, blurb:"Swap a fighting style at Ability Score Improvement levels.",
        features:{
          4: [{name:"Martial Versatility", text:"Whenever you reach a ranger level that gives an Ability Score Improvement (4, 8, 12, 16 and 19), you can replace a fighting style you know with another one rangers can take. Change your style with the Change button on its Fighting Style feature here on the Features tab."}]
        }},
      {name:"Favored Foe", replaces:"Favored Enemy", blurb:"Mark a creature you hit and deal extra damage to it each turn, instead of studying set kinds of enemies.",
        features:{
          1: [{name:"Favored Foe", text:"When you hit a creature with an attack roll, you can mark it as your favored enemy for 1 minute or until you lose concentration (as if concentrating on a spell). The first time on each of your turns that you hit it and deal damage, including when you mark it, you deal an extra 1d4 damage. You can mark a creature a number of times equal to your proficiency bonus, regained on a long rest. The extra damage is 1d4, 1d6 from ranger level 6 and 1d8 from level 14."}],
          6: [{name:"Favored Foe", replaces:"Favored Foe", text:"When you hit a creature with an attack roll, you can mark it as your favored enemy for 1 minute or until you lose concentration (as if concentrating on a spell). The first time on each of your turns that you hit it and deal damage, including when you mark it, you deal an extra 1d6 damage. You can mark a creature a number of times equal to your proficiency bonus, regained on a long rest. The extra damage is 1d4, 1d6 from ranger level 6 and 1d8 from level 14."}],
          14: [{name:"Favored Foe", replaces:"Favored Foe", text:"When you hit a creature with an attack roll, you can mark it as your favored enemy for 1 minute or until you lose concentration (as if concentrating on a spell). The first time on each of your turns that you hit it and deal damage, including when you mark it, you deal an extra 1d8 damage. You can mark a creature a number of times equal to your proficiency bonus, regained on a long rest. The extra damage is 1d4, 1d6 from ranger level 6 and 1d8 from level 14."}]
        }},
      {name:"Deft Explorer", replaces:"Natural Explorer", blurb:"Expertise in a skill and two languages now, more speed at level 6 and a way to shrug off weariness at 10, instead of favored terrains.",
        features:{
          1: [{name:"Deft Explorer", text:"Canny: your proficiency bonus is doubled for one skill you're proficient in, and you learn two languages of your choice. You gain Roving at ranger level 6 and Tireless at level 10.", profs:{pick:[{kind:"expertise"}, {kind:"language", count:2}]}}],
          6: [{name:"Deft Explorer", replaces:"Deft Explorer", text:"Canny: your proficiency bonus is doubled for one skill you're proficient in, and you learn two languages of your choice. Roving: your walking speed increases by 5 feet, and you have a climbing speed and a swimming speed equal to your walking speed. You gain Tireless at ranger level 10.", walkSpeed:5, speeds:[{type:"climb", value:"walk"}, {type:"swim", value:"walk"}]}],
          10: [{name:"Deft Explorer", replaces:"Deft Explorer", text:"Canny: your proficiency bonus is doubled for one skill you're proficient in, and you learn two languages of your choice. Roving: your walking speed increases by 5 feet, and you have a climbing speed and a swimming speed equal to your walking speed. Tireless: as an action, give yourself temporary hit points equal to 1d8 + your WIS modifier (minimum 1), a number of times equal to your proficiency bonus per long rest. Finishing a short rest also lowers your exhaustion level by 1.", walkSpeed:5, speeds:[{type:"climb", value:"walk"}, {type:"swim", value:"walk"}]}]
        }},
      // Checked against Tasha's Cauldron (p. 56) on 5etools' data 2026-10-29.
      {name:"Primal Awareness", replaces:"Primeval Awareness", level:3, blurb:"Always know Speak with Animals, and more nature spells as you level, each free once per long rest, instead of spending spell slots to sense creature types.",
        features:{
          3: [{name:"Primal Awareness", text:"You always know Speak with Animals. It doesn't count against your ranger spells known. You can cast it once without a spell slot, and you get that free cast back when you finish a long rest. You can also cast it with a spell slot as normal. You learn Beast Sense at ranger level 5, Speak with Plants at 9, Locate Creature at 13 and Commune with Nature at 17.", spells:["Speak with Animals"], spellKind:"known", spellLabel:"Free 1/long rest", spellTip:"Primal Awareness: always known. Cast it once per long rest without a spell slot (counter on Vitals), or with a spell slot."}],
          5: [{name:"Primal Awareness", replaces:"Primal Awareness", text:"You always know Speak with Animals and Beast Sense. They don't count against your ranger spells known. You can cast each of them once without a spell slot, and you get those free casts back when you finish a long rest. You can also cast them with a spell slot as normal. You learn Speak with Plants at ranger level 9, Locate Creature at 13 and Commune with Nature at 17.", spells:["Speak with Animals","Beast Sense"], spellKind:"known", spellLabel:"Free 1/long rest", spellTip:"Primal Awareness: always known. Cast it once per long rest without a spell slot (counter on Vitals), or with a spell slot."}],
          9: [{name:"Primal Awareness", replaces:"Primal Awareness", text:"You always know Speak with Animals, Beast Sense and Speak with Plants. They don't count against your ranger spells known. You can cast each of them once without a spell slot, and you get those free casts back when you finish a long rest. You can also cast them with a spell slot as normal. You learn Locate Creature at ranger level 13 and Commune with Nature at 17.", spells:["Speak with Animals","Beast Sense","Speak with Plants"], spellKind:"known", spellLabel:"Free 1/long rest", spellTip:"Primal Awareness: always known. Cast it once per long rest without a spell slot (counter on Vitals), or with a spell slot."}],
          13: [{name:"Primal Awareness", replaces:"Primal Awareness", text:"You always know Speak with Animals, Beast Sense, Speak with Plants and Locate Creature. They don't count against your ranger spells known. You can cast each of them once without a spell slot, and you get those free casts back when you finish a long rest. You can also cast them with a spell slot as normal. You learn Commune with Nature at ranger level 17.", spells:["Speak with Animals","Beast Sense","Speak with Plants","Locate Creature"], spellKind:"known", spellLabel:"Free 1/long rest", spellTip:"Primal Awareness: always known. Cast it once per long rest without a spell slot (counter on Vitals), or with a spell slot."}],
          17: [{name:"Primal Awareness", replaces:"Primal Awareness", text:"You always know Speak with Animals, Beast Sense, Speak with Plants, Locate Creature and Commune with Nature. They don't count against your ranger spells known. You can cast each of them once without a spell slot, and you get those free casts back when you finish a long rest. You can also cast them with a spell slot as normal.", spells:["Speak with Animals","Beast Sense","Speak with Plants","Locate Creature","Commune with Nature"], spellKind:"known", spellLabel:"Free 1/long rest", spellTip:"Primal Awareness: always known. Cast it once per long rest without a spell slot (counter on Vitals), or with a spell slot."}]
        }},
      // Tasha's Cauldron (p. 57), checked on 5etools' data 2026-10-29.
      {name:"Nature's Veil", replaces:"Hide in Plain Sight", level:10, blurb:"Turn invisible until the start of your next turn as a bonus action, a few times a day, instead of camouflaging yourself for a minute.",
        features:{
          10: [{name:"Nature's Veil", text:"As a bonus action, you magically turn invisible, along with everything you're wearing or carrying, until the start of your next turn. You can do this a number of times equal to your proficiency bonus, and you regain all uses when you finish a long rest. Turn invisible from the Active effects card on the Vitals tab."}]
        }}
    ],
    multiclassProfs: {armor:["Light armor","Medium armor","Shields"], weapons:["Simple weapons","Martial weapons"], tools:[], note:"",
      profs:{pick:[{kind:"skill", label:"Gain proficiency in one skill from the ranger's list", options:["Animal Handling","Athletics","Insight","Investigation","Nature","Perception","Stealth","Survival"]}]}},
    features: {
      2: [
        {name:"Fighting Style", text:"Adopt a fighting style: Archery (+2 to ranged weapon attacks), Defense (+1 AC in armor), Dueling (+2 damage one-handed) or Two-Weapon Fighting (add your modifier to the off-hand attack's damage)."},
        {name:"Spellcasting", text:"You can now cast ranger spells using Wisdom. You know two 1st-level ranger spells and learn more as you level. Whenever you gain a ranger level, you can replace one ranger spell you know with another from the ranger spell list, of a level you have spell slots for. Make the swap on the Spells tab."}
      ],
      3: [{name:"Primeval Awareness", text:"Spend a spell slot to sense for 1 minute per slot level whether aberrations, celestials, dragons, elementals, fey, fiends or undead are within 1 mile (6 in your favored terrain)."}],
      5: [{name:"Extra Attack", text:"When you take the Attack action, you attack twice instead of once."}],
      6: [
        {name:"Favored Enemy", advantage:{on:"skill", skills:["Survival","Arcana","History","Nature","Religion"], when:"to track your favored enemies or recall information about them"}, replaces:"Favored Enemy", text:"Your favored enemies (each a type of creature, or two humanoid races): you have advantage on WIS (Survival) checks to track them and INT checks to recall information about them, and you learn a language each speaks, if they speak one. You choose your second now and a third at level 14.", profs:favoredEnemyProfs("Choose a second favored enemy")},
        {name:"Natural Explorer", replaces:"Natural Explorer", text:"Your favored terrains. Travelling through one for an hour or more: difficult terrain doesn't slow your group, you can't become lost except by magic, you stay alert while doing other activities, you can move stealthily alone at a normal pace, you find twice as much food, and you learn more when tracking. Your proficiency bonus is doubled for INT and WIS checks about them that use a skill you're proficient in. You choose your second now and a third at level 10.", profs:favoredTerrainProfs("Choose a second favored terrain")}
      ],
      8: [{name:"Land's Stride", saveNote:{abilities:["str","dex","con","int","wis","cha"], text:"Advantage on saves against plants magically created or manipulated to impede movement, like Entangle."}, text:"Moving through nonmagical difficult terrain costs you no extra movement, and you can pass through nonmagical plants without being slowed or harmed by thorns, spines or similar hazards. You have advantage on saves against plants that are magically created or manipulated to impede movement."}],
      10: [
        {name:"Natural Explorer", replaces:"Natural Explorer", text:"Your favored terrains. Travelling through one for an hour or more: difficult terrain doesn't slow your group, you can't become lost except by magic, you stay alert while doing other activities, you can move stealthily alone at a normal pace, you find twice as much food, and you learn more when tracking. Your proficiency bonus is doubled for INT and WIS checks about them that use a skill you're proficient in. You choose your third now.", profs:favoredTerrainProfs("Choose a third favored terrain")},
        {name:"Hide in Plain Sight", text:"Spend 1 minute creating camouflage against a solid surface. While you stay there without moving or taking actions or reactions, you have +10 to DEX (Stealth) checks. Once you do, you must camouflage yourself again."}
      ],
      14: [
        {name:"Favored Enemy", advantage:{on:"skill", skills:["Survival","Arcana","History","Nature","Religion"], when:"to track your favored enemies or recall information about them"}, replaces:"Favored Enemy", text:"Your favored enemies (each a type of creature, or two humanoid races): you have advantage on WIS (Survival) checks to track them and INT checks to recall information about them, and you learn a language each speaks, if they speak one. You choose your third now.", profs:favoredEnemyProfs("Choose a third favored enemy")},
        {name:"Vanish", remind:{when:"bonus", line:"Take the Hide action, and you can't be tracked except by magic"}, text:"You can take the Hide action as a bonus action, and you can't be tracked by nonmagical means unless you choose to leave a trail."}
      ],
      18: [{name:"Feral Senses", sense:"Feral Senses 30 ft", text:"Attacking a creature you can't see doesn't give you disadvantage, and you know where any invisible creature within 30 feet of you is, as long as it isn't hidden from you and you aren't blinded or deafened."}],
      20: [{name:"Foe Slayer", chip:function(x){ return "+" + x.mods.wis + " attack or damage"; }, text:"Once on each of your turns, you can add your WIS modifier to the attack roll or the damage roll of an attack against one of your favored enemies, choosing before or after the roll but before its effects."}]
    }
  },
  "Rogue": {
    subclassLevel: 3, subclassLabel: "Roguish Archetype",
    prereq: [["dex"]], casterType: null, asiLevels: [4, 8, 10, 12, 16, 19],
    variants: [
      // Checked against Tasha's Cauldron (p. 62) on 5etools' data 2026-10-29.
      {name:"Steady Aim", adds:true, level:3, blurb:"A bonus action that gives you advantage on your next attack roll this turn, if you haven't moved.",
        features:{
          3: [{name:"Steady Aim", text:"As a bonus action, give yourself advantage on your next attack roll this turn. You can only do this if you haven't moved during this turn, and afterwards your speed is 0 until the end of the turn. Take aim from the Active effects card on the Vitals tab."}]
        }}
    ],
    multiclassProfs: {armor:["Light armor"], weapons:[], tools:["Thieves' tools"], note:"",
      profs:{pick:[{kind:"skill", label:"Gain proficiency in one skill from the rogue's list", options:["Acrobatics","Athletics","Deception","Insight","Intimidation","Investigation","Perception","Performance","Persuasion","Sleight of Hand","Stealth"]},
        {kind:"expertise", count:2, tools:["Thieves' tools"]}]}},
    features: {
      2: [{name:"Cunning Action", remind:{when:"bonus", line:"Dash, Disengage or Hide"}, text:"You can Dash, Disengage or Hide as a bonus action on each of your turns."}],
      3: [{name:"Sneak Attack", replaces:"Sneak Attack", text:"Once per turn, deal an extra 2d6 damage to a creature you hit with a finesse or ranged weapon if you have advantage on the attack roll, or if another enemy of the target is within 5 feet of it (and you don't have disadvantage)."}],
      5: [
        {name:"Sneak Attack", replaces:"Sneak Attack", text:"Once per turn, deal an extra 3d6 damage to a creature you hit with a finesse or ranged weapon if you have advantage on the attack roll, or if another enemy of the target is within 5 feet of it (and you don't have disadvantage)."},
        {name:"Uncanny Dodge", remind:{when:"reaction", line:"Halve the damage when an attacker you can see hits you"}, text:"Reaction when an attacker you can see hits you: halve the attack's damage."}
      ],
      6: [{name:"Expertise", replaces:"Expertise", text:"Your proficiency bonus is doubled for four of your skill proficiencies (or three and thieves' tools): the two from level 1 plus two more you choose now. They're marked with expertise on the Abilities & Skills tab.",
        profs:{pick:[{kind:"expertise", count:2, tools:["Thieves' tools"]}]}}],
      7: [
        {name:"Sneak Attack", replaces:"Sneak Attack", text:"Once per turn, deal an extra 4d6 damage to a creature you hit with a finesse or ranged weapon if you have advantage on the attack roll, or if another enemy of the target is within 5 feet of it (and you don't have disadvantage)."},
        {name:"Evasion", text:"When an effect lets you make a DEX save to take half damage, you take no damage on a success and half on a failure.", saveNote:{abilities:["dex"], text:"When a Dexterity save would halve the damage, you take none on a success and half on a failure"}}
      ],
      9: [{name:"Sneak Attack", replaces:"Sneak Attack", text:"Once per turn, deal an extra 5d6 damage to a creature you hit with a finesse or ranged weapon if you have advantage on the attack roll, or if another enemy of the target is within 5 feet of it (and you don't have disadvantage)."}],
      11: [
        {name:"Sneak Attack", replaces:"Sneak Attack", text:"Once per turn, deal an extra 6d6 damage to a creature you hit with a finesse or ranged weapon if you have advantage on the attack roll, or if another enemy of the target is within 5 feet of it (and you don't have disadvantage)."},
        {name:"Reliable Talent", text:"Whenever you make an ability check that uses your proficiency bonus, you can treat a d20 roll of 9 or lower as a 10."}
      ],
      13: [{name:"Sneak Attack", replaces:"Sneak Attack", text:"Once per turn, deal an extra 7d6 damage to a creature you hit with a finesse or ranged weapon if you have advantage on the attack roll, or if another enemy of the target is within 5 feet of it (and you don't have disadvantage)."}],
      14: [{name:"Blindsense", text:"If you can hear, you know the location of any hidden or invisible creature within 10 feet of you.", sense:"Blindsense 10 ft"}],
      15: [
        {name:"Sneak Attack", replaces:"Sneak Attack", text:"Once per turn, deal an extra 8d6 damage to a creature you hit with a finesse or ranged weapon if you have advantage on the attack roll, or if another enemy of the target is within 5 feet of it (and you don't have disadvantage)."},
        {name:"Slippery Mind", text:"You gain proficiency in Wisdom saving throws (already applied to your saves).", grants:{savingThrows:["wis"]}}
      ],
      17: [{name:"Sneak Attack", replaces:"Sneak Attack", text:"Once per turn, deal an extra 9d6 damage to a creature you hit with a finesse or ranged weapon if you have advantage on the attack roll, or if another enemy of the target is within 5 feet of it (and you don't have disadvantage)."}],
      18: [{name:"Elusive", remind:{when:"always", line:"No attack roll has advantage against you while you aren't incapacitated"}, text:"While you aren't incapacitated, no attack roll has advantage against you."}],
      19: [{name:"Sneak Attack", replaces:"Sneak Attack", text:"Once per turn, deal an extra 10d6 damage to a creature you hit with a finesse or ranged weapon if you have advantage on the attack roll, or if another enemy of the target is within 5 feet of it (and you don't have disadvantage)."}],
      20: [{name:"Stroke of Luck", text:"If your attack misses a target within range, you can turn the miss into a hit, or if you fail an ability check, you can treat the d20 roll as a 20. Once per short or long rest."}]
    }
  },
  "Sorcerer": {
    subclassLevel: 1, subclassLabel: "Sorcerous Origin",
    prereq: [["cha"]], casterType: "full", spellAbility: "cha", asiLevels: STANDARD_ASI,
    // Tasha's Cauldron (p. 65), checked on 5etools' data 2026-10-29.
    variants: [
      {name:"Sorcerous Versatility", adds:true, level:4, blurb:"Swap a Metamagic option or a cantrip at Ability Score Improvement levels.",
        features:{
          4: [{name:"Sorcerous Versatility", text:"Whenever you reach a sorcerer level that gives an Ability Score Improvement (4, 8, 12, 16 and 19), you can do one of these: replace one of your Metamagic options with another one you can take, or replace one sorcerer cantrip you learned with another from the sorcerer spell list. Swap a Metamagic option on the Metamagic card of the Features tab, and the cantrip on the Spells tab."}]
        }},
      {name:"Magical Guidance", adds:true, level:5, blurb:"Spend 1 sorcery point to reroll a failed ability check.",
        features:{
          5: [{name:"Magical Guidance", text:"When you make an ability check that fails, you can spend 1 sorcery point to reroll the d20, and you must use the new roll. After you roll a check, the dice tray offers it."}]
        }}
    ],
    multiclassProfs: {armor:[], weapons:[], tools:[], note:""},
    features: {
      2: [{name:"Font of Magic", text:"You have sorcery points equal to your sorcerer level, regained on a long rest. As a bonus action, expend a spell slot to gain points equal to its level, or spend points to create a slot: 1st (2 points), 2nd (3), 3rd (5), 4th (6) or 5th (7). Created slots vanish on a long rest. Trade slots, by your Sorcery Points on Vitals, does both."}],
      3: [{name:"Metamagic", text:"You learn two Metamagic options (a third at level 10, a fourth at 17), fuelled by sorcery points: ways to twist your spells, such as Quickened Spell (cast as a bonus action) or Twinned Spell (a second target). You can use one per spell, but Empowered and Seeking can be added to another. The level-up asks you to pick them, and the Metamagic card on the Features & Feats tab lists them with their costs."}],
      10: [{name:"Metamagic", replaces:"Metamagic", text:"You know three Metamagic options (a fourth at level 17), fuelled by sorcery points. The level-up asks you to pick the new one, and the Metamagic card on the Features & Feats tab lists them with their costs."}],
      17: [{name:"Metamagic", replaces:"Metamagic", text:"You know four Metamagic options, fuelled by sorcery points. The level-up asks you to pick the new one, and the Metamagic card on the Features & Feats tab lists them with their costs."}],
      20: [{name:"Sorcerous Restoration", text:"You regain 4 expended sorcery points whenever you finish a short rest."}]
    }
  },
  "Warlock": {
    subclassLevel: 1, subclassLabel: "Otherworldly Patron",
    prereq: [["cha"]], casterType: "pact", spellAbility: "cha", asiLevels: STANDARD_ASI,
    // Tasha's Cauldron (p. 71), checked on 5etools' data 2026-11-16.
    variants: [
      {name:"Eldritch Versatility", adds:true, level:4, blurb:"Swap a cantrip, your Pact Boon or a Mystic Arcanum spell at Ability Score Improvement levels.",
        features:{
          4: [{name:"Eldritch Versatility", text:"Whenever you reach a warlock level that gives an Ability Score Improvement (4, 8, 12, 16 and 19), you can do one of these: replace one warlock cantrip you learned with another from the warlock spell list, replace your Pact Boon with another one, or from level 12 replace one Mystic Arcanum spell with another warlock spell of the same level. If the change means you no longer qualify for an invocation, replace that invocation too. Swap a cantrip or a Mystic Arcanum spell on the Spells tab, and the Pact Boon or an invocation on the Eldritch invocations card."}]
        }}
    ],
    multiclassProfs: {armor:["Light armor"], weapons:["Simple weapons"], tools:[], note:""},
    features: {
      2: [{name:"Eldritch Invocations", text:"You learn two eldritch invocations: permanent magical upgrades such as Agonizing Blast (add CHA to Eldritch Blast damage) or Devil's Sight (see in magical darkness). The level-up asks you to pick them, and the Eldritch invocations card on the Features & Feats tab lists them and applies what they do."}],
      3: [{name:"Pact Boon", text:"Your patron grants a gift: Pact of the Chain (a special familiar), Pact of the Blade (summon a magic weapon you're proficient with), Pact of the Tome (a book with three extra cantrips from any class) or, from Tasha's, Pact of the Talisman (an amulet that adds a d4 to a failed ability check). You choose it in the level-up. It's shown in the Eldritch invocations card."}],
      5: [{name:"Eldritch Invocations", replaces:"Eldritch Invocations", text:"You know three eldritch invocations: permanent magical upgrades such as Agonizing Blast (add CHA to Eldritch Blast damage) or Devil's Sight (see in magical darkness). You can swap one each time you gain a warlock level: remove it on the Eldritch invocations card (Features & Feats tab), then learn another. The level-up asks you to pick new ones, and the card lists them and applies what they do."}],
      7: [{name:"Eldritch Invocations", replaces:"Eldritch Invocations", text:"You know four eldritch invocations: permanent magical upgrades such as Agonizing Blast (add CHA to Eldritch Blast damage) or Devil's Sight (see in magical darkness). You can swap one each time you gain a warlock level: remove it on the Eldritch invocations card (Features & Feats tab), then learn another. The level-up asks you to pick new ones, and the card lists them and applies what they do."}],
      9: [{name:"Eldritch Invocations", replaces:"Eldritch Invocations", text:"You know five eldritch invocations: permanent magical upgrades such as Agonizing Blast (add CHA to Eldritch Blast damage) or Devil's Sight (see in magical darkness). You can swap one each time you gain a warlock level: remove it on the Eldritch invocations card (Features & Feats tab), then learn another. The level-up asks you to pick new ones, and the card lists them and applies what they do."}],
      11: [{name:"Mystic Arcanum", text:"Choose one 6th-level warlock spell as an arcanum. You can cast it once per long rest without a spell slot. You gain a 7th-level arcanum at level 13, 8th at 15 and 9th at 17."}],
      12: [{name:"Eldritch Invocations", replaces:"Eldritch Invocations", text:"You know six eldritch invocations: permanent magical upgrades such as Agonizing Blast (add CHA to Eldritch Blast damage) or Devil's Sight (see in magical darkness). You can swap one each time you gain a warlock level: remove it on the Eldritch invocations card (Features & Feats tab), then learn another. The level-up asks you to pick new ones, and the card lists them and applies what they do."}],
      15: [{name:"Eldritch Invocations", replaces:"Eldritch Invocations", text:"You know seven eldritch invocations: permanent magical upgrades such as Agonizing Blast (add CHA to Eldritch Blast damage) or Devil's Sight (see in magical darkness). You can swap one each time you gain a warlock level: remove it on the Eldritch invocations card (Features & Feats tab), then learn another. The level-up asks you to pick new ones, and the card lists them and applies what they do."}],
      18: [{name:"Eldritch Invocations", replaces:"Eldritch Invocations", text:"You know eight eldritch invocations: permanent magical upgrades such as Agonizing Blast (add CHA to Eldritch Blast damage) or Devil's Sight (see in magical darkness). You can swap one each time you gain a warlock level: remove it on the Eldritch invocations card (Features & Feats tab), then learn another. The level-up asks you to pick new ones, and the card lists them and applies what they do."}],
      20: [{name:"Eldritch Master", text:"You can spend 1 minute entreating your patron to regain all your expended Pact Magic slots. Once per long rest."}]
    }
  },
  "Wizard": {
    subclassLevel: 2, subclassLabel: "Arcane Tradition",
    prereq: [["int"]], casterType: "full", spellAbility: "int", asiLevels: STANDARD_ASI,
    multiclassProfs: {armor:[], weapons:[], tools:[], note:""},
    features: {
      18: [{name:"Spell Mastery", text:"Choose a 1st-level and a 2nd-level wizard spell in your spellbook. While you have them prepared, you can cast them at their lowest level without a spell slot. You can swap either choice after 8 hours of study (the Feature choices card on the Features & Feats tab has a Change button).",
        profs:{pick:[{kind:"spell", from:"spellbook", level:1, grant:"mastery", kindLabel:"Spell Mastery", label:"Choose a 1st-level spell from your spellbook"},
          {kind:"spell", from:"spellbook", level:2, grant:"mastery", kindLabel:"Spell Mastery", label:"Choose a 2nd-level spell from your spellbook"}]}}],
      20: [{name:"Signature Spells", text:"Choose two 3rd-level wizard spells in your spellbook. They are always prepared (not counting against your prepared spells), and you can cast each once at 3rd level without a spell slot, regained on a short or long rest.",
        profs:{pick:[{kind:"spell", from:"spellbook", level:3, count:2, grant:"prepared", label:"Choose two 3rd-level spells from your spellbook"}]}}]
    }
  }
};

/* Subclasses, one file per class in ./subclasses/. `features` is keyed by
   class level and runs to each subclass's last feature. casterType
   "third" marks the Eldritch Knight / Arcane Trickster style one-third
   casters. Homebrew subclasses are added to these arrays at runtime
   (custom-subclasses.js), so SUBCLASSES must stay one shared object. */
export var SUBCLASSES = {
  "Artificer": ARTIFICER_SUBCLASSES.map(function(s){ if(ARTIFICER_2024.swaps[s.name]) s.edition = "2014"; return s; }).concat(ARTIFICER_2024_SUBCLASSES),
  "Barbarian": BARBARIAN_SUBCLASSES.map(function(s){ if(BARBARIAN_2024.swaps[s.name]) s.edition = "2014"; return s; }).concat(BARBARIAN_2024_SUBCLASSES),
  "Bard": BARD_SUBCLASSES.map(function(s){ if(BARD_2024.swaps[s.name]) s.edition = "2014"; return s; }).concat(BARD_2024_SUBCLASSES),
  "Cleric": CLERIC_SUBCLASSES.map(function(s){ if(CLERIC_2024.swaps[s.name]) s.edition = "2014"; return s; }).concat(CLERIC_2024_SUBCLASSES),
  "Druid": DRUID_SUBCLASSES.map(function(s){ if(DRUID_2024.swaps[s.name]) s.edition = "2014"; return s; }).concat(DRUID_2024_SUBCLASSES),
  "Fighter": FIGHTER_SUBCLASSES.map(function(s){ if(FIGHTER_2024.swaps[s.name]) s.edition = "2014"; return s; }).concat(FIGHTER_2024_SUBCLASSES),
  "Gunslinger": GUNSLINGER_SUBCLASSES,
  // The 2014 subclasses with a 2024 version are 2014 only (`edition`), and
  // the 2024 ones 2024 only; the rest suit both (see subclassesFor).
  "Monk": MONK_SUBCLASSES.map(function(s){ if(MONK_2024_SWAPS[s.name]) s.edition = "2014"; return s; }).concat(MONK_2024_SUBCLASSES),
  "Paladin": PALADIN_SUBCLASSES.map(function(s){ if(PALADIN_2024.swaps[s.name]) s.edition = "2014"; return s; }).concat(PALADIN_2024_SUBCLASSES),
  "Ranger": RANGER_SUBCLASSES.map(function(s){ if(RANGER_2024.swaps[s.name]) s.edition = "2014"; return s; }).concat(RANGER_2024_SUBCLASSES),
  "Rogue": ROGUE_SUBCLASSES.map(function(s){ if(ROGUE_2024.swaps[s.name]) s.edition = "2014"; return s; }).concat(ROGUE_2024_SUBCLASSES),
  "Sorcerer": SORCERER_SUBCLASSES.map(function(s){ if(SORCERER_2024.swaps[s.name]) s.edition = "2014"; return s; }).concat(SORCERER_2024_SUBCLASSES),
  "Warlock": WARLOCK_SUBCLASSES.map(function(s){ if(WARLOCK_2024.swaps[s.name]) s.edition = "2014"; return s; }).concat(WARLOCK_2024_SUBCLASSES),
  "Wizard": WIZARD_SUBCLASSES.map(function(s){ if(WIZARD_2024.swaps[s.name]) s.edition = "2014"; return s; }).concat(WIZARD_2024_SUBCLASSES)
};

/* What to do about spells after reaching a class level; shown in the
   "you unlocked" popup so new players know what to pick. */
/* A class's other rules editions, chosen per class entry (cl.edition):
   only the monk has one, the 2024 Monk (js/data/monk-2024.js). */
CLASS_PROGRESSION["Monk"].editions = {"2024": MONK_2024};
CLASS_PROGRESSION["Fighter"].editions = {"2024": FIGHTER_2024};
CLASS_PROGRESSION["Barbarian"].editions = {"2024": BARBARIAN_2024};
CLASS_PROGRESSION["Rogue"].editions = {"2024": ROGUE_2024};
CLASS_PROGRESSION["Paladin"].editions = {"2024": PALADIN_2024};
CLASS_PROGRESSION["Ranger"].editions = {"2024": RANGER_2024};
CLASS_PROGRESSION["Cleric"].editions = {"2024": CLERIC_2024};
CLASS_PROGRESSION["Druid"].editions = {"2024": DRUID_2024};
CLASS_PROGRESSION["Bard"].editions = {"2024": BARD_2024};
CLASS_PROGRESSION["Sorcerer"].editions = {"2024": SORCERER_2024};
CLASS_PROGRESSION["Warlock"].editions = {"2024": WARLOCK_2024};
CLASS_PROGRESSION["Wizard"].editions = {"2024": WIZARD_2024};
// Eberron: Forge of the Artificer (2025), not the Player's Handbook.
CLASS_PROGRESSION["Artificer"].editions = {"2024": ARTIFICER_2024};

export var SPELL_TIPS = {
  "Artificer": {1:"Pick 2 artificer cantrips. You prepare INT modifier + half your artificer level (rounded down, at least one) artificer spells each day.", 2:"Learn 4 infusions and infuse up to 2 items in the Artifice infusions card on the Features tab.", 5:"2nd-level artificer spells are now available to prepare.", 6:"Learn 2 more infusions (6 known, up to 3 infused items).", 9:"3rd-level artificer spells are now available to prepare.", 10:"Learn 1 new artificer cantrip. Learn 2 more infusions (8 known, up to 4 infused items).", 13:"4th-level artificer spells are now available to prepare.", 14:"Learn 1 new artificer cantrip. Learn 2 more infusions (10 known, up to 5 infused items).", 17:"5th-level artificer spells are now available to prepare.", 18:"Learn 2 more infusions (12 known, up to 6 infused items)."},
  "Bard": {1:"Pick 2 bard cantrips and 4 1st-level bard spells.", 2:"Learn 1 new bard spell.", 3:"Learn 1 new bard spell.", 4:"Learn 1 new bard spell and 1 new cantrip.", 5:"Learn 1 new bard spell. 3rd-level spells are now available.", 6:"Learn 1 new bard spell.", 7:"Learn 1 new bard spell. 4th-level spells are now available.", 8:"Learn 1 new bard spell.", 9:"Learn 1 new bard spell. 5th-level spells are now available.", 10:"Learn 2 spells from any class (Magical Secrets) and 1 new cantrip.", 11:"Learn 1 new bard spell. 6th-level spells are now available.", 13:"Learn 1 new bard spell. 7th-level spells are now available.", 14:"Learn 2 spells from any class (Magical Secrets).", 15:"Learn 1 new bard spell. 8th-level spells are now available.", 17:"Learn 1 new bard spell. 9th-level spells are now available.", 18:"Learn 2 spells from any class (Magical Secrets)."},
  "Cleric": {1:"Pick 3 cleric cantrips. You prepare WIS modifier + cleric level spells from the whole cleric list each day.", 3:"2nd-level cleric spells are now available to prepare.", 4:"Learn 1 new cleric cantrip.", 5:"3rd-level cleric spells are now available to prepare.", 7:"4th-level cleric spells are now available to prepare.", 9:"5th-level cleric spells are now available to prepare.", 10:"Learn 1 new cleric cantrip.", 11:"6th-level cleric spells are now available to prepare.", 13:"7th-level cleric spells are now available to prepare.", 15:"8th-level cleric spells are now available to prepare.", 17:"9th-level cleric spells are now available to prepare."},
  "Druid": {1:"Pick 2 druid cantrips. You prepare WIS modifier + druid level spells from the druid list each day.", 3:"2nd-level druid spells are now available to prepare.", 4:"Learn 1 new druid cantrip.", 5:"3rd-level druid spells are now available to prepare.", 7:"4th-level druid spells are now available to prepare.", 9:"5th-level druid spells are now available to prepare.", 10:"Learn 1 new druid cantrip.", 11:"6th-level druid spells are now available to prepare.", 13:"7th-level druid spells are now available to prepare.", 15:"8th-level druid spells are now available to prepare.", 17:"9th-level druid spells are now available to prepare."},
  "Paladin": {2:"You prepare CHA modifier + half your paladin level spells from the paladin list each day.", 5:"2nd-level paladin spells are now available to prepare.", 9:"3rd-level paladin spells are now available to prepare.", 13:"4th-level paladin spells are now available to prepare.", 17:"5th-level paladin spells are now available to prepare."},
  "Ranger": {2:"Learn 2 1st-level ranger spells.", 3:"Learn 1 new ranger spell.", 5:"Learn 1 new ranger spell. 2nd-level spells are now available.", 7:"Learn 1 new ranger spell.", 9:"Learn 1 new ranger spell. 3rd-level spells are now available.", 11:"Learn 1 new ranger spell.", 13:"Learn 1 new ranger spell. 4th-level spells are now available.", 15:"Learn 1 new ranger spell.", 17:"Learn 1 new ranger spell. 5th-level spells are now available.", 19:"Learn 1 new ranger spell."},
  "Sorcerer": {1:"Pick 4 sorcerer cantrips and 2 1st-level sorcerer spells.", 2:"Learn 1 new sorcerer spell.", 3:"Learn 1 new sorcerer spell.", 4:"Learn 1 new sorcerer spell and 1 new cantrip.", 5:"Learn 1 new sorcerer spell. 3rd-level spells are now available.", 6:"Learn 1 new sorcerer spell.", 7:"Learn 1 new sorcerer spell. 4th-level spells are now available.", 8:"Learn 1 new sorcerer spell.", 9:"Learn 1 new sorcerer spell. 5th-level spells are now available.", 10:"Learn 1 new sorcerer spell and 1 new cantrip.", 11:"Learn 1 new sorcerer spell. 6th-level spells are now available.", 13:"Learn 1 new sorcerer spell. 7th-level spells are now available.", 15:"Learn 1 new sorcerer spell. 8th-level spells are now available.", 17:"Learn 1 new sorcerer spell. 9th-level spells are now available."},
  "Warlock": {1:"Pick 2 warlock cantrips and 2 1st-level warlock spells.", 2:"Learn 1 new warlock spell.", 3:"Learn 1 new warlock spell. Your pact slots are now 2nd level.", 4:"Learn 1 new warlock spell and 1 new cantrip.", 5:"Learn 1 new warlock spell. Your pact slots are now 3rd level.", 6:"Learn 1 new warlock spell.", 7:"Learn 1 new warlock spell. Your pact slots are now 4th level.", 8:"Learn 1 new warlock spell.", 9:"Learn 1 new warlock spell. Your pact slots are now 5th level.", 10:"Learn 1 new warlock cantrip.", 11:"Learn 1 new warlock spell. You now have 3 pact slots, and choose a 6th-level Mystic Arcanum spell.", 13:"Learn 1 new warlock spell. Choose a 7th-level Mystic Arcanum spell.", 15:"Learn 1 new warlock spell. Choose an 8th-level Mystic Arcanum spell.", 17:"Learn 1 new warlock spell. You now have 4 pact slots, and choose a 9th-level Mystic Arcanum spell.", 19:"Learn 1 new warlock spell."},
  "Wizard": {1:"Pick 3 wizard cantrips and 6 1st-level spells for your spellbook.", 2:"Add 2 wizard spells to your spellbook.", 3:"Add 2 wizard spells to your spellbook. 2nd-level spells are now available.", 4:"Add 2 wizard spells to your spellbook and learn 1 new cantrip.", 5:"Add 2 wizard spells to your spellbook. 3rd-level spells are now available.", 6:"Add 2 wizard spells to your spellbook.", 7:"Add 2 wizard spells to your spellbook. 4th-level spells are now available.", 8:"Add 2 wizard spells to your spellbook.", 9:"Add 2 wizard spells to your spellbook. 5th-level spells are now available.", 10:"Add 2 wizard spells to your spellbook and learn 1 new cantrip.", 11:"Add 2 wizard spells to your spellbook. 6th-level spells are now available.", 12:"Add 2 wizard spells to your spellbook.", 13:"Add 2 wizard spells to your spellbook. 7th-level spells are now available.", 14:"Add 2 wizard spells to your spellbook.", 15:"Add 2 wizard spells to your spellbook. 8th-level spells are now available.", 16:"Add 2 wizard spells to your spellbook.", 17:"Add 2 wizard spells to your spellbook. 9th-level spells are now available.", 18:"Add 2 wizard spells to your spellbook.", 19:"Add 2 wizard spells to your spellbook.", 20:"Add 2 wizard spells to your spellbook."}
};
export var THIRD_CASTER_SPELL_TIPS = {
  3:"Learn 2 wizard cantrips and 3 1st-level wizard spells.",
  4:"Learn 1 new wizard spell.",
  7:"Learn 1 new wizard spell. 2nd-level spells are now available.",
  8:"Learn 1 new wizard spell (from any school).",
  10:"Learn 1 new wizard spell and 1 new wizard cantrip.",
  11:"Learn 1 new wizard spell.",
  13:"Learn 1 new wizard spell. 3rd-level spells are now available.",
  14:"Learn 1 new wizard spell (from any school).",
  16:"Learn 1 new wizard spell.",
  19:"Learn 1 new wizard spell. 4th-level spells are now available.",
  20:"Learn 1 new wizard spell (from any school)."
};

/* Spell slots per spellcaster level (multiclass table), index = slot level - 1. */
export var SPELL_SLOT_TABLE = [
  [],
  [2], [3], [4,2], [4,3], [4,3,2], [4,3,3], [4,3,3,1], [4,3,3,2], [4,3,3,3,1], [4,3,3,3,2],
  [4,3,3,3,2,1], [4,3,3,3,2,1], [4,3,3,3,2,1,1], [4,3,3,3,2,1,1], [4,3,3,3,2,1,1,1], [4,3,3,3,2,1,1,1],
  [4,3,3,3,2,1,1,1,1], [4,3,3,3,3,1,1,1,1], [4,3,3,3,3,2,1,1,1], [4,3,3,3,3,2,2,1,1]
];

/* Warlock Pact Magic by warlock level: [slot count, slot level]. */
export var PACT_SLOT_TABLE = [
  null,
  [1,1], [2,1], [2,2], [2,2], [2,3], [2,3], [2,4], [2,4], [2,5], [2,5],
  [3,5], [3,5], [3,5], [3,5], [3,5], [3,5], [4,5], [4,5], [4,5], [4,5]
];
