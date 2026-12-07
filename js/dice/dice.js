import { getActive, save } from "../core/state.js";
import { nowStamp, escapeHtml, fmtMod, clamp } from "../core/helpers.js";
import { playCrit, playFail } from "../ui/sound.js";

/* ---------------- Dice tray & Smooth Animations ---------------- */
var advMode = "none"; // none | adv | dis
var lastRollConfig = null;
var rollAnimationTimers = [];
var toastTimer = null;
var previewDie = 20;      // die shown in the un-rolled preview (the last one rolled)
var rolling = false;      // a roll animation is in flight
var previewPending = false; // Qty/adv changed mid-roll; redraw once it settles
var keptFollow = null;    // a hit's buttons still to use (see keptAfter)
var followOwner = null;   // whose buttons are under the result
var fate = null;          // what can settle the next d20 before it's rolled (setFate)

/* A feature that decides the next d20 before it's rolled (a diviner's
   Portent). The sheet registers {take, strip}: take() uses it up and
   gives {value, note}, or null when nothing is waiting. strip() draws its
   row for the tray (under the Normal / Adv / Dis switch), or null.
   Every single d20 goes through takeFate(), unless the roll says
   fate: false (a d20 that isn't an attack, check or save). */
export function setFate(hooks){ fate = hooks; }
export function takeFate(){ return fate && fate.take ? fate.take() : null; }
export function renderTrayFate(){
  var sub = document.querySelector("#dice-tray .tray-subcontrols");
  if(!sub) return;
  var row = document.getElementById("tray-fate");
  var strip = fate && fate.strip ? fate.strip() : null;
  if(!strip){ if(row) row.remove(); return; }
  if(!row){
    row = document.createElement("div");
    row.id = "tray-fate";
    sub.parentNode.insertBefore(row, sub.nextSibling);
  }
  row.innerHTML = "";
  row.appendChild(strip);
}

export function getDieSvg(die, value){
  var valStr = value != null ? String(value) : "?";
  if(die === 4){
    return '<svg viewBox="0 0 100 100"><polygon class="die-bg" points="50,10 92,84 8,84"/><line class="die-facet" x1="50" y1="10" x2="50" y2="43"/><line class="die-facet" x1="92" y1="84" x2="67" y2="68"/><line class="die-facet" x1="8" y1="84" x2="33" y2="68"/><text class="die-text" x="50" y="61">'+valStr+'</text></svg>';
  }
  if(die === 6){
    return '<svg viewBox="0 0 100 100"><rect class="die-bg" x="12" y="12" width="76" height="76" rx="14"/><rect class="die-facet" x="22" y="22" width="56" height="56" rx="8"/><text class="die-text" x="50" y="52">'+valStr+'</text></svg>';
  }
  if(die === 8){
    return '<svg viewBox="0 0 100 100"><polygon class="die-bg" points="50,8 90,50 50,92 10,50"/><line class="die-facet" x1="50" y1="8" x2="50" y2="92"/><line class="die-facet" x1="10" y1="50" x2="90" y2="50"/><polygon class="die-facet" points="50,26 74,50 50,74 26,50"/><text class="die-text" x="50" y="52">'+valStr+'</text></svg>';
  }
  if(die === 10 || die === 100){
    return '<svg viewBox="0 0 100 100"><polygon class="die-bg" points="50,6 90,40 50,94 10,40"/><line class="die-facet" x1="50" y1="6" x2="50" y2="94"/><polyline class="die-facet" points="10,40 50,56 90,40"/><text class="die-text" x="50" y="47">'+valStr+'</text></svg>';
  }
  if(die === 12){
    return '<svg viewBox="0 0 100 100"><polygon class="die-bg" points="50,8 88,22 95,64 64,94 36,94 5,64 12,22"/><polygon class="die-facet" points="50,30 74,48 65,76 35,76 26,48"/><text class="die-text" x="50" y="53">'+valStr+'</text></svg>';
  }
  // default / d20
  return '<svg viewBox="0 0 100 100"><polygon class="die-bg" points="50,6 88,28 88,72 50,94 12,72 12,28"/><polygon class="die-facet" points="50,22 78,70 22,70"/><line class="die-facet" x1="50" y1="6" x2="50" y2="22"/><line class="die-facet" x1="88" y1="28" x2="78" y2="70"/><line class="die-facet" x1="88" y1="72" x2="50" y2="94"/><line class="die-facet" x1="12" y1="72" x2="50" y2="94"/><line class="die-facet" x1="12" y1="28" x2="22" y2="70"/><text class="die-text" x="50" y="52">'+valStr+'</text></svg>';
}

export function clearRollTimers(){
  rollAnimationTimers.forEach(function(t){
    clearInterval(t);
    clearTimeout(t);
  });
  rollAnimationTimers = [];
}

export function animateNumberCount(el, targetVal, duration){
  var start = 0;
  var startTime = performance.now();
  var animFrame = function(currentTime){
    var progress = Math.min((currentTime - startTime) / duration, 1);
    var ease = 1 - Math.pow(1 - progress, 3);
    var current = Math.round(start + (targetVal - start) * ease);
    el.textContent = current;
    if(progress < 1){
      requestAnimationFrame(animFrame);
    } else {
      el.textContent = targetVal;
    }
  };
  requestAnimationFrame(animFrame);
}

/* The rolled dice as chips, apart from the modifier. With advantage or
   disadvantage both d20s show and the dropped one is struck through. */
function diceChipsHtml(values, modifier, adv, droppedIdx){
  var html = adv !== "none" ? '<span class="rd-adv">' + (adv === "adv" ? "Advantage" : "Disadvantage") + "</span>" : "";
  values.forEach(function(v, i){
    html += i === droppedIdx
      ? '<span class="rd-die rd-dropped" title="Dropped">' + v + "</span>"
      : '<span class="rd-die">' + v + "</span>";
  });
  if(modifier) html += '<span class="rd-mod">' + fmtMod(modifier) + "</span>";
  return '<span class="rd-dice">' + html + "</span>";
}

/* detailHtml: the dice chips and any hint, already escaped (may be empty). */
export function showFloatingToast(die, finalTotal, detailHtml, label, isCrit, isFail){
  var toast = document.getElementById("floating-roll-toast");
  if(!toast) return;
  if(toastTimer){ clearTimeout(toastTimer); toastTimer = null; }

  var titleText = label || ("d" + die + " Roll");
  var dieSvg = getDieSvg(die, finalTotal);

  var badgeHtml = "";
  if(isCrit) badgeHtml = '<span class="crit-badge crit-success">NAT 20</span>';
  else if(isFail) badgeHtml = '<span class="crit-badge crit-fail">NAT 1</span>';

  toast.innerHTML = '<div class="toast-die-mini">' + dieSvg + '</div>' +
    '<div class="toast-info">' +
      '<div class="toast-title"><span>' + escapeHtml(titleText) + '</span>' + badgeHtml + '</div>' +
      '<div class="toast-total">' + finalTotal + '</div>' +
      (detailHtml ? '<div class="toast-detail">' + detailHtml + '</div>' : '') +
    '</div>';

  toast.classList.add("show");
  toast.onclick = function(){
    toast.classList.remove("show");
    openDiceTray();
  };

  toastTimer = setTimeout(function(){
    toast.classList.remove("show");
  }, 3200);
}

/* The Mod box as a whole number within ±50. Typed values bypass the
   stepper clamp, so this normalizes them and writes the result back so
   the box shows what was actually rolled. */
function readTrayMod(){
  var input = document.getElementById("dice-mod");
  var v = clamp(Math.round(Number(input.value)||0), -50, 50);
  input.value = v;
  return v;
}

/* Roll Again / tapping a rolled die. Tray rolls (no label) re-read the
   tray, so Qty / Mod / advantage changed since the last roll apply;
   sheet rolls (Stealth, an attack...) repeat with their own modifier. */
function rollAgain(){
  if(!lastRollConfig) return;
  if(lastRollConfig.label === null) rollFromTray(lastRollConfig.die);
  else performRoll(lastRollConfig.die, lastRollConfig.qty, lastRollConfig.modifier, lastRollConfig.adv, lastRollConfig.label, lastRollConfig.followUp);
}

/* Rolls the die with the tray's current Qty / Mod / advantage settings
   (used by the die buttons and by tapping a preview die). */
function rollFromTray(die){
  var qty = clamp(Number(document.getElementById("dice-qty").value)||1, 1, 20);
  var modv = readTrayMod();
  // Advantage/disadvantage is one roll of two d20s (Qty shows 2 for it),
  // resolved by performRoll as a single d20 with an adv/dis mode.
  if(die === 20 && advMode !== "none") performRoll(20, 1, modv, advMode, null);
  else performRoll(die, qty, modv, "none", null);
}

function syncAdvButtons(){
  [["none","adv-normal"],["adv","adv-adv"],["dis","adv-dis"]].forEach(function(pair){
    var b = document.getElementById(pair[1]);
    if(b) b.classList.toggle("on", advMode === pair[0]);
  });
}

/* Qty and Adv/Dis have to agree: advantage means exactly two dice, so
   choosing it sets Qty to 2, and moving Qty off 2 drops back to Normal. */
function onQtyChanged(){
  var qty = clamp(Number(document.getElementById("dice-qty").value)||1, 1, 20);
  if(advMode !== "none" && qty !== 2){
    advMode = "none";
    syncAdvButtons();
  }
  renderDicePreview();
}

function setAdvMode(mode){
  var wasAdv = advMode !== "none";
  var qtyInput = document.getElementById("dice-qty");
  advMode = mode;
  syncAdvButtons();
  if(mode !== "none"){
    previewDie = 20;
    qtyInput.value = 2;
  } else if(wasAdv && Number(qtyInput.value) === 2){
    qtyInput.value = 1;
  }
  renderDicePreview();
}

/* Lots of dice on the stage are drawn smaller, so the result stays in the tray. */
function fitStage(stage, count){
  stage.classList.toggle("many-dice", count > 6);
}

function markSelectedDie(){
  document.querySelectorAll(".die-btn").forEach(function(btn){
    btn.classList.toggle("selected", Number(btn.getAttribute("data-die")) === previewDie);
  });
}

function makeIdleToken(die, animateIn){
  var wrapper = document.createElement("div");
  wrapper.className = "dice-token-wrapper";
  var token = document.createElement("div");
  token.className = "dice-token idle" + (animateIn ? " pop-in" : "");
  token.dataset.die = String(die);
  token.title = "Tap to roll";
  token.innerHTML = getDieSvg(die, null);
  token.addEventListener("click", function(){ rollFromTray(die); });
  wrapper.appendChild(token);
  return wrapper;
}

/* Draws the un-rolled dice for the current Qty (and advantage, which puts
   two d20s on the table) so the stage always shows what a roll will
   throw. Existing preview dice are kept and only the difference is
   added/removed; anything else on the stage (a previous roll's dice, the
   placeholder) is replaced. The last result below the stage (total,
   detail, Roll Again) is deliberately left alone. Deferred while a roll
   is animating. */
export function renderDicePreview(){
  if(rolling){ previewPending = true; return; }
  previewPending = false;

  var qty = clamp(Number(document.getElementById("dice-qty").value)||1, 1, 20);
  var count = qty;
  var stage = document.getElementById("dice-stage");

  var wrappers = Array.prototype.slice.call(stage.children);
  var reusable = wrappers.length > 0 && wrappers.every(function(w){
    var t = w.querySelector(".dice-token");
    return t && t.classList.contains("idle") && t.dataset.die === String(previewDie);
  });
  if(!reusable){
    stage.innerHTML = "";
    wrappers = [];
  }
  while(wrappers.length > count) stage.removeChild(wrappers.pop());
  while(wrappers.length < count){
    var w = makeIdleToken(previewDie, reusable);
    stage.appendChild(w);
    wrappers.push(w);
  }
  fitStage(stage, count);

  markSelectedDie();
}

/* extra (optional): what happens around the roll, either a followUp
   function or {followUp, adjust}.
   followUp(result) is called once the dice settle (and once before, with
   null, for the toast's hint), returning {lead, hint, options: [{label,
   title, disabled, use}]} or null: what the player can still do with
   this roll (Focused Aim's ki after a missed attack, Magical Guidance's
   reroll after a failed check, critical damage after a natural 20).
   They show under the result in the tray; use() pays for it and returns
   {bonus, log}, and the total grows by the bonus, or {reroll: true, log,
   adv} and the same dice are rolled again (with advantage when adv is
   "adv"), or {silent: true} when it rolled
   something of its own (null when it can't). One per roll, unless the
   option has keep: a hit's damage dice are all rolled (see keptAfter).
   An entry {heading} in options is a line of its own between them ("" for
   just a new line).
   adjust(result) can change the total before it's shown: {total, note}
   (Indomitable Might's Strength score in place of a lower total).
   onResult(result) is told the final result once the dice settle (a
   Relentless Rage save puts the character back on 1 HP when it succeeds).
   result = {total, natural (the d20 kept, or null), values}.
   onTotal(total) is told the total once the dice settle, and again each
   time a follow-up changes it (a bonus, or a reroll: Lucky, Chronal
   Shift), so a concentration save can end or keep the spell. "Roll
   again" leaves it out (a new roll, not one the rules allow). */
export function performRoll(die, qty, modifier, adv, label, extra){
  var followUp = typeof extra==="function" ? extra : (extra && extra.followUp) || null;
  var adjust = extra && typeof extra==="object" ? extra.adjust || null : null;
  var onResult = extra && typeof extra==="object" ? extra.onResult || null : null;
  var onTotal = extra && typeof extra==="object" ? extra.onTotal || null : null;
  lastRollConfig = { die: die, qty: qty, modifier: modifier, adv: adv, label: label, followUp: onTotal ? Object.assign({}, extra, {onTotal: null}) : extra || null };
  // The next d20 is the next thing happening: a hit's buttons are done with.
  if(die === 20) keptFollow = null;
  previewDie = die;
  rolling = true;
  markSelectedDie();
  clearRollTimers();

  // Portent: a number chosen before the roll is the d20 (no second die
  // for advantage or disadvantage: nothing is rolled).
  var fated = die === 20 && qty === 1 && !(extra && typeof extra==="object" && extra.fate === false) ? takeFate() : null;
  var fateNote = fated ? fated.note : "";
  var isAdvDis = (die === 20 && adv !== "none" && qty === 1) && !fated;
  var diceCount = isAdvDis ? 2 : qty;
  var finalValues = [];
  var chosenValue = 0;
  var droppedIdx = -1;
  var isCrit = false;
  var isFail = false;
  var finalTotal = 0;
  var summary = "";
  var showsTotal = false;

  if(isAdvDis){
    var r1 = Math.floor(Math.random() * 20) + 1;
    var r2 = Math.floor(Math.random() * 20) + 1;
    finalValues = [r1, r2];
    var chosenIdx = (adv === "adv") ? (r1 >= r2 ? 0 : 1) : (r1 <= r2 ? 0 : 1);
    droppedIdx = (chosenIdx === 0) ? 1 : 0;
    chosenValue = finalValues[chosenIdx];
    finalTotal = chosenValue + modifier;
    if(chosenValue === 20) isCrit = true;
    if(chosenValue === 1) isFail = true;
    summary = "[" + r1 + ", " + r2 + "] " + (adv === "adv" ? "adv" : "dis") + " → " + chosenValue + (modifier ? " " + fmtMod(modifier) : "");
    showsTotal = true;
  } else {
    var sum = 0;
    for(var i = 0; i < qty; i++){
      var r = fated ? fated.value : Math.floor(Math.random() * die) + 1;
      finalValues.push(r);
      sum += r;
    }
    finalTotal = sum + modifier;
    if(die === 20 && qty === 1){
      if(finalValues[0] === 20) isCrit = true;
      if(finalValues[0] === 1) isFail = true;
    }
    summary = "[" + finalValues.join(", ") + "]" + (modifier ? " " + fmtMod(modifier) : "");
    showsTotal = finalValues.length > 1 || !!modifier;
  }

  var natural = die === 20 && qty === 1 ? (isAdvDis ? chosenValue : finalValues[0]) : null;
  var adjusted = adjust && adjust({total: finalTotal, natural: natural, values: finalValues});
  // "[4] +3 = 7 → 18 (Indomitable Might)"
  var adjustNote = "";
  if(adjusted && adjusted.total !== finalTotal){
    adjustNote = "= " + finalTotal + " \u2192 " + adjusted.total + " (" + adjusted.note + ")";
    summary += " " + adjustNote;
    finalTotal = adjusted.total;
    showsTotal = false;
  }
  var full = (showsTotal ? summary + " = " + finalTotal : summary) + (fateNote ? " (" + fateNote + ")" : "");
  // On screen the dice are chips (the log keeps the text above). One die
  // and nothing added shows no breakdown: it would only repeat the total.
  var chipsAll = diceChipsHtml(finalValues, modifier, isAdvDis ? adv : "none", droppedIdx) +
    (fateNote ? ' <span class="rd-note">' + escapeHtml(fateNote) + '</span>' : "") +
    (adjustNote ? ' <span class="rd-note">' + escapeHtml(adjustNote) + '</span>' : "");
  var chips = (diceCount === 1 && !modifier && !adjustNote && !fateNote) ? "" : chipsAll;
  var detailWith = function(c){ return (label ? escapeHtml(label) + (c ? ": " : "") : "") + c; };
  var bonusNotes = "";

  // Render dice tokens in the animation stage
  var stage = document.getElementById("dice-stage");
  stage.innerHTML = "";
  fitStage(stage, diceCount);

  var tokenElements = [];
  for(var d = 0; d < diceCount; d++){
    var wrapper = document.createElement("div");
    wrapper.className = "dice-token-wrapper";
    var token = document.createElement("div");
    token.className = "dice-token rolling";
    token.innerHTML = getDieSvg(die, Math.floor(Math.random() * die) + 1);
    wrapper.appendChild(token);
    stage.appendChild(wrapper);
    tokenElements.push({ wrapper: wrapper, token: token, targetVal: finalValues[d], index: d });
  }

  var resultEl = document.getElementById("roll-result");
  var badgeSlot = document.getElementById("roll-badge-slot");
  var detailEl = document.getElementById("roll-detail");
  var rollAgainBtn = document.getElementById("roll-again-btn");

  resultEl.textContent = "…";
  resultEl.classList.remove("result-pop");
  badgeSlot.innerHTML = "";
  var followEl = followUpSlot();
  followEl.innerHTML = "";
  showKept(followEl);
  detailEl.textContent = (label ? label + ": " : "") + "Rolling…";
  rollAgainBtn.style.visibility = "hidden";

  // Rapidly cycle random numbers during roll animation
  var cycleInterval = setInterval(function(){
    tokenElements.forEach(function(item){
      if(item.token.classList.contains("rolling")){
        var textNode = item.token.querySelector(".die-text");
        if(textNode){
          textNode.textContent = Math.floor(Math.random() * die) + 1;
        }
      }
    });
  }, 45);
  rollAnimationTimers.push(cycleInterval);

  // Settle dice with smooth staggered timing
  var rollDuration = 480;
  tokenElements.forEach(function(item, idx){
    var settleDelay = rollDuration + (idx * 60);
    var timer = setTimeout(function(){
      item.token.classList.remove("rolling");
      item.token.classList.add("settled");
      item.token.title = "Tap to roll again";
      item.token.onclick = rollAgain;
      var textNode = item.token.querySelector(".die-text");
      if(textNode){
        textNode.textContent = item.targetVal;
      }

      // Check nat 20 / nat 1
      if(die === 20){
        if(item.targetVal === 20){
          item.token.classList.add("nat-20");
        } else if(item.targetVal === 1){
          item.token.classList.add("nat-1");
        }
      }

      // Advantage/Disadvantage dropped vs kept tags
      if(isAdvDis){
        var tag = document.createElement("span");
        tag.className = "die-status-tag";
        if(idx === droppedIdx){
          item.token.classList.add("die-dropped");
          tag.className += " tag-dropped";
          tag.textContent = "Dropped";
        } else {
          tag.className += " tag-kept";
          tag.textContent = "Kept";
        }
        item.wrapper.appendChild(tag);
      }
    }, settleDelay);
    rollAnimationTimers.push(timer);
  });

  // Final settlement of total result & breakdown
  var totalDelay = rollDuration + ((diceCount - 1) * 60) + 80;
  var finalTimer = setTimeout(function(){
    clearInterval(cycleInterval);
    rolling = false;
    if(previewPending){
      // Let the result register for a moment before the stage is redrawn.
      setTimeout(function(){ if(!rolling && previewPending) renderDicePreview(); }, 900);
    }

    resultEl.classList.add("result-pop");
    animateNumberCount(resultEl, finalTotal, 220);

    // Critical Hit / Miss badge
    if(isCrit){
      badgeSlot.innerHTML = '<span class="crit-badge crit-success">✨ Natural 20: Critical Hit! ✨</span>';
      playCrit();
    } else if(isFail && !adjusted){
      // (Not when a feature counted the 1 as more: Master of the Barrel, Reliable Talent.)
      badgeSlot.innerHTML = '<span class="crit-badge crit-fail">💀 Natural 1: Critical Miss! 💀</span>';
      playFail();
    }

    detailEl.innerHTML = detailWith(chips);
    rollAgainBtn.style.display = "inline-flex";
    rollAgainBtn.style.visibility = "";

    // (The dice go with the text, so the history can draw them as chips.)
    var rollData = {v: finalValues, m: modifier, t: finalTotal};
    if(isAdvDis){ rollData.a = adv; rollData.x = droppedIdx; }
    if(adjustNote || fateNote) rollData.n = [fateNote, adjustNote].filter(Boolean).join(" ");
    logRoll(label || ((qty > 1 ? qty : "") + "d" + die), full, rollData);
    if(onResult) onResult({total: finalTotal, natural: natural, values: finalValues});
    if(onTotal) onTotal(finalTotal);
    var follow = followUp && followUp({total: finalTotal, natural: natural, values: finalValues});
    followEl.innerHTML = "";
    if(follow) renderFollowUp(followEl, follow, function picked(res){
      // A reroll (Magical Guidance): the same roll again, and it stands
      // (an adjustment still applies to it, but no second follow-up).
      if(res.reroll){
        logRoll(label || ("d" + die), res.log + ": rerolled");
        // (Master Duelist rerolls with advantage: res.adv.)
        // (The 2024 Indomitable rerolls with a bonus: res.addModifier.)
        performRoll(die, qty, modifier + (res.addModifier || 0), res.adv || adv, label, adjust || onTotal ? {adjust: adjust, onTotal: onTotal} : null);
        return;
      }
      // One that rolled something of its own (critical damage) is done.
      if(res.silent) return;
      finalTotal += res.bonus;
      resultEl.textContent = finalTotal;
      // (The dice show again under a bonus, even for one plain die.)
      bonusNotes += ' <span class="rd-note">' + fmtMod(res.bonus) + " = " + finalTotal + "</span>";
      detailEl.innerHTML = detailWith(chipsAll) + bonusNotes;
      logRoll(label || ("d" + die), res.log + ": " + fmtMod(res.bonus) + ", now " + finalTotal);
      if(onTotal) onTotal(finalTotal);
      // (The roll became a 20: Stroke of Luck. A critical hit, with its buttons.)
      if(res.crit){
        badgeSlot.innerHTML = '<span class="crit-badge crit-success">✨ ' + escapeHtml(res.crit) + ': Critical Hit! ✨</span>';
        playCrit();
      }
      if(res.next){
        followEl.innerHTML = "";
        renderFollowUp(followEl, res.next, picked);
        showKept(followEl);
        showResult();
      }
    });
    showKept(followEl);
    showResult();
  }, totalDelay);
  rollAnimationTimers.push(finalTimer);

  var tray = document.getElementById("dice-tray");
  if(tray.classList.contains("open")){
    // already open, rolls inside tray seamlessly
  } else {
    // Show smooth floating toast on screen (it says where a follow-up is:
    // tapping the toast opens the tray).
    // (followUp(null, seen): seen is the roll, for a hint that fits it.)
    var ahead = followUp && followUp(null, {total: finalTotal, natural: natural, values: finalValues});
    var hint = ahead && ahead.hint ? escapeHtml(ahead.hint) : "";
    showFloatingToast(die, finalTotal, chips + (chips && hint ? " · " : "") + hint, label, isCrit, isFail);
  }
}

/* The follow-up row under the result, made the first time it's needed. */
function followUpSlot(){
  var el = document.getElementById("roll-follow-up");
  if(!el){
    el = document.createElement("div");
    el.id = "roll-follow-up";
    var detail = document.getElementById("roll-detail");
    detail.parentNode.insertBefore(el, detail.nextSibling);
  }
  return el;
}
/* A screen too short for the tray scrolls it: the result stays in view,
   with what can be done with it. */
function showResult(){
  var tray = document.getElementById("dice-tray");
  if(tray.scrollHeight > tray.clientHeight) tray.querySelector(".roll-result-area").scrollIntoView({block: "nearest"});
}
function followLead(el, text){
  var lead = document.createElement("span");
  lead.className = "roll-follow-lead";
  lead.textContent = text;
  el.appendChild(lead);
}
/* A critical hit's buttons are one each: rolling the damage leaves Sneak
   Attack and Divine Smite waiting. Tapping an option with keep leaves the
   others with keep, less any whose tag is in its drops (Disarm stands in
   for the damage roll), and they stay under the result until the next
   d20. An option with later opens a sheet: it stays too, until use's
   done() says the sheet was used, so closing the sheet loses nothing. */
function keptAfter(options, opt){
  var drops = opt.drops || [];
  return options.filter(function(o){ return o.keep && o !== opt && drops.indexOf(o.tag) === -1; });
}
function showKept(el){
  if(keptFollow && keptFollow.length) renderFollowUp(el, {lead: "Also on this hit:", options: keptFollow}, function(){});
}
function renderFollowUp(el, follow, onUsed){
  followOwner = getActive();
  if(follow.lead) followLead(el, follow.lead);
  follow.options.forEach(function(opt){
    if(opt.heading != null){ followLead(el, opt.heading); return; }
    var b = document.createElement("button");
    b.type = "button";
    b.className = "btn-roll-again btn-roll-follow";
    b.textContent = opt.label;
    if(opt.title) b.title = opt.title;
    b.disabled = !!opt.disabled;
    b.addEventListener("click", function(){
      var before = keptFollow;
      if(opt.keep) keptFollow = opt.later ? follow.options.filter(function(o){ return o.keep; }) : keptAfter(follow.options, opt);
      var res = opt.use(function(){ keptFollow = keptAfter(keptFollow || [], opt); });
      if(!res){ keptFollow = before; return; }
      el.innerHTML = "";
      showKept(el);
      onUsed(res);
    });
    el.appendChild(b);
  });
}

/* roll (optional, from performRoll): the dice behind the text, {v: values,
   m: modifier, t: total, a: "adv"|"dis", x: the dropped die, n: a note}. */
export function logRoll(label, detail, roll){
  var c = getActive();
  var entry = {ts: nowStamp(), label: label, detail: detail};
  if(roll) entry.roll = roll;
  if(c){
    c.rollLog = c.rollLog || [];
    c.rollLog.unshift(entry);
    c.rollLog = c.rollLog.slice(0,25);
    save();
  }
  renderRollLog();
}

export function renderRollLog(){
  var c = getActive();
  // Another character's sheet: the last one's buttons would spend its uses.
  if(followOwner && followOwner !== c){
    followOwner = null;
    keptFollow = null;
    var follow = document.getElementById("roll-follow-up");
    if(follow) follow.innerHTML = "";
  }
  var el = document.getElementById("roll-log");
  if(!el) return;
  el.innerHTML = "";
  var logArr = c && c.rollLog ? c.rollLog : [];
  if(logArr.length === 0){
    el.innerHTML = '<div style="font-size:11px;color:var(--text-on-ink-dim);font-style:italic;padding:4px 0;">No rolls yet</div>';
    return;
  }
  el.innerHTML = logArr.map(rollLogRowHtml).join("");
}

/* A history row: the name, the dice as chips and the total at the right.
   One die with nothing added shows just the total. An entry that isn't a
   plain roll (Arcane Ward is up, a reroll) keeps its sentence. */
function rollLogRowHtml(entry){
  var r = entry.roll || parseLoggedRoll(entry.detail);
  var label = '<span class="rl-label">' + escapeHtml(entry.label) + "</span>";
  if(!r) return '<div class="rl-row"><div class="rl-main">' + label + '<span class="rl-detail">' + escapeHtml(entry.detail || "") + "</span></div></div>";
  var plain = r.v.length === 1 && !r.m && !r.n;
  return '<div class="rl-row"><div class="rl-main">' + label +
    (plain ? "" : diceChipsHtml(r.v, r.m, r.a || "none", r.x == null ? -1 : r.x)) +
    (r.n ? '<span class="rl-detail">' + escapeHtml(r.n) + "</span>" : "") +
    '</div><span class="rl-total">' + r.t + "</span></div>";
}

/* Rolls saved before the dice were kept with them: read them back from
   the text ("[2, 6] +3 = 11", "[17, 8] adv \u2192 17 +5 = 22"). */
function parseLoggedRoll(text){
  // A feature's change at the end ("= 6 \u2192 20 (Indomitable Might)").
  var tail = / (= -?\d+ \u2192 (-?\d+) \(.+\))$/.exec(text || "");
  if(tail){
    var r = parseLoggedRoll(text.slice(0, tail.index));
    if(r){ r.n = tail[1]; r.t = Number(tail[2]); }
    return r;
  }
  var m = /^\[(\d+), (\d+)\] (adv|dis) \u2192 (\d+)(?: ([+-]\d+))?(?: = (-?\d+))?$/.exec(text || "");
  if(m){
    var v = [Number(m[1]), Number(m[2])], kept = Number(m[4]), mod = Number(m[5] || 0);
    return {v: v, m: mod, a: m[3], x: v[0] === kept ? 1 : 0, t: m[6] != null ? Number(m[6]) : kept + mod};
  }
  m = /^\[(\d+(?:, \d+)*)\](?: ([+-]\d+))?(?: = (-?\d+))?$/.exec(text || "");
  if(!m) return null;
  var vals = m[1].split(", ").map(Number), add = Number(m[2] || 0);
  return {v: vals, m: add, t: m[3] != null ? Number(m[3]) : vals.reduce(function(a, b){ return a + b; }, 0) + add};
}

export function openDiceTray(){
  var tray = document.getElementById("dice-tray");
  tray.classList.add("open");
  // The tray shows the roll now, so the toast for it would only cover it.
  var toast = document.getElementById("floating-roll-toast");
  if(toast) toast.classList.remove("show");
  renderRollLog();
}
export function closeDiceTray(){
  document.getElementById("dice-tray").classList.remove("open");
}
export function toggleDiceTray(){
  var tray = document.getElementById("dice-tray");
  if(tray.classList.contains("open")){
    closeDiceTray();
  } else {
    openDiceTray();
  }
}

export function setupDiceTray(){
  document.getElementById("dice-fab").addEventListener("click", toggleDiceTray);
  document.getElementById("dice-tray-close").addEventListener("click", closeDiceTray);

  // Capture phase so clicking rolls outside doesn't immediately dismiss
  document.addEventListener("click", function(e){
    var tray = document.getElementById("dice-tray");
    if(!tray.classList.contains("open")) return;
    var fab = document.getElementById("dice-fab");
    var toast = document.getElementById("floating-roll-toast");
    // The home menu's centre die toggles the tray itself, like the fab
    var hubDie = document.getElementById("home-center");
    if(tray.contains(e.target) || fab.contains(e.target) || (hubDie && hubDie.contains(e.target)) || (toast && toast.contains(e.target))) return;
    // Don't close if clicked on a rollable sheet element
    if(e.target.closest && (e.target.closest(".stat-box") || e.target.closest(".skill-row") || e.target.closest(".save-row") || e.target.closest(".feat-item"))) return;
    closeDiceTray();
  }, true);

  document.addEventListener("keydown", function(e){
    if(e.key==="Escape") closeDiceTray();
  });

  // Die buttons
  document.querySelectorAll(".die-btn").forEach(function(btn){
    btn.addEventListener("click", function(){
      btn.classList.add("rolling-active");
      setTimeout(function(){ btn.classList.remove("rolling-active"); }, 400);
      var die = Number(btn.getAttribute("data-die"));
      // Adv/Dis only exists for d20; rolling anything else leaves it.
      if(die !== 20 && advMode !== "none") setAdvMode("none");
      rollFromTray(die);
    });
  });

  // Steppers for Qty and Mod
  var qtyInput = document.getElementById("dice-qty");
  var modInput = document.getElementById("dice-mod");

  document.getElementById("qty-inc").addEventListener("click", function(){
    var v = clamp((Number(qtyInput.value) || 1) + 1, 1, 20);
    qtyInput.value = v;
    onQtyChanged();
  });
  document.getElementById("qty-dec").addEventListener("click", function(){
    var v = clamp((Number(qtyInput.value) || 1) - 1, 1, 20);
    qtyInput.value = v;
    onQtyChanged();
  });
  qtyInput.addEventListener("input", onQtyChanged);
  document.getElementById("mod-inc").addEventListener("click", function(){
    modInput.value = clamp(readTrayMod() + 1, -50, 50);
  });
  document.getElementById("mod-dec").addEventListener("click", function(){
    modInput.value = clamp(readTrayMod() - 1, -50, 50);
  });

  // Reset button
  var resetBtn = document.getElementById("dice-reset");
  if(resetBtn){
    resetBtn.addEventListener("click", function(){
      qtyInput.value = 1;
      modInput.value = 0;
      advMode = "none";
      syncAdvButtons();
      renderDicePreview();
    });
  }

  // Roll again button
  var rollAgainBtn = document.getElementById("roll-again-btn");
  if(rollAgainBtn){
    rollAgainBtn.addEventListener("click", rollAgain);
  }

  // Clear log button
  var clearLogBtn = document.getElementById("clear-log-btn");
  if(clearLogBtn){
    clearLogBtn.addEventListener("click", function(){
      var c = getActive();
      if(c){
        c.rollLog = [];
        save();
      }
      renderRollLog();
    });
  }

  // Advantage buttons
  [["none","adv-normal"],["adv","adv-adv"],["dis","adv-dis"]].forEach(function(pair){
    var btn = document.getElementById(pair[1]);
    if(btn) btn.addEventListener("click", function(){ setAdvMode(pair[0]); });
  });
}
