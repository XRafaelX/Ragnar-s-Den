/* ---------------- Magic items ----------------
   The Armory's "Magic items" list (see js/render/armory.js): the items
   our DM made, in their own "Panais Magic Items" group, then the SRD's
   (./magic-items-srd.js) by rarity, with a few from other books among
   them. Adding one puts it in Other Equipment (a magic weapon under
   Weapons, magic armor under Armor), where one that needs attunement gets
   Attune in its ⋯ menu: its magic works only while attuned (see
   js/core/magic-items.js).
     kind        the item line ("Wondrous item (knife holster)")
     rarity      "Common" to "Artifact"
     attunement  requires attunement; attuneBy who can ("a paladin")
     text        the item's description, as printed (markdown tables,
                 **bold** and _italics_ are drawn as such)
     weapon      a magic weapon: the weapon it is (js/data/weapons.js),
                 added under Weapons with that weapon's numbers
     weaponAny   a magic weapon of any weapon of a kind, picked when it's
                 added: "any", "sword", "slashingSword", "axe", "axeOrSword",
                 "bow" (a shortbow or longbow: crossbows aren't bows)
     armor       magic armor: the armor it is (js/data/armor.js)
     armorAny    magic armor of a kind, picked when it's added: "any",
                 "mediumHeavy", "mediumHeavyNotHide"
     bonus       a weapon's bonus to attack and damage rolls, or armor's
                 to AC (only while attuned, if it needs attunement)
     ammunition  magic ammunition (kept as gear, like arrows)
     acBonus     AC while it works (Ring of Protection); acWhen
                 "unarmored": only with no armor and no shield
     saveBonus   saving throws while it works
     noPenalty   armor without its Strength requirement or Stealth
                 disadvantage (Mithral Armor)
     setScore    {str: 19}: the score while it works, unless yours is
                 higher; raiseScore {dex: 2}: added, to a maximum of 20
                 (see js/core/ability-scores.js)
     heal        a potion's healing dice ("4d4+4"), rolled by Drink
     charges     {max, regain}: charges, and the dice they come back by
                 at dawn (a long rest); none if it doesn't say
     holster     a holster of throwing knives: capacity (knives it holds),
                 damagePerKnife (extra damage on your attacks for each
                 knife in it) and emptySpeed (feet of speed while empty)
     returning   can be thrown and called back to your hand
     ablaze      a sword lit by a bonus action (Flame Tongue): {qty, die,
                 type}, its extra damage on a hit while the flames last
     blade       a hilt whose blade a bonus action makes appear or vanish
                 (Sun Blade): {type (the damage it deals in place of the
                 weapon's), finesse, undead: {qty, die} (extra damage of
                 that type to undead), light: {bright, dim, min, max, step}
                 (feet, and how far an action changes both), proficientWith
                 (being proficient with any of these weapons is enough)}.
                 With no blade it can't attack
     breath      a bow tied to a dragon's damage type (Dragon Wing Bow):
                 {qty, die, types}, the type picked from `types` when it's
                 added; a hit deals those dice of it, and with no ammunition
                 loaded it makes its own, dealing that type in place of
                 piercing
     coin        a coin flipped for a boon: charges (all back at a long
                 rest) and its sides, each {name, boons}. A boon is {id,
                 text} plus what it does: minutes (lasts that long, else
                 until used or a long rest), ac / attack (bonus to AC / attack rolls),
                 checkAdvantage (on the next ability check), damage
                 {qty, die, types} (extra damage on the next attack, of a
                 type chosen from `types`), resistance (to a damage type
                 chosen when it's picked) */
import { SRD_MAGIC_ITEM_GROUPS, SRD_MAGIC_ITEM_DATA } from "./magic-items-srd.js";
import { ARTIFICER_ITEM_DATA } from "./magic-items-artificer.js";

export var PANAIS_GROUP = "Panais Magic Items";
export var MAGIC_ITEM_GROUPS = Object.assign({
  "Panais Magic Items": ["Duality", "Heavy Holster", "Trident of Returning"]
}, SRD_MAGIC_ITEM_GROUPS);

/* Our DM's items. */
var PANAIS_ITEMS = {
  "Heavy Holster": {
    kind: "Wondrous item (knife holster)", rarity: "Uncommon", attunement: true,
    text: "This holster can hold up to 3 throwing knives. For each knife holstered in the holster, your attacks deal an additional 1 damage. When no knives are holstered, your movement speed increases by 20 feet. You can use a bonus action to summon back one knife or an action to summon all of them back into the holster.",
    holster: {capacity: 3, damagePerKnife: 1, emptySpeed: 20}
  },
  "Trident of Returning": {
    kind: "Wondrous weapon (trident)", rarity: "Uncommon", attunement: true,
    text: "As long as you can see the trident and you are not holding it, you can use an action to call it back to your hand. When you do so, the trident flies to your hands. If the trident is stabbed inside in a creature, the creature can make contested Strength check to keep the trident. On a successful save, the trident remains on the creature but the creature is moved 5 feet in a straight line toward you. On a failed save, the trident returns to you.",
    weapon: "Trident", returning: true
  },
  "Duality": {
    kind: "Wondrous item (coin)", rarity: "Rare", attunement: false,
    text: "The coin has 2 charges which recharge at the end of a long rest. On your turn, you can expend a charge and flip the coin, depending on which side the coin lands on it will have different effects. It regains all lost charges at dawn.\nAngel Side Up: If the coin lands angel side up, you can choose one of the following: you gain advantage on your next ability check, you gain a +1 bonus to your AC for 10 minutes, or your next attack deals an additional 2d8 radiant damage.\nDemon Side Up: If the coin lands demon side up, you can choose one of the following: you gain +1 to your attack rolls for 10 minutes, or your next attack deals an additional 2d8 fire or necrotic damage (you choose which type), or you gain resistance against a chosen damage type for 10 minutes.",
    coin: {charges: 2, sides: {
      angel: {name: "Angel side up", boons: [
        {id: "angel_check", text: "Advantage on your next ability check", checkAdvantage: true},
        {id: "angel_ac", text: "+1 bonus to your AC for 10 minutes", minutes: 10, ac: 1},
        {id: "angel_radiant", text: "Your next attack deals an additional 2d8 radiant damage", damage: {qty: 2, die: 8, types: ["Radiant"]}}
      ]},
      demon: {name: "Demon side up", boons: [
        {id: "demon_attack", text: "+1 to your attack rolls for 10 minutes", minutes: 10, attack: 1},
        {id: "demon_damage", text: "Your next attack deals an additional 2d8 fire or necrotic damage, your choice", damage: {qty: 2, die: 8, types: ["Fire", "Necrotic"]}},
        {id: "demon_resist", text: "Resistance to a damage type you choose for 10 minutes", minutes: 10, resistance: true}
      ]}
    }}
  }
};
/* Items from other books (not in the SRD), listed with the SRD's under
   their rarity. Their text is a summary of what they do, in our words. */
var BOOK_ITEMS = {
  "Dragon Wing Bow": {
    kind: "Weapon (any bow)", rarity: "Rare", attunement: true,
    text: "From Fizban's Treasury of Dragons. A bow made from the wing bones of a dragon and steeped in its breath. Each bow is tied to one damage type: acid, cold, fire, force, lightning, necrotic, poison, psychic, radiant or thunder.\n\nWhen you hit with an attack using this magic bow, the target takes an extra 1d6 damage of the bow's type.\n\nIf you load no ammunition, the bow makes its own: a piece of magic ammunition appears as you draw the string. It deals the bow's type of damage instead of piercing, and it vanishes right after it hits or misses.",
    weaponAny: "bow",
    breath: {qty: 1, die: 6, types: ["Acid", "Cold", "Fire", "Force", "Lightning", "Necrotic", "Poison", "Psychic", "Radiant", "Thunder"]}
  }
};
Object.keys(BOOK_ITEMS).forEach(function(name){
  var r = BOOK_ITEMS[name].rarity;
  MAGIC_ITEM_GROUPS[r] = MAGIC_ITEM_GROUPS[r].concat([name]).sort();
});
// (The 2024 artificer's plan items join the data, not the Armory's list.)
export var MAGIC_ITEM_DATA = Object.assign({}, PANAIS_ITEMS, SRD_MAGIC_ITEM_DATA, BOOK_ITEMS, ARTIFICER_ITEM_DATA);
// What the generated SRD entries do on the sheet beyond their text.
[1, 2, 3].forEach(function(n){ MAGIC_ITEM_DATA["Wand of the War Mage, +" + n] = Object.assign({}, MAGIC_ITEM_DATA["Wand of the War Mage, +" + n], {spellAttack: n}); });
