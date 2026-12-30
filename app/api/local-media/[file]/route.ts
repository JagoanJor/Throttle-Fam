import { photoDir } from "../../../../lib/media";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
export async function GET(
  r: Request,
  { params }: { params: Promise<{ file: string }> },
) {
  const dir = photoDir(),
    { file } = await params;
  if (dir && /^[a-f0-9-]{36}\.(webp|jpeg|png)$/.test(file)) {
    try {
      return new Response(new Uint8Array(await readFile(join(dir, file))), {
        headers: {
          "Content-Type": "image/" + file.split(".")[1],
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch {}
  }
  return new Response(null, { status: 404 });
}
