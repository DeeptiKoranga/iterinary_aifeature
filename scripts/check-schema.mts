import { zodToGemini } from "../src/lib/providers/schema";
import { PreferenceSchema, ActivitySchema, ItineraryDraftSchema } from "../src/lib/schemas";
let pass = 0, fail = 0;
const ck = (n: string, c: boolean, d = "") => { c ? (pass++, console.log(`  ok   ${n}`)) : (fail++, console.log(`  FAIL ${n} ${d}`)); };

const p = zodToGemini(PreferenceSchema) as any;
ck("object type", p.type === "object");
ck("nullable budget_limit becomes nullable:true", p.properties.budget_limit?.nullable === true,
   JSON.stringify(p.properties.budget_limit));
ck("array of strings preserved", p.properties.hard_constraints?.items?.type === "string");
ck("no $schema leaked", !("$schema" in p));
ck("no additionalProperties leaked", JSON.stringify(p).indexOf("additionalProperties") === -1);
ck("propertyOrdering present", Array.isArray(p.propertyOrdering));

const a = zodToGemini(ActivitySchema) as any;
ck("nullable latitude", a.properties.latitude?.nullable === true);
ck("enum preserved on verification_status", Array.isArray(a.properties.verification_status?.enum),
   JSON.stringify(a.properties.verification_status));

const i = zodToGemini(ItineraryDraftSchema) as any;
ck("nested days.stops survives", i.properties.days?.items?.properties?.stops?.items?.type === "object",
   JSON.stringify(i.properties.days?.items?.properties?.stops)?.slice(0,120));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
