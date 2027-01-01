/* Fighter subclasses: the full feature list for each one, keyed by class
   level. Assembled into SUBCLASSES in ../progression.js; see the comment
   there for the feature fields and flags. */
export var FIGHTER_SUBCLASSES = [
  {name:"Champion", blurb:"Simple, reliable raw power with more critical hits.", features:{
    3:[{name:"Improved Critical", text:"Your weapon attacks score a critical hit on a roll of 19 or 20."}],
    7:[{name:"Remarkable Athlete", text:"Add half your proficiency bonus (rounded up) to any STR, DEX or CON check that doesn't already use your proficiency bonus (already added to those checks, initiative and passive scores). Your running long jump distance also increases by a number of feet equal to your STR modifier.", halfProficiency:{abilities:["str","dex","con"], round:"up"}}],
    10:[{name:"Additional Fighting Style", text:"Choose a second Fighting Style option from the fighter's list. The level-up asks you to choose, and it's added to your Features tab like your first.", styleChoice:{options:"class"}}],
    15:[{name:"Improved Critical", replaces:"Improved Critical", text:"Your weapon attacks score a critical hit on a roll of 18 to 20 (Superior Critical)."}],
    18:[{name:"Survivor", text:"At the start of each of your turns, if you have no more than half your hit points left (but at least 1), you regain 5 + your CON modifier hit points."}]
  }},
  {name:"Battle Master", blurb:"A tactician with special combat maneuvers.", features:{
    3:[
      {name:"Combat Superiority", text:"You learn three maneuvers (two more at fighter levels 7, 10 and 15, and each time you learn new ones you can also swap one you know, on the Maneuvers card) and have four superiority dice, d8s, regained on a short or long rest (five at level 7, six at level 15). Each maneuver uses one die. The save DC is 8 + proficiency bonus + STR or DEX modifier. The level-up asks you to pick them, and the Maneuvers card on the Features & Feats tab lists them with what they do and your save DC."},
      {name:"Student of War", text:"Gain proficiency with one type of artisan's tools.", profs:{pick:[{kind:"tool", group:"Artisan's tools"}]}}
    ],
    7:[{name:"Know Your Enemy", text:"After at least 1 minute observing or talking with a creature outside combat, the DM tells you whether it is your equal, superior or inferior in two of: STR, DEX or CON score, AC, current hit points, total class levels, or fighter levels."}],
    10:[{name:"Improved Combat Superiority", text:"Your superiority dice become d10s (d12s at level 18)."}],
    15:[{name:"Relentless", text:"When you roll initiative and have no superiority dice left, you regain one."}]
  }},
  {name:"Eldritch Knight", blurb:"Blends martial skill with wizard magic.", casterType:"third", spellAbility:"int", features:{
    3:[
      {name:"Spellcasting", text:"You cast wizard spells with Intelligence, using a third of your fighter level for spell slots. You learn two wizard cantrips (a third at level 10) and three 1st-level wizard spells, two of which must be abjuration or evocation. You learn more as you level, and spells learned at levels 8, 14 and 20 can come from any school. Whenever you gain a fighter level, you can replace one wizard spell you know with another of a level you have spell slots for. It must be abjuration or evocation, unless it replaces one learned at level 3, 8, 14 or 20. Make the swap on the Spells tab."},
      {name:"Weapon Bond", text:"In a 1-hour ritual (it can be during a short rest), bond with a weapon within your reach. You can't be disarmed of it unless you are incapacitated, and if it's on the same plane you can summon it to your hand as a bonus action. You can have up to two bonded weapons but summon only one at a time. Bonding a third breaks one of the other bonds."}
    ],
    7:[{name:"War Magic", remind:{when:"bonus", line:"After you cast a cantrip with your action, one weapon attack"}, text:"When you use your action to cast a cantrip, you can make one weapon attack as a bonus action."}],
    10:[{name:"Eldritch Strike", remind:{when:"always", line:"A hit gives the target disadvantage on its next save against your spell"}, text:"When you hit a creature with a weapon attack, it has disadvantage on the next saving throw it makes against a spell you cast before the end of your next turn."}],
    15:[{name:"Arcane Charge", text:"When you use Action Surge, you can teleport up to 30 feet to an unoccupied space you can see, before or after the extra action."}],
    18:[{name:"War Magic", replaces:"War Magic", remind:{when:"bonus", line:"After you cast a spell with your action, one weapon attack"}, text:"When you use your action to cast a spell (Improved War Magic, any spell rather than only cantrips), you can make one weapon attack as a bonus action."}]
  }},
  {name:"Echo Knight", blurb:"Conjures a duplicate from a parallel timeline to fight alongside you.", features:{
    3:[
      {name:"Manifest Echo", text:"As a bonus action, manifest a translucent gray echo of yourself in an unoccupied space you can see within 15 feet. It lasts until destroyed, dismissed (bonus action), replaced by a new echo, or until you are incapacitated. It has AC 14 + your proficiency bonus, 1 hit point and immunity to all conditions, uses your saving throw bonuses, and is your size. On your turn you can mentally move it up to 30 feet (no action). It is destroyed if it ends your turn more than 30 feet from you. As a bonus action, you can swap places with it for 15 feet of movement. Any attack you make with the Attack action can come from your space or the echo's. When a creature you can see within 5 feet of the echo moves at least 5 feet away from it, you can use your reaction to make an opportunity attack as if you were in the echo's space."},
      {name:"Unleash Incarnation", text:"Whenever you take the Attack action, you can make one additional melee attack from the echo's position. Uses equal to your CON modifier (minimum 1) per long rest."}
    ],
    7:[{name:"Echo Avatar", text:"As an action, transfer your consciousness to your echo for up to 10 minutes (end it at any time, no action required). You see and hear through its senses instead of your own, so you are blinded and deafened, and the echo can be up to 1,000 feet away from you without being destroyed."}],
    10:[{name:"Shadow Martyr", text:"Before an attack roll is made against a creature you can see, you can use your reaction to teleport your echo to an unoccupied space within 5 feet of that creature. The attack is made against the echo instead. Once per short or long rest."}],
    15:[{name:"Reclaim Potential", text:"When an echo of yours is destroyed by taking damage, you can gain 2d6 + your CON modifier temporary hit points, if you don't already have temporary hit points. Uses equal to your CON modifier (minimum 1) per long rest."}],
    18:[{name:"Legion of One", text:"You can use a bonus action to create two echoes with Manifest Echo, and they can coexist (creating a third destroys both). Anything you can do from one echo's position can be done from the other's. When you roll initiative with no uses of Unleash Incarnation left, you regain one."}]
  }},
  {name:"Rune Knight", blurb:"Channels giant magic through runes carved into weapons and armor.", features:{
    3:[
      {name:"Bonus Proficiencies", text:"You gain proficiency with smith's tools and learn to read, write and speak Giant.", grants:{tools:["Smith's tools"]}, profs:{languages:["Giant"]}},
      {name:"Rune Carving", text:"You learn two runes (one more at fighter levels 7, 10 and 15, and each time you gain a fighter level you can swap one you know, on the Runes card). After a long rest, inscribe each rune you know on a different weapon, armor, shield, jewelry or other object you wear or hold: while you wear or hold it you gain the rune's passive benefit, and you can invoke each rune once per short or long rest. Save DC 8 + proficiency bonus + CON modifier. Hill and Storm runes need fighter level 7. The level-up asks you to pick them, and the Runes card on the Features & Feats tab lists them with what they do."},
      {name:"Giant's Might", text:"As a bonus action, for 1 minute: if smaller than Large you become Large (if there's room), you have advantage on STR checks and saves, and once on each of your turns one weapon attack or unarmed strike deals an extra 1d6 damage on a hit. Uses equal to your proficiency bonus per long rest."}
    ],
    7:[{name:"Runic Shield", text:"When another creature you can see within 60 feet is hit by an attack roll, you can use your reaction to force the attacker to reroll the d20 and use the new roll. Uses equal to your proficiency bonus per long rest."}],
    10:[{name:"Great Stature", text:"You grow 3d4 inches taller, and Giant's Might's extra damage becomes 1d8."}],
    15:[{name:"Master of Runes", text:"You can invoke each rune you know twice, rather than once, per short or long rest."}],
    18:[{name:"Runic Juggernaut", text:"Giant's Might's extra damage becomes 1d10, and you can become Huge instead, with your reach increased by 5 feet while you are Huge."}]
  }},
  {name:"Cavalier", blurb:"A mounted warrior who excels at protecting allies and controlling enemies.", features:{
    3:[
      {name:"Bonus Proficiency", text:"Gain proficiency in one of Animal Handling, History, Insight, Performance or Persuasion, or learn one language of your choice.",
        profs:{pick:[{kind:"skillOrLanguage", options:["Animal Handling","History","Insight","Performance","Persuasion"]}]}},
      {name:"Born to the Saddle", text:"Mounting or dismounting costs you only 5 feet of movement, you have advantage on saves to avoid falling off your mount, and if you fall off and drop no more than 10 feet you can land on your feet (unless incapacitated).", advantage:{on:"save", abilities:"all", when:"to avoid falling off your mount"}},
      {name:"Unwavering Mark", text:"When you hit a creature with a melee weapon attack, you mark it until the end of your next turn (ending early if you are incapacitated or die, or someone else marks it). While within 5 feet of you, a marked creature has disadvantage on attack rolls that don't target you. If it deals damage to anyone other than you, you can make a special melee weapon attack against it as a bonus action on your next turn, with advantage, dealing extra damage equal to half your fighter level on a hit. You can make that special attack a number of times equal to your STR or DEX modifier, whichever is higher (minimum 1), per long rest."}
    ],
    7:[{name:"Warding Maneuver", text:"When you or a creature you can see within 5 feet of you is hit by an attack while you wield a melee weapon or shield, you can use your reaction to roll a d8 and add it to the target's AC against that attack. If it still hits, the target has resistance to its damage. Uses equal to your CON modifier (minimum 1) per long rest."}],
    10:[{name:"Hold the Line", remind:{when:"always", line:"Moving within your reach provokes opportunity attacks, and a hit stops the mover"}, text:"Creatures provoke an opportunity attack from you when they move 5 feet or more while within your reach, and a creature you hit with an opportunity attack has its speed reduced to 0 until the end of the current turn."}],
    15:[{name:"Ferocious Charger", text:"If you move at least 10 feet in a straight line right before attacking a creature and hit it, it makes a STR save (DC 8 + proficiency bonus + STR or DEX modifier, whichever is higher) or is knocked prone. Once on each of your turns."}],
    18:[{name:"Vigilant Defender", remind:{when:"reaction", line:"One extra opportunity attack on each other creature's turn"}, text:"In combat you get a special reaction that you can take once on every creature's turn except yours. You can only use it to make an opportunity attack, and not on a turn where you use your normal reaction."}]
  }},
  {name:"Samurai", blurb:"A disciplined warrior whose unyielding will powers devastating strikes.", features:{
    3:[
      {name:"Bonus Proficiency", text:"Gain proficiency in History, Insight, Performance or Persuasion (your choice), or learn one language of your choice.",
        profs:{pick:[{kind:"skillOrLanguage", options:["History","Insight","Performance","Persuasion"]}]}},
      {name:"Fighting Spirit", text:"As a bonus action, give yourself advantage on weapon attack rolls until the end of the current turn and gain 5 temporary hit points (10 at level 10, 15 at level 15). Three uses per long rest."}
    ],
    7:[{name:"Elegant Courtier", text:"Add your WIS modifier to CHA (Persuasion) checks. You also gain proficiency in Wisdom saving throws, or in Intelligence or Charisma saves (your choice) if you already have Wisdom.", skillBonus:{skill:"Persuasion", ability:"wis"}, profs:{pick:[{kind:"save", options:["wis"], fallback:["int","cha"]}]}}],
    10:[{name:"Tireless Spirit", text:"When you roll initiative and have no uses of Fighting Spirit left, you regain one."}],
    15:[{name:"Rapid Strike", remind:{when:"always", line:"Once per turn, give up advantage on an attack to make one more attack at that target"}, text:"If you take the Attack action and have advantage on an attack roll against a target, you can forgo that advantage to make an additional weapon attack against the same target as part of the same action. Once per turn."}],
    18:[{name:"Strength Before Death", text:"When damage reduces you to 0 hit points but doesn't kill you outright, you can use your reaction to delay falling unconscious and immediately take an extra turn, interrupting the current one. During it, taking damage still causes death saving throw failures and three failures still kill you. When the extra turn ends, you fall unconscious if you still have 0 hit points. Once per long rest."}]
  }},
  {name:"Arcane Archer", blurb:"Weaves elven magic into arrows for spectacular, magical trick shots.", features:{
    3:[
      {name:"Arcane Archer Lore", text:"You gain proficiency in Arcana or Nature (your choice), and you learn the Prestidigitation or Druidcraft cantrip.", profs:{pick:[{kind:"skill", options:["Arcana","Nature"]}, {kind:"spell", level:0, options:["Prestidigitation","Druidcraft"]}]}},
      {name:"Arcane Shot", text:"You learn two Arcane Shot options (one more at fighter levels 7, 10, 15 and 18, and each time you learn one you can swap one you know, on the Arcane Shots card). Once per turn, when you fire an arrow from a shortbow or longbow as part of the Attack action, you can apply one option, deciding after the hit unless the option involves no attack roll. You have two uses, regained on a short or long rest. Save DC 8 + proficiency bonus + INT modifier. Their extra damage doubles at fighter level 18. The level-up asks you to pick them, and the Arcane Shots card on the Features & Feats tab lists them with what they do."}
    ],
    7:[
      {name:"Magic Arrow", text:"Whenever you fire a nonmagical arrow from a shortbow or longbow, you can make it magical for overcoming resistance and immunity. The magic fades right after it hits or misses."},
      {name:"Curving Shot", text:"When you miss with an attack using a magic arrow, you can use a bonus action to reroll the attack against a different target within 60 feet of the original target."}
    ],
    15:[{name:"Ever-Ready Shot", text:"When you roll initiative and have no uses of Arcane Shot left, you regain one use."}]
  }},
  {name:"Psi Warrior", blurb:"Augments physical might with psionic power to shield allies and hurl foes.", features:{
    3:[
      {name:"Psionic Power", text:"You have Psionic Energy dice equal to twice your proficiency bonus. The die is a d6 (d8 at level 5, d10 at 11, d12 at 17). You regain all of them on a long rest, and as a bonus action you can regain one, which you can't do again until you finish a short or long rest. Protective Field: when you or a creature you can see within 30 feet takes damage, use your reaction and expend one die to reduce the damage by the roll + your INT modifier (minimum 1). Psionic Strike: once on each of your turns, right after you hit a target within 30 feet with a weapon attack, expend one die to deal extra force damage equal to the roll + your INT modifier. Telekinetic Movement: as an action, move one Large or smaller object, or one willing creature other than you, within 30 feet up to 30 feet to an unoccupied space you can see (a Tiny object can go to or from your hand). Once per short or long rest, or expend a die to use it again."}
    ],
    7:[{name:"Telekinetic Adept", text:"Psi-Powered Leap: as a bonus action, gain a flying speed of twice your walking speed until the end of the turn. Once per short or long rest, or expend a Psionic Energy die to use it again. Telekinetic Thrust: when you deal damage with Psionic Strike, the target makes a STR save (DC 8 + proficiency bonus + INT modifier) or you knock it prone or move it up to 10 feet horizontally.", saveDc:{save:"str", ability:"int"}, speeds:[{type:"fly", value:"2walk", when:"Psi-Powered Leap, until end of turn"}]}],
    10:[{name:"Guarded Mind", text:"You have resistance to psychic damage. If you start your turn charmed or frightened, you can expend a Psionic Energy die to end every effect on you causing those conditions.", resist:["psychic"]}],
    15:[{name:"Bulwark of Force", text:"As a bonus action, choose up to your INT modifier (minimum 1) creatures within 30 feet, including yourself. Each has half cover for 1 minute or until you are incapacitated. Once per long rest, or expend a Psionic Energy die to use it again."}],
    18:[{name:"Telekinetic Master", text:"You learn Telekinesis and can cast it without a spell slot or components (INT is your spellcasting ability for it). On each of your turns while concentrating on it, including the turn you cast it, you can make one weapon attack as a bonus action. Once per long rest, or expend a Psionic Energy die to use it again.", spells:["Telekinesis"], spellKind:"known", spellLabel:"Free 1/long rest", spellCost:{resource:"psionic_energy_dice", amount:1, label:"1 Psionic Energy Die", short:"1 die"}, spellTip:"Telekinetic Master: cast it without a spell slot or components once per long rest, or expend a Psionic Energy die to cast it again.", spellAbility:"int"}]
  }},
  {name:"Banneret (Purple Dragon Knight)", blurb:"A knight-commander whose rallying cries heal and inspire allies.", features:{
    3:[{name:"Rallying Cry", text:"When you use Second Wind, choose up to three allies within 60 feet that can see or hear you. Each regains hit points equal to your fighter level."}],
    7:[{name:"Royal Envoy", text:"You gain proficiency in Persuasion, or if you already have it, in one of Animal Handling, Insight, Intimidation or Performance (your choice). Your proficiency bonus is doubled for any Persuasion check.", skillDouble:"Persuasion",
      profs:{expertise:["Persuasion"], pick:[{kind:"skill", options:["Persuasion"], fallback:["Animal Handling","Insight","Intimidation","Performance"]}]}}],
    10:[{name:"Inspiring Surge", text:"When you use Action Surge, choose one ally within 60 feet that can see or hear you. It can use its reaction to make one melee or ranged weapon attack. From level 18 you can choose two allies."}],
    15:[{name:"Bulwark", text:"When you use Indomitable to reroll an INT, WIS or CHA save and aren't incapacitated, choose one ally within 60 feet that failed its save against the same effect and can see or hear you. It can reroll the save and must use the new roll."}]
  }},
  {name:"Gunslinger", blurb:"A sharpshooter who builds and wields firearms, trading reliability for deadly trick shots.", features:{
    3:[
      {name:"Firearm Proficiency", text:"You are proficient with firearms, so you add your proficiency bonus to attacks made with them. Firearms can jam. If your attack roll with one is equal to or lower than its Misfire score, the attack misses and the weapon stops working until you use an action to repair it. Repairing takes a Tinker's Tools check (DC 8 + the Misfire score). If you fail, the firearm is broken and must be mended outside of combat for a quarter of its cost. A firearm can be fired a number of times equal to its Reload score. After that, you need to spend one attack or action to reload it, with one free hand. Firearms you aren't proficient with have a Misfire score 1 higher.", grants:{weapons:["Firearms"]}},
      {name:"Gunsmith", text:"You are proficient with tinker's tools. You can use them to craft ammunition for half the cost, repair damaged firearms, or design and build new ones (your DM decides how). Some very experimental firearms can only be crafted this way. If your DM allows it, you can convert a fire lance into a firearm of your choice (or two pistols) during a long rest. You can only do this once.", grants:{tools:["Tinker's tools"]}},
      {name:"Adept Marksman", text:"You learn two trick shots of your choice, and one more at fighter levels 7, 10, 15 and 18. Whenever you learn a new one, you can also swap one you know for a different one, on the Trick Shots card. Say which trick shot you are using before you roll the attack, and use only one per attack. The save DC for your trick shots is 8 + your proficiency bonus + your DEX modifier. Trick shots are paid for with grit points, and you have a number of them equal to your WIS modifier (minimum 1). You regain 1 grit point when you roll a natural 20 on an attack with a firearm, or when you land a killing blow with a firearm on a creature of significant threat (your DM decides what counts). You regain all your grit points after a short or long rest. The level-up asks you to pick your trick shots, and the Trick Shots card on the Features & Feats tab lists them and what they do."}
    ],
    7:[{name:"Quickdraw", text:"You add your proficiency bonus to your initiative (already included on your sheet). You can also stow a firearm and draw another one as a single object interaction on your turn.", initiative:"pb"}],
    10:[{name:"Rapid Repair", text:"You can spend a grit point to try to repair a misfired (but not broken) firearm as a bonus action."}],
    15:[{name:"Lightning Reload", text:"You can reload any firearm as a bonus action."}],
    18:[
      {name:"Vicious Intent", text:"Your firearm attacks score a critical hit on a roll of 19 or 20. You also regain a grit point when you roll a 19 or 20 on a d20 attack roll."},
      {name:"Hemorrhaging Critical", text:"When you score a critical hit with a firearm, the target takes extra damage equal to half the damage of that attack at the end of its next turn."}
    ]
  }}
];
