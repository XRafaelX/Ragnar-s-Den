/* ---------------- Swipe to remove ----------------
   Slide a list card sideways (either way, by finger or mouse) to remove
   it: red shows in the gap with "Remove", brighter once letting go will do
   it, and the card slides back. Up and down still scrolls the page. Taps on
   the card's own controls are left alone, and a slide isn't a tap.
   onRemove() asks and removes; nothing is gone until it does. Not everyone
   can swipe, so give the same action a button somewhere.
   Call it before the card's own click listener is added.
   Styles: css/components/swipe-remove.css. */
var START = 8;    // px sideways before it counts as a slide
var BACK_MS = 200;

export function swipeToRemove(card, onRemove){
  var slide = null, slid = false;
  card.classList.add("swipe-card");

  function limit(){ return Math.min(120, card.offsetWidth * 0.35); }

  function begin(e){
    slide.on = true; slide.x = e.clientX; slid = true;
    try { card.setPointerCapture(e.pointerId); } catch(err){}
    var list = card.parentNode, under = document.createElement("div");
    list.classList.add("swipe-list"); // (first: the card's place is measured in it)
    under.className = "swipe-under";
    under.setAttribute("aria-hidden", "true");
    under.textContent = "Remove";
    under.style.top = card.offsetTop + "px";
    under.style.height = card.offsetHeight + "px";
    card.classList.remove("swipe-back");
    card.classList.add("swiping");
    list.appendChild(under);
    slide.under = under;
  }
  function move(dx){
    var far = limit(), d = Math.abs(dx);
    // Past the point where it removes, the card drags its feet.
    var shown = d <= far ? d : Math.min(far + (d - far) * 0.25, card.offsetWidth * 0.5);
    slide.armed = d >= far;
    card.style.transform = "translateX(" + (dx < 0 ? -shown : shown) + "px)";
    slide.under.style.width = shown + "px";
    slide.under.style.left = (dx < 0 ? card.offsetLeft + card.offsetWidth - shown : card.offsetLeft) + "px";
    slide.under.classList.toggle("armed", slide.armed);
  }
  function end(e, letGo){
    if(!slide || e.pointerId !== slide.id) return;
    var was = slide; slide = null;
    if(!was.on) return;
    card.classList.add("swipe-back");
    card.style.transform = "";
    was.under.style.width = "0";
    if(was.under.style.left !== card.offsetLeft + "px") was.under.style.left = card.offsetLeft + card.offsetWidth + "px";
    setTimeout(function(){
      was.under.remove();
      if(!slide) card.classList.remove("swiping", "swipe-back");
    }, BACK_MS);
    if(letGo && was.armed) onRemove();
  }

  card.addEventListener("pointerdown", function(e){
    slid = false;
    // (A new press starts over, a second finger doesn't.)
    if((slide && (slide.on || !e.isPrimary)) || e.button > 0 || e.target.closest("button, input, label, select, a")) return;
    slide = {id: e.pointerId, x: e.clientX, y: e.clientY, on: false, armed: false, under: null};
  });
  card.addEventListener("pointermove", function(e){
    if(!slide || e.pointerId !== slide.id) return;
    // A mouse let go outside the card before the slide began: nobody said so.
    if(!slide.on && !e.buttons){ slide = null; return; }
    var dx = e.clientX - slide.x, dy = e.clientY - slide.y;
    if(!slide.on){
      if(Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)){ slide = null; return; }
      if(Math.abs(dx) < START) return;
      begin(e); dx = 0; // (counted from here, so it doesn't jump)
    }
    move(dx);
  });
  card.addEventListener("pointerup", function(e){ end(e, true); });
  card.addEventListener("pointercancel", function(e){ end(e, false); });
  card.addEventListener("click", function(e){
    if(!slid) return;
    slid = false;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
}
