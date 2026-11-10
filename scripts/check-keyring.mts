import { Keyring } from "../src/lib/providers/keyring";
let pass = 0, fail = 0;
const ck = (n: string, c: boolean, d = "") =>
  c ? (pass++, console.log(`  ok   ${n}`)) : (fail++, console.log(`  FAIL ${n} ${d}`));

let clock = 1_000_000;
const now = () => clock;

console.log("\nbasics");
const r = new Keyring(["a", "b", "c"], 60_000, now);
ck("three keys registered", r.size === 3);
ck("duplicates collapse", new Keyring(["a", "a", "b"], 1, now).size === 2);
ck("all available initially", r.available("model").length === 3);
ck("labels never leak key material",
   r.status().every((s) => !["a","b","c"].includes(s.label)), JSON.stringify(r.status()));

console.log("\nexhaustion is per purpose");
r.markExhausted("a", "grounding");
ck("'a' is gone for grounding", !r.available("grounding").some((k) => k.key === "a"));
ck("'a' still works for plain model calls", r.available("model").some((k) => k.key === "a"),
   "grounding has its own daily cap, so one must not disable the other");

console.log("\nrotation spreads load");
const r2 = new Keyring(["a", "b", "c"], 60_000, now);
r2.markUsed("a");
ck("next request starts at 'b'", r2.available("model")[0].key === "b");

console.log("\ncooldown expiry");
const r3 = new Keyring(["a", "b"], 60_000, now);
r3.markExhausted("a", "model");
ck("exhausted key is skipped", r3.available("model").length === 1);
clock += 61_000;
ck("and returns once the cooldown lapses", r3.available("model").length === 2);

console.log("\nexhausted everywhere");
const r4 = new Keyring(["a"], 60_000, now);
r4.markExhausted("a", "model");
ck("no keys available is an empty list, not a throw", r4.available("model").length === 0);

let threw = false;
try { new Keyring([], 1, now); } catch { threw = true; }
ck("an empty keyring is rejected at construction", threw);

console.log(`\n${pass} passed, ${fail} failed\n`);
process.exit(fail ? 1 : 0);
