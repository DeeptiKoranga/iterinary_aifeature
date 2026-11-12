import type { ExtractionResult } from "../../types/extraction";

/**
 * A known-good extraction of the bundled sample chat.
 *
 * Used only when the model cannot be reached at all. It is never presented as
 * live output — the UI says plainly that a saved example is being shown, and
 * the trip records that it came from a fallback. A demo that quietly serves
 * canned data while claiming to be live is worse than one that fails.
 */
export const SAMPLE_EXTRACTION: ExtractionResult = {
  profiles: [
    {
      participant: "Aman",
      items: [
        { category: "interest", value: "Kempty Falls", strength: "soft", scope: "person", evidence: { messageIndex: 4, quote: "Places I had in mind: Kempty Falls, Mall Road and maybe George Everest viewpoint." }, confidence: 0.9 },
        { category: "interest", value: "Mall Road", strength: "soft", scope: "person", evidence: { messageIndex: 4, quote: "Places I had in mind: Kempty Falls, Mall Road and maybe George Everest viewpoint." }, confidence: 0.9 },
        { category: "interest", value: "One proper group outing together", strength: "must_do", scope: "person", evidence: { messageIndex: 23, quote: "Must-do from my side is one proper group outing together" }, confidence: 0.95 },
        { category: "budget", value: "₹4,000 per person for activities and transport", strength: "soft", scope: "group", structured: { amountInr: 4000 }, evidence: { messageIndex: 15, quote: "let's keep our local activities + transport budget around ₹4,000 per person" }, confidence: 0.95 },
      ],
    },
    {
      participant: "Kiran",
      items: [
        { category: "availability", value: "Remote work on Friday", strength: "hard", scope: "person", structured: { dayOfWeek: "Friday", startTime: "10:00", endTime: "15:00" }, evidence: { messageIndex: 7, quote: "I have remote work on Friday 10 AM to 3 PM" }, confidence: 1 },
        { category: "avoidance", value: "No adventure activities like ziplining", strength: "hard", scope: "person", evidence: { messageIndex: 9, quote: "I don't want adventure activities like ziplining" }, confidence: 1 },
        { category: "mobility", value: "Minimal walking, especially steep uphill walks", strength: "hard", scope: "person", evidence: { messageIndex: 9, quote: "I'd prefer minimal walking, especially steep uphill walks" }, confidence: 0.85 },
        { category: "interest", value: "Landour cafés", strength: "must_do", scope: "person", evidence: { messageIndex: 24, quote: "Landour cafés are a must for me" }, confidence: 0.95 },
        { category: "accommodation", value: "Good internet, close to the main areas", strength: "hard", scope: "person", evidence: { messageIndex: 20, quote: "Can we stay somewhere with good internet and not too far from the main areas?" }, confidence: 0.9 },
        { category: "pace", value: "Not a very packed itinerary", strength: "soft", scope: "person", evidence: { messageIndex: 3, quote: "Just not a very packed itinerary." }, confidence: 0.85 },
      ],
    },
    {
      participant: "Vijay",
      items: [
        { category: "interest", value: "One adventure experience", strength: "must_do", scope: "person", evidence: { messageIndex: 17, quote: "as long as there's room for one adventure experience" }, confidence: 0.95 },
        { category: "interest", value: "George Everest", strength: "soft", scope: "person", evidence: { messageIndex: 6, quote: "George Everest sounds great." }, confidence: 0.9 },
        { category: "interest", value: "Kempty Falls", strength: "soft", scope: "person", evidence: { messageIndex: 22, quote: "Kempty Falls would be fun if timings and travel make sense." }, confidence: 0.8 },
      ],
    },
    {
      participant: "Diksha",
      items: [
        { category: "dietary", value: "Vegetarian", strength: "hard", scope: "person", evidence: { messageIndex: 11, quote: "please remember I'm vegetarian" }, confidence: 1 },
        { category: "interest", value: "Viewpoints and photography spots", strength: "soft", scope: "person", evidence: { messageIndex: 1, quote: "I want pretty viewpoints, photography spots and some chill cafés." }, confidence: 0.9 },
        { category: "interest", value: "Shopping at Mall Road", strength: "must_do", scope: "person", evidence: { messageIndex: 25, quote: "Shopping at Mall Road is a must for me." }, confidence: 0.95 },
        { category: "pace", value: "Relaxed pace with breaks", strength: "soft", scope: "person", evidence: { messageIndex: 11, quote: "I prefer a relaxed pace too, with breaks." }, confidence: 0.85 },
        { category: "avoidance", value: "Too many long cab rides back and forth", strength: "soft", scope: "person", evidence: { messageIndex: 21, quote: "please avoid too many long cab rides back and forth" }, confidence: 0.8 },
      ],
    },
  ],
  groupSignals: {
    budgetPerPersonInr: 4000,
    arrivalHint: "Thursday morning",
    departureHint: "Sunday evening",
    statedMustDos: [
      { participant: "Aman", value: "One proper group outing together" },
      { participant: "Kiran", value: "Landour cafés" },
      { participant: "Vijay", value: "One adventure experience" },
      { participant: "Diksha", value: "Shopping at Mall Road" },
    ],
  },
  conflicts: [],
  mentionedPlaces: ["Kempty Falls", "Mall Road", "George Everest", "Landour", "Rokeby Manor"],
};

/** Whether this chat is the bundled sample, so the fallback is only offered
 *  where it is actually a fair representation of the input. */
export function looksLikeSampleChat(participants: string[]): boolean {
  const expected = ["Aman", "Diksha", "Kiran", "Vijay"];
  const got = [...participants].sort();
  return got.length === expected.length && expected.every((n, i) => got[i] === n);
}
