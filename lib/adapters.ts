import { base, graph } from "./graph";
async function container(
  t: boolean,
  id: string,
  token: string,
  fields: any,
  direct = false,
) {
  const { id: cid } = await graph(
    base(t, direct) + id + (t ? "/threads" : "/media"),
    fields,
    token,
    true,
  );
  if (!cid) throw Error("Missing container");
  for (let i = 0; i < 6; i++) {
    let key = t ? "status" : "status_code",
      result = await graph(base(t, direct) + cid, { fields: key }, token);
    if (result[key] === "FINISHED") return cid;
    if (result[key] === "ERROR") throw Error("Media rejected");
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  throw Error("Processing timeout");
}
async function children(
  t: boolean,
  id: string,
  token: string,
  media: string[],
  direct = false,
) {
  return (
    await Promise.all(
      media.map((image_url) =>
        container(
          t,
          id,
          token,
          {
            image_url,
            is_carousel_item: "true",
            ...(t ? { media_type: "IMAGE" } : {}),
          },
          direct,
        ),
      ),
    )
  ).join(",");
}
export async function Instagram(
  id: string,
  token: string,
  p: any,
  direct = false,
) {
  let item =
    p.type === "Carousel"
      ? {
          media_type: "CAROUSEL",
          children: await children(false, id, token, p.media, direct),
        }
      : p.type === "Reel"
        ? { media_type: "REELS", video_url: p.media[0] }
        : { image_url: p.media[0] };
  let creation_id = await container(
    false,
    id,
    token,
    {
      ...item,
      caption: p.text,
      ...(p.location ? { location_id: p.location } : {}),
    },
    direct,
  );
  return graph(
    base(false, direct) + id + "/media_publish",
    { creation_id },
    token,
    true,
  );
}
export async function Threads(id: string, token: string, p: any) {
  let item =
    p.type === "Carousel"
      ? { children: await children(true, id, token, p.media) }
      : p.type === "Video"
        ? { video_url: p.media[0] }
        : p.type === "Image"
          ? { image_url: p.media[0] }
          : p.link
            ? { link_attachment: p.link }
            : {};
  let creation_id = await container(true, id, token, {
    ...item,
    text: p.text,
    media_type: p.type.toUpperCase(),
  });
  return graph(
    base(true) + id + "/threads_publish",
    { creation_id },
    token,
    true,
  );
}
export async function Facebook(id: string, token: string, p: any) {
  if (p.type === "Reel") {
    let endpoint = base(false) + id + "/video_reels";
    let { video_id, upload_url } = await graph(
      endpoint,
      { upload_phase: "start" },
      token,
      true,
    );
    if (new URL(upload_url).origin !== "https://rupload.facebook.com")
      throw Error("Invalid upload host");
    let upload = await fetch(upload_url, {
      method: "POST",
      redirect: "error",
      headers: { Authorization: "OAuth " + token, file_url: p.media[0] },
      signal: AbortSignal.timeout(30000),
    });
    if (!upload.ok || !(await upload.json()).success)
      throw Error("Media rejected");
    let finished = await graph(
      endpoint,
      {
        upload_phase: "finish",
        video_id,
        video_state: "PUBLISHED",
        description: p.text,
      },
      token,
      true,
    );
    if (!finished.success) throw Error("Check provider");
    let status = await graph(
      base(false) + video_id,
      { fields: "status" },
      token,
    );
    if (status.status?.publishing_phase?.status !== "complete")
      throw Error("Verify provider result");
    return { id: video_id };
  }
  if (p.type === "Photo")
    return graph(
      base(false) + id + "/photos",
      { url: p.media[0], caption: p.text },
      token,
      true,
    );
  if (p.type === "Video")
    return graph(
      base(false) + id + "/videos",
      { file_url: p.media[0], description: p.text },
      token,
      true,
    );
  return graph(
    base(false) + id + "/feed",
    { message: p.text, ...(p.link ? { link: p.link } : {}) },
    token,
    true,
  );
}
