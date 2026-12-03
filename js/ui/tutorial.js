/* ---------------- First-run tutorial ----------------
   A short spotlight tour of the home screen: each step dims the page,
   cuts a lit hole around one control and points a small popup at it.
   Shown once for brand-new users (no characters, never seen it) and
   replayable from the About modal. */

import { switchHomeRing, getActiveRingIndex } from "../render/home.js";

export var TUTORIAL_STORAGE_KEY = "ragnarsDen.tutorial.v1";

// The sidebar's drawer breakpoint (css/layout/sidebar.css): phones, also
// on their side.
var MOBILE_QUERY = "(max-width:800px), (max-width:1000px) and (max-height:500px) and (pointer:coarse)";
var GAP = 14;         // space between the lit target and the popup
var EDGE = 12;        // keep the popup this far from the viewport edge

function isMobile(){
  if(window.matchMedia) return window.matchMedia(MOBILE_QUERY).matches;
  return window.innerWidth <= 800;
}
function byId(id){ return function(){ return document.getElementById(id); }; }

/* On phones the sidebar is off-canvas, so its steps point at the
   hamburger instead of at buttons the user can't see. A step on another
   home ring names it (`ring`); every other step shows the first ring. */
var STEPS = [
  {
    title: "Welcome to Ragnar's Den",
    text: "A quick tour of the essentials. It takes less than a minute, and you can skip it any time."
  },
  {
    target: byId("home-node-new"),
    spot: function(el){ return el.querySelector(".home-node-circle"); },
    title: "Create a character",
    text: "Start here. The wizard walks you through class, race, background, ability scores, skills, languages, starting gear and spells, explaining each choice as you go."
  },
  {
    target: byId("home-node-compendium"),
    spot: function(el){ return el.querySelector(".home-node-circle"); },
    title: "The Compendium",
    text: "Read up on every class, subclass and feat: what they're good at, their proficiencies and the features they unlock level by level."
  },
  {
    target: byId("home-node-armory"),
    spot: function(el){ return el.querySelector(".home-node-circle"); },
    title: "Kayn's Armory",
    text: "Browse weapons and armor, then add them straight to any of your characters."
  },
  {
    target: byId("home-node-spellbook"),
    spot: function(el){ return el.querySelector(".home-node-circle"); },
    title: "The Spellbook",
    text: "Look up any spell, filter by class, and add it to one of your spellcasters."
  },
  {
    target: byId("home-node-encounters"),
    spot: function(el){ return el.querySelector(".home-node-circle"); },
    ring: 1,
    title: "Tools for the DM",
    text: "Swipe the ring, or tap the dots under it, for the Dungeon Master's tools. Encounters runs a fight's turn order and hit points. Monsters is the full monster catalog. Dungeons is where you draw your dungeon maps."
  },
  {
    target: byId("home-center"),
    pad: 16,
    title: "Roll some dice",
    text: "Tap the die to open the dice roller. On a character sheet, tapping a stat or skill rolls it for you."
  },
  {
    target: byId("dice-fab"),
    title: "Dice, always at hand",
    text: "This button opens the same dice roller from anywhere in the app, with advantage, modifiers and a roll history."
  },
  {
    target: function(){ return isMobile() ? document.getElementById("hamburger") : document.getElementById("sidebar"); },
    title: "Your characters",
    text: function(){
      return isMobile()
        ? "Open the menu to switch between characters, back up your data and change the theme."
        : "Every character you create is listed in this sidebar. Click one to open its sheet.";
    }
  },
  {
    target: byId("data-btn"),
    desktopOnly: true,
    title: "Back up your vault",
    text: "Everything lives only in this browser. Use Import & Export to save a backup and move to another device."
  },
  {
    target: byId("theme-btn"),
    desktopOnly: true,
    title: "Make it yours",
    text: "Pick an accent color for the whole app."
  },
  {
    title: "You're ready",
    text: "Create your first character to get started. You can replay this tour any time from the menu."
  }
];

var els = null;
var steps = [];
var index = 0;
var frame = 0;
var lastKey = "";

function build(){
  var root = document.createElement("div");
  root.id = "tutorial";
  root.innerHTML =
    '<div class="tut-blocker"></div>' +
    '<div class="tut-spotlight"></div>' +
    '<div class="tut-pop" role="dialog" aria-modal="true" aria-labelledby="tut-title" aria-describedby="tut-text">' +
      '<div class="tut-arrow"></div>' +
      '<div class="tut-step"></div>' +
      '<h4 id="tut-title"></h4>' +
      '<p id="tut-text"></p>' +
      '<div class="tut-actions">' +
        '<button type="button" class="btn small ghost tut-skip">Skip</button>' +
        '<div class="tut-dots"></div>' +
        '<button type="button" class="btn small ghost tut-back">Back</button>' +
        '<button type="button" class="btn small primary tut-next">Next</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(root);

  els = {
    root: root,
    spot: root.querySelector(".tut-spotlight"),
    pop: root.querySelector(".tut-pop"),
    arrow: root.querySelector(".tut-arrow"),
    step: root.querySelector(".tut-step"),
    title: root.querySelector("#tut-title"),
    text: root.querySelector("#tut-text"),
    dots: root.querySelector(".tut-dots"),
    back: root.querySelector(".tut-back"),
    next: root.querySelector(".tut-next")
  };

  root.querySelector(".tut-skip").addEventListener("click", finish);
  els.back.addEventListener("click", function(){ go(index - 1); });
  els.next.addEventListener("click", function(){ go(index + 1); });
}

/* An element's rect grown to cover its children too, e.g. a home node's
   label that hangs outside the button's own box. */
function outerRect(el){
  var r = el.getBoundingClientRect();
  var box = {left:r.left, top:r.top, right:r.right, bottom:r.bottom};
  Array.prototype.forEach.call(el.children, function(ch){
    var cr = ch.getBoundingClientRect();
    if(!cr.width || !cr.height) return;
    box.left = Math.min(box.left, cr.left); box.top = Math.min(box.top, cr.top);
    box.right = Math.max(box.right, cr.right); box.bottom = Math.max(box.bottom, cr.bottom);
  });
  box.width = box.right - box.left; box.height = box.bottom - box.top;
  return box;
}

function targetOf(step){
  if(!step.target) return null;
  var el = step.target();
  if(!el) return null;
  var r = el.getBoundingClientRect();
  return (r.width && r.height) ? el : null;
}

/* A phone on its side scrolls the home menu, so a step's target can be
   below the screen's edge (or cut by it). */
function bringIntoView(step){
  var el = targetOf(step);
  if(!el || !el.scrollIntoView) return;
  var r = outerRect(el);
  if(r.top < 0 || r.bottom > window.innerHeight) el.scrollIntoView({block: "center"});
}

function go(i){
  if(i < 0) return;
  if(i >= steps.length){ finish(); return; }
  index = i;
  var step = steps[i];

  bringIntoView(step);
  els.step.textContent = "Step " + (i + 1) + " of " + steps.length;
  els.title.textContent = step.title;
  els.text.textContent = typeof step.text === "function" ? step.text() : step.text;
  els.back.style.visibility = i === 0 ? "hidden" : "visible";
  els.next.textContent = i === steps.length - 1 ? "Let's go" : "Next";

  els.dots.innerHTML = "";
  steps.forEach(function(_, d){
    var dot = document.createElement("span");
    if(d === i) dot.className = "on";
    els.dots.appendChild(dot);
  });

  // Restart the pop-in so each step feels like a fresh popup.
  els.pop.classList.remove("in");
  void els.pop.offsetWidth;
  els.pop.classList.add("in");

  lastKey = "";
  showStepRing();
  position();
  els.next.focus({ preventScroll: true });
}

/* Places the spotlight over the target and the popup on whichever side
   has room (below, above, right, left), then slides the arrow along the
   popup's edge so it still points at the lit spot after clamping.
   A step can light a smaller part of its target (`spot`, e.g. just a
   home node's circle, not its label) and widen the halo (`pad`); the
   popup still steers clear of the whole target. */
function position(){
  if(!els) return;
  var step = steps[index];
  var el = targetOf(step);
  var hole = el && step.spot ? (step.spot(el) || el) : el;
  var vw = window.innerWidth, vh = window.innerHeight;
  var pw = els.pop.offsetWidth, ph = els.pop.offsetHeight;

  // Skip the layout writes when nothing moved since the last frame.
  var r = el ? outerRect(el) : null;
  var h = hole ? hole.getBoundingClientRect() : null;
  var key = [vw, vh, pw, ph, r ? [r.left, r.top, r.width, r.height, h.left, h.top, h.width, h.height].join() : "-"].join("|");
  if(key === lastKey) return;
  lastKey = key;

  // An iPhone's status bar, notch and home bar (the overlay's padding in
  // tutorial.css, 0 elsewhere): the popup stays clear of them too.
  var cs = getComputedStyle(document.getElementById("tutorial"));
  var inT = parseFloat(cs.paddingTop) || 0, inR = parseFloat(cs.paddingRight) || 0;
  var inB = parseFloat(cs.paddingBottom) || 0, inL = parseFloat(cs.paddingLeft) || 0;

  // No target: center over the content area beside the sidebar, where
  // the home hub sits, rather than over the whole window.
  if(!el){
    var main = document.getElementById("main");
    var m = main ? main.getBoundingClientRect() : null;
    var areaL = m ? Math.max(0, m.left) : 0;
    var areaR = m ? Math.min(vw, m.right) : vw;
    if(areaR - areaL < pw + EDGE * 2){ areaL = 0; areaR = vw; }
    els.spot.classList.add("none");
    els.arrow.style.display = "none";
    els.pop.style.left = Math.max(EDGE, areaL + (areaR - areaL - pw) / 2) + "px";
    els.pop.style.top = Math.max(EDGE, (vh - ph) / 2) + "px";
    return;
  }

  // Circles get a square, centered halo so the ring stays concentric
  // with the element even if its box is a pixel or two off square.
  var pad = step.pad || 6;
  var round = getComputedStyle(hole).borderRadius === "50%";
  var cx = h.left + h.width / 2, cy = h.top + h.height / 2;
  var sw = h.width + pad * 2, sh = h.height + pad * 2;
  if(round) sw = sh = Math.max(sw, sh);
  var spot = { left: cx - sw / 2, top: cy - sh / 2, right: cx + sw / 2, bottom: cy + sh / 2 };
  els.spot.classList.remove("none");
  els.spot.style.left = spot.left + "px";
  els.spot.style.top = spot.top + "px";
  els.spot.style.width = sw + "px";
  els.spot.style.height = sh + "px";
  els.spot.style.borderRadius = round ? "50%" : "10px";

  // Keep-out box: the lit spot plus the rest of the target (labels etc).
  var box = {
    left: Math.min(spot.left, r.left),
    top: Math.min(spot.top, r.top),
    right: Math.max(spot.right, r.right),
    bottom: Math.max(spot.bottom, r.bottom)
  };
  var space = {
    bottom: vh - inB - box.bottom,
    top: box.top - inT,
    right: vw - inR - box.right,
    left: box.left - inL
  };
  var sides = ["bottom", "top", "right", "left"];
  function spare(s){ return space[s] - ((s === "top" || s === "bottom") ? ph : pw) - GAP - EDGE; }
  // None fits (a small phone on its side): the roomiest, kept on the
  // screen below even if it covers a little of the target.
  var side = sides.find(function(s){ return spare(s) >= 0; }) ||
    sides.slice().sort(function(a, b){ return spare(b) - spare(a); })[0];

  var left, top;
  if(side === "bottom" || side === "top"){
    left = cx - pw / 2;
    top = side === "bottom" ? box.bottom + GAP : box.top - GAP - ph;
  }else{
    top = cy - ph / 2;
    left = side === "right" ? box.right + GAP : box.left - GAP - pw;
  }
  left = Math.max(EDGE + inL, Math.min(left, vw - pw - EDGE - inR));
  top = Math.max(EDGE + inT, Math.min(top, vh - ph - EDGE - inB));
  els.pop.style.left = left + "px";
  els.pop.style.top = top + "px";

  els.arrow.style.display = "";
  els.arrow.className = "tut-arrow " + side;
  if(side === "bottom" || side === "top"){
    els.arrow.style.left = Math.min(Math.max(cx - left, 18), pw - 18) + "px";
    els.arrow.style.top = "";
  }else{
    els.arrow.style.top = Math.min(Math.max(cy - top, 18), ph - 18) + "px";
    els.arrow.style.left = "";
  }
}

/* Turns the home ring to the one the current step is on. Also re-checked
   every frame, since switchHomeRing ignores a call while a slide is still
   running (e.g. Next pressed twice quickly). */
function showStepRing(){
  var want = steps[index].ring || 0;
  if(getActiveRingIndex() !== want) switchHomeRing(want);
}

/* Re-checks every frame so the spotlight follows targets that are still
   animating in (the home ring pops), scroll, or move on resize. */
function track(){
  showStepRing();
  position();
  frame = requestAnimationFrame(track);
}

/* Stops the keys here too: arrows reaching the home ring would also
   turn it, away from the node the step is pointing at. */
function onKey(e){
  if(e.key === "Escape"){ e.preventDefault(); e.stopPropagation(); finish(); }
  else if(e.key === "ArrowRight"){ e.preventDefault(); e.stopPropagation(); go(index + 1); }
  else if(e.key === "ArrowLeft"){ e.preventDefault(); e.stopPropagation(); go(index - 1); }
}

function markSeen(){
  try{ localStorage.setItem(TUTORIAL_STORAGE_KEY, "1"); }catch(e){}
}

function finish(){
  if(!els) return;
  markSeen();
  cancelAnimationFrame(frame);
  document.removeEventListener("keydown", onKey, true);
  var root = els.root;
  els = null;
  root.classList.add("out");
  setTimeout(function(){ root.remove(); }, 250);
  // Skipped on the DM step: back to the first ring, where New Character is.
  // Tried again once a slide still running has settled.
  switchHomeRing(0);
  setTimeout(function(){ switchHomeRing(0); }, 500);
}

export function startTutorial(){
  if(els) return;
  switchHomeRing(0);
  steps = STEPS.filter(function(s){ return !(s.desktopOnly && isMobile()); });
  build();
  document.addEventListener("keydown", onKey, true);
  go(0);
  frame = requestAnimationFrame(track);
}

/* Only for a genuinely new user: someone who already has characters
   (e.g. from before this tour existed) is marked as seen and skipped. */
export function maybeStartTutorial(hasCharacters){
  var seen = false;
  try{ seen = !!localStorage.getItem(TUTORIAL_STORAGE_KEY); }catch(e){ return; }
  if(seen) return;
  if(hasCharacters){ markSeen(); return; }
  // A short beat so the home hub is seen before the page dims.
  setTimeout(startTutorial, 700);
}
