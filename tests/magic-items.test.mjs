/* Magic items: the Armory's list, adding one to a character, and what a
   Heavy Holster does on the sheet (damage per knife held, speed while
   empty, only while attuned). */
import { test } from "node:test";
import assert from "node:assert/strict";
import * as H from "../js/core/helpers.js";
import * as MI from "../js/core/magic-items.js";
import { MAGIC_ITEM_GROUPS, MAGIC_ITEM_DATA } from "../js/data/magic-items.js";
import { GEAR_DATA } from "../js/data/gear.js";
import { ARTIFICER_ITEM_DATA } from "../js/data/magic-items-artificer.js";
import { WEAPON_DATA } from "../js/data/weapons.js";
import { ARMOR_DATA } from "../js/data/armor.js";
import { addCatalogMagicItem, magicItemBases } from "../js/render/armory.js";
import { weaponSummary } from "../js/core/weapon-summary.js";
import { newCharacter } from "../js/core/character.js";
import { renderInventoryPanel } from "../js/render/panels/inventory.js";
import { withFakeDom } from "./fake-dom.mjs";

const RARITIES = ["Common", "Uncommon", "Rare", "Very rare", "Legendary", "Artifact"];

test("magic item data: well formed, our DM's items first, then by rarity, one group each", () => {
  const listed = Object.values(MAGIC_ITEM_GROUPS).flat();
  assert.equal(new Set(listed).size, listed.length, "no item is listed twice");
  // (The 2024 artificer's plan items are in the data only: they're made
  // through Replicate Magic Item, not added from the Armory.)
  const planOnly = Object.keys(ARTIFICER_ITEM_DATA);
  assert.deepEqual(listed.slice().sort(), Object.keys(MAGIC_ITEM_DATA).filter((n) => !planOnly.includes(n)).sort(), "the groups and the data name the same items");
  assert.deepEqual(Object.keys(MAGIC_ITEM_GROUPS), ["Panais Magic Items"].concat(RARITIES), "the DM's items, then each rarity");
  assert.deepEqual(MAGIC_ITEM_GROUPS["Panais Magic Items"], ["Duality", "Heavy Holster", "Trident of Returning"]);
  const FIELDS = ["kind", "rarity", "attunement", "attuneBy", "text", "holster", "weapon", "weaponAny", "armor", "armorAny", "bonus",
    "ammunition", "acBonus", "acWhen", "saveBonus", "noPenalty", "setScore", "raiseScore", "heal", "charges", "returning", "coin", "ablaze", "blade", "breath",
    "spellAttack", "initiativeAdv", "skillBonus", "skillAdv", "unarmed", "refuel"];
  for(const [group, names] of Object.entries(Object.assign({}, MAGIC_ITEM_GROUPS, {"Plan items": planOnly}))){
    if(group !== "Plan items") assert.deepEqual(names, names.slice().sort(), group + ": alphabetical");
    for(const name of names){
      const d = MAGIC_ITEM_DATA[name];
      assert.ok(RARITIES.includes(d.rarity), name + ": rarity " + d.rarity);
      if(group !== "Panais Magic Items" && group !== "Plan items") assert.equal(d.rarity, group, name + ": listed under its rarity");
      assert.ok(d.kind && d.text, name + ": kind and text");
      for(const k of Object.keys(d)) assert.ok(FIELDS.includes(k), name + ": unknown field " + k);
      if(d.armor) assert.ok(ARMOR_DATA[d.armor], name + ": a real armor");
      if(d.weaponAny) assert.ok(["any", "sword", "slashingSword", "axe", "axeOrSword", "ammo", "thrown", "bow"].includes(d.weaponAny), name + ": weaponAny");
      if(d.armorAny) assert.ok(["any", "mediumHeavy", "mediumHeavyNotHide"].includes(d.armorAny), name + ": armorAny");
      assert.ok(!/[–—]/.test(name + d.kind + d.text), name + ": long dash");
      assert.ok(!GEAR_DATA[name] && !WEAPON_DATA[name] && !ARMOR_DATA[name], name + ": already other gear");
      if(d.weapon) assert.ok(WEAPON_DATA[d.weapon], name + ": a real weapon");
    }
  }
});

test("Heavy Holster: the item as printed", () => {
  const d = MAGIC_ITEM_DATA["Heavy Holster"];
  assert.deepEqual([d.kind, d.rarity, d.attunement], ["Wondrous item (knife holster)", "Uncommon", true]);
  assert.deepEqual(d.holster, { capacity: 3, damagePerKnife: 1, emptySpeed: 20 });
  assert.match(d.text, /up to 3 throwing knives/);
  assert.match(d.text, /bonus action to summon back one knife or an action to summon all/);
});

test("adding a Heavy Holster: its own row, not attuned, full of knives", (t) => {
  const c = newCharacter("Knife Thrower");
  withFakeDom(t, () => {
    addCatalogMagicItem(c, "Heavy Holster", MAGIC_ITEM_DATA["Heavy Holster"]);
    addCatalogMagicItem(c, "Heavy Holster", MAGIC_ITEM_DATA["Heavy Holster"]);
  });
  const rows = c.inventory.filter((i) => i.magicItem === "Heavy Holster");
  assert.equal(rows.length, 2, "magic items never stack");
  assert.deepEqual([rows[0].type, rows[0].qty, rows[0].attuned, rows[0].knives], ["gear", 1, false, 3]);
});

test("Heavy Holster: +1 damage per knife held and +20 ft while empty, only when attuned", () => {
  const dagger = { name: "Dagger", type: "weapon", ability: "finesse", proficient: true, magicBonus: 0, damageDice: "1d4" };
  const holster = { name: "Heavy Holster", type: "gear", magicItem: "Heavy Holster", qty: 1, attuned: false, knives: 3 };
  const c = { abilities: { str: 10, dex: 16, con: 10, int: 10, wis: 10, cha: 10 }, saveProfs: {}, classes: [{ name: "Rogue", level: 1 }],
    inventory: [dagger, holster], feats: [], resourcesUsed: {}, race: "Human", speed: 30 };
  const dmg = () => H.weaponDamageBonus(c, dagger);
  const speed = () => H.computeSpeed(c).value;

  assert.deepEqual([dmg(), speed()], [3, 30], "not attuned: nothing");
  holster.attuned = true;
  assert.deepEqual([dmg(), speed()], [6, 30], "3 knives: DEX +3, holster +3");
  holster.knives = 1;
  assert.deepEqual([dmg(), speed()], [4, 30], "1 knife: +1");
  holster.knives = 0;
  assert.deepEqual([dmg(), speed()], [3, 50], "empty: no damage, +20 ft");
  assert.deepEqual(H.computeSpeed(c).parts, [{ name: "Heavy Holster", value: 20, why: "holster empty" }]);

  // A creature can't attune to two copies of an item: only the first counts.
  c.inventory.push({ ...holster, knives: 3 });
  assert.deepEqual([dmg(), speed()], [3, 50], "a second attuned holster adds nothing");
  assert.equal(MI.holsterKnives({ magicItem: "Heavy Holster", knives: 7 }), 3, "never more than it holds");
});

test("attunement: 3 items, 4 to 6 for an artificer, never two copies", () => {
  // Two stand-in items, so three different ones can be attuned.
  MAGIC_ITEM_DATA["Test Ring"] = { kind: "Ring", rarity: "Rare", attunement: true, text: "x" };
  MAGIC_ITEM_DATA["Test Cloak"] = { kind: "Wondrous item", rarity: "Rare", attunement: true, text: "x" };
  try{
    const item = (name, attuned) => ({ name, type: "gear", magicItem: name, qty: 1, attuned });
    const c = { classes: [{ name: "Rogue", level: 10 }], inventory: [item("Heavy Holster", true), item("Test Ring", true)] };
    const limit = (cls, level) => MI.attunementLimit({ classes: [{ name: cls, level }] });
    assert.deepEqual([limit("Rogue", 20), limit("Artificer", 9), limit("Artificer", 10), limit("Artificer", 14), limit("Artificer", 18)], [3, 3, 4, 5, 6]);
    assert.equal(MI.attunementLimit({ classes: [{ name: "Fighter", level: 5 }, { name: "Artificer", level: 10 }] }), 4, "a multiclass artificer 10");

    const cloak = item("Test Cloak", false), holster2 = item("Heavy Holster", false);
    c.inventory.push(cloak, holster2);
    assert.match(MI.attuneProblem(c, holster2), /already attuned to a Heavy Holster/, "a second copy");
    assert.equal(MI.attuneProblem(c, cloak), null, "a third item is fine");
    cloak.attuned = true;
    const fourth = item("Test Ring", false);
    fourth.magicItem = "Test Ring 2"; MAGIC_ITEM_DATA["Test Ring 2"] = MAGIC_ITEM_DATA["Test Ring"];
    c.inventory.push(fourth);
    assert.equal(MI.attuneProblem(c, fourth), "The rules let you attune to 3 magic items at once, and you already have 3.", "a fourth is over the limit");
    assert.equal(MI.attuneProblem(c, cloak), null, "ending an attunement is always allowed");
    c.classes = [{ name: "Artificer", level: 10 }];
    assert.equal(MI.attuneProblem(c, fourth), null, "an artificer 10 can take a fourth");
    assert.equal(MI.attunedItems(c).length, 3);
  } finally {
    delete MAGIC_ITEM_DATA["Test Ring"]; delete MAGIC_ITEM_DATA["Test Cloak"]; delete MAGIC_ITEM_DATA["Test Ring 2"];
  }
});

test("Trident of Returning: added under Weapons as a magic trident, readied, not attuned", (t) => {
  const d = MAGIC_ITEM_DATA["Trident of Returning"];
  assert.deepEqual([d.kind, d.rarity, d.attunement, d.weapon, d.returning], ["Wondrous weapon (trident)", "Uncommon", true, "Trident", true]);
  assert.match(d.text, /use an action to call it back to your hand/);
  assert.match(d.text, /contested Strength check/);
  assert.match(d.text, /moved 5 feet in a straight line toward you/);

  const fighter = newCharacter("Sea Reaver");
  fighter.classes = [{ name: "Fighter", subclass: "", level: 1 }];
  fighter.abilities = { str: 16, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
  const wizard = newCharacter("Bookworm");
  wizard.classes = [{ name: "Wizard", subclass: "", level: 1 }];
  withFakeDom(t, () => {
    addCatalogMagicItem(fighter, "Trident of Returning", d);
    addCatalogMagicItem(wizard, "Trident of Returning", d);
  });
  const tr = fighter.inventory.find((i) => i.magicItem === "Trident of Returning");
  assert.deepEqual([tr.name, tr.type, tr.damageDice, tr.damageType, tr.ability, tr.notes, tr.magic, tr.attuned, tr.proficient, tr.equipped],
    ["Trident of Returning", "weapon", "1d6", "Piercing", "str", "Thrown (20/60), versatile (1d8)", true, false, true, true]);
  assert.equal(H.itemHands(tr), 1, "one-handed (versatile, not two-handed)");
  assert.equal(H.isMagicWeapon(fighter, tr), true, "magic even before attuning");
  assert.deepEqual([H.weaponAttackBonus(fighter, tr), H.weaponDamageBonus(fighter, tr)], [5, 3], "STR +3, proficiency +2, no bonus");
  assert.equal(wizard.inventory.find((i) => i.magicItem).proficient, false, "a wizard isn't proficient with a trident");
});

test("the Magic Items card: what goes on it", () => {
  const yes = [
    { name: "Duality", type: "gear", magicItem: "Duality" },
    { name: "My lucky ring", type: "gear", magicItem: "Ring of Protection" },
    { name: "Potion of Greater Healing", type: "gear", magicItem: "Potion of Greater Healing" },
    { name: "Potion of Healing", type: "gear" },
    { name: "Scroll of Fly", scrivener: "Fly" },
    { name: "Clockwork Amulet", type: "gear", replica: true },
  ];
  const no = [
    { name: "Rope, Hempen (50 feet)", type: "gear" },
    { name: "Ring", type: "gear" },
    { name: "Trident of Returning", type: "weapon", magicItem: "Trident of Returning", magic: true },
    { name: "Plate, +1", type: "armor", magicItem: "Armor, +1", magic: true },
  ];
  yes.forEach((i) => assert.equal(MI.isMagicGear(i), true, i.name));
  no.forEach((i) => assert.equal(MI.isMagicGear(i), false, i.name));
});

test("the Magic Items card: between Armor and Other Equipment, only with a magic item carried", (t) => {
  const TITLES = ["Weapons", "Armor", "Magic Items", "Other Equipment"];
  const drawn = (inventory, infusions) => {
    const c = newCharacter("Collector");
    c.classes = [{ name: "Fighter", level: 5 }];
    c.inventory = inventory;
    if(infusions) c.infusions = infusions;
    let texts;
    withFakeDom(t, (byId, made) => { renderInventoryPanel(c); texts = made.map((el) => el.textContent).filter((x) => typeof x === "string"); });
    return { titles: texts.filter((x) => TITLES.includes(x)), add: texts.includes("+ Add magic item"), names: texts };
  };
  const rope = { id: "r", name: "Rope, Hempen (50 feet)", type: "gear", qty: 1 };
  const coin = { id: "d", name: "Duality", type: "gear", magicItem: "Duality", qty: 1 };
  const trident = { id: "t", name: "Trident of Returning", type: "weapon", magicItem: "Trident of Returning", magic: true, qty: 1, damageDice: "1d6", ability: "str" };
  const without = ["Weapons", "Armor", "Other Equipment"];
  assert.deepEqual(drawn([rope]).titles, without);
  assert.deepEqual(drawn([rope, trident]).titles, without, "a magic weapon is under Weapons");
  const both = drawn([rope, coin]);
  assert.deepEqual([both.titles, both.add], [TITLES, true]);
  assert.equal(both.names.filter((x) => x === "Duality").length, 1, "listed once");
  const ring = { id: "i", name: "Ring", type: "gear", qty: 1 };
  assert.deepEqual(drawn([ring]).titles, without, "a plain ring");
  assert.deepEqual(drawn([ring], { known: [], active: [{ id: "a", knownId: "k", name: "Spell-Refueling Ring", itemId: "i", itemName: "Ring", bonus: 0, attunement: true }] }).titles, TITLES, "an infused one");
});

test("Duality: 2 charges, a flip spends one, then one boon from that side", () => {
  const d = MAGIC_ITEM_DATA.Duality;
  assert.deepEqual([d.kind, d.rarity, d.attunement, d.coin.charges], ["Wondrous item (coin)", "Rare", false, 2]);
  assert.deepEqual(Object.keys(d.coin.sides), ["angel", "demon"]);
  assert.deepEqual(d.coin.sides.angel.boons.map((b) => b.id), ["angel_check", "angel_ac", "angel_radiant"]);
  assert.deepEqual(d.coin.sides.demon.boons.map((b) => b.id), ["demon_attack", "demon_damage", "demon_resist"]);
  assert.match(d.text, /recharge at the end of a long rest/);
  assert.match(d.text, /2d8 fire or necrotic damage/);

  const coin = { name: "Duality", type: "gear", magicItem: "Duality", qty: 1 };
  const c = { classes: [{ name: "Fighter", level: 1 }], inventory: [coin] };
  assert.equal(MI.coinCharges(coin), 2);
  assert.equal(MI.flipCoin(coin, () => 0.2), "angel", "below 0.5 is angel");
  assert.equal(MI.coinCharges(coin), 1);
  assert.equal(MI.flipCoin(coin, () => 0.9), null, "no second flip while a boon is still to be chosen");
  assert.match(MI.boonProblem(c, coin, "demon_attack"), /Not on the side/);
  assert.equal(MI.chooseBoon(c, coin, "angel_ac"), true);
  assert.equal(coin.coin.flip, "", "chosen: the flip is done");

  assert.equal(MI.flipCoin(coin, () => 0.3), "angel");
  assert.equal(MI.coinCharges(coin), 0);
  assert.match(MI.boonProblem(c, coin, "angel_ac"), /Already in play/, "the same boon can't be in play twice");
  assert.equal(MI.chooseBoon(c, coin, "angel_radiant"), true);
  assert.equal(MI.flipCoin(coin, () => 0.1), null, "out of charges");
  assert.deepEqual(MI.activeBoons(c).map((b) => b.def.id), ["angel_ac", "angel_radiant"]);
  assert.deepEqual(MI.nextAttackDamage(c).map((n) => [n.qty, n.die, n.type]), [[2, 8, "Radiant"]]);

  // A short rest ends the 10-minute boons and keeps the one waiting for
  // the next attack; a long rest brings the charges back and ends that too,
  // so boons can't stack up from one day to the next.
  assert.deepEqual(MI.endTimedBoons(c), ["Duality (+1 AC)"]);
  assert.deepEqual(MI.activeBoons(c).map((b) => b.def.id), ["angel_radiant"]);
  assert.deepEqual(MI.magicItemsOnLongRest(c), { recharged: ["Duality"], ended: ["Duality (next attack +2d8 radiant)"] });
  assert.equal(MI.coinCharges(coin), 2);
  assert.deepEqual(MI.activeBoons(c), []);
  MI.flipCoin(coin, () => 0.1);
  MI.magicItemsOnLongRest(c);
  assert.deepEqual([coin.coin.flip, MI.coinCharges(coin)], ["", 2], "a flip still waiting for its choice is dropped too");

  // A side whose boons are all in play has nothing to choose: the flip ends
  // (charges restored by hand, or an older save: the coin must never get stuck).
  coin.coin = { used: 0, flip: "", boons: [{ id: "angel_radiant", type: "Radiant" }] };
  assert.equal(MI.flipCoin(coin, () => 0.1), "angel");
  assert.equal(MI.closeEmptyFlip(c, coin), false, "two of the angel boons are still open");
  MI.chooseBoon(c, coin, "angel_check");
  coin.coin.boons.push({ id: "angel_ac" });
  assert.equal(MI.flipCoin(coin, () => 0.1), "angel");
  assert.equal(MI.closeEmptyFlip(c, coin), true, "all three in play");
  assert.deepEqual([coin.coin.flip, MI.coinCharges(coin)], ["", 0], "the flip is over, its charge spent");
});

test("Duality: Restore brings the spent charges back and leaves the boons in play", () => {
  const coin = { name: "Duality", type: "gear", magicItem: "Duality", qty: 1 };
  const c = { classes: [{ name: "Fighter", level: 1 }], inventory: [coin] };
  assert.equal(MI.restoreCoin(coin), 0, "nothing spent");
  assert.equal(coin.coin, undefined, "and nothing written on the row");
  MI.flipCoin(coin, () => 0.1);
  MI.chooseBoon(c, coin, "angel_ac");
  assert.equal(MI.restoreCoin(coin), 1);
  assert.equal(MI.coinCharges(coin), 2);
  assert.deepEqual(MI.activeBoons(c).map((b) => b.def.id), ["angel_ac"], "the boon stays");
  MI.flipCoin(coin, () => 0.1);
  MI.chooseBoon(c, coin, "angel_check");
  MI.flipCoin(coin, () => 0.9);
  assert.equal(MI.restoreCoin(coin), 2, "both spent, both back");
  assert.equal(coin.coin.flip, "demon", "a flip still to be chosen stays");
  assert.equal(MI.restoreCoin({ name: "Rope", type: "gear" }), 0, "only the coin has it");
});

test("Duality: the boons on the sheet (AC, attack rolls, next ability check, extra damage, resistance)", () => {
  const coin = { name: "Duality", type: "gear", magicItem: "Duality", qty: 1, coin: { used: 0, flip: "", boons: [] } };
  const sword = { name: "Longsword", type: "weapon", ability: "str", proficient: true, magicBonus: 0, damageDice: "1d8" };
  const c = { abilities: { str: 16, dex: 14, con: 10, int: 10, wis: 10, cha: 10 }, saveProfs: {}, skillProfs: {}, classes: [{ name: "Fighter", level: 1 }],
    inventory: [sword, coin], feats: [], resourcesUsed: {}, race: "Human", acMisc: 0, initiativeMisc: 0, spellcasting: { ability: "int" } };
  const ac = () => H.computeArmorClass(c).value;
  assert.deepEqual([ac(), H.weaponAttackBonus(c, sword), H.checkRollMode(c, "wis").mode], [12, 5, "none"]);

  coin.coin.boons = [{ id: "angel_ac" }];
  assert.equal(ac(), 13, "+1 AC");
  assert.match(H.computeArmorClass(c).breakdown, /Duality \(\+1\)/);

  coin.coin.boons = [{ id: "demon_attack" }];
  assert.equal(H.weaponAttackBonus(c, sword), 6, "+1 to attack rolls");
  assert.equal(H.spellcastingAbilities({ ...c, classes: [{ name: "Wizard", level: 1 }] })[0].attack, 2 + 0 + 1, "spell attacks too");

  coin.coin.boons = [{ id: "angel_check" }];
  assert.deepEqual([H.checkRollMode(c, "wis").mode, H.skillRollMode(c, "Perception").mode, H.initiativeRollMode(c).mode], ["adv", "adv", "adv"]);
  assert.equal(H.passivePerception(c), 10, "not in a passive score");
  assert.equal(MI.useNextCheck(c), true, "rolling a check uses it");
  assert.equal(H.checkRollMode(c, "wis").mode, "none");
  assert.equal(MI.useNextCheck(c), false);

  coin.coin.flip = "demon";
  assert.equal(MI.chooseBoon(c, coin, "demon_resist"), false, "resistance needs a damage type");
  assert.equal(MI.chooseBoon(c, coin, "demon_resist", "Fire"), true);
  assert.deepEqual(MI.coinResistances(c), ["Fire"]);
  coin.coin.flip = "demon";
  assert.equal(MI.chooseBoon(c, coin, "demon_damage", "Necrotic"), true);
  assert.deepEqual(MI.nextAttackDamage(c).map((n) => n.type), ["Necrotic"]);
  assert.deepEqual(MI.activeBoons(c).map((b) => MI.boonLabel(b)), ["resistance to fire", "next attack +2d8 necrotic"]);
});

test("attunement past the limit: the DM approves once and it's remembered, never a second copy", () => {
  const names = ["A", "B", "C", "D", "E"].map((x) => "Test Charm " + x);
  names.forEach((n) => { MAGIC_ITEM_DATA[n] = { kind: "Wondrous item", rarity: "Rare", attunement: true, text: "x" }; });
  try{
    const item = (name, attuned) => ({ name, type: "gear", magicItem: name, qty: 1, attuned });
    const c = { classes: [{ name: "Rogue", level: 10 }], inventory: names.map((n, i) => item(n, i < 3)) };
    const [a, , , d, e] = c.inventory;
    assert.equal(MI.attuneNeedsDm(c, a), false, "already attuned");
    assert.equal(MI.attuneNeedsDm(c, d), true, "a fourth can be approved");
    const copy = item(names[0], false);
    c.inventory.push(copy);
    assert.equal(MI.attuneNeedsDm(c, copy), false, "a second copy can't");
    assert.match(MI.attuneProblem(c, copy), /two copies/);

    MI.attuneWithDm(c, d);
    assert.deepEqual([d.attuned, MI.magicItemActive(d), c.dmApproved], [true, true, { attune: true }]);
    assert.equal(MI.attunementLimit(c), 3, "the rules' limit is the same");
    const back = JSON.parse(JSON.stringify(c));
    assert.deepEqual([MI.attuneNeedsDm(back, back.inventory[4]), MI.attuneProblem(back, back.inventory[4])], [false, null], "a fifth isn't asked about, also after a save and a load");
    e.attuned = true;
    assert.equal(MI.attunedItems(c).length, 5);
    assert.match(MI.attuneProblem(c, copy), /two copies/, "a second copy still can't");
  } finally { names.forEach((n) => { delete MAGIC_ITEM_DATA[n]; }); }
});

test("Dragon Wing Bow: a rare bow from another book, listed with the SRD's rare items", () => {
  const d = MAGIC_ITEM_DATA["Dragon Wing Bow"];
  assert.ok(MAGIC_ITEM_GROUPS.Rare.includes("Dragon Wing Bow"));
  assert.deepEqual([d.rarity, d.attunement, d.bonus], ["Rare", true, undefined], "no +1 of its own");
  assert.deepEqual(magicItemBases(d), ["Longbow", "Shortbow"], "any bow, not a crossbow");
  assert.deepEqual(d.breath.types, ["Acid", "Cold", "Fire", "Force", "Lightning", "Necrotic", "Poison", "Psychic", "Radiant", "Thunder"]);
});

test("Dragon Wing Bow: +1d6 of its dragon's type on a hit, and its own arrows deal that type, only while attuned", (t) => {
  const c = newCharacter("Archer");
  c.classes = [{ name: "Ranger", level: 5 }];
  let bow;
  withFakeDom(t, () => { bow = addCatalogMagicItem(c, "Dragon Wing Bow", MAGIC_ITEM_DATA["Dragon Wing Bow"], "Longbow", "Fire"); });
  assert.deepEqual([bow.name, bow.type, bow.baseWeapon, bow.damageType, bow.magicBonus, bow.breathType, bow.attuned], ["Dragon Wing Bow (Longbow)", "weapon", "Longbow", "Piercing", 0, "Fire", false]);
  assert.ok(H.isMagicWeapon(c, bow) && H.isRangedWeapon(bow));
  assert.equal(MI.bowBreath(bow), null, "not attuned: nothing");
  bow.breathArrows = true;
  assert.equal(MI.breathArrowsOn(bow), false, "no arrows of its own either");
  bow.attuned = true;
  assert.deepEqual(MI.bowBreath(bow), { qty: 1, die: 6, type: "Fire" });
  let s = weaponSummary(c, bow);
  assert.equal(s.damageType, "Piercing", "your own arrows: piercing");
  assert.ok(s.parts.includes("+1d6 fire on a hit"));
  bow.breathArrows = true;
  assert.equal(weaponSummary(c, bow).damageType, "Fire", "its own arrows: fire instead of piercing");
  bow.attuned = false;
  assert.equal(weaponSummary(c, bow).damageType, "Piercing");
  assert.equal(bow.breathArrows, undefined, "the arrows go with the magic");
});

test("Dragon Wing Bow: a type it can't be isn't kept, and the sheet asks for one", (t) => {
  const c = newCharacter("Archer");
  let bow;
  withFakeDom(t, () => { bow = addCatalogMagicItem(c, "Dragon Wing Bow", MAGIC_ITEM_DATA["Dragon Wing Bow"], "Shortbow", "Slashing"); });
  bow.attuned = true;
  assert.equal(bow.breathType, undefined);
  assert.equal(MI.bowBreath(bow), null);
  assert.equal(MI.breathTypesFor(bow).length, 10);
});
