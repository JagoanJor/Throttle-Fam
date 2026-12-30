import { z } from "zod";
export const fields = [
  "brand",
  "model",
  "variant",
  "year",
  "price",
  "engine",
  "mileage",
  "transmission",
  "color",
  "plate",
  "STNK",
  "BPKB",
  "tax",
  "condition",
  "description",
  "location",
];
const s = z.string().trim().max(4000),
  num = z.coerce.number().int().nonnegative();
export const bike = z.object({
  ...Object.fromEntries(fields.map((k) => [k, s.default("")])),
  brand: s.min(1),
  model: s.min(1),
  year: num.min(1900).max(new Date().getFullYear() + 1),
  price: num.positive(),
  mileage: num,
  status: z.enum(["AVAILABLE", "SOLD"]),
  featured: z.boolean(),
  images: z
    .array(
      z.object({
        id: s.regex(/^throttle\/[\w-]+$/),
        url: z.union([
          z.url().startsWith("https://res.cloudinary.com/"),
          z
            .string()
            .regex(/^\/api\/local-media\/[a-f0-9-]{36}\.(?:jpeg|png|webp)$/),
        ]),
      }),
    )
    .min(1)
    .max(20),
});
export const money = (v: number) => "Rp " + Number(v).toLocaleString("id-ID");
export function filter(list: any[], q: any) {
  return list
    .filter(
      (b) =>
        (b.brand + " " + b.model)
          .toLowerCase()
          .includes((q.search || "").toLowerCase()) &&
        ["brand", "year", "transmission", "status"].every(
          (k) => !q[k] || String(b[k]) === q[k],
        ) &&
        b.price >= +(q.min || 0) &&
        b.price <= +(q.max || Infinity) &&
        b.mileage <= +(q.km || Infinity),
    )
    .sort((a, b) =>
      q.sort === "Lowest price"
        ? a.price - b.price
        : q.sort === "Highest price"
          ? b.price - a.price
          : (q.sort === "Oldest" ? 1 : -1) *
            (Date.parse(a.createdAt) - Date.parse(b.createdAt)),
    );
}
export const types: Record<string, string[]> = {
  Instagram: ["Image", "Carousel", "Reel"],
  Threads: ["Text", "Image", "Video", "Carousel"],
  Facebook: ["Text", "Photo", "Video", "Reel", "Link"],
};
export function valid(p: any) {
  return (
    !!types[p.platform]?.includes(p.type) &&
    p.text.length <= (p.platform === "Threads" ? 500 : 2200) &&
    (!p.link || /^https:\/\/\S+$/.test(p.link)) &&
    (p.type === "Carousel"
      ? p.media.length >= 2 && p.media.length <= 10
      : ["Text", "Link"].includes(p.type)
        ? !p.media.length && (p.type === "Link" ? !!p.link : !!p.text.trim())
        : p.media.length === 1) &&
    p.media.every(
      (u: string) =>
        /^https:\/\/res\.cloudinary\.com\//.test(u) &&
        (["Reel", "Video"].includes(p.type)
          ? u.includes("/video/")
          : u.includes("/image/")),
    )
  );
}
export const wib = (d: string) => new Date(d + "+07:00");
export const backoff = (n: number) => 60000 * 2 ** (n - 1);
