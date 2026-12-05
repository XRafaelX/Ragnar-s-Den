import { CLASS_LIST, SKILLS } from "./abilities-skills.js";
import { favoredEnemyProfs, favoredTerrainProfs } from "./feature-picks.js";
import { preparedAt } from "./spells-known.js";

/* ---------------- Character Creation Wizard data ----------------
   Every class has a fully guided creation experience. The other classes appear
   (with a one-line blurb) so the class list reads as complete, but are
   marked unavailable until they are built out the same way. */
var CLASS_BLURBS = {
  "Artificer":"Half-caster inventor who infuses magic into gadgets and tools.",
  "Barbarian":"A fierce melee fighter who channels primal rage for huge damage and toughness.",
  "Bard":"A versatile spellcaster and skill-monkey who inspires allies with music and magic.",
  "Cleric":"A divine spellcaster channeling a deity's power to heal and smite.",
  "Druid":"A nature spellcaster who can shapeshift into animals and command the elements.",
  "Fighter":"A master of weapons and armor with the most versatile combat options.",
  "Gunslinger":"A firearm expert who crafts their own rounds and controls the fight from range.",
  "Monk":"A martial artist who fights unarmed with supernatural speed and ki.",
  "Paladin":"A holy warrior blending heavy armor combat with divine spells and oaths.",
  "Ranger":"A wilderness warrior blending archery or melee with nature magic.",
  "Rogue":"A stealthy skill expert who deals massive damage with Sneak Attack.",
  "Sorcerer":"An innate spellcaster whose magic comes from a magical bloodline.",
  "Warlock":"A spellcaster who's struck a bargain with a powerful otherworldly patron.",
  "Wizard":"A studious spellcaster with the largest spell list, learned from a spellbook."
};

var SPELLCASTER_CLASSES = ["Artificer","Bard","Cleric","Druid","Paladin","Ranger","Sorcerer","Warlock","Wizard"];

export var CLASSES_INFO = {};
CLASS_LIST.forEach(function(name){
  CLASSES_INFO[name] = { available:false, blurb: CLASS_BLURBS[name] || "", spellcaster: SPELLCASTER_CLASSES.indexOf(name)!==-1, features:[] };
});

CLASSES_INFO["Barbarian"] = {
  available:true,
  blurb: CLASS_BLURBS["Barbarian"],
  primaryAbility:"str",
  savingThrows:["str","con"],
  spellcaster:false,
  skillChoices:{count:2, options:["Animal Handling","Athletics","Intimidation","Nature","Perception","Survival"]},
  features:[
    {name:"Rage", text:"Bonus action to enter a rage for 1 minute: +2 damage on Strength melee attacks, resistance to bludgeoning/piercing/slashing damage, advantage on Strength checks and saves. Regained on a long rest."},
    {name:"Unarmored Defense", text:"While wearing no armor, your AC equals 10 + your Dexterity modifier + your Constitution modifier. You can still use a shield and gain this benefit."}
  ],
  equipment:{
    choiceGroups:[
      {options:[
        {key:"greataxe", label:"Greataxe", detail:"1d12 slashing damage, heavy, two-handed", items:[
          {name:"Greataxe",qty:1,weight:7,notes:"heavy, two-handed",type:"weapon",damageDice:"1d12",damageType:"Slashing",ability:"str",proficient:true}
        ]},
        {key:"martial", label:"Any other martial melee weapon", detail:"Choose it below (starts as a battleaxe)", items:[
          {name:"Battleaxe",qty:1,weight:4,notes:"versatile 1d10",type:"weapon",damageDice:"1d8",damageType:"Slashing",ability:"str",proficient:true,pick:{category:"martial", melee:true}}
        ]}
      ]},
      {options:[
        {key:"handaxes", label:"Two handaxes", detail:"1d6 slashing, light, thrown (range 20/60 ft)", items:[
          {name:"Handaxe",qty:2,weight:2,notes:"light, thrown 20/60",type:"weapon",damageDice:"1d6",damageType:"Slashing",ability:"str",proficient:true}
        ]},
        {key:"simple", label:"Any simple weapon", detail:"Choose it below (starts as a spear)", items:[
          {name:"Spear",qty:1,weight:3,notes:"thrown 20/60, versatile 1d8",type:"weapon",damageDice:"1d6",damageType:"Piercing",ability:"str",proficient:true,pick:{category:"simple"}}
        ]}
      ]}
    ],
    fixed:[
      {name:"Explorer's Pack", qty:1, weight:59, notes:"backpack, bedroll, mess kit, tinderbox, 10 torches, 10 days rations, waterskin, 50ft rope"},
      {name:"Javelin", qty:4, weight:2, notes:"thrown 30/120", type:"weapon", damageDice:"1d6", damageType:"Piercing", ability:"str", proficient:true}
    ]
  }
};

/* Packs shared by several classes' starting equipment. */
var EXPLORERS_PACK = {name:"Explorer's Pack", qty:1, weight:59, notes:"backpack, bedroll, mess kit, tinderbox, 10 torches, 10 days rations, waterskin, 50ft rope"};
var DUNGEONEERS_PACK = {name:"Dungeoneer's Pack", qty:1, weight:61.5, notes:"backpack, crowbar, hammer, 10 pitons, 10 torches, tinderbox, 10 days rations, waterskin, 50ft rope"};
var PRIESTS_PACK = {name:"Priest's Pack", qty:1, weight:24, notes:"backpack, blanket, 10 candles, tinderbox, alms box, 2 blocks of incense, censer, vestments, 2 days rations, waterskin"};
var DIPLOMATS_PACK = {name:"Diplomat's Pack", qty:1, weight:36, notes:"chest, 2 map/scroll cases, fine clothes, ink, ink pen, lamp, 2 flasks of oil, 5 sheets of paper, vial of perfume, sealing wax, soap"};
var ENTERTAINERS_PACK = {name:"Entertainer's Pack", qty:1, weight:38, notes:"backpack, bedroll, 2 costumes, 5 candles, 5 days rations, waterskin, disguise kit"};
var BURGLARS_PACK = {name:"Burglar's Pack", qty:1, weight:44.5, notes:"backpack, 1,000 ball bearings, 10ft string, bell, 5 candles, crowbar, hammer, 10 pitons, hooded lantern, 2 flasks of oil, 5 days rations, tinderbox, waterskin, 50ft rope"};

/* Fighter and Paladin: "a martial weapon and a shield, or two martial
   weapons". Real weapons rather than placeholders so they can be rolled
   right away. An item with `pick` ({category, melee}) is "any weapon of
   that kind": the wizard's Equipment step offers the list, starting on the
   item given. */
var MARTIAL_WEAPON_CHOICE = {options:[
  {key:"weapon_shield", label:"A martial weapon and a shield", detail:"Choose the weapon below (starts as a longsword). Shield gives +2 AC", items:[
    {name:"Longsword",qty:1,weight:3,notes:"versatile 1d10",type:"weapon",damageDice:"1d8",damageType:"Slashing",ability:"str",proficient:true,pick:{category:"martial"}},
    {name:"Shield",qty:1,weight:6,notes:"+2 AC",type:"armor",category:"shield",baseAC:2}
  ]},
  {key:"two_martial", label:"Two martial weapons", detail:"Choose them below (start as a greatsword and a longsword)", items:[
    {name:"Greatsword",qty:1,weight:6,notes:"heavy, two-handed",type:"weapon",damageDice:"2d6",damageType:"Slashing",ability:"str",proficient:true,pick:{category:"martial"}},
    {name:"Longsword",qty:1,weight:3,notes:"versatile 1d10",type:"weapon",damageDice:"1d8",damageType:"Slashing",ability:"str",proficient:true,pick:{category:"martial"}}
  ]}
]};

/* Fighting styles a class can pick. `fightingStyle` on the chosen feature
   lets the sheet apply the ones with a flat bonus (Defense, Archery, Dueling). */
export var FIGHTING_STYLES = {
  "Archery":{text:"You gain a +2 bonus to attack rolls you make with ranged weapons. (Already added to your ranged attacks.)"},
  "Defense":{text:"While you are wearing armor, you gain a +1 bonus to AC. (Already added to your AC.)"},
  "Dueling":{text:"When you are wielding a melee weapon in one hand and no other weapons, you gain a +2 bonus to damage rolls with that weapon. (Already added to your damage while it's the only weapon you have equipped.)"},
  "Great Weapon Fighting":{remind:{when:"always", line:"Reroll a 1 or 2 on a damage die of a melee weapon held in two hands"}, text:"When you roll a 1 or 2 on a damage die for an attack you make with a melee weapon that you are wielding with two hands, you can reroll the die and must use the new roll, even if it's a 1 or a 2. The weapon must have the two-handed or versatile property."},
  "Protection":{remind:{when:"reaction", line:"With a shield, give disadvantage to an attack on someone within 5 feet of you"}, text:"When a creature you can see attacks a target other than you that is within 5 feet of you, you can use your reaction to impose disadvantage on the attack roll. You must be wielding a shield."},
  "Two-Weapon Fighting":{text:"When you engage in two-weapon fighting, you can add your ability modifier to the damage of the second attack."},
  /* Tasha's Cauldron (optional class features: only for characters using
     them). `optionPick`: options to learn from a class option set;
     `spellPick`: cantrips from a class's list, cast with `ability`; one may be
     replaced on each level-up in `swapClass`. */
  "Blind Fighting":{optional:true, blindsight:10, text:"You have blindsight with a range of 10 feet: within that range you can effectively see anything that isn't behind total cover, even if you're blinded or in darkness, and you can see an invisible creature unless it successfully hides from you. (Added to your senses.)"},
  "Interception":{optional:true, remind:{when:"reaction", line:"Cut the damage to someone hit within 5 feet of you by 1d10 + your proficiency bonus"}, text:"When a creature you can see hits a target other than you within 5 feet of you with an attack, you can use your reaction to reduce the damage the target takes by 1d10 + your proficiency bonus (to a minimum of 0). You must be wielding a shield or a simple or martial weapon."},
  "Superior Technique":{optional:true, optionPick:{set:"maneuvers", count:1}, text:"You learn one maneuver of your choice from among those available to the Battle Master (save DC 8 + proficiency bonus + Strength or Dexterity modifier), and you gain one superiority die, a d6, regained on a short or long rest. It's added to any superiority dice you have from another source. (Shown on the Maneuvers card.)"},
  "Thrown Weapon Fighting":{optional:true, text:"You can draw a weapon that has the thrown property as part of the attack you make with it. In addition, when you hit with a ranged attack using a thrown weapon, you gain a +2 bonus to the damage roll."},
  "Unarmed Fighting":{optional:true, text:"Your unarmed strikes deal 1d6 + your Strength modifier bludgeoning damage on a hit, or 1d8 if you aren't wielding any weapons or a shield when you make the attack roll. At the start of each of your turns, you can deal 1d4 bludgeoning damage to one creature grappled by you."},
  "Blessed Warrior":{optional:true, spellPick:{count:2, level:0, list:"Cleric", ability:"cha", swapClass:"Paladin"}, text:"You learn two cantrips of your choice from the cleric spell list. They count as paladin spells for you, and Charisma is your spellcasting ability for them. Whenever you gain a level in this class, you can replace one of them with another cleric cantrip (with Change on this feature). (Shown on the Spells tab.)"},
  "Druidic Warrior":{optional:true, spellPick:{count:2, level:0, list:"Druid", ability:"wis", swapClass:"Ranger"}, text:"You learn two cantrips of your choice from the druid spell list. They count as ranger spells for you, and Wisdom is your spellcasting ability for them. Whenever you gain a level in this class, you can replace one of them with another druid cantrip (with Change on this feature). (Shown on the Spells tab.)"}
};

CLASSES_INFO["Fighter"].features = [
  {name:"Fighting Style", text:"Adopt a particular style of fighting as your specialty (e.g. Archery, Defense, Dueling, Great Weapon Fighting, Protection, Two-Weapon Fighting)."},
  {name:"Second Wind", text:"Bonus action to regain hit points equal to 1d10 + your fighter level (once per short or long rest)."}
];

/* `choices` drives the creation wizard's Class Features step: level-1
   picks a class makes beyond skills (a fighting style, expertise, ...). */
Object.assign(CLASSES_INFO["Fighter"], {
  available:true,
  primaryAbility:"str",
  primaryAbilityLabel:"Strength (or Dexterity for an archer or finesse fighter)",
  savingThrows:["str","con"],
  skillChoices:{count:2, options:["Acrobatics","Animal Handling","Athletics","History","Insight","Intimidation","Perception","Survival"]},
  choices:[
    {id:"fightingStyle", kind:"fightingStyle", label:"Fighting Style",
      help:"Pick the style that matches how you'll fight. Defense, Archery and Dueling are added to your AC, attacks and damage automatically. The others are reminders on your Features tab.",
      options:["Archery","Defense","Dueling","Great Weapon Fighting","Protection","Two-Weapon Fighting",
        "Blind Fighting","Interception","Superior Technique","Thrown Weapon Fighting","Unarmed Fighting"]}
  ],
  equipment:{
    choiceGroups:[
      {options:[
        {key:"chain", label:"Chain mail", detail:"Heavy armor, AC 16. Needs 13 Strength or your speed drops by 10 ft, and you have disadvantage on Stealth", items:[
          {name:"Chain Mail",qty:1,weight:55,notes:"heavy, Str 13, stealth disadvantage",type:"armor",category:"heavy",baseAC:16}
        ]},
        {key:"leather_bow", label:"Leather armor, longbow and 20 arrows", detail:"Light armor, AC 11 + DEX, plus a 1d8 bow with range 150/600 ft", items:[
          {name:"Leather",qty:1,weight:10,notes:"light armor",type:"armor",category:"light",baseAC:11},
          {name:"Longbow",qty:1,weight:2,notes:"ammunition, heavy, two-handed, range 150/600",type:"weapon",damageDice:"1d8",damageType:"Piercing",ability:"dex",proficient:true},
          {name:"Arrows",qty:20,weight:0.05,notes:"ammunition"}
        ]}
      ]},
      MARTIAL_WEAPON_CHOICE,
      {options:[
        {key:"crossbow", label:"Light crossbow and 20 bolts", detail:"1d8 piercing, range 80/320 ft, loading", items:[
          {name:"Light Crossbow",qty:1,weight:5,notes:"ammunition, loading, two-handed, range 80/320",type:"weapon",damageDice:"1d8",damageType:"Piercing",ability:"dex",proficient:true},
          {name:"Crossbow Bolts",qty:20,weight:0.075,notes:"ammunition"}
        ]},
        {key:"handaxes", label:"Two handaxes", detail:"1d6 slashing, light, thrown (range 20/60 ft)", items:[
          {name:"Handaxe",qty:2,weight:2,notes:"light, thrown 20/60",type:"weapon",damageDice:"1d6",damageType:"Slashing",ability:"str",proficient:true}
        ]}
      ]},
      {options:[
        {key:"dungeoneer", label:"Dungeoneer's Pack", detail:"Backpack, crowbar, hammer, pitons, torches, rations, waterskin, rope", items:[DUNGEONEERS_PACK]},
        {key:"explorer", label:"Explorer's Pack", detail:"Backpack, bedroll, mess kit, tinderbox, torches, rations, waterskin, rope", items:[EXPLORERS_PACK]}
      ]}
    ],
    fixed:[]
  }
});

CLASSES_INFO["Rogue"].features = [
  {name:"Expertise", text:"Double your proficiency bonus for two of your skill proficiencies (or one skill and thieves' tools)."},
  {name:"Sneak Attack", text:"Once per turn, deal an extra 1d6 damage to a creature you hit with a finesse or ranged weapon if you have advantage, or an ally is within 5 feet of it."},
  {name:"Thieves' Cant", text:"A secret mix of dialect, jargon, and code that allows you to hide messages in seemingly normal conversation."}
];

/* `languages`: known automatically at creation. */
Object.assign(CLASSES_INFO["Rogue"], {
  available:true,
  languages:["Thieves' Cant"],
  primaryAbility:"dex",
  savingThrows:["dex","int"],
  skillChoices:{count:4, options:["Acrobatics","Athletics","Deception","Insight","Intimidation","Investigation","Perception","Performance","Persuasion","Sleight of Hand","Stealth"]},
  choices:[
    {id:"expertise", kind:"expertise", label:"Expertise", count:2, tools:["Thieves' tools"],
      help:"Pick two things you're proficient in to double your proficiency bonus for. Stealth, Perception and thieves' tools are popular picks."}
  ],
  equipment:{
    choiceGroups:[
      {options:[
        {key:"rapier", label:"Rapier", detail:"1d8 piercing, finesse", items:[
          {name:"Rapier",qty:1,weight:2,notes:"finesse",type:"weapon",damageDice:"1d8",damageType:"Piercing",ability:"finesse",proficient:true}
        ]},
        {key:"shortsword", label:"Shortsword", detail:"1d6 piercing, finesse, light (good for fighting with two weapons)", items:[
          {name:"Shortsword",qty:1,weight:2,notes:"finesse, light",type:"weapon",damageDice:"1d6",damageType:"Piercing",ability:"finesse",proficient:true}
        ]}
      ]},
      {options:[
        {key:"shortbow", label:"Shortbow and a quiver of 20 arrows", detail:"1d6 piercing, range 80/320 ft", items:[
          {name:"Shortbow",qty:1,weight:2,notes:"ammunition, two-handed, range 80/320",type:"weapon",damageDice:"1d6",damageType:"Piercing",ability:"dex",proficient:true},
          {name:"Arrows",qty:20,weight:0.05,notes:"ammunition, in a quiver"}
        ]},
        {key:"shortsword2", label:"Shortsword", detail:"1d6 piercing, finesse, light", items:[
          {name:"Shortsword",qty:1,weight:2,notes:"finesse, light",type:"weapon",damageDice:"1d6",damageType:"Piercing",ability:"finesse",proficient:true}
        ]}
      ]},
      {options:[
        {key:"burglar", label:"Burglar's Pack", detail:"Backpack, ball bearings, string, bell, candles, crowbar, lantern, oil, rations, rope", items:[BURGLARS_PACK]},
        {key:"dungeoneer", label:"Dungeoneer's Pack", detail:"Backpack, crowbar, hammer, pitons, torches, rations, waterskin, rope", items:[DUNGEONEERS_PACK]},
        {key:"explorer", label:"Explorer's Pack", detail:"Backpack, bedroll, mess kit, tinderbox, torches, rations, waterskin, rope", items:[EXPLORERS_PACK]}
      ]}
    ],
    fixed:[
      {name:"Leather", qty:1, weight:10, notes:"light armor", type:"armor", category:"light", baseAC:11},
      {name:"Dagger", qty:2, weight:1, notes:"finesse, light, thrown 20/60", type:"weapon", damageDice:"1d4", damageType:"Piercing", ability:"finesse", proficient:true},
      {name:"Thieves' Tools", qty:1, weight:1, notes:"pick locks and disarm traps"}
    ]
  }
});

CLASSES_INFO["Wizard"].features = [
  {name:"Spellcasting", text:"Prepare and cast spells from your spellbook using Intelligence. Can cast ritual spells from your spellbook."},
  {name:"Arcane Recovery", text:"Once per day during a short rest, recover expended spell slots with combined level up to half your wizard level."}
];

/* Wizard is fully guided in the creation wizard (the first spellcaster to
   be). `spellcasting` drives the wizard's Cantrips and Spells steps: how many cantrips
   and 1st-level spells to pick, which class list to pick from, and the
   level-1 slots. `prepares` casters choose from a spellbook and prepare
   a subset (INT modifier + wizard level, see preparedAt in
   spells-known.js) rather than knowing them all. */
Object.assign(CLASSES_INFO["Wizard"], {
  available:true,
  primaryAbility:"int",
  savingThrows:["int","wis"],
  skillChoices:{count:2, options:["Arcana","History","Insight","Investigation","Medicine","Religion"]},
  spellcasting:{
    ability:"int", spellList:"Wizard", cantrips:3, spells:6, prepares:true, slots:{1:2},
    spellsLabel:"Spellbook spells",
    spellsHelp:"Your spellbook starts with six 1st-level wizard spells. Each day you prepare a number equal to your Intelligence modifier + your wizard level (at least one). The rest stay in the book for later. You can change which after a long rest."
  },
  equipment:{
    choiceGroups:[
      {options:[
        {key:"quarterstaff", label:"Quarterstaff", detail:"1d6 bludgeoning, versatile (1d8)", items:[
          {name:"Quarterstaff",qty:1,weight:4,notes:"versatile 1d8",type:"weapon",damageDice:"1d6",damageType:"Bludgeoning",ability:"str",proficient:true}
        ]},
        {key:"dagger", label:"Dagger", detail:"1d4 piercing, finesse, light, thrown (range 20/60 ft)", items:[
          {name:"Dagger",qty:1,weight:1,notes:"finesse, light, thrown 20/60",type:"weapon",damageDice:"1d4",damageType:"Piercing",ability:"finesse",proficient:true}
        ]}
      ]},
      {options:[
        {key:"pouch", label:"Component pouch", detail:"Holds the material components your spells need", items:[
          {name:"Component Pouch",qty:1,weight:2,notes:"spellcasting focus, holds material components"}
        ]},
        {key:"focus", label:"Arcane focus", detail:"A crystal, orb, rod, staff, or wand to channel your spells", items:[
          {name:"Arcane Focus",qty:1,weight:1,notes:"spellcasting focus"}
        ]}
      ]},
      {options:[
        {key:"scholar", label:"Scholar's Pack", detail:"Backpack, book of lore, ink, quill, parchment, sand, small knife", items:[
          {name:"Scholar's Pack",qty:1,weight:10,notes:"backpack, book of lore, ink, quill, 10 sheets of parchment, bag of sand, small knife"}
        ]},
        {key:"explorer", label:"Explorer's Pack", detail:"Backpack, bedroll, mess kit, tinderbox, torches, rations, waterskin, rope", items:[
          {name:"Explorer's Pack",qty:1,weight:59,notes:"backpack, bedroll, mess kit, tinderbox, 10 torches, 10 days rations, waterskin, 50ft rope"}
        ]}
      ]}
    ],
    fixed:[
      {name:"Spellbook", qty:1, weight:3, notes:"holds your wizard spells"}
    ]
  }
});

CLASSES_INFO["Cleric"].features = [
  {name:"Spellcasting", text:"Cast divine spells channeled from your deity using Wisdom as your spellcasting ability."},
  {name:"Divine Domain", text:"Chosen religious domain granting domain spells and bonus domain features."}
];

/* Cleric picks its subclass (Divine Domain) at level 1, so the wizard's
   Class Features step offers it. `grants` is what each domain adds at
   creation: proficiencies that unlock gear (`requires` on an equipment
   option), always-prepared domain spells and bonus cantrips (a domain's
   skills and languages come from its features' `profs`; see
   js/core/class-picks.js). Clerics prepare from the whole cleric list, so the
   "spells" count is how many to prepare today (WIS modifier + 1, at least
   one; the 2024 cleric's table is in cleric-2024.js). */
Object.assign(CLASSES_INFO["Cleric"], {
  available:true,
  primaryAbility:"wis",
  savingThrows:["wis","cha"],
  skillChoices:{count:2, options:["History","Insight","Medicine","Persuasion","Religion"]},
  choices:[
    {id:"subclass", kind:"subclass", label:"Divine Domain",
      help:"Your domain is the part of your god's power you wield. It sets your bonus features and a few spells that are always prepared.",
      grants:{
        "Life Domain":{profs:["heavy"], spells:["Bless","Cure Wounds"]},
        "Light Domain":{cantrips:["Light"], spells:["Burning Hands","Faerie Fire"]},
        "War Domain":{profs:["heavy","martial"], spells:["Divine Favor","Shield of Faith"]},
        "Knowledge Domain":{spells:["Command","Identify"]},
        "Tempest Domain":{profs:["heavy","martial"], spells:["Fog Cloud","Thunderwave"]},
        "Trickery Domain":{spells:["Charm Person","Disguise Self"]},
        "Nature Domain":{profs:["heavy"], spells:["Animal Friendship","Speak with Animals"]},
        "Twilight Domain":{profs:["heavy","martial"], spells:["Faerie Fire","Sleep"]},
        "Forge Domain":{profs:["heavy"], spells:["Identify","Searing Smite"]},
        "Order Domain":{profs:["heavy"], spells:["Command","Heroism"]},
        "Peace Domain":{spells:["Heroism","Sanctuary"]},
        "Death Domain":{profs:["martial"], spells:["False Life","Ray of Sickness"]},
        "Arcana Domain":{spells:["Detect Magic","Magic Missile"]},
        "Grave Domain":{cantrips:["Spare the Dying"], spells:["Bane","False Life"]},
        "Fate Domain":{spells:["Dissonant Whispers","Heroism"]}
      }}
  ],
  spellcasting:{
    ability:"wis", spellList:"Cleric", cantrips:3, prepares:true, slots:{1:2},
    spells:function(w){ return preparedAt("Cleric", 1, "", w.abilities); },
    spellsLabel:"Prepared spells",
    spellsHelp:"You know every cleric spell. Each day you prepare a number equal to your Wisdom modifier + your cleric level (at least one). Pick today's here and change them on the Spells tab after a long rest. Your domain spells are always prepared on top of these."
  },
  equipment:{
    choiceGroups:[
      {options:[
        {key:"mace", label:"Mace", detail:"1d6 bludgeoning", items:[
          {name:"Mace",qty:1,weight:4,notes:"",type:"weapon",damageDice:"1d6",damageType:"Bludgeoning",ability:"str",proficient:true}
        ]},
        {key:"warhammer", label:"Warhammer", detail:"1d8 bludgeoning, versatile (1d10)", requires:"martial", items:[
          {name:"Warhammer",qty:1,weight:2,notes:"versatile 1d10",type:"weapon",damageDice:"1d8",damageType:"Bludgeoning",ability:"str",proficient:true}
        ]}
      ]},
      {options:[
        {key:"scale", label:"Scale mail", detail:"Medium armor, AC 14 + DEX (max 2), disadvantage on Stealth", items:[
          {name:"Scale Mail",qty:1,weight:45,notes:"medium, stealth disadvantage",type:"armor",category:"medium",baseAC:14}
        ]},
        {key:"leather", label:"Leather armor", detail:"Light armor, AC 11 + DEX", items:[
          {name:"Leather",qty:1,weight:10,notes:"light armor",type:"armor",category:"light",baseAC:11}
        ]},
        {key:"chain", label:"Chain mail", detail:"Heavy armor, AC 16. Needs 13 Strength or your speed drops by 10 ft, and you have disadvantage on Stealth", requires:"heavy", items:[
          {name:"Chain Mail",qty:1,weight:55,notes:"heavy, Str 13, stealth disadvantage",type:"armor",category:"heavy",baseAC:16}
        ]}
      ]},
      {options:[
        {key:"crossbow", label:"Light crossbow and 20 bolts", detail:"1d8 piercing, range 80/320 ft, loading", items:[
          {name:"Light Crossbow",qty:1,weight:5,notes:"ammunition, loading, two-handed, range 80/320",type:"weapon",damageDice:"1d8",damageType:"Piercing",ability:"dex",proficient:true},
          {name:"Crossbow Bolts",qty:20,weight:0.075,notes:"ammunition"}
        ]},
        {key:"simple", label:"Any simple weapon", detail:"Choose it below (starts as a spear)", items:[
          {name:"Spear",qty:1,weight:3,notes:"thrown 20/60, versatile 1d8",type:"weapon",damageDice:"1d6",damageType:"Piercing",ability:"str",proficient:true,pick:{category:"simple"}}
        ]}
      ]},
      {options:[
        {key:"priest", label:"Priest's Pack", detail:"Backpack, blanket, candles, tinderbox, alms box, incense, censer, vestments, rations, waterskin", items:[PRIESTS_PACK]},
        {key:"explorer", label:"Explorer's Pack", detail:"Backpack, bedroll, mess kit, tinderbox, torches, rations, waterskin, rope", items:[EXPLORERS_PACK]}
      ]}
    ],
    fixed:[
      {name:"Shield", qty:1, weight:6, notes:"+2 AC", type:"armor", category:"shield", baseAC:2},
      {name:"Holy Symbol", qty:1, weight:1, notes:"spellcasting focus"}
    ]
  }
});

CLASSES_INFO["Paladin"].features = [
  {name:"Divine Sense", text:"Action to detect the location of any celestial, fiend, or undead within 60 feet, as well as consecrated/desecrated places."},
  {name:"Lay on Hands", text:"Pool of healing power equal to Paladin level x 5. Touch a creature to restore HP or spend 5 HP to cure disease/poison."}
];

/* Paladin: no level-1 choices and no spells until level 2 (the level-up
   turns on slots and Charisma casting then). */
Object.assign(CLASSES_INFO["Paladin"], {
  available:true,
  primaryAbility:"str",
  primaryAbilityLabel:"Strength and Charisma",
  savingThrows:["wis","cha"],
  skillChoices:{count:2, options:["Athletics","Insight","Intimidation","Medicine","Persuasion","Religion"]},
  equipment:{
    choiceGroups:[
      MARTIAL_WEAPON_CHOICE,
      {options:[
        {key:"javelins", label:"Five javelins", detail:"1d6 piercing, thrown (range 30/120 ft)", items:[
          {name:"Javelin",qty:5,weight:2,notes:"thrown 30/120",type:"weapon",damageDice:"1d6",damageType:"Piercing",ability:"str",proficient:true}
        ]},
        {key:"simple_melee", label:"Any simple melee weapon", detail:"Choose it below (starts as a mace)", items:[
          {name:"Mace",qty:1,weight:4,notes:"",type:"weapon",damageDice:"1d6",damageType:"Bludgeoning",ability:"str",proficient:true,pick:{category:"simple", melee:true}}
        ]}
      ]},
      {options:[
        {key:"priest", label:"Priest's Pack", detail:"Backpack, blanket, candles, tinderbox, alms box, incense, censer, vestments, rations, waterskin", items:[PRIESTS_PACK]},
        {key:"explorer", label:"Explorer's Pack", detail:"Backpack, bedroll, mess kit, tinderbox, torches, rations, waterskin, rope", items:[EXPLORERS_PACK]}
      ]}
    ],
    fixed:[
      {name:"Chain Mail", qty:1, weight:55, notes:"heavy, Str 13, stealth disadvantage", type:"armor", category:"heavy", baseAC:16},
      {name:"Holy Symbol", qty:1, weight:1, notes:"spellcasting focus (from level 2)"}
    ]
  }
});

CLASSES_INFO["Bard"].features = [
  {name:"Spellcasting", text:"Cast spells fueled by the music of creation using Charisma. Whenever you gain a bard level, you can replace one bard spell you know with another from the bard spell list, of a level you have spell slots for. Make the swap on the Spells tab."},
  {name:"Bardic Inspiration", text:"Bonus action to grant a d6 inspiration die to an ally within 60 feet for checks, attacks, or saves."}
];

CLASSES_INFO["Druid"].features = [
  {name:"Druidic", text:"You know Druidic, the secret language of druids, and can leave hidden messages."},
  {name:"Spellcasting", text:"Cast nature spells fueled by the primal power of nature using Wisdom."}
];

/* Druid: Druid Circle comes at level 2, so no level-1 choices. Like a
   cleric it prepares from the whole class list. `languages` are added to
   the sheet at creation. Druids won't wear metal, hence leather and a
   wooden shield. */
Object.assign(CLASSES_INFO["Druid"], {
  available:true,
  primaryAbility:"wis",
  savingThrows:["int","wis"],
  skillChoices:{count:2, options:["Arcana","Animal Handling","Insight","Medicine","Nature","Perception","Religion","Survival"]},
  languages:["Druidic"],
  spellcasting:{
    ability:"wis", spellList:"Druid", cantrips:2, prepares:true, slots:{1:2},
    spells:function(w){ return preparedAt("Druid", 1, "", w.abilities); },
    spellsLabel:"Prepared spells",
    spellsHelp:"You know every druid spell. Each day you prepare a number equal to your Wisdom modifier + your druid level (at least one). Pick today's here and change them on the Spells tab after a long rest."
  },
  equipment:{
    choiceGroups:[
      {options:[
        {key:"shield", label:"Wooden shield", detail:"+2 AC", items:[
          {name:"Wooden Shield",qty:1,weight:6,notes:"+2 AC, no metal",type:"armor",category:"shield",baseAC:2}
        ]},
        {key:"simple", label:"Any simple weapon", detail:"Choose it below (starts as a quarterstaff)", items:[
          {name:"Quarterstaff",qty:1,weight:4,notes:"versatile 1d8",type:"weapon",damageDice:"1d6",damageType:"Bludgeoning",ability:"str",proficient:true,pick:{category:"simple"}}
        ]}
      ]},
      {options:[
        {key:"scimitar", label:"Scimitar", detail:"1d6 slashing, finesse, light", items:[
          {name:"Scimitar",qty:1,weight:3,notes:"finesse, light",type:"weapon",damageDice:"1d6",damageType:"Slashing",ability:"finesse",proficient:true}
        ]},
        {key:"simple_melee", label:"Any simple melee weapon", detail:"Choose it below (starts as a spear)", items:[
          {name:"Spear",qty:1,weight:3,notes:"thrown 20/60, versatile 1d8",type:"weapon",damageDice:"1d6",damageType:"Piercing",ability:"str",proficient:true,pick:{category:"simple", melee:true}}
        ]}
      ]}
    ],
    fixed:[
      {name:"Leather", qty:1, weight:10, notes:"light armor", type:"armor", category:"light", baseAC:11},
      EXPLORERS_PACK,
      {name:"Druidic Focus", qty:1, weight:1, notes:"spellcasting focus: sprig of mistletoe, totem, wooden staff or yew wand"}
    ]
  }
});

CLASSES_INFO["Monk"].features = [
  {name:"Unarmored Defense", text:"While wearing no armor and no shield, AC equals 10 + DEX modifier + WIS modifier."},
  {name:"Martial Arts", remind:{when:"bonus", line:"An unarmed strike after you Attack with an unarmed strike or a monk weapon"}, text:"Use DEX for unarmed strikes and monk weapons (1d4 damage). Bonus action unarmed strike after Attack action."}
];

export var ARTISAN_TOOLS = ["Alchemist's supplies","Brewer's supplies","Calligrapher's supplies","Carpenter's tools","Cartographer's tools","Cobbler's tools","Cook's utensils","Glassblower's tools","Jeweler's tools","Leatherworker's tools","Mason's tools","Painter's supplies","Potter's tools","Smith's tools","Tinker's tools","Weaver's tools","Woodcarver's tools"];
export var MUSICAL_INSTRUMENTS = ["Bagpipes","Drum","Dulcimer","Flute","Horn","Lute","Lyre","Pan flute","Shawm","Viol"];

/* Monk: no armor, so Unarmored Defense (10 + DEX + WIS) is the AC. Monk
   weapons (shortswords, simple melee) can use DEX thanks to Martial Arts,
   hence ability "finesse" on the starting ones. */
Object.assign(CLASSES_INFO["Monk"], {
  available:true,
  primaryAbility:"dex",
  primaryAbilityLabel:"Dexterity and Wisdom",
  savingThrows:["str","dex"],
  skillChoices:{count:2, options:["Acrobatics","Athletics","History","Insight","Religion","Stealth"]},
  equipment:{
    choiceGroups:[
      {options:[
        {key:"shortsword", label:"Shortsword", detail:"1d6 piercing, finesse, light", items:[
          {name:"Shortsword",qty:1,weight:2,notes:"finesse, light, monk weapon",type:"weapon",damageDice:"1d6",damageType:"Piercing",ability:"finesse",proficient:true}
        ]},
        {key:"simple", label:"Any simple weapon", detail:"Choose it below (starts as a quarterstaff)", items:[
          {name:"Quarterstaff",qty:1,weight:4,notes:"versatile 1d8, monk weapon (DEX via Martial Arts)",type:"weapon",damageDice:"1d6",damageType:"Bludgeoning",ability:"finesse",proficient:true,pick:{category:"simple"}}
        ]}
      ]},
      {options:[
        {key:"dungeoneer", label:"Dungeoneer's Pack", detail:"Backpack, crowbar, hammer, pitons, torches, rations, waterskin, rope", items:[DUNGEONEERS_PACK]},
        {key:"explorer", label:"Explorer's Pack", detail:"Backpack, bedroll, mess kit, tinderbox, torches, rations, waterskin, rope", items:[EXPLORERS_PACK]}
      ]}
    ],
    fixed:[
      {name:"Dart", qty:10, weight:0.25, notes:"finesse, thrown 20/60", type:"weapon", damageDice:"1d4", damageType:"Piercing", ability:"finesse", proficient:true}
    ]
  }
});

/* Ranger: no spells until level 2. Favored Enemy and Natural Explorer
   come with a choice each (`profs`; the lists are in feature-picks.js),
   asked on the wizard's Class Features step and again at later levels. */
CLASSES_INFO["Ranger"].features = [
  {name:"Favored Enemy", advantage:{on:"skill", skills:["Survival","Arcana","History","Nature","Religion"], when:"to track your favored enemies or recall information about them"}, text:"Choose a favored enemy (a type of creature, or two races of humanoid): you have advantage on Wisdom (Survival) checks to track them and on Intelligence checks to recall information about them, and you learn one language they speak, if they speak one. You choose another at ranger levels 6 and 14.", profs:favoredEnemyProfs()},
  {name:"Natural Explorer", text:"Choose a favored terrain. Your proficiency bonus is doubled for Intelligence and Wisdom checks about it that use a skill you're proficient in. Travelling there for an hour or more: difficult terrain doesn't slow your group, you can't become lost except by magic, you stay alert while doing other things, you can move stealthily at a normal pace when alone, you find twice as much food, and you learn the exact number and sizes of creatures you track and how long ago they passed. You choose another at ranger levels 6 and 10.", profs:favoredTerrainProfs()}
];

CLASSES_INFO["Sorcerer"].features = [
  {name:"Spellcasting", text:"Cast innate magic using Charisma as your spellcasting ability. Whenever you gain a sorcerer level, you can replace one sorcerer spell you know with another from the sorcerer spell list, of a level you have spell slots for. Make the swap on the Spells tab."},
  {name:"Sorcerous Origin", text:"Innate magical bloodline or source that shapes your powers and grants origin traits."}
];

CLASSES_INFO["Warlock"].features = [
  {name:"Otherworldly Patron", text:"Pact struck with an otherworldly entity granting unique patron spells and features."},
  {name:"Pact Magic", text:"Cast warlock spells using Charisma. All spell slots are of the highest available level and recharge on a short rest. Whenever you gain a warlock level, you can replace one warlock spell you know with another from the warlock spell list, of a level you have spell slots for. Make the swap on the Spells tab."}
];

var ARCANE_FOCUS_CHOICE = {options:[
  {key:"pouch", label:"Component pouch", detail:"Holds the material components your spells need", items:[
    {name:"Component Pouch",qty:1,weight:2,notes:"spellcasting focus, holds material components"}
  ]},
  {key:"focus", label:"Arcane focus", detail:"A crystal, orb, rod, staff, or wand to channel your spells", items:[
    {name:"Arcane Focus",qty:1,weight:1,notes:"spellcasting focus"}
  ]}
]};
var CROSSBOW_OR_SIMPLE_CHOICE = {options:[
  {key:"crossbow", label:"Light crossbow and 20 bolts", detail:"1d8 piercing, range 80/320 ft, loading", items:[
    {name:"Light Crossbow",qty:1,weight:5,notes:"ammunition, loading, two-handed, range 80/320",type:"weapon",damageDice:"1d8",damageType:"Piercing",ability:"dex",proficient:true},
    {name:"Crossbow Bolts",qty:20,weight:0.075,notes:"ammunition"}
  ]},
  {key:"simple", label:"Any simple weapon", detail:"Choose it below (starts as a quarterstaff)", items:[
    {name:"Quarterstaff",qty:1,weight:4,notes:"versatile 1d8",type:"weapon",damageDice:"1d6",damageType:"Bludgeoning",ability:"str",proficient:true,pick:{category:"simple"}}
  ]}
]};
var TWO_DAGGERS = {name:"Dagger", qty:2, weight:1, notes:"finesse, light, thrown 20/60", type:"weapon", damageDice:"1d4", damageType:"Piercing", ability:"finesse", proficient:true};
var SCHOLARS_PACK = {name:"Scholar's Pack", qty:1, weight:10, notes:"backpack, book of lore, ink, quill, 10 sheets of parchment, bag of sand, small knife"};

/* Sorcerer: Sorcerous Origin at level 1. Draconic Bloodline's Resilience
   (+1 HP per sorcerer level, unarmored AC 13 + DEX) is applied by the
   sheet itself; `hpPerLevel` covers the level-1 HP here. Its Dragon
   Ancestor and Draconic come from the feature's `profs`. */
Object.assign(CLASSES_INFO["Sorcerer"], {
  available:true,
  primaryAbility:"cha",
  savingThrows:["con","cha"],
  skillChoices:{count:2, options:["Arcana","Deception","Insight","Intimidation","Persuasion","Religion"]},
  choices:[
    {id:"subclass", kind:"subclass", label:"Sorcerous Origin",
      help:"Where your magic comes from. It shapes your extra features as you level.",
      grants:{
        "Draconic Bloodline":{hpPerLevel:1},
        "Wild Magic":{}
      }}
  ],
  spellcasting:{
    ability:"cha", spellList:"Sorcerer", cantrips:4, spells:2, prepares:false, slots:{1:2},
    spellsLabel:"1st-level spells known",
    spellsHelp:"Sorcerers know a small set of spells and can cast any of them with a slot. You learn one more each level, and can swap one out when you level up."
  },
  equipment:{
    choiceGroups:[
      CROSSBOW_OR_SIMPLE_CHOICE,
      ARCANE_FOCUS_CHOICE,
      {options:[
        {key:"dungeoneer", label:"Dungeoneer's Pack", detail:"Backpack, crowbar, hammer, pitons, torches, rations, waterskin, rope", items:[DUNGEONEERS_PACK]},
        {key:"explorer", label:"Explorer's Pack", detail:"Backpack, bedroll, mess kit, tinderbox, torches, rations, waterskin, rope", items:[EXPLORERS_PACK]}
      ]}
    ],
    fixed:[TWO_DAGGERS]
  }
});

/* Warlock: Otherworldly Patron at level 1. Each patron's expanded spell
   list comes from its subclass data (spellKind "expanded"), and the
   wizard's spell picker offers it; Pact Magic uses `pact` slots (one
   1st-level slot, back on a short rest) instead of regular ones. */
Object.assign(CLASSES_INFO["Warlock"], {
  available:true,
  primaryAbility:"cha",
  savingThrows:["wis","cha"],
  skillChoices:{count:2, options:["Arcana","Deception","History","Intimidation","Investigation","Nature","Religion"]},
  choices:[
    {id:"subclass", kind:"subclass", label:"Otherworldly Patron",
      help:"The being you made your pact with. It grants a feature now and adds a few spells to the list you can learn from."}
  ],
  spellcasting:{
    ability:"cha", spellList:"Warlock", cantrips:2, spells:2, prepares:false, slots:{}, pact:{max:1, slotLevel:1},
    spellsLabel:"1st-level spells known",
    spellsHelp:"You know two warlock spells. Pact Magic gives you one spell slot that comes back on a short rest, so you can cast often across a day."
  },
  equipment:{
    choiceGroups:[
      CROSSBOW_OR_SIMPLE_CHOICE,
      ARCANE_FOCUS_CHOICE,
      {options:[
        {key:"scholar", label:"Scholar's Pack", detail:"Backpack, book of lore, ink, quill, parchment, sand, small knife", items:[SCHOLARS_PACK]},
        {key:"dungeoneer", label:"Dungeoneer's Pack", detail:"Backpack, crowbar, hammer, pitons, torches, rations, waterskin, rope", items:[DUNGEONEERS_PACK]}
      ]}
    ],
    fixed:[
      {name:"Leather", qty:1, weight:10, notes:"light armor", type:"armor", category:"light", baseAC:11},
      {name:"Spear", qty:1, weight:3, notes:"thrown 20/60, versatile 1d8", type:"weapon", damageDice:"1d6", damageType:"Piercing", ability:"str", proficient:true, pick:{category:"simple"}},
      TWO_DAGGERS
    ]
  }
});

CLASSES_INFO["Artificer"].features = [
  {name:"Magical Tinkering", text:"Invest a spark of magic into mundane tiny objects (light, recorded sound, odor, or visual effect)."},
  {name:"Spellcasting", text:"Cast spells by using tools as focuses, with Intelligence as your spellcasting ability. Whenever you gain an artificer level, you can replace one artificer cantrip you know with another from the artificer spell list. Make the swap on the Spells tab."}
];

/* Bard: any three skills and three instruments; College comes at level 3.
   Knows its spells (no preparing). */
Object.assign(CLASSES_INFO["Bard"], {
  available:true,
  primaryAbility:"cha",
  savingThrows:["dex","cha"],
  skillChoices:{count:3, options:SKILLS.map(function(s){ return s[0]; })},
  spellcasting:{
    ability:"cha", spellList:"Bard", cantrips:2, spells:4, prepares:false, slots:{1:2},
    spellsLabel:"1st-level spells known",
    spellsHelp:"Bards know their spells and can cast any of them with a slot. You learn one more each level, and can swap one out when you level up."
  },
  equipment:{
    choiceGroups:[
      {options:[
        {key:"rapier", label:"Rapier", detail:"1d8 piercing, finesse", items:[
          {name:"Rapier",qty:1,weight:2,notes:"finesse",type:"weapon",damageDice:"1d8",damageType:"Piercing",ability:"finesse",proficient:true}
        ]},
        {key:"longsword", label:"Longsword", detail:"1d8 slashing, versatile (1d10)", items:[
          {name:"Longsword",qty:1,weight:3,notes:"versatile 1d10",type:"weapon",damageDice:"1d8",damageType:"Slashing",ability:"str",proficient:true}
        ]},
        {key:"simple", label:"Any simple weapon", detail:"Choose it below (starts as a quarterstaff)", items:[
          {name:"Quarterstaff",qty:1,weight:4,notes:"versatile 1d8",type:"weapon",damageDice:"1d6",damageType:"Bludgeoning",ability:"str",proficient:true,pick:{category:"simple"}}
        ]}
      ]},
      {options:[
        {key:"diplomat", label:"Diplomat's Pack", detail:"Chest, scroll cases, fine clothes, ink, lamp, paper, perfume, sealing wax, soap", items:[DIPLOMATS_PACK]},
        {key:"entertainer", label:"Entertainer's Pack", detail:"Backpack, bedroll, costumes, candles, rations, waterskin, disguise kit", items:[ENTERTAINERS_PACK]}
      ]},
      {options:[
        {key:"lute", label:"Lute", detail:"The classic bard's instrument", items:[
          {name:"Lute",qty:1,weight:2,notes:"musical instrument"}
        ]},
        {key:"other", label:"Another musical instrument", detail:"Rename it on the sheet to the one you play", items:[
          {name:"Musical Instrument",qty:1,weight:2,notes:"rename to your instrument"}
        ]}
      ]}
    ],
    fixed:[
      {name:"Leather", qty:1, weight:10, notes:"light armor", type:"armor", category:"light", baseAC:11},
      {name:"Dagger", qty:1, weight:1, notes:"finesse, light, thrown 20/60", type:"weapon", damageDice:"1d4", damageType:"Piercing", ability:"finesse", proficient:true}
    ]
  }
});

Object.assign(CLASSES_INFO["Ranger"], {
  available:true,
  primaryAbility:"dex",
  primaryAbilityLabel:"Dexterity and Wisdom",
  savingThrows:["str","dex"],
  skillChoices:{count:3, options:["Animal Handling","Athletics","Insight","Investigation","Nature","Perception","Stealth","Survival"]},
  choices:[],
  equipment:{
    choiceGroups:[
      {options:[
        {key:"scale", label:"Scale mail", detail:"Medium armor, AC 14 + DEX (max 2), disadvantage on Stealth", items:[
          {name:"Scale Mail",qty:1,weight:45,notes:"medium, stealth disadvantage",type:"armor",category:"medium",baseAC:14}
        ]},
        {key:"leather", label:"Leather armor", detail:"Light armor, AC 11 + DEX, quiet", items:[
          {name:"Leather",qty:1,weight:10,notes:"light armor",type:"armor",category:"light",baseAC:11}
        ]}
      ]},
      {options:[
        {key:"shortswords", label:"Two shortswords", detail:"1d6 piercing each, finesse, light (fight with one in each hand)", items:[
          {name:"Shortsword",qty:2,weight:2,notes:"finesse, light",type:"weapon",damageDice:"1d6",damageType:"Piercing",ability:"finesse",proficient:true}
        ]},
        {key:"simple_melee", label:"Two simple melee weapons", detail:"Choose them below (start as two handaxes)", items:[
          {name:"Handaxe",qty:1,weight:2,notes:"light, thrown 20/60",type:"weapon",damageDice:"1d6",damageType:"Slashing",ability:"str",proficient:true,pick:{category:"simple", melee:true}},
          {name:"Handaxe",qty:1,weight:2,notes:"light, thrown 20/60",type:"weapon",damageDice:"1d6",damageType:"Slashing",ability:"str",proficient:true,pick:{category:"simple", melee:true}}
        ]}
      ]},
      {options:[
        {key:"dungeoneer", label:"Dungeoneer's Pack", detail:"Backpack, crowbar, hammer, pitons, torches, rations, waterskin, rope", items:[DUNGEONEERS_PACK]},
        {key:"explorer", label:"Explorer's Pack", detail:"Backpack, bedroll, mess kit, tinderbox, torches, rations, waterskin, rope", items:[EXPLORERS_PACK]}
      ]}
    ],
    fixed:[
      {name:"Longbow", qty:1, weight:2, notes:"ammunition, heavy, two-handed, range 150/600", type:"weapon", damageDice:"1d8", damageType:"Piercing", ability:"dex", proficient:true},
      {name:"Arrows", qty:20, weight:0.05, notes:"ammunition, in a quiver"}
    ]
  }
});

/* Artificer (Tasha's): prepares INT modifier + half its level (rounded
   down, at least one) from the artificer list, and gets two 1st-level slots at
   level 1. Infusions start at level 2. */
Object.assign(CLASSES_INFO["Artificer"], {
  available:true,
  primaryAbility:"int",
  savingThrows:["con","int"],
  skillChoices:{count:2, options:["Arcana","History","Investigation","Medicine","Nature","Perception","Sleight of Hand"]},
  spellcasting:{
    ability:"int", spellList:"Artificer", cantrips:2, prepares:true, slots:{1:2},
    spells:function(w){ return preparedAt("Artificer", 1, "", w.abilities); },
    spellsLabel:"Prepared spells",
    spellsHelp:"You know every artificer spell. Each day you prepare a number equal to your Intelligence modifier + half your artificer level, rounded down (at least one). Pick today's here and change them on the Spells tab after a long rest."
  },
  equipment:{
    choiceGroups:[
      {options:[
        {key:"studded", label:"Studded leather armor", detail:"Light armor, AC 12 + DEX", items:[
          {name:"Studded Leather",qty:1,weight:13,notes:"light armor",type:"armor",category:"light",baseAC:12}
        ]},
        {key:"scale", label:"Scale mail", detail:"Medium armor, AC 14 + DEX (max 2), disadvantage on Stealth", items:[
          {name:"Scale Mail",qty:1,weight:45,notes:"medium, stealth disadvantage",type:"armor",category:"medium",baseAC:14}
        ]}
      ]}
    ],
    fixed:[
      {name:"Light Hammer", qty:1, weight:2, notes:"light, thrown 20/60", type:"weapon", damageDice:"1d4", damageType:"Bludgeoning", ability:"str", proficient:true, pick:{category:"simple"}},
      {name:"Dagger", qty:1, weight:1, notes:"finesse, light, thrown 20/60", type:"weapon", damageDice:"1d4", damageType:"Piercing", ability:"finesse", proficient:true, pick:{category:"simple"}},
      {name:"Light Crossbow", qty:1, weight:5, notes:"ammunition, loading, two-handed, range 80/320", type:"weapon", damageDice:"1d8", damageType:"Piercing", ability:"dex", proficient:true},
      {name:"Crossbow Bolts", qty:20, weight:0.075, notes:"ammunition"},
      {name:"Thieves' Tools", qty:1, weight:1, notes:"pick locks and disarm traps"},
      DUNGEONEERS_PACK
    ]
  }
});

/* Gunslinger: Spikael's homebrew class (books/Gunslinger.pdf, firearms and
   rounds in books/gun_1.webp to gun_4.webp). Picks its subclass at level
   1. Its firearm comes from the class's own guns (pick.set). The class
   only knows light armor, so the PDF's scale mail waits for medium armor
   from the race or a feat. */
CLASSES_INFO["Gunslinger"].features = [
  {name:"Gunslinger Subclass", text:"Choose the subclass that best fits your combat style: Marksman, Outlaw, Marshal or Eldritch Gunman. It gives you a feature now and more as you level."},
  {name:"Novice Bulletsmith", text:"You can use your tinker's tools to craft your own ammunition. Spend 2 hours and 2 gold pieces to gather the materials, then craft 20 rounds for your firearm, in any mix of slashing, piercing and bludgeoning rounds. Heavy rounds take twice as long and cost 4 gold pieces instead."}
];
Object.assign(CLASSES_INFO["Gunslinger"], {
  available:true,
  primaryAbility:"dex",
  savingThrows:["dex","cha"],
  skillChoices:{count:3, options:["Deception","History","Insight","Investigation","Perception","Sleight of Hand","Stealth","Survival"]},
  choices:[
    {id:"subclass", kind:"subclass", label:"Gunslinger Subclass",
      help:"Your subclass is the kind of gunslinger you are. It gives you a feature now and more as you level."}
  ],
  equipment:{
    choiceGroups:[
      {options:[
        {key:"leather", label:"Leather armor", detail:"Light armor, AC 11 + DEX", items:[
          {name:"Leather",qty:1,weight:10,notes:"light armor",type:"armor",category:"light",baseAC:11}
        ]},
        {key:"scale", label:"Scale mail", detail:"Medium armor, AC 14 + DEX (max 2), disadvantage on Stealth", requires:"medium", items:[
          {name:"Scale Mail",qty:1,weight:45,notes:"medium, stealth disadvantage",type:"armor",category:"medium",baseAC:14}
        ]}
      ]},
      {options:[
        {key:"dungeoneer", label:"Dungeoneer's Pack", detail:"Backpack, crowbar, hammer, pitons, torches, rations, waterskin, rope", items:[DUNGEONEERS_PACK]},
        {key:"explorer", label:"Explorer's Pack", detail:"Backpack, bedroll, mess kit, tinderbox, torches, rations, waterskin, rope", items:[EXPLORERS_PACK]}
      ]}
    ],
    fixed:[
      {name:"Pistol", qty:1, weight:5, notes:"ammunition, light (range 100/240)", type:"weapon", damageDice:"2d4", damageType:"Piercing", ability:"dex", proficient:true, firearmSet:"gunslinger", pick:{category:"firearm", set:"gunslinger"}},
      {name:"Dagger", qty:1, weight:1, notes:"simple weapon, finesse, light, thrown 20/60", type:"weapon", damageDice:"1d4", damageType:"Piercing", ability:"finesse", proficient:true, pick:{category:"simple"}},
      {name:"Tinker's Tools", qty:1, weight:10, notes:"craft your ammunition (Novice Bulletsmith)"}
    ]
  }
});

/* ---------------- Standard SRD proficiencies by class ----------------
   Used by the Information tab to show a quick, non-editable readout of
   what each class grants. Kept separate from CLASSES_INFO so it can cover
   every class without disturbing the wizard-only fields above. */
export var CLASS_PROFICIENCIES = {
  "Artificer": {
    armor:["Light armor","Medium armor","Shields"],
    weapons:["Simple weapons"],
    tools:["Thieves' tools","Tinker's tools","One type of artisan's tools"],
    savingThrows:["con","int"]
  },
  "Barbarian": {
    armor:["Light armor","Medium armor","Shields"],
    weapons:["Simple weapons","Martial weapons"],
    tools:[],
    savingThrows:["str","con"]
  },
  "Bard": {
    armor:["Light armor"],
    weapons:["Simple weapons","Hand crossbows","Longswords","Rapiers","Shortswords"],
    tools:["Three musical instruments of your choice"],
    savingThrows:["dex","cha"]
  },
  "Cleric": {
    armor:["Light armor","Medium armor","Shields"],
    weapons:["Simple weapons"],
    tools:[],
    savingThrows:["wis","cha"]
  },
  "Druid": {
    armor:["Light armor","Medium armor","Shields (non-metal)"],
    weapons:["Clubs","Daggers","Darts","Javelins","Maces","Quarterstaffs","Scimitars","Sickles","Slings","Spears"],
    tools:["Herbalism kit"],
    savingThrows:["int","wis"]
  },
  "Fighter": {
    armor:["All armor","Shields"],
    weapons:["Simple weapons","Martial weapons"],
    tools:[],
    savingThrows:["str","con"]
  },
  "Gunslinger": {
    armor:["Light armor"],
    weapons:["Simple weapons","Firearms"],
    tools:["One type of artisan's tools"],
    savingThrows:["dex","cha"]
  },
  "Monk": {
    armor:[],
    weapons:["Simple weapons","Shortswords"],
    tools:["One type of artisan's tools or musical instrument"],
    savingThrows:["str","dex"]
  },
  "Paladin": {
    armor:["All armor","Shields"],
    weapons:["Simple weapons","Martial weapons"],
    tools:[],
    savingThrows:["wis","cha"]
  },
  "Ranger": {
    armor:["Light armor","Medium armor","Shields"],
    weapons:["Simple weapons","Martial weapons"],
    tools:[],
    savingThrows:["str","dex"]
  },
  "Rogue": {
    armor:["Light armor"],
    weapons:["Simple weapons","Hand crossbows","Longswords","Rapiers","Shortswords"],
    tools:["Thieves' tools"],
    savingThrows:["dex","int"]
  },
  "Sorcerer": {
    armor:[],
    weapons:["Daggers","Darts","Slings","Quarterstaffs","Light crossbows"],
    tools:[],
    savingThrows:["con","cha"]
  },
  "Warlock": {
    armor:["Light armor"],
    weapons:["Simple weapons"],
    tools:[],
    savingThrows:["wis","cha"]
  },
  "Wizard": {
    armor:[],
    weapons:["Daggers","Darts","Slings","Quarterstaffs","Light crossbows"],
    tools:[],
    savingThrows:["int","wis"]
  }
};

/* Every tool, by kind, for tool picks (feats, races, backgrounds, class
   features). In data/ so a module can read it while the modules load. */
export var TOOL_GROUPS = {
  "Artisan's tools": ARTISAN_TOOLS,
  "Gaming sets": ["Dice set","Dragonchess set","Playing card set","Three-Dragon Ante set"],
  "Musical instruments": MUSICAL_INSTRUMENTS,
  // Air and space vehicles: a Lyrandar house agent's, a Wildspacer's.
  "Vehicles": ["Vehicles (land)","Vehicles (water)","Vehicles (air)","Vehicles (space)"],
  "Other tools": ["Disguise kit","Forgery kit","Herbalism kit","Navigator's tools","Poisoner's kit","Thieves' tools"]
};
