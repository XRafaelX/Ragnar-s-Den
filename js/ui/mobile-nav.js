/* ---------------- Sidebar mobile toggle ---------------- */
export function closeSidebarMobile(){
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("scrim").classList.remove("show");
}
export function openSidebarMobile(){
  document.getElementById("sidebar").classList.add("open");
  document.getElementById("scrim").classList.add("show");
}
export function setupMobileNav(){
  document.getElementById("hamburger").addEventListener("click", openSidebarMobile);
  document.getElementById("scrim").addEventListener("click", closeSidebarMobile);
  stopFocusZoomOnIOS();
}

/* An iPhone zooms the page in when a text field smaller than 16px gets
   focus (the searches, the HP box, a note) and leaves it zoomed after.
   maximum-scale=1 stops that. Safari on iOS still lets people pinch to
   zoom with it (since iOS 10), but other browsers would not, so only
   iPhones and iPads get it. (An iPad says it is a Mac, with a touch
   screen.) */
export function isIOS(nav){
  nav = nav || (typeof navigator !== "undefined" ? navigator : null);
  if(!nav) return false;
  return /iPad|iPhone|iPod/.test(nav.userAgent || "") ||
    (nav.platform === "MacIntel" && nav.maxTouchPoints > 1);
}
export function stopFocusZoomOnIOS(){
  if(!isIOS()) return;
  var meta = document.querySelector && document.querySelector('meta[name="viewport"]');
  if(meta && !/maximum-scale/.test(meta.content)) meta.content += ", maximum-scale=1";
}
