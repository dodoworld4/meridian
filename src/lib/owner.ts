/** Owner access: emails listed in OWNER_EMAILS (comma-separated) can open /owner. */
export function isOwner(user: { email: string } | null | undefined): boolean {
  if (!user) return false;
  const owners = (process.env.OWNER_EMAILS || "")
    .split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return owners.includes(user.email.toLowerCase());
}
