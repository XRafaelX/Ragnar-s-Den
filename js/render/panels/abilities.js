import { save } from "../../core/state.js";
import { fmtMod, mod, computeSave, passivePerception, passiveInvestigation, passiveInsight, getCharacterSenses, computeDarkvision, checkAbility, abilityCheck, skillCheck, saveRollMode, situationalSaveAdvantages, saveAutoFail, escapeHtml, situationalSkillAdvantages, saveNotes, skillNotes } from "../../core/helpers.js";
import { ABILITIES, SKILLS } from "../../data/abilities-skills.js";
import { makeCard, renderAll } from "../sheet.js";
import { makeStatArrowSvg, makeAlertSvg } from "../../ui/svg-icons.js";
import { performRoll, logRoll } from "../../dice/dice.js";
import { rollCheck, rollSave } from "./sheet-rolls.js";
import { abilityScore, abilityScoreDetail } from "../../core/ability-scores.js";

/* "Adv" / "Dis" tag for a check, save or skill that rolls that way. */
function rollTag(roll){
  var tag = document.createElement("span");
  tag.className = "skill-roll-tag " + roll.mode;
  if(roll.mode==="dis") tag.innerHTML = makeAlertSvg() + "Dis";
  else tag.textContent = "Adv";
  tag.title = roll.reason;
  return tag;
}

/* The modifier pill on a save or skill row: a button, so a roll can be
   made from the keyboard too. Its click bubbles up to the row's roll. */
function rollButton(value, label){
  var btn = document.createElement("button");
  btn.type = "button";
  btn.className = "row-mod";
  btn.textContent = fmtMod(value);
  btn.setAttribute("aria-label", "Roll " + label + " (" + fmtMod(value) + ")");
  return btn;
}

/* Clicking anywhere on a save or skill row rolls it, except its checkboxes. */
function onRowRoll(row, roll){
  row.addEventListener("click", function(e){
    if(e.target.closest("input")) return;
    roll();
  });
}

/* ---- Abilities & Skills panel ---- */
export function renderAbilitiesPanel(c){
  var panel = document.createElement("div");
  panel.appendChild(renderAbilityScoresCard(c));
  panel.appendChild(renderSavingThrowsCard(c));
  panel.appendChild(renderSkillsCard(c));
  panel.appendChild(renderPassiveSensesCard(c));
  return panel;
}

/* The six scores: a tap rolls the check, the arrows change the score. */
function renderAbilityScoresCard(c){
  var abCard = makeCard("Ability scores");
  var grid = document.createElement("div");
  grid.className = "abilities-grid";
  ABILITIES.forEach(function(a){
    var key = a[0];
    // The score in effect (an item can raise it); the arrows change the
    // character's own score underneath.
    var detail = abilityScoreDetail(c, key);
    var own = detail.base, score = detail.score;
    var m = mod(score);
    // The box shows the modifier (Arms of the Astral Self can swap WIS in
    // for STR); a check also adds Jack of All Trades and can roll with
    // disadvantage (armor without proficiency).
    var shown = checkAbility(c, key).mod;
    var check = abilityCheck(c, key);
    var box = document.createElement("div");
    box.className = "ability-box";

    var rollArea = document.createElement("div");
    rollArea.className = "ability-roll-area";
    rollArea.title = "Roll " + a[1] + " check (1d20" + fmtMod(check.value) + (check.value!==m ? ": " + check.breakdown : "") + ")" +
      (check.roll.mode!=="none" ? ". " + (check.roll.mode==="dis" ? "Disadvantage: " : "Advantage: ") + check.roll.reason : "");
    rollArea.setAttribute("role", "button");
    rollArea.setAttribute("tabindex", "0");
    rollArea.innerHTML = '<div class="lbl">'+a[1].slice(0,3).toUpperCase()+'</div><div class="mod">'+fmtMod(shown)+'</div>';
    if(check.roll.mode!=="none") rollArea.appendChild(rollTag(check.roll));
    // (A plain ability check never adds the full proficiency bonus.)
    function rollAbilityCheck(){ rollCheck(c, check.value, check.roll.mode, a[1]+" check", key, {proficient: false}); }
    rollArea.addEventListener("click", function(e){
      e.stopPropagation();
      rollAbilityCheck();
    });
    rollArea.addEventListener("keydown", function(e){
      if(e.key === "Enter" || e.key === " "){
        e.preventDefault();
        rollAbilityCheck();
      }
    });
    box.appendChild(rollArea);

    var stepper = document.createElement("div");
    stepper.className = "stat-stepper";

    var downBtn = document.createElement("button");
    downBtn.type = "button";
    downBtn.className = "stat-arrow-btn stat-arrow-down";
    downBtn.title = "Decrease " + a[1] + " (Down arrow)";
    downBtn.setAttribute("aria-label", "Decrease " + a[1]);
    downBtn.innerHTML = makeStatArrowSvg("down");
    downBtn.disabled = own <= 1;
    downBtn.addEventListener("click", function(e){
      e.stopPropagation();
      var cur = Number(c.abilities[key]) || 10;
      if(cur > 1){
        c.abilities[key] = cur - 1;
        save();
        renderAll();
      }
    });

    var val = document.createElement("span");
    val.className = "stat-score-val";
    val.textContent = score;
    val.setAttribute("aria-label", a[1] + " score");
    val.title = a[1] + " score: " + score + (detail.sources.length ? " from " + detail.sources.join(" and ") + " (your own is " + own + ")" : "");
    if(detail.sources.length) val.classList.add("from-item");

    var upBtn = document.createElement("button");
    upBtn.type = "button";
    upBtn.className = "stat-arrow-btn stat-arrow-up";
    upBtn.title = "Increase " + a[1] + " (Up arrow)";
    upBtn.setAttribute("aria-label", "Increase " + a[1]);
    upBtn.innerHTML = makeStatArrowSvg("up");
    upBtn.disabled = own >= 30;
    upBtn.addEventListener("click", function(e){
      e.stopPropagation();
      var cur = Number(c.abilities[key]) || 10;
      if(cur < 30){
        c.abilities[key] = cur + 1;
        save();
        renderAll();
      }
    });

    stepper.appendChild(downBtn);
    stepper.appendChild(val);
    stepper.appendChild(upBtn);
    box.appendChild(stepper);

    grid.appendChild(box);
  });
  abCard.appendChild(grid);
  return abCard;
}

/* Saving throws, with situational advantage and rules to remember. */
function renderSavingThrowsCard(c){
  var saveCard = makeCard("Saving throws");
  var saveRows = document.createElement("div");
  saveRows.className = "save-grid";
  ABILITIES.forEach(function(a){
    var key = a[0];
    var sv = computeSave(c, key);
    var total = sv.value;
    var saveRoll = saveRollMode(c, key);
    var row = document.createElement("div");
    row.className = "list-row save-tile" + (sv.prof ? " is-prof" : "");
    row.title = sv.breakdown;
    var cb = document.createElement("input");
    cb.type="checkbox"; cb.className="prof-pip"; cb.checked = sv.prof;
    cb.title = "Proficient in " + a[1] + " saves";
    cb.setAttribute("aria-label", cb.title);
    // A save a feature makes proficient (Diamond Soul) is locked on;
    // the player's own ticks are left as they are underneath.
    if(sv.grantedBy){ cb.disabled = true; cb.title = "Proficient from " + sv.grantedBy; }
    // Polymorph: the beast's saves stand in for yours (your ticks stay for later).
    if(sv.beast){ cb.disabled = true; cb.title = "In Polymorph you use the " + sv.beast.toLowerCase() + "'s saves"; cb.setAttribute("aria-label", cb.title); }
    cb.addEventListener("change", function(){ c.saveProfs[key]=cb.checked; save(); renderAll(); });
    var name = document.createElement("span");
    name.className = "row-name"; name.textContent = a[1];
    // Paralyzed, Petrified, Stunned or Unconscious: STR and DEX saves fail.
    var fails = saveAutoFail(c, key);
    if(fails){
      row.classList.add("save-fails");
      var failTag = document.createElement("span");
      failTag.className = "skill-roll-tag dis";
      failTag.innerHTML = makeAlertSvg() + "Fails";
      failTag.title = fails + ": fails automatically";
      name.appendChild(failTag);
      name.title = failTag.title;
    } else if(saveRoll.mode!=="none"){ name.appendChild(rollTag(saveRoll)); name.title = saveRoll.reason; }
    row.appendChild(cb); row.appendChild(name); row.appendChild(rollButton(total, a[1] + " save"));
    onRowRoll(row, function(){
      if(fails) logRoll(a[1]+" save", "Fails automatically ("+fails+").");
      else rollSave(c, total, saveRoll.mode, a[1]+" save", key);
    });
    saveRows.appendChild(row);
  });
  saveCard.appendChild(saveRows);
  // Advantage that depends on the situation (Dwarven Resilience against
  // poison): a reminder, since the sheet can't know what you're saving against.
  var situational = [];
  ABILITIES.forEach(function(a){
    situationalSaveAdvantages(c, a[0]).forEach(function(s){
      var line = situational.find(function(x){ return x.name===s.name && x.when===s.when; });
      if(line) line.abilities.push(a[1].slice(0,3).toUpperCase()); else situational.push({name: s.name, when: s.when, abilities: [a[1].slice(0,3).toUpperCase()]});
    });
  });
  if(situational.length){
    var notes = document.createElement("div");
    notes.className = "save-adv-notes";
    var head = document.createElement("p");
    head.className = "save-adv-head";
    head.textContent = "Situational advantage (roll with advantage yourself when it applies):";
    notes.appendChild(head);
    var ul = document.createElement("ul");
    situational.forEach(function(s){
      var li = document.createElement("li");
      var b = document.createElement("b");
      b.textContent = s.name + ": ";
      li.appendChild(b);
      li.appendChild(document.createTextNode((s.abilities.length===6 ? "saves " : s.abilities.join(", ") + " saves ") + s.when + "."));
      ul.appendChild(li);
    });
    notes.appendChild(ul);
    saveCard.appendChild(notes);
  }
  // Rules to remember on some saves (Evasion on DEX saves).
  var reminders = saveNotes(c);
  if(reminders.length) saveCard.appendChild(noteList("Remember:", reminders.map(function(n){ return {name: n.name, text: n.text + "."}; })));
  return saveCard;
}

/* Skills, with proficiency and expertise pips. */
function renderSkillsCard(c){
  var skillCard = makeCard("Skills");
  var legend = document.createElement("span");
  legend.className = "prof-legend";
  legend.innerHTML = '<span><i class="legend-pip"></i>Proficient</span><span><i class="legend-pip exp"></i>Expertise</span>';
  skillCard.querySelector("h3").appendChild(legend);
  var skillRows = document.createElement("div");
  skillRows.className = "skill-list";
  skillRows.style.setProperty("--skill-rows", Math.ceil(SKILLS.length / 2));
  SKILLS.forEach(function(s){
    var name = s[0], ab = s[1];
    var entry = c.skillProfs[name] || {prof:false, expertise:false};
    var check = skillCheck(c, name);
    ab = check.ability || ab; // (Primal Knowledge: Strength while raging.)
    var skillAbility = checkAbility(c, ab);
    var bonus = check.value;
    var row = document.createElement("div");
    row.className = "list-row skill-row" + (entry.expertise ? " is-exp" : entry.prof ? " is-prof" : "");
    var pips = document.createElement("span");
    pips.className = "skill-pips";
    var profCb = document.createElement("input");
    profCb.type="checkbox"; profCb.className="prof-pip";
    profCb.checked = !!entry.prof;
    profCb.title = "Proficient in " + name;
    profCb.setAttribute("aria-label", profCb.title);
    // Expertise needs proficiency: dropping proficiency drops it too.
    profCb.addEventListener("change", function(){ entry.prof = profCb.checked; if(!entry.prof) entry.expertise = false; c.skillProfs[name]=entry; save(); renderAll(); });
    var expCb = document.createElement("input");
    expCb.type="checkbox"; expCb.className="exp-chk";
    expCb.checked = !!entry.expertise;
    expCb.title = "Expertise in " + name;
    expCb.setAttribute("aria-label", expCb.title);
    // ...and ticking expertise ticks proficiency.
    expCb.addEventListener("change", function(){ entry.expertise = expCb.checked; if(entry.expertise) entry.prof = true; c.skillProfs[name]=entry; save(); renderAll(); });
    pips.appendChild(profCb); pips.appendChild(expCb);
    var nameSpan = document.createElement("span");
    nameSpan.className = "row-name"; nameSpan.textContent = name;
    // Stealth with armor's disadvantage (or Dampening Field's advantage),
    // advantage from an effect that's on (Bladesong, the astral visage).
    var roll = check.roll;
    var rollMode = roll.mode;
    if(rollMode!=="none"){
      nameSpan.appendChild(rollTag(roll));
      nameSpan.title = roll.reason;
    } else if(roll.reason) nameSpan.title = roll.reason;   // advantage and disadvantage cancelled
    row.title = check.breakdown;
    var abbr = document.createElement("span");
    abbr.className = "abbr"; abbr.textContent = skillAbility.label.slice(0, 3);
    if(skillAbility.label.length > 3) abbr.title = skillAbility.label;
    row.appendChild(pips); row.appendChild(nameSpan); row.appendChild(abbr); row.appendChild(rollButton(bonus, name));
    onRowRoll(row, function(){ rollCheck(c, bonus, rollMode, name, ab, {proficient: !!entry.prof, skill: name}); });
    skillRows.appendChild(row);
  });
  skillCard.appendChild(skillRows);
  // Advantage on a skill that depends on the situation (Supreme Sneak).
  var skillSits = situationalSkillAdvantages(c);
  if(skillSits.length) skillCard.appendChild(noteList("Situational advantage (roll with advantage yourself when it applies):",
    skillSits.map(function(s){ return {name: s.name, text: s.skills.join(" and ") + " " + s.when + "."}; })));
  // A check that adds more in a situation, with its total (Draconic Lore):
  // the total is a button that rolls that check.
  var skillReminders = skillNotes(c).map(function(n){
    var parts = [];
    n.rolls.forEach(function(r, i){
      var label = r.skill + " (" + n.name + ")";
      var btn = rollButton(r.value, label);
      btn.className = "note-roll";
      btn.setAttribute("aria-label", "Roll " + r.skill + " " + n.when + " (" + fmtMod(r.value) + ")");
      btn.title = "Roll it: " + r.breakdown;
      btn.addEventListener("click", function(){ rollCheck(c, r.value, r.roll.mode, label, r.ability, {proficient: true, skill: r.skill}); });
      parts.push((i ? " and " : "") + r.skill + " is ", btn);
    });
    parts.push(" on checks " + n.when + ".");
    return {name: n.name, parts: parts};
  });
  if(skillReminders.length) skillCard.appendChild(noteList("Remember:", skillReminders));
  return skillCard;
}

/* Passive Perception, Investigation and Insight, and senses. */
function renderPassiveSensesCard(c){
  var passCard = makeCard("Passive senses");
  var passGrid = document.createElement("div");
  passGrid.className = "passives-grid";
  var pPerc = passivePerception(c);
  var pInv = passiveInvestigation(c);
  var pIns = passiveInsight(c);
  var senses = getCharacterSenses(c);

  [
    { label: "Passive Perception", val: pPerc, sub: "WIS ("+fmtMod(mod(abilityScore(c, "wis")))+")" },
    { label: "Passive Investigation", val: pInv, sub: "INT ("+fmtMod(mod(abilityScore(c, "int")))+")" },
    { label: "Passive Insight", val: pIns, sub: "WIS ("+fmtMod(mod(abilityScore(c, "wis")))+")" },
    { label: "Senses", val: senses, sub: computeDarkvision(c).sources.join(", ") || (c.race || "Base race") }
  ].forEach(function(st){
    var box = document.createElement("div");
    box.className = "passive-box";
    var valStyle = typeof st.val === "string" && st.val.length > 8 ? "font-size:15px;line-height:1.3;margin-top:2px;" : "";
    box.innerHTML = '<div class="lbl">' + escapeHtml(st.label) + '</div>' +
      '<div class="val" style="' + valStyle + '">' + escapeHtml(String(st.val)) + '</div>' +
      '<div class="sub">' + escapeHtml(st.sub) + '</div>';
    passGrid.appendChild(box);
  });
  passCard.appendChild(passGrid);
  return passCard;
}

/* A small list of reminders under a card: a lead line, then "Name: text"
   items (the saves card's situational advantage look). An item's `parts`
   (text and elements, such as a roll button) stand in for its text. */
function noteList(lead, items){
  var notes = document.createElement("div");
  notes.className = "save-adv-notes";
  var head = document.createElement("p");
  head.className = "save-adv-head";
  head.textContent = lead;
  notes.appendChild(head);
  var ul = document.createElement("ul");
  items.forEach(function(it){
    var li = document.createElement("li");
    var b = document.createElement("b");
    b.textContent = it.name + ": ";
    li.appendChild(b);
    (it.parts || [it.text]).forEach(function(p){ li.appendChild(typeof p==="string" ? document.createTextNode(p) : p); });
    ul.appendChild(li);
  });
  notes.appendChild(ul);
  return notes;
}

