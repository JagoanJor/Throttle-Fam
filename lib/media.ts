import { localHome } from "./local";
import { join } from "node:path";
export function photoDir() {
  const home = localHome();
  return home ? join(home, "photos") : undefined;
}
export function useDisk() {
  return (
    !!photoDir() &&
    ![
      process.env.CLOUDINARY_CLOUD_NAME,
      process.env.CLOUDINARY_API_KEY,
      process.env.CLOUDINARY_API_SECRET,
    ].every(Boolean)
  );
}
