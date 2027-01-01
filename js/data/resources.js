/* ---------------- Limited-use class resources ----------------
   Everything a class or subclass can spend and gets back on a rest
   (Second Wind, Ki, Bardic Inspiration, ...). Rage lives on its own card
   because it also has an on/off state.

   level: class level the resource unlocks at.
   slotMin: a spell slot of this level or higher pays once the uses are gone.
   pactSlot: only a Pact Magic slot pays (the 2024 warlock patrons).
   max(lv, m): uses at class level `lv`; `m` holds the character's ability
     modifiers ({str, dex, con, int, wis, cha}).
   reset(lv): "short" or "long"; the rest that restores it (a short rest
     also counts as covered by a long rest). "manual" for the odd one no
     rest restores on its own (Necrotic Husk); the player regains it.
   pool: true for point pools you spend in variable amounts or that grow
     with level (Ki, Lay on Hands), shown as a number below the pips (see
     resourceIsNumber in js/core/character-resources.js). max can return Infinity for a feature that becomes
     unlimited (Archdruid's Wild Shape); it then shows as Unlimited.
   armorModel: only while the Armorer has that model (Defensive Field:
     "Guardian").
   variant: only for a class entry using that optional feature (Tasha's
     Favored Foe, see CLASS_PROGRESSION's `variants`).
   enchantment: only while a firearm has that enchantment (Bullet Ward).
   roll: {die, label, needs}: a button on its row that spends one and rolls
     the die (Warding Maneuver's d8). needs "meleeOrShield" turns it off
     without a melee weapon or a shield in hand. dieAt(lv) instead gives a
     die that grows with level (superiority dice).
   initiativeRegain: the class level from which rolling initiative with
     none left gives one back (Relentless, Tireless Spirit), or
     initiativeAmount of them (Perfect Self: 4 ki).
   heal(lv, m): a Heal button on its row that spends a use and restores
     that many hit points (Wholeness of Body).
   ownControls: its row's own buttons spend it (Portent's dice, marked
     used one by one), so the row has no use / regain arrows.
   place: where its own card draws it, instead of the Vitals resources
     card: "inventory" (a dragonborn's breath) or "wildshape" (the Circle
     of Dragons' breath, on the Wild Shape tab).
   every: what brings it back, in words, when it isn't a rest (the printed
     sheet's "per minute" for the Circle of Dragons' breath in the shape).
   casts: the spells a use casts without a slot, which the Cast button on
     the Spells tab offers (js/core/cast.js): their names, a feature's name
     for any spell it gives ("Circle Spells"), or a function of (c, level),
     or of the feat, giving the names. castsRituals: any ritual spell
     that's prepared (Quick Ritual). */

function atLeastOne(n){ return Math.max(1, n); }
function always(value){ return function(){ return value; }; }
/* Lunar Embodiment: the 1st-level spell of the current phase, once in each
   phase (c.lunarFree). Waxing and Waning (sorcerer 6) changes the phase,
   but another phase's spell is only free once you're in it. */
export var LUNAR_SPELLS = {"Full Moon":"Shield", "New Moon":"Ray of Sickness", "Crescent Moon":"Color Spray"};
function lunarSpells(c){
  return LUNAR_SPELLS[c.lunarPhase] && !(c.lunarFree || {})[c.lunarPhase] ? [LUNAR_SPELLS[c.lunarPhase]] : [];
}
/* Primal Awareness (Tasha's, in place of Primeval Awareness): one free
   cast of each of its spells per long rest, from the ranger level it's learned. */
function primalCast(spell, level){
  return {id:"primal_" + spell.toLowerCase().replace(/ /g, "_"), casts:[spell], name:spell + " (Primal Awareness)", level:level, variant:"Primal Awareness",
    max:always(1), reset:always("long"), hint:"Cast " + spell + " once without a spell slot. Casting it with a slot doesn't use this."};
}

import { FAVORED_ENEMY_CASTS } from "./ranger-2024.js";
import { wildShapeUses2024 } from "./druid-2024.js";

export var CLASS_RESOURCES = {
  "Bard": [
    // The 2024 bard (pp. 59 to 61): Superior Inspiration fills up to two on initiative.
    {id:"bardic_inspiration", name:"Bardic Inspiration", level:1, edition:"2024",
      max:function(lv, m){ return atLeastOne(m.cha); },
      reset:function(lv){ return lv>=5 ? "short" : "long"; },
      initiativeRegain:18, initiativeUpTo:2,
      hint:function(lv){ return "Bonus action: give a creature within 60 ft a d" + (lv>=15 ? 12 : lv>=10 ? 10 : lv>=5 ? 8 : 6) + ". Within an hour, it adds the roll to a d20 test it fails." + (lv>=18 ? " Rolling initiative brings you back up to two." : ""); }},
    {id:"bardic_inspiration", name:"Bardic Inspiration", level:1, edition:"2014",
      max:function(lv, m){ return atLeastOne(m.cha); },
      reset:function(lv){ return lv>=5 ? "short" : "long"; },
      initiativeRegain:20,
      hint:function(lv){ return "Bonus action: give a creature within 60 ft a d" + (lv>=15 ? 12 : lv>=10 ? 10 : lv>=5 ? 8 : 6) + " to add to one check, attack or save." + (lv>=20 ? " Superior Inspiration: rolling initiative with none left gives you one back." : ""); }}
  ],
  "Cleric": [
    // The 2024 cleric (p. 69): two uses, one back on a short rest.
    {id:"channel_divinity", name:"Channel Divinity", level:2, edition:"2024",
      max:function(lv){ return lv>=18 ? 4 : lv>=6 ? 3 : 2; }, reset:always("short"), shortRegain:1,
      hint:function(lv, m){ return "You regain one use on a short rest. Your save DC is " + (8 + m.pb + m.wis) + "."; }},
    {id:"divine_intervention", name:"Divine Intervention", level:10, edition:"2024", max:always(1), reset:always("long"),
      hint:function(lv){ return "Magic action: cast a cleric spell of level 5 or lower without a slot or material components." + (lv>=20 ? " Or Wish, then not again for 2d4 long rests." : ""); }},
    {id:"channel_divinity", name:"Channel Divinity", level:2, edition:"2014",
      max:function(lv){ return lv>=18 ? 3 : lv>=6 ? 2 : 1; }, reset:always("short"),
      hint:function(lv, m){ return "Your Channel Divinity save DC is " + (8 + m.pb + m.wis) + "."; }},
    {id:"harness_divine_power", name:"Harness Divine Power", level:2, variant:"Harness Divine Power",
      max:function(lv){ return lv>=18 ? 3 : lv>=6 ? 2 : 1; }, reset:always("long"),
      hint:"Bonus action: spend a Channel Divinity to get back a spent spell slot."},
    {id:"divine_intervention", name:"Divine Intervention", level:10, edition:"2014", max:always(1), reset:always("manual"),
      hint:"Action: describe the help you seek. If your deity answers, you can't call again for 7 days. Otherwise a long rest gives you another try."}
  ],
  "Druid": [
    // The 2024 druid (pp. 80 and 81): one use back on a short rest, one on
    // initiative from Archdruid (20).
    {id:"wild_shape", name:"Wild Shape", level:2, edition:"2024", max:function(lv){ return wildShapeUses2024(lv); }, reset:always("short"), shortRegain:1, initiativeRegain:20,
      hint:"Bonus action: take a beast form, keeping your hit points. You regain one use on a short rest."},
    {id:"wild_resurgence", name:"Wild Resurgence (a level 1 slot)", level:5, edition:"2024", max:always(1), reset:always("long"),
      hint:"Spend a use of Wild Shape to get back a spent level 1 spell slot."},
    {id:"nature_magician", name:"Nature Magician", level:20, edition:"2024", max:always(1), reset:always("long"),
      hint:"Turn unspent Wild Shape uses into one spell slot, two slot levels per use."},
    {id:"wild_shape", name:"Wild Shape", level:2, edition:"2014",
      max:function(lv){ return lv>=20 ? Infinity : 2; }, reset:always("short"),
      hint:"Action (bonus action for Circle of the Moon): turn into a beast you've seen. Unlimited from level 20 (Archdruid)."}
  ],
  // The Gunslinger class (Spikael's homebrew). Quick Patch's row heals you
  // or rolls for an ally, Honed Instinct's makes the Perception check, and
  // Willpower is offered in the dice tray after a save (vitals.js,
  // render/panels/gunslinger.js, sheet-rolls.js).
  "Gunslinger": [
    {id:"quick_patch", name:"Quick Patch", level:9, max:always(1), reset:always("long"),
      hint:"Bonus action: you or an ally with less than half its hit points regains 1d8 + WIS. Once per creature per long rest."},
    {id:"willpower", name:"Willpower", level:13, max:always(1), reset:always("long"),
      hint:"When you fail a saving throw, use your Wisdom score in place of the d20. The dice tray offers it."},
    {id:"honed_instinct", name:"Honed Instinct", level:15, max:always(1), reset:always("long"),
      hint:"Skip a Perception roll and use your Wisdom score in its place."}
  ],
  "Fighter": [
    {id:"second_wind", name:"Second Wind", level:1, edition:"2014", max:always(1), reset:always("short"),
      hint:"Bonus action: regain 1d10 + your fighter level hit points."},
    // The 2024 fighter's (p. 91): more uses, one back on a short rest.
    {id:"second_wind", name:"Second Wind", level:1, edition:"2024", max:function(lv){ return lv>=10 ? 4 : lv>=4 ? 3 : 2; }, reset:always("short"), shortRegain:1,
      hint:function(lv){ return "Bonus action: regain 1d10 + your fighter level hit points." + (lv>=5 ? " Move up to half your speed too (Tactical Shift)." : "") + " One use back on a short rest, all on a long rest."; }},
    {id:"action_surge", name:"Action Surge", level:2,
      max:function(lv){ return lv>=17 ? 2 : 1; }, reset:always("short"),
      hint:function(lv, m, cl){ return "Take one additional action on your turn" + (cl && cl.edition==="2024" ? ", except the Magic action" : "") + " (only once per turn)."; }},
    {id:"indomitable", name:"Indomitable", level:9, edition:"2014",
      max:function(lv){ return lv>=17 ? 3 : lv>=13 ? 2 : 1; }, reset:always("long"),
      hint:"Reroll a failed saving throw. You must use the new roll."},
    {id:"indomitable", name:"Indomitable", level:9, edition:"2024",
      max:function(lv){ return lv>=17 ? 3 : lv>=13 ? 2 : 1; }, reset:always("long"),
      hint:function(lv){ return "Reroll a failed saving throw with +" + lv + " (your fighter level). You must use the new roll."; }}
  ],
  "Monk": [
    {id:"ki", name:"Ki Points", level:2, pool:true, edition:"2014",
      max:function(lv){ return lv; }, reset:always("short"), initiativeRegain:20, initiativeAmount:4,
      hint:function(lv, m){ return "Your ki save DC is " + (8 + m.pb + m.wis) + "."; }},
    // The 2024 monk's Focus Points keep the ki id, so whatever spends ki
    // spends Focus.
    {id:"ki", name:"Focus Points", level:2, pool:true, edition:"2024",
      max:function(lv){ return lv; }, reset:always("short"),
      hint:function(lv, m){ return "Your Focus save DC is " + (8 + m.pb + m.wis) + "."; }},
    // Offered when you roll initiative (see uncannyMetabolism in core/monk.js).
    {id:"uncanny_metabolism", name:"Uncanny Metabolism", level:2, edition:"2024", max:always(1), reset:always("long"),
      hint:"When you roll initiative: all your Focus Points back, and heal your Martial Arts die + monk level."}
  ],
  "Paladin": [
    {id:"divine_sense", name:"Divine Sense", level:1, edition:"2014",
      max:function(lv, m){ return atLeastOne(1 + m.cha); }, reset:always("long"),
      hint:"Action: sense celestials, fiends and undead within 60 ft until the end of your next turn."},
    {id:"lay_on_hands", name:"Lay on Hands", level:1, pool:true, edition:"2014",
      max:function(lv){ return lv*5; }, reset:always("long"),
      hint:"Action: restore hit points from this pool, or spend 5 to cure a disease or poison."},
    {id:"lay_on_hands", name:"Lay On Hands", level:1, pool:true, edition:"2024",
      max:function(lv){ return lv*5; }, reset:always("long"),
      hint:function(lv){ return "Bonus action: restore hit points from this pool, or spend 5 to remove the poisoned condition" + (lv>=14 ? " or another condition." : "."); }},
    // Paladin's Smite and Faithful Steed (2024): a cast without a slot.
    {id:"paladins_smite", name:"Divine Smite (free cast)", level:2, edition:"2024", max:always(1), reset:always("long"),
      hint:"Cast it once without a spell slot. The Divine Smite button on a melee weapon's card offers this."},
    {id:"faithful_steed", casts:["Find Steed"], name:"Find Steed (free cast)", level:5, edition:"2024", max:always(1), reset:always("long"),
      hint:"Cast it once without a spell slot. Track the steed on the Companions tab."},
    {id:"channel_divinity", name:"Channel Divinity", level:3, edition:"2024", max:function(lv){ return lv>=11 ? 3 : 2; }, reset:always("short"), shortRegain:1,
      hint:function(lv, m){ return "You regain one use on a short rest. Your save DC is " + (8 + m.pb + m.cha) + "."; }},
    {id:"channel_divinity", name:"Channel Divinity", level:3, edition:"2014", max:always(1), reset:always("short"),
      hint:function(lv, m, cl){ return cl.subclass==="Oath of Glory" ? "Use one of your Sacred Oath's Channel Divinity options." : "Your Channel Divinity save DC is " + (8 + m.pb + m.cha) + "."; }},
    {id:"harness_divine_power", name:"Harness Divine Power", level:3, variant:"Harness Divine Power",
      max:function(lv){ return lv>=15 ? 3 : lv>=7 ? 2 : 1; }, reset:always("long"),
      hint:"Bonus action: spend a Channel Divinity to get back a spent spell slot."},
    {id:"cleansing_touch", name:"Cleansing Touch", level:14, edition:"2014",
      max:function(lv, m){ return atLeastOne(m.cha); }, reset:always("long"),
      hint:"Action: end one spell on yourself or a willing creature you touch."}
  ],
  "Ranger": [
    {id:"favored_foe", name:"Favored Foe", level:1, variant:"Favored Foe", max:function(lv, m){ return m.pb; }, reset:always("long"),
      hint:"When you hit a creature, mark it for 1 minute (concentration) from Active effects. The extra damage is on your weapon's card."},
    // The 2024 ranger (pp. 119 and 120).
    {id:"favored_enemy", casts:["Hunter's Mark"], name:"Hunter's Mark (free cast)", level:1, edition:"2024", max:function(lv){ return FAVORED_ENEMY_CASTS[Math.min(20, lv)]; }, reset:always("long"),
      hint:"Cast it without a spell slot. Mark a creature from Hunter's Mark on the Active effects card."},
    {id:"tireless", name:"Tireless", level:10, edition:"2024", max:function(lv, m){ return atLeastOne(m.wis); }, reset:always("long"),
      roll:{die:8, bonusAbility:"wis", min:1, temp:true, button:"Temporary HP", label:"Tireless: temporary HP"},
      hint:"Magic action: gain temporary hit points equal to 1d8 + your WIS modifier (minimum 1)."},
    {id:"natures_veil", name:"Nature's Veil", level:14, edition:"2024", max:function(lv, m){ return atLeastOne(m.wis); }, reset:always("long"),
      hint:"Bonus action: turn invisible until the end of your next turn, from the Active effects card."},
    {id:"tireless", name:"Tireless", level:10, variant:"Deft Explorer", max:function(lv, m){ return m.pb; }, reset:always("long"),
      roll:{die:8, bonusAbility:"wis", min:1, temp:true, button:"Temporary HP", label:"Tireless: temporary HP"},
      hint:"Action: gain temporary hit points equal to 1d8 + your WIS modifier (minimum 1)."},
    {id:"natures_veil", name:"Nature's Veil", level:10, variant:"Nature's Veil", max:function(lv, m){ return m.pb; }, reset:always("long"),
      hint:"Bonus action: turn invisible until the start of your next turn."},
    primalCast("Speak with Animals", 3), primalCast("Beast Sense", 5), primalCast("Speak with Plants", 9),
    primalCast("Locate Creature", 13), primalCast("Commune with Nature", 17)
  ],
  "Sorcerer": [
    // The 2024 sorcerer (pp. 140 and 141).
    {id:"innate_sorcery", name:"Innate Sorcery", level:1, edition:"2024", max:always(2), reset:always("long"),
      hint:function(lv){ return "Bonus action for 1 minute: +1 to your sorcerer spell save DC and advantage on sorcerer spell attacks, from the Active effects card." + (lv>=7 ? " With none left, 2 sorcery points start it." : ""); }},
    {id:"sorcerous_restoration", name:"Sorcerous Restoration", level:5, edition:"2024", max:always(1), reset:always("long"),
      hint:function(lv){ return "A short rest gives back up to " + Math.floor(lv / 2) + " sorcery points (the rest does it)."; }},
    {id:"sorcery_points", name:"Sorcery Points", level:2, pool:true,
      max:function(lv){ return lv; }, reset:always("long"),
      hint:function(lv){ return "Fuel Metamagic, or trade them for spell slots and back." + (lv>=20 ? " Sorcerous Restoration: 4 come back on a short rest." : ""); }}
  ],
  "Rogue": [
    {id:"stroke_of_luck", name:"Stroke of Luck", level:20, max:always(1), reset:always("short"),
      hint:function(lv, m, cl){ return cl && cl.edition==="2024" ? "If you fail a d20 test, turn the roll into a 20." : "Turn a miss into a hit, or treat a failed ability check's d20 as a 20."; }}
  ],
  "Warlock": [
    {id:"mystic_arcanum_6", name:"Mystic Arcanum (6th)", level:11, max:always(1), reset:always("long"),
      hint:"Cast your 6th-level arcanum spell without a spell slot."},
    {id:"mystic_arcanum_7", name:"Mystic Arcanum (7th)", level:13, max:always(1), reset:always("long"),
      hint:"Cast your 7th-level arcanum spell without a spell slot."},
    {id:"mystic_arcanum_8", name:"Mystic Arcanum (8th)", level:15, max:always(1), reset:always("long"),
      hint:"Cast your 8th-level arcanum spell without a spell slot."},
    {id:"mystic_arcanum_9", name:"Mystic Arcanum (9th)", level:17, max:always(1), reset:always("long"),
      hint:"Cast your 9th-level arcanum spell without a spell slot."},
    {id:"eldritch_master", name:"Eldritch Master", level:20, edition:"2014", max:always(1), reset:always("long"),
      hint:"Spend 1 minute to regain all your expended Pact Magic slots."},
    // The 2024 warlock (pp. 154 and 155).
    {id:"magical_cunning", name:"Magical Cunning", level:2, edition:"2024", max:always(1), reset:always("long"),
      hint:function(lv){ return lv>=20 ? "A 1 minute rite: regain all your spent pact slots (Eldritch Master)." : "A 1 minute rite: regain spent pact slots, up to half your maximum (round up)."; }},
    {id:"contact_patron", casts:["Contact Other Plane"], name:"Contact Patron (Free Contact Other Plane)", level:9, edition:"2024", max:always(1), reset:always("long"),
      hint:"Cast Contact Other Plane without a spell slot to contact your patron. You succeed on its saving throw."}
  ],
  "Wizard": [
    {id:"arcane_recovery", name:"Arcane Recovery", level:1, max:always(1), reset:always("long"),
      hint:"When you finish a short rest, recover spell slots with a combined level up to half your wizard level (rounded up), none 6th level or higher."},
    {id:"signature_spells", name:"Signature Spells", level:20, max:always(2), reset:always("short"),
      hint:"Cast each of your two signature spells once at 3rd level without a spell slot.",
      // Once both are picked: a counter for each, named after the spell.
      perSpell:{grant:"class:Signature Spells@20", name:"{spell} (Signature Spell)",
        hint:"Cast {spell} once at 3rd level without a spell slot. Casting it with a slot doesn't use this."}}
  ],
  "Artificer": [
    {id:"flash_of_genius", name:"Flash of Genius", level:7, edition:"2014", max:function(lv, m){ return atLeastOne(m.int); }, reset:always("long"),
      hint:"Reaction: add your INT modifier to an ability check or save by you or a creature within 30 ft."},
    // The 2024 artificer (Eberron: Forge of the Artificer): only on a failed
    // roll; Refreshed Genius (14) gives one back on a short rest, Magical
    // Guidance (20) all of them while attuned to a magic item.
    {id:"flash_of_genius", name:"Flash of Genius", level:7, edition:"2024", max:function(lv, m){ return atLeastOne(m.int); },
      reset:function(lv){ return lv>=14 ? "short" : "long"; },
      shortRegain:function(lv, c){ return lv>=20 && (c.inventory||[]).some(function(i){ return i.attuned; }) ? 0 : 1; },
      hint:function(lv){ return "Reaction when you or a creature within 30 ft fails a check or save: add your INT modifier." +
        (lv>=20 ? " A short rest gives every use back while you're attuned to a magic item, else one." : lv>=14 ? " A short rest gives one back." : ""); }},
    {id:"tinkers_magic", name:"Tinker's Magic", level:1, edition:"2024", max:function(lv, m){ return atLeastOne(m.int); }, reset:always("long"),
      hint:"Magic action with tinker's tools: make an everyday item within 5 ft. It vanishes on your next long rest."},
    {id:"spell_storing_item", name:"Spell-Storing Item (Uses)", level:11, pool:true, max:function(lv, m){ return Math.max(2, m.int * 2); }, reset:always("long"),
      hint:"Uses of the spell stored in your item. Storing a new spell after a long rest resets them."}
  ]
};

/* Keyed by class, then subclass name (as in SUBCLASSES). */
export var SUBCLASS_RESOURCES = {
  "Barbarian": {
    // The 2024 paths (pp. 53 and 56). `rageRestore`: a use of Rage gets it back.
    "Path of the Berserker (2024)": [
      {id:"intimidating_presence", name:"Intimidating Presence", level:14, max:always(1), reset:always("long"), rageRestore:true,
        hint:function(lv, m){ return "Bonus action: each creature you choose within 30 ft makes a WIS save (DC " + (8 + m.str + m.pb) + ") or is frightened for 1 minute."; }}
    ],
    "Path of the Zealot (2024)": [
      {id:"warrior_of_the_gods", name:"Warrior of the Gods", level:3, pool:true, max:function(lv){ return lv>=17 ? 7 : lv>=12 ? 6 : lv>=6 ? 5 : 4; }, reset:always("long"),
        roll:{die:12, heal:true, button:"Heal", label:"Warrior of the Gods: hit points regained"},
        hint:"Bonus action: spend dice from the pool and regain the hit points rolled. Tap once for each die."},
      {id:"zealous_presence", name:"Zealous Presence", level:10, max:always(1), reset:always("long"), rageRestore:true,
        hint:"Bonus action: up to ten other creatures within 60 ft have advantage on attack rolls and saves until the start of your next turn."},
      {id:"rage_of_the_gods", name:"Rage of the Gods", level:14, max:always(1), reset:always("long"),
        hint:"As you enter your Rage, take the form of a divine warrior for 1 minute or until you drop to 0 HP. The Rage card has the button."}
    ],
    "Path of the Zealot": [
      {id:"zealous_presence", name:"Zealous Presence", level:10, max:always(1), reset:always("long"),
        hint:"Bonus action: up to ten allies within 60 ft have advantage on attack rolls and saves until the start of your next turn."}
    ],
    "Path of the Ancestral Guardian": [
      {id:"consult_the_spirits", casts:["Augury", "Clairvoyance"], name:"Consult the Spirits", level:10, max:always(1), reset:always("short"),
        hint:"Cast Augury or Clairvoyance without a spell slot or material components."}
    ],
    "Path of Wild Magic": [
      {id:"magic_awareness", name:"Magic Awareness", level:3,
        max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"Action: sense spells and magic items within 60 ft until the end of your next turn."},
      {id:"bolstering_magic", name:"Bolstering Magic", level:6,
        max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"Action: a touched creature adds a d3 to attacks and checks for 10 minutes, or regains a spell slot of up to a d3's level."}
    ],
    "Path of the Beast": [
      {id:"infectious_fury", name:"Infectious Fury", level:10,
        max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"On a natural-weapon hit while raging: WIS save or it attacks a creature you choose, or takes 2d12 psychic."},
      {id:"call_the_hunt", name:"Call the Hunt", level:14,
        max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"When you rage: allies (up to CON mod) add 1d6 to one hit each turn. You gain 5 temp HP per ally."}
    ]
  },
  "Artificer": {
    "Alchemist": [
      {id:"restorative_reagents", casts:["Lesser Restoration"], name:"Restorative Reagents (Lesser Restoration)", level:9,
        max:function(lv, m){ return atLeastOne(m.int); }, reset:always("long"),
        hint:"Cast Lesser Restoration without a spell slot, using alchemist's supplies as your focus."},
      {id:"chemical_mastery_greater_restoration", casts:["Greater Restoration"], name:"Chemical Mastery: Greater Restoration", level:15, max:always(1), reset:always("long"),
        hint:"Cast Greater Restoration without a spell slot or material components."},
      {id:"chemical_mastery_heal", casts:["Heal"], name:"Chemical Mastery: Heal", level:15, max:always(1), reset:always("long"),
        hint:"Cast Heal without a spell slot or material components."}
    ],
    "Artillerist": [
      {id:"eldritch_cannon", name:"Eldritch Cannon", level:3, max:always(1), reset:always("long"), slotMin:1,
        hint:"Create a cannon (two at once from level 15) without spending a spell slot. After that, each one costs a spell slot."}
    ],
    "Battle Smith": [
      {id:"steel_defender_repair", name:"Steel Defender: Repair", level:3, max:always(3), reset:always("long"),
        roll:{qty:2, die:8, bonusPb:true, button:"Repair", label:"Steel Defender: Repair (hit points)"},
        hint:"Your steel defender's action: restore 2d8 + proficiency bonus HP to itself or a construct or object within 5 ft."},
      {id:"arcane_jolt", name:"Arcane Jolt", level:9,
        max:function(lv, m){ return atLeastOne(m.int); }, reset:always("long"),
        hint:"On a magic weapon or steel defender hit: +2d6 force damage, or heal a creature within 30 ft of the target 2d6 (4d6 from level 15)."}
    ],
    // Eberron: Forge of the Artificer's Cartographer and Ravenloft: The
    // Horrors Within's Reanimator (2024 artificer only).
    "Cartographer": [
      {id:"illuminated_cartography", casts:["Faerie Fire"], name:"Illuminated Cartography (Faerie Fire)", level:3,
        max:function(lv, m){ return atLeastOne(m.int); }, reset:always("long"),
        hint:"Cast Faerie Fire without a spell slot."},
      {id:"unerring_path", casts:["Find the Path"], name:"Unerring Path (Find the Path)", level:15, max:always(1), reset:always("long"),
        hint:"While you hold one of your maps: cast Find the Path without a spell slot or components."}
    ],
    "Reanimator": [
      {id:"reanimated_companion", name:"Reanimated Companion", level:3, max:always(1), reset:always("long"), slotMin:1,
        hint:"Magic action: create your companion without spending a spell slot. After that, each one costs a spell slot."},
      {id:"jolt_to_life", name:"Jolt to Life", level:3,
        max:function(lv, m){ return Math.max(0, m.int); }, reset:always("long"),
        roll:{die:4, qtyAt:function(lv){ return lv>=17 ? 4 : lv>=11 ? 3 : 2; }, button:"Lightning", label:"Jolt to Life (Lightning, DEX save, half on a success)"},
        hint:function(lv){ return "Spare the Dying revives the target with " + lv + " hit points, and creatures you choose within 10 ft make a DEX save against lightning damage."; }},
      {id:"facilitated_revival", casts:["Raise Dead"], name:"Facilitated Revival (Raise Dead)", level:15, max:always(1), reset:always("long"),
        hint:"Cast Raise Dead without a spell slot or material components."}
    ],
    // The 2024 subclasses (Eberron: Forge of the Artificer).
    "Alchemist (2024)": [
      {id:"restorative_reagents", casts:["Lesser Restoration"], name:"Restorative Reagents (Lesser Restoration)", level:9,
        max:function(lv, m){ return atLeastOne(m.int); }, reset:always("long"),
        hint:"Cast Lesser Restoration without a spell slot, using alchemist's supplies as your focus."},
      {id:"conjured_cauldron", casts:["Tasha's Bubbling Cauldron"], name:"Conjured Cauldron: Tasha's Bubbling Cauldron", level:15, max:always(1), reset:always("long"),
        hint:"Cast Tasha's Bubbling Cauldron without a spell slot or material components."}
    ],
    "Artillerist (2024)": [
      {id:"eldritch_cannon", name:"Eldritch Cannon", level:3, max:always(1), reset:always("long"), slotMin:1,
        hint:"Magic action: create a cannon (two at once from level 15) without spending a spell slot. After that, each one costs a spell slot."}
    ],
    "Battle Smith (2024)": [
      {id:"steel_defender_repair", name:"Steel Defender: Repair", level:3, max:always(3), reset:always("long"),
        roll:{qty:2, die:8, bonusAbility:"int", button:"Repair", label:"Steel Defender: Repair (hit points)"},
        hint:"Your steel defender's action: it or a construct or object within 5 ft regains 2d8 + your INT modifier hit points."},
      {id:"arcane_jolt", name:"Arcane Jolt", level:9,
        max:function(lv, m){ return atLeastOne(m.int); }, reset:always("long"),
        hint:"On a magic weapon or steel defender hit: +2d6 force damage, or heal a creature within 30 ft of the target 2d6 (4d6 from level 15)."}
    ],
    "Armorer (2024)": [
      {id:"giant_stature", name:"Giant Stature (Dreadnaught)", level:3, armorModel:"Dreadnaught",
        max:function(lv, m){ return atLeastOne(m.int); }, reset:always("long"),
        hint:function(lv){ return lv>=15 ? "Bonus action, 1 minute: reach +10 ft, Large or Huge, advantage on Strength checks and saves." : "Bonus action, 1 minute: reach +5 ft and you become Large."; }},
      {id:"perfected_armor_pull", name:"Perfected Armor Pull (Guardian)", level:15, armorModel:"Guardian",
        max:function(lv, m){ return atLeastOne(m.int); }, reset:always("long"),
        hint:"Reaction: pull a Huge or smaller creature ending its turn within 30 ft up to 25 ft toward you (STR save), then attack it if adjacent."},
      {id:"infiltrator_flight", name:"Perfected Armor Flight (Infiltrator)", level:15, armorModel:"Infiltrator",
        max:function(lv, m){ return atLeastOne(m.int); }, reset:always("long"),
        hint:"Bonus action: a fly speed of twice your speed until the end of the turn."}
    ],
    "Armorer": [
      {id:"defensive_field", name:"Defensive Field (Guardian)", level:3, armorModel:"Guardian",
        max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"Guardian model, bonus action: gain temporary HP equal to your artificer level."},
      {id:"perfected_armor_pull", name:"Perfected Armor Pull (Guardian)", level:15, armorModel:"Guardian",
        max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"Guardian model, reaction: pull a creature ending its turn within 30 ft up to 25 ft toward you (STR save), then attack it if adjacent."}
    ]
  },
  "Bard": {
    // The 2024 college of Glamour (p. 65).
    "College of Glamour (2024)": [
      {id:"beguiling_magic", name:"Beguiling Magic", level:3, max:always(1), reset:always("long"), diceRestore:{count:1, key:"Bard:bardic_inspiration", noun:["Bardic Inspiration", "Bardic Inspirations"]},
        hint:function(lv, m){ return "After an enchantment or illusion spell with a slot: a creature within 60 ft makes a WIS save (DC " + (8 + m.pb + m.cha) + ") or is charmed or frightened for 1 minute."; }},
      {id:"mantle_of_majesty", name:"Mantle of Majesty", level:6, max:always(1), reset:always("long"),
        hint:"Bonus action: cast Command without a slot, then again as a bonus action each turn for 1 minute. More uses cost a level 3 or higher slot."},
      {id:"unbreakable_majesty", name:"Unbreakable Majesty", level:14, max:always(1), reset:always("short"),
        hint:"Bonus action for 1 minute: the first hit on you each turn needs a CHA save or it misses."}
    ],
    "College of Eloquence": [
      {id:"universal_speech", name:"Universal Speech", level:6, max:always(1), reset:always("long"),
        slotMin:1,
        hint:function(lv, m){ return "Action: up to " + atLeastOne(m.cha) + " creatures within 60 ft understand you for 1 hour. More uses cost a spell slot."; }},
      {id:"infectious_inspiration", name:"Infectious Inspiration", level:14,
        max:function(lv, m){ return atLeastOne(m.cha); }, reset:always("long"),
        hint:"Reaction when your Bardic Inspiration die helps someone succeed: give another creature within 60 ft a free die."}
    ],
    "College of Creation": [
      {id:"performance_of_creation", name:"Performance of Creation", level:3, max:always(1), reset:always("long"),
        slotMin:2,
        hint:function(lv, m){
          var size = lv>=14 ? "Huge" : lv>=6 ? "Large" : "Medium";
          return (lv>=14 ? "Action: create up to " + Math.max(2, m.cha) + " nonmagical items of any value. Only one can be " + size + ", the rest Small or Tiny." : "Action: create a nonmagical item, " + size + " or smaller, worth up to " + 20 * lv + " gp.") +
            " It lasts " + m.pb + " hours. More uses cost a 2nd-level or higher spell slot.";
        }},
      {id:"animating_performance", name:"Animating Performance", level:6, max:always(1), reset:always("long"), slotMin:3,
        hint:"Action: animate a Large or smaller nonmagical item within 30 ft as your Dancing Item for 1 hour. More uses cost a 3rd-level or higher spell slot."}
    ],
    "College of Glamour": [
      {id:"enthralling_performance", name:"Enthralling Performance", level:3, max:always(1), reset:always("short"),
        hint:function(lv, m){ return "After performing for 1 minute: up to " + atLeastOne(m.cha) + " humanoids that watched make a WIS save or are charmed by you for 1 hour."; }},
      {id:"mantle_of_majesty", name:"Mantle of Majesty", level:6, max:always(1), reset:always("long"),
        hint:"Bonus action: cast Command without a slot, then again as a bonus action each turn for 1 minute (concentration)."},
      {id:"unbreakable_majesty", name:"Unbreakable Majesty", level:14, max:always(1), reset:always("short"),
        hint:"Bonus action for 1 minute: the first time a creature attacks you each turn, it makes a CHA save or must pick another target."}
    ],
    "College of Spirits": [
      {id:"spirit_session", name:"Spirit Session", level:6, max:always(1), reset:always("long"),
        hint:function(lv, m){ return "1-hour ritual during a rest, with up to " + m.pb + " willing creatures including you: learn a divination or necromancy spell of a level no higher than the number taking part."; }}
    ],
    "College of Whispers": [
      {id:"words_of_terror", name:"Words of Terror", level:3, max:always(1), reset:always("short"),
        hint:"After speaking alone with a humanoid for 1 minute: it makes a WIS save or is frightened of you (or someone you choose) for 1 hour."},
      {id:"mantle_of_whispers", name:"Mantle of Whispers", level:6, max:always(1), reset:always("short"),
        hint:"Reaction when a humanoid dies within 30 ft: capture its shadow, then use an action to take on its appearance for 1 hour."},
      {id:"shadow_lore", name:"Shadow Lore", level:14, max:always(1), reset:always("long"),
        hint:"Action: whisper to a creature within 30 ft. On a failed WIS save it is charmed for 8 hours, sure you know its darkest secret."}
    ]
  },
  "Fighter": {
    "Champion": [
      // Survivor (fighter 18): no uses to count, a heal button on its row.
      {id:"survivor", name:"Survivor", level:18, max:always(Infinity), reset:always("long"),
        hint:"At the start of each of your turns, regain 5 + your CON modifier hit points while you have half your hit points or fewer (not at 0)."}
    ],
    /* The 2024 subclasses (Player's Handbook 2024, pp. 93 to 99). */
    "Champion (2024)": [
      {id:"survivor", name:"Survivor", level:18, max:always(Infinity), reset:always("long"),
        hint:"At the start of each of your turns, regain 5 + your CON modifier hit points while you have half your hit points or fewer (not at 0)."}
    ],
    "Battle Master (2024)": [
      {id:"superiority_dice", name:"Superiority Dice", level:3,
        max:function(lv){ return lv>=15 ? 6 : lv>=7 ? 5 : 4; }, reset:always("short"),
        roll:{die:8, dieAt:function(lv){ return lv>=18 ? 12 : lv>=10 ? 10 : 8; }, label:"Superiority die"},
        hint:"d8s (d10 from level 10, d12 from level 18) that fuel your maneuvers."},
      {id:"know_your_enemy", name:"Know Your Enemy", level:7, max:always(1), reset:always("long"),
        hint:"Bonus action: learn a creature's immunities, resistances and vulnerabilities, within 30 ft. A superiority die gives the use back."}
    ],
    "Psi Warrior (2024)": [
      {id:"psionic_energy_dice", name:"Psionic Energy Dice", level:3, pool:true, shortRegain:1,
        max:function(lv){ return lv>=17 ? 12 : lv>=13 ? 10 : lv>=9 ? 8 : lv>=5 ? 6 : 4; }, reset:always("short"),
        roll:{die:6, dieAt:function(lv){ return lv>=17 ? 12 : lv>=11 ? 10 : lv>=5 ? 8 : 6; }, bonusAbility:"int", min:1, label:"Protective Field: damage prevented", button:"Protective Field"},
        hint:"Fuel Protective Field, Psionic Strike and extra uses of your other psionic features. One back on a short rest, all on a long rest."},
      {id:"telekinetic_movement", name:"Telekinetic Movement", level:3, max:always(1), reset:always("short"),
        hint:"Magic action: move a loose Large or smaller object or a willing creature within 30 ft up to 30 ft. More uses cost a Psionic Energy Die."},
      {id:"psi_powered_leap", name:"Psi-Powered Leap", level:7, max:always(1), reset:always("short"),
        hint:"Bonus action: fly speed of twice your speed until the end of the turn. More uses cost a Psionic Energy Die."},
      {id:"bulwark_of_force", name:"Bulwark of Force", level:15, max:always(1), reset:always("long"),
        hint:"Bonus action: up to INT mod creatures within 30 ft (you included) gain half cover for 1 minute. More uses cost a Psionic Energy Die."},
      {id:"telekinetic_master", casts:["Telekinesis"], name:"Telekinetic Master", level:18, max:always(1), reset:always("long"),
        hint:"Cast Telekinesis free, with a weapon attack as a bonus action each turn while you concentrate. More uses cost a Psionic Energy Die."}
    ],
    "Battle Master": [
      {id:"superiority_dice", name:"Superiority Dice", level:3,
        max:function(lv){ return lv>=15 ? 6 : lv>=7 ? 5 : 4; }, reset:always("short"), initiativeRegain:15,
        roll:{die:8, dieAt:function(lv){ return lv>=18 ? 12 : lv>=10 ? 10 : 8; }, label:"Superiority die"},
        hint:"d8s (d10 from level 10, d12 from level 18) that fuel your maneuvers. Relentless (level 15) gives one back on initiative if you have none."}
    ],
    "Echo Knight": [
      {id:"unleash_incarnation", name:"Unleash Incarnation", level:3,
        max:function(lv, m){ return atLeastOne(m.con); }, reset:always("long"), initiativeRegain:18,
        hint:"When you take the Attack action, make one additional melee attack from your echo's position."},
      {id:"shadow_martyr", name:"Shadow Martyr", level:10, max:always(1), reset:always("short"),
        hint:"Reaction: teleport your echo next to a creature about to be attacked. The attack targets the echo instead."},
      {id:"reclaim_potential", name:"Reclaim Potential", level:15,
        max:function(lv, m){ return atLeastOne(m.con); }, reset:always("long"),
        hint:"When your echo is destroyed by damage: gain 2d6 + CON mod temporary HP (if you have none)."}
    ],
    "Rune Knight": [
      {id:"rune_invocations", name:"Rune Invocations", level:3,
        max:function(lv){ return (lv>=15 ? 5 : lv>=10 ? 4 : lv>=7 ? 3 : 2) * (lv>=15 ? 2 : 1); }, reset:always("short"),
        hint:"Invoke each rune you know once per short or long rest (twice from level 15, Master of Runes). One pip per invocation across all your runes."},
      {id:"giants_might", name:"Giant's Might", level:3,
        max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"Bonus action for 1 minute: become Large, advantage on STR checks and saves, +1d6 damage once per turn (1d8 at 10, 1d10 at 18)."},
      {id:"runic_shield", name:"Runic Shield", level:7,
        max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"Reaction: force a reroll when another creature within 60 ft is hit by an attack roll."}
    ],
    "Cavalier": [
      {id:"unwavering_mark", name:"Unwavering Mark (Special Attack)", level:3,
        // DM-approved: STR or DEX modifier, whichever is higher.
        max:function(lv, m){ return atLeastOne(Math.max(m.str, m.dex)); }, reset:always("long"),
        hint:"Bonus action: attack a marked creature that damaged someone else, with advantage and + half your fighter level damage."},
      {id:"warding_maneuver", name:"Warding Maneuver", level:7,
        max:function(lv, m){ return atLeastOne(m.con); }, reset:always("long"),
        roll:{die:8, label:"Warding Maneuver: added to AC", needs:"meleeOrShield"},
        hint:"Reaction: add 1d8 to the AC of you or an adjacent creature against a hit, with resistance if it still hits."}
    ],
    "Samurai": [
      {id:"fighting_spirit", name:"Fighting Spirit", level:3,
        max:always(3), reset:always("long"), initiativeRegain:10,
        hint:"Bonus action: advantage on weapon attacks until the end of your turn, and gain 5 temporary HP (10 at level 10, 15 at level 15)."},
      {id:"strength_before_death", name:"Strength Before Death", level:18, max:always(1), reset:always("long"),
        hint:"Reaction when dropped to 0 HP: take an extra turn immediately before falling unconscious."}
    ],
    "Arcane Archer": [
      {id:"arcane_shot", name:"Arcane Shot", level:3, max:always(2), reset:always("short"), initiativeRegain:15,
        hint:"Once per turn, apply an Arcane Shot option to an arrow fired as part of the Attack action. Regain one on initiative if empty (level 15)."}
    ],
    "Gunslinger": [
      {id:"grit_points", name:"Grit Points", level:3,
        max:function(lv, m){ return atLeastOne(m.wis); }, reset:always("short"),
        hint:"Fuel your trick shots and Rapid Repair. Regain one on a natural 20 with a firearm or a killing blow to a significant threat, and all of them after a short or long rest."}
    ],
    "Psi Warrior": [
      {id:"psionic_energy_dice", name:"Psionic Energy Dice", level:3, pool:true,
        max:function(lv, m){ return m.pb * 2; }, reset:always("long"),
        roll:{die:6, dieAt:function(lv){ return lv>=17 ? 12 : lv>=11 ? 10 : lv>=5 ? 8 : 6; }, bonusAbility:"int", min:1, label:"Protective Field: damage prevented", button:"Protective Field"},
        hint:"Fuel Protective Field, Psionic Strike and extra uses of your other psionic features. Bonus action: regain one (once per short or long rest)."},
      {id:"telekinetic_movement", name:"Telekinetic Movement", level:3, max:always(1), reset:always("short"),
        hint:"Action: move a Large or smaller object or a willing creature within 30 ft up to 30 ft. More uses cost a Psionic Energy die."},
      {id:"psi_powered_leap", name:"Psi-Powered Leap", level:7, max:always(1), reset:always("short"),
        hint:"Bonus action: flying speed equal to twice your walking speed until the end of the turn. More uses cost a Psionic Energy die."},
      {id:"bulwark_of_force", name:"Bulwark of Force", level:15, max:always(1), reset:always("long"),
        hint:"Bonus action: up to INT mod creatures within 30 ft (you included) gain half cover for 1 minute. More uses cost a Psionic Energy die."},
      {id:"telekinetic_master", casts:["Telekinesis"], name:"Telekinetic Master", level:18, max:always(1), reset:always("long"),
        hint:"Cast Telekinesis without a slot. Make a weapon attack as a bonus action each turn you concentrate on it. More uses cost a Psionic Energy die."}
    ]
  },
  "Gunslinger": {
    "Marksman": [
      {id:"expert_sniper", name:"Expert Sniper", level:1, max:always(1), reset:always("long"),
        hint:"After you see an attack roll, add your Perception bonus to it. The dice tray offers it."},
      {id:"predicted_critical", name:"Predicted Critical", level:14,
        max:function(lv, m){ return Math.floor(m.pb / 2); }, reset:always("long"),
        hint:"Before a firearm attack with advantage: a hit becomes a critical hit. Start it on Active effects."}
    ],
    "Eldritch Gunman": [
      {id:"bullet_ward", name:"Bullet Ward", level:3, enchantment:"bullet_ward", max:function(lv, m){ return Math.max(0, m.int); }, reset:always("short"),
        hint:"Shoot yourself or an ally with your enchanted firearm: 1d8 + INT temporary hit points."}
    ],
    "Marshal": [
      {id:"pinpoint_control", name:"Pinpoint Control", level:14, max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"Disarm, Hobble or Interrupt a target. The dice tray offers them after a firearm attack."}
    ],
    "Outlaw": [
      {id:"duel", name:"Duel", level:18, max:always(1), reset:always("long"),
        hint:"Challenge a creature you can see within 30 ft. Start it on Active effects."}
    ]
  },
  "Monk": {
    // The 2024 subclasses (Player's Handbook 2024, pp. 104 to 107).
    "Warrior of the Open Hand": [
      {id:"wholeness_of_body", name:"Wholeness of Body", level:6,
        max:function(lv, m){ return Math.max(1, m.wis); }, reset:always("long"),
        roll:{qty:1, dieAt:function(lv){ return lv>=17 ? 12 : lv>=11 ? 10 : 8; }, bonusAbility:"wis", heal:true, min:1, button:"Heal", label:"Wholeness of Body: hit points regained"},
        hint:"Bonus action: regain your Martial Arts die + WIS modifier hit points (at least 1)."}
    ],
    "Warrior of Mercy": [
      {id:"flurry_of_healing_and_harm", name:"Flurry of Healing and Harm", level:11,
        max:function(lv, m){ return Math.max(1, m.wis); }, reset:always("long"),
        hint:"With Flurry of Blows: Hand of Healing on each strike, or Hand of Harm with a strike, without spending Focus."},
      {id:"hand_of_ultimate_mercy", name:"Hand of Ultimate Mercy", level:17, max:always(1), reset:always("long"),
        hint:"Magic action, 5 Focus: revive a creature dead under 24 hours with 4d10 + WIS mod HP."}
    ],
    "Way of the Open Hand": [
      {id:"wholeness_of_body", name:"Wholeness of Body", level:6, max:always(1), reset:always("long"),
        heal:function(lv){ return 3 * lv; },
        hint:"Action: regain hit points equal to three times your monk level."}
    ],
    "Way of Mercy": [
      {id:"hand_of_ultimate_mercy", name:"Hand of Ultimate Mercy", level:17, max:always(1), reset:always("long"),
        hint:"Action, 5 ki: revive a creature dead under 24 hours with 4d10 + WIS mod HP."}
    ],
    "Way of the Ascendant Dragon": [
      {id:"draconic_presence", name:"Draconic Presence", level:3, max:always(1), reset:always("long"),
        hint:"Reaction: reroll a failed CHA (Intimidation or Persuasion) check. Spent only when the reroll succeeds."},
      {id:"breath_of_the_dragon", name:"Breath of the Dragon", level:3,
        max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"Replace one attack with a 20-ft cone or 30-ft line of elemental damage (DEX save). When out, spend 2 ki instead."},
      {id:"wings_unfurled", name:"Wings Unfurled", level:6,
        max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"When you use Step of the Wind, gain a flying speed equal to your walking speed until the end of the turn."},
      {id:"aspect_of_the_wyrm", name:"Aspect of the Wyrm", level:11, max:always(1), reset:always("long"),
        hint:"Bonus action: 10-ft aura for 1 minute with Frightful Presence or elemental resistance. More uses cost 3 ki."}
    ]
  },
  "Paladin": {
    // The 2024 oaths (pp. 113 to 116). A level 5 slot pays once the capstone is
    // spent (the Active effects card offers it).
    "Oath of Devotion (2024)": [
      {id:"holy_nimbus", name:"Holy Nimbus", level:20, max:always(1), reset:always("long"),
        hint:function(lv, m){ return "Bonus action for 10 minutes: enemies starting their turn in your aura take " + (Math.max(0, m.cha) + m.pb) + " radiant damage. More uses cost a level 5 slot."; }}
    ],
    "Oath of Glory (2024)": [
      {id:"glorious_defense", name:"Glorious Defense", level:15,
        max:function(lv, m){ return atLeastOne(m.cha); }, reset:always("long"),
        hint:function(lv, m){ return "Reaction when you or a creature within 10 ft is hit: +" + atLeastOne(m.cha) + " to its AC against that attack. If it misses, make a weapon attack against the attacker."; }},
      {id:"living_legend", name:"Living Legend", level:20, max:always(1), reset:always("long"),
        hint:"Bonus action for 10 minutes: advantage on CHA checks, turn one miss per turn into a hit, reroll failed saves. More uses cost a level 5 slot."}
    ],
    "Oath of the Ancients (2024)": [
      {id:"undying_sentinel", name:"Undying Sentinel", level:15, max:always(1), reset:always("long"),
        hint:function(lv){ return "When reduced to 0 HP and not killed outright, drop to 1 HP instead and regain " + 3 * lv + " HP."; }},
      {id:"elder_champion", name:"Elder Champion", level:20, max:always(1), reset:always("long"),
        hint:"Bonus action for 1 minute: regain 10 HP each turn, cast action spells as bonus actions, enemies in your aura save at disadvantage. More uses cost a level 5 slot."}
    ],
    "Oath of Vengeance (2024)": [
      {id:"avenging_angel", name:"Avenging Angel", level:20, max:always(1), reset:always("long"),
        hint:"Bonus action for 10 minutes: fly 60 ft and frighten enemies in your aura (WIS save). More uses cost a level 5 slot."}
    ],
    "Oath of Devotion": [
      {id:"holy_nimbus", name:"Holy Nimbus", level:20, max:always(1), reset:always("long"),
        hint:"Action for 1 minute: 30-ft bright light that deals 10 radiant to enemies starting their turn in it."}
    ],
    "Oath of the Ancients": [
      {id:"undying_sentinel", name:"Undying Sentinel", level:15, max:always(1), reset:always("long"),
        hint:"When reduced to 0 HP and not killed outright, drop to 1 HP instead."},
      {id:"elder_champion", name:"Elder Champion", level:20, max:always(1), reset:always("long"),
        hint:"Action for 1 minute: regain 10 HP each turn, cast 1-action paladin spells as bonus actions, nearby enemies save at disadvantage."}
    ],
    "Oath of Vengeance": [
      {id:"avenging_angel", name:"Avenging Angel", level:20, max:always(1), reset:always("long"),
        hint:"Action for 1 hour: 60-ft flight and a 30-ft aura that frightens enemies (WIS save)."}
    ],
    "Oath of Conquest": [
      {id:"invincible_conqueror", name:"Invincible Conqueror", level:20, max:always(1), reset:always("long"),
        hint:"Action for 1 minute: resistance to all damage, an extra attack, and melee crits on 19 or 20."}
    ],
    "Oathbreaker": [
      {id:"dread_lord", name:"Dread Lord", level:20, max:always(1), reset:always("long"),
        hint:"Action for 1 minute: 30-ft aura of gloom. Frightened enemies take 4d10 psychic, bonus action shadow attack for 3d10 + CHA."}
    ],
    "Oath of Glory": [
      {id:"glorious_defense", name:"Glorious Defense", level:15,
        max:function(lv, m){ return atLeastOne(m.cha); }, reset:always("long"),
        hint:function(lv, m){ return "Reaction when you or a creature within 10 ft is hit: +" + atLeastOne(m.cha) + " to its AC against that attack. If the attack misses, make a weapon attack against the attacker."; }},
      {id:"living_legend", name:"Living Legend", level:20, max:always(1), reset:always("long"),
        hint:"Bonus action for 1 minute: advantage on CHA checks, turn one miss per turn into a hit, reroll failed saves. More uses cost a 5th-level slot."}
    ],
    "Oath of the Crown": [
      {id:"exalted_champion", name:"Exalted Champion", level:20, max:always(1), reset:always("long"),
        hint:"Action for 1 hour: resist nonmagical weapon damage. Allies within 30 ft get advantage on death saves, and you all get advantage on WIS saves."}
    ],
    "Oath of the Watchers": [
      {id:"mortal_bulwark", name:"Mortal Bulwark", level:20, max:always(1), reset:always("long"),
        hint:"Bonus action for 1 minute: truesight 120 ft, advantage against extraplanar creatures, and banish them on a hit (CHA save). More uses cost a 5th-level slot."}
    ]
  },
  "Ranger": {
    // The 2024 subclasses (pp. 124 to 126).
    "Fey Wanderer (2024)": [
      {id:"fey_reinforcements", casts:["Summon Fey"], name:"Fey Reinforcements (Free Summon Fey)", level:11, max:always(1), reset:always("long"),
        hint:"Cast Summon Fey without a spell slot. It can skip concentration and last 1 minute."},
      {id:"misty_wanderer", casts:["Misty Step"], name:"Misty Wanderer", level:15, max:function(lv, m){ return atLeastOne(m.wis); }, reset:always("long"),
        hint:"Cast Misty Step without a spell slot, bringing one willing creature within 5 ft."}
    ],
    "Gloom Stalker (2024)": [
      {id:"dreadful_strike", name:"Dreadful Strike", level:3, max:function(lv, m){ return atLeastOne(m.wis); }, reset:always("long"),
        hint:function(lv, m){ return "Once per turn on a weapon hit: +" + (lv>=11 ? "2d8" : "2d6") + " psychic, from the weapon card." + (lv>=11 ? " Mass Fear's WIS save DC is " + (8 + m.pb + m.wis) + "." : ""); }}
    ],
    "Fey Wanderer": [
      {id:"fey_reinforcements", casts:["Summon Fey"], name:"Fey Reinforcements (Free Summon Fey)", level:11, max:always(1), reset:always("long"),
        hint:"Cast Summon Fey without a spell slot. It can skip concentration and last 1 minute."},
      {id:"misty_wanderer", casts:["Misty Step"], name:"Misty Wanderer", level:15, max:function(lv, m){ return atLeastOne(m.wis); }, reset:always("long"),
        hint:"Cast Misty Step without a spell slot, bringing one willing creature within 5 ft."}
    ],
    "Horizon Walker": [
      {id:"detect_portal", name:"Detect Portal", level:3, max:always(1), reset:always("short"),
        hint:"Action: sense the distance and direction to the closest planar portal within 1 mile."},
      {id:"ethereal_step", casts:["Etherealness"], name:"Ethereal Step", level:7, max:always(1), reset:always("short"),
        hint:"Bonus action: cast Etherealness on yourself until the end of the turn."}
    ],
    "Drakewarden": [
      {id:"summon_drake", name:"Drake Companion (Summon)", level:3, max:always(1), reset:always("long"), slotMin:1,
        hint:"Action: summon your drake. More summons cost a 1st-level or higher spell slot."},
      {id:"drakes_breath", name:"Drake's Breath", level:11, max:always(1), reset:always("long"), slotMin:3,
        roll:{die:6, qtyAt:function(lv){ return lv>=15 ? 10 : 8; }, button:"Breathe", label:"Drake's Breath (half on a success)"},
        hint:function(lv, m){ return "Action: 30-ft cone, DEX save DC " + (8 + m.pb + m.wis) + ". More uses cost a 3rd-level or higher slot."; }},
      {id:"reflexive_resistance", name:"Reflexive Resistance", level:15, max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"Reaction: give yourself or your drake resistance to damage taken within 30 ft of each other."}
    ],
    "Monster Slayer": [
      {id:"hunters_sense", name:"Hunter's Sense", level:3,
        max:function(lv, m){ return atLeastOne(m.wis); }, reset:always("long"),
        hint:"Action: learn a creature's damage immunities, resistances and vulnerabilities (within 60 ft)."},
      {id:"magic_users_nemesis", name:"Magic-User's Nemesis", level:11, max:always(1), reset:always("short"),
        hint:"Reaction: a creature casting a spell or teleporting within 60 ft makes a WIS save or the spell or teleport fails."}
    ],
    "Swarmkeeper": [
      {id:"writhing_tide", name:"Writhing Tide", level:7,
        max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"Bonus action: gain a 10-ft flying speed and hover for 1 minute."},
      {id:"swarming_dispersal", name:"Swarming Dispersal", level:15,
        max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"Reaction when you take damage: resist it and teleport up to 30 ft to a space you can see."}
    ]
  },
  "Sorcerer": {
    // The 2024 origins (pp. 145 to 150).
    "Wild Magic Sorcery": [
      {id:"tides_of_chaos", name:"Tides of Chaos", level:3, max:always(1), reset:always("long"),
        hint:"Advantage on one d20 test. It comes back when you cast a sorcerer spell with a slot, which also rolls a surge."},
      {id:"tamed_surge", name:"Tamed Surge", level:18, max:always(1), reset:always("long"),
        hint:"After a sorcerer spell with a slot: pick any surge effect but the last row."}
    ],
    "Clockwork Sorcery": [
      {id:"restore_balance", name:"Restore Balance", level:3,
        max:function(lv, m){ return atLeastOne(m.cha); }, reset:always("long"),
        hint:"Reaction: cancel advantage or disadvantage on a d20 roll by a creature within 60 ft."},
      {id:"trance_of_order", name:"Trance of Order", level:14, max:always(1), reset:always("long"),
        hint:"Bonus action for 1 minute: no advantage against you, and d20 tests of 9 or lower count as 10. More uses cost 5 sorcery points."},
      {id:"clockwork_cavalcade", name:"Clockwork Cavalcade", level:18, max:always(1), reset:always("long"), againPoints:7,
        hint:"Magic action: 30-ft cube heals up to 100 HP, repairs objects and ends spells of level 6 or lower. More uses cost 7 sorcery points."}
    ],
    "Aberrant Sorcery": [
      {id:"warping_implosion", name:"Warping Implosion", level:18, max:always(1), reset:always("long"), againPoints:5,
        roll:{qty:3, die:10, button:"Implode", label:"Warping Implosion (force, STR save)"},
        hint:"Magic action: teleport 120 ft. Creatures near your old space take 3d10 force and are pulled (STR save). More uses cost 5 sorcery points."}
    ],
    "Draconic Sorcery": [
      {id:"dragon_wings", name:"Dragon Wings", level:14, max:always(1), reset:always("long"),
        hint:"Bonus action: fly 60 ft for 1 hour, from the Active effects card. More uses cost 3 sorcery points."},
      {id:"dragon_companion", casts:["Summon Dragon"], name:"Dragon Companion (Free Summon Dragon)", level:18, max:always(1), reset:always("long"),
        hint:"Cast Summon Dragon without a spell slot. It can skip concentration and last 1 minute."}
    ],
    "Wild Magic": [
      {id:"tides_of_chaos", name:"Tides of Chaos", level:1, max:always(1), reset:always("long"),
        hint:"Gain advantage on one attack roll, ability check or saving throw. Also comes back when you roll a Wild Magic Surge."}
    ],
    "Shadow Magic": [
      {id:"strength_of_the_grave", name:"Strength of the Grave", level:1, max:always(1), reset:always("long"),
        hint:"When damage would drop you to 0 HP, make a CHA save (DC 5 + damage dealt) to drop to 1 HP instead. Doesn't work vs radiant or crits."}
    ],
    "Clockwork Soul": [
      {id:"restore_balance", name:"Restore Balance", level:1,
        max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"Reaction: cancel advantage or disadvantage on a d20 roll by a creature within 60 ft."},
      {id:"trance_of_order", name:"Trance of Order", level:14, max:always(1), reset:always("long"),
        hint:"Bonus action for 1 minute: no advantage against you, treat d20 rolls of 9 or lower as 10. More uses cost 5 sorcery points."},
      {id:"clockwork_cavalcade", name:"Clockwork Cavalcade", level:18, max:always(1), reset:always("long"), againPoints:7,
        hint:"Action: 30-ft cube heals up to 100 HP, repairs objects and ends spells of 6th level or lower. More uses cost 7 sorcery points."}
    ],
    "Aberrant Mind": [
      {id:"warping_implosion", name:"Warping Implosion", level:18, max:always(1), reset:always("long"), againPoints:5,
        roll:{qty:3, die:10, button:"Implode", label:"Warping Implosion (force, STR save)"},
        hint:"Action: teleport 120 ft. Creatures near your old space take 3d10 force and are pulled (STR save). More uses cost 5 sorcery points."}
    ],
    "Divine Soul": [
      {id:"favored_by_the_gods", name:"Favored by the Gods", level:1, max:always(1), reset:always("short"),
        hint:"When you fail a save or miss an attack, add 2d4 to the total."},
      {id:"unearthly_recovery", name:"Unearthly Recovery", level:18, max:always(1), reset:always("long"),
        hint:"Bonus action below half HP: regain half your hit point maximum."}
    ],
    "Storm Sorcery": [
      {id:"wind_soul", name:"Wind Soul (Share Flight)", level:18, max:always(1), reset:always("short"),
        hint:"Action: drop your flying speed to 30 ft for 1 hour and give up to 3 + CHA mod creatures within 30 ft a 30-ft flying speed."}
    ],
    "Lunar Sorcery": [
      {id:"lunar_embodiment", casts:lunarSpells, name:"Lunar Embodiment (Free Spell)", level:1, max:function(lv){ return lv>=6 ? 3 : 1; }, reset:always("long"),
        hint:function(lv){ return "Choose your phase after each long rest, and cast its 1st-level spell without a slot" + (lv>=6 ? ". With Waxing and Waning, each phase's spell once." : "."); }},
      {id:"lunar_boons", name:"Lunar Boons", level:6,
        max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"Spend 1 fewer sorcery point on Metamagic for a spell from a school tied to your current phase."},
      {id:"lunar_phenomenon", name:"Lunar Phenomenon", level:18, max:always(3), reset:always("long"),
        hint:"Bonus action: your current phase's power, each one once per long rest. Using one again costs 5 sorcery points."}
    ]
  },
  "Warlock": {
    "The Fiend": [
      {id:"dark_ones_blessing", name:"Dark One's Blessing", level:1, max:always(Infinity), reset:always("long"),
        hint:"When you reduce a hostile creature to 0 hit points."},
      {id:"fiendish_resilience", name:"Fiendish Resilience", level:10, max:always(Infinity), reset:always("long"),
        hint:"When you finish a short or long rest, choose a damage type to resist. Magical and silvered weapons ignore it."},
      {id:"dark_ones_own_luck", name:"Dark One's Own Luck", level:6, max:always(1), reset:always("short"),
        hint:"Add a d10 to an ability check or saving throw after seeing the roll."},
      {id:"hurl_through_hell", name:"Hurl Through Hell", level:14, max:always(1), reset:always("long"),
        roll:{qty:10, die:10, button:"Hurl", label:"Hurl Through Hell (Psychic, not a fiend)"},
        hint:"On a hit: send the target through the lower planes until the end of your next turn (10d10 psychic unless it's a fiend)."}
    ],
    "The Archfey": [
      {id:"fey_presence", name:"Fey Presence", level:1, max:always(1), reset:always("short"),
        hint:"Action: creatures in a 10-ft cube from you make a WIS save or are charmed or frightened until the end of your next turn."},
      {id:"misty_escape", name:"Misty Escape", level:6, max:always(1), reset:always("short"),
        hint:"Reaction when you take damage: turn invisible and teleport up to 60 ft."},
      {id:"dark_delirium", name:"Dark Delirium", level:14, max:always(1), reset:always("short"),
        hint:"Action: a creature within 60 ft makes a WIS save or is lost in an illusory realm, charmed or frightened (concentration, 1 minute)."}
    ],
    "The Great Old One": [
      {id:"entropic_ward", name:"Entropic Ward", level:6, max:always(1), reset:always("short"),
        hint:"Reaction: impose disadvantage on an attack against you. If it misses, advantage on your next attack against it."}
    ],
    // The 2024 patrons (pp. 159 to 163).
    "Archfey Patron": [
      {id:"steps_of_the_fey", casts:["Misty Step"], name:"Steps of the Fey (Free Misty Step)", level:3, max:function(lv, m){ return atLeastOne(m.cha); }, reset:always("long"),
        roll:{die:10, temp:true, button:"Refreshing Step", label:"Refreshing Step: temporary HP"},
        hint:"Cast Misty Step without a spell slot, with one of its effects."},
      {id:"beguiling_defenses", name:"Beguiling Defenses (Halve Damage)", level:10, max:always(1), reset:always("long"), slotMin:1, pactSlot:true,
        hint:"Reaction when a creature you see hits you: halve the damage. It makes a WIS save or takes psychic damage equal to what you take. A pact slot uses it again."}
    ],
    "Celestial Patron": [
      {id:"healing_light", name:"Healing Light", level:3, pool:true,
        max:function(lv){ return 1 + lv; }, reset:always("long"),
        hint:"Bonus action: spend d6s from this pool (max CHA mod at once) to heal yourself or a creature within 60 ft."},
      {id:"searing_vengeance", name:"Searing Vengeance", level:14, max:always(1), reset:always("long"),
        hint:"When you or an ally within 60 ft is about to make a death save: it regains half its max HP. Creatures you choose within 30 ft take 2d8 + CHA radiant."}
    ],
    "Fiend Patron": [
      {id:"dark_ones_blessing", name:"Dark One's Blessing", level:3, max:always(Infinity), reset:always("long"),
        hint:"When you reduce an enemy to 0 hit points, or someone else does within 10 feet of you."},
      {id:"fiendish_resilience", name:"Fiendish Resilience", level:10, max:always(Infinity), reset:always("long"),
        hint:"When you finish a short or long rest, choose a damage type other than force to resist."},
      {id:"dark_ones_own_luck", name:"Dark One's Own Luck", level:6, max:function(lv, m){ return atLeastOne(m.cha); }, reset:always("long"),
        hint:"Add a d10 to an ability check or saving throw after seeing the roll, once per roll."},
      {id:"hurl_through_hell", name:"Hurl Through Hell", level:14, max:always(1), reset:always("long"), slotMin:1, pactSlot:true,
        roll:{qty:8, die:10, button:"Hurl", label:"Hurl Through Hell (Psychic, not a fiend)"},
        hint:"Once per turn on a hit: a CHA save or the target goes through the Lower Planes (8d10 psychic unless it's a fiend). A pact slot uses it again."}
    ],
    "Great Old One Patron": [
      {id:"clairvoyant_combatant", name:"Clairvoyant Combatant", level:6, max:always(1), reset:always("short"), slotMin:1, pactSlot:true,
        hint:"When you link with Awakened Mind: a WIS save or it has disadvantage on attacks against you, and you advantage on attacks against it. A pact slot uses it again."}
    ],
    "The Hexblade": [
      {id:"hexblades_curse", name:"Hexblade's Curse", level:1, max:always(1), reset:always("short"),
        hint:"Bonus action: curse a creature within 30 ft: add proficiency to damage, crit on a 19 or 20, regain HP equal to warlock level + CHA when it dies."},
      {id:"accursed_specter", name:"Accursed Specter", level:6, max:always(1), reset:always("long"),
        hint:"When you slay a humanoid: raise its spirit as a specter that serves you until your next long rest."}
    ],
    "The Celestial": [
      {id:"healing_light", name:"Healing Light", level:1, pool:true,
        max:function(lv){ return 1 + lv; }, reset:always("long"),
        hint:"Bonus action: spend d6s from this pool (max CHA mod at once) to heal a creature within 60 ft."},
      {id:"searing_vengeance", name:"Searing Vengeance", level:14, max:always(1), reset:always("long"),
        hint:"Instead of a death save: regain half your max HP and stand. Creatures of your choice within 30 ft take 2d8 + CHA radiant and are blinded."}
    ],
    "The Fathomless": [
      {id:"tentacle_of_the_deeps", name:"Tentacle of the Deeps", level:1, max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"Bonus action: a 1-minute spectral tentacle within 60 ft that strikes for 1d8 cold (2d8 from level 10) and slows."},
      {id:"grasping_tentacles", casts:["Evard's Black Tentacles"], name:"Grasping Tentacles (Free Casting)", level:10, max:always(1), reset:always("long"),
        hint:"Cast Evard's Black Tentacles without a spell slot. Gain temp HP equal to your warlock level."},
      {id:"fathomless_plunge", name:"Fathomless Plunge", level:14, max:always(1), reset:always("short"),
        hint:"Action: teleport you and up to five willing creatures within 30 ft up to 1 mile, to water you've seen."}
    ],
    "The Genie": [
      {id:"bottled_respite", name:"Bottled Respite", level:1, max:always(1), reset:always("long"),
        hint:"Action: vanish into your vessel for up to twice your proficiency bonus in hours."},
      {id:"elemental_gift_flight", name:"Elemental Gift (Flight)", level:6, max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"Bonus action: 30-ft flying speed with hover for 10 minutes."},
      {id:"limited_wish", name:"Limited Wish", level:14, max:always(1), reset:always("manual"),
        hint:"Action: the effect of any spell of 6th level or lower with a casting time of 1 action, from any class's list. It comes back after 1d4 long rests."}
    ],
    "The Undead": [
      {id:"form_of_dread", name:"Form of Dread", level:1,
        max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"Bonus action for 1 minute: 1d10 + warlock level temp HP, immune to fear, and frighten a creature you hit once per turn (WIS save)."},
      {id:"necrotic_husk", name:"Necrotic Husk", level:10, max:always(1), reset:always("manual"),
        hint:"Reaction when you would drop to 0 HP: 1 HP instead, 2d10 + warlock level necrotic around you and 1 exhaustion. The button is with your death saves. It comes back after 1d4 long rests."},
      {id:"spirit_projection", name:"Spirit Projection", level:14, max:always(1), reset:always("long"),
        hint:"Action: project your spirit for up to 1 hour, with flight, weapon resistance and easier conjuration and necromancy spells."}
    ],
    "The Undying": [
      {id:"defy_death", name:"Defy Death", level:6, max:always(1), reset:always("long"),
        roll:{die:8, bonusAbility:"con", min:1, heal:true, button:"Heal", label:"Defy Death"},
        hint:"When you succeed on a death save or stabilize someone with Spare the Dying, regain 1d8 + CON mod HP."},
      {id:"indestructible_life", name:"Indestructible Life", level:14, max:always(1), reset:always("short"),
        roll:{die:8, bonusLevel:true, heal:true, button:"Heal", label:"Indestructible Life"},
        hint:"Bonus action: regain 1d8 + warlock level HP, and reattach a severed body part held in place."}
    ]
  },
  "Wizard": {
    "School of Evocation": [
      {id:"overchannel_free", name:"Overchannel (Free Use)", level:14, max:always(1), reset:always("long"),
        hint:"Maximize a 1st to 5th level damaging spell with no drawback. Later uses before a long rest deal you 2d12 necrotic per spell level (and more each time)."}
    ],
    "School of Abjuration": [
      {id:"arcane_ward", name:"Arcane Ward HP", level:2, pool:true, max:function(lv, m){ return lv*2 + m.int; }, reset:always("long"),
        hint:"Once it's up, it takes damage before you do. An abjuration spell of 1st level or higher gives it twice the spell's level."}
    ],
    "School of Divination": [
      {id:"portent", name:"Portent Dice", level:2,
        max:function(lv){ return lv>=14 ? 3 : 2; }, reset:always("long"), ownControls:true,
        hint:"After each long rest, roll your foretelling dice here. Before a roll you can see, swap one in for the d20. Once per turn."},
      {id:"expert_divination", name:"Expert Divination", level:6, max:always(Infinity), reset:always("long"),
        hint:"When you cast a divination spell of 2nd level or higher with a slot: get back a spent slot of a lower level, 5th at most."},
      {id:"third_eye", name:"The Third Eye", level:10, max:always(1), reset:always("short"),
        hint:"Action: darkvision, ethereal sight, read any language, or see invisibility within 10 ft, until your next rest."}
    ],
    "School of Necromancy": [
      {id:"grim_harvest", name:"Grim Harvest", level:2, max:always(Infinity), reset:always("long"),
        hint:"Once per turn, when you kill one or more creatures with a spell of 1st level or higher. Not constructs or undead."}
    ],
    "School of Illusion": [
      {id:"illusory_self", name:"Illusory Self", level:10, max:always(1), reset:always("short"),
        hint:"Reaction: an attack against you automatically misses."}
    ],
    // The 2024 subclasses (pp. 172 to 175), sharing the 2014 rows' ids.
    "Abjurer": [
      {id:"arcane_ward", name:"Arcane Ward HP", level:3, pool:true, max:function(lv, m){ return lv*2 + m.int; }, reset:always("long"),
        hint:"Once it's up, it takes damage before you do. An abjuration spell cast with a slot gives it twice the slot's level."}
    ],
    "Diviner": [
      {id:"portent", name:"Portent Dice", level:3,
        max:function(lv){ return lv>=14 ? 3 : 2; }, reset:always("long"), ownControls:true,
        hint:"After each long rest, roll your foretelling dice here. Before a d20 test you can see, swap one in for the d20. Once per turn."},
      {id:"expert_divination", name:"Expert Divination", level:6, max:always(Infinity), reset:always("long"),
        hint:"When you cast a divination spell with a level 2+ slot: get back a spent slot of a lower level, level 5 at most."},
      {id:"third_eye", name:"The Third Eye", level:10, max:always(1), reset:always("short"),
        hint:"Bonus action: darkvision 120 ft, read any language, or See Invisibility without a slot, until your next rest."}
    ],
    "Evoker": [
      {id:"overchannel_free", name:"Overchannel (Free Use)", level:14, max:always(1), reset:always("long"),
        hint:"Maximize a level 1 to 5 damaging spell with no drawback. Later uses before a long rest deal you 2d12 necrotic per slot level (and more each time)."}
    ],
    "Illusionist": [
      {id:"phantasmal_beast", casts:["Summon Beast"], name:"Phantasmal Creatures (Free Summon Beast)", level:6, max:always(1), reset:always("long"),
        hint:"Cast Summon Beast as an illusion without a spell slot. The creature has half its hit points."},
      {id:"phantasmal_fey", casts:["Summon Fey"], name:"Phantasmal Creatures (Free Summon Fey)", level:6, max:always(1), reset:always("long"),
        hint:"Cast Summon Fey as an illusion without a spell slot. The creature has half its hit points."},
      {id:"illusory_self", name:"Illusory Self", level:10, max:always(1), reset:always("short"), slotMin:2,
        hint:"Reaction when a creature hits you with an attack roll: it misses. A level 2+ slot uses it again."}
    ],
    "Bladesinging": [
      {id:"bladesong", name:"Bladesong", level:2,
        max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"Bonus action for 1 minute: +INT to AC and concentration saves, +10 ft speed, advantage on Acrobatics."}
    ],
    "War Magic": [
      {id:"power_surges", name:"Power Surges", level:6, max:function(lv, m){ return atLeastOne(m.int); }, reset:always("manual"),
        hint:"Spend one (once per turn) for + half your wizard level force damage with a wizard spell. Resets to 1 after a long rest, with +1 from Dispel Magic, Counterspell or a short rest with none."}
    ],
    "Order of Scribes": [
      {id:"fast_ritual", name:"Awakened Spellbook (Fast Ritual)", level:2, max:always(1), reset:always("long"),
        hint:"Cast a wizard ritual in its normal casting time instead of adding 10 minutes."},
      {id:"manifest_mind", name:"Manifest Mind", level:6, max:always(1), reset:always("long"),
        hint:"Bonus action: manifest your spellbook's mind within 60 ft. Start it on Active effects. More uses cost a spell slot."},
      {id:"manifest_mind_casting", name:"Manifest Mind (Cast from It)", level:6, max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"Cast a wizard spell on your turn as if you were in the mind's space."},
      {id:"one_with_the_word", name:"One with the Word", level:14, max:always(1), reset:always("long"),
        hint:"Reaction while the mind is manifested: dismiss it to prevent all damage you take. Your book loses 3d6 levels of spells for 1d6 long rests. Offered when you take damage."},
      {id:"master_scrivener", name:"Master Scrivener", level:10, max:always(1), reset:always("long"),
        hint:"After a long rest, copy a 1st- or 2nd-level spell (cast as an action) from your spellbook onto a scroll. It counts one level higher, and vanishes when cast or at your next long rest."}
    ],
    "School of Conjuration": [
      {id:"benign_transposition", name:"Benign Transposition", level:6, max:always(1), reset:always("long"),
        hint:"Action: teleport 30 ft or swap with a willing creature. Also regained when you cast a conjuration spell of 1st level or higher."}
    ],
    "School of Transmutation": [
      {id:"transmuters_stone", name:"Transmuter's Stone", level:6, max:always(Infinity), reset:always("long"),
        hint:"Whoever holds it gains its benefit. You can change it when you cast a transmutation spell of 1st level or higher with it on you."},
      {id:"shapechanger", name:"Shapechanger (Polymorph Self)", level:10, max:always(1), reset:always("short"),
        hint:"Cast Polymorph on yourself (beast of CR 1 or lower) without a spell slot."},
      {id:"master_transmuter", name:"Master Transmuter", level:14, max:always(1), reset:always("long"),
        hint:"Action: consume your transmuter's stone for Major Transformation, Panacea, Restore Life or Restore Youth. You can't make a new stone until you finish a long rest."}
    ],
    "Chronurgy Magic": [
      {id:"chronal_shift", name:"Chronal Shift", level:2, max:always(2), reset:always("long"),
        hint:"Reaction: force a creature within 30 ft to reroll an attack roll, ability check or save after seeing the result."},
      {id:"momentary_stasis", name:"Momentary Stasis", level:6,
        max:function(lv, m){ return atLeastOne(m.int); }, reset:always("long"),
        hint:"Action: a Large or smaller creature within 60 ft makes a CON save or is incapacitated with speed 0 until the end of your next turn or until it takes damage."},
      {id:"arcane_abeyance", name:"Arcane Abeyance", level:10, max:always(1), reset:always("short"),
        hint:"Freeze a spell of 4th level or lower in a bead for 1 hour. Whoever holds it can release the spell as an action."},
      {id:"convergent_future", name:"Convergent Future", level:14, max:always(Infinity), reset:always("long"),
        hint:"Reaction, on an attack, check or save within 60 ft: ignore the die and make it succeed, or fall one short."}
    ],
    "Graviturgy Magic": [
      {id:"violent_attraction", name:"Violent Attraction", level:10,
        max:function(lv, m){ return atLeastOne(m.int); }, reset:always("long"),
        hint:"Reaction: add 1d10 to a weapon hit within 60 ft, or 2d10 to falling damage."},
      {id:"event_horizon", name:"Event Horizon", level:14, max:always(1), reset:always("long"),
        hint:"Action: 1-minute gravity field. Hostile creatures starting within 30 ft take 2d10 force and are stopped (STR save). More uses cost a 3rd-level slot."}
    ]
  },
  "Cleric": {
    // The 2024 domains (pp. 73 to 76).
    "Light Domain (2024)": [
      {id:"warding_flare", name:"Warding Flare", level:3,
        max:function(lv, m){ return atLeastOne(m.wis); }, reset:function(lv){ return lv>=6 ? "short" : "long"; },
        roll:{die:6, qtyAt:function(){ return 2; }, bonusAbility:"wis", temp:true, from:6, button:"Temporary HP", label:"Improved Warding Flare: temporary HP for the target"},
        hint:"Reaction: a creature you can see within 30 ft gets disadvantage on its attack roll."},
      {id:"corona_of_light", name:"Corona of Light", level:17,
        max:function(lv, m){ return atLeastOne(m.wis); }, reset:always("long"),
        hint:"Magic action: 60 ft of sunlight for 1 minute, from the Active effects card."}
    ],
    "War Domain (2024)": [
      {id:"war_priest", name:"War Priest", level:3,
        max:function(lv, m){ return atLeastOne(m.wis); }, reset:always("short"),
        hint:"Bonus action: one attack with a weapon or an unarmed strike."}
    ],
    "Light Domain": [
      {id:"warding_flare", name:"Warding Flare", level:1,
        max:function(lv, m){ return atLeastOne(m.wis); }, reset:always("long"),
        // (Improved Flare, Light 6: for other creatures too.)
        hint:function(lv){ return "Reaction: impose disadvantage on an attack " + (lv >= 6 ? "against you or another creature" : "against you") + " from a creature within 30 ft."; }}
    ],
    "War Domain": [
      {id:"war_priest", name:"War Priest", level:1,
        max:function(lv, m){ return atLeastOne(m.wis); }, reset:always("long"),
        hint:"When you take the Attack action, make one weapon attack as a bonus action."}
    ],
    "Tempest Domain": [
      {id:"wrath_of_the_storm", name:"Wrath of the Storm", level:1,
        max:function(lv, m){ return atLeastOne(m.wis); }, reset:always("long"),
        roll:{die:8, qtyAt:function(){ return 2; }, button:"Wrath", label:"Wrath of the Storm (half on a success)"},
        hint:function(lv, m){ return "Reaction when hit by a creature within 5 ft: lightning or thunder damage, DEX save DC " + (8 + m.pb + m.wis) + " for half."; }}
    ],
    "Twilight Domain": [
      {id:"eyes_of_night", name:"Eyes of Night (Share)", level:1, max:always(1), reset:always("long"), slotMin:1,
        hint:function(lv, m){ var n = atLeastOne(m.wis); return "Action: share your 300-ft darkvision for 1 hour with up to " + n + " willing creature" + (n===1 ? "" : "s") + " within 10 ft. More uses cost a spell slot."; }},
      {id:"steps_of_night", name:"Steps of Night", level:6,
        max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"Bonus action in dim light or darkness: flying speed equal to your walking speed for 1 minute."}
    ],
    "Forge Domain": [
      {id:"blessing_of_the_forge", name:"Blessing of the Forge", level:1, max:always(1), reset:always("long"),
        hint:"At the end of a long rest: make one nonmagical weapon (+1 attack and damage) or armor (+1 AC) magical until your next long rest."}
    ],
    "Order Domain": [
      {id:"embodiment_of_the_law", name:"Embodiment of the Law", level:6,
        max:function(lv, m){ return atLeastOne(m.wis); }, reset:always("long"),
        hint:"Cast a 1-action enchantment spell (1st level or higher) as a bonus action."}
    ],
    "Peace Domain": [
      {id:"emboldening_bond", name:"Emboldening Bond", level:1,
        max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"Action: bond up to proficiency-bonus creatures. Each adds 1d4 to attacks, checks and saves while a bonded ally is within 30 ft."}
    ],
    "Knowledge Domain": [
      {id:"visions_of_the_past", name:"Visions of the Past", level:17, max:always(1), reset:always("short"),
        hint:"Meditate for 1+ minutes to see the history of an object you hold or of your surroundings."}
    ],
    "Grave Domain": [
      {id:"eyes_of_the_grave", name:"Eyes of the Grave", level:1,
        max:function(lv, m){ return atLeastOne(m.wis); }, reset:always("long"),
        hint:"Action: sense any undead within 60 ft (not behind total cover) until the end of your next turn."},
      {id:"sentinel_at_deaths_door", name:"Sentinel at Death's Door", level:6,
        max:function(lv, m){ return atLeastOne(m.wis); }, reset:always("long"),
        hint:"Reaction: turn a critical hit against you or a creature within 30 ft into a normal hit."}
    ],
    "Fate Domain": [
      {id:"omens_and_portents", casts:["Augury"], name:"Omens and Portents (Free Augury)", level:1, max:always(1), reset:always("long"),
        hint:"Cast Augury without a spell slot or components."},
      {id:"ties_that_bind", name:"Ties That Bind", level:1,
        max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"Action: bind a creature's fate for 1 hour. Sense its direction, and add 1d6 to your spell damage or healing on it once per turn."},
      {id:"insightful_striking", name:"Insightful Striking", level:6,
        max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"Bonus action: +1d6 to your next attack roll against a target within 30 ft, or -1d6 to its next save against your spell."},
      {id:"visions_of_the_future", casts:["Foresight"], name:"Visions of the Future", level:17, max:always(1), reset:always("long"),
        hint:"Cast Foresight without a spell slot (it still takes 1 minute to cast). It lasts 1 minute."}
    ]
  },
  "Druid": {
    // The 2024 circles (pp. 84 to 88).
    "Circle of the Land (2024)": [
      {id:"natural_recovery", name:"Natural Recovery", level:6, max:always(1), reset:always("long"),
        hint:"When you finish a short rest, recover spell slots with a combined level up to half your druid level (rounded up), none level 6 or higher."},
      {id:"natural_recovery_spell", casts:"Circle Spells", name:"Natural Recovery (free Circle Spell)", level:6, max:always(1), reset:always("long"),
        hint:"Cast one of your level 1+ Circle Spells without a spell slot."}
    ],
    "Circle of the Moon (2024)": [
      {id:"moonlight_step", name:"Moonlight Step", level:10, max:function(lv, m){ return atLeastOne(m.wis); }, reset:always("long"), slotMin:2,
        hint:"Bonus action: teleport 30 ft, with advantage on your next attack this turn. More uses cost a level 2 or higher slot."}
    ],
    "Circle of the Stars (2024)": [
      {id:"star_map_guiding_bolt", casts:["Guiding Bolt"], name:"Star Map: Free Guiding Bolt", level:3,
        max:function(lv, m){ return atLeastOne(m.wis); }, reset:always("long"),
        hint:"While holding your star map, cast Guiding Bolt without a spell slot."},
      {id:"cosmic_omen", name:"Cosmic Omen", level:6,
        max:function(lv, m){ return atLeastOne(m.wis); }, reset:always("long"),
        hint:"Reaction: add (Weal, even roll) or subtract (Woe, odd roll) 1d6 from a d20 test within 30 ft. Rolled each long rest."}
    ],
    "Circle of the Land": [
      {id:"natural_recovery", name:"Natural Recovery", level:2, max:always(1), reset:always("long"),
        hint:"During a short rest, recover spell slots with a combined level up to half your druid level (rounded up), none 6th level or higher."}
    ],
    "Circle of Stars": [
      {id:"star_map_guiding_bolt", casts:["Guiding Bolt"], name:"Star Map: Free Guiding Bolt", level:2,
        max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"While holding your star map, cast Guiding Bolt without a spell slot."},
      {id:"cosmic_omen", name:"Cosmic Omen", level:6,
        max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"Reaction: add (Weal, even roll) or subtract (Woe, odd roll) 1d6 from a roll made within 30 ft. Rolled each long rest."}
    ],
    "Circle of Wildfire": [
      {id:"cauterizing_flames", name:"Cauterizing Flames", level:10,
        max:function(lv, m){ return m.pb; }, reset:always("long"),
        roll:{qty:2, die:10, bonusAbility:"wis", button:"Roll", label:"Cauterizing Flames (healing or fire damage)"},
        hint:"Reaction: extinguish a spectral flame to heal or burn the creature entering it for 2d10 + WIS mod."},
      {id:"blazing_revival", name:"Blazing Revival", level:14, max:always(1), reset:always("long"),
        hint:"When you drop to 0 HP with your spirit within 120 ft: it drops to 0 HP, and you regain half your HP and stand up."}
    ],
    "Circle of Dreams": [
      {id:"balm_of_the_summer_court", name:"Balm of the Summer Court (d6s)", level:2, pool:true,
        max:function(lv){ return lv; }, reset:always("long"),
        hint:"Bonus action: spend up to half your druid level in d6s to heal a creature within 120 ft (+1 temp HP per die)."},
      {id:"hidden_paths", name:"Hidden Paths", level:10,
        max:function(lv, m){ return atLeastOne(m.wis); }, reset:always("long"),
        hint:"Bonus action: teleport yourself up to 60 ft, or action: teleport a willing creature you touch up to 30 ft."},
      {id:"walker_in_dreams", casts:["Dream", "Scrying", "Teleportation Circle"], name:"Walker in Dreams", level:14, max:always(1), reset:always("long"),
        hint:"After a short rest: cast Dream, Scrying or Teleportation Circle without a slot or material components."}
    ],
    "Circle of Spores": [
      {id:"fungal_infestation", name:"Fungal Infestation", level:6,
        max:function(lv, m){ return atLeastOne(m.wis); }, reset:always("long"),
        hint:"Reaction: animate a Small or Medium beast or humanoid that dies within 10 ft as a 1-HP zombie for 1 hour."}
    ],
    "Circle of the Shepherd": [
      {id:"spirit_totem", name:"Spirit Totem", level:2, max:always(1), reset:always("short"),
        hint:"Bonus action: summon a Bear, Hawk or Unicorn spirit with a 30-ft aura for 1 minute."},
      {id:"faithful_summons", name:"Faithful Summons", level:14, max:always(1), reset:always("long"),
        hint:"When you drop to 0 HP or are incapacitated against your will, four CR 2 or lower beasts appear to protect you for 1 hour."}
    ],
    // The Circle of Dragons (The Griffon's Saddlebag Book 2, p. 215). Both
    // are spent on the Inventory tab's Breath Weapon card: in the shape,
    // once a minute (any rest gives it back, so does "A minute passed"),
    // and from 14 once per long rest outside it.
    "Circle of Dragons": [
      {id:"dragon_breath", name:"Breath Weapon", level:2, max:always(1), reset:always("short"), place:"wildshape", every:"minute",
        hint:"Action in your dragon shape: a cone of your dragon's damage. Ready again after 1 minute."},
      {id:"heart_of_a_dragon", name:"Heart of a Dragon", level:14, max:always(1), reset:always("long"), place:"wildshape",
        hint:"Use your breath weapon outside your dragon shape, once per long rest."}
    ],
    "Circle of the Blighted": [
      {id:"defile_ground", name:"Defile Ground", level:2, max:always(1), reset:always("short"),
        hint:"Bonus action: 1-minute defiled area within 60 ft, with difficult terrain for enemies and extra necrotic damage (1d4, 1d6 from level 10, 1d8 from 14)."},
      {id:"call_of_the_shadowseeds", name:"Call of the Shadowseeds", level:6,
        max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"Reaction when a creature takes damage in your Defile Ground: raise a Blighted Sapling next to it that attacks at once."}
    ]
  },
  "Rogue": {
    // The 2024 subclasses (pp. 132 to 135). `diceRestore`: dice get the use back.
    "Arcane Trickster (2024)": [
      {id:"spell_thief", name:"Spell Thief", level:17, max:always(1), reset:always("long"),
        hint:"Reaction: after a spell targets you, the caster makes an INT save against your spell DC. On a failure you negate it, and if you can cast its level you have it prepared for 8 hours."}
    ],
    "Soulknife (2024)": [
      {id:"psionic_energy_dice", name:"Psionic Energy Dice", level:3, pool:true, shortRegain:1,
        max:function(lv){ return lv>=17 ? 12 : lv>=13 ? 10 : lv>=9 ? 8 : lv>=5 ? 6 : 4; }, reset:always("short"),
        hint:"Fuel Psi-Bolstered Knack, Psychic Whispers, Soul Blades, Psychic Veil and Rend Mind. One back on a short rest, all on a long rest."},
      {id:"psychic_whispers_free", name:"Psychic Whispers (Free Use)", level:3, max:always(1), reset:always("long"),
        hint:"Your first Psychic Whispers after a long rest doesn't spend a Psionic Energy Die."},
      {id:"psychic_veil", name:"Psychic Veil", level:13, max:always(1), reset:always("long"), diceRestore:{count:1, key:"Rogue:psionic_energy_dice"},
        hint:"Magic action: invisible for 1 hour, until you deal damage or force a save."},
      {id:"rend_mind", name:"Rend Mind", level:17, max:always(1), reset:always("long"), diceRestore:{count:3, key:"Rogue:psionic_energy_dice"},
        hint:function(lv, m){ return "On a Psychic Blades Sneak Attack: WIS save (DC " + (8 + m.dex + m.pb) + ") or stunned for 1 minute."; }}
    ],
    "Arcane Trickster": [
      {id:"spell_thief", name:"Spell Thief", level:17, max:always(1), reset:always("long"),
        hint:"Reaction: negate a spell that targets you and steal it for 8 hours (save vs your DC)."}
    ],
    "Swashbuckler": [
      {id:"master_duelist", name:"Master Duelist", level:17, max:always(1), reset:always("short"),
        hint:"Reroll a missed attack roll with advantage."}
    ],
    "Phantom": [
      {id:"wails_from_the_grave", name:"Wails from the Grave", level:3,
        max:function(lv, m){ return m.pb; }, reset:always("long"),
        hint:"After Sneak Attack: a second creature within 30 ft of the first takes necrotic damage from half your Sneak Attack dice."},
      {id:"ghost_walk", name:"Ghost Walk", level:13, max:always(1), reset:always("long"),
        hint:"Bonus action for 10 minutes: fly 10 ft, attacks against you have disadvantage, move through creatures and objects. Or destroy a soul trinket."}
    ],
    "Soulknife": [
      {id:"psionic_energy_dice", name:"Psionic Energy Dice", level:3, pool:true,
        max:function(lv, m){ return m.pb * 2; }, reset:always("long"),
        hint:"Fuel Psi-Bolstered Knack, Psychic Whispers, Soul Blades, Psychic Veil and Rend Mind. Regain 1 die on a short rest."},
      {id:"psychic_whispers_free", name:"Psychic Whispers (Free Use)", level:3, max:always(1), reset:always("long"),
        hint:"Your first Psychic Whispers after a long rest doesn't spend a Psionic Energy die."},
      {id:"psychic_veil", name:"Psychic Veil", level:13, max:always(1), reset:always("long"),
        hint:"Action: invisible for 1 hour until you deal damage or force a save. More uses cost a Psionic Energy die."},
      {id:"rend_mind", name:"Rend Mind", level:17, max:always(1), reset:always("long"),
        hint:"On a Psychic Blades Sneak Attack: WIS save or stunned for 1 minute. More uses cost three Psionic Energy dice."}
    ],
    "Inquisitive": [
      {id:"unerring_eye", name:"Unerring Eye", level:13,
        max:function(lv, m){ return atLeastOne(m.wis); }, reset:always("long"),
        hint:"Action: sense illusions, shapechangers and other deceptive magic within 30 ft."}
    ],
    // Spikael's PRIVATE homebrew (js/data/shadow-stalker.js): remove before publishing.
    "Shadow Stalker": [
      {id:"shadow_walk", name:"Shadow Walk", level:3, max:always(1), reset:always("long"),
        hint:"Action, in dim light or darkness or next to a wall: become a shadow until you take an action or a reaction. Start it on the Active effects card."},
      {id:"living_shadows", name:"Living Shadows", level:17,
        max:function(lv, m){ return atLeastOne(Math.floor(m.wis / 2)); }, reset:always("long"),
        hint:"When you take the Attack action, your shadow clone also attacks the same creature. If either attack deals Sneak Attack damage, both do."}
    ],
    "Misfortune Bringer": [
      {id:"jinx_points", name:"Jinx Points", level:3,
        max:function(lv){ return lv>=13 ? 6 : 4; }, reset:always("short"),
        hint:"Spend on the misfortunes you know against the creature marked by your Evil Eye. Curse Caster (level 13) costs 3."},
      {id:"steal_luck", name:"Steal Luck", level:9,
        max:function(lv){ return lv>=17 ? 3 : 1; }, reset:always("short"),
        hint:"Reaction: remove advantage from a roll made within 30 ft and regain 1 Jinx Point."}
    ]
  }
};

/* Feats with uses, keyed by feat name. `level` and `lv` don't apply; max
   gets the character's modifiers like the class ones (m.pb: the
   proficiency bonus), and `name` can be a function of the character's
   copy of the feat (its picks). `joins` names a class pool the uses are
   added to instead when the character has it (Martial Adept's die and a
   Battle Master's dice), with `joinHint` added to that pool's hint.
   A free cast of a spell a feat teaches needs no entry here: the sheet
   makes one from the feat's spells (see characterResources). Fey
   Touched's are listed (`freeCast`) because they came first. */
function profBonusUses(){ return function(lv, m){ return m.pb; }; }
export var FEAT_RESOURCES = {
  "Lucky": [
    {id:"luck_points", name:"Luck Points", max:always(3), reset:always("long"),
      hint:"Spend one to roll an extra d20 on an attack roll, ability check or saving throw, or on an attack against you. You choose which d20 counts."}
  ],
  // The 2024 feat: as many points as the proficiency bonus.
  // The 2024 General feats and Epic Boons (Player's Handbook 2024, pp.
  // 202-211, checked against the book 2026-11-05).
  "Chef (2024)": [
    {id:"bolstering_treats", name:"Bolstering Treats", max:profBonusUses(), reset:always("long"),
      hint:"Treats you cooked after a long rest or an hour's work. Eating one is a bonus action for temporary hit points equal to your proficiency bonus."}
  ],
  "Mage Slayer (2024)": [
    {id:"guarded_mind", name:"Guarded Mind", max:always(1), reset:always("short"),
      hint:"When you fail an Intelligence, Wisdom or Charisma save, succeed instead."}
  ],
  "Ritual Caster (2024)": [
    {id:"quick_ritual", castsRituals:true, name:"Quick Ritual", max:always(1), reset:always("long"),
      hint:"Cast a prepared ritual spell at its normal casting time, without a spell slot."}
  ],
  "Boon of Fate": [
    {id:"improve_fate", name:"Improve Fate", max:always(1), reset:always("short"), initiativeRegain:true, initiativeAmount:1,
      roll:{qty:2, die:4, button:"Roll", label:"Improve Fate: bonus or penalty to the d20"},
      hint:"After a d20 test by you or a creature within 60 feet, add or take away 2d4. Back when you roll initiative."}
  ],
  "Boon of Recovery": [
    {id:"last_stand", name:"Last Stand", max:always(1), reset:always("long"),
      hint:"When you would drop to 0 HP, drop to 1 instead and regain half your hit point maximum."},
    {id:"recover_vitality", name:"Recover Vitality", max:always(10), reset:always("long"), pool:true,
      roll:{die:10, heal:true, button:"Heal", label:"Recover Vitality: hit points regained"},
      hint:"Bonus action: spend dice from the pool and regain the hit points rolled."}
  ],
  "Lucky (2024)": [
    {id:"luck_points_2024", name:"Luck Points", max:profBonusUses(), reset:always("long"),
      hint:"Spend one for advantage on a d20 roll, or to give disadvantage to an attack roll against you."}
  ],
  "Martial Adept": [
    {id:"superiority_dice", name:"Superiority Die", max:always(1), reset:always("short"),
      joins:"Fighter:superiority_dice", joinHint:"Includes Martial Adept's extra die (a d6).",
      hint:"A d6 that fuels your two Martial Adept maneuvers."}
  ],
  "Magic Initiate": [
    {id:"magic_initiate", casts:function(feat){ return [((feat && feat.picks && feat.picks.spells) || [])[2]]; }, name:function(feat){ var sp = feat && feat.picks && (feat.picks.spells||[])[2]; return sp ? sp + " (Magic Initiate)" : "Magic Initiate Spell"; },
      max:always(1), reset:always("long"), freeCast:true,
      hint:"Cast your Magic Initiate 1st-level spell once at its lowest level without a spell slot."}
  ],
  // name(feat) names the use after the spell the player picked.
  "Fey Touched": [
    {id:"fey_touched_misty_step", casts:function(){ return ["Misty Step"]; }, name:"Misty Step (Fey Touched)", max:always(1), reset:always("long"), freeCast:true,
      hint:"Cast Misty Step once without a spell slot. Casting it with a slot you have doesn't use this."},
    {id:"fey_touched_spell", casts:function(feat){ return [((feat && feat.picks && feat.picks.spells) || [])[0]]; }, name:function(feat){ var sp = feat && feat.picks && (feat.picks.spells||[])[0]; return (sp || "1st-level spell") + " (Fey Touched)"; },
      max:always(1), reset:always("long"), freeCast:true,
      hint:"Cast your Fey Touched 1st-level spell once without a spell slot. Casting it with a slot you have doesn't use this."}
  ],
  "Metamagic Adept": [
    {id:"sorcery_points", name:"Sorcery Points (Metamagic Adept)", max:always(2), reset:always("long"), pool:true,
      joins:"Sorcerer:sorcery_points", joinHint:"Includes Metamagic Adept's 2 points, which can only be spent on Metamagic.",
      hint:"Spend them on your two Metamagic options."}
  ],
  "Fade Away": [
    {id:"fade_away", name:"Fade Away", max:always(1), reset:always("short"),
      hint:"As a reaction after you take damage, you turn invisible until the end of your next turn, or until you attack, deal damage or force a saving throw."}
  ],
  "Orcish Fury": [
    {id:"orcish_fury", name:"Orcish Fury", max:always(1), reset:always("short"),
      hint:"When you hit with a simple or martial weapon, roll one of its damage dice again and add it."}
  ],
  "Second Chance": [
    {id:"second_chance", name:"Second Chance", max:always(1), reset:always("short"),
      hint:"As a reaction, make a creature reroll an attack that hit you. You also regain this when you roll initiative."}
  ],
  "Gift of the Chromatic Dragon": [
    {id:"chromatic_infusion", name:"Chromatic Infusion", max:always(1), reset:always("long"),
      hint:"As a bonus action, touch a simple or martial weapon. For 1 minute it deals an extra 1d4 acid, cold, fire, lightning or poison damage."},
    {id:"reactive_resistance", name:"Reactive Resistance", max:profBonusUses(), reset:always("long"),
      hint:"As a reaction, gain resistance to one instance of acid, cold, fire, lightning or poison damage."}
  ],
  "Gift of the Gem Dragon": [
    {id:"telekinetic_reprisal", name:"Telekinetic Reprisal", max:profBonusUses(), reset:always("long"),
      hint:"As a reaction when a creature within 10 feet damages you, it makes a Strength save. On a failure it takes 2d8 force damage and is pushed 10 feet. On a success it takes half damage."}
  ],
  "Gift of the Metallic Dragon": [
    {id:"protective_wings", name:"Protective Wings", max:profBonusUses(), reset:always("long"),
      hint:"As a reaction when you or a creature within 5 feet is hit, add your proficiency bonus to the target's AC against that attack."}
  ],
  "Strixhaven Mascot": [
    {id:"mascot_swap", name:"Mascot Swap", max:always(1), reset:always("long"),
      hint:"As an action, swap places with your mascot familiar within 60 feet. After this free use, it costs a spell slot of 2nd level or higher."}
  ],
  "Squire of Solamnia": [
    {id:"precise_strike", name:"Precise Strike", max:profBonusUses(), reset:always("long"),
      hint:"Once per turn, give a weapon attack advantage. If it hits, it deals an extra 1d8 damage. A use is spent only if the attack hits."}
  ],
  "Knight of the Crown": [
    {id:"commanding_rally", name:"Commanding Rally", max:profBonusUses(), reset:always("long"),
      hint:"As a bonus action, an ally within 30 feet makes one weapon attack with its reaction and deals an extra 1d8 damage on a hit."}
  ],
  "Knight of the Sword": [
    {id:"demoralizing_strike", name:"Demoralizing Strike", max:profBonusUses(), reset:always("long"),
      hint:"Once per turn when you hit with a weapon, the target makes a Wisdom save or is frightened of you until the end of your next turn."}
  ],
  "Knight of the Rose": [
    {id:"bolstering_rally", name:"Bolstering Rally", max:profBonusUses(), reset:always("long"),
      hint:"As a bonus action, a creature within 30 feet gains temporary hit points equal to 1d8 + your proficiency bonus + the modifier of the ability this feat raised."}
  ],
  "Adept of the Red Robes": [
    {id:"magical_balance", name:"Magical Balance", max:profBonusUses(), reset:always("long"),
      hint:"Treat a d20 roll of 9 or lower on an attack roll or ability check as a 10."}
  ],
  "Strike of the Giants": [
    {id:"strike_of_the_giants", name:function(feat){ return (feat && feat.picks && feat.picks.option) || "Strike of the Giants"; },
      max:profBonusUses(), reset:always("long"),
      hint:"Once per turn when you hit with a melee weapon or a thrown weapon, add your strike's damage and effect."}
  ],
  "Ember of the Fire Giant": [
    {id:"searing_ignition", name:"Searing Ignition", max:profBonusUses(), reset:always("long"),
      hint:"Replace one attack with a burst of flame. Creatures you choose within 15 feet make a Dexterity save. On a failure they take 1d8 + your proficiency bonus fire damage and are blinded. On a success they take half damage."}
  ],
  "Fury of the Frost Giant": [
    {id:"frigid_retaliation", name:"Frigid Retaliation", max:profBonusUses(), reset:always("long"),
      hint:"As a reaction when a creature within 30 feet hits you, it makes a Constitution save or takes 1d8 + your proficiency bonus cold damage and its speed becomes 0."}
  ],
  "Guile of the Cloud Giant": [
    {id:"cloudy_escape", name:"Cloudy Escape", max:profBonusUses(), reset:always("long"),
      hint:"As a reaction when you are hit, gain resistance to that attack's damage and then teleport up to 30 feet."}
  ],
  "Keenness of the Stone Giant": [
    {id:"stone_throw", name:"Stone Throw", max:profBonusUses(), reset:always("long"),
      hint:"As a bonus action, make a ranged spell attack out to 60 feet for 1d10 force damage. The target makes a Strength save or is knocked prone."}
  ],
  "Soul of the Storm Giant": [
    {id:"maelstrom_aura", name:"Maelstrom Aura", max:profBonusUses(), reset:always("long"),
      hint:"As a bonus action, raise a 10-foot aura until your next turn. You resist lightning and thunder damage, and attacks against you have disadvantage."}
  ],
  "Agent of Order": [
    {id:"stasis_strike", name:"Stasis Strike", max:profBonusUses(), reset:always("long"),
      hint:"Once per turn when you damage a creature within 60 feet, deal an extra 1d8 force damage. It makes a Wisdom save or is restrained until your next turn."}
  ],
  "Baleful Scion": [
    {id:"grasp_of_avarice", name:"Grasp of Avarice", max:profBonusUses(), reset:always("long"),
      hint:"Once per turn when you damage a creature within 60 feet, deal 1d6 + your proficiency bonus necrotic damage and regain that many hit points."}
  ],
  "Righteous Heritor": [
    {id:"soothe_pain", name:"Soothe Pain", max:profBonusUses(), reset:always("long"),
      hint:"As a reaction when you or a creature within 30 feet takes damage, reduce it by 1d10 + your proficiency bonus."}
  ],
  "Planar Wanderer": [
    {id:"portal_sense", name:"Portal Sense", max:always(1), reset:always("long"),
      hint:"As an action, detect any portals within 30 feet that aren't behind total cover."}
  ],
  "Cartomancer": [
    {id:"hidden_ace", name:"Hidden Ace", max:always(1), reset:always("long"),
      hint:"As a bonus action, flourish the card you imbued after your long rest and cast its spell."}
  ]
};

/* Race traits with uses, keyed by race name: each race's original
   version, as the rest of the app (checked against the Player's Handbook,
   Volo's Guide, Mordenkainen's Tome of Foes, Eberron, Ravnica, The Wild
   Beyond the Witchlight, Fizban's Treasury and Wildemount texts
   2026-10-16; Spelljammer, Van Richten's, Dragonlance, Theros and
   Eberron's dragonmarks on dnd5e.wikidot.com 2026-10-20). `level` is the character level it starts at; `choice`
   {id, value} only gives it once that option is picked; max(lv, m)
   and reset(lv) work as for classes, with `lv` the character level. A
   race's innate spells (Drow Magic, Infernal Legacy) aren't here, and a
   dragonborn's breath weapons are on the Inventory tab (see
   draconicBreath). */
var ONCE = always(1);
export var RACE_RESOURCES = {
  "Half-Orc": [
    {id:"relentless_endurance", name:"Relentless Endurance", max:ONCE, reset:always("long"),
      hint:"When you drop to 0 HP but aren't killed outright, drop to 1 HP instead."}
  ],
  "Aasimar": [
    {id:"healing_hands", name:"Healing Hands", max:ONCE, reset:always("long"),
      hint:"Action: touch a creature to restore hit points equal to your level."},
    {id:"celestial_revelation", name:"Celestial Revelation", level:3, max:ONCE, reset:always("long"),
      hint:"Action: transform for 1 minute (your subrace's Radiant Soul, Radiant Consumption or Necrotic Shroud). Once a turn, extra damage equal to your level."}
  ],
  "Dragonborn (Chromatic)": [
    {id:"chromatic_warding", name:"Chromatic Warding", level:5, max:ONCE, reset:always("long"),
      hint:"Action: immunity to your ancestry's damage type for 1 minute."}
  ],
  "Dragonborn (Draconblood)": [
    {id:"forceful_presence", name:"Forceful Presence", max:ONCE, reset:always("short"),
      hint:"Make a Charisma (Intimidation or Persuasion) check with advantage."}
  ],
  "Dragonborn (Gem)": [
    {id:"gem_flight", name:"Gem Flight", level:5, max:ONCE, reset:always("long"),
      hint:"Bonus action: spectral wings for 1 minute, flying at your walking speed and able to hover."}
  ],
  "Dragonborn (Ravenite)": [
    {id:"vengeful_assault", name:"Vengeful Assault", max:ONCE, reset:always("short"),
      hint:"Reaction when a creature in range of your weapon damages you: attack it with that weapon."}
  ],
  "Eladrin": [
    {id:"fey_step", name:"Fey Step", max:ONCE, reset:always("short"),
      hint:"Bonus action: teleport up to 30 ft to a space you can see. From level 3 your season adds an effect."}
  ],
  "Firbolg": [
    {id:"hidden_step", name:"Hidden Step", max:ONCE, reset:always("short"),
      hint:"Bonus action: turn invisible until the start of your next turn, or until you attack, roll damage or force a save."}
  ],
  "Goblin": [
    {id:"fury_of_the_small", name:"Fury of the Small", max:ONCE, reset:always("short"),
      hint:"When you damage a larger creature with an attack or spell, deal extra damage equal to your level."}
  ],
  "Goliath": [
    {id:"stones_endurance", name:"Stone's Endurance", max:ONCE, reset:always("short"),
      hint:"Reaction when you take damage: reduce it by 1d12 + your CON modifier."}
  ],
  "Harengon": [
    {id:"rabbit_hop", name:"Rabbit Hop", max:profBonusUses(), reset:always("long"),
      hint:"Bonus action: jump 5 × your proficiency bonus in feet without provoking opportunity attacks."}
  ],
  "Hobgoblin": [
    {id:"saving_face", name:"Saving Face", max:ONCE, reset:always("short"),
      hint:"After a missed attack or failed check or save, add the number of allies you can see within 30 ft (up to +5)."}
  ],
  "Kobold": [
    {id:"grovel_cower_beg", name:"Grovel, Cower and Beg", max:ONCE, reset:always("short"),
      hint:"Action: until the end of your next turn, allies have advantage on attacks against enemies within 10 ft of you that you can see."}
  ],
  "Lizardfolk": [
    {id:"hungry_jaws", name:"Hungry Jaws", max:ONCE, reset:always("short"),
      hint:"Bonus action: a bite attack. On a hit, gain temporary HP equal to your CON modifier (at least 1)."}
  ],
  "Shadar-kai": [
    {id:"blessing_raven_queen", name:"Blessing of the Raven Queen", max:ONCE, reset:always("long"),
      hint:"Bonus action: teleport up to 30 ft to a space you can see. From level 3, resistance to all damage until your next turn."}
  ],
  "Simic Hybrid": [
    {id:"acid_spit", name:"Acid Spit", level:5, choice:{id:"simicEnhancement", value:"Acid Spit"},
      max:function(lv, m){ return Math.max(1, m.con); }, reset:always("long"),
      hint:"Action: a creature or object you can see within 30 ft makes a DEX save or takes 2d10 acid damage (3d10 from 11th level, 4d10 from 17th)."}
  ],
  "Shifter": [
    {id:"shifting", name:"Shifting", max:ONCE, reset:always("short"),
      hint:"Bonus action: shift for 1 minute, with temporary HP equal to your level + CON modifier and your shifter type's bonus."}
  ],
  "Tabaxi": [
    {id:"feline_agility", name:"Feline Agility", max:ONCE, reset:always("manual"),
      hint:"When you move on your turn, double your speed until the end of the turn. Regain it after a turn where you move 0 ft."}
  ],
  "Vedalken": [
    {id:"partially_amphibious", name:"Partially Amphibious", max:ONCE, reset:always("long"),
      hint:"Breathe underwater for up to 1 hour."}
  ],
  "Astral Elf": [
    {id:"starlight_step", name:"Starlight Step", max:profBonusUses(), reset:always("long"),
      hint:"Bonus action: teleport up to 30 ft to an unoccupied space you can see."}
  ],
  "Autognome": [
    {id:"built_for_success", name:"Built for Success", max:profBonusUses(), reset:always("long"),
      hint:"Add a d4 to an attack roll, ability check or saving throw after seeing the d20."}
  ],
  "Giff": [
    {id:"astral_spark", name:"Astral Spark", max:profBonusUses(), reset:always("long"),
      hint:"When you hit with a simple or martial weapon: extra force damage equal to your proficiency bonus (once a turn)."}
  ],
  "Hadozee": [
    {id:"hadozee_dodge", name:"Hadozee Dodge", max:profBonusUses(), reset:always("long"),
      hint:"Reaction when you take damage: reduce it by 1d6 + your proficiency bonus."}
  ],
  "Kender": [
    {id:"fearless", name:"Fearless", max:ONCE, reset:always("long"),
      hint:"Turn a failed save to avoid or end being frightened into a success."},
    {id:"taunt", name:"Taunt", max:profBonusUses(), reset:always("long"),
      hint:"Bonus action: a creature within 60 ft makes a WIS save or has disadvantage on attacks against anyone but you until your next turn."}
  ],
  "Leonin": [
    {id:"daunting_roar", name:"Daunting Roar", max:ONCE, reset:always("short"),
      hint:"Bonus action: creatures of your choice within 10 ft make a WIS save or are frightened of you until the end of your next turn."}
  ],
  "Human (Mark of Sentinel)": [
    {id:"vigilant_guardian", name:"Vigilant Guardian", max:ONCE, reset:always("long"),
      hint:"Reaction when a creature within 5 ft is hit: swap places and take the hit instead."}
  ],
  "Dhampir": [
    {id:"vampiric_bite", name:"Vampiric Bite", max:profBonusUses(), reset:always("long"),
      hint:"On a bite hit against a living creature: regain HP equal to the piercing damage, or add it to your next check or attack."}
  ],
  "Hexblood": [
    {id:"eerie_token", name:"Eerie Token", max:ONCE, reset:always("long"),
      hint:"Bonus action: make a token to send a message to its holder or see and hear through it, within 10 miles."}
  ],
  "Reborn": [
    {id:"knowledge_past_life", name:"Knowledge from a Past Life", max:profBonusUses(), reset:always("long"),
      hint:"Add a d6 to a skill check after seeing the d20."}
  ],
  /* The 2024 species (Player's Handbook 2024, pp. 186-197, checked
     against the book 2026-11-05). A roll's qtyPb rolls as many dice as
     the proficiency bonus. A dragonborn's breath is on Inventory. */
  "Aasimar (2024)": [
    {id:"healing_hands_2024", name:"Healing Hands", max:ONCE, reset:always("long"),
      roll:{die:4, qtyPb:true, button:"Heal", label:"Healing Hands: hit points regained"},
      hint:"Action: touch a creature. It regains the hit points you roll."},
    {id:"celestial_revelation_2024", name:"Celestial Revelation", level:3, max:ONCE, reset:always("long"),
      hint:function(lv, m){ return "Bonus action: transform for 1 minute. Once a turn, " + m.pb + " extra damage to one target."; }}
  ],
  "Dragonborn (2024)": [
    {id:"draconic_flight", name:"Draconic Flight", level:5, max:ONCE, reset:always("long"),
      hint:"Bonus action: spectral wings for 10 minutes, flying at your speed."}
  ],
  "Dwarf (2024)": [
    {id:"stonecunning", name:"Stonecunning", max:profBonusUses(), reset:always("long"),
      hint:"Bonus action: tremorsense 60 ft for 10 minutes, while on or touching stone."}
  ],
  "Goliath (2024)": GIANT_BOON_USES([
    ["Cloud's Jaunt", "Bonus action: teleport up to 30 ft to a space you can see."],
    ["Fire's Burn", "When you hit with an attack roll: 1d10 extra fire damage.", {die:10, label:"Fire's Burn (fire damage)"}],
    ["Frost's Chill", "When you hit with an attack roll: 1d6 extra cold damage, and its speed drops 10 ft until your next turn.", {die:6, label:"Frost's Chill (cold damage)"}],
    ["Hill's Tumble", "When you hit a Large or smaller creature with an attack roll: knock it prone."],
    ["Stone's Endurance", "Reaction when you take damage: reduce it by 1d12 + your CON modifier.", {die:12, bonusAbility:"con", label:"Stone's Endurance: damage reduced"}],
    ["Storm's Thunder", "Reaction when a creature within 60 ft damages you: 1d8 thunder damage to it.", {die:8, label:"Storm's Thunder (thunder damage)"}]
  ]).concat([
    {id:"large_form", name:"Large Form", level:5, max:ONCE, reset:always("long"),
      hint:"Bonus action: become Large for 10 minutes, with advantage on STR checks and 10 ft more speed."}
  ]),
  "Orc (2024)": [
    {id:"adrenaline_rush", name:"Adrenaline Rush", max:profBonusUses(), reset:always("short"),
      hint:function(lv, m){ return "Bonus action: Dash, and gain " + m.pb + " temporary hit points."; }},
    {id:"relentless_endurance_2024", name:"Relentless Endurance", max:ONCE, reset:always("long"),
      hint:"When you drop to 0 HP but aren't killed outright, drop to 1 HP instead."}
  ]
};
/* A 2024 goliath's Giant Ancestry: the boon picked, proficiency bonus
   times a long rest, with a roll button when it has dice. */
function GIANT_BOON_USES(rows){
  return rows.map(function(r){
    var out = {id:"giant_" + r[0].toLowerCase().replace(/'/g, "").replace(/[^a-z]+/g, "_").replace(/_$/, ""), name:r[0], choice:{id:"giantAncestry", value:r[0]},
      max:profBonusUses(), reset:always("long"), hint:r[1]};
    if(r[2]) out.roll = Object.assign({button:"Roll"}, r[2]);
    return out;
  });
}
