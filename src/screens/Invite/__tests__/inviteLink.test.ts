import { describe, it, expect } from "vitest";
import {
  inviteLinkFor,
  tripIdFromHash,
  prettyLink,
  isWhatsappGroupLink,
  JOIN_PREFIX,
} from "../inviteLink";

describe("inviteLinkFor", () => {
  it("builds a hash link, which needs no router or server rewrite", () => {
    expect(inviteLinkFor("trip-abc", "http://localhost:5173")).toBe(
      "http://localhost:5173/#/join/trip-abc",
    );
  });

  it("escapes an id that would otherwise break the URL", () => {
    expect(inviteLinkFor("trip a/b", "https://x.test")).toBe(
      "https://x.test/#/join/trip%20a%2Fb",
    );
  });
});

describe("tripIdFromHash", () => {
  it("round-trips an id through a link", () => {
    const url = inviteLinkFor("trip-xyz", "https://x.test");
    expect(tripIdFromHash(url.slice(url.indexOf("#")))).toBe("trip-xyz");
  });

  it("decodes an escaped id", () => {
    expect(tripIdFromHash(`${JOIN_PREFIX}trip%20a%2Fb`)).toBe("trip a/b");
  });

  it("ignores a hash that is not a join link", () => {
    expect(tripIdFromHash("")).toBeNull();
    expect(tripIdFromHash("#/somewhere")).toBeNull();
    expect(tripIdFromHash("#/join/")).toBeNull();
  });

  it("does not throw on a malformed escape", () => {
    expect(() => tripIdFromHash(`${JOIN_PREFIX}%E0%A4%A`)).not.toThrow();
  });
});

describe("prettyLink", () => {
  it("reads like the link in the product spec", () => {
    expect(prettyLink("Mussoorie Getaway", "Mussoorie")).toBe(
      "jovi.travel/join/mussoorie-mussoorie-getaway",
    );
  });

  it("strips punctuation and never ends with a dash", () => {
    const link = prettyLink("Trip!! (2026)", "Goa — North");
    expect(link).toMatch(/^jovi\.travel\/join\/[a-z0-9-]+$/);
    expect(link.endsWith("-")).toBe(false);
  });

  it("falls back rather than producing an empty slug", () => {
    expect(prettyLink("!!!", "???")).toBe("jovi.travel/join/trip");
  });
});

describe("isWhatsappGroupLink", () => {
  it("accepts a real group invite", () => {
    expect(isWhatsappGroupLink("https://chat.whatsapp.com/AbCdEf123456")).toBe(true);
  });

  it("ignores surrounding whitespace", () => {
    expect(isWhatsappGroupLink("  https://chat.whatsapp.com/AbCdEf123456  ")).toBe(true);
  });

  it.each([
    "http://chat.whatsapp.com/AbCdEf123456",
    "https://wa.me/919876543210",
    "https://chat.whatsapp.com/",
    "chat.whatsapp.com/AbCdEf123456",
    "",
  ])("rejects %s", (value) => {
    expect(isWhatsappGroupLink(value)).toBe(false);
  });
});
