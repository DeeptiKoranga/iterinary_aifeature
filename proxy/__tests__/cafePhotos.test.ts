import { afterEach, expect, it, vi } from "vitest";
import { route } from "../router";

const input = { name: "Landour Bakehouse", lat: 30.459, lon: 78.0951 };
const info = {
  thumburl: "https://upload.wikimedia.org/cafe.jpg", descriptionurl: "https://commons.wikimedia.org/wiki/File:Landour_Bakehouse.jpg",
  mime: "image/jpeg", extmetadata: {
    Artist: { value: '<a href="/wiki/User:Anita">Anita &amp; Co</a>' },
    LicenseShortName: { value: "CC BY-SA 4.0" }, LicenseUrl: { value: "https://creativecommons.org/licenses/by-sa/4.0/" },
    GPSLatitude: { value: "30.459" }, GPSLongitude: { value: "78.0951" },
  },
};
const page = { title: "File:Landour Bakehouse interior.jpg", imageinfo: [info] };
const request = (body: unknown = input) => route(new Request("http://localhost/api/cafe-photo", { method: "POST", body: JSON.stringify(body) }));
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it("finds a nearby Commons photo without a key and returns plain-text attribution and licence links", async () => {
  vi.stubEnv("GOOGLE_PLACES_API_KEY", "");
  const fetcher = vi.fn().mockResolvedValue(json({ query: { pages: { 1: page } } }));
  vi.stubGlobal("fetch", fetcher);
  const response = await request();
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ ok: true, photo: {
    url: info.thumburl, sourceUrl: info.descriptionurl, author: "Anita & Co",
    license: "CC BY-SA 4.0", licenseUrl: info.extmetadata.LicenseUrl.value,
  } });
  const url = new URL(fetcher.mock.calls[0]![0]);
  expect(url.origin).toBe("https://commons.wikimedia.org");
  expect(url.searchParams.get("gsrsearch")).toContain('nearcoord:1km,30.459,78.0951');
  expect(url.searchParams.get("gsrnamespace")).toBe("6");
});

it.each([
  { ...page, title: "File:Unrelated Cafe.jpg" },
  { ...page, imageinfo: [{ ...info, extmetadata: { ...info.extmetadata, GPSLatitude: { value: "15.49" }, GPSLongitude: { value: "73.82" } } }] },
  { ...page, imageinfo: [] },
  { ...page, imageinfo: [{ ...info, thumburl: "javascript:alert(1)" }] },
  { ...page, imageinfo: [{ ...info, extmetadata: { ...info.extmetadata, LicenseShortName: { value: "" } } }] },
])("rejects unrelated, distant, unusable or unlicensed photos", async (candidate) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ query: { pages: { 1: candidate } } })));
  expect(await (await request()).json()).toEqual({ ok: true, photo: null });
});

it.each([403, 429])("treats Commons HTTP %s as no photo", async (status) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ error: "unavailable" }, status)));
  expect(await (await request()).json()).toEqual({ ok: true, photo: null });
});

it("treats a failed lookup as no photo", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
  expect(await (await request()).json()).toEqual({ ok: true, photo: null });
});

it.each([{ ...input, lat: 91 }, { ...input, lon: null }, { name: "" }, null])("rejects invalid input before searching", async (body) => {
  const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
  expect((await request(body)).status).toBe(400);
  expect(fetcher).not.toHaveBeenCalled();
});
