import test from "node:test";
import assert from "node:assert/strict";
import { commuteAdvice, wearAdvice } from "./recommend.js";

const day = (fn) => Array.from({ length: 24 }, (_, hour) => ({ hour, temp: 20, feels: 20, rain: 0, mm: 0, wind: 8, gust: 12, uv: 3, humidity: 50, text: "", icon: "", ...fn(hour) }));

test("mild clear day -> bike both ways", () => {
  assert.equal(commuteAdvice(day(() => ({}))).headline, "Take the bike");
});
test("rain from 5pm -> bike in, transit home", () => {
  const r = commuteAdvice(day((h) => (h >= 16 ? { rain: 80, mm: 2 } : {})));
  assert.equal(r.headline, "Bike in, metro or bus home");
});
test("stormy all day -> transit", () => {
  assert.equal(commuteAdvice(day(() => ({ rain: 90, mm: 4, gust: 48 }))).headline, "Take the metro or bus");
});
test("hot day suggests breathable clothes and sunscreen", () => {
  const items = wearAdvice(day(() => ({ feels: 38, temp: 34, uv: 9 }))).map((i) => i.item).join("|");
  assert.match(items, /breathable/);
  assert.match(items, /Sunscreen/);
});
