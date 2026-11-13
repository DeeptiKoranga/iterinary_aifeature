import { describe, it, expect } from "vitest";
import { isUsablePlace, mergePlaces, normalise, placeId, type RawPlace } from "../normalize";
import type { Place } from "../../types/place";

function raw(name: string, lat = 30.46, lon = 78.07): RawPlace {
  return { name, lat, lon };
}

describe("isUsablePlace — drops what the M4 benchmark actually returned", () => {
  it.each([
    "Zila karagar",
    "Dr B.R Ambedhkar",
    "Jhansi rani Laxmi Bhai statue",
    "Ambedkar Statue",
    "Kacheguda Railway Station",
    "Inspectorate of Factories and Boilers, Institute of Safety",
    "Amar Jyothi Amar Jawan Memorial",
    "Children",
    "Ghandi",
  ])("rejects %s", (name) => {
    expect(isUsablePlace(raw(name))).toBe(false);
  });

  it.each([
    "Kempty Falls",
    "Lal Tibba",
    "Company Gardens",
    "George Everest Peak",
    "Landour Bakehouse",
    "Bombay Coffee Roasters",
    "Basilica of Bom Jesus",
    "Baga Beach",
  ])("keeps %s", (name) => {
    expect(isUsablePlace(raw(name))).toBe(true);
  });

  it("rejects names that are too short or have no letters", () => {
    expect(isUsablePlace(raw("14"))).toBe(false);
    expect(isUsablePlace(raw("—"))).toBe(false);
  });
});

describe("placeId", () => {
  it("is stable for the same place", () => {
    expect(placeId("Kempty Falls", 30.4904, 78.0396)).toBe(
      placeId("Kempty Falls", 30.4904, 78.0396),
    );
  });

  it("differs for different coordinates", () => {
    expect(placeId("Cafe", 30.46, 78.07)).not.toBe(placeId("Cafe", 15.49, 73.82));
  });
});

describe("mergePlaces", () => {
  const chat: Place = {
    id: "kempty-falls@30.4904,78.0396",
    name: "Kempty Falls",
    lat: 30.4904,
    lon: 78.0396,
    category: "place",
    source: "chat",
  };
  const proposed: Place = { ...chat, source: "proposed", openingHours: "09:00-18:00" };

  it("keeps the highest-trust source for a duplicate", () => {
    const merged = mergePlaces([proposed], [chat]);
    expect(merged).toHaveLength(1);
    expect(merged[0]?.source).toBe("chat");
  });

  it("does not lose detail that only the lower-trust record had", () => {
    const merged = mergePlaces([proposed], [chat]);
    expect(merged[0]?.openingHours).toBe("09:00-18:00");
  });

  it("keeps genuinely different places apart", () => {
    const other: Place = { ...chat, id: "lal-tibba@30.4667,78.0951", name: "Lal Tibba" };
    expect(mergePlaces([chat], [other])).toHaveLength(2);
  });
});

describe("normalise", () => {
  it("omits absent optional fields rather than setting them undefined", () => {
    const place = normalise(raw("Kempty Falls"), "place", "chat");
    expect("openingHours" in place).toBe(false);
    expect(place.source).toBe("chat");
    expect(place.category).toBe("place");
  });
});

describe("isUsablePlace — honorifics", () => {
  it.each(["Dr B.R Ambedhkar", "Shri Chhatrapati Shivaji", "Rani Laxmi Bai", "Netaji Subhas"])(
    "rejects the person %s",
    (name) => {
      expect(isUsablePlace(raw(name))).toBe(false);
    },
  );

  it.each([
    "Dr. Salim Ali Bird Sanctuary",
    "Shivaji Park",
    "Rani Bagh Garden",
    "Sardar Patel Stadium",
  ])("keeps the place %s", (name) => {
    expect(isUsablePlace(raw(name))).toBe(true);
  });
});


describe("category correction", () => {
  it.each([
    ["Dudhsagar Falls", ["natural.water"], "cafe", "place"],
    ["Chapora Fort", [], "cafe", "place"],
    ["River Cruise", [], "place", "activity"],
    ["Beach Cafe", ["catering.cafe"], "place", "cafe"],
    ["Landour Bakehouse", [], "place", "cafe"],
    ["Old Quarter", ["tourism.attraction"], "cafe", "place"],
  ] as const)("classifies %s from evidence rather than its search bucket", (name, tags, fallback, expected) => {
    expect(normalise({ ...raw(name), categories: [...tags] }, fallback, "chat").category).toBe(expected);
  });
});

describe("nearby duplicates", () => {
  it("merges coordinate drift and accents while keeping the chat identity", () => {
    const category = normalise(raw("Cafe Coffee Day"), "cafe", "category");
    const chat = normalise(raw("Caf\u00e9 Coffee Day", 30.4601), "cafe", "chat");
    expect(mergePlaces([category], [chat])).toEqual([chat]);
  });
  it("keeps separate branches with the same name", () => {
    const a = normalise(raw("Cafe Coffee Day"), "cafe", "category");
    const b = normalise(raw("Cafe Coffee Day", 30.47), "cafe", "category");
    expect(mergePlaces([a, b])).toHaveLength(2);
  });
});
