import test from "node:test";
import assert from "node:assert/strict";
import { valid, wib, filter, bike, backoff } from "../lib/rules.ts";
test("WIB midnight crosses UTC date", () =>
  assert.equal(
    wib("2026-11-02T00:30").toISOString(),
    "2026-11-01T17:30:00.000Z",
  ));
test("exponential retry", () =>
  assert.deepEqual([1, 2, 3].map(backoff), [60000, 120000, 240000]));
test("platforms", () => {
  const p = { platform: "Threads", type: "Text", text: "hello", media: [] };
  assert(valid(p));
  assert(!valid({ ...p, platform: "Instagram" }));
  assert(!valid({ ...p, text: "a".repeat(501) }));
  assert(!valid({ ...p, type: "Carousel" }));
});
test("sold remains visible by default", () => {
  let list = [
    { brand: "Test", model: "R", price: 50, status: "SOLD", mileage: 2 },
  ];
  assert.equal(filter(list, { search: "test" }).length, 1);
  assert.equal(filter(list, { status: "AVAILABLE" }).length, 0);
  assert.equal(filter(list, { max: 49 }).length, 0);
});
test("invalid listing", () => assert(!bike.safeParse({ price: -1 }).success));
test("Instagram images, video and carousel media counts", () => {
  const img = "https://res.cloudinary.com/test/image/upload/a.jpg",
    video = "https://res.cloudinary.com/test/video/upload/a.mp4";
  const p = {
    platform: "Instagram",
    type: "Image",
    text: "motor",
    media: [img],
  };
  assert(valid(p));
  assert(!valid({ ...p, type: "Reel" }));
  assert(valid({ ...p, type: "Reel", media: [video] }));
  assert(valid({ ...p, type: "Carousel", media: [img, img] }));
  assert(!valid({ ...p, type: "Carousel", media: Array(11).fill(img) }));
  assert(!valid({ ...p, media: ["https://untrusted.invalid/image/a.jpg"] }));
});
test("catalog combines year, price, transmission, mileage and order", () => {
  const a = {
      brand: "A",
      model: "Bike",
      price: 30,
      year: 2023,
      transmission: "Manual",
      mileage: 800,
    },
    b = { ...a, price: 15 };
  const rows = [
    a,
    b,
    { ...a, year: 2020 },
    { ...a, mileage: 801 },
    { ...a, transmission: "Automatic" },
    { ...b, price: 14 },
  ];
  assert.deepEqual(
    filter(rows, {
      year: "2023",
      min: 15,
      km: 800,
      transmission: "Manual",
      sort: "Lowest price",
    }),
    [b, a],
  );
});
test("Facebook links require a secure URL", () => {
  const item = { platform: "Facebook", media: [], type: "Link", text: "Visit" };
  assert(!valid(item));
  assert(!valid({ ...item, link: "http://example.com" }));
  assert(valid({ ...item, link: "https://example.com" }));
});
