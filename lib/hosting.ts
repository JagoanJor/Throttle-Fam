export function adminEnabled() {
  return !!process.env.MONGODB_URI?.trim() && !!process.env.AUTH_SECRET?.trim();
}
