/* Class automation Phase 8, the Druid (2026-10-30): every feature checked
   against the books on 5etools' data (Tal'Dorei Reborn's scan for the Circle
   of the Blighted), and what the sheet now does with the ones that were
   text only: Wild Shape as a real form, Starry Form, the wildfire spirit,
   Spirit Totem, Defile Ground, Natural Recovery, Cosmic Omen and the notes
   on spell cards. */
import { test } from "node:test";
import assert from "node:assert/strict";
import * as H from "../js/core/helpers.js";
import { healingNote, circleSpellNote } from "../js/core/spell-scaling.js";
import { abilityScore } from "../js/core/ability-scores.js";
import { newCharacter, ensureShape } from "../js/core/character.js";
import { WILD_SHAPE_FORMS, WILD_SHAPE_ELEMENTALS, wildShapeForm } from "../js/data/wild-shapes.js";
import { SUBCLASSES } from "../js/data/progression.js";
import { COMPANIONS } from "../js/data/companions.js";

const ABIL = { str: 8, dex: 14, con: 12, int: 10, wis: 18, cha: 10 };
function druid(sub, lv, extra = {}){
  const c = newCharacter("D");
  c.classes = [{ name: "Druid", subclass: sub, level: lv }];
  c.abilities = Object.assign({}, ABIL);
  c.hp = { max: 8 * lv, current: 8 * lv, temp: 0 };
  c.speed = 30;
  Object.assign(c, extra);
  const out = ensureShape(c);
  const slots = H.computeSpellSlots(out.classes).slots;
  for(let i = 1; i <= 9; i++) out.spellcasting.slots[i].max = slots[i] || 0;
  return out;
}
const forms = (c) => H.wildShapeOptions(c).map((f) => f.name);
const feature = (c, name) => H.getAllCharacterFeatures(c).find((f) => f.name === name);
const left = (c, key) => { const r = H.characterResources(c).find((x) => x.key === key); return r.max - r.used; };

test("Wild Shape forms: every beast's block is whole, and the misprints follow the Monster Manual", () => {
  assert.equal(WILD_SHAPE_FORMS.length, 90);
  WILD_SHAPE_FORMS.forEach((f) => {
    assert.ok(f.ac > 0 && f.hp > 0 && f.str && f.dex && f.con, f.name);
    f.attacks.forEach((a) => assert.ok(a.toHit != null && a.damageType && a.text, f.name + " " + a.name));
  });
  assert.ok(!wildShapeForm("Swarm of Rats"), "a swarm isn't a beast");
  assert.equal(wildShapeForm("Crocodile").speed.swim, 30);
  assert.equal(wildShapeForm("Giant Wasp").speed.swim, undefined);
  assert.equal(wildShapeForm("Brown Bear").attacks[0].toHit, 6);
  assert.equal(wildShapeForm("Black Bear").attacks[0].toHit, 4);
  WILD_SHAPE_ELEMENTALS.forEach((n) => assert.equal(wildShapeForm(n).cr, "5"));
});

test("Beast Shapes table: challenge rating, flying and swimming by druid level", () => {
  const two = forms(druid("Circle of the Land", 2));
  assert.ok(two.includes("Wolf"));
  ["Crocodile", "Giant Eagle", "Brown Bear", "Eagle"].forEach((n) => assert.ok(!two.includes(n), n));
  const four = forms(druid("Circle of the Land", 4));
  assert.ok(four.includes("Crocodile"));
  assert.ok(!four.includes("Giant Eagle") && !four.includes("Brown Bear"));
  const eight = forms(druid("Circle of the Land", 8));
  assert.ok(eight.includes("Giant Eagle"));
  assert.ok(eight.includes("Dire Wolf"));
  assert.ok(!eight.includes("Giant Elk"));
});

test("Circle Forms: CR 1 at once, then a third of the level, and two uses for an elemental", () => {
  const moon2 = forms(druid("Circle of the Moon", 2));
  assert.ok(moon2.includes("Brown Bear"));
  assert.ok(!moon2.includes("Giant Octopus") && !moon2.includes("Giant Eagle"));
  assert.equal(H.wildShapeLimit(druid("Circle of the Moon", 6)).cr, 2);
  assert.equal(H.wildShapeLimit(druid("Circle of the Moon", 9)).cr, 3);
  assert.equal(H.wildShapeLimit(druid("Circle of the Moon", 18)).cr, 6);
  assert.ok(!forms(druid("Circle of the Moon", 9)).includes("Fire Elemental"));
  const c = druid("Circle of the Moon", 10);
  assert.ok(forms(c).includes("Fire Elemental"));
  assert.ok(!forms(druid("Circle of the Land", 18)).includes("Fire Elemental"));
  assert.equal(H.startWildShape(c, "Fire Elemental"), true);
  assert.equal(left(c, "Druid:wild_shape"), 0);
  c.resourcesUsed["Druid:wild_shape"] = 1;
  H.endWildShape(c);
  assert.match(H.wildShapeProblem(c, "Fire Elemental"), /Not enough/);
  assert.equal(H.startWildShape(c, "Fire Elemental"), false);
});

test("in a form: its body, your mind, your saves' proficiency, its senses", () => {
  const c = druid("Circle of the Land", 2, { skillProfs: { Perception: { prof: true } } });
  const hp = c.hp.current, wisSave = H.computeSave(c, "wis").value;
  assert.equal(H.startWildShape(c, "Wolf"), true);
  assert.equal(left(c, "Druid:wild_shape"), 1);
  assert.equal(c.hp.current, 11);
  assert.equal(H.maxHp(c), 11);
  assert.equal(abilityScore(c, "str"), 12);
  assert.equal(abilityScore(c, "dex"), 15);
  assert.equal(abilityScore(c, "wis"), 18);
  assert.equal(H.computeArmorClass(c).value, 13);
  assert.equal(H.computeSpeed(c).value, 40);
  assert.equal(H.computeSave(c, "dex").value, 2);
  assert.equal(H.computeSave(c, "wis").value, wisSave); // WIS and your proficiency stay
  assert.equal(H.getCharacterSenses(c), "No special senses");
  // Its Stealth +4: you gain the proficiency, and the higher bonus counts.
  assert.equal(H.skillCheck(c, "Stealth").value, 4);
  // Your own Perception (+4 WIS, +2) beats the wolf's +3.
  assert.equal(H.skillCheck(c, "Perception").value, 6);
  H.endWildShape(c);
  assert.equal(c.hp.current, hp);
  assert.equal(abilityScore(c, "str"), 8);
  assert.ok(H.computeSpeed(c).value === 30);
});

test("the book's example: 10 damage with 1 hit point left, you revert and take 9", () => {
  const c = druid("Circle of the Land", 4);
  const own = c.hp.current;
  H.startWildShape(c, "Wolf");
  c.hp.current = 1;
  assert.equal(H.wildShapeDamage(c, 10), 9);
  assert.equal(c.wildShape, undefined);
  assert.equal(c.hp.current, own);
  H.startWildShape(c, "Wolf");
  assert.equal(H.wildShapeDamage(c, 3), -1);
  assert.equal(c.hp.current, 8);
  assert.ok(c.wildShape);
});

test("exhaustion 4 halves a form's hit point maximum too", () => {
  const c = druid("Circle of the Moon", 4, { exhaustion: 4 });
  H.startWildShape(c, "Black Bear");
  assert.equal(H.maxHp(c), 9);
});

test("changing form keeps your own hit points, and falling unconscious ends it", () => {
  const c = druid("Circle of the Moon", 4);
  c.hp.current = 20;
  H.startWildShape(c, "Wolf");
  H.startWildShape(c, "Black Bear");
  assert.equal(c.wildShape.normal, 20);
  assert.equal(c.hp.current, 19);
  H.addCondition(c, "unconscious");
  assert.equal(c.wildShape, undefined);
  assert.equal(c.hp.current, 20);
});

test("Archdruid: no use spent, however many forms", () => {
  const c = druid("Circle of the Land", 20);
  assert.equal(H.startWildShape(c, "Wolf"), true);
  assert.equal((c.resourcesUsed || {})["Druid:wild_shape"] || 0, 0);
});

test("using Wild Shape ends Symbiotic Entity, whatever it's used for", () => {
  const c = druid("Circle of Spores", 2);
  H.startEffect(c, "symbiotic_entity");
  assert.equal(H.effectOn(c, "symbiotic_entity"), true);
  H.startWildShape(c, "Wolf");
  assert.equal(H.effectOn(c, "symbiotic_entity"), false);
});

test("Blighted Shape: +2 AC and darkvision in a form; Incarnation of Corruption adds 2 more", () => {
  const c = druid("Circle of the Blighted", 2);
  H.startWildShape(c, "Wolf");
  assert.equal(H.computeArmorClass(c).value, 15);
  assert.equal(H.getCharacterSenses(c), "Darkvision 60 ft");
  const late = druid("Circle of the Blighted", 14);
  const plain = H.computeArmorClass(druid("Circle of the Land", 14)).value;
  assert.equal(H.computeArmorClass(late).value, plain + 2);
  H.startWildShape(late, "Wolf");
  assert.equal(H.computeArmorClass(late).value, 17);
  assert.ok(H.featureResistances(late).some((r) => r.type === "necrotic"));
  const bat = druid("Circle of the Blighted", 8);
  H.startWildShape(bat, "Giant Spider");
  assert.equal(H.getCharacterSenses(bat), "Blindsight 10 ft, darkvision 120 ft");
  assert.deepEqual(H.defileGround(druid("Circle of the Blighted", 2)), { die: 4, radius: 10 });
  assert.deepEqual(H.defileGround(druid("Circle of the Blighted", 10)), { die: 6, radius: 20 });
  assert.deepEqual(H.defileGround(late), { die: 8, radius: 20 });
});

test("Tal'Dorei's Defile Ground: an attack or spell, and flyers are unaffected", () => {
  const sub = SUBCLASSES.Druid.find((s) => s.name === "Circle of the Blighted");
  [2, 10, 14].forEach((lv) => {
    const f = sub.features[lv].find((x) => x.name === "Defile Ground");
    assert.match(f.text, /from an attack or spell/);
    assert.match(f.text, /Flying creatures are unaffected/);
  });
});

test("Starry Form: the constellation is the choice, and each one does its part", () => {
  const c = druid("Circle of Stars", 2);
  assert.equal(H.startEffect(c, "starry_form", "Archer"), true);
  assert.equal(H.starryConstellation(c), "Archer");
  assert.equal(left(c, "Druid:wild_shape"), 1);
  assert.equal(H.starryDice(c), 1);
  assert.equal(H.starryDragon(c), false);
  c.effects.starry_form = "Dragon";
  assert.equal(H.starryDragon(c), true);
  // No flying until Twinkling Constellations, and then only as the Dragon.
  assert.ok(!H.computeSpeed(c).others.some((o) => o.type === "fly"));
  const ten = druid("Circle of Stars", 10);
  assert.equal(H.starryDice(ten), 2);
  assert.ok(H.computeSpeed(ten).others.find((o) => o.type === "fly").when);
  H.startEffect(ten, "starry_form", "Chalice");
  assert.ok(H.computeSpeed(ten).others.find((o) => o.type === "fly").when);
  ten.effects.starry_form = "Dragon";
  assert.equal(H.computeSpeed(ten).others.find((o) => o.type === "fly").when, "");
  assert.ok(!H.effectResistances(ten).length);
  const top = druid("Circle of Stars", 14);
  H.startEffect(top, "starry_form", "Dragon");
  assert.equal(H.effectResistances(top)[0].source, "Full of Stars");
});

test("Cosmic Omen: even is Weal, odd is Woe, and a long rest rolls it again", () => {
  const c = druid("Circle of Stars", 6);
  assert.equal(H.setCosmicOmen(c, 4), "Weal");
  assert.equal(H.setCosmicOmen(c, 3), "Woe");
  assert.match(H.omenOnLongRest(c), /Weal|Woe/);
  assert.equal(H.omenOnLongRest(druid("Circle of Stars", 5)), "");
});

test("Natural Recovery: the book's example, and nothing of 6th level or higher", () => {
  const c = druid("Circle of the Land", 4);
  assert.equal(H.naturalRecoveryBudget(c), 2);
  c.spellcasting.slots[1].used = 2;
  c.spellcasting.slots[2].used = 1;
  assert.equal(H.recoverSlots(c, { 1: 1, 2: 1 }, 2), false);
  assert.equal(H.recoverSlots(c, { 2: 1 }, 2), true);
  assert.equal(c.spellcasting.slots[2].used, 0);
  const high = druid("Circle of the Land", 13);
  assert.equal(H.naturalRecoveryBudget(high), 7);
  high.spellcasting.slots[6].used = 1;
  high.spellcasting.slots[5].used = 1;
  assert.deepEqual(H.recoverableSlots(high), [{ level: 5, spent: 1 }]);
});

test("the wildfire spirit outlasts your fall, and Blazing Revival spends it", () => {
  const c = druid("Circle of Wildfire", 14);
  assert.equal(H.startEffect(c, "wildfire_spirit"), true);
  c.hp.current = 0;
  H.endAllEffects(c, true);
  assert.equal(H.effectOn(c, "wildfire_spirit"), true);
  assert.equal(H.blazingRevivalReady(c), true);
  assert.equal(H.useBlazingRevival(c, 112), true);
  assert.equal(c.hp.current, 56);
  assert.equal(H.effectOn(c, "wildfire_spirit"), false);
  assert.equal(H.blazingRevivalReady(c), false);
  // A rest still ends it.
  const r = druid("Circle of Wildfire", 2);
  H.startEffect(r, "wildfire_spirit");
  H.endAllEffects(r);
  assert.equal(H.effectOn(r, "wildfire_spirit"), false);
});

test("Spirit Totem: the Bear's temporary hit points, and the auras as reminders", () => {
  const c = druid("Circle of the Shepherd", 4);
  assert.equal(H.startEffect(c, "spirit_totem", "Bear"), true);
  assert.equal(c.hp.temp, 9);
  assert.equal(H.totemSpirit(c), "Bear");
  assert.ok(H.advantagesFor(c).some((a) => a.name === "Bear Spirit" && a.on === "save" && a.when));
  const hawk = druid("Circle of the Shepherd", 4);
  H.startEffect(hawk, "spirit_totem", "Hawk");
  assert.equal(hawk.hp.temp, 0);
  assert.ok(H.advantagesFor(hawk).some((a) => a.on === "skill" && a.skills.includes("Perception") && a.when));
});

test("spell cards: Chalice, Unicorn, Enhanced Bond, Mighty Summoner and Foul Conjuration", () => {
  const stars = druid("Circle of Stars", 2);
  assert.doesNotMatch(healingNote(stars, "Cure Wounds"), /Chalice/);
  H.startEffect(stars, "starry_form", "Chalice");
  assert.match(healingNote(stars, "Cure Wounds"), /Chalice: with a spell slot.*1d8\+4/);
  const unicorn = druid("Circle of the Shepherd", 5);
  H.startEffect(unicorn, "spirit_totem", "Unicorn");
  assert.match(healingNote(unicorn, "Healing Word"), /regains 5 hit points/);
  const fire = druid("Circle of Wildfire", 6);
  assert.equal(circleSpellNote(fire, "Burning Hands"), "");
  H.startEffect(fire, "wildfire_spirit");
  assert.match(circleSpellNote(fire, "Burning Hands"), /Enhanced Bond/);
  assert.match(circleSpellNote(fire, "Flame Strike"), /Enhanced Bond/);
  assert.equal(circleSpellNote(fire, "Thunderwave"), "");
  assert.match(healingNote(fire, "Cure Wounds"), /Enhanced Bond/);
  assert.match(circleSpellNote(druid("Circle of the Shepherd", 6), "Conjure Animals"), /Mighty Summoner/);
  assert.match(circleSpellNote(druid("Circle of the Blighted", 10), "Conjure Animals"), /Foul Conjuration.*DC 16/);
  assert.equal(circleSpellNote(druid("Circle of the Land", 10), "Conjure Animals"), "");
});

test("features that show their numbers", () => {
  const land = druid("Circle of the Land", 14);
  assert.equal(feature(land, "Nature's Sanctuary").dcs[0].chip, "WIS DC 17");
  assert.ok(H.raceWards(land).immune.some((w) => w.type === "poison"));
  assert.ok(H.raceWards(land).conditionImmune.some((w) => w.type === "poisoned"));
  assert.ok(H.advantagesFor(land).some((a) => a.name === "Land's Stride" && a.when));
  const spores = druid("Circle of Spores", 6);
  assert.equal(feature(spores, "Halo of Spores").roll.die, 6);
  assert.equal(feature(spores, "Halo of Spores").dcs[0].chip, "CON DC 15");
  const late = druid("Circle of Spores", 14);
  assert.equal(feature(late, "Halo of Spores").roll.die, 10);
  assert.ok(H.raceWards(late).conditionImmune.some((w) => w.type === "blinded"));
});

test("Symbiotic Entity's die is necrotic, on melee hits only, and Spreading Spores needs it", () => {
  const c = druid("Circle of Spores", 10);
  assert.deepEqual(H.druidHitDice(c, true), []);
  H.startEffect(c, "symbiotic_entity");
  assert.equal(H.druidHitDice(c, true)[0].text, "+1d6 necrotic");
  assert.deepEqual(H.druidHitDice(c, false), []);
  assert.equal(H.startEffect(c, "spreading_spores"), true);
  H.endEffect(c, "symbiotic_entity");
  assert.equal(H.effectOn(c, "spreading_spores"), false);
  const sub = SUBCLASSES.Druid.find((s) => s.name === "Circle of Spores");
  assert.match(sub.features[2].find((x) => x.name === "Symbiotic Entity").text, /1d6 necrotic/);
});

test("Hearth of Moonlight and Shadow: +5 to Stealth and Perception while it's on", () => {
  const c = druid("Circle of Dreams", 6);
  const stealth = H.skillCheck(c, "Stealth").value;
  H.startEffect(c, "hearth_of_moonlight");
  assert.equal(H.skillCheck(c, "Stealth").value, stealth + 5);
  assert.equal(H.balmDiceLimit(c), 3);
  assert.equal(H.balmDiceLimit(druid("Circle of Dreams", 2)), 1);
});

test("Fungal Infestation's zombie is on the Companions list, at 1 hit point", () => {
  const def = COMPANIONS.find((x) => x.id === "fungal_zombie");
  assert.equal(def.stats({}).hp, 1);
  assert.equal(def.level, 6);
});

test("the Spells tab's note while transformed", () => {
  const c = druid("Circle of the Moon", 4);
  assert.equal(H.wildShapeSpellNote(c), "");
  H.startWildShape(c, "Wolf");
  assert.match(H.wildShapeSpellNote(c), /can't cast spells/);
  const old = druid("Circle of the Moon", 18);
  H.startWildShape(old, "Wolf");
  assert.match(H.wildShapeSpellNote(old), /Beast Spells/);
  assert.equal(H.hasPrimalStrike(old), true);
  assert.equal(H.hasPrimalStrike(druid("Circle of the Moon", 5)), false);
});

/* Circle of Dragons (The Griffon's Saddlebag Book 2, pp. 214 and 215),
   Phase 1 (2026-12-24): the circle's features, Draconic, the dragon lore
   note on the Skills card and the breath's DC. */
import { entryGrants, applyClassPicks } from "../js/core/class-picks.js";

test("Circle of Dragons: the book's features at 2, 6, 10 and 14", () => {
  const sub = SUBCLASSES.Druid.find((s) => s.name === "Circle of Dragons");
  const byLevel = Object.keys(sub.features).map((lv) => [Number(lv), sub.features[lv].map((f) => f.name)]);
  assert.deepEqual(byLevel, [[2, ["Draconic Lore", "Dragon Shape"]], [6, ["Improved Dragon Shape"]], [10, ["Draconic Magic"]], [14, ["Heart of a Dragon"]]]);
  const mine = (c) => H.classFeatureList(c.classes[0]).filter((f) => f.subclass).map((f) => f.name + "@" + f.level);
  assert.deepEqual(mine(druid("Circle of Dragons", 5)), ["Draconic Lore@2", "Dragon Shape@2"]);
  assert.deepEqual(mine(druid("Circle of Dragons", 14)), ["Draconic Lore@2", "Dragon Shape@2", "Improved Dragon Shape@6", "Draconic Magic@10", "Heart of a Dragon@14"]);
  // A 2024 druid picks a circle at 3, and gets what the book gives at 2 then.
  const late = druid("Circle of Dragons", 3);
  late.classes[0].edition = "2024";
  assert.deepEqual(mine(late), ["Draconic Lore@3", "Dragon Shape@3"]);
  // The book's numbers, in its own words on the Features card.
  const shape = sub.features[2][1].text;
  ["13 + your DEX modifier (maximum 2)", "temporary hit points equal to your hit point maximum", "half your druid level", "1d12", "15-foot cone", "2d6", "3d6 in a 20-foot cone", "4d6 in a 25-foot cone", "5d6 in a 30-foot cone", "1 minute"]
    .forEach((s) => assert.ok(shape.includes(s), "Dragon Shape says " + s));
  assert.match(sub.features[6][0].text, /14 \+ your DEX.*darkvision out to 60 feet.*30 feet instead.*2d6.*one attack with your bite and one with your claws.*magical/);
  assert.match(sub.features[10][0].text, /3rd level or lower.*material components.*15 \+ your DEX.*resistance.*flying speed of 30 feet/);
  assert.match(sub.features[14][0].text, /long rest.*16 \+ your DEX.*40 feet.*three attacks.*Large.*10 feet/);
});

test("Draconic Lore: Draconic, and History about dragons with the proficiency bonus, doubled if proficient", () => {
  const c = druid("Circle of Dragons", 2);
  const grant = entryGrants(c.classes[0]).find((g) => g.feature === "Draconic Lore");
  assert.deepEqual(grant.def, { languages: ["Draconic"] });
  applyClassPicks(c, c.classes[0], grant, []);
  assert.ok(c.languages.includes("Draconic"));
  // INT 10 (+0), proficiency +2 at level 2: +2, or +4 when proficient in History.
  c.skillProfs.History = { prof: false, expertise: false };
  const note = H.skillNotes(c);
  assert.equal(note.length, 1);
  assert.deepEqual([note[0].name, note[0].skills, note[0].text], ["Draconic Lore", ["History"], "History is +2 on checks about dragons and their history or lore."]);
  // The Skills card's button rolls that total, as an Intelligence check.
  assert.deepEqual(note[0].rolls.map((r) => [r.skill, r.value, r.ability, r.roll.mode, r.breakdown]),
    [["History", 2, "int", "none", "INT (+0) + proficiency (+2)"]]);
  assert.equal(H.skillCheck(c, "History").value, 0, "only those checks: the skill itself is unchanged");
  c.skillProfs.History = { prof: true, expertise: false };
  assert.match(H.skillNotes(c)[0].text, /History is \+4 /);
  assert.equal(H.skillNotes(c)[0].rolls[0].breakdown, "INT (+0) + proficiency doubled by Draconic Lore (+4)");
  assert.equal(H.skillCheck(c, "History").value, 2);
  // Expertise already doubles it: the same total.
  c.skillProfs.History = { prof: true, expertise: true };
  assert.match(H.skillNotes(c)[0].text, /History is \+4 /);
  // Proficiency +5 at 14: +10 when proficient.
  const old = druid("Circle of Dragons", 14, { skillProfs: { History: { prof: true, expertise: false } } });
  assert.match(H.skillNotes(old)[0].text, /History is \+10 /);
  assert.deepEqual(H.skillNotes(druid("Circle of the Moon", 14)), []);
});

test("Dragon Shape: the breath's DEX save uses the spell save DC", () => {
  // 8 + proficiency 2 + WIS 4 at level 2, then 8 + 5 + 4 at 14.
  assert.equal(feature(druid("Circle of Dragons", 2), "Dragon Shape").dcs[0].chip, "DEX DC 14");
  assert.equal(feature(druid("Circle of Dragons", 14), "Dragon Shape").dcs[0].chip, "DEX DC 17");
  assert.equal(H.druidDc(druid("Circle of Dragons", 14)), 17);
});

/* Circle of Dragons, Phase 2 (2026-12-24): Dragon Shape as an Active
   effect. Its type of dragon, a use of Wild Shape, temporary hit points
   equal to the hit point maximum, the shape's AC in place of armor, its
   speeds, darkvision, resistance and the Spells tab's note, and what ends it. */
import { shortRest, longRest, shortRestNote } from "../js/core/rest.js";
const dragon = (lv, extra) => druid("Circle of Dragons", lv, extra);
const take = (c, type = "Red") => H.startDragonShape(c, type, H.maxHp);

test("Dragon Shape: a use of Wild Shape, the type of dragon, and temporary HP equal to your HP maximum", () => {
  const c = dragon(2);
  const fx = H.characterEffects(c).find((e) => e.def.id === "dragon_shape");
  assert.ok(fx && !fx.on && !fx.why, "a druid 2 of the circle can take it");
  assert.equal(fx.def.choose.options.length, 10);
  assert.equal(H.startDragonShape(c, "Purple", H.maxHp), false, "only the book's ten dragons");
  assert.equal(take(c, "Silver"), true);
  assert.equal(c.effects.dragon_shape, "Silver");
  assert.equal(H.resourceLeft(c, "Druid:wild_shape"), 1, "one of the two uses spent");
  assert.equal(c.hp.temp, 16, "temporary HP equal to the HP maximum (16)");
  assert.deepEqual(H.dragonShapeStats(c).damage, "cold");
  assert.equal(take(c, "Red"), false, "already in the shape");
  // Higher temporary HP you already have are kept: they don't stack.
  const tough = dragon(2, { hp: { max: 16, current: 16, temp: 20 } });
  take(tough);
  assert.equal(tough.hp.temp, 20);
  // No uses left: it can't start.
  const spent = dragon(2, { resourcesUsed: { "Druid:wild_shape": 2 } });
  assert.equal(take(spent), false);
  assert.equal(spent.hp.temp, 0);
  // Other circles don't have it.
  assert.ok(!H.characterEffects(druid("Circle of the Moon", 14)).some((e) => e.def.id === "dragon_shape"));
  // A 2024 druid of the circle takes it from level 3.
  const late = dragon(3);
  late.classes[0].edition = "2024";
  assert.ok(H.characterEffects(late).some((e) => e.def.id === "dragon_shape" && !e.why));
});

test("Dragon Shape: its AC replaces armor, 13 to 16 + DEX (at most +2)", () => {
  const plate = { id: "p", name: "Hide", type: "armor", category: "medium", baseAC: 12, equipped: true };
  const shield = { id: "s", name: "Shield", type: "armor", category: "shield", baseAC: 2, equipped: true };
  const c = dragon(2, { inventory: [plate, shield], acMisc: 1 });
  assert.equal(H.computeArmorClass(c).value, 17, "hide 12 + DEX 2 + shield 2 + misc 1 before");
  take(c);
  assert.deepEqual([H.computeArmorClass(c).value, H.computeArmorClass(c).short], [15, "Dragon Shape 13 + DEX"]);
  // DEX 18 (+4) still adds only +2.
  const quick = dragon(6, { abilities: Object.assign({}, ABIL, { dex: 18 }) });
  take(quick);
  assert.equal(H.computeArmorClass(quick).value, 16);
  assert.match(H.computeArmorClass(quick).breakdown, /14 \+ DEX \(\+2, at most \+2\)/);
  assert.deepEqual([10, 14].map((lv) => { const d = dragon(lv); take(d); return H.computeArmorClass(d).value; }), [17, 18]);
  H.endDragonShape(c);
  assert.equal(H.computeArmorClass(c).value, 17, "back to the armor");
});

test("Dragon Shape: speed 30 and climb 30, flying 30 ft from 10 and 40 ft from 14", () => {
  const elf = dragon(2, { race: "Wood Elf", speed: 35 });
  assert.equal(H.computeSpeed(elf).value, 35);
  take(elf);
  assert.equal(H.computeSpeed(elf).value, 30, "the shape's walking speed, not the elf's 35");
  assert.deepEqual(H.computeSpeed(elf).others.map((o) => o.type + " " + o.value), ["climb 30"]);
  // A bonus to your speed still counts (Mobile: +10).
  const mobile = dragon(2, { feats: [{ name: "Mobile" }] });
  take(mobile);
  assert.equal(H.computeSpeed(mobile).value, 40);
  const ten = dragon(10), fourteen = dragon(14);
  take(ten); take(fourteen);
  assert.deepEqual(H.computeSpeed(ten).others.map((o) => o.type + " " + o.value + " " + o.source), ["fly 30 Draconic Magic", "climb 30 Dragon Shape"]);
  assert.deepEqual(H.computeSpeed(fourteen).others.map((o) => o.type + " " + o.value), ["fly 40", "climb 30"]);
  H.endDragonShape(fourteen);
  assert.deepEqual(H.computeSpeed(fourteen).others, []);
});

test("Dragon Shape: darkvision from 6, resistance from 10, and the Spells tab's note", () => {
  // A human: none, then 60 ft at 6 (not at 2). An elf: 60, then 90.
  const human = (lv) => dragon(lv, { race: "Human" });
  const two = human(2), six = human(6), elf = dragon(6, { race: "Wood Elf" });
  [two, six, elf].forEach((c) => take(c));
  assert.deepEqual([two, six, elf].map((c) => H.computeDarkvision(c).range), [0, 60, 90]);
  assert.ok(H.computeDarkvision(elf).sources.includes("Improved Dragon Shape"));
  // Resistance to the dragon's damage type at 10, only in the shape.
  const ten = dragon(10);
  assert.deepEqual(H.druidResistances(ten), []);
  take(ten, "Green");
  assert.deepEqual(H.druidResistances(ten), [{ type: "poison", source: "Draconic Magic" }]);
  assert.deepEqual(H.druidResistances(six), [], "not at 6");
  // No spells in the form, then druid spells of 3rd level or lower from 10.
  assert.equal(H.wildShapeSpellNote(two), "You can't cast spells in your dragon shape.");
  assert.match(H.wildShapeSpellNote(ten), /^Draconic Magic: .*3rd level or lower.*no material components/);
  H.endDragonShape(ten);
  assert.equal(H.wildShapeSpellNote(ten), "");
});

test("Dragon Shape: turning back loses the temporary HP, and a short rest doesn't end it", () => {
  const c = dragon(6);
  take(c);
  H.takeDamage(c, 10);
  assert.deepEqual([c.hp.temp, c.hp.current], [38, 48], "the temporary HP take it first");
  shortRest(c);
  assert.equal(H.dragonShapeType(c), "Red", "a short rest doesn't end it");
  assert.equal(c.hp.temp, 38);
  H.endDragonShape(c);
  assert.deepEqual([c.effects.dragon_shape, c.hp.temp, c.hp.current], [undefined, 0, 48]);
  // A long rest ends it.
  take(c);
  longRest(c);
  assert.equal(H.dragonShapeType(c), "");
  // Falling unconscious ends it.
  take(c);
  H.addCondition(c, "unconscious");
  assert.deepEqual([H.dragonShapeType(c), c.hp.temp], ["", 0]);
  // Dropping to 0 hit points ends it.
  const down = dragon(2);
  take(down);
  H.takeDamage(down, 40);
  assert.equal(H.dragonShapeType(down), "");
});

test("Dragon Shape and a beast form end each other", () => {
  // From a wolf to a dragon: the wolf's hit points go, yours come back.
  const c = dragon(4);
  c.hp.current = 20;
  H.startWildShape(c, "Wolf");
  assert.equal(c.hp.current, 11);
  take(c);
  assert.deepEqual([c.wildShape, c.hp.current, c.hp.temp, H.resourceLeft(c, "Druid:wild_shape")], [undefined, 20, 32, 0]);
  // From a dragon to a beast (a 2024 druid): the dragon's temporary HP go
  // first, then the beast form's own (the druid level).
  const late = dragon(4);
  late.classes[0].edition = "2024";
  take(late);
  assert.equal(late.hp.temp, 32);
  assert.ok(H.learnForm(late, "Wolf") && H.startWildShape(late, "Wolf"), "a known form (2024)");
  assert.deepEqual([H.dragonShapeType(late), late.hp.temp], ["", 4]);
});

test("Heart of a Dragon: a Large dragon from 14, chosen as the shape is taken", () => {
  assert.equal(H.setDragonSize(dragon(10), "Large"), false, "not before 14");
  // (Phase 4: the book has you choose when you take the shape, so the size
  // is picked before it and can't change in it. It's kept for next time.)
  const old = dragon(14);
  take(old);
  assert.equal(H.dragonShapeStats(old).size, "Medium");
  assert.equal(H.setDragonSize(old, "Large"), false, "not while in the shape");
  H.endDragonShape(old);
  assert.equal(H.setDragonSize(old, "Large"), true);
  take(old);
  assert.equal(H.dragonShapeStats(old).size, "Large");
  H.endDragonShape(old);
  old.resourcesUsed = {};
  take(old);
  assert.equal(H.dragonShapeStats(old).size, "Large", "the choice is kept for next time");
  H.endDragonShape(old);
  H.setDragonSize(old, "Medium");
  assert.equal(old.dragonSize, undefined);
  assert.equal(H.dragonShapeHours(old), 7);
  assert.deepEqual([2, 3, 5].map((lv) => H.dragonShapeHours(dragon(lv))), [1, 1, 2]);
});

/* Circle of Dragons, Phase 3 (2026-12-24): the shape's bite and claws as
   cards with the weapons, the Attack action's count, and the breath weapon
   (once a minute in the shape, and from 14 once per long rest outside it). */
test("Dragon Shape: the bite (2) and claws (6) are unarmed strikes with STR or WIS", () => {
  const two = dragon(2);
  assert.deepEqual(H.dragonShapeWeapons(two), [], "none outside the shape");
  take(two);
  const show = (c) => H.dragonShapeWeapons(c).map((w) => [w.name, w.attack, (w.count || 1) + "d" + w.die + "+" + w.bonus, w.type, w.ability, w.parts.join(" / ")]);
  assert.deepEqual(show(two), [["Bite", 6, "1d12+4", "Piercing", "WIS", "Dragon Shape"]]);
  const six = dragon(6);
  take(six);
  assert.deepEqual(show(six), [["Bite", 7, "1d12+4", "Piercing", "WIS", "Dragon Shape / magical"],
    ["Claws", 7, "2d6+4", "Slashing", "WIS", "Improved Dragon Shape / magical"]]);
  // A stronger druid uses Strength.
  const strong = dragon(6, { abilities: Object.assign({}, ABIL, { str: 20 }) });
  take(strong);
  assert.deepEqual(show(strong).map((w) => w[1] + " " + w[2] + " " + w[4]), ["8 1d12+5 STR", "8 2d6+5 STR"]);
  // Heart of a Dragon: a Large dragon's bite reaches 10 feet.
  const old = dragon(14);
  H.setDragonSize(old, "Large");
  take(old);
  assert.match(show(old)[0][5], /reach 10 ft/);
  assert.ok(!/reach/.test(show(old)[1][5]), "not the claws");
  // Poisoned: disadvantage on the attack rolls.
  H.addCondition(six, "poisoned");
  assert.equal(H.dragonShapeWeapons(six)[0].roll.mode, "dis");
});

test("Dragon Shape: the Attack action makes 1, 2 (6) and 3 (14) attacks", () => {
  const counts = [2, 5, 6, 13, 14].map((lv) => { const c = dragon(lv); const before = H.attacksPerAction(c); take(c); return [before, H.attacksPerAction(c)]; });
  assert.deepEqual(counts, [[1, 1], [1, 1], [1, 2], [1, 2], [1, 3]]);
  const c = dragon(14);
  take(c);
  assert.equal(H.dragonShapeAttackText(c), "When you take the Attack action in your dragon shape, you make three attacks: one with your bite and two with your claws.");
  H.endDragonShape(c);
  assert.equal(H.dragonShapeAttackText(c), "");
});

test("Dragon Shape: the breath weapon, its cone and dice by level, once a minute", () => {
  assert.equal(H.dragonBreath(dragon(10)), null, "none outside the shape before 14");
  const show = (lv) => { const c = dragon(lv); take(c, "Blue"); const b = H.dragonBreath(c); return [b.dice + "d" + b.die, b.cone, b.damage, b.dc, b.key]; };
  assert.deepEqual([2, 6, 10, 14].map(show), [
    ["2d6", 15, "lightning", 14, "Druid:dragon_breath"], ["3d6", 20, "lightning", 15, "Druid:dragon_breath"],
    ["4d6", 25, "lightning", 16, "Druid:dragon_breath"], ["5d6", 30, "lightning", 17, "Druid:dragon_breath"]]);
  // Its use is on the Inventory tab's card, not on Vitals, and any rest
  // gives it back (a minute is shorter than a short rest).
  const c = dragon(2);
  take(c);
  const row = H.characterResources(c).find((r) => r.key === "Druid:dragon_breath");
  assert.deepEqual([row.max, row.reset, row.place], [1, "short", "wildshape"]);
  c.resourcesUsed["Druid:dragon_breath"] = 1;
  shortRest(c);
  assert.equal(H.resourceLeft(c, "Druid:dragon_breath"), 1);
  assert.deepEqual(H.dragonBreath(dragon(2)), null);
});

test("Heart of a Dragon: the breath outside the shape once per long rest, as the last dragon or one picked", () => {
  const c = dragon(14);
  let b = H.dragonBreath(c);
  assert.deepEqual([b.inShape, b.key, b.dragon, b.damage, b.dice, b.cone], [false, "Druid:heart_of_a_dragon", "", "", 5, 30], "no dragon yet");
  take(c, "White");
  H.endDragonShape(c);
  b = H.dragonBreath(c);
  assert.deepEqual([b.dragon, b.damage], ["White", "cold"], "the last shape's dragon");
  assert.equal(H.setDragonBreath(c, "Purple"), false);
  assert.equal(H.setDragonBreath(c, "Copper"), true);
  assert.equal(H.dragonBreath(c).damage, "acid");
  assert.equal(H.setDragonBreath(dragon(10), "Copper"), false, "not before 14");
  const row = H.characterResources(c).find((r) => r.key === "Druid:heart_of_a_dragon");
  assert.deepEqual([row.max, row.reset, row.place], [1, "long", "wildshape"]);
  c.resourcesUsed["Druid:heart_of_a_dragon"] = 1;
  shortRest(c);
  assert.equal(H.resourceLeft(c, "Druid:heart_of_a_dragon"), 0, "a short rest doesn't give it back");
  longRest(c);
  assert.equal(H.resourceLeft(c, "Druid:heart_of_a_dragon"), 1);
  // Neither use is on the Vitals tab's resources card.
  assert.ok(H.characterResources(c).filter((r) => /dragon/.test(r.key)).every((r) => r.place === "wildshape"));
});

/* Circle of Dragons, Phase 4 (2026-12-24): the rulings the book leaves
   open, as the user chose them, the printed sheet and the level-up popup. */
import { printSheetData } from "../js/core/print-sheet.js";
test("Dragon Shape: a short rest ends a 1-hour shape (druid 2 and 3), not a longer one", () => {
  const ended = (lv, edition) => {
    const c = dragon(lv);
    if(edition) c.classes[0].edition = edition;
    take(c);
    const r = shortRest(c);
    return [H.dragonShapeType(c), c.hp.temp, r.ended.includes("Dragon Shape")];
  };
  assert.deepEqual(ended(2), ["", 0, true], "1 hour: it runs out, and its temporary HP go");
  assert.deepEqual(ended(3, "2024"), ["", 0, true], "a 2024 druid 3 too");
  assert.deepEqual(ended(4), ["Red", 32, false], "2 hours: kept");
  // A short rest gives the Wild Shape use back first.
  const c = dragon(2);
  take(c);
  shortRest(c);
  assert.equal(H.resourceLeft(c, "Druid:wild_shape"), 2);
});

test("Dragon Shape: Beast Spells (druid 18) doesn't lift Draconic Magic's 3rd-level limit", () => {
  const c = dragon(18);
  take(c);
  assert.match(H.wildShapeSpellNote(c), /^Draconic Magic: .*3rd level or lower/);
});

test("Dragon Shape on the printed sheet: bite and claws rows, the breath once a minute", () => {
  const six = printSheetData(dragon(6));
  assert.deepEqual(six.attacks.filter((a) => /^Dragon /.test(a.name)),
    [{ name: "Dragon Bite", bonus: "+7", damage: "1d12 + 4 piercing" }, { name: "Dragon Claws", bonus: "+7", damage: "2d6 + 4 slashing" }]);
  assert.deepEqual(six.uses.filter((u) => /Breath|Heart/.test(u.name)).map((u) => u.name + " " + u.max + " per " + u.reset), ["Breath Weapon 1 per minute"]);
  const two = printSheetData(dragon(2));
  assert.deepEqual(two.attacks.filter((a) => /^Dragon /.test(a.name)).map((a) => a.name), ["Dragon Bite"]);
  // Heart of a Dragon's use sits on its feature's line (same name).
  const old = printSheetData(dragon(14));
  assert.deepEqual(old.uses.filter((u) => /Breath|Heart/.test(u.name)).map((u) => u.name + " " + u.max + " per " + u.reset), ["Breath Weapon 1 per minute", "Heart of a Dragon 1 per long rest"]);
  assert.ok(old.features.some((f) => f.name === "Heart of a Dragon"));
  assert.ok(!printSheetData(druid("Circle of the Moon", 6)).attacks.some((a) => /^Dragon /.test(a.name)));
});

test("Dragon Shape: the breath's size by level, for the level-up popup", () => {
  assert.deepEqual([1, 2, 5, 6, 10, 14, 20].map((lv) => { const s = H.dragonBreathStep(lv === 1 ? druid("", 1) : dragon(lv)); return s && s.dice + "d6 " + s.cone; }),
    [null, "2d6 15", "2d6 15", "3d6 20", "4d6 25", "5d6 30", "5d6 30"]);
});

/* The beast form's short rest (2026-12-24): Wild Shape lasts half the
   druid level in hours, so a form taken at druid 2 or 3 (1 hour) runs out
   during a short rest, like a dragon shape of 1 hour. Polymorph (a spell,
   not Wild Shape) is left alone. */
test("Wild Shape: a short rest ends a 1-hour beast form (druid 2 and 3), not a longer one", () => {
  // 2014: back to your own hit points.
  const c = druid("Circle of the Moon", 2);
  c.hp.current = 12;
  assert.ok(H.startWildShape(c, "Wolf"));
  c.hp.current = 4; // the wolf was hurt
  const r = shortRest(c);
  assert.ok(r.ended.includes("Wild Shape"));
  assert.equal(c.wildShape, undefined);
  assert.equal(c.hp.current, 12, "your own hit points, as you left them");
  assert.match(H.wildShapeSpellNote(c), /^$/, "no form, no note");
  // 2024 druid 3: your own hit points all along, the form just ends.
  const n = druid("", 3);
  n.classes[0].edition = "2024";
  n.hp.current = 20;
  assert.ok(H.learnForm(n, "Wolf") && H.startWildShape(n, "Wolf"));
  const r24 = shortRest(n);
  assert.ok(r24.ended.includes("Wild Shape"));
  assert.equal(n.wildShape, undefined);
  assert.equal(n.hp.current, 20);
  // Druid 4: 2 hours, kept.
  const four = druid("Circle of the Moon", 4);
  assert.ok(H.startWildShape(four, "Wolf"));
  assert.ok(!shortRest(four).ended.includes("Wild Shape"));
  assert.equal(four.wildShape.form, "Wolf");
  // Polymorph's form isn't Wild Shape: the spell's own concentration decides.
  const poly = druid("Circle of the Moon", 2);
  poly.wildShape = { form: "Wolf", max: 11, normal: 16, polymorph: true };
  assert.ok(!shortRest(poly).ended.includes("Wild Shape"));
  assert.ok(poly.wildShape);
  // The log line names it.
  assert.match(shortRestNote(r), /Ended: Wild Shape\./);
});

/* Draconic Magic (Circle of Dragons 10, 2026-12-24): in the dragon shape
   you can cast druid spells that use a druid slot of 3rd level or lower
   and need no material components. Cantrips count as below 3rd (a reading:
   the book only names slots). Spells that don't come from the druid (a
   race's, a feat's, another class's) use no druid slot. */
test("Dragon Shape: which spells Draconic Magic lets you cast", () => {
  const c = dragon(10);
  const why = (sp) => H.dragonShapeCastProblem(c, sp);
  assert.equal(why({ name: "Cure Wounds", level: 1, components: "V, S" }), "", "not in the shape yet");
  take(c);
  assert.equal(why({ name: "Cure Wounds", level: 1, components: "V, S" }), "");
  assert.equal(why({ name: "Call Lightning", level: 3, components: "V, S" }), "");
  assert.equal(why({ name: "Produce Flame", level: 0, components: "V, S" }), "", "a cantrip with no material");
  assert.match(why({ name: "Goodberry", level: 1, components: "V, S, M" }), /material/);
  assert.match(why({ name: "Shillelagh", level: 0, components: "V, S, M" }), /material/);
  assert.match(why({ name: "Mass Cure Wounds", level: 5, components: "V, S" }), /3rd level or lower/);
  // A saved spell without its components reads the catalog's.
  assert.match(why({ name: "Ice Storm", level: 4 }), /3rd level or lower/);
  assert.match(why({ name: "Goodberry", level: 1 }), /material/);
  // Not a druid spell.
  assert.match(why({ name: "Shield", level: 1, components: "V, S", learnedBy: "Wizard" }), /druid spell/);
  assert.match(why({ name: "Misty Step", level: 2, components: "V", className: "" }), /druid spell/, "a feat's or race's spell");
  assert.equal(why({ name: "Misty Step", level: 2, components: "V", className: "Druid" }), "", "a druid feature's spell");
  // Below 10 the shape casts nothing (the note says so): no card is greyed.
  const six = dragon(6);
  take(six);
  assert.equal(H.dragonShapeCastProblem(six, { name: "Cure Wounds", level: 1, components: "V, S" }), "");
  // A beast form doesn't grey cards either.
  const moon = druid("Circle of the Moon", 4);
  H.startWildShape(moon, "Wolf");
  assert.equal(H.dragonShapeCastProblem(moon, { name: "Goodberry", level: 1 }), "");
});

/* The Wild Shape tab, Phase 1 (2026-12-24): a druid with Wild Shape uses
   gets the tab (between Spells and Companions), with the form card and
   the Forms card; Vitals keeps the uses and a short line. */
import { visibleTabs } from "../js/render/sheet.js";
import { renderWildShapePanel } from "../js/render/panels/wild-shape.js";
import { renderVitalsPanel } from "../js/render/panels/vitals.js";
import { withFakeDom } from "./fake-dom.mjs";
test("the Wild Shape tab: who gets it, and where it sits", () => {
  const tabs = (c) => visibleTabs(c).map((t) => t[0]);
  assert.equal(H.hasWildShape(druid("", 1)), false, "a druid 1 has no Wild Shape yet");
  assert.equal(H.hasWildShape(druid("Circle of the Moon", 2)), true);
  const d24 = druid("", 2);
  d24.classes[0].edition = "2024";
  assert.equal(H.hasWildShape(d24), true, "a 2024 druid 2 too");
  assert.equal(H.hasWildShape(druid("Circle of Dragons", 2)), true);
  const fighter = newCharacter("F");
  fighter.classes = [{ name: "Fighter", subclass: "", level: 5 }];
  assert.equal(H.hasWildShape(ensureShape(fighter)), false);
  const t = tabs(druid("Circle of the Moon", 2));
  assert.equal(t[t.indexOf("spells") + 1], "wildshape", "right after Spells");
  assert.ok(!tabs(druid("", 1)).includes("wildshape"));
});

test("the Wild Shape tab draws in every state (its wording is checked in the app)", (t) => {
  withFakeDom(t, () => {
    const c = druid("Circle of the Moon", 4);
    assert.ok(renderWildShapePanel(c), "in your own shape");
    H.startWildShape(c, "Wolf");
    assert.ok(renderWildShapePanel(c), "in a form");
    assert.ok(renderVitalsPanel(c), "Vitals with the short line");
    c.resourcesUsed = { "Druid:wild_shape": 2 };
    assert.ok(renderWildShapePanel(c), "no uses left");
    const n = druid("", 2);
    n.classes[0].edition = "2024";
    assert.ok(renderWildShapePanel(n), "a 2024 druid's Known forms");
    // Polymorph (a transmuter's Shapechanger) keeps its card on Vitals.
    c.wildShape = { form: "Wolf", max: 11, normal: 30, polymorph: true };
    assert.ok(renderWildShapePanel(c) && renderVitalsPanel(c));
    // Phase 2's form card with what's unusual: an elemental's condition
    // immunities, a cat's flat 1 damage, Combat Wild Shape with slots,
    // Improved Circle Forms and Lunar Form (2024 Moon 6 and 14).
    const m10 = druid("Circle of the Moon", 10);
    assert.ok(H.startWildShape(m10, "Air Elemental") && renderWildShapePanel(m10), "an elemental");
    const m2 = druid("Circle of the Moon", 2);
    assert.ok(H.startWildShape(m2, "Cat") && renderWildShapePanel(m2), "a cat, with Combat Wild Shape");
    for(const lv of [6, 14]){
      const m24 = druid("Circle of the Moon (2024)", lv);
      m24.classes[0].edition = "2024";
      H.learnForm(m24, "Wolf");
      assert.ok(H.startWildShape(m24, "Wolf") && renderWildShapePanel(m24), "a 2024 Moon druid " + lv);
    }
  });
});

/* The Forms card's gallery (Phase 3, 2026-12-24): every form the druid can
   take now by challenge rating, the elementals on their own; a 2024 druid's
   known forms first, then the ones still to learn. */
import { galleryGroups } from "../js/render/panels/wild-shape.js";
test("the forms gallery: by challenge rating, known forms first", (t) => {
  const names = (list) => list.map((f) => f.name);
  const land = druid("Circle of the Land", 2);
  let g = galleryGroups(land);
  assert.equal(g.known, null, "a 2014 druid has no known forms");
  assert.deepEqual(g.take.map((x) => x.title), ["CR 0", "CR 1/8", "CR 1/4"]);
  assert.deepEqual(g.take.flatMap((x) => names(x.forms)), names(H.wildShapeOptions(land)), "every form it can take, once each");
  const moon = druid("Circle of the Moon", 10);
  g = galleryGroups(moon);
  assert.deepEqual(g.take.at(-1), { title: "Elementals · 2 uses each", forms: WILD_SHAPE_ELEMENTALS.map(wildShapeForm) }, "the elementals last, on their own");
  assert.ok(g.take.slice(0, -1).every((x) => /^CR /.test(x.title) && x.forms.every((f) => !WILD_SHAPE_ELEMENTALS.includes(f.name))));

  const d = druid("", 4);
  d.classes[0].edition = "2024";
  g = galleryGroups(d);
  assert.deepEqual(g.known, [], "none known yet");
  const learnable = g.learn.flatMap((x) => names(x.forms));
  assert.deepEqual(learnable.slice().sort(), names(H.wildShapeEligible(d)).sort(), "everything it may learn");
  ["Wolf", "Rat"].forEach((n) => H.learnForm(d, n));
  g = galleryGroups(d);
  assert.deepEqual(names(g.known).sort(), ["Rat", "Wolf"], "the known ones first");
  const rest = g.learn.flatMap((x) => names(x.forms));
  assert.ok(!rest.includes("Wolf") && !rest.includes("Rat") && rest.length === learnable.length - 2, "and not again under the ones to learn");
  withFakeDom(t, () => {
    assert.ok(renderWildShapePanel(d), "two of six known");
    ["Cat", "Spider", "Riding Horse", "Mastiff"].forEach((n) => H.learnForm(d, n));
    assert.equal(H.knownForms(d).length, 6);
    assert.ok(renderWildShapePanel(d), "all six: the others fold away");
  });
});

/* Dragon Shape on the Wild Shape tab (Phase 4, 2026-12-24): the ten dragons
   as cards in the gallery, the dragon's card in the shape (its breath
   spent and given back there), Heart of a Dragon's card from 14, and
   nothing of it left on Active effects or Vitals' resources. */
import { renderEffectsCard } from "../js/render/panels/effects.js";
test("Dragon Shape lives on the Wild Shape tab", (t) => {
  const dragons = (c) => galleryGroups(c).dragons.map((d) => d.name);
  assert.deepEqual(dragons(druid("Circle of Dragons", 2)), ["Black dragon", "Blue dragon", "Brass dragon", "Bronze dragon", "Copper dragon", "Gold dragon", "Green dragon", "Red dragon", "Silver dragon", "White dragon"]);
  assert.deepEqual(dragons(druid("Circle of the Land", 2)), [], "only for the circle");
  withFakeDom(t, (byId, made) => {
    const c = druid("Circle of Dragons", 2);
    assert.equal(renderEffectsCard(c), null, "no Dragon Shape row on Active effects");
    assert.ok(renderWildShapePanel(c), "the gallery with the dragons");
    assert.ok(take(c, "Red") && renderWildShapePanel(c) && renderVitalsPanel(c), "in the shape: the dragon's card, Vitals' short line");
    assert.equal(renderEffectsCard(c), null, "still nothing on Active effects");
    const breath = () => made.findLast((e) => e.title === "Roll the damage and use the breath");
    // (The dice's spin is a real setInterval: a stand-in, so the test can end.)
    const spin = globalThis.setInterval;
    globalThis.setInterval = () => 0;
    try { breath().click(); } finally { globalThis.setInterval = spin; }
    assert.equal(H.resourceLeft(c, "Druid:dragon_breath"), 0, "the card's Damage spends the breath");
    renderWildShapePanel(c);
    made.findLast((e) => e.title === "A minute has gone by: you can breathe again").click();
    assert.equal(H.resourceLeft(c, "Druid:dragon_breath"), 1, "A minute passed gives it back");
    const old = druid("Circle of Dragons", 14);
    assert.ok(renderWildShapePanel(old), "14, outside the shape: Heart of a Dragon's card");
    H.setDragonSize(old, "Large");
    assert.ok(take(old, "Gold") && renderWildShapePanel(old), "a Large gold dragon");
    H.endDragonShape(old);
    H.startWildShape(old, "Brown Bear");
    assert.ok(renderWildShapePanel(old), "14 in a beast form: Heart of a Dragon still breathes");
  });
});

/* The form card's HP arrows (Phase 2, 2026-12-24) take damage and heal
   through the same steps as the Vitals HP box (render/panels/hp-change.js):
   the form takes it, at 0 you turn back, a 2024 form's temporary hit
   points go first. */
test("the form card's hit points work as on Vitals", (t) => {
  withFakeDom(t, (byId, made) => {
    const button = (title) => made.findLast((e) => e.title === title);
    const tap = (c, title) => { renderWildShapePanel(c); button(title).click(); };
    const c = druid("Circle of the Moon", 2);
    c.hp.current = 14;
    H.startWildShape(c, "Wolf");
    tap(c, "Take 1 damage");
    assert.equal(c.hp.current, 10, "the wolf takes it");
    tap(c, "Heal 1 HP");
    assert.equal(c.hp.current, 11);
    c.hp.current = 4;
    tap(c, "Restore to full HP");
    assert.equal(c.hp.current, 11, "Full: the wolf's 11");
    c.hp.current = 1;
    tap(c, "Take 1 damage");
    assert.equal(c.wildShape, undefined, "at 0 the druid turns back");
    assert.equal(c.hp.current, 14, "with their own hit points, nothing carried over");

    const d = druid("Circle of the Moon (2024)", 3);
    d.classes[0].edition = "2024";
    H.learnForm(d, "Wolf");
    H.startWildShape(d, "Wolf");
    assert.equal(d.hp.temp, 9, "three times the druid level");
    tap(d, "Take 1 damage");
    assert.deepEqual([d.hp.current, d.hp.temp], [24, 8], "the temporary hit points first");
  });
});

/* Only the forms a druid can really take (2026-12-24). The Beast Shapes
   tables written out again from the books (PHB 2014 p. 66 and Circle Forms
   p. 69; PHB 2024 p. 80 and the Moon's Circle Forms p. 86), and every
   druid from level 2 to 20 must be offered exactly those: no form above
   the CR, no flyer before 8, no swimmer before 4 (2014), elementals only
   for a 2014 Moon druid from 10. A 2024 druid takes only a known form. */
const crNum = (cr) => String(cr).includes("/") ? Number(String(cr).split("/")[0]) / Number(String(cr).split("/")[1]) : Number(cr);
function bookAllows(f, lv, moon, is2024){
  const elemental = WILD_SHAPE_ELEMENTALS.includes(f.name);
  if(elemental) return !is2024 && moon && lv >= 10;
  let cr = lv >= 8 ? 1 : lv >= 4 ? 1/2 : 1/4;
  if(moon) cr = is2024 ? Math.max(cr, Math.floor(lv / 3)) : lv >= 6 ? Math.floor(lv / 3) : Math.max(cr, 1);
  if(crNum(f.cr) > cr) return false;
  if(f.speed.fly && lv < 8) return false;
  if(f.speed.swim && !is2024 && lv < 4) return false;
  return true;
}
test("Wild Shape offers only the forms the books allow, at every level", () => {
  const kinds = [["Circle of the Land", "", false], ["Circle of the Moon", "", true], ["Circle of Dragons", "", false],
    ["Circle of the Land (2024)", "2024", false], ["Circle of the Moon (2024)", "2024", true]];
  for(const [sub, ed, moonCircle] of kinds){
    for(let lv = 2; lv <= 20; lv++){
      const c = druid(lv >= (ed ? 3 : 2) ? sub : "", lv);
      if(ed) c.classes[0].edition = ed;
      const moon = moonCircle && lv >= (ed ? 3 : 2);
      const allowed = WILD_SHAPE_FORMS.filter((f) => bookAllows(f, lv, moon, !!ed)).map((f) => f.name).sort();
      const where = (sub || "druid") + " " + lv;
      if(!ed){
        assert.deepEqual(H.wildShapeOptions(c).map((f) => f.name).sort(), allowed, where + ": exactly the book's forms");
        continue;
      }
      // 2024: none until known forms are chosen, then only those.
      assert.deepEqual(H.wildShapeOptions(c), [], where + ": no known forms, nothing offered");
      assert.deepEqual(H.wildShapeEligible(c).map((f) => f.name).sort(), allowed.filter((n) => !WILD_SHAPE_ELEMENTALS.includes(n)), where + ": the forms it may learn");
      const pick = allowed.slice(0, H.knownFormsMax(c));
      pick.forEach((n) => assert.ok(H.learnForm(c, n), where + ": learns " + n));
      assert.deepEqual(H.wildShapeOptions(c).map((f) => f.name).sort(), pick.slice().sort(), where + ": only its known forms");
      assert.ok(!H.learnForm(c, allowed[pick.length] || "Giant Eagle"), where + ": no more than " + pick.length);
    }
  }
  // A form the level doesn't allow can't be taken, even by name.
  assert.equal(H.wildShapeProblem(druid("Circle of the Land", 2), "Giant Eagle"), "Not one of your forms yet.");
  assert.equal(H.startWildShape(druid("Circle of the Land", 2), "Crocodile"), false, "no swimmer at 2 in 2014");
});

/* Starry Form and the like spend Wild Shape too: the Forms card says
   they're on Vitals' Active effects (2026-12-24). Not for a circle with
   nothing else to spend it on, not for the dragon (it's in the gallery),
   and not while in a form (the gallery is folded then). */
test("the Forms card says where else Wild Shape is spent", (t) => {
  const line = (c) => {
    let text = null;
    withFakeDom(t, (byId, made) => {
      assert.ok(renderWildShapePanel(c));
      const el = made.find((e) => e.className === "res-hint ws-elsewhere");
      text = el ? el.textContent : null;
    });
    return text;
  };
  assert.equal(line(druid("Circle of Stars", 2)), "Starry Form also uses Wild Shape. It's on the Vitals tab, under Active effects.");
  assert.equal(line(druid("Circle of Spores", 2)), "Symbiotic Entity also uses Wild Shape. It's on the Vitals tab, under Active effects.");
  assert.equal(line(druid("Circle of Wildfire", 2)), "Wildfire Spirit also uses Wild Shape. It's on the Vitals tab, under Active effects.");
  assert.equal(line(druid("Circle of the Moon", 2)), null, "nothing else to spend it on");
  assert.equal(line(druid("Circle of Dragons", 2)), null, "the dragon is in the gallery");
  const stars = druid("Circle of Stars", 2);
  assert.ok(H.startWildShape(stars, "Wolf"));
  assert.equal(line(stars), null, "not while in a form");
});
