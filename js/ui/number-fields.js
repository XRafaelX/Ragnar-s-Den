/* ---------------- Number fields ----------------
   A browser's own number field lets "e", "+", "-" and "." be typed,
   since 1e3 and -1.5 are numbers to it. One listener for the whole app
   keeps out what a field has no use for, typed or pasted:
     - a minus only goes in where the field can be below 0 (no `min`, or
       a negative one), such as the dice modifier
     - a decimal point only where the field counts in fractions (a `step`
       like 0.1), a comma too for browsers that write decimals with one
   So a new number field needs nothing but the right `min` and `step`. */

/* Can this text go into a number field with this `min` and `step`? */
export function numberFieldTakes(text, min, step){
  var minus = min === "" || min == null || Number(min) < 0;
  var fraction = step === "any" || Number(step) % 1 > 0;
  var rest = String(text).replace(/\d/g, "");
  if(minus) rest = rest.replace(/-/g, "");
  if(fraction) rest = rest.replace(/[.,]/g, "");
  return !rest;
}

export function setupNumberFields(){
  document.addEventListener("beforeinput", function(e){
    var el = e.target;
    if(!e.data || !el || el.tagName !== "INPUT" || el.type !== "number") return;
    if(!numberFieldTakes(e.data, el.min, el.step)) e.preventDefault();
  });
}

/* The same for a text field that holds a number (a keypad on a phone,
   without the browser's arrows). `minus` lets a minus through. */
export function digitsOnly(input, minus){
  input.addEventListener("beforeinput", function(e){
    if(e.data && !numberFieldTakes(e.data, minus ? "" : "0", "")) e.preventDefault();
  });
}
