import { adminEnabled } from "../../../lib/hosting";
import { photoDir, useDisk } from "../../../lib/media";
import { writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { admin } from "../../../lib/auth";
import { Asset, limit } from "../../../lib/db";
import cloud from "../../../lib/cloud";
export async function POST(r: Request) {
  if (!adminEnabled()) return new Response(null, { status: 403 });
  if (
    r.headers.get("origin") !==
    new URL(process.env.NEXTAUTH_URL || r.url).origin
  )
    return new Response(null, { status: 403 });
  let email = await admin();
  if (!(await limit("upload" + email, 40)))
    return new Response(null, { status: 429 });
  const f = (await r.formData()).get("file");
  if (
    !(f instanceof File) ||
    f.size > 4000000 ||
    !["image/jpeg", "image/png", "image/webp", "video/mp4"].includes(f.type)
  )
    return new Response(null, { status: 400 });
  let video = f.type === "video/mp4";
  const dir = useDisk() ? photoDir() : undefined;
  if (dir) {
    if (video)
      return Response.json(
        { error: "Configure Cloudinary for social media and video." },
        { status: 400 },
      );
    await mkdir(dir, { recursive: true, mode: 0o700 });
    const id = randomUUID(),
      file = id + "." + f.type.split("/")[1];
    await writeFile(join(dir, file), new Uint8Array(await f.arrayBuffer()));
    return Response.json({
      id: "throttle/" + id,
      url: "/api/local-media/" + file,
    });
  }
  let m = await cloud.uploader.upload(
    "data:" +
      f.type +
      ";base64," +
      Buffer.from(await f.arrayBuffer()).toString("base64"),
    {
      folder: "throttle",
      resource_type: video ? "video" : "image",
      allowed_formats: video ? ["mp4"] : ["jpg", "jpeg", "webp", "png"],
    },
  );
  const asset = {
    id: m.public_id,
    url: video
      ? m.secure_url
      : m.secure_url.replace(
          "/upload/",
          "/upload/w_1800,c_limit,q_auto,f_jpg/",
        ),
    width: m.width,
    height: m.height,
    duration: m.duration,
  };
  await Asset.create({
    ...asset,
    publicId: m.public_id,
    format: m.format,
    bytes: m.bytes,
  });
  return Response.json(asset);
}
