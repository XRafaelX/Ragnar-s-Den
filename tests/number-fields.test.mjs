/* What a number field lets in (js/ui/number-fields.js): digits, a minus
   only where the field can be below 0, a decimal point only where it
   counts in fractions, and never the "e" of 1e3. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { numberFieldTakes } from "../js/ui/number-fields.js";

test("a field from 0 up takes digits and nothing else", () => {
  assert.ok(numberFieldTakes("250", "0", ""));
  for(const t of ["e", "E", "+", "-", ".", ",", "1e3", "-5", " ", "x"]) assert.ok(!numberFieldTakes(t, "0", ""), JSON.stringify(t));
  assert.ok(!numberFieldTakes("-", "1", "5"), "a minimum above 0 and a whole step");
});

test("a field that can be below 0 takes a minus too", () => {
  assert.ok(numberFieldTakes("-", "", ""));
  assert.ok(numberFieldTakes("-300", "", ""));
  assert.ok(numberFieldTakes("-2", "-5", "1"));
  for(const t of ["e", "+", "."]) assert.ok(!numberFieldTakes(t, "", ""), t);
});

test("a field that counts in fractions takes a decimal point", () => {
  assert.ok(numberFieldTakes("12.5", "1", "0.1"));
  assert.ok(numberFieldTakes(",", "1", "0.1"));
  assert.ok(numberFieldTakes(".", "0", "any"));
  assert.ok(!numberFieldTakes("-", "1", "0.1"));
  assert.ok(!numberFieldTakes("e", "1", "any"));
});
