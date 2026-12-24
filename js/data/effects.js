/* ---------------- Temporary effects ----------------
   Features the player switches on for a while, on the Active effects card
   (Vitals tab, only for characters who have one). Switching one on pays
   its cost from the class resources; while it's on, its bonuses show up
   where they apply (AC, speed, saves, skills, senses, attacks). A rest or
   dropping to 0 HP ends them all.

   className / subclass / level: who has it (class level, not total). A
     subclass can be a list (Shadow Step: the 2014 and 2024 Shadow monks).
   edition: only for a class entry on that rules edition ("2014", "2024").
   variant: only for a class entry using that Tasha's feature (Steady Aim).
   race / level: or a race's (character level): [race names].
   cost: {resource, amount}, a resource id from resources.js on the same
     class or race ("bladesong", "ki", "chromatic_warding"); unlimited
     uses cost nothing, and an effect with no cost is free (Shell Defense).
   startLabel / endLabel: the button's words in place of Start / End.
   requires: other effects that must be on first; ending one of those
     ends this too (Awakened Astral Self needs the arms and the visage).
   channel: started from the Channel Divinity list, shown here only while on.
   slotCost: a spell slot of this level can pay instead once the uses are gone
     (`slotAtLeast`: or any higher level).
   slotPick: the player picks a spell slot to pay with (Primeval Awareness).
   replacedBy: a Tasha's feature that replaces it (the entry using that loses it).
   option: {set, name}, only with that class option known (Hunter's picks).
   choose: {placeholder, options}, started by picking one, which is kept
     as the effect's value (Starry Form's constellation, Spirit Totem's spirit).
   keeps: startEffect's value is kept as the effect's value (Revelation in Flesh's list).
   concentration: it needs your concentration as a spell does: starting it
     ends what you were concentrating on, and losing concentration ends it.
   staysUp: dropping to 0 HP doesn't end it (the wildfire spirit).
   staysRest: a short rest doesn't end it (Bastion of Law).
   pointsCost: sorcery points can pay instead once the uses are gone.
   duration: shown on the card.
   hint: what it does, kept short; the card adds the worked-out numbers.
   onlyWhenOn: anyone's, shown only while on and started from elsewhere
     (Vex, from the dice tray after a hit). */
export var TOGGLE_EFFECTS = [
  // Weapon Mastery's Vex (2024): "Hit? Vex" in the tray turns it on; the next
  // attack roll has advantage and uses it up.
  {id:"vex", name:"Vex", onlyWhenOn:true, level:1, duration:"Until your next attack roll, by the end of your next turn", endLabel:"Not needed",
    hint:"Advantage on your next attack roll against the creature you hit. If your next attack is against another creature, end it first."},
  {id:"bladesong", name:"Bladesong", className:"Wizard", subclass:"Bladesinging", level:2,
    cost:{resource:"bladesong", amount:1}, duration:"1 minute", endsIncapacitated:true,
    hint:"Ends early if you are incapacitated, don medium or heavy armor or a shield, or attack with a weapon in two hands."},
  {id:"astral_arms", name:"Arms of the Astral Self", className:"Monk", subclass:"Way of the Astral Self", level:3,
    cost:{resource:"ki", amount:1}, duration:"10 minutes",
    hint:"On arrival, creatures of your choice within 10 ft make a DEX save or take the Arrival damage. The extra reach is on your turn only. Ends early if you are incapacitated."},
  {id:"astral_visage", name:"Visage of the Astral Self", className:"Monk", subclass:"Way of the Astral Self", level:6,
    cost:{resource:"ki", amount:1}, duration:"10 minutes",
    hint:"Astral Sight sees through magical darkness too. Word of the Spirit: speak so only one creature within 60 ft hears you, or be heard within 600 ft."},
  {id:"awakened_astral_self", name:"Awakened Astral Self", className:"Monk", subclass:"Way of the Astral Self", level:17,
    cost:{resource:"ki", amount:5}, duration:"10 minutes", requires:["astral_arms", "astral_visage"],
    hint:"Astral Barrage: when you use Extra Attack, attack three times instead of twice if every attack uses your astral arms."},
  {id:"symbiotic_entity", name:"Symbiotic Entity", className:"Druid", subclass:"Circle of Spores", level:2,
    cost:{resource:"wild_shape", amount:1}, duration:"10 minutes",
    hint:"Ends early when these temporary hit points are gone or you use Wild Shape again."},
  // Wizard: Player's Handbook (p. 116), Xanathar's Guide (p. 59) and
  // Explorer's Guide to Wildemount (p. 185), checked on 5etools' data 2026-10-30.
  {id:"third_eye", name:"The Third Eye", className:"Wizard", subclass:"School of Divination", level:10,
    cost:{resource:"third_eye", amount:1}, duration:"Until a rest", endsIncapacitated:true,
    choose:{placeholder:"Choose a sight...", options:["Darkvision", "Ethereal Sight", "Greater Comprehension", "See Invisibility"]},
    hint:"Action. It ends if you are incapacitated or take a rest."},
  // (The 2024 Diviner's: a bonus action, darkvision 120 ft, See Invisibility as a free spell.)
  {id:"third_eye", name:"The Third Eye", className:"Wizard", subclass:"Diviner", level:10,
    cost:{resource:"third_eye", amount:1}, duration:"Until a rest",
    choose:{placeholder:"Choose a benefit...", options:["Darkvision", "Greater Comprehension", "See Invisibility"]},
    hint:"Bonus action. It ends when you start a short or long rest."},
  {id:"arcane_deflection", name:"Arcane Deflection", className:"Wizard", subclass:"War Magic", level:2, duration:"Until the end of your next turn", startLabel:"Deflect",
    hint:"Reaction when you are hit by an attack. A failed save offers +4 in the dice tray."},
  // Order of Scribes (Tasha's Cauldron): the book's mind, until dismissed.
  {id:"manifest_mind", name:"Manifest Mind", className:"Wizard", subclass:"Order of Scribes", level:6,
    cost:{resource:"manifest_mind", amount:1}, slotCost:1, slotAtLeast:true, duration:"Until dismissed", staysUp:true, staysRest:true,
    startLabel:"Manifest", endLabel:"Dismiss",
    hint:"Bonus action. It ends if it's more than 300 ft from you or someone casts Dispel Magic on it. Any spell slot pays once the use is gone."},
  {id:"adjust_density", name:"Adjust Density", className:"Wizard", subclass:"Graviturgy Magic", level:2, concentration:true, duration:"1 minute",
    choose:{placeholder:"Halve or double...", options:["Halved", "Doubled"]},
    hint:"Action, on a creature or object you can see within 30 ft, with your concentration as if on a spell."},
  {id:"event_horizon", name:"Event Horizon", className:"Wizard", subclass:"Graviturgy Magic", level:14, concentration:true,
    cost:{resource:"event_horizon", amount:1}, slotCost:3, slotAtLeast:true, duration:"1 minute",
    hint:"Action, with your concentration as if on a spell. A 3rd-level or higher slot pays once the use is gone."},
  // Warlock: Player's Handbook (pp. 108-109), Xanathar's Guide (p. 55),
  // Tasha's Cauldron (pp. 72-73) and Van Richten's Guide (p. 30), checked on
  // 5etools' data 2026-10-30.
  {id:"hexblades_curse", name:"Hexblade's Curse", className:"Warlock", subclass:"The Hexblade", level:1,
    cost:{resource:"hexblades_curse", amount:1}, duration:"1 minute", endsIncapacitated:true,
    hint:"Bonus action, on a creature you can see within 30 ft. It ends early if the target dies, you die or you are incapacitated."},
  {id:"misty_escape", name:"Misty Escape", className:"Warlock", subclass:"The Archfey", level:6,
    cost:{resource:"misty_escape", amount:1}, duration:"Until your next turn",
    hint:"Reaction when you take damage: you also teleport up to 60 ft to a space you can see."},
  {id:"entropic_ward", name:"Entropic Ward", className:"Warlock", subclass:"The Great Old One", level:6,
    cost:{resource:"entropic_ward", amount:1}, duration:"Until the end of your next turn", startLabel:"Ward",
    hint:"Reaction when a creature makes an attack roll against you."},
  {id:"tentacle_of_the_deeps", name:"Tentacle of the Deeps", className:"Warlock", subclass:"The Fathomless", level:1,
    cost:{resource:"tentacle_of_the_deeps", amount:1}, duration:"1 minute", startLabel:"Summon", endLabel:"Dismiss",
    hint:"Bonus action: 10 ft long, at a point you can see within 60 ft. Attack a creature within 10 ft of it."},
  {id:"elemental_flight", name:"Elemental Gift: flight", className:"Warlock", subclass:"The Genie", level:6,
    cost:{resource:"elemental_gift_flight", amount:1}, duration:"10 minutes", hint:"Bonus action."},
  {id:"bottled_respite", name:"Bottled Respite", className:"Warlock", subclass:"The Genie", level:1,
    cost:{resource:"bottled_respite", amount:1}, duration:"Until you leave", startLabel:"Enter", endLabel:"Leave",
    hint:"Action. A bonus action takes you out. You also leave if you die or the vessel is destroyed."},
  {id:"form_of_dread", name:"Form of Dread", className:"Warlock", subclass:"The Undead", level:1,
    cost:{resource:"form_of_dread", amount:1}, duration:"1 minute",
    hint:"Bonus action: 1d10 + your warlock level temporary hit points as you transform."},
  {id:"spirit_projection", name:"Spirit Projection", className:"Warlock", subclass:"The Undead", level:14, concentration:true,
    cost:{resource:"spirit_projection", amount:1}, duration:"1 hour",
    hint:"Action, with your concentration as if on a spell. When it ends, your spirit returns to your body, or your body teleports to your spirit."},
  // Sorcerer: Player's Handbook (pp. 102-103), Xanathar's Guide (pp. 50-51),
  // Tasha's Cauldron (pp. 66-68) and Dragonlance (p. 35), checked on
  // 5etools' data 2026-10-30.
  // The 2024 sorcerer (pp. 140 to 148).
  {id:"innate_sorcery", name:"Innate Sorcery", className:"Sorcerer", edition:"2024", level:1, cost:{resource:"innate_sorcery", amount:1}, pointsCost:2, pointsFrom:7, duration:"1 minute",
    hint:"Bonus action. On the Spellcasting card: +1 to your sorcerer spell save DC, advantage on sorcerer spell attacks."},
  {id:"dragon_wings", name:"Dragon Wings", className:"Sorcerer", subclass:"Draconic Sorcery", level:14, cost:{resource:"dragon_wings", amount:1}, pointsCost:3, duration:"1 hour",
    hint:"Bonus action. You can dismiss them at any time. Once the use is gone, 3 sorcery points pay."},
  {id:"elemental_affinity", name:"Elemental Affinity", className:"Sorcerer", subclass:"Draconic Bloodline", level:6,
    cost:{resource:"sorcery_points", amount:1}, duration:"1 hour",
    hint:"When you cast a spell that deals your ancestry's damage type."},
  {id:"dragon_wings", name:"Dragon Wings", className:"Sorcerer", subclass:"Draconic Bloodline", level:14, duration:"Until you dismiss them",
    hint:"Bonus action. Dismiss them as a bonus action."},
  {id:"draconic_presence", name:"Draconic Presence", className:"Sorcerer", subclass:"Draconic Bloodline", level:18, concentration:true,
    cost:{resource:"sorcery_points", amount:5}, duration:"1 minute",
    choose:{placeholder:"Awe or fear...", options:["Awe", "Fear"]},
    hint:"Action, with your concentration as if on a spell."},
  {id:"tides_of_chaos", name:"Tides of Chaos", className:"Sorcerer", subclass:["Wild Magic", "Wild Magic Sorcery"], level:1,
    cost:{resource:"tides_of_chaos", amount:1}, duration:"Your next d20", startLabel:"Use",
    hint:"It comes back on a long rest, or when you roll on the surge table."},
  {id:"trance_of_order", name:"Trance of Order", className:"Sorcerer", subclass:["Clockwork Soul", "Clockwork Sorcery"], level:14,
    cost:{resource:"trance_of_order", amount:1}, pointsCost:5, duration:"1 minute",
    hint:"Bonus action. Once the use is gone, 5 sorcery points pay."},
  {id:"bastion_of_law", name:"Bastion of Law", className:"Sorcerer", subclass:["Clockwork Soul", "Clockwork Sorcery"], level:6, channel:true, staysUp:true, staysRest:true, duration:"Until a long rest",
    hint:"The warded creature spends the dice when it takes damage."},
  {id:"telepathic_speech", name:"Telepathic Speech", className:"Sorcerer", subclass:["Aberrant Mind", "Aberrant Sorcery"], level:1, duration:"1 minute per sorcerer level", endsIncapacitated:true,
    hint:"Bonus action, with a creature you can see within 30 ft. A new connection ends the last."},
  {id:"revelation_in_flesh", name:"Revelation in Flesh", className:"Sorcerer", subclass:["Aberrant Mind", "Aberrant Sorcery"], level:14, duration:"10 minutes", startLabel:"Transform", keeps:true,
    hint:"Bonus action: one benefit for each sorcery point you spend."},
  {id:"otherworldly_wings", name:"Otherworldly Wings", className:"Sorcerer", subclass:"Divine Soul", level:14, duration:"Until you dismiss them", endsIncapacitated:true,
    hint:"Bonus action. They last until you are incapacitated, die or dismiss them."},
  {id:"umbral_form", name:"Umbral Form", className:"Sorcerer", subclass:"Shadow Magic", level:18,
    cost:{resource:"sorcery_points", amount:6}, duration:"1 minute", endsIncapacitated:true,
    hint:"Bonus action. A bonus action dismisses it."},
  {id:"wind_soul_shared", name:"Wind Soul: shared flight", className:"Sorcerer", subclass:"Storm Sorcery", level:18,
    cost:{resource:"wind_soul", amount:1}, duration:"1 hour",
    hint:"Action. Once per short or long rest."},
  {id:"lunar_light", name:"Lunar Empowerment: light", className:"Sorcerer", subclass:"Lunar Sorcery", level:14, duration:"Until you douse it", startLabel:"Shine", endLabel:"Douse",
    hint:"Bonus action, in the Full Moon."},
  // Player's Handbook (p. 54) and Xanathar's Guide (pp. 14-16), checked on
  // 5etools' data 2026-10-30.
  // The 2024 college of Glamour (p. 65), under the same ids.
  {id:"mantle_of_majesty", name:"Mantle of Majesty", className:"Bard", subclass:"College of Glamour (2024)", level:6, concentration:true,
    cost:{resource:"mantle_of_majesty", amount:1}, slotCost:3, slotAtLeast:true, duration:"1 minute",
    hint:"Bonus action, with your concentration as if on a spell. It ends if your concentration does."},
  {id:"unbreakable_majesty", name:"Unbreakable Majesty", className:"Bard", subclass:"College of Glamour (2024)", level:14,
    cost:{resource:"unbreakable_majesty", amount:1}, duration:"1 minute", endsIncapacitated:true,
    hint:"Bonus action. Ends early if you are incapacitated."},
  {id:"countercharm", name:"Countercharm", className:"Bard", edition:"2014", level:6, duration:"Until the end of your next turn", endsIncapacitated:true,
    hint:"Action: a performance. It ends early if you are incapacitated or silenced, or if you stop it. Friends within 30 ft have to hear you."},
  {id:"defensive_flourish", name:"Defensive Flourish", className:"Bard", subclass:"College of Swords", level:3, channel:true, duration:"Until the start of your next turn",
    hint:"From a Blade Flourish."},
  {id:"mantle_of_majesty", name:"Mantle of Majesty", className:"Bard", subclass:"College of Glamour", level:6, concentration:true,
    cost:{resource:"mantle_of_majesty", amount:1}, duration:"1 minute",
    hint:"Bonus action, with your concentration as if on a spell. It ends if your concentration does."},
  {id:"unbreakable_majesty", name:"Unbreakable Majesty", className:"Bard", subclass:"College of Glamour", level:14,
    cost:{resource:"unbreakable_majesty", amount:1}, duration:"1 minute", endsIncapacitated:true,
    hint:"Bonus action. Ends early if you are incapacitated."},
  {id:"shadow_disguise", name:"Stolen Shadow", className:"Bard", subclass:"College of Whispers", level:6, duration:"1 hour", startLabel:"Wear it", endLabel:"End",
    hint:"Action: use a shadow from Mantle of Whispers to look like the dead person. A bonus action ends it."},
  // Tasha's Cauldron (pp. 36-39), checked on 5etools' data 2026-10-30.
  {id:"spreading_spores", name:"Spreading Spores", className:"Druid", subclass:"Circle of Spores", level:10,
    duration:"1 minute", requires:["symbiotic_entity"], startLabel:"Hurl",
    hint:"Bonus action: a 10-foot cube within 30 ft. It ends early if you hurl it again, dismiss it as a bonus action or Symbiotic Entity ends."},
  // The 2024 circles (Player's Handbook 2024, pp. 85 to 88).
  {id:"starry_form", name:"Starry Form", className:"Druid", subclass:"Circle of the Stars (2024)", level:3,
    cost:{resource:"wild_shape", amount:1}, duration:"10 minutes", endsIncapacitated:true,
    choose:{placeholder:"Choose a constellation...", options:["Archer", "Chalice", "Dragon"]},
    hint:"Bonus action instead of a beast form. You keep your statistics and shed bright light for 10 ft and dim light for 10 ft more. It ends early if you dismiss it or are incapacitated."},
  {id:"wrath_of_the_sea", name:"Wrath of the Sea", className:"Druid", subclass:"Circle of the Sea", level:3,
    cost:{resource:"wild_shape", amount:1}, duration:"10 minutes", endsIncapacitated:true,
    hint:"Bonus action. It ends early if you dismiss it or use it again."},
  {id:"natures_sanctuary", name:"Nature's Sanctuary", className:"Druid", subclass:"Circle of the Land (2024)", level:14,
    cost:{resource:"wild_shape", amount:1}, duration:"1 minute", endsIncapacitated:true,
    hint:"A Magic action, on a 15-foot cube within 120 feet. A bonus action moves it up to 60 feet."},
  {id:"starry_form", name:"Starry Form", className:"Druid", subclass:"Circle of Stars", level:2,
    cost:{resource:"wild_shape", amount:1}, duration:"10 minutes", endsIncapacitated:true,
    choose:{placeholder:"Choose a constellation...", options:["Archer", "Chalice", "Dragon"]},
    hint:"Bonus action instead of a beast form. You keep your statistics and shed bright light for 10 ft and dim light for 10 ft more. It ends early if you dismiss it or are incapacitated."},
  {id:"wildfire_spirit", name:"Wildfire Spirit", className:"Druid", subclass:"Circle of Wildfire", level:2,
    cost:{resource:"wild_shape", amount:1}, duration:"1 hour", staysUp:true, startLabel:"Summon", endLabel:"Dismiss",
    hint:"Action instead of a beast form, within 30 ft. It ends early at 0 hit points, if you summon it again or if you die. Its stats are on the Companions tab."},
  // Xanathar's Guide (pp. 22-23), checked on 5etools' data 2026-10-30.
  {id:"hearth_of_moonlight", name:"Hearth of Moonlight and Shadow", className:"Druid", subclass:"Circle of Dreams", level:6,
    duration:"Until the rest ends",
    hint:"At the start of a short or long rest, a 30-ft sphere around a point you touch. Cover blocks it, and it ends if you leave it. Light from open flames in it can't be seen outside."},
  {id:"spirit_totem", name:"Spirit Totem", className:"Druid", subclass:"Circle of the Shepherd", level:2,
    cost:{resource:"spirit_totem", amount:1}, duration:"1 minute", endsIncapacitated:true,
    choose:{placeholder:"Summon a spirit...", options:["Bear", "Hawk", "Unicorn"]},
    hint:"Bonus action: a 30-ft aura around a point within 60 ft. A bonus action moves it up to 60 ft. Ends early if you are incapacitated."},
  // Tal'Dorei Reborn (p. 172), checked on the book's scan 2026-10-30.
  {id:"defile_ground", name:"Defile Ground", className:"Druid", subclass:"Circle of the Blighted", level:2,
    cost:{resource:"defile_ground", amount:1}, duration:"1 minute",
    hint:"Bonus action: centered on a point within 60 ft. A bonus action moves it up to 30 ft. Flying creatures are unaffected."},
  // The Griffon's Saddlebag Book 2 (pp. 214 and 215), checked on the printed
  // page 2026-12-24. Its duration (half the druid level in hours) is worked
  // out on the card. A short rest doesn't end it. Its rules are in
  // js/core/druid.js (startDragonShape, dragonShapeStats).
  {id:"dragon_shape", name:"Dragon Shape", className:"Druid", subclass:"Circle of Dragons", level:2,
    cost:{resource:"wild_shape", amount:1}, duration:"Hours: half your druid level", staysRest:true, endLabel:"Turn back",
    choose:{placeholder:"Choose a type of dragon...", options:[
      {value:"Black", label:"Black (acid)"}, {value:"Blue", label:"Blue (lightning)"}, {value:"Brass", label:"Brass (fire)"},
      {value:"Bronze", label:"Bronze (lightning)"}, {value:"Copper", label:"Copper (acid)"}, {value:"Gold", label:"Gold (fire)"},
      {value:"Green", label:"Green (poison)"}, {value:"Red", label:"Red (fire)"}, {value:"Silver", label:"Silver (cold)"}, {value:"White", label:"White (cold)"}]},
    hint:"Bonus action instead of a beast form. You keep your own statistics. A bonus action turns you back, and so does falling unconscious or dropping to 0 hit points."},
  // Player's Handbook (p. 46), checked on 5etools' data 2026-10-29. With
  // Reckless Abandon (Battlerager 6) it gives temporary HP while raging.
  {id:"reckless_attack", name:"Reckless Attack", className:"Barbarian", level:2, duration:"Until your next turn",
    startLabel:"Attack recklessly",
    hint:"Decide on your first attack of the turn. Attacks against you have advantage until your next turn."},
  // Tasha's Cauldron (p. 44), checked on 5etools' data 2026-10-30.
  {id:"giants_might", name:"Giant's Might", className:"Fighter", subclass:"Rune Knight", level:3,
    cost:{resource:"giants_might", amount:1}, duration:"1 minute",
    hint:"Bonus action. You become Large if there's room, along with what you wear."},
  // Xanathar's Guide (p. 31), checked on 5etools' data 2026-10-30.
  {id:"fighting_spirit", name:"Fighting Spirit", className:"Fighter", subclass:"Samurai", level:3,
    cost:{resource:"fighting_spirit", amount:1}, duration:"Until the end of your turn",
    hint:"Bonus action on your turn."},
  // Ranger (Player's Handbook pp. 91 to 93, Xanathar's Guide pp. 41 to 43,
  // Tasha's Cauldron pp. 56 to 60), checked on 5etools' data 2026-10-30.
  {id:"favored_foe", name:"Favored Foe", className:"Ranger", level:1, concentration:true, variant:"Favored Foe", cost:{resource:"favored_foe", amount:1}, duration:"1 minute",
    startLabel:"Mark", hint:"Needs your concentration, as a spell does."},
  {id:"primeval_awareness", name:"Primeval Awareness", className:"Ranger", edition:"2014", level:3, replacedBy:"Primal Awareness", slotPick:true, duration:"1 minute per slot level",
    startLabel:"Sense", hint:"An action. It doesn't reveal where they are or how many."},
  {id:"hide_in_plain_sight", name:"Hide in Plain Sight", className:"Ranger", edition:"2014", level:10, replacedBy:"Nature's Veil", duration:"Until you move or act",
    startLabel:"Camouflage", endLabel:"Move", hint:"1 minute to make, against a solid surface at least as tall and wide as you."},
  // The 2024 ranger (Player's Handbook 2024, pp. 119 to 126). Hunter's Mark: a
  // free cast first, then the lowest spell slot left.
  {id:"hunters_mark", name:"Hunter's Mark", className:"Ranger", edition:"2024", level:1, concentration:true, cost:{resource:"favored_enemy", amount:1}, slotCost:1, slotAtLeast:true, duration:"1 hour",
    startLabel:"Mark", hint:"A bonus action, on a creature within 90 feet. Needs your concentration. If it drops to 0 hit points, a bonus action moves the mark."},
  {id:"natures_veil", name:"Nature's Veil", className:"Ranger", edition:"2024", level:14, cost:{resource:"natures_veil", amount:1}, duration:"Until the end of your next turn",
    startLabel:"Turn invisible", hint:"A bonus action."},
  {id:"dread_ambusher", name:"Ambusher's Leap", className:"Ranger", subclass:"Gloom Stalker (2024)", level:3, duration:"Your first turn of combat",
    startLabel:"First turn", endLabel:"Done", hint:"Each combat, at the start of your first turn."},
  {id:"dread_ambusher", name:"Dread Ambusher", className:"Ranger", subclass:"Gloom Stalker", level:3, duration:"Your first turn of combat",
    startLabel:"First turn", endLabel:"Done", hint:"Each combat, at the start of your first turn."},
  {id:"multiattack_defense", name:"Multiattack Defense", className:"Ranger", subclass:"Hunter", level:7, option:{set:"defensiveTactics", name:"Multiattack Defense"}, duration:"Rest of this turn",
    startLabel:"Hit", endLabel:"Done", hint:"When a creature hits you with an attack."},
  {id:"slayers_prey", name:"Slayer's Prey", className:"Ranger", subclass:"Monster Slayer", level:3, duration:"Until a rest",
    startLabel:"Mark", hint:"A bonus action, on a creature you can see within 60 feet. Marking another ends it on the first."},
  {id:"writhing_tide", name:"Writhing Tide", className:"Ranger", subclass:"Swarmkeeper", level:7, cost:{resource:"writhing_tide", amount:1}, duration:"1 minute",
    hint:"A bonus action. Ends early if you are incapacitated."},
  // Cleric domains (Player's Handbook pp. 59 to 63, Tasha's Cauldron pp. 32
  // and 34), checked on 5etools' data 2026-10-30.
  {id:"knowledge_of_the_ages", name:"Knowledge of the Ages", className:"Cleric", subclass:"Knowledge Domain", level:2, channel:true, cost:{resource:"channel_divinity", amount:1}, duration:"10 minutes",
    hint:"Already added to that skill."},
  // The 2024 domains (Player's Handbook 2024, pp. 73 to 76), under the same ids.
  {id:"invoke_duplicity", name:"Invoke Duplicity", className:"Cleric", subclass:"Trickery Domain (2024)", level:3, channel:true, cost:{resource:"channel_divinity", amount:1}, duration:"1 minute",
    hint:"A bonus action. Ends early if you dismiss it or are incapacitated."},
  {id:"blessing_of_the_trickster", name:"Blessing of the Trickster", className:"Cleric", subclass:"Trickery Domain (2024)", level:3, duration:"Until your next long rest", staysRest:true, staysUp:true,
    startLabel:"Bless", hint:"A Magic action, on you or a willing creature within 30 feet. Switch it on when that's you."},
  {id:"corona_of_light", name:"Corona of Light", className:"Cleric", subclass:"Light Domain (2024)", level:17, cost:{resource:"corona_of_light", amount:1}, duration:"1 minute",
    hint:"A Magic action. You can dismiss it at any time."},
  {id:"invoke_duplicity", name:"Invoke Duplicity", className:"Cleric", subclass:"Trickery Domain", level:2, concentration:true, channel:true, cost:{resource:"channel_divinity", amount:1}, duration:"1 minute",
    hint:"Needs your concentration, as a spell does."},
  {id:"trickery_cloak", name:"Cloak of Shadows", className:"Cleric", subclass:"Trickery Domain", level:6, channel:true, cost:{resource:"channel_divinity", amount:1}, duration:"Until the end of your next turn",
    hint:"Ends if you attack or cast a spell."},
  {id:"twilight_sanctuary", name:"Twilight Sanctuary", className:"Cleric", subclass:"Twilight Domain", level:2, channel:true, cost:{resource:"channel_divinity", amount:1}, duration:"1 minute", endsIncapacitated:true,
    hint:"Ends early if you are incapacitated or die."},
  {id:"vigilant_blessing", name:"Vigilant Blessing", className:"Cleric", subclass:"Twilight Domain", level:1, duration:"Your next initiative",
    startLabel:"Bless", hint:"An action, on a creature you touch. Switch it on when that's you."},
  {id:"steps_of_night", name:"Steps of Night", className:"Cleric", subclass:"Twilight Domain", level:6, cost:{resource:"steps_of_night", amount:1}, duration:"1 minute",
    hint:"A bonus action, in dim light or darkness."},
  {id:"corona_of_light", name:"Corona of Light", className:"Cleric", subclass:"Light Domain", level:17, duration:"1 minute",
    hint:"An action. You can dismiss it with another action."},
  {id:"emboldening_bond", name:"Emboldening Bond", className:"Cleric", subclass:"Peace Domain", level:1, cost:{resource:"emboldening_bond", amount:1}, duration:"10 minutes",
    startLabel:"Bond", hint:"An action. The d4 is offered after your rolls, once per turn."},
  // Fate Domain (Unearthed Arcana: Wonders of the Multiverse, 2022, pp. 2
  // and 3), checked against the PDF 2026-10-30.
  {id:"ties_that_bind", name:"Ties That Bind", className:"Cleric", subclass:"Fate Domain", level:1, cost:{resource:"ties_that_bind", amount:1}, duration:"1 hour", staysUp:true,
    startLabel:"Bind", hint:"An action, touching a creature or object. To bind something else, end this and bind again."},
  {id:"strands_of_fate", name:"Strands of Fate", className:"Cleric", subclass:"Fate Domain", level:2, concentration:true, channel:true, cost:{resource:"channel_divinity", amount:1}, duration:"1 minute",
    hint:"Needs your concentration, as a spell does."},
  {id:"insightful_striking", name:"Insightful Striking", className:"Cleric", subclass:"Fate Domain", level:6, cost:{resource:"insightful_striking", amount:1}, duration:"Until the end of your next turn",
    choose:{placeholder:"Choose one...", options:["Your next attack roll", "Its next saving throw"]},
    hint:"A bonus action, on a creature you can see within 30 ft."},
  // Paladin oaths (Player's Handbook pp. 85 to 87, Dungeon Master's Guide
  // p. 97, Sword Coast Adventurer's Guide p. 132, Xanathar's Guide pp. 37
  // and 38, Tasha's Cauldron pp. 53 and 54), checked on 5etools' data
  // 2026-10-30. channel: started from the Channel Divinity list, so the
  // card only shows it while it's on.
  {id:"sacred_weapon", name:"Sacred Weapon", className:"Paladin", subclass:"Oath of Devotion", level:3, channel:true, cost:{resource:"channel_divinity", amount:1}, duration:"1 minute",
    hint:"Ends if you drop the weapon or fall unconscious. You can end it on your turn as part of any other action."},
  {id:"vow_of_enmity", name:"Vow of Enmity", className:"Paladin", subclass:"Oath of Vengeance", level:3, channel:true, cost:{resource:"channel_divinity", amount:1}, duration:"1 minute",
    hint:"Ends early if the creature drops to 0 hit points or falls unconscious."},
  {id:"emissary_of_peace", name:"Emissary of Peace", className:"Paladin", subclass:"Oath of Redemption", level:3, channel:true, cost:{resource:"channel_divinity", amount:1}, duration:"10 minutes",
    hint:"Already added to your Persuasion."},
  {id:"peerless_athlete", name:"Peerless Athlete", className:"Paladin", subclass:"Oath of Glory", level:3, channel:true, cost:{resource:"channel_divinity", amount:1}, duration:"10 minutes",
    hint:"The advantage is already on your skills."},
  {id:"watchers_will", name:"Watcher's Will", className:"Paladin", subclass:"Oath of the Watchers", level:3, channel:true, cost:{resource:"channel_divinity", amount:1}, duration:"1 minute",
    hint:"The advantage is already on your saves."},
  {id:"holy_nimbus", name:"Holy Nimbus", className:"Paladin", subclass:"Oath of Devotion", level:20, cost:{resource:"holy_nimbus", amount:1}, duration:"1 minute",
    hint:"An action."},
  {id:"elder_champion", name:"Elder Champion", className:"Paladin", subclass:"Oath of the Ancients", level:20, cost:{resource:"elder_champion", amount:1}, duration:"1 minute",
    hint:"An action."},
  {id:"avenging_angel", name:"Avenging Angel", className:"Paladin", subclass:"Oath of Vengeance", level:20, cost:{resource:"avenging_angel", amount:1}, duration:"1 hour",
    hint:"An action."},
  {id:"invincible_conqueror", name:"Invincible Conqueror", className:"Paladin", subclass:"Oath of Conquest", level:20, cost:{resource:"invincible_conqueror", amount:1}, duration:"1 minute",
    hint:"An action."},
  {id:"dread_lord", name:"Dread Lord", className:"Paladin", subclass:"Oathbreaker", level:20, cost:{resource:"dread_lord", amount:1}, duration:"1 minute",
    hint:"An action. The shadows' attack is a bonus action."},
  {id:"living_legend", name:"Living Legend", className:"Paladin", subclass:"Oath of Glory", level:20, cost:{resource:"living_legend", amount:1}, slotCost:5, duration:"1 minute",
    hint:"A bonus action. The hit and the reroll are offered after those rolls."},
  {id:"exalted_champion", name:"Exalted Champion", className:"Paladin", subclass:"Oath of the Crown", level:20, cost:{resource:"exalted_champion", amount:1}, duration:"1 hour",
    hint:"An action. Ends early if you are incapacitated or die."},
  {id:"mortal_bulwark", name:"Mortal Bulwark", className:"Paladin", subclass:"Oath of the Watchers", level:20, cost:{resource:"mortal_bulwark", amount:1}, slotCost:5, duration:"1 minute",
    hint:"A bonus action."},
  // The 2024 oaths (Player's Handbook 2024, pp. 113 to 116), under the same ids.
  {id:"sacred_weapon", name:"Sacred Weapon", className:"Paladin", subclass:"Oath of Devotion (2024)", level:3, channel:true, cost:{resource:"channel_divinity", amount:1}, duration:"10 minutes",
    hint:"You can end it at any time. It ends if you aren't carrying the weapon."},
  {id:"vow_of_enmity", name:"Vow of Enmity", className:"Paladin", subclass:"Oath of Vengeance (2024)", level:3, channel:true, cost:{resource:"channel_divinity", amount:1}, duration:"1 minute",
    hint:"If the creature drops to 0 hit points, you can move the vow to another creature within 30 feet."},
  {id:"peerless_athlete", name:"Peerless Athlete", className:"Paladin", subclass:"Oath of Glory (2024)", level:3, channel:true, cost:{resource:"channel_divinity", amount:1}, duration:"1 hour",
    hint:"The advantage is already on your skills."},
  {id:"holy_nimbus", name:"Holy Nimbus", className:"Paladin", subclass:"Oath of Devotion (2024)", level:20, cost:{resource:"holy_nimbus", amount:1}, slotCost:5, duration:"10 minutes",
    hint:"A bonus action."},
  {id:"elder_champion", name:"Elder Champion", className:"Paladin", subclass:"Oath of the Ancients (2024)", level:20, cost:{resource:"elder_champion", amount:1}, slotCost:5, duration:"1 minute",
    hint:"A bonus action."},
  {id:"avenging_angel", name:"Avenging Angel", className:"Paladin", subclass:"Oath of Vengeance (2024)", level:20, cost:{resource:"avenging_angel", amount:1}, slotCost:5, duration:"10 minutes",
    hint:"A bonus action."},
  {id:"living_legend", name:"Living Legend", className:"Paladin", subclass:"Oath of Glory (2024)", level:20, cost:{resource:"living_legend", amount:1}, slotCost:5, duration:"10 minutes",
    hint:"A bonus action. The hit and the reroll are offered after those rolls."},
  // Monk (Player's Handbook pp. 76 to 80, Xanathar's Guide p. 34), checked
  // on 5etools' data 2026-10-30.
  {id:"empty_body", name:"Empty Body", className:"Monk", edition:"2014", level:18, cost:{resource:"ki", amount:4}, duration:"1 minute",
    hint:"An action."},
  // The 2024 monk (Player's Handbook 2024, p. 103), checked on 5etools'
  // data 2026-11-03.
  {id:"superior_defense", name:"Superior Defense", className:"Monk", edition:"2024", level:18, cost:{resource:"ki", amount:3}, duration:"1 minute", endsIncapacitated:true,
    hint:"At the start of your turn."},
  {id:"elemental_attunement", name:"Elemental Attunement", className:"Monk", subclass:"Warrior of the Elements", level:3, cost:{resource:"ki", amount:1}, duration:"10 minutes", endsIncapacitated:true,
    startLabel:"Attune", hint:"At the start of your turn."},
  {id:"elemental_epitome", name:"Elemental Epitome", className:"Monk", subclass:"Warrior of the Elements", level:17, duration:"While attuned", requires:["elemental_attunement"],
    choose:{placeholder:"Choose a resistance...", options:["Acid", "Cold", "Fire", "Lightning", "Thunder"]},
    hint:"You can change the damage type at the start of each of your turns."},
  {id:"shadow_cloak", name:"Cloak of Shadows", className:"Monk", subclass:"Warrior of Shadow", level:17, cost:{resource:"ki", amount:3}, duration:"1 minute", endsIncapacitated:true,
    startLabel:"Shroud", endLabel:"Step out",
    hint:"A Magic action, entirely in dim light or darkness. It also ends if you end your turn in bright light."},
  {id:"shadow_step", name:"Shadow Step", className:"Monk", subclass:["Way of Shadow", "Warrior of Shadow"], level:6, duration:"This turn",
    startLabel:"Step", endLabel:"Done",
    hint:"Bonus action, in dim light or darkness: teleport up to 60 feet to another such space. Your next melee attack uses it up."},
  {id:"cloak_of_shadows", name:"Cloak of Shadows", className:"Monk", subclass:"Way of Shadow", level:11, duration:"Until you attack or cast a spell",
    startLabel:"Vanish", endLabel:"Reappear",
    hint:"An action, in dim light or darkness. It also ends in bright light."},
  {id:"agile_parry", name:"Agile Parry", className:"Monk", subclass:"Way of the Kensei", level:3, duration:"Until the start of your next turn",
    startLabel:"Parry",
    hint:"After an unarmed strike in the Attack action, with a melee kensei weapon in hand."},
  // Rogue archetypes (Player's Handbook p. 97, Xanathar's Guide pp. 45 to
  // 48, Tasha's Cauldron pp. 62 to 63), checked on 5etools' data 2026-10-30.
  {id:"assassinate", name:"Assassinate", className:"Rogue", subclass:"Assassin", level:3, duration:"The first round of combat",
    startLabel:"Combat starts", endLabel:"First round over",
    hint:"Only against creatures that haven't taken a turn yet. Any hit against a surprised creature is a critical hit."},
  // The 2024 Assassin's first round (p. 133).
  {id:"assassinate_2024", name:"Assassinate", className:"Rogue", subclass:"Assassin (2024)", level:3, duration:"The first round of combat",
    startLabel:"Combat starts", endLabel:"First round over",
    hint:"Only against creatures that haven't taken a turn yet."},
  {id:"versatile_trickster", name:"Versatile Trickster", className:"Rogue", subclass:"Arcane Trickster", level:13, duration:"Until the end of your turn",
    hint:"Bonus action: pick a creature within 5 feet of your mage hand."},
  {id:"elegant_maneuver", name:"Elegant Maneuver", className:"Rogue", subclass:"Swashbuckler", level:13, duration:"This turn",
    hint:"Bonus action. It's used up by your next Acrobatics or Athletics check."},
  {id:"insightful_fighting", name:"Insightful Fighting", className:"Rogue", subclass:"Inquisitive", level:3, duration:"1 minute",
    startLabel:"Read the target",
    hint:"Bonus action: an Insight check against the target's Deception. Start this when you win it."},
  {id:"ghost_walk", name:"Ghost Walk", className:"Rogue", subclass:"Phantom", level:13,
    cost:{resource:"ghost_walk", amount:1}, duration:"10 minutes",
    hint:"Bonus action. You take 1d10 force damage if you end your turn inside a creature or an object."},
  // Spikael's PRIVATE homebrew (js/data/shadow-stalker.js): remove before publishing.
  {id:"shadow_clone", name:"Shadow clone", className:"Rogue", subclass:"Shadow Stalker", level:3,
    duration:"Until you create a new one or it takes damage", startLabel:"Create a clone", endLabel:"Destroyed",
    hint:"When you make an attack roll, or as a bonus action, in an unoccupied space you can see within 10 feet."},
  {id:"shadow_walk", name:"Shadow Walk", className:"Rogue", subclass:"Shadow Stalker", level:3,
    cost:{resource:"shadow_walk", amount:1}, duration:"Until you take an action or a reaction",
    startLabel:"Become a shadow", endLabel:"Return",
    hint:"An action, in dim light, darkness or next to a wall. Your next action or reaction still happens, then you return."},
  {id:"inside_wound", name:"Inside a wound", className:"Rogue", subclass:"Shadow Stalker", level:9, requires:["shadow_walk"],
    duration:"Until you attack", startLabel:"Enter a wound", endLabel:"Come out",
    hint:"While you are a shadow, move into a creature you damaged."},
  // Tasha's Cauldron (p. 62), checked on 5etools' data 2026-10-29. The
  // advantage goes with the next attack roll, the speed stays 0 until End turn.
  {id:"steady_aim", name:"Steady Aim", className:"Rogue", level:3, variant:"Steady Aim", variantEdition:"2024", duration:"Until the end of your turn",
    startLabel:"Take aim", endLabel:"End turn",
    hint:"Bonus action. Only if you haven't moved this turn."},
  // The Gunslinger class (Spikael's homebrew), level 3: Steady Aim's twin.
  {id:"take_aim", name:"Take Aim", className:"Gunslinger", level:3, duration:"Until the end of your turn",
    startLabel:"Take aim", endLabel:"End turn",
    hint:"Bonus action. Only if you haven't moved this turn."},
  {id:"luck_of_the_draw", name:"Luck of the Draw", className:"Gunslinger", subclass:"Outlaw", level:7, duration:"Until the start of your next turn",
    startLabel:"Roll d4", hint:"Roll at the start of your turn. A 4 turns it on."},
  {id:"duel", name:"Duel", className:"Gunslinger", subclass:"Outlaw", level:18, cost:{resource:"duel", amount:1},
    duration:"Until one of you drops to 0 HP or you move over 30 ft away", startLabel:"Challenge",
    hint:"You both act together on your turn, and its own turns are skipped. Attacks are compared: the higher total succeeds, a tie means both do, and a 20 doesn't guarantee it."},
  {id:"predicted_critical", name:"Predicted Critical", className:"Gunslinger", subclass:"Marksman", level:14,
    cost:{resource:"predicted_critical", amount:1}, duration:"Your next firearm attack", startLabel:"Predict",
    hint:"Before you roll, only for an attack with advantage. The use is spent even if you miss."},
  // Tasha's Cauldron (p. 57), checked on 5etools' data 2026-10-29.
  {id:"natures_veil", name:"Nature's Veil", className:"Ranger", level:10, variant:"Nature's Veil",
    cost:{resource:"natures_veil", amount:1}, duration:"Until the start of your next turn",
    startLabel:"Turn invisible",
    hint:"Bonus action. Everything you're wearing or carrying turns invisible with you."},
  // Race traits (checked against the books' wording on 5etools' data 2026-10-22).
  {id:"shell_defense", name:"Shell Defense", race:["Tortle"], level:1, duration:"Until you come out",
    startLabel:"Withdraw", endLabel:"Come out",
    hint:"Withdrawing takes your action. While in your shell you're prone, you can't take reactions, and your only action is a bonus action to come out."},
  {id:"chromatic_warding", name:"Chromatic Warding", race:["Dragonborn (Chromatic)"], level:5,
    cost:{resource:"chromatic_warding", amount:1}, duration:"1 minute",
    hint:"Takes your action."},
  {id:"raven_queen_resistance", name:"Blessing of the Raven Queen", race:["Shadar-kai"], level:3,
    cost:{resource:"blessing_raven_queen", amount:1}, duration:"Until the start of your next turn",
    hint:"Bonus action: teleport up to 30 feet to an unoccupied space you can see, looking ghostly and translucent until the resistance ends."},
  // The 2024 species (Player's Handbook 2024, pp. 186-197, checked 2026-11-05).
  {id:"celestial_revelation_2024", name:"Celestial Revelation", race:["Aasimar (2024)"], level:3,
    cost:{resource:"celestial_revelation_2024", amount:1}, duration:"1 minute", startLabel:"Transform",
    choose:{placeholder:"Choose a form...", options:["Heavenly Wings", "Inner Radiance", "Necrotic Shroud"]},
    hint:"Bonus action. Once on each of your turns, extra damage equal to your proficiency bonus to one target (necrotic for Necrotic Shroud, else radiant)."},
  {id:"draconic_flight", name:"Draconic Flight", race:["Dragonborn (2024)"], level:5,
    cost:{resource:"draconic_flight", amount:1}, duration:"10 minutes", startLabel:"Sprout wings", endLabel:"Retract",
    hint:"Bonus action. Ends early if you are incapacitated.", endsIncapacitated:true},
  {id:"stonecunning", name:"Stonecunning", race:["Dwarf (2024)"], level:1,
    cost:{resource:"stonecunning", amount:1}, duration:"10 minutes",
    hint:"Bonus action. The tremorsense only works while you're on or touching stone."},
  {id:"large_form", name:"Large Form", race:["Goliath (2024)"], level:5,
    cost:{resource:"large_form", amount:1}, duration:"10 minutes", startLabel:"Grow",
    hint:"Bonus action, if there's room for you to be Large."},
  {id:"sunlight", name:"Sunlight Sensitivity", race:["Dark Elf (Drow)", "Duergar", "Kobold"], level:1, duration:"While in direct sunlight",
    startLabel:"In sunlight", endLabel:"Out of it",
    hint:"Also when your target, or whatever you're trying to see, is in direct sunlight."}
];

/* Path of Wild Magic's Wild Magic table (Tasha's Cauldron, p. 25, checked
   on 5etools' data 2026-10-29): rolled with a d8 when the barbarian enters
   a rage. dice: what its Rage card button rolls; save: the ability of the
   save it asks for (DC 8 + proficiency + CON); temp: temporary HP the
   barbarian gains at once; ac: an AC bonus while the rage lasts. */
export var WILD_SURGES = [
  {n:1, name:"Shadowy tendrils", dice:"1d12", type:"Necrotic", save:"con", temp:"1d12",
    text:"Each creature you choose within 30 feet makes a Constitution save or takes 1d12 necrotic damage. You gain 1d12 temporary hit points."},
  {n:2, name:"Teleport",
    text:"You teleport up to 30 feet to an unoccupied space you can see. Until the rage ends, you can do it again as a bonus action on each of your turns."},
  {n:3, name:"Exploding spirit", dice:"1d6", type:"Force", save:"dex",
    text:"A spirit appears within 5 feet of a creature you choose within 30 feet and explodes at the end of the turn: each creature within 5 feet of it makes a Dexterity save or takes 1d6 force damage. You can summon another as a bonus action on each of your turns."},
  {n:4, name:"Infused weapon",
    text:"A weapon you're holding deals force damage and gains the light and thrown properties (20/60 feet) until the rage ends. If it leaves your hand, it reappears there at the end of the turn."},
  {n:5, name:"Retribution", dice:"1d6", type:"Force",
    text:"Whenever a creature hits you with an attack roll before the rage ends, it takes 1d6 force damage."},
  {n:6, name:"Protective lights", ac:1,
    text:"Until the rage ends you gain +1 AC, and allies within 10 feet of you gain it too."},
  {n:7, name:"Flowers and vines",
    text:"Until the rage ends, the ground within 15 feet of you is difficult terrain for your enemies."},
  {n:8, name:"Bolt of light", dice:"1d6", type:"Radiant", save:"con",
    text:"Another creature you choose within 30 feet makes a Constitution save or takes 1d6 radiant damage and is blinded until the start of your next turn. You can do it again as a bonus action on each of your turns."}
];
