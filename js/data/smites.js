/* ---------------- Smite spells ----------------
   The smite spells as the Smite sheet rolls them (js/render/panels/paladin.js,
   js/core/smites.js), checked against their entries in spells.js and
   spells-2024.js and their "At Higher Levels" in spell-scaling.js:
     level   the spell's level
     dice    [qty, die] cast at that level
     per     dice added per slot level above it (0: none)
     type    the damage type
     weapon  "melee": a melee weapon attack (an unarmed strike is one in
             2014, and the 2024 spells name it); "any": any weapon attack,
             ranged too (Branding Smite, Banishing Smite)
     after   what it does to the target, one short sentence (a save uses
             your spell save DC)
     lasts   the target stays affected after the hit, until the spell ends:
             the weapon cards keep a reminder
     burn    the damage it takes again each turn: {dice, per} (Searing)
     conc    a concentration spell (every 2014 smite, Shining and
             Banishing Smite in 2024)
   A 2014 smite is cast first (a bonus action, concentration) and lands on
   the next hit; a 2024 one is cast right after a hit, as a bonus action.
   Divine Smite is the class feature (2014) or the paladin's own spell
   (2024), on the sheet already: js/core/paladin.js. */
export var SMITE_SPELLS = {
  "2014": {
    "Searing Smite": {level: 1, conc: true, dice: [1, 6], per: 1, type: "fire", weapon: "melee", lasts: true, burn: {dice: [1, 6], per: 0},
      after: "It catches fire: 1d6 fire damage at the start of each of its turns until it passes a Constitution save."},
    "Thunderous Smite": {level: 1, conc: true, dice: [2, 6], per: 0, type: "thunder", weapon: "melee",
      after: "Strength save or it's pushed 10 feet away and knocked prone."},
    "Wrathful Smite": {level: 1, conc: true, dice: [1, 6], per: 0, type: "psychic", weapon: "melee", lasts: true,
      after: "Wisdom save or it's frightened of you. It can use its action on a Wisdom check to end it."},
    "Branding Smite": {level: 2, conc: true, dice: [2, 6], per: 1, type: "radiant", weapon: "any", lasts: true,
      after: "It glows with dim light, becomes visible if it was invisible and can't turn invisible."},
    "Blinding Smite": {level: 3, conc: true, dice: [3, 8], per: 0, type: "radiant", weapon: "melee", lasts: true,
      after: "Constitution save or it's blinded, repeating the save at the end of each of its turns."},
    "Staggering Smite": {level: 4, conc: true, dice: [4, 6], per: 0, type: "psychic", weapon: "melee",
      after: "Wisdom save or it has disadvantage on attacks and checks and can't take reactions until the end of its next turn."},
    "Banishing Smite": {level: 5, conc: true, dice: [5, 10], per: 0, type: "force", weapon: "any", lasts: true,
      after: "If that leaves it at 50 hit points or fewer, it's banished until the spell ends."}
  },
  "2024": {
    "Searing Smite": {level: 1, dice: [1, 6], per: 1, type: "fire", weapon: "melee", lasts: true, burn: {dice: [1, 6], per: 1},
      after: "At the start of each of its turns it takes the same dice of fire damage and makes a Constitution save, ending the spell on a success."},
    "Thunderous Smite": {level: 1, dice: [2, 6], per: 1, type: "thunder", weapon: "melee",
      after: "Strength save or it's pushed 10 feet away and knocked prone."},
    "Wrathful Smite": {level: 1, dice: [1, 6], per: 1, type: "necrotic", weapon: "melee", lasts: true,
      after: "Wisdom save or it's frightened of you for 1 minute, repeating the save at the end of each of its turns."},
    "Shining Smite": {level: 2, conc: true, dice: [2, 6], per: 1, type: "radiant", weapon: "melee", lasts: true,
      after: "It sheds bright light, attacks against it have advantage and it can't benefit from being invisible."},
    "Blinding Smite": {level: 3, dice: [3, 8], per: 1, type: "radiant", weapon: "melee", lasts: true,
      after: "It's blinded, making a Constitution save at the end of each of its turns to end it."},
    "Staggering Smite": {level: 4, dice: [4, 6], per: 1, type: "psychic", weapon: "melee",
      after: "Wisdom save or it's stunned until the end of your next turn."},
    "Banishing Smite": {level: 5, conc: true, dice: [5, 10], per: 0, type: "force", weapon: "any", lasts: true,
      after: "If that leaves it at 50 hit points or fewer, Charisma save or it's banished until the spell ends."}
  }
};
