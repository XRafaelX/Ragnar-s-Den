/* Swipe to remove (js/ui/swipe-remove.js): when a slide starts. Found
   2027-01-02: a mouse let go outside the card, before the slide began, left
   the card waiting, and it followed the mouse later with no button held. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { swipeToRemove } from "../js/ui/swipe-remove.js";
import { clickable, withFakeDom } from "./fake-dom.mjs";

function card(){
  const el = clickable(), on = new Set(), asked = [];
  el.classList = { add: (...n) => n.forEach((x) => on.add(x)), remove: (...n) => n.forEach((x) => on.delete(x)), toggle(){} };
  el.offsetWidth = 300; el.offsetLeft = 0; el.style = {};
  swipeToRemove(el, () => asked.push(1));
  const at = (type, x, y, o = {}) => el.fire(type, { pointerId: 1, isPrimary: true, button: type === "pointermove" ? -1 : 0, buttons: type === "pointerup" ? 0 : 1, clientX: x, clientY: y, ...o });
  return { at, asked, sliding: () => on.has("swiping") };
}

test("a mouse let go outside the card doesn't slide it later", (t) => withFakeDom(t, () => {
  const c = card();
  c.at("pointerdown", 100, 20);                       // (let go below the card: no pointerup here)
  c.at("pointermove", 120, 18, { buttons: 0 });
  c.at("pointermove", 260, 18, { buttons: 0 });
  assert.equal(c.sliding(), false);
  c.at("pointerdown", 260, 18); c.at("pointerup", 260, 18);
  assert.equal(c.asked.length, 0, "a plain click asks nothing");
}));

test("a held slide still removes, also the first one after a press that was let go outside", (t) => withFakeDom(t, () => {
  const c = card();
  c.at("pointerdown", 100, 20);
  c.at("pointerdown", 200, 20, { pointerId: 2 });     // (a finger, after the mouse's lost press)
  c.at("pointermove", 210, 20, { pointerId: 2 });
  assert.equal(c.sliding(), true);
  c.at("pointermove", 20, 20, { pointerId: 2 });
  c.at("pointerup", 20, 20, { pointerId: 2 });
  assert.equal(c.asked.length, 1);
}));

test("a second finger doesn't take over the first one's slide", (t) => withFakeDom(t, () => {
  const c = card();
  c.at("pointerdown", 200, 20);
  c.at("pointerdown", 50, 20, { pointerId: 2, isPrimary: false });
  c.at("pointermove", 210, 20);
  assert.equal(c.sliding(), true);
}));
