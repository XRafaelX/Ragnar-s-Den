/* ---------------- Taking damage and healing, on screen ----------------
   What a damage or heal button does around the rules in core/hit-points.js:
   a reaction that changes the damage first (Song of Defense), the toasts
   (turning back from a beast form, concentration ending), the
   concentration save, then the HP number's flash. The Vitals HP box and
   the Wild Shape tab's form card both use it, so a point of damage is the
   same wherever it is tapped. */
import { save } from "../../core/state.js";
import { fmtMod, takeDamage, healHp, concentrationSaveRoll, endConcentration, concentrationLabel } from "../../core/helpers.js";
import { rollConcentrationSave } from "./sheet-rolls.js";
import { renderAll } from "../sheet.js";
import { logRoll } from "../../dice/dice.js";
import { showActionToast } from "../../ui/toast.js";
import { openBottomSheet } from "../../ui/bottom-sheet.js";
import { sheetTop, lead, sheetButton } from "./paladin.js";
import { wizardDamageReactions } from "./wizard.js";

/* The HP number flashes after damage or healing (on the next frame,
   once the sheet is drawn again): on Vitals, and on the form card. */
export function flashHpNum(cls){
  requestAnimationFrame(function(){
    document.querySelectorAll(".hp-vital-box .hp-cur-num, .ws-hp .hp-cur-num").forEach(function(el){
      el.classList.remove("hp-dmg", "hp-heal");
      void el.offsetWidth;
      el.classList.add(cls);
      el.addEventListener("animationend", function(){ el.classList.remove(cls); }, {once:true});
    });
  });
}

/* Take n damage. A reaction that changes it (Song of Defense) is chosen
   before it lands. Closing that sheet takes nothing. */
export function damageCharacter(c, n){
  if(n <= 0) return;
  var reactions = wizardDamageReactions(c, n);
  if(reactions.length){ openDamageReactions(c, n, reactions, function(rest){ takeIt(c, rest); }); return; }
  takeIt(c, n);
}
function takeIt(c, n){
  var hit = takeDamage(c, n);
  var back = hit.turnedBack ? (hit.carried ? "You turn back, and " + hit.carried + " damage carries over." : "You turn back to your own shape.") : "";
  if(back && !hit.concentrationEnded) showActionToast(back);
  save(); renderAll();
  // (All of it on the Arcane Ward: your hit points didn't move.)
  if(hit.reached !== "ward") flashHpNum("hp-dmg");
  if(hit.wentDown){ var ds = document.querySelector(".death-saves"); if(ds) ds.classList.add("ds-enter"); }
  // Concentrating: it ended at 0 HP, or a save keeps it.
  if(hit.concentrationEnded){
    // (Or Polymorph's beast form did, and you turned back.)
    var why = hit.wentDown ? "you dropped to 0 hit points" : "your beast form dropped to 0 hit points";
    logRoll(hit.concentrationEnded, "Ended: " + why + ".");
    showActionToast(hit.concentrationEnded + " ends: " + why + "." + (back && !hit.wentDown ? " " + back : ""), true);
  } else if(hit.concentration && hit.concentration.safe){
    logRoll(hit.concentration.safe, "Taking damage can't break your concentration on " + hit.concentration.name + ".");
  } else if(hit.concentration) openConcentrationSave(c, hit.concentration);
}

/* Heal n hit points (never past the maximum). */
export function healCharacter(c, n){
  if(n <= 0) return;
  healHp(c, n);
  save(); renderAll();
  flashHpNum("hp-heal");
}

/* Damage about to land, with the reactions that change it: a button each,
   then the whole of it. take(n) applies what's left. Closed without a
   choice: nothing is taken (the bar's preview goes back). */
function openDamageReactions(c, n, reactions, take){
  var chosen = false;
  openBottomSheet(function(body, refresh, close){
    sheetTop(body, "Taking " + n + " damage", close);
    lead(body, "Use a reaction first?");
    var list = document.createElement("div");
    list.className = "pal-sheet-list";
    reactions.forEach(function(r){
      list.appendChild(sheetButton(r.label, function(){
        chosen = true;
        var rest = r.use();
        close();
        if(rest > 0) take(rest); else { save(); renderAll(); }
      }, false, r.title));
    });
    list.appendChild(sheetButton("Take all " + n + " damage", function(){
      chosen = true;
      close();
      take(n);
    }));
    body.appendChild(list);
  }, function(){ if(!chosen) renderAll(); });
}

/* After damage while concentrating: roll the save here, or say you
   failed it with your own die. Closing keeps it (you made it). */
function openConcentrationSave(c, k){
  var roll = concentrationSaveRoll(c);
  openBottomSheet(function(body, refresh, close){
    sheetTop(body, "Concentration save", close);
    lead(body, "A Constitution save, DC " + k.dc + ", to keep concentrating on " + k.name + ".");
    var list = document.createElement("div");
    list.className = "pal-sheet-list";
    var how = roll.mode==="adv" ? " with advantage" : roll.mode==="dis" ? " with disadvantage" : "";
    list.appendChild(sheetButton("Roll the save: " + fmtMod(roll.bonus) + how, function(){
      close();
      rollConcentrationSave(c, k.dc);
    }, false, [roll.reason].concat(roll.adds).filter(Boolean).join(" · ")));
    list.appendChild(sheetButton("I rolled it and failed", function(){
      close();
      var held = endConcentration(c);
      if(held) logRoll(concentrationLabel(held.concentration), "Ended: the save failed.");
      save(); renderAll();
    }, false, k.name + " ends"));
    body.appendChild(list);
  });
}
